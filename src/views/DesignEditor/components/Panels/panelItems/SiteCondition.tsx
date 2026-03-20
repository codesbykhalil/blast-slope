import React, { useState, useEffect } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Input } from "baseui/input"
import { createPortal } from "react-dom"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import eventBus from "~/utils/eventBus"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { getFlaskApiUrl } from "~/utils/apiConfig"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  labelStyle,
  successTextStyle,
  errorTextStyle
} from "~/styles/typographyStyles"
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle
} from "~/styles/buttonStyles"
import { typeDotHintStyle } from "~/styles/tableStyles"

export default function SiteCondition() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()

  // 模块切换：0=爆破参数（默认最左），1=地质参数（右侧）
  const [activeModuleIndex, setActiveModuleIndex] = useState<0 | 1>(0)
  
  // 从blastAreaStore获取参数值和设置方法
  const { paramValues, setParamValues } = useBlastAreaStore()
  
  // Tooltip状态管理
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{x: number, y: number}>({x: 0, y: 0})
  
  // 保存状态提示
  const [saveMessage, setSaveMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // 处理参数变化
  const handleParamChange = (paramName: string, value: string) => {
    setParamValues({
      ...paramValues,
      [paramName]: value
    })
  }
  
  // 保存参数到后端
  const handleSaveParams = async () => {
    if (!hasValidParamData) return
    
    setIsSaving(true)
    setSaveMessage(null)
    
    try {
      const apiUrl = getFlaskApiUrl('/save_blast_params')
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          params: paramValues
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        console.log('[SiteCondition] 参数保存成功:', data.params)
        setSaveMessage({ type: 'success', text: '参数保存成功' })
        // 3秒后清除提示
        setTimeout(() => setSaveMessage(null), 3000)
      } else {
        console.error('[SiteCondition] 参数保存失败:', data.error)
        setSaveMessage({ type: 'error', text: data.error || '保存失败' })
      }
    } catch (error) {
      console.error('[SiteCondition] 保存参数出错:', error)
      setSaveMessage({ type: 'error', text: '保存出错: ' + (error instanceof Error ? error.message : '未知错误') })
    } finally {
      setIsSaving(false)
    }
  }

  // Tooltip处理函数
  const handleTooltipShow = (tooltipId: string, event: React.MouseEvent) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setTooltipPosition({
      x: rect.left + rect.width / 2,
      y: rect.top - 10
    })
    setActiveTooltip(tooltipId)
  }

  const handleTooltipHide = () => {
    setActiveTooltip(null)
  }

  // 检查是否有有效的参数数据
  const hasValidParamData = paramValues.superDepth !== '' && paramValues.slopeAngle !== '' && 
                            paramValues.holeSpacing !== '' && paramValues.rowSpacing !== '' && 
                            paramValues.minResistanceLine !== ''

  // 监听一键清除事件，重置参数值
  useEffect(() => {
    const handleClearAll = () => {
      setParamValues({
        superDepth: '',
        slopeAngle: '',
        holeSpacing: '',
        rowSpacing: '',
        minResistanceLine: ''
      })
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [setParamValues])

  const modules = [
    { key: "blast" as const, title: "爆破参数" },
    { key: "geo" as const, title: "地质参数" },
  ]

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
            ...panelTitleContainerStyle,
            paddingBottom: "7px",
            marginBottom: "0px"
          }}>
            <span style={panelTitleNumberStyle}>8</span>
            <span style={panelTitleStyle}>现场工况与参数设计</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      <Scrollable>
        <Block padding={"0 1.5rem 0"}>
          
          {/* 模块切换：文字 + 底部横向指示条（仿哔哩哔哩简介/评论） */}
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: "28px",
              borderBottom: "1px solid #e5e7eb",
              marginBottom: "8px",
            }}
          >
            {modules.map((m, idx) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setActiveModuleIndex(idx as 0 | 1)}
                style={{
                  position: "relative",
                  border: "none",
                  background: "transparent",
                  padding: "10px 0 12px",
                  cursor: "pointer",
                  fontSize: "12px",
                  lineHeight: 1.1,
                  fontWeight: 500,
                  color: activeModuleIndex === idx ? "#2855fc" : "#6b7280",
                  transition: "color 180ms ease",
                }}
                aria-label={`切换到${m.title}`}
              >
                {m.title}
                <span
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: "-1px",
                    height: "4px",
                    borderRadius: "999px",
                    backgroundColor: "#2855fc",
                    opacity: activeModuleIndex === idx ? 1 : 0,
                    transform: `scaleX(${activeModuleIndex === idx ? 1 : 0.4})`,
                    transition: "opacity 180ms ease, transform 180ms ease",
                  }}
                />
              </button>
            ))}
          </div>

          <div
            style={{
              marginTop: 10,
              overflow: "hidden",
              borderRadius: 12,
              backgroundColor: "#ffffff",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "100%",
                transform: `translateX(-${activeModuleIndex * 100}%)`,
                transition: "transform 240ms ease",
                willChange: "transform",
              }}
            >
              <div style={{ flex: "0 0 100%", order: 2 }}>
          {/* 地质参数输入 */}
          <div style={{ marginBottom: "16px" }}>
            {/* 超深 */}
            <Block $style={{ marginBottom: "6px" }}>
              <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Block $style={{ ...labelStyle, minWidth: "80px" }}>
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
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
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
                <Block $style={{ ...labelStyle, minWidth: "80px" }}>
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
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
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

              </div>
              <div style={{ flex: "0 0 100%", order: 1 }}>
          {/* 爆破参数输入 */}
          <div style={{ marginBottom: "8px" }}>
            {/* 孔距 */}
            <Block $style={{ marginBottom: "6px" }}>
              <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Block $style={{ ...labelStyle, minWidth: "80px" }}>
                  孔距(m)
                </Block>
                <Input
                  type="number"
                  aria-label="孔距"
                  value={paramValues.holeSpacing}
                  onChange={(e) => handleParamChange("holeSpacing", e.target.value)}
                  overrides={{
                    Input: {
                      style: {
                        backgroundColor: "#ffffff",
                        borderRadius: "4px",
                        flex: 1,
                        height: "32px",
                        fontSize: "11px"
                      }
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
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
                  onMouseEnter={(e) => handleTooltipShow('holeSpacing', e)}
                  onMouseLeave={handleTooltipHide}
                >
                  <div style={typeDotHintStyle}>
                    i
                  </div>
                </div>
              </Block>
            </Block>

            {/* 排距 */}
            <Block $style={{ marginBottom: "6px" }}>
              <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Block $style={{ ...labelStyle, minWidth: "80px" }}>
                  排距(m)
                </Block>
                <Input
                  type="number"
                  aria-label="排距"
                  value={paramValues.rowSpacing}
                  onChange={(e) => handleParamChange("rowSpacing", e.target.value)}
                  overrides={{
                    Input: {
                      style: {
                        backgroundColor: "#ffffff",
                        borderRadius: "4px",
                        flex: 1,
                        height: "32px",
                        fontSize: "11px"
                      }
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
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
                  onMouseEnter={(e) => handleTooltipShow('rowSpacing', e)}
                  onMouseLeave={handleTooltipHide}
                >
                  <div style={typeDotHintStyle}>
                    i
                  </div>
                </div>
              </Block>
            </Block>

            {/* 最小抵抗线 */}
            <Block $style={{ marginBottom: "0px" }}>
              <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Block $style={{ ...labelStyle, minWidth: "80px" }}>
                  最小抵抗线(m)
                </Block>
                <Input
                  type="number"
                  aria-label="最小抵抗线"
                  value={paramValues.minResistanceLine}
                  onChange={(e) => handleParamChange("minResistanceLine", e.target.value)}
                  overrides={{
                    Input: {
                      style: {
                        backgroundColor: "#ffffff",
                        borderRadius: "4px",
                        flex: 1,
                        height: "32px",
                        fontSize: "11px"
                      }
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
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
                  onMouseEnter={(e) => handleTooltipShow('minResistanceLine', e)}
                  onMouseLeave={handleTooltipHide}
                >
                  <div style={typeDotHintStyle}>
                    i
                  </div>
                </div>
              </Block>
            </Block>
          </div>
              </div>
            </div>
          </div>

          {/* 保存数据按钮 - 使用主按钮样式 */}
          <div
            style={{
              marginTop: "12px",
              position: "sticky",
              bottom: 0,
              backgroundColor: "#ffffff",
              zIndex: 2,
              padding: "12px 0",
            }}
          >
            <div
              onClick={handleSaveParams}
              className={css(hasValidParamData && !isSaving ? primaryButtonStyle : primaryDisabledStyle)}
              style={{ cursor: hasValidParamData && !isSaving ? 'pointer' : 'not-allowed' }}
            >
              <div style={hasValidParamData && !isSaving ? primaryButtonTextStyle : disabledTextStyle}>
                {isSaving ? '保存中...' : '保存数据'}
              </div>
            </div>
            
            {/* 保存结果提示 */}
            {saveMessage && (
              <Block 
                marginTop="8px" 
                $style={{
                  padding: "8px 12px",
                  borderRadius: "4px",
                  fontSize: "11px",
                  ...(saveMessage.type === 'success' ? successTextStyle : errorTextStyle)
                }}
              >
                {saveMessage.text}
              </Block>
            )}
          </div>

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
          {activeTooltip === 'holeSpacing' && '孔距是指同一排相邻两个炮孔之间的距离'}
          {activeTooltip === 'rowSpacing' && '排距是指相邻两排炮孔之间的距离'}
          {activeTooltip === 'minResistanceLine' && '最小抵抗线是指从装药中心到自由面的最短距离'}
        </div>,
        document.body
      )}
    </Block>
  )
}
