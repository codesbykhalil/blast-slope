import React, { useState, useRef } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { StatefulPopover, PLACEMENT } from "baseui/popover"
import { createPortal } from "react-dom"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import { Cube, Cloud } from "~/components/Icons/common"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { useModelStore, FileType } from "~/store/modelStore"
import eventBus from "~/utils/eventBus"
import InteractiveButton from "~/components/Button/InteractiveButton"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"
import BlastArea from "./BlastArea"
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
    resetModelState 
  } = useModelStore()

  const [isUploading, setIsUploading] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [isHovering, setIsHovering] = useState(false)
  const [showLoadingModal, setShowLoadingModal] = useState(false)

 
React.useEffect(() => {
  const off = eventBus.on('modelLoadComplete', () => {
    setTimeout(() => {
      setShowLoadingModal(false)
      showGlobalMessage("success", "导入成功")
    }, 300)
  })
  return () => off()
}, [])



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

  // 显示加载模态框
  setShowLoadingModal(true)

  const fileUrl = URL.createObjectURL(file)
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

  const file = e.dataTransfer.files?.[0]
  if (file) processFile(file)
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

          <Block marginTop="0.5rem">
            <BlastArea mode="tailOnly" embedded />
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
    </Block>
  )
}
