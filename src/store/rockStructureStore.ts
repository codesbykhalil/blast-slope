import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface RockStructureState {
  activeType: string
  selectedScore: string
  setStructure: (params: any, structureType: string) => void
  resetStructure: () => void
}

export const useRockStructureStore = create<RockStructureState>()(
  persist(
    (set) => ({
      activeType: '',
      selectedScore: '',
      setStructure: (params, structureType) => set({
        activeType: structureType,
        selectedScore: params.value[0]?.value || ''
      }),
      resetStructure: () => set({
        activeType: '',
        selectedScore: ''
      })
    }),
    {
      name: 'rock-structure', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
)