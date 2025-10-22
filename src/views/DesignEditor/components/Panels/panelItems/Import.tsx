import React, { useState, useRef } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { useModelStore, FileType } from "~/store/modelStore"
import eventBus from "~/utils/eventBus"

// 文件类型选项
const fileTypeOptions = [
  {
    id: FileType.MODEL,
    name: "导入3D模型",
    description: "支持PLY格式的3D网格模型",
    icon: "📦",
    accept: ".ply"
  },
  {
    id: FileType.POINT_CLOUD,
    name: "导入点云数据",
    description: "支持PLY、XYZ、PTS等点云格式",
    icon: "☁️",
    accept: ".ply,.xyz,.pts,.csv,.pcd,.gltf,.json,.bin"
  },
  {
    id: FileType.IMAGE,
    name: "导入图像",
    description: "支持JPG、PNG等图像格式",
    icon: "🖼️",
    accept: ".jpg,.jpeg,.png,.gif,.bmp"
  }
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
    resetModelState 
  } = useModelStore()

  const [isUploading, setIsUploading] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)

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
    
    // 根据文件扩展名设置文件类型
    const extension = file.name.toLowerCase().split('.').pop()
    if (extension === 'ply') {
      // PLY文件需要进一步判断是模型还是点云
      // 这里可以根据文件大小或其他特征来判断
      // 暂时根据用户选择的类型来设置
      const currentFileType = fileTypeOptions.find(opt => opt.id === fileType)
      if (currentFileType) {
        // 保持用户选择的类型
        console.log('保持用户选择的文件类型:', currentFileType.name)
      } else {
        // 默认设为3D模型
        setFileType(FileType.MODEL)
      }
    } else if (['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(extension || '')) {
      setFileType(FileType.IMAGE)
    } else if (['xyz', 'pts', 'csv', 'pcd', 'gltf', 'json', 'bin'].includes(extension || '')) {
      setFileType(FileType.POINT_CLOUD)
    } else {
      setFileType(FileType.MODEL)
    }
    
    // 触发3D画布重新渲染
    eventBus.emit('startCanvasRendering')
    
    setTimeout(() => {
      setIsUploading(false)
    }, 1000)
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
    eventBus.emit('startCanvasRendering')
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
              marginTop: "8px" // 下移，避免顶部遮挡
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
                  border: "none",
                  backgroundColor: "#2855fc",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  ":hover": {
                    backgroundColor: "#1e3fd1",
                  },
                })}
              >
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <span style={{ 
                    fontSize: "14px", 
                    fontWeight: "600",
                    color: "#ffffff"
                  }}>
                    导入文件
                  </span>
                </div>
              </div>
            </div>
            
            {/* 拖拽提示文字 */}
            <div style={{
              fontSize: "12px",
              color: "#666",
              marginTop: "16px",
              marginBottom: "8px",
              textAlign: "center"
            }}>
              不想上传？可直接将文件拖拽至此处
            </div>
            
            {/* 拖拽区域 */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={css({
                marginTop: "8px",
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
                color: isDragOver ? "#2855fc" : "#999",
                fontSize: "14px",
                fontWeight: "500"
              }}>
                将内容拖放到此处...
              </div>
            </div>
            
            {/* 隐藏的文件输入 */}
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              style={{ display: "none" }}
            />
            
            {/* 当前文件信息 */}
            {plyFileName && (
              <div className={css({
                padding: "12px",
                backgroundColor: "#f8f9fa",
                borderRadius: "8px",
                border: "1px solid #e0e0e0",
                marginTop: "12px"
              })}>
                <div style={{
                  fontSize: "14px",
                  fontWeight: "500",
                  marginBottom: "4px",
                  color: "#000"
                }}>
                  当前文件：
                </div>
                <div style={{
                  fontSize: "12px",
                  color: "#666",
                  wordBreak: "break-all"
                }}>
                  {plyFileName}
                </div>
                <div style={{
                  fontSize: "12px",
                  color: "#888",
                  marginTop: "4px"
                }}>
                  类型：{fileTypeOptions.find(opt => opt.id === fileType)?.name}
                </div>
                <Button
                  onClick={handleClearFile}
                  kind="secondary"
                  overrides={{
                    BaseButton: {
                      style: {
                        width: "100%",
                        backgroundColor: "transparent",
                        color: "#666",
                        border: "1px solid #e0e0e0",
                        borderRadius: "8px",
                        padding: "8px",
                        fontSize: "12px",
                        marginTop: "8px",
                        ":hover": {
                          backgroundColor: "#f5f5f5",
                          borderColor: "#ccc"
                        }
                      }
                    }
                  }}
                >
                  清除文件
                </Button>
              </div>
            )}
          </Block>
        </Block>
      </Scrollable>
    </Block>
  )
}