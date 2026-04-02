import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AutoHoleStore {
  // 数据状态
  result: string | null
  
  // 布孔方式和参数
  holeMethod: 'row' | 'adaptive' | null
  rowCount: number
  toleranceThreshold: number
  adjustmentThreshold: number
  
  // 设置方法
  setResult: (result: string | null) => void
  setHoleMethod: (method: 'row' | 'adaptive' | null) => void
  setRowCount: (count: number) => void
  setToleranceThreshold: (threshold: number) => void
  setAdjustmentThreshold: (threshold: number) => void
  
  // 重置方法
  resetState: () => void
}

export const useAutoHoleStore = create<AutoHoleStore>()(
  persist(
    (set) => ({
      // 初始状态
      result: null,
      holeMethod: null,
      rowCount: 0,
      toleranceThreshold: 0.1,
      adjustmentThreshold: 0.1,
      
      // 设置方法
      setResult: (result) => set({ result }),
      setHoleMethod: (method) => set({ holeMethod: method }),
      setRowCount: (count) => set({ rowCount: count }),
      setToleranceThreshold: (threshold) => set({ toleranceThreshold: threshold }),
      setAdjustmentThreshold: (threshold) => set({ adjustmentThreshold: threshold }),
      
      // 重置方法
      resetState: () => set({
        result: null,
        holeMethod: null,
        rowCount: 0,
        toleranceThreshold: 0.1,
        adjustmentThreshold: 0.1
      })
    }),
    {
      name: 'auto-hole-storage', // sessionStorage key
      getStorage: () => sessionStorage
    }
  )
)
