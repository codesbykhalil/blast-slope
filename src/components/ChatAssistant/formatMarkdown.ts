/**
 * 将Markdown文本格式化为HTML
 * 特别处理数学公式、代码块和其他Markdown元素
 */
export const formatMarkdown = (text: string): string => {
  if (!text) return '';
  
  // 是否处于开发模式
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  // 日志辅助函数
  const logInfo = (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.log(message, ...args);
    }
  };
  
  // 临时保存数学公式和代码块
  const placeholders: {id: string, content: string, type: string}[] = [];
  let counter = 0;
  
  // 1. 先保存所有需要保护的内容到占位符
  
  // 保存代码块
  text = text.replace(/```([\s\S]*?)```/g, (match) => {
    const id = `CODEPLACEHOLDER${counter++}`;
    placeholders.push({ id, content: match, type: 'codeblock' });
    return id;
  });
  
  // 保存行内代码
  text = text.replace(/`([^`]+)`/g, (match) => {
    const id = `CODEINLINE${counter++}`;
    placeholders.push({ id, content: match, type: 'inline-code' });
    return id;
  });
  
  // 保存数学公式 - 行间公式 ($$...$$)
  // 改进正则表达式，确保完整捕获
  text = text.replace(/(\$\$)([\s\S]*?)(\$\$)/g, (match) => {
    logInfo('捕获行间公式(完整):', match);
    const id = `MATHDISPLAY${counter++}`;
    placeholders.push({ id, content: match, type: 'math-display' });
    return id;
  });
  
  // 保存数学公式 - 行间公式 (\[ ... \])
  text = text.replace(/(\\\[)([\s\S]*?)(\\\])/g, (match) => {
    logInfo('捕获行间公式(括号完整):', match);
    const id = `MATHDISPLAYBRACKET${counter++}`;
    placeholders.push({ id, content: match, type: 'math-display-bracket' });
    return id;
  });
  
  // 修改行内公式捕获，确保准确匹配
  // 使用单独的函数处理$...$格式
  const processInlineMath = (text: string): string => {
    let result = text;
    // 使用正则表达式找出所有可能的行内公式，排除误匹配情况
    const pattern = /(\$)([^\$\n]+?)(\$)/g;
    let match;
    let positions: Array<{ start: number, end: number, content: string }> = [];
    
    // 首先找出所有可能的匹配位置
    while ((match = pattern.exec(result)) !== null) {
      const startPos = match.index;
      const endPos = pattern.lastIndex;
      const fullMatch = match[0];
      const before = startPos > 0 ? result[startPos - 1] : '';
      const after = endPos < result.length ? result[endPos] : '';
      
      // 检查是否为真正的数学公式，排除货币符号等情况
      // 例如 $100 不是公式，而 $x$ 是公式
      if (
        // 前面不是反斜杠（避免转义）
        before !== '\\' &&
        // 后面不是字母或数字（避免货币符号）
        !/[a-zA-Z0-9]/.test(after) &&
        // 前面不是字母（避免变量后的货币符号）
        !/[a-zA-Z]/.test(before)
      ) {
        positions.push({ start: startPos, end: endPos, content: fullMatch });
      }
    }
    
    // 从后向前处理，避免位置变化
    for (let i = positions.length - 1; i >= 0; i--) {
      const { start, end, content } = positions[i];
      logInfo('捕获行内公式(完整):', content);
      const id = `MATHINLINE${counter++}`;
      placeholders.push({ id, content, type: 'math-inline' });
      result = result.substring(0, start) + id + result.substring(end);
    }
    
    return result;
  };
  
  // 处理行内公式
  text = processInlineMath(text);
  
  // 保存数学公式 - 行内公式 (\( ... \))
  text = text.replace(/(\\\()([\s\S]*?)(\\\))/g, (match) => {
    logInfo('捕获行内公式(括号完整):', match);
    const id = `MATHINLINEPAREN${counter++}`;
    placeholders.push({ id, content: match, type: 'math-inline-paren' });
    return id;
  });
  
  // 2. 处理Markdown格式化
  
  // 添加对特殊标记的处理
  text = text.replace(/===(.*?)====/g, '<div class="special-marker">$1</div>');
  
  // 确保等号和中括号正确显示
  text = text.replace(/(?<![`$])\[(?![`$])/g, '&#91;');
  text = text.replace(/(?<![`$])\](?![`$])/g, '&#93;');
  text = text.replace(/===/g, '&#61;&#61;&#61;');
  
  // 表格处理的增强版本 - 识别并组合相关的表头和表格
  const enhancedTableProcessing = (text: string): string => {
    // 识别像 "参数类别 | 硬岩取值 | 软岩取值 | 特殊说明" 这样的表头行
    // 这些行通常只有竖线分隔，没有其他特殊格式
    const tableHeaderRegex = /^([^|\n]+\|[^|\n]+\|[^|\n]+(\|[^|\n]+)*)\s*$/gm;
    
    // 存储已处理的表格区域，避免重复处理
    const processedRegions: [number, number][] = [];
    
    return text.replace(tableHeaderRegex, (headerMatch, _, offset) => {
      // 检查这个区域是否已经被处理过
      if (processedRegions.some(([start, end]) => offset >= start && offset < end)) {
        return headerMatch; // 已经处理过，跳过
      }
      
      // 检查下一行是否是表格的开始
      const linesAfter = text.slice(offset + headerMatch.length).split('\n');
      const nextNonEmptyLine = linesAfter.find(line => line.trim().length > 0);
      
      // 如果下一个非空行看起来是表格（含有足够多的竖线）
      if (nextNonEmptyLine && (nextNonEmptyLine.match(/\|/g) || []).length >= 3) {
        // 这可能是表头，尝试查找整个表格块
        let tableEndIndex = 0;
        let foundTableEnd = false;
        
        for (let i = 0; i < linesAfter.length; i++) {
          if (linesAfter[i].trim().length === 0 || 
              linesAfter[i].startsWith('#') || 
              (linesAfter[i].match(/\|/g) || []).length < 2) {
            tableEndIndex = i;
            foundTableEnd = true;
            break;
          }
        }
        
        if (!foundTableEnd) {
          tableEndIndex = linesAfter.length;
        }
        
        // 提取表格内容
        const tableBody = linesAfter.slice(0, tableEndIndex).join('\n');
        
        // 如果表格内容不为空，创建完整的表格HTML
        if (tableBody.trim()) {
          logInfo('检测到表格标题行，合并处理...');
          
          // 记录此区域已处理
          const fullMatchLength = headerMatch.length + 1 + tableBody.length; // +1 for newline
          processedRegions.push([offset, offset + fullMatchLength]);
          
          // 将标题行格式化为表格形式
          const headers = headerMatch
            .split('|')
            .map(head => head.trim())
            .filter(head => head);
            
          // 创建表格HTML
          let tableHtml = '<div class="table-container"><table>';
          
          // 添加表头
          tableHtml += '<thead><tr>';
          headers.forEach(header => {
            tableHtml += `<th>${header}</th>`;
          });
          tableHtml += '</tr></thead>';
          
          // 处理表格内容
          const rows = tableBody.split('\n').filter(row => row.trim());
          
          if (rows.length > 0) {
            tableHtml += '<tbody>';
            
            rows.forEach(row => {
              // 确保这是一个表格行（包含足够的竖线）
              if ((row.match(/\|/g) || []).length >= 2) {
                const cells = row
                  .split('|')
                  .map(cell => cell.trim())
                  .filter((_, i, arr) => i > 0 && i < arr.length - 1); // 去除首尾空单元格
                
                tableHtml += '<tr>';
                cells.forEach(cell => {
                  tableHtml += `<td>${cell}</td>`;
                });
                tableHtml += '</tr>';
              }
            });
            
            tableHtml += '</tbody>';
          }
          
          tableHtml += '</table></div>';
          
          // 我们需要同时替换标题行和表格内容
          // 标记此处已生成表格，避免后续重复处理
          return `<div class="table-processed"></div>${tableHtml}`;
        }
      }
      
      // 如果不符合表格模式，保持原样
      return headerMatch;
    });
  };

  // 应用增强的表格处理
  text = enhancedTableProcessing(text);
  
  // 过滤掉已处理的表格区域
  text = text.replace(/<div class="table-processed"><\/div>/g, '');
  
  // 基本表格处理 - 使用更简单的检测方法
  // 找到看起来像表格的内容并进行处理
  const processMarkdownTables = (text: string): string => {
    const lines = text.split('\n');
    let inTable = false;
    let tableStart = -1;
    let result = [];
    
    for (let i = 0; i < lines.length; i++) {
      // 检测表格开始
      if (!inTable && 
          i < lines.length - 2 && 
          lines[i].includes('|') && 
          lines[i+1].includes('|') && 
          /^\s*\|[\s\-:]*\|/.test(lines[i+1])) {
        inTable = true;
        tableStart = i;
        continue;
      }
      
      // 检测表格结束
      if (inTable && (
          i === lines.length - 1 || 
          !lines[i].includes('|') || 
          lines[i].trim() === '')
      ) {
        // 处理找到的表格
        const tableLines = lines.slice(tableStart, i);
        if (tableLines.length >= 2) {
          // 有效的表格 (至少有标题行和分隔行)
          let tableHtml = '<div class="table-container"><table>';
          
          // 处理表头
          const headerCells = tableLines[0].trim()
            .replace(/^\||\|$/g, '') // 去除两端的|
            .split('|')
            .map(cell => `<th>${cell.trim()}</th>`)
            .join('');
          
          tableHtml += `<thead><tr>${headerCells}</tr></thead>`;
          
          // 处理表格内容
          tableHtml += '<tbody>';
          for (let j = 2; j < tableLines.length; j++) {
            if (!tableLines[j] || !tableLines[j].trim()) continue;
            
            const rowCells = tableLines[j].trim()
              .replace(/^\||\|$/g, '') // 去除两端的|
              .split('|')
              .map(cell => `<td>${cell.trim()}</td>`)
              .join('');
            
            tableHtml += `<tr>${rowCells}</tr>`;
          }
          
          tableHtml += '</tbody></table></div>';
          
          // 添加处理后的表格HTML
          result.push(tableHtml);
          // 重置表格状态
          inTable = false;
          continue;
        }
      }
      
      // 如果不在表格处理中，添加当前行
      if (!inTable) {
        result.push(lines[i]);
      }
    }
    
    return result.join('\n');
  };
  
  // 应用Markdown表格处理
  text = processMarkdownTables(text);
  
  // 处理标题
  text = text.replace(/^######\s+(.*)$/gm, '<h6>$1</h6>');
  text = text.replace(/^#####\s+(.*)$/gm, '<h5>$1</h5>');
  text = text.replace(/^####\s+(.*)$/gm, '<h4>$1</h4>');
  text = text.replace(/^###\s+(.*)$/gm, '<h3>$1</h3>');
  text = text.replace(/^##\s+(.*)$/gm, '<h2>$1</h2>');
  text = text.replace(/^#\s+(.*)$/gm, '<h1>$1</h1>');
  
  // 处理引用
  text = text.replace(/^>\s+(.*)$/gm, '<blockquote>$1</blockquote>');
  
  // 处理列表 - 有序和无序
  let inList = false;
  let listType = '';
  let listHtml = '';
  
  // 将文本分成行
  const lines = text.split('\n');
  let resultLines = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // 处理无序列表
    const ulMatch = /^(\s*)-\s+(.*)$/.exec(line);
    // 处理有序列表
    const olMatch = /^(\s*)\d+\.\s+(.*)$/.exec(line);
    
    if (ulMatch || olMatch) {
      const match = ulMatch || olMatch;
      const indent = match?.[1]?.length || 0;
      const content = match?.[2] || '';
      const newListType = ulMatch ? 'ul' : 'ol';
      
      if (!inList) {
        // 开始新列表
        inList = true;
        listType = newListType;
        listHtml = `<${listType} class="md-list">\n<li>${content}</li>`;
      } else if (listType !== newListType) {
        // 切换列表类型
        listHtml += `\n</${listType}>\n<${newListType} class="md-list">\n<li>${content}</li>`;
        listType = newListType;
      } else {
        // 继续当前列表
        listHtml += `\n<li>${content}</li>`;
      }
    } else if (inList && line.trim() === '') {
      // 空行结束列表
      resultLines.push(`${listHtml}\n</${listType}>`);
      inList = false;
      listHtml = '';
    } else if (inList) {
      // 其他内容结束列表
      resultLines.push(`${listHtml}\n</${listType}>`);
      inList = false;
      listHtml = '';
      resultLines.push(line);
    } else {
      resultLines.push(line);
    }
  }
  
  // 处理可能未关闭的列表
  if (inList) {
    resultLines.push(`${listHtml}\n</${listType}>`);
  }
  
  // 重新组合处理过的行
  text = resultLines.join('\n');
  
  // 处理强调和加粗
  text = text.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
  text = text.replace(/__(.*?)__/g, '<strong>$1</strong>');
  text = text.replace(/_(.*?)_/g, '<em>$1</em>');
  
  // 处理删除线
  text = text.replace(/~~(.*?)~~/g, '<del>$1</del>');
  
  // 处理水平线
  text = text.replace(/^---+$/gm, '<hr>');
  text = text.replace(/^\*\*\*+$/gm, '<hr>');
  
  // 处理链接
  text = text.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  
  // 处理图片
  text = text.replace(/!\[(.*?)\]\((.*?)\)/g, '<img src="$2" alt="$1" style="max-width:100%;">');
  
  // 3. 恢复所有保存的占位符
  for (const { id, content, type } of placeholders) {
    // 创建精确匹配的正则表达式
    const regex = new RegExp(id, 'g');
    
    if (type === 'codeblock') {
      const code = content.replace(/```(?:(\w+))?\n([\s\S]*?)```/m, (_, lang, codeContent) => {
        return `<pre${lang ? ` data-language="${lang}"` : ''}><code>${codeContent.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>`;
      });
      text = text.replace(regex, code);
    } 
    else if (type === 'inline-code') {
      const code = content.replace(/`(.*?)`/m, (_, codeContent) => {
        return `<code>${codeContent.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code>`;
      });
      text = text.replace(regex, code);
    }
    else if (type === 'math-display') {
      // 不做任何处理，直接使用原始公式内容
      logInfo('恢复行间公式(原始内容):', content);
      // 使用MathJax直接支持的标记包装
      text = text.replace(regex, `<div class="math-display" data-math="display" data-original-formula="${encodeURIComponent(content)}">${content}</div>`);
    }
    else if (type === 'math-display-bracket') {
      // 转换为MathJax格式并保留原始格式
      const converted = content.replace(/^\\\[/, '$$').replace(/\\\]$/, '$$');
      logInfo('恢复行间公式(括号原始内容):', content, '转换为:', converted);
      text = text.replace(regex, `<div class="math-display" data-math="display" data-original-formula="${encodeURIComponent(content)}">${converted}</div>`);
    }
    else if (type === 'math-inline') {
      // 保留内联公式内容
      logInfo('恢复行内公式(原始内容):', content);
      text = text.replace(regex, `<span class="math-inline" data-math="inline" data-original-formula="${encodeURIComponent(content)}">${content}</span>`);
    }
    else if (type === 'math-inline-paren') {
      // 转换为MathJax格式并保留原始内容
      const converted = content.replace(/^\\\(/, '$').replace(/\\\)$/, '$');
      logInfo('恢复行内公式(括号原始内容):', content, '转换为:', converted);
      text = text.replace(regex, `<span class="math-inline" data-math="inline" data-original-formula="${encodeURIComponent(content)}">${converted}</span>`);
    }
  }
  
  // 优化段落处理，减少额外的空行
  text = text.replace(/\n\n/g, '<br>');
  
  // 处理更灵活的表格格式 - 专门针对参数表这种格式
  // 检测连续的多行包含竖线的文本
  const processFlexibleTables = (text: string): string => {
    // 先匹配可能是表格的块 - 连续多行都包含竖线
    const tableBlockRegex = /((?:\|[^\n]*\|\n?){3,})/g;
    return text.replace(tableBlockRegex, (block: string) => {
      // 分析这个块是否是表格
      const lines = block.split('\n').filter(line => line.trim() && line.includes('|'));
      if (lines.length < 3) return block; // 至少需要3行才可能是表格
      
      logInfo('检测到潜在表格:', lines[0]);
      
      // 计算每行的竖线数量
      const pipeCounts = lines.map(line => (line.match(/\|/g) || []).length);
      // 如果大部分行的竖线数量相似，可能是表格
      const avgPipeCount = pipeCounts.reduce((sum: number, count: number) => sum + count, 0) / pipeCounts.length;
      const isLikelyTable = pipeCounts.filter(count => Math.abs(count - avgPipeCount) <= 1).length >= lines.length * 0.7;
      
      if (isLikelyTable) {
        logInfo('确认为表格，正在处理...');
        
        // 创建表格
        let tableHtml = '<div class="table-container"><table>';
        
        // 对于第一行，我们当作表头
        let headerCells = lines[0].replace(/^\||\|$/g, '').split('|');
        tableHtml += '<thead><tr>';
        headerCells.forEach(cell => {
          tableHtml += `<th>${cell.trim()}</th>`;
        });
        tableHtml += '</tr></thead><tbody>';
        
        // 处理后续行
        for (let i = 1; i < lines.length; i++) {
          const cells = lines[i].replace(/^\||\|$/g, '').split('|');
          tableHtml += '<tr>';
          cells.forEach(cell => {
            tableHtml += `<td>${cell.trim()}</td>`;
          });
          tableHtml += '</tr>';
        }
        
        tableHtml += '</tbody></table></div>';
        return tableHtml;
      }
      
      return block;
    });
  };
  
  // 应用灵活表格处理
  text = processFlexibleTables(text);
  
  return text;
};

/**
 * 检测文本中是否包含数学公式
 */
export const containsMathFormula = (text: string): boolean => {
  return /\$\$[\s\S]*?\$\$|\$[^\$\n]+?\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)/g.test(text);
}; 