import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface RockStructureState {
  activeType: string
  selectedScore: string
  rockClassification: string
  setStructure: (params: any, structureType: string) => void
  setRockClassification: (value: string) => void
  resetStructure: () => void
}

export const useRockStructureStore = create<RockStructureState>()(
  persist(
    (set) => ({
      activeType: '',
      selectedScore: '',
      rockClassification: '',
      setStructure: (params, structureType) => set({
        activeType: structureType,
        selectedScore: params.value[0]?.value || ''
      }),
      setRockClassification: (value) => set({
        rockClassification: value
      }),
      resetStructure: () => set({
        activeType: '',
        selectedScore: '',
        rockClassification: ''
      })
    }),
    {
      name: 'rock-structure', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
)