import React from "react"
import { useEditor } from "@layerhub-io/react"
import { Block } from "baseui/block"
import Scrollable from "~/components/Scrollable"
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
import { useStyletron } from "baseui"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { Select } from "baseui/select"
import axios from "axios"
import { useRockSpeciesStore } from "~/store/rockSpeciesStore"
import { Trash, UploadCloud } from "lucide-react"
import Search from "~/components/Icons/Search"
import { Modal } from "baseui/modal"
import Cookies from "js-cookie"

const API_BASE_URL = "http://111.229.115.234:8099"
const ROCK_TYPE_API = `${API_BASE_URL}/rockType/all`

interface SelectOption {
  label: string;
  id?: string | number;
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

  // 处理文件上传
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = async () => {
        if (typeof reader.result === 'string') {
          setUploadedImage(reader.result)
          setUploadedFileName(file.name)
          setUploadStatus("正在识别...")
          try {
            const formData = new FormData()
            formData.append('file', file)
            const response = await axios.post("http://212.64.29.33:8080/uploadImg", formData, {
              headers: { 'Content-Type': 'multipart/form-data' }
            })
            if (response.data && response.data.name) {
              setSelectedRockType(response.data.name)
              setUploadStatus("识别成功！")
            } else {
              setUploadStatus("识别失败：未获取到结果")
            }
          } catch (error) {
            setUploadStatus("识别失败：" + ((error as any).response?.data?.message || (error as any).message || '未知错误'))
          }
        }
      }
      reader.readAsDataURL(file)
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

  // 获取岩石种类选项
  const fetchOptions = React.useCallback(async () => {
    try {
      // 从cookie中获取用户token
      const userToken = Cookies.get('user_token')
      
      if (!userToken) {
        console.error('未找到用户token')
        return
      }

      const response = await axios.get(ROCK_TYPE_API, {
        headers: { 'token': userToken }
      })
      if (response.data.code === 1 && response.data.data) {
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
    } catch {}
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
          padding: "1.4rem 1.5rem",
        }}
      >
        <Block $style={{
          fontSize: "18px",
          color: "#1a1a1a", 
          paddingBottom: "5px",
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
              gap: "1rem",
              marginBottom: "1rem",
            }}
          >
            <Select
              options={options1}
              value={value1}
              placeholder="火成岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue1, 1)}
              disabled={!!(value2.length || value3.length)}
              overrides={{
                ControlContainer: {
                  style: {
                    backgroundColor: "#f8f8fb",
                    borderRadius: "8px",
                  },
                },
                DropdownListItem: {
                  style: {
                    ':hover': {
                      backgroundColor: '#1976d2'
                    }
                  }
                },
                OptionContent: {
                  style: {
                    ':hover': {
                      color: '#ffffff'
                    }
                  }
                }
              }}
            />
            <Select
              options={options2}
              value={value2}
              placeholder="沉积岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue2, 2)}
              disabled={!!(value1.length || value3.length)}
              overrides={{
                ControlContainer: {
                  style: {
                    backgroundColor: "#f8f8fb",
                    borderRadius: "8px",
                  },
                },
                DropdownListItem: {
                  style: {
                    ':hover': {
                      backgroundColor: '#1976d2'
                    }
                  }
                },
                OptionContent: {
                  style: {
                    ':hover': {
                      color: '#ffffff'
                    }
                  }
                },
              
              }}
            />
            <Select
              options={options3}
              value={value3}
              placeholder="变质岩（按拼音排序）"
              onChange={({ value }) => handleSelectChange([...value], setValue3, 3)}
              disabled={!!(value1.length || value2.length)}
              overrides={{
                ControlContainer: {
                  style: {
                    backgroundColor: "#f8f8fb",
                    borderRadius: "8px",
                  },
                },
                DropdownListItem: {
                  style: {
                    ':hover': {
                      backgroundColor: '#1976d2'
                    }
                  }
                },
                OptionContent: {
                  style: {
                    ':hover': {
                      color: '#ffffff'
                    }
                  }
                }
              }}
            />

            {/* 结果显示区域 */}
            <Block
              $style={{
                marginTop: "1rem",
                borderRadius: "8px",
                minHeight: "60px",
              }}
            >
              <input
                type="file"
                ref={inputFileRef}
                style={{ display: "none" }}
                onChange={handleFileUpload}
                accept="image/*"
              />
              <Block
                onClick={handleUploadClick}
                $style={{
                  width: "431px",
                  height: "300px",
                  border: "1px dashed #ccc",
                  borderRadius: "8px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  backgroundColor: "#f8f8fb",
                  overflow: "hidden",
                  position: "relative"
                }}
              >
                {/* 文件上传内容 */}
                {!uploadedImage ? (
                  <>
                    <Block $style={{ 
                      fontSize: "36px",
                      marginBottom: "10px"
                    }}>
                      <UploadCloud size={64} color="#4db6ac" strokeWidth={1.5} />
                    </Block>
                    <Block $style={{ marginBottom:"1rem"}}>{uploadStatus}</Block>
                  </>
                ) : (
                  <>
                    <Block $style={{ width: "100%", height: "100%", display: "flex", justifyContent: "center", alignItems: "center",  backgroundColor: "#ffffff", position: "relative" }}>
                      <img 
                        src={uploadedImage} 
                        alt="预览图片"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "100%",
                          objectFit: "contain"
                        }}
                      />
                    </Block>
                    {/* 文件名、垃圾桶和放大镜图标，绝对定位在底部 */}
                    <div style={{
                      position: "absolute",
                      left: 0,
                      bottom: 0,
                      width: "100%",
                      height: "38px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "0 16px",
                      background: "#f8f8fb"
                    }}>
                      <span style={{ color: "#333", fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 260 }}>{uploadedFileName}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ cursor: "pointer", display: "flex", alignItems: "center" }} onClick={handleRemoveFile}>
                          <Trash size={22} color="#000" />
                        </span>
                        <span style={{ cursor: "pointer", display: "flex", alignItems: "center" }} onClick={e => { e.stopPropagation(); setIsPreviewOpen(true); }}>
                          <Search size={24} />
                        </span>
                      </span>
                    </div>
                  </>
                )}
              </Block>

              <Block $style={{ 
                fontSize: "12px", 
                color: "#666", 
                marginBottom: "8px", 
                textAlign: "center",
                paddingTop: "10px"
              }}>
                AiBlast支持 <span style={{ textDecoration: "underline solid #000" }}>.png</span>，
                <span style={{ textDecoration: "underline solid #000" }}>.jpg</span> 和 
                <span style={{ textDecoration: "underline solid #000" }}> .jpeg</span>
              </Block>
              <Block $style={{ 
                fontSize: "16px", 
                fontWeight: "bold",
                marginBottom: "8px",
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
                结果：
              </Block>
              <Block $style={{ border:"1px solid black",width:"431px",height:"48px",fontSize: "16px" , backgroundColor: "white",borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center"}}>    
               <span style={{ color: "rgb(66, 137, 208)" }}>{selectedRockType}</span>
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
