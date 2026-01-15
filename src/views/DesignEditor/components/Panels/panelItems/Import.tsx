import React, { useState, useRef } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { StatefulPopover, PLACEMENT } from "baseui/popover"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { useModelStore, FileType } from "~/store/modelStore"
import eventBus from "~/utils/eventBus"

// 文件类型选项（移除图片类型：仅 3D / 点云）
const fileTypeOptions = [
  { id: FileType.MODEL, name: "3D", description: "PLY 网格模型", icon: "📦", accept: ".ply" },
  { id: FileType.POINT_CLOUD, name: "点云", description: "PLY 点云", icon: "☁️", accept: ".ply" }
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

  // 生成缓存键（使用文件名和类型）
  const getThumbKey = (name?: string | null, type?: FileType) => `${name || ''}|${type || ''}`

  // 当文件导入时：监听缩略图生成完成事件（缩略图由Canvas2D自动生成）
  React.useEffect(() => {
    if (!plyFileUrl || !plyFileName) { 
      setThumbnailUrl(null)
      return 
    }
    
    // 使用文件名和类型作为缓存键
    const key = getThumbKey(plyFileName, fileType)
    if (thumbnails && thumbnails[key]) {
      setThumbnailUrl(thumbnails[key])
      return 
    }
    
    // 监听缩略图生成完成事件（由Canvas2D自动生成并发送）
    const onReady = (data: string | { url: string; fileType?: FileType }) => {
      const url = typeof data === 'string' ? data : data.url
      const thumbFileType = typeof data === 'object' ? (data.fileType || fileType) : fileType
      const thumbKey = getThumbKey(plyFileName, thumbFileType)
      if (thumbFileType === fileType) {
        setThumbnailUrl(url)
      }
      setThumbnail(thumbKey, url)
    }
    const off = eventBus.on('modelThumbnailReady', onReady)
    // 注意：不再手动请求缩略图，因为Canvas2D会在首次导入时自动生成
    return () => off()
  }, [plyFileUrl, plyFileName, fileType, thumbnails, setThumbnail])

  // 处理文件选择
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    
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
    
    setTimeout(() => {
      setIsUploading(false)
    }, 1000)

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
            }}>1</span>
            <span style={{
              fontSize: "20px",
              fontWeight: "bold",
            }}>导入地形</span>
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
          <Block marginBottom="2rem">
            <div className={css({
              marginTop: "0" // 与标题间距由标题 padding-bottom 控制
            })}>
              <div
                onClick={() => {
                  // 设置文件输入框的accept属性为所有支持的文件类型
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = ".ply,.xyz,.pts,.csv,.pcd,.gltf,.json,.bin,.jpg,.jpeg,.png,.gif,.bmp"
                  }
                  // 触发文件选择
                  fileInputRef.current?.click()
                }}
                className={css({
                  cursor: "pointer",
                  padding: "8px",
                  border: "1px solid #2855fc",
                  backgroundColor: "#2855fc",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  ":hover": {
                    backgroundColor: "#1e3fd1",
                    borderColor: "#1e3fd1",
                  },
                })}
              >
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <span style={{ 
                    fontSize: "12px",
                    fontWeight: "600",
                    color: "#ffffff"
                  }}>
                    导入文件
                  </span>
                </div>
              </div>
            </div>
            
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
                color: isDragOver ? "#2855fc" : "#666",
                fontSize: "12px",
                fontWeight: "500",
                lineHeight: "1.4"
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
                  <div style={{ fontSize: 12, color: '#000', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }} title={plyFileName}>{plyFileName}</div>
                </div>
              </div>
            )}
          </Block>
        </Block>
      </Scrollable>
    </Block>
  )
}