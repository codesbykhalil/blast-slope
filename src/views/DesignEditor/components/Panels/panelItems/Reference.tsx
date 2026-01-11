import React, { useState, useRef, useEffect } from "react"
import { Block } from "baseui/block"
import { styled } from "baseui"
import { Modal, SIZE, ROLE } from "baseui/modal"
import { Button } from "baseui/button"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { toaster } from 'baseui/toast'
import useBlastHoleStore from "~/store/blastHoleStore"
import { useRockStrengthStore } from "~/store/rockStrengthStore"
import axios from 'axios'
import request from "~/utils/request"

// 表格数据类型
interface DosageEstimationData {
  serialNumber: number // 序号
  x1: number // 孔口X坐标
  y1: number // 孔口Y坐标
  z1: number // 孔口Z坐标
  ucs: number // 单轴抗压强度(MPa)
  originalDosage: number | null // 原始装药量(kg)
  originalCartridgeCount: number | null // 原始药卷个数
  adjustedDosage: number | null // 调整后装药量(kg)
  adjustedCartridgeCount: number | null // 调整后药卷个数
  holeType: string // 炮孔类型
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

const UploadButton = styled('div', {
  padding: '1rem',
  border: '2px dashed #ddd',
  borderRadius: '8px',
  cursor: 'pointer',
  backgroundColor: '#f8f9fa',
  textAlign: 'center',
  transition: 'all 0.3s ease',
  margin: '0 6px',
  position: 'relative',
  ':hover': {
    borderColor: '#2196f3',
    backgroundColor: '#f1f8fe'
  }
})

export default function Reference() {
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [fileName, setFileName] = useState("")
  const [showUploadSuccess, setShowUploadSuccess] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showCloudFileModal, setShowCloudFileModal] = useState(false)
  const [cloudFileList, setCloudFileList] = useState<MwdSimpleVO[]>([])
  const [isLoadingCloudFiles, setIsLoadingCloudFiles] = useState(false)
  const [tableData, setTableData] = useState<DosageEstimationData[]>(() => {
    // 从 sessionStorage 恢复数据
    try {
      const savedData = sessionStorage.getItem('dosage-estimation-table-data')
      if (savedData) {
        return JSON.parse(savedData)
      }
    } catch (error) {
      console.error('从 sessionStorage 恢复数据失败:', error)
    }
    return []
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [showTable, setShowTable] = useState(() => {
    // 从 sessionStorage 恢复表格显示状态
    try {
      const savedData = sessionStorage.getItem('dosage-estimation-table-data')
      if (savedData) {
        return true // 如果有保存的数据，显示表格
      }
    } catch (error) {
      console.error('从 sessionStorage 恢复表格显示状态失败:', error)
    }
    return false
  })
  const pageSize = 10
  
  // 获取炮孔数据
  const blastHoles = useBlastHoleStore(state => state.blastHoles)
  
  // 获取单轴抗压强度
  const ucs = useRockStrengthStore(state => state.ucs)

  // 获取炸药类型（chargeType）
  const getChargeType = (): number => {
    try {
      const savedData = sessionStorage.getItem('SavedProjectMessage')
      if (savedData) {
        const parsed = JSON.parse(savedData)
        // chargeType: 1是40mm，2是32mm
        const chargeType = parsed?.project?.chargeType || parsed?.DrillingData?.chargeType || parsed?.chargeType
        return chargeType ? Number(chargeType) : 1 // 默认为1（40mm）
      }
    } catch (error) {
      console.error('获取炸药类型失败:', error)
    }
    return 1 // 默认返回1（40mm）
  }

  // 使用 state 来跟踪当前的 chargeType，以便在 useEffect 中检测变化
  const [currentChargeType, setCurrentChargeType] = useState<number>(() => getChargeType())

  // 计算分页数据
  const totalPages = Math.ceil(tableData.length / pageSize)
  const currentData = tableData.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  // 保存 tableData 到 sessionStorage，并保存上传标记
  const saveTableDataToStorage = (data: DosageEstimationData[], hasUploadedData: boolean = false) => {
    try {
      sessionStorage.setItem('dosage-estimation-table-data', JSON.stringify(data))
      sessionStorage.setItem('dosage-estimation-has-uploaded', String(hasUploadedData))
    } catch (error) {
      console.error('保存数据到 sessionStorage 失败:', error)
    }
  }

  // 检查是否有上传数据
  const hasUploadedData = (): boolean => {
    try {
      return sessionStorage.getItem('dosage-estimation-has-uploaded') === 'true'
    } catch (error) {
      return false
    }
  }

  // 当 tableData 变化时，自动保存到 sessionStorage（保持原有的上传标记）
  useEffect(() => {
    if (tableData.length > 0) {
      const hasUploaded = hasUploadedData()
      saveTableDataToStorage(tableData, hasUploaded)
    }
  }, [tableData])

  // 监听 chargeType 变化（通过定时检查 sessionStorage）
  useEffect(() => {
    const checkChargeType = () => {
      const newChargeType = getChargeType()
      if (newChargeType !== currentChargeType) {
        setCurrentChargeType(newChargeType)
      }
    }

    // 初始检查
    checkChargeType()

    // 定期检查（每500ms检查一次）
    const interval = setInterval(checkChargeType, 500)

    return () => clearInterval(interval)
  }, [currentChargeType])

  // 计算数据指纹，用于检测参数变化
  const calculateDataFingerprint = (holes: typeof blastHoles, chargeType: number): string => {
    return JSON.stringify({
      count: holes.length,
      holes: holes.map(h => ({
        id: h.id,
        x1: h.x1,
        y1: h.y1,
        z1: h.z1,
        type: h.holeType,
        dosage: h.explosiveAmount,
        count: h.rollingCount
      })),
      chargeType
    })
  }

  // 使用 ref 保存上一次的数据指纹
  const lastFingerprintRef = useRef<string>('')
  const isInitializingRef = useRef<boolean>(true)

  // 监听参数变化，自动更新基础数据
  useEffect(() => {
    // 跳过初始化阶段（由初始化 useEffect 处理）
    if (isInitializingRef.current) {
      return
    }

    // 如果没有炮孔数据，清空表格数据
    if (!blastHoles || blastHoles.length === 0) {
      if (tableData.length > 0) {
        setTableData([])
        setShowTable(false)
        lastFingerprintRef.current = ''
      }
      return
    }

    // 计算当前数据指纹
    const currentFingerprint = calculateDataFingerprint(blastHoles, currentChargeType)

    // 如果指纹没有变化，不处理
    if (lastFingerprintRef.current === currentFingerprint) {
      return
    }

    // 如果指纹变化了，说明参数发生了变化
    console.log('[药量预估] 检测到参数变化，更新基础数据', {
      oldFingerprint: lastFingerprintRef.current,
      newFingerprint: currentFingerprint,
      holesCount: blastHoles.length
    })

    // 检查是否有上传数据
    const hasUploaded = hasUploadedData()

    // 更新基础数据（完全基于当前炮孔数据，不保留旧数据）
    const updatedTableData: DosageEstimationData[] = blastHoles.map((hole, index) => {
      // 获取炮孔类型
      const holeType = hole.holeType || '未知'
      
      // 从炮孔信息中直接获取装药量和药卷个数
      const { dosage, cartridgeCount } = getOriginalDosageData(hole)

      // 无论之前是否有上传数据，参数变化后都清空上传相关数据
      return {
        serialNumber: index + 1,
        x1: hole.x1,
        y1: hole.y1,
        z1: hole.z1,
        holeType: holeType,
        originalDosage: dosage,
        originalCartridgeCount: cartridgeCount,
        // 清空上传相关数据
        ucs: 0,
        adjustedDosage: null,
        adjustedCartridgeCount: null
      }
    })

    // 更新表格数据
    setTableData(updatedTableData)
    
    // 如果之前有上传数据，清除上传标记
    if (hasUploaded) {
      sessionStorage.setItem('dosage-estimation-has-uploaded', 'false')
      console.log('[药量预估] 参数已变化，已清空上传相关数据，请重新上传文件')
    }

    // 更新指纹
    lastFingerprintRef.current = currentFingerprint
    
    // 确保表格显示
    if (updatedTableData.length > 0) {
      setShowTable(true)
    }
  }, [blastHoles, currentChargeType]) // 监听炮孔数据和炸药类型变化

  // 初始化表格数据：如果没有上传文件，显示原始炮孔数据（不包含单轴抗压强度和调整后的数据）
  useEffect(() => {
    // 如果已经有数据（可能是从sessionStorage恢复的），检查是否需要更新
    if (tableData.length > 0) {
      // 计算当前炮孔数据的指纹
      const currentFingerprint = calculateDataFingerprint(blastHoles, currentChargeType)
      
      // 如果当前没有炮孔数据，清空表格
      if (!blastHoles || blastHoles.length === 0) {
        setTableData([])
        setShowTable(false)
        lastFingerprintRef.current = ''
        isInitializingRef.current = false
        return
      }
      
      // 检查表格数据是否与当前炮孔数据匹配（通过比较数量）
      const tableHolesCount = tableData.length
      const currentHolesCount = blastHoles.length
      
      // 如果数量不匹配，或者指纹不匹配，说明炮孔数据已经变化，需要更新
      if (tableHolesCount !== currentHolesCount || 
          (lastFingerprintRef.current && lastFingerprintRef.current !== currentFingerprint)) {
        console.log('[药量预估] 初始化时检测到炮孔数据已变化，更新数据', {
          tableCount: tableHolesCount,
          currentCount: currentHolesCount,
          fingerprintMatch: lastFingerprintRef.current === currentFingerprint
        })
        
        // 更新数据（完全基于当前炮孔数据）
        const hasUploaded = hasUploadedData()
        const updatedTableData: DosageEstimationData[] = blastHoles.map((hole, index) => {
          const holeType = hole.holeType || '未知'
          const { dosage, cartridgeCount } = getOriginalDosageData(hole)
          
          return {
            serialNumber: index + 1,
            x1: hole.x1,
            y1: hole.y1,
            z1: hole.z1,
            holeType: holeType,
            originalDosage: dosage,
            originalCartridgeCount: cartridgeCount,
            ucs: 0,
            adjustedDosage: null,
            adjustedCartridgeCount: null
          }
        })
        
        setTableData(updatedTableData)
        if (hasUploaded) {
          sessionStorage.setItem('dosage-estimation-has-uploaded', 'false')
        }
        lastFingerprintRef.current = currentFingerprint
      } else {
        // 如果数据匹配，设置指纹（首次加载时）
        if (!lastFingerprintRef.current) {
          lastFingerprintRef.current = currentFingerprint
        }
      }
      
      // 标记初始化完成
      isInitializingRef.current = false
      return
    }

    // 如果没有数据，但有炮孔数据，生成基础表格数据
    if (blastHoles && blastHoles.length > 0) {
      const initialTableData: DosageEstimationData[] = blastHoles.map((hole, index) => {
        // 获取炮孔类型
        const holeType = hole.holeType || '未知'
        
        // 从炮孔信息中直接获取装药量和药卷个数
        const { dosage, cartridgeCount } = getOriginalDosageData(hole)

        return {
          serialNumber: index + 1,
          x1: hole.x1,
          y1: hole.y1,
          z1: hole.z1,
          ucs: 0, // 单轴抗压强度暂时为空（显示为0，但表格中会显示为空）
          originalDosage: dosage,
          originalCartridgeCount: cartridgeCount,
          adjustedDosage: null, // 调整后装药量暂时为空
          adjustedCartridgeCount: null, // 调整后药卷个数暂时为空
          holeType: holeType
        }
      })

      setTableData(initialTableData)
      // 如果有数据，显示表格
      if (initialTableData.length > 0) {
        setShowTable(true)
      }
      // 标记初始化完成并设置指纹
      isInitializingRef.current = false
      lastFingerprintRef.current = calculateDataFingerprint(blastHoles, currentChargeType)
    } else {
      // 如果没有炮孔数据，也标记初始化完成
      isInitializingRef.current = false
    }
  }, []) // 只在组件挂载时执行一次

  // 从炮孔信息中获取装药量和药卷个数
  const getOriginalDosageData = (hole: any): { dosage: number | null; cartridgeCount: number | null } => {
    try {
      // 直接从炮孔信息中获取explosiveAmount和rollingCount
      return {
        dosage: hole.explosiveAmount ?? hole.Explosive_amount ?? null,
        cartridgeCount: hole.rollingCount ?? null
      }
    } catch (error) {
      console.error('获取原始装药量数据失败:', error)
      return { dosage: null, cartridgeCount: null }
    }
  }

  // 生成随机单轴抗压强度（在原始值上下浮动0%-100%）
  const generateRandomUCS = (baseUCS: number): number => {
    // 浮动范围：0%-100%，即原始值的0%到200%
    const minUCS = baseUCS * 0 // 0%
    const maxUCS = baseUCS * 2 // 200%
    return minUCS + Math.random() * (maxUCS - minUCS)
  }

  const startCountdown = () => {
    setCountdown(21)
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer)
          // 倒计时结束时显示表格
          setShowTable(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  // 处理本地文件上传
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    // 确保弹窗已关闭
    setShowUploadModal(false)
    
    const file = event.target.files?.[0]
    if (!file) {
      toaster.negative('请选择一个文件')
      return
    }

    setFileName(file.name)

    if (event.target) {
      event.target.value = ''
    }

    setIsUploading(true)
    startCountdown()

    // 调用处理文件的通用函数
    await processFile(file)
  }

  // 处理文件的通用函数（本地和云端都使用）
  const processFile = async (file: File) => {

    try {
      // 检查是否有炮孔数据
      if (!blastHoles || blastHoles.length === 0) {
        toaster.warning('请先在一键布孔设置页面布置炮孔')
        setIsUploading(false)
        setCountdown(0)
        return
      }

      // 实际上传文件到服务器
      const formData = new FormData()
      formData.append('file', file)

      // 调用真实接口获取单轴抗压强度数据
      const response = await axios.post("http://119.45.235.102:8094/process_file_yaoliang", formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      // 解析接口返回的数据
      if (!response.data || !response.data.groups || !Array.isArray(response.data.groups)) {
        throw new Error('接口返回数据格式错误')
      }

      // 创建 number_id 到 avg_last 的映射表
      const ucsMap = new Map<number, number>()
      response.data.groups.forEach((item: { number_id: string; avg_last: number }) => {
        const numberId = parseInt(item.number_id, 10)
        if (!isNaN(numberId) && item.avg_last !== undefined && item.avg_last !== null) {
          ucsMap.set(numberId, item.avg_last)
        }
      })

      // 获取原始单轴抗压强度值（用于比较）
      const baseUCS = ucs || 120
      const baseUCSHalf = baseUCS * 0.5 // 0.5倍
      const baseUCSOneAndHalf = baseUCS * 1.5 // 1.5倍

      // 获取药卷类型（从sessionStorage获取）
      const getCartridgeType = (): '32mm' | '40mm' => {
        try {
          const savedData = sessionStorage.getItem('SavedProjectMessage')
          if (savedData) {
            const parsed = JSON.parse(savedData)
            // chargeType: 1是40mm，2是32mm
            const chargeType = parsed?.project?.chargeType || parsed?.chargeType
            if (chargeType === 2) {
              return '32mm'
            } else if (chargeType === 1) {
              return '40mm'
            }
          }
        } catch (error) {
          console.error('获取药卷类型失败:', error)
        }
        // 默认返回40mm
        return '40mm'
      }

      const cartridgeType = getCartridgeType()
      // 单个药卷重量（kg）
      const cartridgeWeight = cartridgeType === '32mm' ? 0.3 : 0.5 // 32mm: 300g=0.3kg, 40mm: 500g=0.5kg

      // 计算调整后的药卷个数
      const calculateAdjustedCartridgeCount = (
        currentUCS: number,
        originalCartridgeCount: number | null,
        holeType: string
      ): number | null => {
        if (originalCartridgeCount === null || originalCartridgeCount === undefined) {
          return null
        }

        // 判断是否为周边孔
        const isSurrounding = holeType.includes('周边')

        // 如果当前单轴抗压强度 <= 原始值的0.5倍
        if (currentUCS <= baseUCSHalf) {
          if (isSurrounding) {
            return Math.max(0, originalCartridgeCount - 0.5) // 周边孔减0.5，最小为0
          } else {
            return Math.max(0, originalCartridgeCount - 1) // 其他类型减1，最小为0
          }
        }
        
        // 如果当前单轴抗压强度 >= 原始值的1.5倍
        if (currentUCS >= baseUCSOneAndHalf) {
          if (isSurrounding) {
            return originalCartridgeCount + 0.5 // 周边孔加0.5
          } else {
            return originalCartridgeCount + 1 // 其他类型加1
          }
        }

        // 如果在0.5倍到1.5倍之间，保持原始值
        return originalCartridgeCount
      }

      // 计算调整后的装药量
      const calculateAdjustedDosage = (
        originalDosage: number | null,
        originalCartridgeCount: number | null,
        adjustedCartridgeCount: number | null
      ): number | null => {
        if (originalDosage === null || originalDosage === undefined) {
          return null
        }
        if (originalCartridgeCount === null || originalCartridgeCount === undefined) {
          return null
        }
        if (adjustedCartridgeCount === null || adjustedCartridgeCount === undefined) {
          return null
        }

        // 计算药卷个数的变化量
        const cartridgeCountDiff = adjustedCartridgeCount - originalCartridgeCount
        
        // 计算装药量的变化（药卷个数变化量 × 单个药卷重量）
        const dosageChange = cartridgeCountDiff * cartridgeWeight
        
        // 调整后的装药量 = 原始装药量 + 装药量变化
        const adjustedDosage = originalDosage + dosageChange
        
        // 确保装药量不为负数
        return Math.max(0, adjustedDosage)
      }

      // 生成表格数据
      const newTableData: DosageEstimationData[] = blastHoles.map((hole, index) => {
        // 获取炮孔类型
        const holeType = hole.holeType || '未知'
        
        // 从炮孔信息中直接获取装药量和药卷个数
        const { dosage, cartridgeCount } = getOriginalDosageData(hole)
        
        // 从接口返回的数据中获取真实的单轴抗压强度（序号从1开始）
        const serialNumber = index + 1
        const realUCS = ucsMap.get(serialNumber) || 0 // 如果接口没有返回该序号的数据，默认为0

        // 根据单轴抗压强度计算调整后的药卷个数
        const adjustedCartridgeCount = calculateAdjustedCartridgeCount(
          realUCS,
          cartridgeCount,
          holeType
        )

        // 根据调整后的药卷个数计算调整后的装药量
        const adjustedDosage = calculateAdjustedDosage(
          dosage,
          cartridgeCount,
          adjustedCartridgeCount
        )

        return {
          serialNumber: serialNumber,
          x1: hole.x1,
          y1: hole.y1,
          z1: hole.z1,
          ucs: realUCS, // 使用接口返回的真实单轴抗压强度
          originalDosage: dosage,
          originalCartridgeCount: cartridgeCount,
          adjustedDosage: adjustedDosage, // 根据药卷个数变化计算调整后的装药量
          adjustedCartridgeCount: adjustedCartridgeCount, // 根据单轴抗压强度计算调整后的药卷个数
          holeType: holeType
        }
      })

      setTableData(newTableData)
      
      // 保存到 sessionStorage，并标记为已上传
      saveTableDataToStorage(newTableData, true)
      
      // 更新数据指纹（防止参数变化时清空数据）
      lastFingerprintRef.current = calculateDataFingerprint(blastHoles, getChargeType())
      
      // 重置到第一页
      setCurrentPage(1)
      
      // 立即显示表格（因为数据已经准备好了）
      setShowTable(true)

      // 显示上传成功提示，2秒后自动消失
      setShowUploadSuccess(true)
      setTimeout(() => {
        setShowUploadSuccess(false)
      }, 2000)

      toaster.positive('上传成功，装药量计算完成')

    } catch (error: any) {
      console.error('文件处理错误:', error)
      const errorMessage = error?.response?.data?.msg || error?.message || '文件处理失败，请重试'
      toaster.negative(errorMessage)
      setFileName("")
    } finally {
      setIsUploading(false)
      setCountdown(0)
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
      
      // 设置文件名用于显示
      setFileName(filename)
      
      // 调用处理文件的通用函数
      await processFile(file)
      
      setShowCloudFileModal(false)
      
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
        // 处理 process_file_yaoliang 接口的错误响应
        const errorMsg = error?.response?.data?.msg || error?.message || '文件处理失败，请重试'
        toaster.negative(errorMsg)
      }
      
      setCountdown(0)
      setFileName("")
    } finally {
      setIsUploading(false)
    }
  }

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
          }}>12</span>
          <span style={{
            fontSize: "20px",
            fontWeight: "bold",
          }}>药量预估</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>

      <Scrollable>
        <div style={{ padding: "0 1.5rem" }}>
          <Block $style={{ marginBottom: "20px" }}>
            <UploadButton onClick={triggerFileInput}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.txt"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              <Block $style={{
                color: "#666",
                fontSize: "14px"
              }}>
                {isUploading ? (
                  <>上传中...{countdown > 0 && `(${countdown}s)`}</>
                ) : fileName ? (
                  fileName
                ) : (
                  "上传本循环随钻参数并计算装药量"
                )}
              </Block>
              {showUploadSuccess && (
                <Block $style={{
                  position: "absolute",
                  top: "-30px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  background: "#52c41a",
                  color: "#fff",
                  padding: "4px 12px",
                  borderRadius: "4px",
                  fontSize: "14px",
                  whiteSpace: "nowrap",
                  zIndex: 1
                }}>
                  上传完成
                </Block>
              )}
            </UploadButton>
          </Block>

          {/* 炮孔药量调整表 */}
          {showTable && (
            <Block $style={{ marginTop: "20px" }}>
              <Block $style={{
                fontSize: '16px',
                fontWeight: 'bold',
                marginBottom: '8px',
                color: '#000000',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <span style={{
                  width: '6px',
                  height: '16px',
                  backgroundColor: 'rgb(41, 49, 55)',
                  borderRadius: '3px',
                  display: 'inline-block'
                }}></span>
                炮孔药量调整表
              </Block>
            <div style={{
              width: "100%",
              backgroundColor: "white",
              fontSize: "12px",
              marginBottom: "20px",
              overflowX: "auto",
              boxSizing: "border-box"
            }}>
              <table style={{
                width: "100%",
                borderCollapse: "collapse",
                tableLayout: "fixed"
              }}>
                <thead>
                  <tr>
                    <th
                      style={{
                        padding: "8px",
                        border: "1px solid #ddd",
                        backgroundColor: "#f8f8fb",
                        width: "35px",
                        textAlign: "center",
                        whiteSpace: "nowrap",
                        wordBreak: "keep-all"
                      }}
                      rowSpan={2}
                    >
                      <span style={{ display: "inline-block", writingMode: "horizontal-tb" }}>序号</span>
                    </th>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "104px" }} colSpan={3}>孔口坐标(m)</th>
                    <th style={{ 
                      padding: "8px", 
                      border: "1px solid #ddd", 
                      backgroundColor: "#f8f8fb",
                      width: "50px",
                      textAlign: "center",
                      lineHeight: "1.2"
                    }} rowSpan={2}>炮孔<br/>类型</th>
                    <th
                      style={{
                        padding: "8px",
                        border: "1px solid #ddd",
                        backgroundColor: "#f8f8fb",
                        width: "50px",
                        textAlign: "center",
                        lineHeight: "1.1"
                      }}
                      rowSpan={2}
                    >
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>单轴</span>
                      <br />
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>抗压</span>
                      <br />
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>强度</span>
                      <br />
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>(MPa)</span>
                    </th>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "75px" }} colSpan={2}>原始</th>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "75px" }} colSpan={2}>调整后</th>
                  </tr>
                  <tr>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "45px" }}>X1</th>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "45px" }}>Y1</th>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "45px" }}>Z1</th>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "40px" }}>药量<br/>(kg)</th>
                    <th
                      style={{
                        padding: "8px",
                        border: "1px solid #ddd",
                        backgroundColor: "#f8f8fb",
                        width: "45px",
                        textAlign: "center",
                        wordBreak: "keep-all"
                      }}
                    >
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>药卷</span>
                      <br />
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>个数</span>
                    </th>
                    <th style={{ padding: "8px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "45px" }}>药量<br/>(kg)</th>
                    <th
                      style={{
                        padding: "8px",
                        border: "1px solid #ddd",
                        backgroundColor: "#f8f8fb",
                        width: "55px",
                        textAlign: "center",
                        wordBreak: "keep-all"
                      }}
                    >
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>药卷</span>
                      <br />
                      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>个数</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {currentData.length > 0 ? (
                    currentData.map((row, idx) => {
                      // 计算全局序号（考虑分页）
                      const globalIndex = (currentPage - 1) * pageSize + idx + 1;
                      return (
                        <tr key={row.serialNumber}>
                          <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center", width: "40px" }}>{globalIndex}</td>
                          <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>{row.x1.toFixed(2)}</td>
                          <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>{row.y1.toFixed(2)}</td>
                          <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>{row.z1.toFixed(2)}</td>
                          <td style={{ 
                            padding: "4px 8px", 
                            border: "1px solid #ddd", 
                            textAlign: "center", 
                            width: "60px",
                            whiteSpace: "nowrap"
                          }}>
                            {row.holeType || "普通炮孔"}
                          </td>
                           <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>
                             {row.ucs > 0 ? row.ucs.toFixed(2) : '-'}
                           </td>
                          <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>
                            {row.originalDosage !== null ? row.originalDosage.toFixed(2) : '-'}
                          </td>
                          <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>
                            {row.originalCartridgeCount !== null ? row.originalCartridgeCount : '-'}
                          </td>
                          <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>
                            {row.adjustedDosage !== null ? row.adjustedDosage.toFixed(2) : '-'}
                          </td>
                           <td style={{ padding: "8px", border: "1px solid #ddd", textAlign: "center" }}>
                             {row.adjustedCartridgeCount !== null ? 
                               (row.adjustedCartridgeCount % 1 === 0 
                                 ? row.adjustedCartridgeCount.toString() 
                                 : row.adjustedCartridgeCount.toFixed(1)) 
                               : '-'}
                           </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr>
                      <td 
                        colSpan={10} 
                        style={{ 
                          padding: '20px', 
                          fontSize: '13px', 
                          color: '#999',
                          textAlign: 'center',
                          border: "1px solid #ddd"
                        }}
                      >
                        暂无数据，请点击"上传本循环随钻参数并计算装药量"按钮获取数据
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              
              {/* 分页控件 */}
              {totalPages > 1 && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: "1rem", gap: "0.5rem", alignItems: "center" }}>
                  <button
                    onClick={() => handlePageChange(1)}
                    disabled={currentPage === 1}
                    style={{
                      padding: "4px 8px",
                      backgroundColor: currentPage === 1 ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === 1 ? "not-allowed" : "pointer",
                      fontSize: "14px"
                    }}
                  >
                    首页
                  </button>
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    style={{
                      padding: "4px 8px",
                      backgroundColor: currentPage === 1 ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === 1 ? "not-allowed" : "pointer",
                      fontSize: "14px"
                    }}
                  >
                    上一页
                  </button>
                  <span style={{ padding: "4px 8px", color: "#666" }}>
                    <input
                      type="number"
                      min="1"
                      max={totalPages}
                      value={currentPage}
                      onChange={(e) => {
                        const page = parseInt(e.target.value);
                        if (page >= 1 && page <= totalPages) {
                          handlePageChange(page);
                        }
                      }}
                      style={{
                        width: "50px",
                        textAlign: "center",
                        marginRight: "4px",
                        padding: "2px",
                        border: "1px solid #d9d9d9",
                        borderRadius: "4px"
                      }}
                    />
                    / {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    style={{
                      padding: "4px 8px",
                      backgroundColor: currentPage === totalPages ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                      fontSize: "14px"
                    }}
                  >
                    下一页
                  </button>
                  <button
                    onClick={() => handlePageChange(totalPages)}
                    disabled={currentPage === totalPages}
                    style={{
                      padding: "4px 8px",
                      backgroundColor: currentPage === totalPages ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                      fontSize: "14px"
                    }}
                  >
                    末页
                  </button>
                </div>
              )}
            </div>
            </Block>
          )}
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

