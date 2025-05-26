const API_BASE_URL = 'http://212.64.29.33:1126';

// 发送文本消息
export const sendChatMessage = async (
  messages: any[], 
  onReasoningUpdate?: (content: string) => void,
  onContentUpdate?: (content: string) => void,
  onComplete?: () => void,  // 完成回调
  signal?: AbortSignal  // 添加AbortSignal参数
) => {
  try {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        messages: messages,
        stream: true
      }),
      signal  // 传入AbortSignal
    });
    
    if (!response.ok) {
      throw new Error('聊天请求失败');
    }
    
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    
    if (!reader) throw new Error('无法读取响应');
    
    let responseText = '';
    let reasoningContent = '';
    let isReasoning = true;
    let isFirstContent = true; // 标记是否是首次收到内容
    
    while (true) {
      const { done, value } = await reader.read();
      
      if (done) break;
      
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n\n');
      
      for (const line of lines) {
        if (!line.trim() || !line.startsWith('data: ')) continue;
        
        try {
          const data = JSON.parse(line.substring(6));
          
          if (data.reasoning_content) {
            // 思考内容更新 - 无需特殊处理
            reasoningContent += data.reasoning_content;
            if (onReasoningUpdate) {
              onReasoningUpdate(reasoningContent);
            }
          } else if (data.content) {
            // 响应内容更新 - 需要特殊处理表格等Markdown内容
            const newContent = data.content;
            
            // 处理第一次收到内容的情况
            if (isReasoning) {
              isReasoning = false;
              isFirstContent = true;
              
              // 确保思考内容完整传递一次
              if (onReasoningUpdate && reasoningContent) {
                onReasoningUpdate(reasoningContent);
              }
            }
            
            // 将新内容添加到现有响应
            responseText += newContent;
            
            // 更新UI内容
            if (onContentUpdate) {
              // 特殊处理包含表格的内容
              onContentUpdate(responseText);
            }
            
            isFirstContent = false;
          }
          
          if (data.done) {
            // 调用完成回调
            if (onComplete) {
              setTimeout(() => {
                onComplete();
              }, 200);
            }
            break;
          }
          
        } catch (e) {
          console.error('解析响应数据出错', e);
        }
      }
    }
    
    // 确保最后内容完整渲染一次
    if (onContentUpdate && responseText) {
      onContentUpdate(responseText);
    }
    
    // 确保最后调用一次完成回调 - 但使用短延迟，确保内容已完全更新
    if (onComplete) {
      setTimeout(() => {
        onComplete();
      }, 200);
    }
    
    return { 
      response: responseText,
      reasoning: reasoningContent
    };
    
  } catch (error) {
    console.error('发送消息出错:', error);
    throw error;  // 重要：继续抛出错误以便上层处理
  }
};

// 优化非流式图片分析请求（备用方案）
const analyzeImageNonStreaming = async (
  imageData: string,
  query: string
): Promise<string> => {
  console.log('【非流式】开始尝试使用非流式方式分析图片');
  
  try {
    // 设置超时
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      console.log('【非流式】请求超时，中止请求');
      controller.abort();
    }, 120000); // 120秒超时
    
    console.log('【非流式】发送请求到同步端点 /analyze_image_sync');
    
    const response = await fetch(`${API_BASE_URL}/analyze_image_sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        image: imageData,
        query: query || "请分析这张图片"
      }),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      const errorText = await response.text().catch(e => '无法获取错误详情');
      console.error(`【非流式】同步请求失败: HTTP ${response.status}`, errorText);
      throw new Error(`同步图片分析失败: HTTP ${response.status}`);
    }
    
    console.log('【非流式】同步请求成功，解析响应数据');
    
    // 尝试解析为JSON
    try {
      const result = await response.json();
      console.log('【非流式】成功解析JSON响应');
      return result.content || result.response || result.text || "无法获取分析结果";
    } catch (jsonError) {
      console.error('【非流式】JSON解析失败，尝试作为文本处理', jsonError);
      const textResult = await response.text();
      if (textResult && textResult.length > 10) {
        return textResult;
      }
      throw jsonError;
    }
  } catch (error) {
    console.error('【非流式】同步分析方法失败:', error);
    
    // 作为后备方案，尝试直接使用流式API但一次性获取完整响应
    console.log('【非流式】尝试使用流式API的非流式模式');
    
    const backupController = new AbortController();
    const backupTimeoutId = setTimeout(() => backupController.abort(), 120000);
    
    try {
      const backupResponse = await fetch(`${API_BASE_URL}/analyze_image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          image: imageData,
          query: query || "请分析这张图片",
          stream: false // 明确告诉服务器不要流式响应
        }),
        signal: backupController.signal
      });
      
      clearTimeout(backupTimeoutId);
      
      if (!backupResponse.ok) {
        throw new Error(`备用请求失败: HTTP ${backupResponse.status}`);
      }
      
      console.log('【非流式】备用请求成功，尝试解析响应');
      
      // 尝试解析为JSON
      try {
        const backupResult = await backupResponse.json();
        if (backupResult.content || backupResult.text || backupResult.response) {
          return backupResult.content || backupResult.text || backupResult.response;
        }
        
        // 如果响应无法识别，尝试直接使用文本
        return JSON.stringify(backupResult);
      } catch (jsonError) {
        // 如果无法解析为JSON，尝试作为文本处理
        console.log('【非流式】备用请求JSON解析失败，尝试作为文本处理');
        const textResult = await backupResponse.text();
        if (textResult && textResult.length > 10) {
          return textResult;
        }
        
        throw new Error('无法解析响应数据');
      }
    } catch (backupError) {
      console.error('【非流式】备用方法也失败:', backupError);
      throw backupError;
    }
  }
};

// 重新实现图片分析功能，修复流式输出问题
export const analyzeImage = async (
  imageData: string,
  query: string = "请分析这张图片",
  onContentUpdate?: (content: string) => void,
  signal?: AbortSignal
): Promise<{ response: string }> => {
  // 移除初始提示，由组件自己控制显示
  console.log('开始分析图片', { hasQuery: !!query, imageDataLength: imageData?.length });
  
  // 验证图片数据
  if (!imageData || !imageData.startsWith('data:image')) {
    console.error('图片数据格式不正确');
    if (onContentUpdate) onContentUpdate("图片数据格式不正确，请重新上传");
    throw new Error('图片数据格式不正确');
  }

  try {
    // 创建超时控制器
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 150000); // 150秒超时
    
    // 如果有外部信号，设置监听以便同步中止
    if (signal) {
      signal.addEventListener('abort', () => controller.abort());
    }
    
    console.log(`发送请求到 ${API_BASE_URL}/analyze_image`);
    
    // 确保请求正确设置流响应格式
    const response = await fetch(`${API_BASE_URL}/analyze_image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream'
      },
      body: JSON.stringify({
        image: imageData,
        query: query || "请分析这张图片",
        stream: true
      }),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      const errorText = await response.text().catch(() => '无法获取错误详情');
      console.error('图片分析请求失败:', response.status, response.statusText, errorText);
      throw new Error(`请求失败: ${response.status} ${response.statusText}`);
    }
    
    console.log('收到响应，开始处理数据流');
    
    // 使用较低级别的读取方式处理流
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('无法读取响应流');
    }
    
    // 使用TextDecoder解码数据块
    const decoder = new TextDecoder();
    let fullContent = '';
    let buffer = '';
    let receivedChunks = 0;
    let lastUpdateTime = Date.now();
    let hasStartedReceivingContent = false;
    
    // 读取流并处理数据
    while (true) {
      const { done, value } = await reader.read();
      
      if (done) {
        console.log('数据流读取完成');
        break;
      }
      
      receivedChunks++;
      
      // 解码当前数据块
      const chunkText = decoder.decode(value, { stream: true });
      buffer += chunkText;
      
      // 处理完整的事件数据
      const lines = buffer.split('\n\n');
      buffer = lines.pop() || ''; // 保留最后一个可能不完整的块
      
      let newContent = '';
      
      for (const line of lines) {
        if (!line.trim() || !line.startsWith('data: ')) continue;
        
        try {
          const jsonStr = line.substring(6); // 移除 'data: ' 前缀
          const data = JSON.parse(jsonStr);
          
          if (data.content) {
            newContent += data.content;
            hasStartedReceivingContent = true;
          }
          
          if (data.done) {
            console.log('服务器标记流已完成');
          }
          
          if (data.error) {
            console.error('服务器返回错误:', data.error);
            if (onContentUpdate) {
              onContentUpdate(`处理图片时出错: ${data.error}`);
            }
          }
        } catch (e) {
          console.error('解析数据出错:', e, '原始数据:', line);
        }
      }
      
      // 如果有新内容，立即更新UI
      if (newContent && hasStartedReceivingContent) {
        fullContent += newContent;
        
        // 降低更新频率，但保持流畅体验
        const currentTime = Date.now();
        if (currentTime - lastUpdateTime > 100 || receivedChunks % 3 === 0) {
          if (onContentUpdate) {
            console.log(`更新内容，长度: ${fullContent.length}`);
            onContentUpdate(fullContent);
          }
          lastUpdateTime = currentTime;
        }
      }
    }
    
    // 处理可能留在缓冲区的最后数据
    if (buffer.trim() && buffer.startsWith('data: ')) {
      try {
        const data = JSON.parse(buffer.substring(6));
        if (data.content) {
          fullContent += data.content;
        }
      } catch (e) {
        console.error('解析最后数据块出错:', e);
      }
    }
    
    // 最终更新 - 确保最终结果被显示
    if (onContentUpdate && fullContent) {
      onContentUpdate(fullContent);
      console.log('最终内容长度:', fullContent.length);
    }
    
    return { response: fullContent };
    
  } catch (error) {
    console.error('图片分析过程中发生错误:', error);
    
    // 如果是中止错误，直接传播
    if (error instanceof DOMException && error.name === 'AbortError') {
      console.log('请求被中止');
      if (onContentUpdate) {
        onContentUpdate("图片分析被中止");
      }
      throw error;
    }
    
    // 尝试使用简化的非流式方式作为备选
    try {
      console.log('尝试使用备选方法分析图片');
      
      // 使用直接对analyze_image端点发送非流式请求
      const backupController = new AbortController();
      const backupTimeoutId = setTimeout(() => backupController.abort(), 120000);
      
      const backupResponse = await fetch(`${API_BASE_URL}/analyze_image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          image: imageData,
          query: query || "请分析这张图片",
          stream: false // 明确告诉服务器不要流式响应
        }),
        signal: backupController.signal
      });
      
      clearTimeout(backupTimeoutId);
      
      if (!backupResponse.ok) {
        throw new Error(`备用请求失败: HTTP ${backupResponse.status}`);
      }
      
      const result = await backupResponse.text();
      
      // 尝试解析为JSON
      try {
        const jsonResult = JSON.parse(result);
        const content = jsonResult.content || jsonResult.text || jsonResult.response;
        
        if (content && onContentUpdate) {
          onContentUpdate(content);
        }
        
        return { response: content || result };
      } catch (jsonError) {
        // 不是JSON，直接使用文本
        if (result && result.length > 10 && onContentUpdate) {
          onContentUpdate(result);
        }
        
        return { response: result };
      }
    } catch (fallbackError) {
      console.error('备选方法也失败:', fallbackError);
      
      if (onContentUpdate) {
        onContentUpdate(`分析图片失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
      
      throw error;
    }
  }
}; 