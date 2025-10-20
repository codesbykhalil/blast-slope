import React, { useState } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { Input } from "baseui/input"
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"


export default function BlastArea() {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  
  // 定义颜色主题
  const colors = {
    primary: '#a1c6d4',
    background: '#f0f8ff',
    backgroundHover: '#f5f5f5',
    border: '#e0e0e0',
    text: '#333',
    textSelected: '#000',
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
        border: "2px solid",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.background,
        borderColor: "transparent",
        boxShadow: `0 0 0 1px ${colors.border}`,
        ":hover": {
          borderColor: colors.primary,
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
        border: "2px solid",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        boxShadow: "none",
        color: colors.textSelected,
        ":hover": {
          borderColor: colors.primary,
          backgroundColor: colors.primary,
        },
      }
    }
  }

  const dangerButtonOverrides = {
    BaseButton: {
      style: {
        cursor: "pointer",
        padding: "12px",
        border: "2px solid",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.background,
        borderColor: "transparent",
        boxShadow: `0 0 0 1px ${colors.border}`,
        ":hover": {
          borderColor: colors.danger,
          backgroundColor: colors.dangerBackground,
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
  
  // 坐标表格数据
  const [coordTableData, setCoordTableData] = useState<Array<{id: number, x: number, y: number}>>([])
  
  // 坡顶坡脚线数据
  const [slopeTopData, setSlopeTopData] = useState<Array<{id: number, x: number, y: number}>>([])
  const [slopeBottomData, setSlopeBottomData] = useState<Array<{id: number, x: number, y: number}>>([])
  
  // 新增参数状态
  const [paramValues, setParamValues] = useState({
    slopeBottomElevation: '',
    superDepth: '',
    slopeAngle: ''
  });

  // 本地输入状态管理
  const [localInputs, setLocalInputs] = useState<{[key: string]: string}>({})
  const [editedPoints, setEditedPoints] = useState<Set<string>>(new Set())

  // 通用输入处理函数
  const createInputHandler = (prefix: string, updateFunction: (id: number, field: 'x' | 'y', value: number) => void) => {
    const handleInputChange = (pointId: number, field: 'x' | 'y', value: string, event?: React.ChangeEvent<HTMLInputElement>) => {
      const key = `${prefix}-${pointId}-${field}`
      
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
      const key = `${prefix}-${pointId}-${field}`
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
            padding: "1.4rem 1.5rem",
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
          <Block marginBottom="1rem">
            <Block
              $style={{
                fontSize: "16px",
                fontWeight: 500,
                marginBottom: "0.5rem",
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
            
            {/* 导入坐标和添加坐标按钮 - 并排显示 */}
            <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "center", gap: "8px" }}>
              {/* 导入坐标按钮 */}
              <div style={{ position: 'relative', flex: "1" }}>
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
                <div
                  onClick={() => handleSelectionModeChange("importCoords", "import")}
                  className={css({
                    cursor: "pointer",
                    padding: "12px",
                    border: "2px solid",
                    borderColor: selectedModes.includes("importCoords") ? "#a1c6d4" : "transparent",
                    backgroundColor: selectedModes.includes("importCoords") ? "#a1c6d4" : "#f0f8ff",
                    boxShadow: selectedModes.includes("importCoords") ? "none" : "0 0 0 1px #e0e0e0",
                    borderRadius: "8px",
                    transition: "all 0.2s",
                    textAlign: "center",
                    flex: "1",
                    ":hover": {
                      borderColor: "#a1c6d4",
                      backgroundColor: selectedModes.includes("importCoords") ? "#a1c6d4" : "#f5f5f5",
                    },
                  })}
                >
                  <div style={{ fontSize: "12px", fontWeight: "500", color: selectedModes.includes("importCoords") ? "#000" : "#333" }}>
                    导入坐标
                  </div>
                </div>
              </div>
              
              {/* 添加坐标按钮 */}
              <div
                onClick={addCoordData}
                className={css({
                  cursor: "pointer",
                  padding: "12px",
                  border: "2px solid",
                  borderColor: "transparent",
                  backgroundColor: "#f0f8ff",
                  boxShadow: "0 0 0 1px #e0e0e0",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  flex: "1",
                  ":hover": {
                    borderColor: "#a1c6d4",
                    backgroundColor: "#f5f5f5",
                  },
                })}
              >
                <div style={{ fontSize: "12px", fontWeight: "500", color: "#333" }}>
                  手动添加坐标
                </div>
              </div>
            </div>

            {/* 坐标表格 - 只在有数据时显示 */}
            {coordTableData.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{
                  width: "100%",
                  backgroundColor: "white",
                  fontSize: "12px"
                }}>
                  <table style={{
                    width: "100%",
                    borderCollapse: "collapse"
                  }}>
                    <thead>
                      <tr>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "25%" }}>ID</th>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "25%" }}>X</th>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "25%" }}>Y</th>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "25%" }}>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coordTableData.map((item, idx) => (
                        <tr key={item.id}>
                          <td style={{ padding: "6px", border: "1px solid #ddd", textAlign: "center" }}>{idx + 1}</td>
                          <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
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
                              style={{
                                width: "100%",
                                textAlign: "center",
                                border: "none",
                                outline: "none",
                                padding: "6px 0",
                                backgroundColor: "transparent",
                                color: "#111827",
                                caretColor: "#2D3748"
                              }}
                            />
                          </td>
                          <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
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
                              style={{
                                width: "100%",
                                textAlign: "center",
                                border: "none",
                                outline: "none",
                                padding: "6px 0",
                                backgroundColor: "transparent",
                                color: "#111827",
                                caretColor: "#2D3748"
                              }}
                            />
                          </td>
                          <td style={{ padding: "0px", border: "1px solid #ddd", textAlign: "center" }}>
                            <button
                              onClick={() => {
                                setCoordTableData(prev => prev.filter(p => p.id !== item.id));
                              }}
                              style={{
                                padding: "0px 4px",
                                backgroundColor: "#ff4d4f",
                                color: "white",
                                border: "none",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontSize: "12px",
                                transition: "all 0.3s ease",
                                boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                                letterSpacing: "0",
                                width: "30px"
                              }}
                              onMouseOver={(e) => {
                                e.currentTarget.style.backgroundColor = "#ff7875";
                              }}
                              onMouseOut={(e) => {
                                e.currentTarget.style.backgroundColor = "#ff4d4f";
                              }}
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
            )}

            {/* 确定并绘图按钮 - 只在有数据时显示 */}
            {coordTableData.length > 0 && (
              <div style={{ marginBottom: "1rem" }}>
                <div
                  onClick={() => handleSelectionModeChange("confirmDrawBlastArea", "drawBlastArea")}
                  className={css({
                    cursor: "pointer",
                    padding: "12px",
                    border: "2px solid",
                    borderColor: selectedModes.includes("confirmDrawBlastArea") ? "#a1c6d4" : "transparent",
                    backgroundColor: selectedModes.includes("confirmDrawBlastArea") ? "#a1c6d4" : "#f0f8ff",
                    boxShadow: selectedModes.includes("confirmDrawBlastArea") ? "none" : "0 0 0 1px #e0e0e0",
                    borderRadius: "8px",
                    transition: "all 0.2s",
                    textAlign: "center",
                    width: "100%",
                    ":hover": {
                      borderColor: "#a1c6d4",
                      backgroundColor: selectedModes.includes("confirmDrawBlastArea") ? "#a1c6d4" : "#f5f5f5",
                    },
                  })}
                >
                  <div style={{ 
                    fontSize: "12px", 
                    fontWeight: "500", 
                    color: selectedModes.includes("confirmDrawBlastArea") ? "#000" : "#333"
                  }}>
                    确定并绘图
                  </div>
                </div>
              </div>
            )}
          </Block>

          {/* 智能识别坡顶坡脚线 */}
          <Block marginBottom="1rem">
            <Block
              $style={{
                fontSize: "16px",
                fontWeight: 500,
                marginBottom: "0.5rem",
                color: "#000",
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span>
                智能识别坡顶坡脚线
              </span>
            </Block>
            

            {/* 添加坡顶坡脚点按钮 */}
            <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "center", gap: "8px" }}>
              {/* 添加坡顶点按钮 */}
              <div
                onClick={addSlopeTopData}
                className={css({
                  cursor: "pointer",
                  padding: "12px",
                  border: "2px solid",
                  borderColor: "transparent",
                  backgroundColor: "#f0f8ff",
                  boxShadow: "0 0 0 1px #e0e0e0",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  flex: "1",
                  ":hover": {
                    borderColor: "#28a745",
                    backgroundColor: "#f0fff4",
                  },
                })}
              >
                <div style={{ fontSize: "12px", fontWeight: "500", color: "#333" }}>
                  添加坡顶点
                </div>
              </div>
              
              {/* 添加坡脚点按钮 */}
              <div
                onClick={addSlopeBottomData}
                className={css({
                  cursor: "pointer",
                  padding: "12px",
                  border: "2px solid",
                  borderColor: "transparent",
                  backgroundColor: "#f0f8ff",
                  boxShadow: "0 0 0 1px #e0e0e0",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  flex: "1",
                  ":hover": {
                    borderColor: "#ffa500",
                    backgroundColor: "#fff5e6",
                  },
                })}
              >
                <div style={{ fontSize: "12px", fontWeight: "500", color: "#333" }}>
                  添加坡脚点
                </div>
              </div>
            </div>

            {/* 坡顶坡脚线合并表格 - 只在有数据时显示 */}
            {(slopeTopData.length > 0 || slopeBottomData.length > 0) && (
              <div style={{ marginBottom: 16 }}>
                <div style={{
                  width: "100%",
                  backgroundColor: "white",
                  fontSize: "12px"
                }}>
                  <table style={{
                    width: "100%",
                    borderCollapse: "collapse"
                  }}>
                    <thead>
                      <tr>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "20%" }}>类型</th>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "20%" }}>ID</th>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "20%" }}>X</th>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "20%" }}>Y</th>
                        <th style={{ padding: "4px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "20%" }}>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                    {/* 坡顶点数据 */}
                    {slopeTopData.map((item, idx) => (
                      <tr key={`top-${item.id}`}>
                        <td style={{ padding: "6px", border: "1px solid #ddd", textAlign: "center", fontSize: "10px", color: "#666" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                            <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#28a745" }}></div>
                            坡顶点
                          </div>
                        </td>
                        <td style={{ padding: "6px", border: "1px solid #ddd", textAlign: "center" }}>{idx + 1}</td>
                        <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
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
                            style={{
                              width: "100%",
                              textAlign: "center",
                              border: "none",
                              outline: "none",
                              padding: "6px 0",
                              backgroundColor: "transparent",
                              color: "#111827",
                              caretColor: "#2D3748"
                            }}
                          />
                        </td>
                        <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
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
                            style={{
                              width: "100%",
                              textAlign: "center",
                              border: "none",
                              outline: "none",
                              padding: "6px 0",
                              backgroundColor: "transparent",
                              color: "#111827",
                              caretColor: "#2D3748"
                            }}
                          />
                        </td>
                        <td style={{ padding: "0px", border: "1px solid #ddd", textAlign: "center" }}>
                          <button
                            onClick={() => {
                              setSlopeTopData(prev => prev.filter(p => p.id !== item.id));
                            }}
                            style={{
                              padding: "0px 4px",
                              backgroundColor: "#ff4d4f",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              fontSize: "12px",
                              transition: "all 0.3s ease",
                              boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                              letterSpacing: "0",
                              width: "30px"
                            }}
                            onMouseOver={(e) => {
                              e.currentTarget.style.backgroundColor = "#ff7875";
                            }}
                            onMouseOut={(e) => {
                              e.currentTarget.style.backgroundColor = "#ff4d4f";
                            }}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                    
                    {/* 坡脚点数据 */}
                    {slopeBottomData.map((item, idx) => (
                      <tr key={`bottom-${item.id}`}>
                        <td style={{ padding: "6px", border: "1px solid #ddd", textAlign: "center", fontSize: "10px", color: "#666" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                            <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#ffa500" }}></div>
                            坡脚点
                          </div>
                        </td>
                        <td style={{ padding: "6px", border: "1px solid #ddd", textAlign: "center" }}>{idx + 1}</td>
                        <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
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
                            style={{
                              width: "100%",
                              textAlign: "center",
                              border: "none",
                              outline: "none",
                              padding: "6px 0",
                              backgroundColor: "transparent",
                              color: "#111827",
                              caretColor: "#2D3748"
                            }}
                          />
                        </td>
                        <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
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
                            style={{
                              width: "100%",
                              textAlign: "center",
                              border: "none",
                              outline: "none",
                              padding: "6px 0",
                              backgroundColor: "transparent",
                              color: "#111827",
                              caretColor: "#2D3748"
                            }}
                          />
                        </td>
                        <td style={{ padding: "0px", border: "1px solid #ddd", textAlign: "center" }}>
                          <button
                            onClick={() => {
                              setSlopeBottomData(prev => prev.filter(p => p.id !== item.id));
                            }}
                            style={{
                              padding: "0px 4px",
                              backgroundColor: "#ff4d4f",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              fontSize: "12px",
                              transition: "all 0.3s ease",
                              boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                              letterSpacing: "0",
                              width: "30px"
                            }}
                            onMouseOver={(e) => {
                              e.currentTarget.style.backgroundColor = "#ff7875";
                            }}
                            onMouseOut={(e) => {
                              e.currentTarget.style.backgroundColor = "#ff4d4f";
                            }}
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
            )}



            {/* 确定并绘图按钮 - 只在有数据时显示 */}
            {(slopeTopData.length > 0 || slopeBottomData.length > 0) && (
              <div style={{ marginBottom: "1rem" }}>
                <div
                  onClick={() => handleSelectionModeChange("confirmDrawSlope", "drawSlope")}
                  className={css({
                    cursor: "pointer",
                    padding: "12px",
                    border: "2px solid",
                    borderColor: selectedModes.includes("confirmDrawSlope") ? "#a1c6d4" : "transparent",
                    backgroundColor: selectedModes.includes("confirmDrawSlope") ? "#a1c6d4" : "#f0f8ff",
                    boxShadow: selectedModes.includes("confirmDrawSlope") ? "none" : "0 0 0 1px #e0e0e0",
                    borderRadius: "8px",
                    transition: "all 0.2s",
                    textAlign: "center",
                    width: "100%",
                    ":hover": {
                      borderColor: "#a1c6d4",
                      backgroundColor: selectedModes.includes("confirmDrawSlope") ? "#a1c6d4" : "#f5f5f5",
                    },
                  })}
                >
                  <div style={{ 
                    fontSize: "12px", 
                    fontWeight: "500", 
                    color: selectedModes.includes("confirmDrawSlope") ? "#000" : "#333"
                  }}>
                    确定并绘图
                  </div>
                </div>
              </div>
            )}

            {/* 爆区参数 */}
            <Block marginBottom="0.5rem">
              <Block
                $style={{
                  fontSize: "16px",
                  fontWeight: 500,
                  marginBottom: "0.5rem",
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

            {/* 三个参数 - 添加背景框 */}
            <div className={css({
              padding: "12px",
              backgroundColor: "#f0f8ff",
              borderRadius: "8px",
              border: "1px solid #e0e0e0",
              marginBottom: "16px"
            })}>
              {/* 坡脚高程 */}
              <Block $style={{ marginBottom: "12px" }}>
                <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <Block $style={{ fontSize: "12px", fontWeight: "500", color: colors.text, minWidth: "80px" }}>
                    坡脚高程(m)
                  </Block>
                  <Input
                    type="number"
                    aria-label="坡脚高程"
                    value={paramValues.slopeBottomElevation}
                    onChange={(e) => handleParamChange("slopeBottomElevation", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          backgroundColor: "#ffffff",
                          borderRadius: "1px",
                          flex: 1,
                          height: "32px"
                        }
                      }
                    }}
                  />
                </Block>
                <Block $style={{ fontSize: "11px", color: "#666", marginLeft: "88px", lineHeight: "1.4" }}>
                  坡脚高程是指边坡坡脚处的地面或设计平面的海拔高度
                </Block>
              </Block>

              {/* 超深 */}
              <Block $style={{ marginBottom: "12px" }}>
                <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <Block $style={{ fontSize: "12px", fontWeight: "500", color: colors.text, minWidth: "80px" }}>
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
                          height: "32px"
                        }
                      }
                    }}
                  />
                </Block>
                <Block $style={{ fontSize: "11px", color: "#666", marginLeft: "88px", lineHeight: "1.4" }}>
                  超深是指炮孔的实际深度超出边坡台阶高度的部分
                </Block>
              </Block>

              {/* 坡面倾角 */}
              <Block $style={{ marginBottom: "0px" }}>
                <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <Block $style={{ fontSize: "12px", fontWeight: "500", color: colors.text, minWidth: "80px" }}>
                    坡面倾角(°)
                  </Block>
                  <Input
                    type="number"
                    aria-label="坡面倾角"
                    value={paramValues.slopeAngle}
                    onChange={(e) => handleParamChange("slopeAngle", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          backgroundColor: "#ffffff",
                          borderRadius: "4px",
                          flex: 1,
                          height: "32px"
                        }
                      }
                    }}
                  />
                </Block>
                <Block $style={{ fontSize: "11px", color: "#666", marginLeft: "88px", lineHeight: "1.4" }}>
                  坡面倾角是指边坡坡面与水平面之间所形成的夹角
                </Block>
              </Block>
            </div>

            {/* 保存数据按钮 - 只在有数据时显示 */}
            {(paramValues.slopeBottomElevation !== '' && paramValues.superDepth !== '' && paramValues.slopeAngle !== '') && (
              <div
                onClick={() => handleSelectionModeChange("saveData", "save")}
                className={css({
                  cursor: "pointer",
                  padding: "12px",
                  border: "2px solid",
                  borderColor: selectedModes.includes("saveData") ? "#a1c6d4" : "transparent",
                  backgroundColor: selectedModes.includes("saveData") ? "#a1c6d4" : "#f0f8ff",
                  boxShadow: selectedModes.includes("saveData") ? "none" : "0 0 0 1px #e0e0e0",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  marginBottom: "16px",
                  ":hover": {
                    borderColor: "#a1c6d4",
                    backgroundColor: selectedModes.includes("saveData") ? "#a1c6d4" : "#f5f5f5",
                  },
                })}
              >
                <div style={{ 
                  fontSize: "12px", 
                  fontWeight: "500", 
                  color: selectedModes.includes("saveData") ? "#000" : "#333"
                }}>
                  保存数据
                </div>
              </div>
            )}
          </Block>

        </Block>
      </Scrollable>
    </Block>
  )
}