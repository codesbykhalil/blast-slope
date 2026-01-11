import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { NetworkCalculationResponse, BlastHoleParams } from '~/types/network'
import { NetworkCalculationStatus } from '~/types/network'

// 装药结构图数据接口
interface ChargingDiagramImage {
  label: string
  dataUrl: string
  width: number
  height: number
}

interface NetworkState {
  // 单段药量
  dosage: number | null
  setDosage: (value: number | null) => void
  
  // 网络计算数据
  networkData: NetworkCalculationResponse[]
  setNetworkData: (data: NetworkCalculationResponse[]) => void
  
  // 计算状态
  calculationStatus: NetworkCalculationStatus
  setCalculationStatus: (status: NetworkCalculationStatus) => void
  
  // 错误信息
  errorMessage: string | null
  setErrorMessage: (message: string | null) => void
  
  // 表格行数据
  rows: BlastHoleParams[]
  setRows: (rows: BlastHoleParams[]) => void
  
  // 网络图片URL
  networkImageUrl: string
  setNetworkImageUrl: (url: string) => void
  
  // 是否有有效的网络数据
  hasValidNetworkData: () => boolean
  
  // 装药结构图图片列表
  chargingDiagramImages: ChargingDiagramImage[]
  setChargingDiagramImages: (images: ChargingDiagramImage[]) => void
  
  // 重置状态
  resetState: () => void
}

const initialState = {
  dosage: null,
  networkData: [],
  calculationStatus: NetworkCalculationStatus.IDLE,
  errorMessage: null,
  rows: [],
  networkImageUrl: '',
  chargingDiagramImages: [],
}

export const useNetworkStore = create<NetworkState>()(
  persist(
    (set, get) => ({
      ...initialState,
      
      setDosage: (value) => set({ dosage: value }),
      
      setNetworkData: (data) => set({ networkData: data }),
      
      setCalculationStatus: (status) => set({ calculationStatus: status }),
      
      setErrorMessage: (message) => set({ errorMessage: message }),
      
      setRows: (rows) => set({ rows }),
      
      setNetworkImageUrl: (url) => set({ networkImageUrl: url }),
      
      hasValidNetworkData: () => {
        const state = get()
        return state.networkData.length > 0 || state.rows.length > 0
      },
      
      setChargingDiagramImages: (images) => set({ chargingDiagramImages: images }),
      
      resetState: () => set(initialState),
    }),
    {
      name: 'network-store',
      partialize: (state) => ({
        dosage: state.dosage,
        networkData: state.networkData,
        rows: state.rows,
        networkImageUrl: state.networkImageUrl,
        chargingDiagramImages: state.chargingDiagramImages,
      }),
    }
  )
)
