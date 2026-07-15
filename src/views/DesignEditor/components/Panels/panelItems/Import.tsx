import React, { useState, useRef } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import { Slider } from "baseui/slider"
import { createPortal } from "react-dom"
import { Minus, Plus } from "lucide-react"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import ConfirmDialog from "~/views/DesignEditor/components/ConfirmDialog"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { useModelStore, FileType } from "~/store/modelStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useNetworkStore } from "~/store/networkStore"
import eventBus from "~/utils/eventBus"
import InteractiveButton from "~/components/Button/InteractiveButton"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"
import {
  panelTitleStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
} from "~/styles/typographyStyles"
import {
  primaryButtonTextStyle,
  buttonColors,
  buttonEffects,
  buttonTypography,
} from "~/styles/buttonStyles"

const adjustmentActionButtonStyle = {
  flex: "1 1 0",
  minWidth: 0,
  height: "32px",
  padding: "0 10px",
  borderRadius: "16px",
  border: "1px solid rgba(148, 163, 184, 0.32)",
  backgroundColor: "#ffffff",
  color: "#334155",
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeightMedium,
  lineHeight: 1,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  boxSizing: "border-box" as const,
  whiteSpace: "nowrap" as const,
  transition: buttonEffects.transition,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  ":hover": {
    backgroundColor: "#f8fafc",
    borderColor: "rgba(148, 163, 184, 0.42)",
  },
  ":active": {
    backgroundColor: "#f1f5f9",
    borderColor: "rgba(148, 163, 184, 0.52)",
  },
}

const adjustmentActionButtonDisabledStyle = {
  ...adjustmentActionButtonStyle,
  color: buttonColors.textDisabled,
  cursor: "not-allowed",
  opacity: 0.7,
  ":hover": {
    backgroundColor: "#ffffff",
    borderColor: "rgba(148, 163, 184, 0.32)",
  },
  ":active": {
    backgroundColor: "#ffffff",
    borderColor: "rgba(148, 163, 184, 0.32)",
  },
}

const adjustmentDeleteButtonStyle = {
  ...adjustmentActionButtonStyle,
  color: buttonColors.danger,
  borderColor: buttonColors.danger,
  ":hover": {
    backgroundColor: "#fff5f5",
    borderColor: buttonColors.dangerHover,
    color: "#d9363e",
  },
  ":active": {
    backgroundColor: "#fff1f0",
    borderColor: "#d9363e",
    color: "#b91c1c",
  },
}

const opacityStepButtonStyle = {
  flex: "0 0 28px",
  width: "28px",
  height: "28px",
  padding: 0,
  border: "1px solid rgba(148, 163, 184, 0.38)",
  borderRadius: "50%",
  backgroundColor: "#ffffff",
  color: "#475569",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  transition: "background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease",
  ":hover": {
    backgroundColor: "#f8fafc",
    borderColor: "#94a3b8",
    color: "#1f2937",
  },
  ":active": {
    backgroundColor: "#f1f5f9",
  },
}

const opacityStepButtonDisabledStyle = {
  ...opacityStepButtonStyle,
  color: "#cbd5e1",
  cursor: "not-allowed",
  backgroundColor: "#f8fafc",
  ":hover": {
    backgroundColor: "#f8fafc",
    borderColor: "rgba(148, 163, 184, 0.38)",
    color: "#cbd5e1",
  },
}

const getInitialModelOpacity = () => {
  const savedOpacity = Number(eventBus.getState("modelOpacity"))
  return Number.isFinite(savedOpacity) ? Math.max(0, Math.min(100, savedOpacity)) : 100
}

export default function Import() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const loadingFallbackTimerRef = useRef<number | null>(null)
  const loadingPollTimerRef = useRef<number | null>(null)
  
  const { 
    fileType,
    plyFileUrl,
    setPlyFile, 
    setPlyFileName, 
    setPlyFileUrl, 
    setFileType,
    resetModelState,
  } = useModelStore()

  const [showLoadingModal, setShowLoadingModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [modelOpacity, setModelOpacity] = useState(getInitialModelOpacity)
  const [opacityInput, setOpacityInput] = useState(() => String(getInitialModelOpacity()))
  const modelOpacityRef = useRef(modelOpacity)
  const hasModel = Boolean(plyFileUrl)

  const clearLoadingTimers = () => {
    if (loadingFallbackTimerRef.current !== null) {
      window.clearTimeout(loadingFallbackTimerRef.current)
      loadingFallbackTimerRef.current = null
    }
    if (loadingPollTimerRef.current !== null) {
      window.clearInterval(loadingPollTimerRef.current)
      loadingPollTimerRef.current = null
    }
  }

  const finishLoading = () => {
    clearLoadingTimers()
    setShowLoadingModal(false)
  }

  React.useEffect(() => {
    const off = eventBus.on('modelLoadComplete', () => {
      eventBus.emit('modelOpacityChanged', modelOpacityRef.current)
      setTimeout(() => {
        finishLoading()
        showGlobalMessage("success", "导入成功")
      }, 300)
    })
    const offError = eventBus.on('modelLoadError', (error) => {
      console.error('[Import] 模型加载失败:', error)
      finishLoading()
      showGlobalMessage("error", "模型加载失败")
    })
    const offStatus = eventBus.on('modelLoadStatusChanged', (status) => {
      if (status === 'complete') {
        finishLoading()
      }
      if (status === 'error') {
        finishLoading()
      }
    })

    return () => {
      clearLoadingTimers()
      off()
      offError()
      offStatus()
    }
  }, [])

  const updateModelOpacity = (value: number, syncInput = true) => {
    const nextOpacity = Math.round(Math.max(0, Math.min(100, value)))
    modelOpacityRef.current = nextOpacity
    setModelOpacity(nextOpacity)
    if (syncInput) setOpacityInput(String(nextOpacity))
    eventBus.setState("modelOpacity", nextOpacity)
  }

  const handleOpacityChange = (value: number[]) => {
    updateModelOpacity(value[0] ?? 100)
  }

  const handleOpacityInputChange = (rawValue: string) => {
    setOpacityInput(rawValue)
    if (rawValue.trim() === "") return

    const numericValue = Number(rawValue)
    if (Number.isFinite(numericValue)) updateModelOpacity(numericValue, false)
  }

  const clearSceneElements = () => {
    try {
      localStorage.removeItem("slope-auto-params")
      localStorage.removeItem("slope-auto-holes")
      sessionStorage.removeItem("blast-area-store-v2")
      sessionStorage.removeItem("holes_data")
    } catch (error) {
      console.warn("[Import] 清除持久化布孔/爆区数据失败:", error)
    }

    useBlastAreaStore.getState().resetState()
    useNetworkStore.getState().resetState()
    eventBus.emit("clearAllSceneArtifacts")
  }

  const handleClearSceneElements = () => {
    if (!hasModel) return
    clearSceneElements()
    showGlobalMessage("success", "模型元素已清空")
  }

  const handleDeleteModel = () => {
    if (!hasModel) return

    setShowDeleteConfirm(false)
    clearSceneElements()
    if (plyFileUrl) URL.revokeObjectURL(plyFileUrl)
    modelOpacityRef.current = 100
    setModelOpacity(100)
    setOpacityInput("100")
    eventBus.setState("modelOpacity", 100)
    resetModelState()
    eventBus.emit("clearModel")
    eventBus.emit("startCanvasRendering")
    showGlobalMessage("success", "模型已删除")
  }



/**
 * 处理文件上传并设置相关状态的函数
 * @param file - 用户上传的文件对象
 */
const processFile = (file: File) => {
  // 获取之前存储的PLY文件URL
  const prevFileUrl = useModelStore.getState().plyFileUrl
  // 如果存在之前的文件URL，则释放URL并清除模型
  if (prevFileUrl) {
    URL.revokeObjectURL(prevFileUrl)
    eventBus.emit('clearModel')
  }

  const fileUrl = URL.createObjectURL(file)

  // 显示加载模态框
  setShowLoadingModal(true)
  eventBus.setState('modelLoadStatus', 'loading')
  clearLoadingTimers()
  loadingPollTimerRef.current = window.setInterval(() => {
    const status = eventBus.getState('modelLoadStatus')
    const currentModelFileName = sessionStorage.getItem('currentModelFileName')
    if (status === 'complete' || currentModelFileName === fileUrl) {
      finishLoading()
    }
    if (status === 'error') {
      finishLoading()
    }
  }, 300)
  loadingFallbackTimerRef.current = window.setTimeout(() => {
    console.warn('[Import] 模型加载完成事件超时，自动关闭导入弹窗')
    finishLoading()
  }, 30000)

  setPlyFile(file)
  setPlyFileName(file.name)
  setPlyFileUrl(fileUrl)

  const extension = file.name.toLowerCase().split('.').pop()
  if (extension === 'ply') {
    if (!fileType || fileType === FileType.NONE) {
      setFileType(FileType.MODEL)
    }
  } else {
    setFileType(FileType.MODEL)
  }

  eventBus.emit('startCanvasRendering')

  if (fileInputRef.current) fileInputRef.current.value = ''
}

  // 处理文件选择
const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0]
  if (!file) return
  processFile(file)
}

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
            position: "relative",
            zIndex: 0,  // 确保标题区域不会遮挡按钮
          }}
        >
          
          <Block
              $style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                paddingBottom: "7px",
                marginBottom: "0px"
              }}
            >
            <span style={panelTitleNumberStyle}>1</span>
            <span style={panelTitleStyle}>导入地形</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      
      {/* 可滚动的内容区域 */}
      <Scrollable>
        <Block padding={"0 1.5rem 0"}>
          
          {/* 文件导入区域 */}
          <Block marginBottom="0.75rem" marginTop="0.25rem">
            <InteractiveButton
              variant="primary"
              onClick={() => {
                // 设置文件输入框的accept属性为所有支持的文件类型
                if (fileInputRef.current) {
                  fileInputRef.current.accept = ".ply,.xyz,.pts,.csv,.pcd,.gltf,.json,.bin,.jpg,.jpeg,.png,.gif,.bmp"
                }
                // 触发文件选择
                fileInputRef.current?.click()
              }}
            >
              <div style={primaryButtonTextStyle}>
                导入文件
              </div>
            </InteractiveButton>
            
       
            
            {/* 隐藏的文件输入 */}
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              style={{ display: "none" }}
            />
            
          
          </Block>

          <Block marginTop="0.75rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>调整设置</span>
            </Block>

            <Block
              $style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                minHeight: "32px",
              }}
            >
              <span
                style={{
                  flex: "0 0 42px",
                  color: "#475569",
                  fontSize: "12px",
                  fontWeight: 500,
                }}
              >
                透明度
              </span>
              <Block $style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "6px" }}>
                <button
                  type="button"
                  aria-label="降低模型透明度"
                  title="降低透明度"
                  disabled={!hasModel || modelOpacity <= 0}
                  onClick={() => updateModelOpacity(modelOpacity - 5)}
                  className={css(
                    !hasModel || modelOpacity <= 0
                      ? opacityStepButtonDisabledStyle
                      : opacityStepButtonStyle
                  )}
                >
                  <Minus size={14} />
                </button>
                <Block $style={{ flex: 1, minWidth: 0 }}>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    marks={false}
                    disabled={!hasModel}
                    value={[modelOpacity]}
                    onChange={({ value }) => handleOpacityChange(value)}
                    overrides={{
                      InnerThumb: () => null,
                      ThumbValue: () => null,
                      TickBar: () => null,
                      Track: {
                        style: {
                          paddingLeft: 0,
                          paddingRight: 0,
                        },
                      },
                      Thumb: {
                        style: {
                          width: "14px",
                          height: "14px",
                        },
                      },
                    }}
                  />
                </Block>
                <button
                  type="button"
                  aria-label="提高模型透明度"
                  title="提高透明度"
                  disabled={!hasModel || modelOpacity >= 100}
                  onClick={() => updateModelOpacity(modelOpacity + 5)}
                  className={css(
                    !hasModel || modelOpacity >= 100
                      ? opacityStepButtonDisabledStyle
                      : opacityStepButtonStyle
                  )}
                >
                  <Plus size={14} />
                </button>
                <div
                  style={{
                    flex: "0 0 52px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    border: `1px solid ${hasModel ? "#cbd5e1" : "#e2e8f0"}`,
                    borderRadius: "4px",
                    backgroundColor: hasModel ? "#ffffff" : "#f8fafc",
                    overflow: "hidden",
                  }}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="模型透明度百分比"
                    disabled={!hasModel}
                    value={opacityInput}
                    onChange={(event) => handleOpacityInputChange(event.currentTarget.value)}
                    onBlur={() => setOpacityInput(String(modelOpacity))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur()
                    }}
                    onWheel={(event) => event.currentTarget.blur()}
                    style={{
                      width: "34px",
                      minWidth: 0,
                      height: "100%",
                      padding: "0 0 0 4px",
                      border: 0,
                      outline: 0,
                      backgroundColor: "transparent",
                      color: hasModel ? "#334155" : "#94a3b8",
                      fontSize: "11px",
                      fontWeight: 500,
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                      boxSizing: "border-box",
                    }}
                  />
                  <span style={{ color: hasModel ? "#64748b" : "#94a3b8", fontSize: "11px" }}>%</span>
                </div>
              </Block>
            </Block>

            <Block $style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
              <button
                type="button"
                disabled={!hasModel}
                onClick={handleClearSceneElements}
                className={css(hasModel ? adjustmentActionButtonStyle : adjustmentActionButtonDisabledStyle)}
              >
                清空
              </button>
              <button
                type="button"
                disabled={!hasModel}
                onClick={() => setShowDeleteConfirm(true)}
                className={css(hasModel ? adjustmentDeleteButtonStyle : adjustmentActionButtonDisabledStyle)}
              >
                删除
              </button>
            </Block>
          </Block>

        </Block>
      </Scrollable>
      
      {/* 加载弹窗 */}
      {showLoadingModal && createPortal(
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000,
            backdropFilter: "blur(4px)"
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "16px",
              padding: "32px 40px",
              minWidth: "320px",
              maxWidth: "400px",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.3)",
              textAlign: "center"
            }}
          >
            {/* 加载动画 */}
            <div style={{ marginBottom: "20px" }}>
              <div
                style={{
                  width: "60px",
                  height: "60px",
                  margin: "0 auto",
                  border: "4px solid #f0f0f0",
                  borderTop: "4px solid #2855fc",
                  borderRadius: "50%",
                  animation: "spin 1s linear infinite"
                }}
              />
              <style>{`
                @keyframes spin {
                  0% { transform: rotate(0deg); }
                  100% { transform: rotate(360deg); }
                }
              `}</style>
            </div>
            
            {/* 标题 */}
            <div style={{ 
              fontSize: "18px", 
              fontWeight: 600, 
              color: "#1a1a1a",
              marginBottom: "16px"
            }}>
              正在导入模型
            </div>
          </div>
        </div>,
        document.body
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        title="确认删除模型？"
        description="删除后将同时清除模型、爆区边界和炮孔等数据，此操作不可撤销。"
        confirmLabel="确认删除"
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteModel}
      />
    </Block>
  )
}
