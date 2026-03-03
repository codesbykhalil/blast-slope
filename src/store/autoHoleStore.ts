import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AutoHoleStore {
  // 数据状态
  result: string | null
  
  // 设置方法
  setResult: (result: string | null) => void
  
  // 重置方法
  resetState: () => void
}

export const useAutoHoleStore = create<AutoHoleStore>()(
  persist(
    (set) => ({
      // 初始状态
      result: null,
      
      // 设置方法
      setResult: (result) => set({ result }),
      
      // 重置方法
      resetState: () => set({
        result: null
      })
    }),
    {
      name: 'auto-hole-storage', // sessionStorage key
      getStorage: () => sessionStorage
    }
  )
)
