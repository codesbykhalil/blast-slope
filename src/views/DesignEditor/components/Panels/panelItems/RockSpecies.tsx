import React ,{useEffect} from "react"
import { useEditor } from "@layerhub-io/react"
import { Block } from "baseui/block"
import Scrollable from "~/components/Scrollable"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import { useStyletron } from "baseui"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { Select } from "baseui/select"
import { recognizeRockImage, type RockRecognitionInputs } from "~/api/rockRecognition"
import { useRockSpeciesStore } from "~/store/rockSpeciesStore"
import Search from "~/components/Icons/toolbar/Search"
import { Modal } from "baseui/modal"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  hintStyle,
  resultBoxStyle,
  fileNameStyle
} from "~/styles/typographyStyles"
import {
  primaryButtonStyle,
  primaryButtonTextStyle
} from "~/styles/buttonStyles"
import { sidebarSelectOverrides } from "~/styles/selectStyles"

interface SelectOption {
  label: string;
  id?: string | number;
}

interface RecognitionFieldConfig {
  key: keyof RockRecognitionInputs;
  label: string;
  placeholder: string;
  options: SelectOption[];
}

const UNKNOWN_OPTION: SelectOption = { label: "无法判断", id: "无法判断" }
const MAX_RECOGNITION_IMAGE_SIZE = 20 * 1024 * 1024

const recognitionFieldConfigs: RecognitionFieldConfig[] = [
  {
    key: "rock_shape",
    label: "岩石形态",
    placeholder: "请选择岩石形态",
    options: [UNKNOWN_OPTION, { label: "块状，没有明显方向性", id: "块状，没有明显方向性" }, { label: "一层一层的，像千层饼", id: "一层一层的，像千层饼" }, { label: "像书页一样薄片状，能一片片剥开", id: "像书页一样薄片状，能一片片剥开" }, { label: "深浅颜色条带交替，像五花肉", id: "深浅颜色条带交替，像五花肉" }, { label: "含有贝壳、植物叶片等印痕或化石", id: "含有贝壳、植物叶片等印痕或化石" }],
  },
  {
    key: "grain_size",
    label: "颗粒粒径",
    placeholder: "请选择颗粒粒径",
    options: [UNKNOWN_OPTION, { label: "完全看不到颗粒，断面像瓷器或玻璃", id: "完全看不到颗粒，断面像瓷器或玻璃" }, { label: "像面粉 / 滑石粉（极细）", id: "像面粉 / 滑石粉（极细）" }, { label: "像细沙", id: "像细沙" }, { label: "像粗盐 / 白糖", id: "像粗盐 / 白糖" }, { label: "像米粒", id: "像米粒" }, { label: "像黄豆或更大", id: "像黄豆或更大" },{ label: "大小混杂，粗细不均", id: "大小混杂，粗细不均" }],
  },
  {
    key: "surface_texture",
    label: "表面纹理",
    placeholder: "请选择表面纹理",
    options: [UNKNOWN_OPTION, { label: "粗糙，像砂纸", id: "粗糙，像砂纸" }, { label: "颗粒感明显，但不太粗糙", id: "颗粒感明显，但不太粗糙" }, { label: "层理明显", id: "层理明显" }, { label: "细腻平滑", id: "细腻平滑" }, { label: "滑腻，像蜡或肥皂", id: "滑腻，像蜡或肥皂" }, { label: "玻璃感，断口光滑反光", id: "玻璃感，断口光滑反光" }, { label: "断口参差不齐，土状", id: "断口参差不齐，土状" }],
  },
  {
    key: "hardness",
    label: "硬度",
    placeholder: "请选择硬度",
    options: [UNKNOWN_OPTION, { label: "指甲能划动", id: "指甲能划动" }, { label: "硬币能划动，指甲划不动", id: "硬币能划动，指甲划不动" }, { label: "小刀能划动，硬币划不动", id: "小刀能划动，硬币划不动" }, { label: "小刀刻不动", id: "小刀刻不动" }],
  },
  {
    key: "odor_after_wetting",
    label: "湿水气味",
    placeholder: "请选择湿水气味",
    options: [UNKNOWN_OPTION, { label: "无明显气味", id: "无明显气味" }, { label: "泥腥味 / 土腥味", id: "泥腥味 / 土腥味" }, { label: "硫磺味 / 臭鸡蛋味", id: "硫磺味 / 臭鸡蛋味" }, { label: "油味 / 沥青味", id: "油味 / 沥青味" },{ label: "铁锈味 / 金属味", id: "铁锈味 / 金属味" }, { label: "霉味 / 腐殖味", id: "霉味 / 腐殖味" }],
  },
  {
    key: "water_absorption",
    label: "吸水性",
    placeholder: "请选择吸水性",
    options: [UNKNOWN_OPTION, { label: "滴一滴水，迅速被吸入", id: "滴一滴水，迅速被吸入" }, { label: "滴一滴水，缓慢渗入", id: "滴一滴水，缓慢渗入" }, { label: "滴一滴水，基本不吸水", id: "滴一滴水，基本不吸水" }, { label: "表面遇水变软、变黏或变泥", id: "表面遇水变软、变黏或变泥" }],
  },
  {
    key: "knock_sound",
    label: "敲击声",
    placeholder: "请选择敲击声",
    options: [UNKNOWN_OPTION, { label: "很清脆，像敲瓷器/玻璃", id: "很清脆，像敲瓷器/玻璃" }, { label: "较清脆", id: "较清脆" }, { label: "一般，既不清脆也不沉闷", id: "一般，既不清脆也不沉闷" }, { label: "较沉闷", id: "较沉闷" },{ label: "很沉闷，像敲木头或土块", id: "很沉闷，像敲木头或土块" }],
  },
  {
    key: "fracture_luster",
    label: "断口光泽",
    placeholder: "请选择断口光泽",
    options: [UNKNOWN_OPTION, { label: "金属光泽", id: "金属光泽" }, { label: "玻璃光泽", id: "玻璃光泽" }, { label: "油脂光泽", id: "油脂光泽" }, { label: "丝绸光泽", id: "丝绸光泽" }, { label: "土状无光泽", id: "土状无光泽" }],
  },
]

const defaultRecognitionSelections = recognitionFieldConfigs.reduce((acc, field) => {
  acc[field.key] = [UNKNOWN_OPTION]
  return acc
}, {} as Record<keyof RockRecognitionInputs, SelectOption[]>)
// 下拉菜单通用样式
const selectOverrides = {
  ControlContainer: {
    style: ({ $isFocused, $disabled }: any) => ({
      backgroundColor: "#f8f8fb",
      borderRadius: "8px",
      minHeight: "auto",
      padding: "0",
      ":hover": ($isFocused || $disabled) ? {} : {
        borderLeftColor: "#000000",
        borderRightColor: "#000000",
        borderTopColor: "#000000",
        borderBottomColor: "#000000"
      }
    })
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
  SelectArrow: {
    component: ({ $isOpen }: any) => (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="currentColor"
        style={{
          transform: $isOpen ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform 0.2s ease"
        }}
      >
        <path d="M5 7l5 5 5-5H5z" />
      </svg>
    )
  },
  Popover: {
    props: {
      overrides: {
        Body: {
          style: {
            zIndex: 10000,
          },
        },
        Inner: {
          style: {
            zIndex: 10000,
          },
        },
      },
    },
  },
  DropdownContainer: {
    style: {
      backgroundColor: "#ffffff",
      borderTopLeftRadius: "8px",
      borderTopRightRadius: "8px",
      borderBottomLeftRadius: "8px",
      borderBottomRightRadius: "8px",
      boxShadow: "0 8px 24px rgba(15, 23, 42, 0.16)",
      overflow: "visible",
      zIndex: 10000,
    },
  },
  Dropdown: {
    style: {  
      backgroundColor: "#ffffff",
      maxHeight: "260px",
      overflowY: "auto",
    },
  },
  DropdownListItem: {
    style: {
      fontSize: "12px",
      ':hover': {
        backgroundColor: '#f5f5f5'
      }
    }
  },
  OptionContent: {
    style: {
      fontSize: "12px"
    }
  }
}

export default function () {
  const editor = useEditor()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [css] = useStyletron()
  
  // 状态管理
  const [value1, setValue1] = React.useState<SelectOption[]>([])
  const [value2, setValue2] = React.useState<SelectOption[]>([])
  const [value3, setValue3] = React.useState<SelectOption[]>([])
  const [uploadStatus, setUploadStatus] = React.useState("上传岩样图片识别")
  const inputFileRef = React.useRef<HTMLInputElement>(null)
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false)
  const [isDragOver, setIsDragOver] = React.useState(false)
  const [recognitionSelections, setRecognitionSelections] = React.useState(defaultRecognitionSelections)

  // 使用持久化状态管理（sessionStorage）
  const {
    selectedRockType,
    selectedRockTypeId,
    uploadedImage,
    uploadedFileName,
    rockType,
    loadRockTypes,
    setSelectedRockType,
    setSelectedRockTypeId,
    setUploadedImage,
    setUploadedFileName,
    resetState
  } = useRockSpeciesStore()

  const options1 = rockType.igneous
  const options2 = rockType.sedimentary
  const options3 = rockType.metamorphic

  React.useEffect(() => {
    if (import.meta.env.DEV) {
      console.log("岩石种类下拉选项数量：", {
        igneous: options1.length,
        sedimentary: options2.length,
        metamorphic: options3.length,
      })
    }
  }, [options1.length, options2.length, options3.length])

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

  const getRecognitionInputs = (): RockRecognitionInputs => recognitionFieldConfigs.reduce((acc, field) => {
    acc[field.key] = String(recognitionSelections[field.key]?.[0]?.id || recognitionSelections[field.key]?.[0]?.label || "无法判断")
    return acc
  }, {} as RockRecognitionInputs)

  const handleRecognitionFieldChange = (key: keyof RockRecognitionInputs, value: any[]) => {
    setRecognitionSelections((prev) => ({
      ...prev,
      [key]: value.length > 0 ? value as SelectOption[] : [UNKNOWN_OPTION],
    }))
  }

  // 处理文件上传 - 调用后端代理的 Dify 岩样识别工作流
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

    if (file.size > MAX_RECOGNITION_IMAGE_SIZE) {
      setUploadStatus("图片过大，请压缩到 20MB 以内")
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

    try {
      const result = await recognizeRockImage(file, getRecognitionInputs())
      const analysisResult = result.rockName || result.rockNameZh || result.rawText
      
      if (analysisResult) {
        console.log('识别结果:', result)
        setSelectedRockType(analysisResult)
        setUploadStatus("识别成功！")
      } else {
        setUploadStatus("识别失败：未获取到结果")
        console.error('识别失败：响应数据格式异常', result)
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

    useEffect(() => {
    loadRockTypes()
  }, [loadRockTypes])

  React.useEffect(() => {
    if (!selectedRockTypeId) return

    const option = [...options1, ...options2, ...options3].find((opt) => opt.id == selectedRockTypeId)
    if (!option) return

    if (options1.some((opt) => opt.id == selectedRockTypeId)) {
      setValue1([option])
      setValue2([])
      setValue3([])
    } else if (options2.some((opt) => opt.id == selectedRockTypeId)) {
      setValue1([])
      setValue2([option])
      setValue3([])
    } else if (options3.some((opt) => opt.id == selectedRockTypeId)) {
      setValue1([])
      setValue2([])
      setValue3([option])
    }
  }, [options1, options2, options3, selectedRockTypeId])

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
          ...panelTitleContainerStyle,
          paddingBottom: "7px",
          marginBottom: "0px"
        }}>
          <span style={panelTitleNumberStyle}>3</span>
          <span style={panelTitleStyle}>岩石种类</span>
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
              overrides={sidebarSelectOverrides}
            />
            <Select
              options={options2}
              value={value2}
              placeholder="沉积岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue2, 2)}
              disabled={!!(value1.length || value3.length)}
              overrides={sidebarSelectOverrides}
            />
            <Select
              options={options3}
              value={value3}
              placeholder="变质岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue3, 3)}
              disabled={!!(value1.length || value2.length)}
              overrides={sidebarSelectOverrides}
            />

            <Block $style={{
              ...sectionTitleContainerStyle,
              marginTop: "4px"
            }}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>识别辅助特征</span>
            </Block>
            <Block
              $style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
              }}
            >
              {recognitionFieldConfigs.map((field) => (
                <Block key={field.key} $style={{ minWidth: 0 }}>
                  <div style={{ ...hintStyle, marginBottom: "4px", color: "#666666" }}>{field.label}</div>
                  <Select
                    options={field.options}
                    value={recognitionSelections[field.key]}
                    placeholder={field.placeholder}
                    onChange={({ value }) => handleRecognitionFieldChange(field.key, [...value])}
                    overrides={sidebarSelectOverrides}
                  />
                </Block>
              ))}
            </Block>
            {/* 结果显示区域 */}
            <Block
              $style={{
                marginTop: "0.6rem",
                borderRadius: "8px",
                minHeight: "60px",
              }}
            >
              {/* 上传岩样图片识别按钮 - 点击直接触发本地文件选择 */}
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
                className={css(primaryButtonStyle)}
                style={{ position: "relative", zIndex: 0 }}
              >
                <div style={primaryButtonTextStyle}>
                  点击上传岩样图片识别
                </div>
              </div>

              {/* 拖拽区域 + 云端导入快捷入口 */}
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
                ...hintStyle,
                color: isDragOver ? "#2855fc" : "#999999"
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
                    <div style={{ ...fileNameStyle, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }} title={uploadedFileName}>{uploadedFileName}</div>
                  </div>
                </div>
              )}

              <Block $style={{ 
                ...sectionTitleContainerStyle,
                marginTop: "16px"
              }}>
                <span style={sectionTitleBarStyle}></span>
                <span style={sectionTitleStyle}>结果</span>
              </Block>
              <Block $style={resultBoxStyle}>    
               <span style={{ color: "#333" }}>{selectedRockType || " "}</span>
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
