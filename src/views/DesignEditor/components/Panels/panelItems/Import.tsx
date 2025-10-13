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
              <span style={{
                backgroundColor: '#d9e6e8',
                borderRadius: '4px',
                padding: '2px 6px'
              }}>
                文件导入
              </span>
            </Block>
            
            <div className={css({
              display: "grid",
              gridTemplateColumns: "1fr",
              gap: "8px",
            })}>
              {fileTypeOptions.map((option) => (
                <div
                  key={option.id}
                  onClick={() => handleFileTypeChange(option.id)}
                  className={css({
                    cursor: "pointer",
                    padding: "12px",
                    border: "2px solid",
                    borderColor: fileType === option.id ? "#a1c6d4" : "transparent",
                    backgroundColor: fileType === option.id ? "#a1c6d4" : "transparent",
                    boxShadow: fileType === option.id ? "none" : "0 0 0 1px #e0e0e0",
                    borderRadius: "8px",
                    transition: "all 0.2s",
                    opacity: fileType !== FileType.NONE && fileType !== option.id ? 0.5 : 1,
                  })}
                >
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "4px"
                  }}>
                    <span style={{ fontSize: "16px" }}>{option.icon}</span>
                    <span style={{ 
                      fontSize: "14px", 
                      fontWeight: "500",
                      color: fileType === option.id ? "#000" : "#333"
                    }}>
                      {option.name}
                    </span>
                  </div>
                  <div style={{
                    fontSize: "12px",
                    color: "#666",
                    marginLeft: "24px"
                  }}>
                    {option.description}
                  </div>
                </div>
              ))}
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