import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface DetonationHole {
  hole_index: number
  coordinates: [number, number] | [number, number, number]
  detonation_sequence: number
}

interface DetonationSequence {
  sequence: number
  row_index: number
  holes: DetonationHole[]
  detonation_time?: number
}

interface NetworkData {
  success: boolean
  total_sequences: number
  total_holes: number
  detonation_sequence: DetonationSequence[]
  error?: string
}

interface NetworkStore {
  // 数据状态
  result: string | null
  networkData: NetworkData | null
  detonationSequences: DetonationSequence[]
  detonationMode: 'row' | 'v' | 'wave'
  
  // 设置方法
  setResult: (result: string | null) => void
  setNetworkData: (data: NetworkData | null) => void
  setDetonationSequences: (sequences: DetonationSequence[]) => void
  setDetonationMode: (mode: 'row' | 'v' | 'wave') => void
  
  // 重置方法
  resetState: () => void
}

export const useNetworkStore = create<NetworkStore>()(
  persist(
    (set) => ({
      // 初始状态
      result: null,
      networkData: null,
      detonationSequences: [],
      detonationMode: 'wave',
      
      // 设置方法
      setResult: (result) => set({ result }),
      setNetworkData: (data) => set({ networkData: data }),
      setDetonationSequences: (sequences) => set({ detonationSequences: sequences }),
      setDetonationMode: (mode) => set({ detonationMode: mode }),
      
      // 重置方法
      resetState: () => set({
        result: null,
        networkData: null,
        detonationSequences: [],
        detonationMode: 'wave'
      })
    }),
    {
      name: 'network-storage', // sessionStorage key
      getStorage: () => sessionStorage
    }
  )
)
