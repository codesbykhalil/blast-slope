import { create } from 'zustand'

interface DosageData {
  category: string
  dosage: number
}

interface DosageState {
  dosageData: DosageData[]
  setDosageData: (data: DosageData[]) => void
  clearDosageData: () => void
  getDosage1: () => number | null // 获取周边孔1（拱墙孔）的装药量
  getDosage2: () => number | null // 获取周边孔2（底板孔）的装药量
}

export const useDosageStore = create<DosageState>((set, get) => ({
  dosageData: [],
  
  setDosageData: (data: DosageData[]) => {
    set({ dosageData: data })
  },
  
  clearDosageData: () => {
    set({ dosageData: [] })
  },
  
  // 获取周边孔1（拱墙孔）的装药量 - 简化匹配逻辑
  getDosage1: () => {
    const { dosageData } = get()
    if (dosageData.length === 0) return null
    
    // 优先匹配包含"1"、"一"、"-1"或"拱墙"的
    for (const item of dosageData) {
      const cat = item.category.trim().toLowerCase()
      if ((cat.includes('1') || cat.includes('一') || cat.includes('-1') || cat.includes('拱墙')) && 
          !cat.includes('2') && !cat.includes('二') && !cat.includes('-2') && !cat.includes('底板')) {
        return item.dosage
      }
    }
    
    // 如果只有一个周边孔数据，返回它（兜底）
    if (dosageData.length === 1) {
      return dosageData[0].dosage
    }
    
    // 如果有多个，返回第一个不包含"2"的
    for (const item of dosageData) {
      const cat = item.category.trim().toLowerCase()
      if (!cat.includes('2') && !cat.includes('二') && !cat.includes('-2') && !cat.includes('底板')) {
        return item.dosage
      }
    }
    
    return null
  },
  
  // 获取周边孔2（底板孔）的装药量 - 简化匹配逻辑
  getDosage2: () => {
    const { dosageData } = get()
    if (dosageData.length === 0) return null
    
    // 优先匹配包含"2"、"二"、"-2"或"底板"的
    for (const item of dosageData) {
      const cat = item.category.trim().toLowerCase()
      if (cat.includes('2') || cat.includes('二') || cat.includes('-2') || cat.includes('底板')) {
        return item.dosage
      }
    }
    
    return null
  }
}))

