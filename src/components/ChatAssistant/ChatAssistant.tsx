// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import './ChatAssistant.css';
import { sendChatMessage, analyzeImage } from './api';
import { formatMarkdown, containsMathFormula } from './formatMarkdown';

const API_BASE_URL = 'http://212.64.29.33:1126';

interface Message {
  role: string;
  content: string;
  hasImage?: boolean;
  imageData?: string;
  id?: string;
  isThinking?: boolean;
  hasMathFormula?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  preview: string;
  date: string;
  messages: Message[];
}

const loadedScript = {
  mathjax: false
};

// 在文件顶部添加这个变量，用于防止重复渲染
let lastRenderTime = 0;
let renderInProgress = false;
let pendingRender = false;
// 添加一个全局变量来跟踪元素是否已经渲染
const processedElements = new Set();

const ChatAssistant: React.FC = () => {
  // 状态管理
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: '你好！我是智能爆破AI助手，有什么可以帮你的吗？' }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [imageData, setImageData] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [renderedFormulas, setRenderedFormulas] = useState<Set<string>>(new Set());
  const [streamingResponseId, setStreamingResponseId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  
  // Refs
  const chatMessagesRef = useRef<HTMLDivElement>(null);
  const userInputRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const chatHeaderRef = useRef<HTMLDivElement>(null);
  const chatButtonRef = useRef<HTMLDivElement>(null);
  
  // 聊天按钮拖拽
  const initButtonDrag = () => {
    if (!chatButtonRef.current) return;
    
    let isDragging = false;
    let hasMoved = false;
    let offsetX = 0, offsetY = 0;
    let startX = 0, startY = 0;
    
    const startDrag = (e: MouseEvent) => {
      e.preventDefault();
      
      isDragging = true;
      hasMoved = false;
      
      offsetX = e.clientX - chatButtonRef.current!.getBoundingClientRect().left;
      offsetY = e.clientY - chatButtonRef.current!.getBoundingClientRect().top;
      startX = e.clientX;
      startY = e.clientY;
      
      document.addEventListener('mousemove', onDrag);
      document.addEventListener('mouseup', stopDrag);
    };
    
    const onDrag = (e: MouseEvent) => {
      if (!isDragging || !chatButtonRef.current) return;
      
      // 只有移动超过5像素才算真正的拖动
      const moveX = Math.abs(e.clientX - startX);
      const moveY = Math.abs(e.clientY - startY);
      
      if (!hasMoved && (moveX > 5 || moveY > 5)) {
        hasMoved = true;
      }
      
      const x = e.clientX - offsetX;
      const y = e.clientY - offsetY;
      
      const maxX = window.innerWidth - chatButtonRef.current.offsetWidth;
      const maxY = window.innerHeight - chatButtonRef.current.offsetHeight;
      
      chatButtonRef.current.style.left = `${Math.max(0, Math.min(x, maxX))}px`;
      chatButtonRef.current.style.top = `${Math.max(0, Math.min(y, maxY))}px`;
      
      chatButtonRef.current.style.position = 'fixed';
      chatButtonRef.current.style.bottom = 'auto';
      chatButtonRef.current.style.right = 'auto';
    };
    
    const stopDrag = () => {
      document.removeEventListener('mousemove', onDrag);
      document.removeEventListener('mouseup', stopDrag);
      
      if (!hasMoved) {
        toggleChat();
      }
      
      isDragging = false;
    };
    
    chatButtonRef.current.addEventListener('mousedown', startDrag);
  };
  
  // 聊天窗口拖拽
  const initChatDrag = () => {
    if (!chatHeaderRef.current || !chatContainerRef.current) return;
    
    let isDragging = false;
    let offsetX = 0, offsetY = 0;
    
    const startDrag = (e: MouseEvent) => {
      e.preventDefault();
      
      isDragging = true;
      offsetX = e.clientX - chatContainerRef.current!.getBoundingClientRect().left;
      offsetY = e.clientY - chatContainerRef.current!.getBoundingClientRect().top;
      
      document.addEventListener('mousemove', onDrag);
      document.addEventListener('mouseup', stopDrag);
    };
    
    const onDrag = (e: MouseEvent) => {
      if (!isDragging || !chatContainerRef.current) return;
      
      const x = e.clientX - offsetX;
      const y = e.clientY - offsetY;
      
      // 确保不超出视口
      const maxX = window.innerWidth - chatContainerRef.current.offsetWidth;
      const maxY = window.innerHeight - chatContainerRef.current.offsetHeight;
      
      chatContainerRef.current.style.left = `${Math.max(0, Math.min(x, maxX))}px`;
      chatContainerRef.current.style.top = `${Math.max(0, Math.min(y, maxY))}px`;
      
      // 修改定位方式，但保持display属性不变
      chatContainerRef.current.style.position = 'fixed';
      chatContainerRef.current.style.right = 'auto';
      chatContainerRef.current.style.bottom = 'auto';
      chatContainerRef.current.style.display = 'flex';
    };
    
    const stopDrag = () => {
      isDragging = false;
      document.removeEventListener('mousemove', onDrag);
      document.removeEventListener('mouseup', stopDrag);
      
      // 确保聊天窗口仍然可见
      if (chatContainerRef.current) {
        chatContainerRef.current.style.display = 'flex';
      }
    };
    
    chatHeaderRef.current.addEventListener('mousedown', startDrag);
  };
  
  // 初始化
  useEffect(() => {
    // 加载聊天历史
    const savedHistory = localStorage.getItem('chatHistory');
    if (savedHistory) {
      try {
        setChatHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('加载聊天历史出错:', e);
      }
    }
    
    // 初始化拖拽功能
    if (chatButtonRef.current && chatHeaderRef.current && chatContainerRef.current) {
      initButtonDrag();
      initChatDrag();
    }
    
    // 如果没有会话，创建一个新会话
    if (!currentSessionId) {
      createNewSession();
    }
    
    // 调整输入框高度的事件
    const resizeTextarea = () => {
      if (userInputRef.current) {
        if (userInputRef.current.innerText) {
          userInputRef.current.style.height = '36px';
          userInputRef.current.style.height = 
            Math.min(userInputRef.current.scrollHeight, 120) + 'px';
        } else {
          userInputRef.current.style.height = '36px';
        }
      }
    };
    
    userInputRef.current?.addEventListener('input', resizeTextarea);
    
    // 确保MathJax只加载一次，并且正确配置
    if (!loadedScript.mathjax && window.MathJax === undefined) {
      loadedScript.mathjax = true;
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
      script.async = true;
      script.id = 'MathJax-script';
      
      // 增强的MathJax配置
      window.MathJax = {
        tex: {
          inlineMath: [['$', '$'], ['\\(', '\\)']],
          displayMath: [['$$', '$$'], ['\\[', '\\]']],
          processEscapes: true,
          packages: ['base', 'ams', 'noerrors', 'noundefined', 'autoload', 'require'],
          tags: 'ams',
          macros: {
            // 添加一些常用的宏定义
            R: '{\\mathbb{R}}',
            N: '{\\mathbb{N}}',
            Z: '{\\mathbb{Z}}',
            Q: '{\\mathbb{Q}}',
            C: '{\\mathbb{C}}'
          }
        },
        options: {
          enableMenu: false, // 禁用右键菜单提高性能
          skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
          ignoreHtmlClass: 'tex2jax_ignore',
          processHtmlClass: 'tex2jax_process',
          renderActions: {
            addMenu: [0, '', ''], // 禁用菜单
            checkLoading: [1000, () => { return true; }, ""] // 延长检查时间
          }
        },
        startup: {
          ready: () => {
            console.log('MathJax 内部组件准备完成');
            
            // 扩展MathJax配置，增加延迟处理时间
            window.MathJax.config.typeset = {
              renderDelay: 50, // 增加渲染延迟
              timeout: 30000   // 增加超时时间
            };
            
            return window.MathJax.startup.defaultReady();
          },
          pageReady: () => {
            console.log('MathJax 页面初始化完成');
            loadedScript.mathjax = true;
            // 尝试渲染初始公式
            setTimeout(renderMathJax, 1000);
            return window.MathJax.startup.defaultPageReady();
          },
          document: {
            state: () => { return 0; } // 确保文档状态正确
          }
        },
        chtml: {
          scale: 1,           // 全局缩放因子
          minScale: .5,       // 最小缩放因子
          mtextInheritFont: false,  // 让mtext标签使用环境字体
          merrorInheritFont: true,  // 让merror标签使用环境字体
          mathmlSpacing: false,     // 使用MathML间距规则
          skipAttributes: {},       // 跳过处理的属性
          exFactor: .5,             // 默认ex高度因子
          displayAlign: 'center',   // 默认显示对齐
          displayIndent: '0'        // 默认显示缩进
        },
        svg: {
          scale: 1,           // 全局缩放因子
          minScale: .5,       // 最小缩放因子
          mtextInheritFont: false,  // 让mtext标签使用环境字体
          merrorInheritFont: true,  // 让merror标签使用环境字体
          mathmlSpacing: false,     // 使用MathML间距规则
          skipAttributes: {},       // 跳过处理的属性
          exFactor: .5,             // 默认ex高度因子
          displayAlign: 'center',   // 默认显示对齐
          displayIndent: '0'        // 默认显示缩进
        },
        errorSettings: {
          message: ["[公式错误]"],
          messageStyle: { color: "#CC0000", border: "1px solid #CC0000", padding: "2px" }
        },
        // 添加错误处理函数
        onerror: function(err: any) {
          console.error('MathJax错误:', err);
          // 避免卡死，继续执行
          if (window.MathJax && window.MathJax.startup && window.MathJax.startup.document) {
            window.MathJax.startup.document.outputJax.processed = true;
          }
        }
      };
      
      // 添加脚本加载错误处理
      script.onerror = () => {
        console.error('MathJax脚本加载失败');
        loadedScript.mathjax = false;
        // 尝试重新加载
        setTimeout(() => {
          const oldScript = document.getElementById('MathJax-script');
          if (oldScript) {
            document.head.removeChild(oldScript);
          }
          const newScript = document.createElement('script');
          newScript.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
          newScript.async = true;
          newScript.id = 'MathJax-script';
          document.head.appendChild(newScript);
        }, 3000);
      };
      
      document.head.appendChild(script);
    }
    
    return () => {
      userInputRef.current?.removeEventListener('input', resizeTextarea);
    };
  }, []);
  
  // 消息变化时滚动到底部
  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [messages]);
  
  // 新增：每次 messages 变化时自动同步到 chatHistory
  useEffect(() => {
    if (currentSessionId) {
      setChatHistory(prev => {
        return prev.map(session => {
          if (session.id === currentSessionId) {
            // 获取最后一条用户消息作为预览
            const lastUserMessage = [...messages].reverse().find(m => m.role === 'user');
            return {
              ...session,
              messages: messages,
              preview: lastUserMessage ? lastUserMessage.content.substring(0, 40) : '',
              date: new Date().toLocaleString()
            };
          }
          return session;
        });
      });
    }
  }, [messages, currentSessionId]);
  
  // 聊天历史更新时保存
  useEffect(() => {
    localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
  }, [chatHistory]);
  
  // 打开/关闭聊天窗口
  const toggleChat = () => {
    if (isOpen) {
      if (chatContainerRef.current) {
        chatContainerRef.current.style.display = 'none';
      }
      if (chatButtonRef.current) {
        chatButtonRef.current.style.display = 'flex';
      }
    } else {
      if (chatContainerRef.current) {
        chatContainerRef.current.style.display = 'flex';
        // 重置位置到默认位置
        if (!chatContainerRef.current.style.left) {
          chatContainerRef.current.style.right = '30px';
          chatContainerRef.current.style.bottom = '100px';
          chatContainerRef.current.style.top = 'auto';
          chatContainerRef.current.style.left = 'auto';
        }
      }
      if (chatButtonRef.current) {
        chatButtonRef.current.style.display = 'none';
      }
    }
    setIsOpen(!isOpen);
  };
  
  // 修改关闭按钮处理函数
  const handleCloseClick = () => {
    if (chatContainerRef.current) {
      chatContainerRef.current.style.display = 'none';
    }
    if (chatButtonRef.current) {
      chatButtonRef.current.style.display = 'flex';
    }
    setIsOpen(false);
  };
  
  // 创建新会话
  const createNewSession = () => {
    const newSession: ChatSession = {
      id: `session_${Date.now()}`,
      title: '新对话',
      preview: '',
      date: new Date().toLocaleString(),
      messages: [
        { role: 'assistant', content: '你好！我是智能爆破AI助手，有什么可以帮你的吗？' }
      ]
    };
    
    setChatHistory(prev => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
    setMessages(newSession.messages);
    setShowHistory(false);
  };
  
  // 加载会话
  const loadSession = (sessionId: string) => {
    const session = chatHistory.find(s => s.id === sessionId);
    if (session) {
      setMessages(session.messages);
      setCurrentSessionId(session.id);
      setShowHistory(false);
    }
  };
  
  // 删除会话
  const deleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    setChatHistory(prev => prev.filter(s => s.id !== sessionId));
    
    if (currentSessionId === sessionId) {
      if (chatHistory.length > 1) {
        const newCurrentSession = chatHistory.find(s => s.id !== sessionId);
        if (newCurrentSession) {
          setCurrentSessionId(newCurrentSession.id);
          setMessages(newCurrentSession.messages);
        } else {
          createNewSession();
        }
      } else {
        createNewSession();
      }
    }
  };
  
  // 更新会话消息
  const updateSessionMessages = (sessionId: string, newMessages: Message[]) => {
    setChatHistory(prev => {
      const updatedHistory = prev.map(session => {
        if (session.id === sessionId) {
          // 获取最后一条用户消息作为预览
          const lastUserMessage = [...newMessages].reverse().find(m => m.role === 'user');
          
          return {
            ...session,
            messages: newMessages,
            preview: lastUserMessage ? lastUserMessage.content.substring(0, 40) : '',
            date: new Date().toLocaleString()
          };
        }
        return session;
      });
      
      return updatedHistory;
    });
  };
  
  // 处理按键事件
  const handleKeyPress = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };
  
  // 添加终止生成函数
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    
    setIsGenerating(false);
    setIsLoading(false);
    setStreamingResponseId(null);
    
    // 添加一个提示消息表明生成已停止
    setMessages(prev => {
      const newMessages = [...prev];
      // 找到最后一条助手消息并添加停止提示
      for (let i = newMessages.length - 1; i >= 0; i--) {
        if (newMessages[i].role === 'assistant' && !newMessages[i].isThinking) {
          newMessages[i].content += '\n\n*生成已停止*';
          break;
        }
      }
      return newMessages;
    });
  };
  
  // 修改handleSendMessage函数
  const handleSendMessage = async () => {
    if ((!inputValue.trim() && !imageData) || isLoading) return;
    
    const content = inputValue.trim();
    
    // 清空输入框 - 同时清空状态和DOM内容
    setInputValue('');
    if (userInputRef.current) {
      userInputRef.current.innerText = '';
    }
    
    setIsLoading(true);
    setIsGenerating(true); // 设置为正在生成状态
    
    // 创建新的AbortController
    abortControllerRef.current = new AbortController();
    
    // 添加用户消息
    const userMessage = { 
      role: 'user', 
      content,
      ...(imageData ? { hasImage: true, imageData } : {})
    };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    
    // 系统消息数组 (API调用)
    const apiMessages = [
      { role: "system", content: "你是一个AI助手" },
      ...updatedMessages.filter(m => !m.hasImage)
    ];
    
    try {
      // 唯一的思考消息ID
      const thinkingId = `thinking-${Date.now()}`;
      const responseId = `response-${Date.now()}`; // 添加响应ID
      
      // 处理图片或文本消息
      if (imageData) {
        try {
          console.log('检测到图片数据，准备处理图片消息');
          
          // 保存图片数据副本并清除状态
          const imageCopy = imageData;
          setImageData(null);
          
          // 添加初始提示消息，表示正在处理图片
          const messageId = `img-analysis-${Date.now()}`;
          
          // 设置初始提示消息
          setMessages(prev => [
            ...prev,
            { 
              role: 'assistant', 
              content: '正在分析图片，请稍候...',
              id: messageId,
              isThinking: false // 不使用思考样式
            }
          ]);
          
          // 设置流式响应ID
          setStreamingResponseId(messageId);

          // 正在生成状态，用于显示停止按钮
          setIsLoading(true);
          setIsGenerating(true);
          
          // 图片分析的内容更新函数 - 接收到实际内容后直接替换初始提示
          const updateContent = (content: string) => {
            if (!content || content === "正在分析图片，请稍候...") return;
            
            // 格式化内容
            const formattedContent = formatMarkdown(content);
            
            // 更新消息，完全替换初始提示
            setMessages(prev => {
              const newMessages = [...prev];
              const index = newMessages.findIndex(m => m.id === messageId);
              if (index !== -1) {
                newMessages[index] = {
                  ...newMessages[index],
                  content: formattedContent
                };
              }
              return newMessages;
            });
            
            // 滚动到底部
            if (chatMessagesRef.current) {
              chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
            }
          };

          // 图片分析完成的回调
          const finalCallback = () => {
            console.log('图片分析完成');
            
            setStreamingResponseId(null);
            setIsLoading(false);
            setIsGenerating(false);
            
            // 更新会话历史并执行渲染
            setTimeout(() => {
              if (currentSessionId) {
                updateSessionMessages(currentSessionId, messages);
              }
              
              // 执行公式渲染
              renderMathJax();
            }, 300);
          };
          
          // 创建中止控制器
          abortControllerRef.current = new AbortController();
          
          try {
            console.log('调用analyzeImage API开始流式处理');
            await analyzeImage(
              imageCopy,
              content || "请分析这张图片",
              updateContent,
              abortControllerRef.current?.signal
            );
            
            console.log('analyzeImage API调用完成');
            finalCallback();
          } catch (apiError) {
            console.error('图片分析API调用失败:', apiError);
            
            // 检查是否是中止错误
            if (apiError instanceof DOMException && apiError.name === 'AbortError') {
              console.log('图片分析被用户中止');
              // 移除分析中的消息
              setMessages(prev => prev.filter(m => m.id !== messageId));
            } else {
              // 显示错误消息，替换原有提示
              setMessages(prev => {
                const newMessages = [...prev];
                const messageIndex = prev.findIndex(m => m.id === messageId);
                if (messageIndex !== -1) {
                  newMessages[messageIndex] = {
                    ...newMessages[messageIndex],
                    content: formatMarkdown(`图片分析失败: ${apiError instanceof Error ? apiError.message : '服务器无响应'}\n\n请稍后重试或尝试上传较小的图片。`)
                  };
                  return newMessages;
                }
                // 如果找不到消息，添加新的错误消息
                return [
                  ...prev,
                  {
                    role: 'assistant',
                    content: formatMarkdown(`图片分析失败: ${apiError instanceof Error ? apiError.message : '服务器无响应'}\n\n请稍后重试或尝试上传较小的图片。`)
                  }
                ];
              });
            }
            
            setStreamingResponseId(null);
            setIsLoading(false);
            setIsGenerating(false);
          }
        } catch (error) {
          console.error('处理图片消息过程中发生错误:', error);
          
          // 显示错误消息 - 这里不再引用thinkingId
          setMessages(prev => {
            return [
              ...prev,
              {
                role: 'assistant',
                content: formatMarkdown(`处理图片时出错: ${error instanceof Error ? error.message : '未知错误'}\n\n请尝试上传较小的图片或稍后再试。`)
              }
            ];
          });
          
          setStreamingResponseId(null);
          setIsLoading(false);
          setIsGenerating(false);
        }
      } else {
        // 对于文本对话，添加"AI正在思考..."消息
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: 'AI正在思考...',
        id: thinkingId,
        isThinking: true
      }]);
      
      // 滚动到底部
      setTimeout(() => {
        if (chatMessagesRef.current) {
          chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
        }
      }, 100);
      
      let responseText = '';
      let reasoningContent = '';
      let hasAddedResponseMessage = false;
      let lastRenderedLength = 0; // 跟踪上次渲染的文本长度
      
        // 文本对话内容更新函数
      const updateContent = (content: string) => {
        responseText = content;
        
        // 检查是否包含数学公式
          const hasMathFormula = containsMathFormula(content);
          
          // 格式化内容，应用markdown处理
          const formattedContent = formatMarkdown(content);
        
        // 根据情况更新消息
        if (!hasAddedResponseMessage && reasoningContent) {
          // 添加新的响应消息
          setMessages(prev => [
            ...prev,
            {
              role: 'assistant',
                content: formattedContent,
              id: responseId,
              hasMathFormula: hasMathFormula
            }
          ]);
          
          hasAddedResponseMessage = true;
            
            // 不要在消息流更新过程中渲染公式，等待消息完成后再一次性渲染
        } else if (hasAddedResponseMessage) {
          // 更新现有响应消息
          setMessages(prev => {
            const newMessages = [...prev];
            const index = newMessages.findIndex(m => m.id === responseId);
            
            if (index !== -1) {
              newMessages[index] = {
                ...newMessages[index],
                  content: formattedContent,
                hasMathFormula: hasMathFormula
              };
            }
            
            return newMessages;
          });
            
            // 不要在消息流更新过程中渲染公式
        } else if (!reasoningContent) {
          // 如果没有思考过程，直接替换
          setMessages(prev => {
            const newMessages = [...prev];
            const index = newMessages.findIndex(m => m.id === thinkingId);
            
            if (index !== -1) {
              newMessages[index] = {
                ...newMessages[index],
                  content: formattedContent,
                  isThinking: false,
                hasMathFormula: hasMathFormula
              };
            }
            
            return newMessages;
          });
            
            // 不要在消息流更新过程中渲染公式
          }
          
          // 滚动到底部
          if (chatMessagesRef.current) {
            chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
          }
        };
        
        // 文本对话 - 思考内容更新函数
        const updateReasoning = (content: string) => {
          reasoningContent = content;
          
          // 更新UI中的思考消息
          setMessages(prev => {
            const newMessages = [...prev];
            const index = newMessages.findIndex(m => m.id === thinkingId);
            if (index !== -1) {
              newMessages[index] = {
                ...newMessages[index],
                content: formatMarkdown(content),
                isThinking: true
              };
            }
            return newMessages;
          });
          
          // 滚动到底部
          if (chatMessagesRef.current) {
            chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
          }
        };
        
        // 文本对话 - 设置最终的回调函数
        const finalCallback = () => {
          // 在响应完成时执行
          setStreamingResponseId(null);
          setIsGenerating(false); // 设置生成状态为false
          
          // 等待短暂延迟，确保DOM已更新
          setTimeout(() => {
            try {
              // 先获取所有公式元素
              const mathElements = document.querySelectorAll('.math-display:not([data-processed]), .math-inline:not([data-processed])');
              
              if (mathElements.length > 0) {
                console.log(`消息完成，准备渲染${mathElements.length}个公式...`);
                
                // 先把所有公式元素隐藏，防止闪烁
                mathElements.forEach(el => {
                  el.setAttribute('style', 'visibility: hidden');
                });
                
                // 延迟一点点时间后执行渲染，确保DOM完全稳定
                setTimeout(() => {
                  console.log('执行MathJax渲染');
                  renderMathJax();
                  
                  // 更新会话历史
                  if (currentSessionId) {
                    updateSessionMessages(currentSessionId, messages);
                  }
                }, 50);
              } else {
                console.log('消息中没有需要渲染的公式');
                // 更新会话历史
                if (currentSessionId) {
                  updateSessionMessages(currentSessionId, messages);
                }
              }
            } catch (e) {
              console.error('处理公式时出错:', e);
              // 确保会话历史仍然被更新
              if (currentSessionId) {
                updateSessionMessages(currentSessionId, messages);
              }
            }
          }, 100);
        };
        
        // 发送消息
        await sendChatMessage(
          apiMessages,
          updateReasoning,
          updateContent,
          finalCallback,
          abortControllerRef.current.signal // 传入signal
        );
      }
      
    } catch (error) {
      console.error('请求出错:', error);
      
      // 检查是否是中止错误
      // @ts-ignore
      if (error.name === 'AbortError') {
        console.log('请求已被中止');
      } else {
        setMessages(prev => {
          // 移除思考中的消息
          const filteredMessages = prev.filter(m => !m.isThinking);
          
          return [
            ...filteredMessages,
            { 
              role: 'assistant', 
              content: `抱歉，发生了错误: ${error instanceof Error ? error.message : '未知错误'}`
            }
          ];
        });
      }
      
      setStreamingResponseId(null);
    } finally {
      setIsLoading(false);
      setIsGenerating(false);
    }
  };
  
  // 处理图片上传按钮点击
  const handleImageUpload = () => {
    fileInputRef.current?.click();
  };
  
  // 处理文件选择
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    console.log('选择了图片文件:', file.name, file.type, file.size, '字节');
    
    if (!file.type.startsWith('image/')) {
      console.error('文件不是图片类型:', file.type);
      alert('请选择有效的图片文件');
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) {
      console.error('图片文件过大:', file.size, '字节');
      alert('图片文件过大，请选择小于10MB的图片');
      return;
    }
    
    const reader = new FileReader();
    
    reader.onload = (event) => {
      try {
        console.log('图片文件读取完成');
      const result = event.target?.result as string;
        
        if (!result) {
          throw new Error('读取图片失败: 结果为空');
        }
        
        console.log('设置图片数据，长度:', result.length);
      setImageData(result);
      
      // 重置文件输入以允许重复选择同一文件
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      } catch (error) {
        console.error('处理图片文件时出错:', error);
        alert(`读取图片失败: ${error instanceof Error ? error.message : '未知错误'}`);
        
        // 重置文件输入
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    
    reader.onerror = (error) => {
      console.error('FileReader出错:', error);
      alert('读取图片文件时出错');
      
      // 重置文件输入
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    
    console.log('开始读取图片文件...');
    reader.readAsDataURL(file);
  };
  
  // 移除已上传的图片
  const removeImage = () => {
    setImageData(null);
  };
  
  // 消息组件
  const MessageItem: React.FC<{ message: Message }> = ({ message }) => {
    const { role, content, hasImage, imageData, isThinking } = message;
    
    // 确定消息类和内容
    const messageClasses = `message ${role}${isThinking ? ' thinking' : ''}`;
    
    // 思考过程需要添加标题，普通消息不需要
    const displayContent = isThinking 
      ? `<div class="thinking-header">思考过程:</div>${content}`
      : content;
    
    return (
      <div className={messageClasses} data-message-id={message.id}>
        {hasImage && imageData && (
          <div className="message-image-container">
            <img src={imageData} alt="用户图片" className="message-image" />
          </div>
        )}
        <div 
          className="message-content"
          dangerouslySetInnerHTML={{ __html: displayContent }}
        />
      </div>
    );
  };
  
  /**
   * 渲染数学公式
   */
  const renderMathJax = () => {
    // 检查MathJax是否已加载
    if (!window.MathJax || !window.MathJax.typeset) {
      console.log('MathJax尚未准备好，稍后重试渲染');
      setTimeout(renderMathJax, 500);
      return;
    }
    
    // 防止频繁渲染
    const now = Date.now();
    if (now - lastRenderTime < 300) {
      if (!pendingRender) {
        pendingRender = true;
        setTimeout(() => {
          pendingRender = false;
          // 重新检查是否有未处理的公式，避免不必要的渲染
          const checkElements = document.querySelectorAll('.math-display:not([data-processed]), .math-inline:not([data-processed])');
          if (checkElements.length > 0) {
            renderMathJax();
          }
        }, 300);
      }
      return;
    }
    
    // 如果已有渲染进行中，标记为待处理
    if (renderInProgress) {
      pendingRender = true;
      return;
    }
    
    try {
      renderInProgress = true;
      lastRenderTime = now;
      
      // 选择未处理的数学元素
      const mathElements = document.querySelectorAll('.math-display:not([data-processed]), .math-inline:not([data-processed])');
      
      if (mathElements.length === 0) {
        console.log('没有发现需要渲染的公式');
        renderInProgress = false;
        
        if (pendingRender) {
          pendingRender = false;
          setTimeout(renderMathJax, 100);
        }
        return;
      }
      
      console.log(`将渲染${mathElements.length}个公式元素`);
      
      // 标记正在处理的元素，跳过已处理但可能未正确标记的元素
      let elementsToProcess = 0;
      mathElements.forEach(el => {
        // 检查元素是否已经有MathJax渲染的内容
        if (el.querySelector('mjx-container')) {
          el.setAttribute('data-processed', 'true');
          processedElements.add(el);
          return;
        }
        
        if (processedElements.has(el)) return;
        
        el.setAttribute('data-processing', 'true');
        // 保存原始内容以便恢复
        if (!el.getAttribute('data-original-content')) {
          el.setAttribute('data-original-content', el.innerHTML);
        }
        elementsToProcess++;
      });
      
      // 如果没有需要处理的元素，提前结束
      if (elementsToProcess === 0) {
        console.log('所有公式已有渲染内容，跳过处理');
        renderInProgress = false;
        if (pendingRender) {
          pendingRender = false;
        }
        return;
      }
      
      // 延迟执行渲染以确保DOM已更新
      setTimeout(() => {
        try {
          // 执行MathJax渲染
          window.MathJax.typeset();
          
          // 处理渲染结果
          setTimeout(() => {
            mathElements.forEach(el => {
              el.removeAttribute('data-processing');
              el.setAttribute('data-processed', 'true');
              processedElements.add(el);
            });
            
            console.log('公式渲染完成');
            renderInProgress = false;
            
            // 检查可能漏掉的元素，但不要进入无限循环
            const missedElements = document.querySelectorAll('.math-display:not([data-processed]), .math-inline:not([data-processed])');
            if (missedElements.length > 0 && !pendingRender) {
              console.log(`检测到${missedElements.length}个未渲染的公式，将再次尝试渲染`);
              setTimeout(renderMathJax, 500);
            } else if (pendingRender) {
              pendingRender = false;
              setTimeout(renderMathJax, 100);
            }
          }, 300);
        } catch (error) {
          console.error('MathJax渲染过程出错:', error);
          // 错误恢复，确保元素可见
          mathElements.forEach(el => {
            el.removeAttribute('data-processing');
            // 尝试恢复原始内容
            const originalContent = el.getAttribute('data-original-content');
            if (originalContent) {
              el.innerHTML = originalContent;
            }
          });
          renderInProgress = false;
        }
      }, 200);
    } catch (error) {
      console.error('renderMathJax函数执行出错:', error);
      // 全局错误处理
      renderInProgress = false;
      pendingRender = false;
      
      // 恢复所有公式元素
      const allMathElements = document.querySelectorAll('.math-display, .math-inline');
      allMathElements.forEach(el => {
        el.removeAttribute('data-processing');
        const originalContent = el.getAttribute('data-original-content');
        if (originalContent) {
          el.innerHTML = originalContent;
        }
      });
    }
  };
  
  // 添加防止公式丢失的兜底机制，并增加CSS稳定性
  useEffect(() => {
    // 添加CSS来防止MathJax渲染时的跳动
    const style = document.createElement('style');
    style.innerHTML = `
      .MathJax, .MathJax_Display, .MathJax_Preview {
        display: inline-block !important;
        min-height: 1.5em !important;
        min-width: 1em !important;
        transition: none !important;
        animation: none !important;
      }
      .MathJax_Processed {
        opacity: 1 !important;
      }
      .math-display, .math-inline {
        min-height: 1.5em !important;
        min-width: 1em !important;
        display: inline-block !important;
        position: relative !important;
      }
      .math-display[data-processing], .math-inline[data-processing] {
        opacity: 0.7;
        background-color: rgba(240, 240, 240, 0.5);
        transition: opacity 0.3s ease-in-out;
      }
      .mjx-chtml {
        outline: 0 !important;
      }
      .MJX-TEX {
        min-height: 1.5em !important;
      }
    `;
    document.head.appendChild(style);
    
    // 只在不生成响应时检查未渲染公式
    if (!isGenerating) {
      const interval = setInterval(() => {
        // 检查页面中是否有未渲染的公式
        if (window.MathJax && window.MathJax.typeset) {
          const unprocessedFormulas = document.querySelectorAll('.math-display:not([data-processed]), .math-inline:not([data-processed])');
          if (unprocessedFormulas.length > 0) {
            console.log(`发现${unprocessedFormulas.length}个未渲染公式，重新渲染...`);
            renderMathJax();
          }
        }
      }, 2000); // 每2秒检查一次
      
      return () => {
        clearInterval(interval);
        document.head.removeChild(style);
      };
    }
    
    return () => {
      document.head.removeChild(style);
    };
  }, [isGenerating]);
  
  // 恢复在消息更新时重新渲染公式的useEffect
  useEffect(() => {
    // 如果正在生成回复，跳过这次渲染，避免与finalCallback冲突
    if (isGenerating) return;
    
    // 检查是否有未处理的公式，如果没有就不需要渲染
    const unprocessedFormulas = document.querySelectorAll('.math-display:not([data-processed]), .math-inline:not([data-processed])');
    if (unprocessedFormulas.length === 0) return;
    
    // 增加延迟，确保DOM已经完全更新
    const timer = setTimeout(() => {
      if (window.MathJax && window.MathJax.typeset) {
        console.log(`消息更新后渲染${unprocessedFormulas.length}个未处理公式...`);
        renderMathJax();
      }
    }, 800); // 延长到800ms，给其他渲染足够时间
    
    return () => clearTimeout(timer);
  }, [messages, isGenerating]);
  
  // 添加一个检查并修复页面上所有公式的函数
  useEffect(() => {
    // 创建一个全局函数，便于在控制台调用
    window.fixFormulas = () => {
      console.log('开始检查页面中的所有公式元素...');
      
      // 找出所有公式元素
      const mathElements = document.querySelectorAll('.math-display, .math-inline');
      console.log(`找到${mathElements.length}个公式元素`);
      
      mathElements.forEach((el, index) => {
        console.log(`检查公式 #${index + 1}:`, el.innerHTML);
        
        // 检查公式内容是否异常
        if (/^\s*(\d+|\s*)\s*$/.test(el.innerHTML.trim())) {
          console.warn(`公式 #${index + 1} 内容异常: "${el.innerHTML}"`);
          
          // 尝试从data-original-content属性恢复
          const originalContent = el.getAttribute('data-original-formula');
          if (originalContent) {
            console.log(`尝试从原始内容恢复: ${decodeURIComponent(originalContent)}`);
            el.innerHTML = decodeURIComponent(originalContent);
            el.removeAttribute('data-processed');
            if (processedElements.has(el)) {
              processedElements.delete(el);
            }
          }
        }
      });
      
      // 强制重新渲染
      setTimeout(renderMathJax, 100);
    };

    // 创建重新渲染所有公式的方法
    window.reRenderFormulas = () => {
      console.log('准备重新渲染所有公式...');
      
      // 重置所有公式元素的状态
      const mathElements = document.querySelectorAll('.math-display, .math-inline');
      mathElements.forEach(el => {
        el.removeAttribute('data-processed');
        if (processedElements.has(el)) {
          processedElements.delete(el);
        }
      });
      
      // 清空处理过的元素集合
      processedElements.clear();
      
      // 强制重新渲染
      renderInProgress = false;
      pendingRender = false;
      
      // 确保MathJax配置是最新的
      if (window.MathJax) {
        console.log('重置MathJax配置...');
        
        // 设置一些关键配置
        if (window.MathJax.config) {
          window.MathJax.config.tex = {
            ...window.MathJax.config.tex,
            inlineMath: [['$', '$'], ['\\(', '\\)']],
            displayMath: [['$$', '$$'], ['\\[', '\\]']]
          };
        }
        
        // 删除旧的处理工作区
        try {
          document.querySelectorAll('mjx-container').forEach(el => {
            el.remove();
          });
        } catch (e) {
          console.error('清理旧MathJax元素失败:', e);
        }
      }
      
      // 等待一段时间后再执行渲染
      setTimeout(() => {
        renderMathJax();
      }, 100);
    };
    
    // 页面加载5秒后自动检查一次
    setTimeout(() => {
      console.log('自动检查公式渲染状态...');
      
      // 获取所有公式元素
      const mathElements = document.querySelectorAll('.math-display, .math-inline');
      const problematicElements = Array.from(mathElements).filter(el => 
        /^\s*(\d+|\s*)\s*$/.test(el.innerHTML.trim())
      );
      
      if (problematicElements.length > 0) {
        console.warn(`检测到${problematicElements.length}个异常公式，尝试自动修复...`);
        window.fixFormulas();
      } else {
        console.log('公式检查完成，未发现异常');
      }
    }, 5000);
    
    return () => {
      // 清理全局函数
      delete window.fixFormulas;
      delete window.reRenderFormulas;
    };
  }, []);

  return (
    <div className="aiblast-chat-assistant">
      {/* 聊天按钮 */}
      <div 
        ref={chatButtonRef}
        className="chat-button"
        style={{ display: isOpen ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
      >
        {/* 使用用户上传的图片作为按钮图标 */}
        <img src="/ai_image.png" alt="AI图标" style={{ width: '80%', height: '80%', objectFit: 'contain', borderRadius: '50%' }} />
      </div>

      {/* 聊天窗口 */}
      <div 
        ref={chatContainerRef}
        className="chat-container"
        style={{ display: isOpen ? 'flex' : 'none' }}
      >
        {/* 聊天头部 */}
        <div ref={chatHeaderRef} className="draggable-header">
          <h3>江汉大学AiBlast</h3>
          <div className="header-actions">
            <button className="new-chat-button" onClick={createNewSession}>
              <span className="fas fa-plus"></span>
            </button>
            <button className="history-button" onClick={() => setShowHistory(!showHistory)}>
              <span className="fas fa-history"></span>
            </button>
            <button className="close-button" onClick={handleCloseClick}>
              <span className="fas fa-times"></span>
            </button>
          </div>
        </div>

        {/* 聊天消息区域 */}
        <div className="chat-messages" ref={chatMessagesRef}>
          {messages.map((message, index) => (
            <MessageItem key={index} message={message} />
          ))}
        </div>

        {/* 输入区域 */}
        <div className="chat-input">
          <button 
            className="image-upload-button" 
            title="上传图片"
            onClick={handleImageUpload}
            disabled={isLoading}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            style={{ display: 'none' }} 
            accept="image/*" 
            onChange={handleFileChange} 
          />
          
          {/* 自定义输入框 */}
          <div 
            id="customInput"
            ref={userInputRef as React.RefObject<HTMLDivElement>}
            contentEditable={!isLoading}
            onInput={(e) => {
              const target = e.target as HTMLDivElement;
              setInputValue(target.innerText);
              // 自动调整高度
              target.style.height = 'auto';
              target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
            }}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            className="custom-input"
            // @ts-ignore
            placeholder={imageData ? "关于这张图片，你想问什么..." : "输入你的问题..."}
          ></div>
          
          {/* 停止生成按钮 */}
          <button 
            id="stopButton"
            onClick={handleStopGeneration}
            className={isGenerating ? 'visible' : ''}
          >
            停止
          </button>

          <button 
            id="sendButton"
            onClick={handleSendMessage} 
            disabled={isLoading}
          >
            发送
          </button>
        </div>

        {/* 图片预览 */}
        {imageData && (
          <div className="image-preview-container">
            <div className="image-preview-header">
              <span>已上传图片</span>
              <button onClick={removeImage}>&times;</button>
            </div>
            <div className="image-preview-content">
              <img src={imageData} alt="预览" />
            </div>
          </div>
        )}

        {/* 历史记录面板 */}
        <div className={`history-panel ${showHistory ? 'visible' : ''}`}>
          <div className="history-header">
            <h3>历史对话</h3>
            <button className="history-close" onClick={() => setShowHistory(false)}>&times;</button>
          </div>
          <div className="history-list">
            {chatHistory.length === 0 ? (
              <div className="history-item empty">没有历史对话</div>
            ) : (
              chatHistory.map(session => (
                <div 
                  key={session.id} 
                  className="history-item" 
                  onClick={() => loadSession(session.id)}
                >
                  <div className="title">{session.title || '新对话'}</div>
                  <div className="preview">{session.preview || ''}</div>
                  <div className="date">{session.date}</div>
                  <button 
                    className="delete-button"
                    onClick={(e) => deleteSession(session.id, e)}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// 为全局 Window 对象添加 MathJax 类型
declare global {
  interface Window {
    MathJax: any;
    fixFormulas: () => void;
    reRenderFormulas: () => void;
  }
}

export default ChatAssistant; 