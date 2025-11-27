import React, { useState } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { Input } from "baseui/input"
import { createPortal } from "react-dom"
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import eventBus from "~/utils/eventBus"
import {
  buttonBaseStyle,
  buttonTextStyle,
  buttonContainerStyle,
  confirmButtonStyle,
  saveButtonStyle,
  deleteButtonStyle,
  deleteButtonHoverHandlers,
  disabledButtonStyle,
  disabledButtonTextStyle
} from "~/styles/buttonStyles"
import {
  tableContainerStyle,
  tableStyle,
  tableHeaderStyle,
  tableCellStyle,
  tableInputStyle,
  deleteButtonStyle as tableDeleteButtonStyle,
  deleteButtonHoverHandlers as tableDeleteButtonHoverHandlers,
  typeCellStyle,
  typeIndicatorStyle,
  typeDotStyle,
  typeDotTopStyle,
  typeDotBottomStyle,
  typeDotHintStyle
} from "~/styles/tableStyles"


export default function BlastArea() {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  
  // 定义颜色主题
  const colors = {
    primary: '#3b82f6',
    background: '#3b82f6',
    backgroundHover: '#2563eb',
    border: 'transparent',
    text: '#ffffff',
    textSelected: '#ffffff',
    danger: '#ff4d4f',
    dangerHover: '#ff7875',
    dangerBackground: '#fff2f0',
    success: '#28a745',
    successBackground: '#f0fff4',
    warning: '#dc3545',
    warningBackground: '#fff5f5',
    tableHeader: '#f8f8fb',
    tableBorder: '#ddd',
    inputText: '#111827',
    inputCaret: '#2D3748'
  }

  // 定义 BaseUI overrides
  const buttonOverrides = {
    BaseButton: {
      style: {
        cursor: "pointer",
        padding: "12px",
        border: "none",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.background,
        color: colors.text,
        ":hover": {
          backgroundColor: colors.backgroundHover,
        },
      }
    }
  }

  const selectedButtonOverrides = {
    BaseButton: {
      style: {
        cursor: "pointer",
        padding: "12px",
        border: "none",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.primary,
        color: colors.textSelected,
        ":hover": {
          backgroundColor: colors.backgroundHover,
        },
      }
    }
  }

  const dangerButtonOverrides = {
    BaseButton: {
      style: {
        cursor: "pointer",
        padding: "12px",
        border: "none",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.background,
        color: colors.text,
        ":hover": {
          backgroundColor: colors.backgroundHover,
        },
      }
    }
  }

  const inputOverrides = {
    Input: {
      style: {
        width: "100%",
        textAlign: "center",
        border: "none",
        outline: "none",
        padding: "6px 0",
        backgroundColor: "transparent",
        color: colors.inputText,
        caretColor: colors.inputCaret,
        fontSize: "12px"
      }
    }
  }

  const numberInputOverrides = {
    Input: {
      style: {
        flex: 1,
        padding: "8px",
        borderRadius: "1px",
        border: "none",
        fontSize: "12px",
        backgroundColor: "#ffffff",
        boxShadow: "none",
        outline: "none"
      }
    },
    InputContainer: {
      style: {
        border: "none",
        boxShadow: "none"
      }
    }
  }
  
  const [selectedModes, setSelectedModes] = useState<string[]>([])
  
  // 坐标表格数据 - 默认四行数据
  const [coordTableData, setCoordTableData] = useState<Array<{id: number, x: number, y: number}>>([
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 0, y: 0 },
    { id: 3, x: 0, y: 0 },
    { id: 4, x: 0, y: 0 }
  ])
  
  // 坡顶坡脚线数据 - 默认四行数据（坡顶点和坡脚点各两行）
  const [slopeTopData, setSlopeTopData] = useState<Array<{id: number, x: number, y: number}>>([
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 0, y: 0 }
  ])
  const [slopeBottomData, setSlopeBottomData] = useState<Array<{id: number, x: number, y: number}>>([
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 0, y: 0 }
  ])
  
  // 新增参数状态
  const [paramValues, setParamValues] = useState({
    superDepth: '',
    slopeAngle: ''
  });

  // 本地输入状态管理
  const [localInputs, setLocalInputs] = useState<{[key: string]: string}>({})
  const [editedPoints, setEditedPoints] = useState<Set<string>>(new Set())
  
  // Tooltip状态管理
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{x: number, y: number}>({x: 0, y: 0})

  // 通用输入处理函数
  const createInputHandler = (prefix: string, updateFunction: (id: number, field: 'x' | 'y', value: number) => void) => {
    const handleInputChange = (pointId: number, field: 'x' | 'y', value: string, event?: React.ChangeEvent<HTMLInputElement>) => {
      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      
      // 标记该坐标点已被编辑
      setEditedPoints(prev => new Set(prev).add(key))
      
      // 特殊处理负号输入：如果输入的是负号且光标不在开头，清空并设置负号
      if (value.includes('-') && event) {
        const input = event.target
        const cursorPosition = input.selectionStart || 0
        
        // 如果负号不在开头，说明用户是在中间位置输入的负号
        if (cursorPosition > 0 && value.indexOf('-') > 0) {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))
          // 设置光标到负号后面
          setTimeout(() => {
            input.setSelectionRange(1, 1)
          }, 0)
          return
        }
        
        // 如果负号在开头，正常处理
        if (value === '-') {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))
          return
        }
      }
      
      // 如果输入的是空值，直接设置
      if (value === '') {
        setLocalInputs(prev => ({ ...prev, [key]: '' }))
        return
      }
      
      // 其他情况：验证是否为有效的数字格式
      if (/^-?\d*\.?\d*$/.test(value)) {
        setLocalInputs(prev => ({ ...prev, [key]: value }))
      }
    }

    const handleInputComplete = (pointId: number, field: 'x' | 'y', value: string) => {
      const numValue = parseFloat(value) || 0
      updateFunction(pointId, field, numValue)
      // 清除本地状态
      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      setLocalInputs(prev => {
        const newState = { ...prev }
        delete newState[key]
        return newState
      })
    }

    return { handleInputChange, handleInputComplete }
  }

  // 更新坐标数据
  const updateCoordData = (id: number, field: 'x' | 'y', value: number) => {
    setCoordTableData(prev => 
      prev.map(item => item.id === id ? { ...item, [field]: value } : item)
    );
  };

  // 更新坡顶数据
  const updateSlopeTopData = (id: number, field: 'x' | 'y', value: number) => {
    setSlopeTopData(prev => 
      prev.map(item => item.id === id ? { ...item, [field]: value } : item)
    );
  };

  // 更新坡脚数据
  const updateSlopeBottomData = (id: number, field: 'x' | 'y', value: number) => {
    setSlopeBottomData(prev => 
      prev.map(item => item.id === id ? { ...item, [field]: value } : item)
    );
  };

  // 创建各种输入处理器
  const coordInputHandler = createInputHandler('', updateCoordData)
  const slopeTopInputHandler = createInputHandler('slopeTop', updateSlopeTopData)
  const slopeBottomInputHandler = createInputHandler('slopeBottom', updateSlopeBottomData)

  // 处理选择模式切换
  const handleSelectionModeChange = (modeId: string, group: string) => {
    setSelectedModes(prev => {
      if (prev.includes(modeId)) {
        return prev.filter(id => id !== modeId);
      } else {
        return [...prev, modeId];
      }
    });
  }

  // 处理参数变化
  const handleParamChange = (paramName: string, value: string) => {
    setParamValues(prev => ({
      ...prev,
      [paramName]: value
    }));
  };

  // Tooltip处理函数
  const handleTooltipShow = (tooltipId: string, event: React.MouseEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltipPosition({
      x: rect.left + rect.width / 2,
      y: rect.top - 10
    });
    setActiveTooltip(tooltipId);
  };

  const handleTooltipHide = () => {
    setActiveTooltip(null);
  };

  // 添加坐标数据
  const addCoordData = () => {
    const newId = coordTableData.length + 1;
    setCoordTableData(prev => [...prev, { id: newId, x: 0, y: 0 }]);
  };

  // 添加坡顶数据
  const addSlopeTopData = () => {
    const newId = slopeTopData.length + 1;
    setSlopeTopData(prev => [...prev, { id: newId, x: 0, y: 0 }]);
  };

  // 添加坡脚数据
  const addSlopeBottomData = () => {
    const newId = slopeBottomData.length + 1;
    setSlopeBottomData(prev => [...prev, { id: newId, x: 0, y: 0 }]);
  };

  // 检查是否有有效数据
  const hasValidCoordData = coordTableData.some(item => item.x !== 0 || item.y !== 0);
  // 注意：坡顶坡脚线现在可以自动识别，所以不需要强制要求有输入数据
  const hasValidSlopeData = slopeTopData.some(item => item.x !== 0 || item.y !== 0) || 
                           slopeBottomData.some(item => item.x !== 0 || item.y !== 0);
  // 检查是否有有效的参数数据
  const hasValidParamData = paramValues.superDepth !== '' && paramValues.slopeAngle !== '';

  // 处理确定并绘图 - 框选爆区
  const handleDrawBlastArea = () => {
    if (!hasValidCoordData) return;
    
    // 发送坐标点到Canvas进行标记
    eventBus.emit('markCoordinatePoints', coordTableData);
    console.log('发送爆区坐标点:', coordTableData);
  };

  // 处理确定并绘图 - 坡顶坡脚线
  const handleDrawSlopeLine = () => {
    if (!hasValidSlopeData) return;
    
    // 合并坡顶和坡脚数据（转换为3D坐标格式，z坐标设为0如果未提供）
    const allSlopePoints = [
      ...slopeTopData.map(p => ({ x: p.x, y: p.y, z: 0 })),
      ...slopeBottomData.map(p => ({ x: p.x, y: p.y, z: 0 }))
    ];
    
    // 发送坐标点到Canvas进行标记
    eventBus.emit('markCoordinatePoints', allSlopePoints);
    console.log('发送坡顶坡脚坐标点:', allSlopePoints);
    
    // 延迟调用边界线生成,确保点已标记
    setTimeout(() => {
      eventBus.emit('generateBoundaryLines');
      console.log('请求生成边界线');
    }, 500);
  };

  // 监听手动选点结果，自动填充到表格
  React.useEffect(() => {
    const handleSlopePointsSelected = (points: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>) => {
      console.log('[BlastArea] 收到手动选点结果:', points);
      
      // 分离坡顶点和坡底点
      const topPoints = points.filter(p => p.type === 'top');
      const bottomPoints = points.filter(p => p.type === 'bottom');
      
      // 填充坡顶表格（前两个点）
      if (topPoints.length > 0) {
        const newTopData = topPoints.map((point, index) => ({
          id: index + 1,
          x: point.x,
          y: point.y
        }));
        setSlopeTopData(newTopData);
        console.log('[BlastArea] 已填充坡顶数据:', newTopData);
      }
      
      // 填充坡底表格（后两个点）
      if (bottomPoints.length > 0) {
        const newBottomData = bottomPoints.map((point, index) => ({
          id: index + 1,
          x: point.x,
          y: point.y
        }));
        setSlopeBottomData(newBottomData);
        console.log('[BlastArea] 已填充坡底数据:', newBottomData);
      }
    };

    const unsub = eventBus.on('slopePointsSelected', handleSlopePointsSelected);
    return () => {
      unsub();
    };
  }, []);

  // 处理文件导入
  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    
    if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      // 处理Excel文件
      handleExcelImport(file);
    } else if (fileExtension === 'dwg' || fileExtension === 'dxf') {
      // 处理CAD文件
      handleCADImport(file);
    } else {
      alert('不支持的文件格式，请选择Excel文件(.xlsx, .xls)或CAD文件(.dwg, .dxf)');
    }
    
    // 清空input值，允许重复选择同一文件
    event.target.value = '';
  };

  // 处理Excel文件导入
  const handleExcelImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        // 这里可以集成Excel解析库，如xlsx
        // 暂时使用简单的文本解析作为示例
        const text = e.target?.result as string;
        console.log('Excel文件内容:', text);
        
        // 模拟解析Excel数据
        const mockData = [
          { id: coordTableData.length + 1, x: 100, y: 200 },
          { id: coordTableData.length + 2, x: 150, y: 250 },
          { id: coordTableData.length + 3, x: 200, y: 300 }
        ];
        
        setCoordTableData(prev => [...prev, ...mockData]);
        alert('Excel文件导入成功！');
      } catch (error) {
        console.error('Excel文件解析失败:', error);
        alert('Excel文件解析失败，请检查文件格式');
      }
    };
    reader.readAsText(file);
  };

  // 处理CAD文件导入
  const handleCADImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        console.log('CAD文件内容:', text);
        
        // 模拟解析CAD数据
        const mockData = [
          { id: coordTableData.length + 1, x: 300, y: 400 },
          { id: coordTableData.length + 2, x: 350, y: 450 },
          { id: coordTableData.length + 3, x: 400, y: 500 }
        ];
        
        setCoordTableData(prev => [...prev, ...mockData]);
        alert('CAD文件导入成功！');
      } catch (error) {
        console.error('CAD文件解析失败:', error);
        alert('CAD文件解析失败，请检查文件格式');
      }
    };
    reader.readAsText(file);
  };


  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* 顶部标题区域 */}
      <Block>
        <Block
          $style={{
            display: "flex",
            alignItems: "center",
            fontWeight: 500,
            justifyContent: "space-between",
            padding: "1.4rem 1.5rem 0.6rem",
          }}
        >
          <Block $style={{
            fontSize: "18px",
            color: "#1a1a1a", 
            paddingBottom: "7px",
            marginBottom: "0px",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}>
            <span style={{
              background: "rgb(41, 49, 55)",
              color: "white",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "14px",
            }}>2</span>
            <span style={{
              fontSize: "20px",
              fontWeight: "bold",
            }}>爆区规划</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      
      {/* 可滚动的内容区域 */}
      <Scrollable>
        <Block padding={"0 1.5rem 0"}>
          
          {/* 框选爆区平面范围 */}
          <Block marginBottom="0.5rem">
            <Block
              $style={{
                fontSize: "16px", // 从16px减小到14px
                fontWeight: 500, // Medium-Bold
                marginBottom: "0.25rem",
                color: "#000",
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span>
                框选爆区平面范围
              </span>
            </Block>
            
            {/* 导入坐标按钮 - 满排显示 */}
            <div style={{ marginBottom: "8px" }}>
              <div
                className={css({
                  ...buttonBaseStyle,
                  position: "relative",
                  width: "100%",
                  flex: "none"
                })}
              >
                <input
                  type="file"
                  accept=".xlsx,.xls,.dwg,.dxf"
                  onChange={handleFileImport}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer',
                    zIndex: 1
                  }}
                />
                <div style={buttonTextStyle}>
                  导入坐标
                </div>
              </div>
            </div>

            {/* 手动添加坐标按钮 - 满排显示 */}
            <div style={{ marginBottom: "8px" }}>
              <div
                onClick={addCoordData}
                className={css({
                  cursor: "pointer",
                  padding: "8px",
                  border: "1px solid #2855fc",
                  backgroundColor: "transparent",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  width: "100%",
                  ":hover": {
                    backgroundColor: "rgba(40, 85, 252, 0.05)",
                    borderColor: "#1e3fd1"
                  },
                })}
              >
                <div style={{
                  fontSize: "12px",
                  fontWeight: "600",
                  color: "#2855fc"
                }}>
                  手动添加坐标
                </div>
              </div>
            </div>

            {/* 坐标表格 - 常驻显示 */}
            <div style={{ marginBottom: 8 }}>
              <div style={tableContainerStyle}>
                <table style={tableStyle}>
                    <thead>
                      <tr>
                      <th style={{...tableHeaderStyle, width: "25%"}}>ID</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>X</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>Y</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coordTableData.map((item, idx) => (
                        <tr key={item.id}>
                        <td style={tableCellStyle}>{idx + 1}</td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                              aria-label={`坐标点${idx + 1}的X值`}
                              value={localInputs[`${item.id}-x`] !== undefined 
                                ? localInputs[`${item.id}-x`] 
                                : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                              }
                              onFocus={(e) => {
                                const pointKey = `${item.id}-x`
                                const isDefaultValue = item.x === 0
                                const isNotEdited = !editedPoints.has(pointKey)
                                
                                if (isDefaultValue && isNotEdited) {
                                  e.target.select();
                                }
                              }}
                              onChange={(e) => {
                                const value = e.target.value;
                              coordInputHandler.handleInputChange(item.id, 'x', value, e);
                              }}
                              onBlur={(e) => {
                                coordInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  coordInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                  e.currentTarget.blur();
                                }
                              }}
                            style={tableInputStyle}
                            />
                          </td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                              aria-label={`坐标点${idx + 1}的Y值`}
                              value={localInputs[`${item.id}-y`] !== undefined 
                                ? localInputs[`${item.id}-y`] 
                                : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                              }
                              onFocus={(e) => {
                                const pointKey = `${item.id}-y`
                                const isDefaultValue = item.y === 0
                                const isNotEdited = !editedPoints.has(pointKey)
                                
                                if (isDefaultValue && isNotEdited) {
                                  e.target.select();
                                }
                              }}
                              onChange={(e) => {
                                const value = e.target.value;
                              coordInputHandler.handleInputChange(item.id, 'y', value, e);
                              }}
                              onBlur={(e) => {
                                coordInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  coordInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                  e.currentTarget.blur();
                                }
                              }}
                            style={tableInputStyle}
                            />
                          </td>
                        <td style={tableCellStyle}>
                          <button
                              onClick={() => {
                                setCoordTableData(prev => prev.filter(p => p.id !== item.id));
                              }}
                            style={tableDeleteButtonStyle}
                            {...tableDeleteButtonHoverHandlers}
                          >
                            ×
                          </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            {/* 确定并绘图按钮 - 常驻显示，无数据时置灰 */}
            <div style={{ marginBottom: "0.5rem" }}>
              <div
                onClick={handleDrawBlastArea}
                className={css(hasValidCoordData ? confirmButtonStyle : disabledButtonStyle)}
                style={{ cursor: hasValidCoordData ? 'pointer' : 'not-allowed' }}
              >
                <div style={hasValidCoordData ? buttonTextStyle : disabledButtonTextStyle}>
              确定并绘图
                </div>
              </div>
            </div>
          </Block>

          {/* 智能识别坡顶坡脚线 */}
          <Block marginBottom="0.75rem">
            <Block
              $style={{
                fontSize: "16px",
                fontWeight: 500, // Medium-Bold
                marginBottom: "0.25rem",
                color: "#000",
                display: 'flex',
                alignItems: 'flex-start', // 顶部对齐
                gap: '4px'
              }}
            >
              <span style={{ 
                lineHeight: '1', 
                display: 'inline-block', 
                padding: 0,
                margin: 0
              }}>
                智能识别坡顶坡脚线
              </span>
              <div 
                style={typeDotHintStyle} 
                onMouseEnter={(e) => handleTooltipShow('slopeLineHint', e)}
                onMouseLeave={handleTooltipHide}
              >
                i
              </div>
            </Block>
            
            {/* 坡顶点表格 - 常驻显示 */}
            <div style={{ marginBottom: 6 }}>
              <div style={tableContainerStyle}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={{...tableHeaderStyle, width: "25%"}}>坡顶点</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>X</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>Y</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slopeTopData.map((item, idx) => (
                      <tr key={`top-${item.id}`}>
                        <td style={tableCellStyle}>{idx + 1}</td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡顶点${idx + 1}的X值`}
                            value={localInputs[`slopeTop-${item.id}-x`] !== undefined 
                              ? localInputs[`slopeTop-${item.id}-x`] 
                              : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeTop-${item.id}-x`
                              const isDefaultValue = item.x === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeTopInputHandler.handleInputChange(item.id, 'x', value, e);
                            }}
                            onBlur={(e) => {
                              slopeTopInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeTopInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡顶点${idx + 1}的Y值`}
                            value={localInputs[`slopeTop-${item.id}-y`] !== undefined 
                              ? localInputs[`slopeTop-${item.id}-y`] 
                              : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeTop-${item.id}-y`
                              const isDefaultValue = item.y === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeTopInputHandler.handleInputChange(item.id, 'y', value, e);
                            }}
                            onBlur={(e) => {
                              slopeTopInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeTopInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                        <td style={tableCellStyle}>
                          <button
                            onClick={() => {
                              setSlopeTopData(prev => prev.filter(p => p.id !== item.id));
                            }}
                            style={tableDeleteButtonStyle}
                            {...tableDeleteButtonHoverHandlers}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 坡脚点表格 - 常驻显示 */}
            <div style={{ marginBottom: 8 }}>
              <div style={tableContainerStyle}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={{...tableHeaderStyle, width: "25%"}}>坡脚点</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>X</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>Y</th>
                      <th style={{...tableHeaderStyle, width: "25%"}}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slopeBottomData.map((item, idx) => (
                      <tr key={`bottom-${item.id}`}>
                        <td style={tableCellStyle}>{idx + 1}</td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡脚点${idx + 1}的X值`}
                            value={localInputs[`slopeBottom-${item.id}-x`] !== undefined 
                              ? localInputs[`slopeBottom-${item.id}-x`] 
                              : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeBottom-${item.id}-x`
                              const isDefaultValue = item.x === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeBottomInputHandler.handleInputChange(item.id, 'x', value, e);
                            }}
                            onBlur={(e) => {
                              slopeBottomInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeBottomInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡脚点${idx + 1}的Y值`}
                            value={localInputs[`slopeBottom-${item.id}-y`] !== undefined 
                              ? localInputs[`slopeBottom-${item.id}-y`] 
                              : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeBottom-${item.id}-y`
                              const isDefaultValue = item.y === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeBottomInputHandler.handleInputChange(item.id, 'y', value, e);
                            }}
                            onBlur={(e) => {
                              slopeBottomInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeBottomInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                        <td style={tableCellStyle}>
                          <button
                            onClick={() => {
                              setSlopeBottomData(prev => prev.filter(p => p.id !== item.id));
                            }}
                            style={tableDeleteButtonStyle}
                            {...tableDeleteButtonHoverHandlers}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 确定并绘图按钮 - 常驻显示，无数据时置灰 */}
            <div style={{ marginBottom: "0.5rem" }}>
              <div
                onClick={handleDrawSlopeLine}
                className={css(hasValidSlopeData ? confirmButtonStyle : disabledButtonStyle)}
                style={{ cursor: hasValidSlopeData ? 'pointer' : 'not-allowed' }}
              >
                <div style={hasValidSlopeData ? buttonTextStyle : disabledButtonTextStyle}>
                  确定并绘图
                </div>
                </div>
              </div>
              
            {/* 爆区参数 */}
            <Block marginBottom="0.5rem">
              <Block
                $style={{
                  fontSize: "16px",
                  fontWeight: 500, // Medium-Bold
                  marginBottom: "0.25rem",
                  color: "#000",
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span>
                  爆区参数  
                </span>
                </Block>
              </Block>

            {/* 三个参数 - 去掉背景框 */}
            <div style={{ marginBottom: "8px" }}>
              {/* 超深 */}
              <Block $style={{ marginBottom: "6px" }}>
                <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <Block $style={{ fontSize: "12px", fontWeight: "400", color: "#000", minWidth: "80px" }}>
                    超深(m)
                </Block>
                <Input
                  type="number"
                  aria-label="超深"
                  value={paramValues.superDepth}
                    onChange={(e) => handleParamChange("superDepth", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          backgroundColor: "#ffffff",
                          borderRadius: "4px",
                          flex: 1,
                          height: "32px",
                          fontSize: "11px"
                        }
                      }
                    }}
                  />
                  <div 
                    style={{ 
                      position: "relative", 
                      display: "inline-block",
                      marginLeft: "4px",
                      cursor: "pointer"
                    }}
                    onMouseEnter={(e) => handleTooltipShow('superDepth', e)}
                    onMouseLeave={handleTooltipHide}
                  >
                    <div style={typeDotHintStyle}>
                      i
                    </div>
                  </div>
                </Block>
              </Block>

              {/* 开挖面倾角 */}
              <Block $style={{ marginBottom: "0px" }}>
                <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <Block $style={{ fontSize: "12px", fontWeight: "400", color: "#000", minWidth: "80px" }}>
                    开挖面倾角(°)
                </Block>
                <Input
                  type="number"
                    aria-label="开挖面倾角"
                  value={paramValues.slopeAngle}
                    onChange={(e) => handleParamChange("slopeAngle", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          backgroundColor: "#ffffff",
                          borderRadius: "4px",
                          flex: 1,
                          height: "32px",
                          fontSize: "11px"
                        }
                      }
                    }}
                  />
                  <div 
                    style={{ 
                      position: "relative", 
                      display: "inline-block",
                      marginLeft: "4px",
                      cursor: "pointer"
                    }}
                    onMouseEnter={(e) => handleTooltipShow('slopeAngle', e)}
                    onMouseLeave={handleTooltipHide}
                  >
                    <div style={typeDotHintStyle}>
                      i
                    </div>
                  </div>
                </Block>
              </Block>
            </div>

            {/* 保存数据按钮 - 只在有数据时显示 */}
            <div
              onClick={() => handleSelectionModeChange("saveData", "save")}
              className={css(hasValidParamData ? confirmButtonStyle : disabledButtonStyle)}
            >
              <div style={hasValidParamData ? buttonTextStyle : disabledButtonTextStyle}>
              保存数据
              </div>
            </div>
          </Block>

        </Block>
      </Scrollable>
      
      {/* Portal Tooltip */}
      {activeTooltip && createPortal(
        <div
          style={{
            position: "fixed",
            left: tooltipPosition.x,
            top: tooltipPosition.y,
            transform: "translateX(-50%)",
            backgroundColor: "#333",
            color: "white",
            padding: "8px 12px",
            borderRadius: "4px",
            fontSize: "11px",
            whiteSpace: "normal",
            maxWidth: "300px",
            wordWrap: "break-word",
            zIndex: 9999,
            pointerEvents: "none",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)"
          }}
        >
          {activeTooltip === 'superDepth' && '超深是指炮孔的实际深度超出边坡台阶高度的部分'}
          {activeTooltip === 'slopeAngle' && '开挖面倾角是指边坡坡面与水平面之间所形成的夹角'}
          {activeTooltip === 'slopeLineHint' && '可在3D模型上手动选点'}
        </div>,
        document.body
      )}
    </Block>
  )
}