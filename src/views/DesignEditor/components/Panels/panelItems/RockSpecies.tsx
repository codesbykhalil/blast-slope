import React from "react"
import { useEditor } from "@layerhub-io/react"
import { Block } from "baseui/block"
import Scrollable from "~/components/Scrollable"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import { useStyletron } from "baseui"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { Select } from "baseui/select"
import axios from "axios"
import request from "~/utils/request"
import { useRockSpeciesStore } from "~/store/rockSpeciesStore"
import { Trash, UploadCloud } from "lucide-react"
import Search from "~/components/Icons/toolbar/Search"
import { Modal } from "baseui/modal"

// API 基础路径 - 使用全局request直接访问后端（不使用代理）
const ROCK_TYPE_API = '/rockType/all'

interface SelectOption {
  label: string;
  id?: string | number;
}

// 下拉菜单通用样式 - 与爆区规划输入框样式一致
const selectOverrides = {
  ControlContainer: {
    style: {
      backgroundColor: "#f8f8fb",
      borderRadius: "8px",
      minHeight: "auto",
      padding: "0",
    },
  },
  ValueContainer: {
    style: {
      padding: "8px",
    },
  },
  Placeholder: {
    style: {
      fontSize: "12px",
    },
  },
  SingleValue: {
    style: {
      fontSize: "12px",
    },
  },
  DropdownListItem: {
    style: {
      fontSize: "12px",
      ':hover': {
        backgroundColor: '#1976d2'
      }
    }
  },
  OptionContent: {
    style: {
      fontSize: "12px",
      ':hover': {
        color: '#ffffff'
      }
    }
  }
}

export default function () {
  const editor = useEditor()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [css] = useStyletron()
  
  // 状态管理
  const [options1, setOptions1] = React.useState<SelectOption[]>([])
  const [options2, setOptions2] = React.useState<SelectOption[]>([])
  const [options3, setOptions3] = React.useState<SelectOption[]>([])
  const [value1, setValue1] = React.useState<SelectOption[]>([])
  const [value2, setValue2] = React.useState<SelectOption[]>([])
  const [value3, setValue3] = React.useState<SelectOption[]>([])
  const [uploadStatus, setUploadStatus] = React.useState("上传岩样图片识别")
  const inputFileRef = React.useRef<HTMLInputElement>(null)
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false)
  const [isDragOver, setIsDragOver] = React.useState(false)

  // 使用持久化状态管理（sessionStorage）
  const {
    selectedRockType,
    selectedRockTypeId,
    uploadedImage,
    uploadedFileName,
    setSelectedRockType,
    setSelectedRockTypeId,
    setUploadedImage,
    setUploadedFileName,
    resetState
  } = useRockSpeciesStore()

  // 组件挂载时设置侧边栏为打开状态
  React.useEffect(() => {
    setIsSidebarOpen(true)
  }, [setIsSidebarOpen])

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  // 处理文件上传 - 使用全局request（注意：图片识别API使用独立服务器）
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    
    // 验证文件是否存在且为图片类型
    if (!file) {
      setUploadStatus("请选择文件")
      return
    }

    if (!file.type.startsWith('image/')) {
      setUploadStatus("请选择图片文件")
      if (inputFileRef.current) inputFileRef.current.value = ""
      return
    }

    // 使用 FileReader 预览图片
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedImage(reader.result)
        // 显示文件名和大小
        setUploadedFileName(file.name + ' (' + formatFileSize(file.size) + ')')
      }
    }
    reader.readAsDataURL(file)

    // 显示上传状态
    setUploadStatus("正在识别...")

    // 构建 FormData，使用后端期望的字段名 myImg
    const formData = new FormData()
    formData.append('myImg', file)

    try {
      // 图片识别API使用独立服务器，需要直接调用完整URL
      // 直接使用 axios 而不是 request，因为外部 API 不支持 withCredentials
      const response = await axios.post('http://212.64.29.33:1221/uploadImg', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        timeout: 30000
      })

      // 处理图片识别结果
      const analysisResult = response.data?.name
      
      if (analysisResult) {
        console.log('识别结果:', analysisResult)
        setSelectedRockType(analysisResult)
        setUploadStatus("识别成功！")
      } else {
        setUploadStatus("识别失败：未获取到结果")
        console.error('识别失败：响应数据格式异常', response.data)
      }
    } catch (error: any) {
      console.error('上传识别错误:', error)
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.error || 
                          error.message || 
                          '未知错误'
      setUploadStatus("识别失败：" + errorMessage)
    }
  }

  // 移除文件
  const handleRemoveFile = (e: React.MouseEvent) => {
    e.stopPropagation()
    resetState()
    setUploadStatus("上传岩样图片识别")
    if (inputFileRef.current) inputFileRef.current.value = ""
  }

  // 触发文件选择
  const handleUploadClick = () => {
    inputFileRef.current?.click()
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
      handleFileUpload(event)
    }
  }
  
  // 处理选择变化
  const handleSelectChange = (value: any[], setValue: Function, index: number) => {
    setValue(value)
    if (value.length > 0) {
      setSelectedRockType(value[0].label)
      setSelectedRockTypeId(value[0].id)
      if (index !== 1) setValue1([])
      if (index !== 2) setValue2([])
      if (index !== 3) setValue3([])
    } else {
      resetState()
      setUploadStatus("上传岩样图片识别")
    }
  }

  // 获取岩石种类选项 - 使用全局request
  const fetchOptions = React.useCallback(async () => {
    try {
      const response = await request({
        url: ROCK_TYPE_API,
        method: 'get'
      })
      if (response.data && response.data.code === 1 && response.data.data) {
        const data = response.data.data
        const igneous = data.filter((item: any) => item.type_code === '002002').map((item: any) => ({ label: `${item.name} (${item.foreign_name})`, id: item.id }))
        const sedimentary = data.filter((item: any) => item.type_code === '002001').map((item: any) => ({ label: `${item.name} (${item.foreign_name})`, id: item.id }))
        const metamorphic = data.filter((item: any) => item.type_code === '002003').map((item: any) => ({ label: `${item.name} (${item.foreign_name})`, id: item.id }))
        setOptions1(igneous)
        setOptions2(sedimentary)
        setOptions3(metamorphic)
        if (selectedRockTypeId) {
          const option = { label: selectedRockType, id: selectedRockTypeId }
          if (igneous.some((opt: SelectOption) => opt.id == selectedRockTypeId)) setValue1([option])
          else if (sedimentary.some((opt: SelectOption) => opt.id == selectedRockTypeId)) setValue2([option])
          else if (metamorphic.some((opt: SelectOption) => opt.id == selectedRockTypeId)) setValue3([option])
        }
      }
    } catch (error) {
      console.error('获取岩石种类失败:', error)
    }
  }, [selectedRockType, selectedRockTypeId])

  React.useEffect(() => {
    fetchOptions()
  }, [fetchOptions])

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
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
          // borderBottom: "2px solid rgb(41, 49, 55)", // 移除横线，风格统一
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
          }}>3</span>
          <span style={{
            fontSize: "20px",
            fontWeight: "bold",
          }}>岩石种类</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <div style={{ padding: "0 1.5rem" }}>
          <Block
            $style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              marginBottom: "1rem",
            }}
          >
            <Select
              options={options1}
              value={value1}
              placeholder="火成岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue1, 1)}
              disabled={!!(value2.length || value3.length)}
              overrides={selectOverrides}
            />
            <Select
              options={options2}
              value={value2}
              placeholder="沉积岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue2, 2)}
              disabled={!!(value1.length || value3.length)}
              overrides={selectOverrides}
            />
            <Select
              options={options3}
              value={value3}
              placeholder="变质岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue3, 3)}
              disabled={!!(value1.length || value2.length)}
              overrides={selectOverrides}
            />

            {/* 结果显示区域 */}
            <Block
              $style={{
                marginTop: "0.6rem",
                borderRadius: "8px",
                minHeight: "60px",
              }}
            >
              {/* 上传岩样图片识别按钮 - 与导入地形中导入文件按钮样式一致 */}
              <input
                type="file"
                ref={inputFileRef}
                style={{ display: "none" }}
                onChange={handleFileUpload}
                accept="image/*"
              />
              <div
                onClick={handleUploadClick}
                title="AiBlast支持 .png，.jpg 和 .jpeg 的图片格式"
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
                    点击上传岩样图片识别
                  </span>
                </div>
              </div>

              {/* 拖拽区域 - 与导入地形中拖拽区域样式一致 */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={css({
                  marginTop: "16px",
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
                onClick={handleUploadClick}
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

              {/* 已上传图片预览卡片 */}
              {uploadedImage && (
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
                  >
                    {/* 图片预览区域 */}
                    <div style={{ width: '100%', height: 140, background: '#f5f7fa', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                      <img 
                        src={uploadedImage} 
                        alt="预览图片"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover"
                        }}
                      />
                      {/* 操作按钮 */}
                      <div style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 8 }}>
                        <div
                          title="放大查看"
                          onClick={(e) => { e.stopPropagation(); setIsPreviewOpen(true); }}
                          style={{ width: 28, height: 28, borderRadius: 14, background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.15)', cursor: 'pointer' }}
                        >
                          <Search size={16} />
                        </div>
                        <div
                          title="删除文件"
                          onClick={handleRemoveFile}
                          style={{ width: 28, height: 28, borderRadius: 14, background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.15)', cursor: 'pointer', color: '#d00', fontWeight: 700 }}
                        >
                          ×
                        </div>
                      </div>
                    </div>
                  </div>
                  {/* 文件名显示在卡片下方 */}
                  <div style={{ marginTop: '8px', padding: '0 4px' }}>
                    <div style={{ fontSize: 12, color: '#000', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }} title={uploadedFileName}>{uploadedFileName}</div>
                  </div>
                </div>
              )}

              <Block $style={{ 
                fontSize: "16px", 
                fontWeight: 500,
                marginBottom: "8px",
                marginTop: "16px",
                color: "#000000",
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}>
                <span style={{
                  width: "6px",
                  height: "16px",
                  backgroundColor: "rgb(41, 49, 55)",
                  borderRadius: "3px",
                  display: "inline-block"
                }}></span>
                结果
              </Block>
              <Block
                $style={{
                  width: "100%",
                  padding: "8px",
                  fontSize: "12px",
                  fontWeight: "600",
                  backgroundColor: "#E9E9EC",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#000000",
                  border: "1px solid #E9E9EC",
                  boxSizing: "border-box",
                  minHeight: "36px"
                }}
              >    
               <span style={{ color: "#000000" }}>{selectedRockType || " "}</span>
              </Block>
            </Block>
          </Block>
        </div>
      </Scrollable>
      {/* 大图预览弹窗 */}
      <Modal onClose={() => setIsPreviewOpen(false)} isOpen={isPreviewOpen} closeable size="auto" overrides={{ Dialog: { style: { background: "transparent", boxShadow: "none" } } }}>
        <div style={{ background: "white", borderRadius: 8, padding: 12, boxShadow: "0 4px 24px rgba(0,0,0,0.18)", maxWidth: 700, maxHeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img src={uploadedImage || ''} alt="大图预览" style={{ maxWidth: 650, maxHeight: 550, objectFit: "contain" }} />
        </div>
      </Modal>
    </Block>
  )
}
