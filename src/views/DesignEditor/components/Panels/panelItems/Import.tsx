import React, { useState, useRef } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { StatefulPopover, PLACEMENT } from "baseui/popover"
import { createPortal } from "react-dom"
import { toaster } from "baseui/toast"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import { Cube, Cloud } from "~/components/Icons/common"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { useModelStore, FileType } from "~/store/modelStore"
import eventBus from "~/utils/eventBus"
import InteractiveButton from "~/components/Button/InteractiveButton"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  hintStyle,
  fileNameStyle
} from "~/styles/typographyStyles"
import {
  primaryButtonTextStyle
} from "~/styles/buttonStyles"

// 文件类型选项（3D / 点云）
const fileTypeOptions = [
  { id: FileType.MODEL, name: "3D", description: "PLY 网格模型", icon: Cube, accept: ".ply" },
  { id: FileType.POINT_CLOUD, name: "点云", description: "PLY 点云", icon: Cloud, accept: ".ply" }
]

export default function Import() {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const { 
    plyFile, 
    plyFileName, 
    plyFileUrl, 
    fileType, 
    setPlyFile, 
    setPlyFileName, 
    setPlyFileUrl, 
    setFileType,
    thumbnails,
    setThumbnail,
    resetModelState 
  } = useModelStore()

  const [isUploading, setIsUploading] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null)
  const [isHovering, setIsHovering] = useState(false)
  const [showLoadingModal, setShowLoadingModal] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState({ model: false, thumbnail: false })

  // 生成缓存键（使用文件名和类型）
  const getThumbKey = (name?: string | null, type?: FileType) => `${name || ''}|${type || ''}`

  // 监听模型加载完成
  React.useEffect(() => {
    const onModelReady = () => {
      console.log('[Import] 模型加载完成')
      setLoadingProgress(prev => ({ ...prev, model: true }))
    }
    const off = eventBus.on('modelLoadComplete', onModelReady)
    return () => off()
  }, [])

  // 当模型和缩略图都准备好时，关闭加载弹窗
  React.useEffect(() => {
    // 只有在加载弹窗显示时才处理完成逻辑
    if (showLoadingModal && loadingProgress.model && loadingProgress.thumbnail) {
      console.log('[Import] 模型和缩略图都已准备好，关闭加载弹窗')
      setTimeout(() => {
        setShowLoadingModal(false)
        setLoadingProgress({ model: false, thumbnail: false })
        // 显示导入成功的toast
        toaster.positive('导入成功', { autoHideDuration: 2000 })
      }, 300) // 短暂延迟，让用户看到完成状态
    }
  }, [loadingProgress, showLoadingModal])

  // 当文件导入时：监听缩略图生成完成事件（缩略图由Canvas2D自动生成）
  // 使用全局事件监听器，即使组件卸载也能接收缩略图
  React.useEffect(() => {
    // 全局监听缩略图生成完成事件（即使组件未挂载也能接收）
    const onReady = (data: string | { url: string; fileType?: FileType }) => {
      console.log('[Import] 收到缩略图生成完成事件')
      const url = typeof data === 'string' ? data : data.url
      const thumbFileType = typeof data === 'object' ? (data.fileType || fileType) : fileType
      const currentFileName = useModelStore.getState().plyFileName
      const thumbKey = getThumbKey(currentFileName, thumbFileType)
      
      // 存储到全局store
      useModelStore.getState().setThumbnail(thumbKey, url)
      
      // 如果当前组件挂载且文件匹配，更新本地状态
      if (currentFileName === plyFileName && thumbFileType === fileType) {
        setThumbnailUrl(url)
        setLoadingProgress(prev => ({ ...prev, thumbnail: true }))
      }
    }
    
    const off = eventBus.on('modelThumbnailReady', onReady)
    return () => off()
  }, [plyFileName, fileType]) // 添加依赖以便正确匹配
  
  // 当文件或类型变化时，检查缓存并更新显示
  React.useEffect(() => {
    if (!plyFileUrl || !plyFileName) { 
      setThumbnailUrl(null)
      return 
    }
    
    // 使用文件名和类型作为缓存键
    const key = getThumbKey(plyFileName, fileType)
    if (thumbnails && thumbnails[key]) {
      setThumbnailUrl(thumbnails[key])
    } else {
      // 如果缓存中没有，显示"生成中"状态
      setThumbnailUrl(null)
    }
  }, [plyFileUrl, plyFileName, fileType, thumbnails])

  // 处理文件选择
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // 仅在已有模型时清理场景，避免首次导入时重复清空/重绘造成卡顿
    const prevFileUrl = useModelStore.getState().plyFileUrl
    if (prevFileUrl) {
      URL.revokeObjectURL(prevFileUrl)
      eventBus.emit('clearModel')
    }

    // 显示加载弹窗
    setShowLoadingModal(true)
    setLoadingProgress({ model: false, thumbnail: false })
    
    // 创建文件URL
    const fileUrl = URL.createObjectURL(file)
    
    // 更新store
    setPlyFile(file)
    setPlyFileName(file.name)
    setPlyFileUrl(fileUrl)
    
    // 首次导入默认为3D模式
    const extension = file.name.toLowerCase().split('.')?.pop()
    if (extension === 'ply') {
      // 如果没有设置类型或当前类型不是3D，则设置为3D
      if (!fileType || fileType === FileType.NONE) {
        setFileType(FileType.MODEL)
      }
    } else {
      setFileType(FileType.MODEL)
    }
    
    // 触发3D画布重新渲染
    eventBus.emit('startCanvasRendering')

    // 重置 input 值，便于重复选择同一文件
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // 处理文件类型切换（互斥操作）
  const handleFileTypeChange = (type: FileType) => {
    if (fileType === type) {
      // 如果点击的是当前选中的类型，则取消选择
      setFileType(FileType.NONE)
    } else {
      // 否则选择新的类型并触发文件选择
      setFileType(type)
      // 设置文件输入框的accept属性
      if (fileInputRef.current) {
        const option = fileTypeOptions.find(opt => opt.id === type)
        if (option) {
          fileInputRef.current.accept = option.accept
        }
      }
      // 触发文件选择
      fileInputRef.current?.click()
    }
  }

  // 清除文件
  const handleClearFile = () => {
    if (plyFileUrl) {
      URL.revokeObjectURL(plyFileUrl)
    }
    resetModelState()
    // 清空画布与状态
    eventBus.emit('clearModel')
    eventBus.emit('startCanvasRendering')
    setThumbnailUrl(null)
    // 允许选择相同文件再次触发 onChange
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // 处理拖拽事件
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      const file = files[0]
      // 模拟文件选择事件
      const event = {
        target: { files: [file] }
      } as React.ChangeEvent<HTMLInputElement>
      handleFileSelect(event)
    }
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
          <Block $style={{
            ...panelTitleContainerStyle,
            paddingBottom: "7px",
            marginBottom: "0px"
          }}>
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
          <Block marginBottom="2rem" marginTop="0.5rem">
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
            
            {/* 拖拽区域 */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={css({
                marginTop: "12px",
                padding: "24px",
                border: isDragOver ? "2px dashed #2855fc" : "2px dashed #ddd",
                borderRadius: "8px",
                backgroundColor: isDragOver ? "rgba(40, 85, 252, 0.05)" : "transparent",
                textAlign: "center",
                transition: "all 0.3s ease",
                cursor: "pointer",
                ":hover": {
                  borderColor: "#2855fc",
                  backgroundColor: "rgba(40, 85, 252, 0.02)"
                }
              })}
            >
              <div style={{
                ...hintStyle,
                color: isDragOver ? "#2855fc" : "#999999"
              }}>
                不想上传？可直接将文件拖拽至此处
              </div>
            </div>
            
            {/* 隐藏的文件输入 */}
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              style={{ display: "none" }}
            />
            
            {/* 当前文件卡片（缩略图 + 文件名 + 菜单） */}
            {plyFileName && (
              <div className={css({ marginTop: "12px" })}>
                <div
                  className={css({
                    position: "relative",
                    border: "1px solid #e0e0e0",
                    borderRadius: "10px",
                    overflow: "hidden",
                    backgroundColor: "#ffffff",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.06)"
                  })}
                  onMouseEnter={() => setIsHovering(true)}
                  onMouseLeave={() => setIsHovering(false)}
                >
                  {/* 缩略图区域 */}
                  <div style={{ width: '100%', height: 140, background: '#f5f7fa', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                    {thumbnailUrl ? (
                      <img src={thumbnailUrl} alt="模型缩略图" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: 12, color: '#999' }}>生成缩略图中…</span>
                    )}
                    
                    {/* 类型徽标（左上角常驻，只显示，不可切换） */}
                    <div
                      style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(40,85,252,0.9)', color: '#fff', padding: '2px 6px', borderRadius: 6, fontSize: 11, fontWeight: 600 }}
                    >
                      {fileType === FileType.POINT_CLOUD ? '点云' : fileType === FileType.MODEL ? '3D' : ''}
                    </div>
                  </div>

                  {/* 悬停显示删除按钮（代替三点菜单） */}
                  {isHovering && (
                    <div style={{ position: 'absolute', top: 8, right: 8 }}>
                      <div
                        title="删除文件"
                        onClick={() => handleClearFile()}
                        style={{ width: 28, height: 28, borderRadius: 14, background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.15)', cursor: 'pointer', color: '#d00', fontWeight: 700 }}
                      >
                        ×
                      </div>
                    </div>
                  )}
                </div>
                {/* 文件名显示在卡片下方 */}
                <div style={{ marginTop: '8px', padding: '0 4px' }}>
                  <div style={{ ...fileNameStyle, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }} title={plyFileName}>{plyFileName}</div>
                </div>
              </div>
            )}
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
            
            {/* 进度提示 */}
            <div style={{ 
              fontSize: "14px", 
              color: "#666",
              lineHeight: "1.6"
            }}>
              <div style={{ 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "center",
                marginBottom: "8px"
              }}>
                <span style={{ 
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "16px",
                  height: "16px",
                  marginRight: "8px",
                  borderRadius: "50%",
                  backgroundColor: loadingProgress.model ? "#52c41a" : "#d9d9d9",
                  transition: "background-color 0.3s"
                }}>
                  {loadingProgress.model && (
                    <span style={{ 
                      color: "white", 
                      fontSize: "12px",
                      fontWeight: "bold"
                    }}>✓</span>
                  )}
                </span>
                <span>加载模型数据</span>
              </div>
              <div style={{ 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "center"
              }}>
                <span style={{ 
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "16px",
                  height: "16px",
                  marginRight: "8px",
                  borderRadius: "50%",
                  backgroundColor: loadingProgress.thumbnail ? "#52c41a" : "#d9d9d9",
                  transition: "background-color 0.3s"
                }}>
                  {loadingProgress.thumbnail && (
                    <span style={{ 
                      color: "white", 
                      fontSize: "12px",
                      fontWeight: "bold"
                    }}>✓</span>
                  )}
                </span>
                <span>生成缩略图</span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </Block>
  )
}