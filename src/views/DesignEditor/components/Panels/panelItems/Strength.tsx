import React, { useState, useEffect } from "react"
import { Block } from "baseui/block"
import { Input } from "baseui/input"
import { Modal, SIZE, ROLE } from "baseui/modal"
import { Button } from "baseui/button"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import axios from "axios"
import { toaster } from "baseui/toast"
import { useRockStore } from "~/store/imageStore"
import { useImageStore } from "~/store/imageStore"
import { useRockStrengthStore } from "~/store/rockStrengthStore"
import request from "~/utils/request"
import { ProjectManager } from "~/utils/projectManager"
import "~/styles/Skey.css"

interface StrengthRange {
  description: string
  examples: string
  range: string
  color: string
  midValue: number
}

interface MwdSimpleVO {
  id: number
  mwdid: number
  time: string
}

interface CloudFileListResponse {
  code: number
  msg: string | null
  data: MwdSimpleVO[]
  map: Record<string, any>
}

const strengthRanges: StrengthRange[] = [
  {
    description: "敲击试样，只能打下小块",
    examples: "新鲜玄武岩、燧石、辉绿岩、片麻岩、花岗岩、石英岩",
    range: ">250 MPa",
    color: "#1E3A8A",
    midValue: 275
  },
  {
    description: "试样需地质锤锤击多次，才致其断裂",
    examples: "角闪岩、砂岩、玄武岩、辉长岩、片麻岩、花岗闪长岩、石灰岩",
    range: "100-250 MPa",
    color: "#1E40AF",
    midValue: 175
  },
  {
    description: "试样需地质锤锤击一次以上，才能致其断裂",
    examples: "石灰石、大理石、干软岩、砂岩、片岩、页岩、粉砂岩",
    range: "50-100 MPa",
    color: "#2563EB",
    midValue: 75
  },
  {
    description: "用小刀刮削不动，用地质锤只一次锤击可致试样断裂",
    examples: "粘土岩、煤、片岩、页岩、粉砂岩",
    range: "25-50 MPa",
    color: "#3B82F6",
    midValue: 37.5
  },
  {
    description: "用小刀刻有困难，但用地质锤用力锤击，可留下浅坑",
    examples: "白垩、岩盐",
    range: "5-25 MPa",
    color: "#60A5FA",
    midValue: 15
  },
  {
    description: "用地质锤用力锤击，可致其粉碎，用小刀能刻得动",
    examples: "高度风化或变质的岩石",
    range: "1-5 MPa",
    color: "#93C5FD",
    midValue: 3
  }
]

export default function () {
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isUploading, setIsUploading] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showCloudFileModal, setShowCloudFileModal] = useState(false)
  const [cloudFileList, setCloudFileList] = useState<MwdSimpleVO[]>([])
  const [isLoadingCloudFiles, setIsLoadingCloudFiles] = useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  // 用于标记是否是从输入框触发的更新，避免循环更新
  const isFromInputRef = React.useRef(false)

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
  
  // 输入框的原始值（不带MPa单位）
  const getInputValue = (strength: string) => {
    if (typeof strength === 'string') {
      return strength.replace(/ *MPa/i, '').trim()
    }
    return ''
  }
  const [inputValue, setInputValue] = useState(() => {
    const initialStrength = zustandSelectedStrength || oldSelectedStrength || ''
    return getInputValue(initialStrength)
  })

  // 初始化时同步状态（只在组件挂载时执行一次）
  useEffect(() => {
    if (zustandSelectedStrength) {
      // 更新本地状态
      setSelectedStrength(zustandSelectedStrength)
      setSelectedRange(zustandSelectedRange)
      setInputValue(getInputValue(zustandSelectedStrength))
      
      // 更新旧的状态管理
      setOldSelectedStrength(zustandSelectedStrength)
      setOldSelectedRange(zustandSelectedRange)
    } else if (oldSelectedStrength) {
      // 如果只有旧状态，则更新新的状态管理
      setZustandSelectedStrength(oldSelectedStrength)
      setZustandSelectedRange(oldSelectedRange)
      setInputValue(getInputValue(oldSelectedStrength))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // 只在挂载时执行一次
  
  // 当selectedStrength变化时，同步更新inputValue（但排除用户正在输入的情况）
  useEffect(() => {
    // 如果是从输入框触发的更新，不在这里更新inputValue（避免循环）
    if (isFromInputRef.current) {
      isFromInputRef.current = false
      return
    }
    
    // 只有当selectedStrength是格式化后的值（包含"MPa"）时才更新inputValue
    // 这通常来自：等级选择、文件上传、或者其他程序更新
    if (typeof selectedStrength === 'string' && selectedStrength.includes('MPa')) {
      const newInputValue = getInputValue(selectedStrength)
      // 只有当新值与当前输入值不同时才更新（避免不必要的更新）
      if (newInputValue !== inputValue) {
        setInputValue(newInputValue)
      }
    } else if (selectedStrength === '') {
      // 如果selectedStrength被清空，也清空inputValue
      setInputValue('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStrength])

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

  // 处理强度值变化（来自输入框）
  const handleStrengthChange = (value: string) => {
    // 标记这是从输入框触发的更新
    isFromInputRef.current = true
    
    // 更新输入框显示值
    setInputValue(value);
    
    const numericPart = value.replace(/[^\d.-]/g, ''); // 移除非数字字符
    const numValue = parseFloat(numericPart);
    
    if (!isNaN(numValue)) {
      // ✅ 使用新的 inputUCS 方法
      // 自动更新: ucs, selectedStrength, selectedRangeIndex, ucsOrigin='input'
      const { inputUCS } = useRockStrengthStore.getState();
      inputUCS(numValue);
      
      // 同步到本地状态
      const formattedValue = `${numValue.toFixed(3)} MPa`;
      const rangeIndex = determineRange(numValue);
      setSelectedStrength(formattedValue);
      setSelectedRange(rangeIndex);
      
      // 同步到旧的状态管理（兼容性）
      setOldSelectedStrength(formattedValue);
      setOldSelectedRange(rangeIndex);
    } else if (value === "" || numericPart === "") {
      // 清空所有状态
      const { resetState } = useRockStrengthStore.getState();
      resetState();
      
      setSelectedStrength("");
      setSelectedRange(null);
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
    // 确保弹窗已关闭
    setShowUploadModal(false)
    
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
    
    // 添加 projectId 参数
    const projectId = ProjectManager.getProjectId()
    if (projectId) {
      formData.append('projectId', projectId)
    }

    try {
      const response = await axios.post("http://212.64.29.33:8088/process_file", formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })
      
      // 处理接口返回的数据结构：{code: 0, data: "JSON字符串", msg: "success"}
      if (response.data.code !== 0) {
        throw new Error(response.data.msg || '文件处理失败')
      }
      
      // 解析 data 字段中的 JSON 字符串
      const processData = typeof response.data.data === 'string' 
        ? JSON.parse(response.data.data) 
        : response.data.data
      
      const ucsValue = processData.Explosive_coefficient
      const imgList = processData.XGround
      
      console.log('接收到的原始图片数据：', imgList)
      
      // 转换base64图片数据
      const processedImages = imgList.map((base64String: string) => {
        return `data:image/jpg;base64,${base64String}`
      })
      
      console.log('处理后的图片数据：', processedImages)
      
      // ✅ 使用新的 updateFromUpload 方法
      // 自动更新: ucs, selectedStrength, selectedRangeIndex, ucsOrigin='upload', uploadedImages
      const { updateFromUpload } = useRockStrengthStore.getState();
      updateFromUpload({
        ucs: ucsValue,
        images: processedImages
      });
      
      // 同步到本地状态
      const formattedValue = `${ucsValue.toFixed(3)} MPa`;
      const rangeIndex = determineRange(ucsValue);
      setSelectedStrength(formattedValue);
      setSelectedRange(rangeIndex);
      
      // 同步到旧的状态管理（兼容性）
      setOldSelectedStrength(formattedValue);
      setOldSelectedRange(rangeIndex);
      
      // 同步图片到旧的 imageStore（兼容性）
      useImageStore.getState().setImageList(processedImages);
      
      toaster.positive('文件上传成功！');
      setCountdown(0);
      
    } catch (error) {
      console.error('文件上传错误:', error)
      toaster.negative('文件上传失败，请重试')
      setCountdown(0)
    } finally {
      setIsUploading(false)
    }
  }

  // 显示上传选择弹窗
  const triggerFileInput = () => {
    setShowUploadModal(true)
  }

  // 处理本地文件选择
  const handleLocalFile = () => {
    setShowUploadModal(false)
    fileInputRef.current?.click()
  }

  // 处理云端文件选择
  const handleCloudFile = async () => {
    setShowUploadModal(false)
    setShowCloudFileModal(true)
    setIsLoadingCloudFiles(true)
    
    try {
      const response = await request.get<CloudFileListResponse>('/mwd/all')
      
      if (response.data.code === 1) {
        setCloudFileList(response.data.data || [])
        if (!response.data.data || response.data.data.length === 0) {
          toaster.info('暂无云端文件')
        }
      } else {
        toaster.negative(response.data.msg || '获取云端文件列表失败')
        setCloudFileList([])
      }
    } catch (error) {
      console.error('获取云端文件列表错误:', error)
      toaster.negative('获取云端文件列表失败，请重试')
      setCloudFileList([])
    } finally {
      setIsLoadingCloudFiles(false)
    }
  }

  // 格式化时间显示
  const formatTime = (timeString: string) => {
    try {
      const date = new Date(timeString)
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      const hours = String(date.getHours()).padStart(2, '0')
      const minutes = String(date.getMinutes()).padStart(2, '0')
      const seconds = String(date.getSeconds()).padStart(2, '0')
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
    } catch (error) {
      return timeString
    }
  }

  // 处理导入云端文件
  const handleImportCloudFile = async (mwdid: number, time: string) => {
    setIsUploading(true)
    startCountdown()
    
    try {
      // 将 ISO 格式时间转换为接口要求的格式 (2024-12-09T10:30:00 -> 2024-12-09 10:30:00)
      const formattedTime = time.replace('T', ' ')
      
      // 调用 downloadByTime 接口获取文本内容（使用 text 类型，避免触发下载）
      // 增加超时时间到 120 秒，因为文件可能较大
      const downloadResponse = await request.post(
        '/mwd/downloadByTime',
        {
          mwdid: String(mwdid),
          time: formattedTime
        },
        {
          responseType: 'text', // 使用 text 获取文本内容，避免触发下载
          timeout: 120000 // 120 秒超时（文件可能较大，需要更长时间）
        }
      )
      
      // 获取文本内容
      const textContent = downloadResponse.data
      console.log('获取的文件内容长度:', textContent.length, '字符')
      
      // 从响应头获取文件名，如果没有则根据格式生成
      // 文件名格式：mwd_{mwdid}_{time}.txt，时间中的冒号替换为横线
      let filename = `mwd_${mwdid}_${time.replace(/:/g, '-')}.txt`
      const contentDisposition = downloadResponse.headers['content-disposition']
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1].replace(/['"]/g, '')
          // 处理 URL 编码的文件名
          try {
            filename = decodeURIComponent(filename)
          } catch (e) {
            // 如果解码失败，使用原始文件名
          }
        }
      }
      
      // 将文本转换为 Blob，再创建 File 对象
      const blob = new Blob([textContent], { type: 'text/plain;charset=UTF-8' })
      const file = new File([blob], filename, { type: 'text/plain;charset=UTF-8' })
      
      const fileSizeMB = file.size / 1024 / 1024
      console.log('文件大小:', fileSizeMB.toFixed(2), 'MB')
      
      // 检查文件大小，如果超过 25MB 给出警告
      if (fileSizeMB > 25) {
        toaster.warning(`文件较大（${fileSizeMB.toFixed(2)}MB），处理可能需要较长时间，请耐心等待...`)
      }
      
      // 使用 FormData 包装文件，调用 process_file 接口解析
      const formData = new FormData()
      formData.append('file', file) // 参数名与本地文件上传保持一致
      
      // 添加 projectId 参数
      const projectId = ProjectManager.getProjectId()
      if (projectId) {
        formData.append('projectId', projectId)
      }
      
      // 使用 fetch API 上传大文件（比 axios 对大文件处理更好）
      const processResponse = await fetch("http://212.64.29.33:8088/process_file", {
        method: 'POST',
        body: formData,
        // 不设置 Content-Type，让浏览器自动设置（包含 boundary）
        // fetch API 会自动处理 FormData 的 Content-Type
      })
      
      // 检查响应状态
      if (!processResponse.ok) {
        const errorText = await processResponse.text()
        throw new Error(`服务器错误 (${processResponse.status}): ${errorText}`)
      }
      
      // 解析 JSON 响应
      const responseData = await processResponse.json()
      
      // 处理接口返回的数据结构：{code: 0, data: "JSON字符串", msg: "success"}
      if (responseData.code !== 0) {
        throw new Error(responseData.msg || '文件处理失败')
      }
      
      // 解析 data 字段中的 JSON 字符串
      const processData = typeof responseData.data === 'string' 
        ? JSON.parse(responseData.data) 
        : responseData.data
      
      const ucsValue = processData.Explosive_coefficient
      const imgList = processData.XGround
      
      console.log('接收到的原始图片数据：', imgList)
      
      // 转换base64图片数据
      const processedImages = imgList ? imgList.map((base64String: string) => {
        return `data:image/jpg;base64,${base64String}`
      }) : []
      
      console.log('处理后的图片数据：', processedImages)
      
      // ✅ 使用新的 updateFromUpload 方法
      const { updateFromUpload } = useRockStrengthStore.getState();
      updateFromUpload({
        ucs: ucsValue,
        images: processedImages
      });
      
      // 同步到本地状态
      const formattedValue = `${ucsValue.toFixed(3)} MPa`;
      const rangeIndex = determineRange(ucsValue);
      setSelectedStrength(formattedValue);
      setSelectedRange(rangeIndex);
      
      // 同步到旧的状态管理（兼容性）
      setOldSelectedStrength(formattedValue);
      setOldSelectedRange(rangeIndex);
      
      // 同步图片到旧的 imageStore（兼容性）
      useImageStore.getState().setImageList(processedImages);
      
      toaster.positive('云端文件导入成功！');
      setCountdown(0);
      setShowCloudFileModal(false);
      
    } catch (error: any) {
      console.error('导入云端文件错误:', error)
      
      // 处理超时错误
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        if (error.config?.url?.includes('/mwd/downloadByTime')) {
          toaster.negative('下载文件超时，文件可能较大，请稍后重试')
        } else {
          toaster.negative('文件解析超时，请稍后重试')
        }
        setCountdown(0)
        setIsUploading(false)
        return
      }
      
      // 处理 downloadByTime 接口的错误响应（返回文本格式的错误信息）
      if (error.config?.url?.includes('/mwd/downloadByTime')) {
        if (error.response?.status === 404) {
          // 如果是文本响应，直接使用
          const errorText = typeof error.response?.data === 'string' 
            ? error.response.data 
            : '未找到随钻数据'
          toaster.negative(errorText)
        } else if (error.response?.status === 500) {
          // 如果是文本响应，直接使用
          const errorText = typeof error.response?.data === 'string' 
            ? error.response.data 
            : '系统错误'
          toaster.negative(`系统错误：${errorText}`)
        } else {
          toaster.negative('下载云端文件失败，请重试')
        }
      } else {
        // 处理 process_file 接口的错误响应
        console.error('process_file 错误详情:', error)
        
        // 如果是 fetch API 的错误
        if (error instanceof TypeError && error.message.includes('fetch')) {
          toaster.negative('网络请求失败，请检查网络连接')
        } else if (error.message?.includes('服务器错误')) {
          // fetch API 抛出的错误
          toaster.negative(error.message)
        } else if (error.response) {
          // axios 错误（如果还在使用）
          console.error('process_file 错误详情:', {
            status: error.response?.status,
            statusText: error.response?.statusText,
            data: error.response?.data,
            headers: error.response?.headers
          })
          
          // 如果是 HTML 错误页面（500 错误通常返回 HTML）
          if (typeof error.response?.data === 'string' && error.response.data.includes('<!doctype html>')) {
            toaster.negative('服务器处理文件时出错，文件可能过大或格式不正确。建议联系管理员检查服务器配置。')
          } else {
            // 尝试解析 JSON 错误信息
            const errorMsg = error.response?.data?.msg || error.response?.data?.message || error.message || '文件解析失败'
            toaster.negative(`文件解析失败：${errorMsg}`)
          }
        } else {
          // 其他错误
          const errorMsg = error.message || '文件解析失败，请重试'
          toaster.negative(errorMsg)
        }
      }
      
      setCountdown(0)
    } finally {
      setIsUploading(false)
    }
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
          }}>4</span>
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
            marginBottom: "0.75rem",
            backgroundColor: "#f8f9fa",
            borderRadius: "8px",
            overflow: "hidden"
          }}>
            {strengthRanges.map((range, index) => (
              <Block 
                key={index} 
                onClick={() => {
                  // ✅ 使用新的复合方法 selectFromRange
                  // 自动更新: ucs, selectedStrength, selectedRangeIndex, ucsOrigin
                  const { selectFromRange } = useRockStrengthStore.getState();
                  selectFromRange(index, range.midValue);
                  
                  // 同步到本地状态（用于UI显示）
                  const formattedValue = `${range.midValue} MPa`;
                  setSelectedRange(index);
                  setSelectedStrength(formattedValue);
                  
                  // 同步到旧的 store（兼容性）
                  setOldSelectedRange(index);
                  setOldSelectedStrength(formattedValue);
                }}
                $style={{
                  padding: "0.5rem 0.75rem",
                  borderBottom: index < strengthRanges.length - 1 ? "1px solid #e9ecef" : "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.5rem",
                  cursor: "pointer",
                  backgroundColor: selectedRange === index ? `${range.color}15` : "transparent",
                  transition: "all 0.3s ease",
                  position: "relative",
                  overflow: "hidden",
                  ':hover': {
                    backgroundColor: `${range.color}10`,
                    transform: "translateX(4px)"
                  }
                }}>
                {/* 动态边框动画效果 - 只在选中时显示 */}
                {selectedRange === index && (
                  <>
                    <span style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: "2px",
                      backgroundImage: `linear-gradient(to right, transparent, ${range.color})`,
                      animation: "move1 2s linear infinite"
                    }}></span>
                    <span style={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      width: "2px",
                      height: "100%",
                      transform: "translateY(-100%)",
                      backgroundImage: `linear-gradient(to bottom, transparent, ${range.color})`,
                      animation: "move2 2s linear infinite",
                      animationDelay: "1s"
                    }}></span>
                    <span style={{
                      position: "absolute",
                      left: 0,
                      bottom: 0,
                      width: "100%",
                      height: "2px",
                      backgroundImage: `linear-gradient(to left, transparent, ${range.color})`,
                      animation: "move3 2s linear infinite"
                    }}></span>
                    <span style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "2px",
                      height: "100%",
                      transform: "translateY(100%)",
                      backgroundImage: `linear-gradient(to top, transparent, ${range.color})`,
                      animation: "move4 2s linear infinite",
                      animationDelay: "1s"
                    }}></span>
                  </>
                )}
                <Block $style={{ flex: 1, minWidth: 0 }}>
                  <Block $style={{
                    fontSize: "12px",
                    color: "#1a1a1a",
                    marginBottom: "0.15rem",
                    transition: "color 0.3s ease",
                    fontWeight: selectedRange === index ? "500" : "normal"
                  }}>{range.description}</Block>
                  <Block $style={{
                    fontSize: "11px",
                    color: "#666",
                    transition: "color 0.3s ease",
                    lineHeight: "1.2"
                  }}>{range.examples}</Block>
                </Block>
                {/* 强度范围 */}
                <Block $style={{
                  padding: "4px 4px",
                  borderRadius: "4px",
                  backgroundColor: range.color,
                  color: "white",
                  fontSize: "12px",
                  fontWeight: 500,
                  minWidth: "80px",
                  height: "28px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  transform: selectedRange === index ? "scale(1.05)" : "scale(1)",
                  transition: "all 0.3s ease",
                  boxShadow: selectedRange === index ? "0 2px 8px " + range.color + "80" : "none"
                }}>
                  {range.range}
                </Block>
              </Block>
            ))}
          </Block>

          {/* 文件上传部分 */}
          <Block $style={{ marginBottom: "0.75rem", marginTop: "0.75rem" }}>
            <Block $style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              marginBottom: "0.4rem"
            }}>
              <span style={{
                width: "5px",
                height: "14px",
                backgroundColor: "rgb(41, 49, 55)",
                borderRadius: "2px",
                display: "inline-block"
              }}></span>
              <span style={{
                fontSize: "16px",
                fontWeight: 500,
                color: "#1a1a1a"
              }}>上传上一循环随钻参数</span>
            </Block>
            <Block onClick={triggerFileInput} $style={{
              padding: "0.6rem",
              border: "2px dashed #ddd",
              borderRadius: "8px",
              cursor: "pointer",
              backgroundColor: "#f8f9fa",
              textAlign: "center",
              transition: "all 0.2s ease",
              userSelect: "none",
              ':hover': {
                borderColor: "#2196f3",
                backgroundColor: "#f1f8fe"
              },
              ':active': {
                borderColor: "#1976d2",
                backgroundColor: "#e3f2fd",
                transform: "scale(0.98)",
                boxShadow: "inset 0 2px 4px rgba(0,0,0,0.1)"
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
                fontSize: "12px"
              }}>
                {isUploading ? (
                  <>上传中...{countdown > 0 && `(${countdown}s)`}</>
                ) : (
                  <>点击此处上传文件</>
                )}
              </Block>
            </Block>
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
                fontWeight: 500,
                color: "#1a1a1a"
              }}>您判定的岩石单轴抗压强度：</span>
            </Block>
            <Block $style={{ 
              position: "relative", 
              width: "100%",
              display: "flex",
              alignItems: "center"
            }}>
              <Input
                value={inputValue}
                onChange={(e) => handleStrengthChange(e.target.value)}
                placeholder="请输入强度值"
                overrides={{
                  Root: {
                    style: {
                      width: "100%",
                      borderRadius: "999px",
                      backgroundColor: "#E9E9EC",
                      border: "none",
                      boxShadow: "none",
                      margin: "0"
                    }
                  },
                  Input: {
                    style: {
                      border: "none",
                      width: "100%",
                      height: "44px",
                      fontSize: "12px",
                      backgroundColor: "#E9E9EC",
                      borderRadius: "999px",
                      paddingRight: "50px",
                      color: "#000000",
                      textAlign: "center",
                      "::placeholder": {
                        color: "#666666"
                      }
                    }
                  },
                  InputContainer: {
                    style: {
                      width: "100%",
                      backgroundColor: "#E9E9EC",
                      borderRadius: "999px",
                      border: "none"
                    }
                  }
                }}
              />
              <span style={{ 
                fontSize: "12px", 
                color: "#999", 
                position: "absolute", 
                right: "15px",
                pointerEvents: "none"
              }}>MPa</span>
            </Block>  
          </Block>
        </div>
      </Scrollable>

      {/* 上传文件选择弹窗 */}
      <Modal
        onClose={() => setShowUploadModal(false)}
        isOpen={showUploadModal}
        animate
        autoFocus
        size={SIZE.default}
        role={ROLE.dialog}
        overrides={{
          Dialog: {
            style: {
              width: '400px',
              borderRadius: '8px'
            }
          }
        }}
      >
        <Block padding="2rem">
          <Block marginBottom="2rem">
            <h2 style={{ textAlign: 'center', margin: 0, fontSize: '18px', fontWeight: 'bold' }}>选择文件来源</h2>
          </Block>
          
          <Block display="flex" justifyContent="center" $style={{ gap: '1rem', flexDirection: 'column' }}>
            <Button
              onClick={handleLocalFile}
              overrides={{
                Root: {
                  style: {
                    width: '100%',
                    height: '48px',
                    fontSize: '16px',
                    backgroundColor: '#2196f3',
                    color: '#fff',
                    transition: 'all 0.2s ease',
                    ':hover': {
                      backgroundColor: '#1976d2'
                    },
                    ':active': {
                      backgroundColor: '#1565c0',
                      transform: 'scale(0.98)',
                      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
                    }
                  }
                }
              }}
            >
              本地文件
            </Button>
            <Button
              onClick={handleCloudFile}
              kind="secondary"
              overrides={{
                Root: {
                  style: {
                    width: '100%',
                    height: '48px',
                    fontSize: '16px',
                    backgroundColor: '#f5f5f5',
                    color: '#666',
                    transition: 'all 0.2s ease',
                    ':hover': {
                      backgroundColor: '#e0e0e0'
                    },
                    ':active': {
                      backgroundColor: '#d0d0d0',
                      transform: 'scale(0.98)',
                      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.1)'
                    }
                  }
                }
              }}
            >
              云端文件
            </Button>
          </Block>
        </Block>
      </Modal>

      {/* 云端文件列表弹窗 */}
      <Modal
        onClose={() => setShowCloudFileModal(false)}
        isOpen={showCloudFileModal}
        animate
        autoFocus
        size={SIZE.default}
        role={ROLE.dialog}
        overrides={{
          Dialog: {
            style: {
              width: '600px',
              borderRadius: '8px',
              maxHeight: '80vh'
            }
          }
        }}
      >
        <Block padding="2rem">
          <Block marginBottom="2rem">
            <h2 style={{ textAlign: 'center', margin: 0, fontSize: '18px', fontWeight: 'bold' }}>选择云端文件</h2>
          </Block>
          
          {isLoadingCloudFiles ? (
            <Block $style={{ textAlign: 'center', padding: '2rem' }}>
              <span style={{ color: '#666' }}>加载中...</span>
            </Block>
          ) : cloudFileList.length === 0 ? (
            <Block $style={{ textAlign: 'center', padding: '2rem' }}>
              <span style={{ color: '#666' }}>暂无云端文件</span>
            </Block>
          ) : (
            <Block $style={{ maxHeight: '400px', overflowY: 'auto' }}>
              <Block $style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 120px',
                gap: '1rem',
                padding: '0.75rem',
                borderBottom: '1px solid #e9ecef',
                fontWeight: 'bold',
                fontSize: '14px',
                color: '#666',
                position: 'sticky',
                top: 0,
                backgroundColor: '#fff',
                zIndex: 1
              }}>
                <span>随钻数据ID</span>
                <span>时间</span>
                <span style={{ textAlign: 'center' }}>操作</span>
              </Block>
              {cloudFileList.map((item) => (
                <Block
                  key={item.id}
                  $style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 120px',
                    gap: '1rem',
                    padding: '1rem 0.75rem',
                    borderBottom: '1px solid #f0f0f0',
                    alignItems: 'center',
                    transition: 'background-color 0.2s ease',
                    ':hover': {
                      backgroundColor: '#f8f9fa'
                    }
                  }}
                >
                  <span style={{ fontSize: '14px', color: '#1a1a1a' }}>{item.mwdid}</span>
                  <span style={{ fontSize: '14px', color: '#666' }}>{formatTime(item.time)}</span>
                  <Block $style={{ display: 'flex', justifyContent: 'center' }}>
                    <Button
                      onClick={() => handleImportCloudFile(item.mwdid, item.time)}
                      disabled={isUploading}
                      overrides={{
                        Root: {
                          style: {
                            height: '32px',
                            fontSize: '13px',
                            paddingLeft: '16px',
                            paddingRight: '16px',
                            backgroundColor: '#2196f3',
                            color: '#fff',
                            transition: 'all 0.2s ease',
                            ':hover': {
                              backgroundColor: '#1976d2'
                            },
                            ':disabled': {
                              backgroundColor: '#ccc',
                              cursor: 'not-allowed'
                            }
                          }
                        }
                      }}
                    >
                      {isUploading ? '导入中...' : '导入'}
                    </Button>
                  </Block>
                </Block>
              ))}
            </Block>
          )}
        </Block>
      </Modal>
    </Block>
  )
}
