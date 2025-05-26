import React, { useState, useEffect } from "react"
import { Block } from "baseui/block"
import { Input } from "baseui/input"
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import axios from "axios"
import { toaster } from "baseui/toast"
import { useRockStore } from "~/store/imageStore"
import { useImageStore } from "~/store/imageStore"
import { useRockStrengthStore } from "~/store/rockStrengthStore"

interface StrengthRange {
  description: string
  examples: string
  range: string
  color: string
  midValue: number
}

const strengthRanges: StrengthRange[] = [
  {
    description: "敲击试样，只能打下小块",
    examples: "新鲜玄武岩、燧石、辉绿岩、片麻岩、花岗岩、石英岩",
    range: ">250 MPa",
    color: "#28a745",
    midValue: 275
  },
  {
    description: "试样需地质锤锤击多次，才致其断裂",
    examples: "角闪岩、砂岩、玄武岩、辉长岩、片麻岩、花岗闪长岩、石灰岩",
    range: "100-250 MPa",
    color: "#4834d4",
    midValue: 175
  },
  {
    description: "试样需地质锤锤击一次以上，才能致其断裂",
    examples: "石灰石、大理石、干软岩、砂岩、片岩、页岩、粉砂岩",
    range: "50-100 MPa",
    color: "#ffa502",
    midValue: 75
  },
  {
    description: "用小刀刮削不动，用地质锤只一次锤击可致试样断裂",
    examples: "粘土岩、煤、片岩、页岩、粉砂岩",
    range: "25-50 MPa",
    color: "#ff7979",
    midValue: 37.5
  },
  {
    description: "用小刀刻有困难，但用地质锤用力锤击，可留下浅坑",
    examples: "白垩、岩盐",
    range: "5-25 MPa",
    color: "#ff7979",
    midValue: 15
  },
  {
    description: "用地质锤用力锤击，可致其粉碎，用小刀能刻得动",
    examples: "高度风化或变质的岩石",
    range: "1-5 MPa",
    color: "#ffbe76",
    midValue: 3
  }
]

export default function () {
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isUploading, setIsUploading] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // 使用Zustand持久化状态
  const zustandSelectedStrength = useRockStrengthStore((state) => state.selectedStrength)
  const zustandSelectedRange = useRockStrengthStore((state) => state.selectedRangeIndex)
  const setZustandSelectedStrength = useRockStrengthStore((state) => state.setSelectedStrength)
  const setZustandSelectedRange = useRockStrengthStore((state) => state.setSelectedRangeIndex)

  // 兼容旧的状态管理
  const oldSelectedStrength = useRockStore((state) => state.selectedStrength)
  const setOldSelectedStrength = useRockStore((state) => state.setSelectedStrength)
  const oldSelectedRange = useRockStore((state) => state.selectedRangeIndex)
  const setOldSelectedRange = useRockStore((state) => state.setSelectedRangeIndex)

  // 使用合并后的状态
  const [selectedStrength, setSelectedStrength] = useState(zustandSelectedStrength || oldSelectedStrength || '')
  const [selectedRange, setSelectedRange] = useState<number | null>(zustandSelectedRange || oldSelectedRange || null)

  // 初始化时同步状态
  useEffect(() => {
    if (zustandSelectedStrength) {
      // 更新本地状态
      setSelectedStrength(zustandSelectedStrength)
      setSelectedRange(zustandSelectedRange)
      
      // 更新旧的状态管理
      setOldSelectedStrength(zustandSelectedStrength)
      setOldSelectedRange(zustandSelectedRange)
    } else if (oldSelectedStrength) {
      // 如果只有旧状态，则更新新的状态管理
      setZustandSelectedStrength(oldSelectedStrength)
      setZustandSelectedRange(oldSelectedRange)
    }
  }, [])

  // 判断数值所属范围
  const determineRange = (value: number): number | null => {
    if (value > 250) return 0
    if (value >= 100 && value <= 250) return 1
    if (value >= 50 && value < 100) return 2
    if (value >= 25 && value < 50) return 3
    if (value >= 5 && value < 25) return 4
    if (value >= 1 && value < 5) return 5
    return null
  }

  // 处理强度值变化
  const handleStrengthChange = (value: string) => {
    const numericPart = value.replace(/[^\d.-]/g, ''); // 移除非数字字符
    const numValue = parseFloat(numericPart);
    
    if (!isNaN(numValue)) {
      const formattedValue = `${numValue.toFixed(3)} MPa`;
      
      // 更新本地状态
      setSelectedStrength(formattedValue);
      
      // 自动判断并高亮对应范围
      const rangeIndex = determineRange(numValue);
      setSelectedRange(rangeIndex);
      
      // 更新Zustand状态
      setZustandSelectedStrength(formattedValue);
      setZustandSelectedRange(rangeIndex);
      
      // 更新旧的状态管理
      setOldSelectedStrength(formattedValue);
      setOldSelectedRange(rangeIndex);
    } else if (value === "" || numericPart === "") {
      // 清空所有状态
      setSelectedStrength("");
      setSelectedRange(null);
      setZustandSelectedStrength("");
      setZustandSelectedRange(null);
      setOldSelectedStrength("");
      setOldSelectedRange(null);
    }
  }

  // 倒计时函数
  const startCountdown = () => {
    setCountdown(21)
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  // 处理文件上传
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      toaster.negative('请选择一个文件')
      return
    }

    // 重置文件输入
    if (event.target) {
      event.target.value = ''
    }

    setIsUploading(true)
    startCountdown()
    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await axios.post("http://212.64.29.33:8088/process_file", formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })
      
      const ucsValue = response.data.Explosive_coefficient
      const formattedValue = `${ucsValue.toFixed(3)} MPa`
      
      // 更新所有状态
      setSelectedStrength(formattedValue)
      handleStrengthChange(formattedValue)
      
      // 处理图片列表
      const imgList = response.data.XGround
      console.log('接收到的原始图片数据：', imgList)
      
      // 转换base64图片数据
      const processedImages = imgList.map((base64String: string) => {
        return `data:image/jpg;base64,${base64String}`
      })
      
      console.log('处理后的图片数据：', processedImages)
      useImageStore.getState().setImageList(processedImages)
      toaster.positive('文件上传成功！')
      setCountdown(0)
      
    } catch (error) {
      console.error('文件上传错误:', error)
      toaster.negative('文件上传失败，请重试')
      setCountdown(0)
    } finally {
      setIsUploading(false)
    }
  }

  // 触发文件选择
  const triggerFileInput = () => {
    fileInputRef.current?.click()
  }

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* 标题栏 */}
      <Block $style={{
        display: "flex",
        alignItems: "center",
        fontWeight: 500,
        justifyContent: "space-between",
        padding: "1.4rem 1.5rem",
      }}>
        <Block $style={{
          fontSize: "18px",
          color: "#1a1a1a",
          borderBottom: "2px solid rgb(41, 49, 55)",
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
          }}>2</span>
          <span style={{
            fontSize: "20px",
            fontWeight: "bold",
          }}>岩石强度</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>

      <Scrollable>
        <div style={{ padding: "0.05rem 1.5rem" }}>
          {/* 强度范围表格 */}
          <Block $style={{
            marginBottom: "1.5rem",
            backgroundColor: "#f8f9fa",
            borderRadius: "8px",
            overflow: "hidden"
          }}>
            {strengthRanges.map((range, index) => (
              <Block 
                key={index} 
                onClick={() => {
                  const formattedValue = `${range.midValue} MPa`;
                  
                  // 更新所有状态
                  setSelectedRange(index)
                  setSelectedStrength(formattedValue)
                  setZustandSelectedRange(index)
                  setZustandSelectedStrength(formattedValue)
                  setOldSelectedRange(index)
                  setOldSelectedStrength(formattedValue)
                }}
                $style={{
                  padding: "1rem",
                  borderBottom: index < strengthRanges.length - 1 ? "1px solid #e9ecef" : "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "1rem",
                  cursor: "pointer",
                  backgroundColor: selectedRange === index ? `${range.color}15` : "transparent",
                  transition: "all 0.3s ease",
                  ':hover': {
                    backgroundColor: `${range.color}10`,
                    transform: "translateX(4px)"
                  }
                }}>
                <Block $style={{ flex: 1 }}>
                  <Block $style={{
                    fontSize: "14px",
                    color: selectedRange === index ? range.color : "#1a1a1a",
                    marginBottom: "0.5rem",
                    transition: "color 0.3s ease",
                    fontWeight: selectedRange === index ? "500" : "normal"
                  }}>{range.description}</Block>
                  <Block $style={{
                    fontSize: "13px",
                    color: selectedRange === index ? range.color : "#666",
                    transition: "color 0.3s ease"
                  }}>{range.examples}</Block>
                </Block>
                {/* 强度范围 */}
                <Block $style={{
                  padding: "4px 4px",
                  borderRadius: "4px",
                  backgroundColor: range.color,
                  color: "white",
                  fontSize: "14px",
                  fontWeight: 500,
                  width: "105px",
                  height: "32px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: selectedRange === index ? "scale(1.1)" : "scale(1)",
                  transition: "all 0.3s ease",
                  boxShadow: selectedRange === index ? "0 2px 8px " + range.color + "80" : "none"
                }}>
                  {range.range}
                </Block>
              </Block>
            ))}
          </Block>

          {/* 结果显示 */}
          <Block>
            <Block $style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "0.5rem"
            }}>
              <span style={{
                width: "6px",
                height: "16px",
                backgroundColor: "rgb(41, 49, 55)",
                borderRadius: "3px",
                display: "inline-block"
              }}></span>
              <span style={{
                fontSize: "16px",
                fontWeight: "bold",
                color: "#1a1a1a"
              }}>您判定的岩石单轴抗压强度：</span>
            </Block>
            <Block $style={{ border:"1px solid black",width:"431px",height:"48px",fontSize: "16px" , backgroundColor: "white",borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center"}}>    
               <span style={{ color: "rgb(66, 137, 208)" }}>
                 {typeof selectedStrength === 'string' ? selectedStrength.replace(/ *MPa/i, '') : selectedStrength}
               </span>
               <span style={{ fontSize: "14px", color: "#999", position: "absolute", right: "35px"}}>MPa</span>
            </Block>  
          </Block>

          {/* 文件上传部分 */}
          <Block $style={{ marginBottom: "1rem", marginTop: "2rem" }}>
            <Block $style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "0.5rem"
            }}>
              <span style={{
                width: "6px",
                height: "16px",
                backgroundColor: "rgb(41, 49, 55)",
                borderRadius: "3px",
                display: "inline-block"
              }}></span>
              <span style={{
                fontSize: "16px",
                fontWeight: "bold",
                color: "#1a1a1a"
              }}>上传上一循环随钻参数</span>
            </Block>
            <Block onClick={triggerFileInput} $style={{
              padding: "1rem",
              border: "2px dashed #ddd",
              borderRadius: "8px",
              cursor: "pointer",
              backgroundColor: "#f8f9fa",
              textAlign: "center",
              transition: "all 0.3s ease",
              ':hover': {
                borderColor: "#2196f3",
                backgroundColor: "#f1f8fe"
              }
            }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              <Block $style={{
                color: "#666",
                fontSize: "14px"
              }}>
                {isUploading ? (
                  <>上传中...{countdown > 0 && `(${countdown}s)`}</>
                ) : (
                  <>点击此处上传文件</>
                )}
              </Block>
            </Block>
          </Block>
        </div>
      </Scrollable>
    </Block>
  )
}
