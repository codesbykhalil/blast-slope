import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  DetonationNetworkInitiation,
  DetonationNetworkResponse,
} from '~/utils/detonationNetworkClient'

type DetonationMode =
  | 'inter_row'
  | 'odd_even'
  | 'hole_by_hole'
  | 'v_shaped'
  | 'diagonal'
  | 'wave'

interface NetworkStore {
  // 数据状态
  result: string | null
  networkData: DetonationNetworkResponse | null
  initiations: DetonationNetworkInitiation[]
  detonationMode: DetonationMode
  
  // 设置方法
  setResult: (result: string | null) => void
  setNetworkData: (data: DetonationNetworkResponse | null) => void
  setInitiations: (initiations: DetonationNetworkInitiation[]) => void
  setDetonationMode: (mode: DetonationMode) => void
  
  // 重置方法
  resetState: () => void
}

export const useNetworkStore = create<NetworkStore>()(
  persist(
    (set) => ({
      // 初始状态
      result: null,
      networkData: null,
      initiations: [],
      detonationMode: 'inter_row',
      
      // 设置方法
      setResult: (result) => set({ result }),
      setNetworkData: (data) => set({ networkData: data }),
      setInitiations: (initiations) => set({ initiations }),
      setDetonationMode: (mode) => set({ detonationMode: mode }),
      
      // 重置方法
      resetState: () => set({
        result: null,
        networkData: null,
        initiations: [],
        detonationMode: 'inter_row'
      })
    }),
    {
      name: 'network-storage', // sessionStorage key
      getStorage: () => sessionStorage
    }
  )
)
