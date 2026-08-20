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

const DEFAULT_STRUCTURE_TYPE = 'type0'
const DEFAULT_SELECTED_SCORE = '15'

export const useRockStructureStore = create<RockStructureState>()(
  persist(
    (set) => ({
      activeType: DEFAULT_STRUCTURE_TYPE,
      selectedScore: DEFAULT_SELECTED_SCORE,
      rockClassification: '',
      setStructure: (params, structureType) => set({
        activeType: structureType,
        selectedScore: params.value[0]?.value || ''
      }),
      setRockClassification: (value) => set({
        rockClassification: value
      }),
      resetStructure: () => set({
        activeType: DEFAULT_STRUCTURE_TYPE,
        selectedScore: DEFAULT_SELECTED_SCORE,
        rockClassification: ''
      })
    }),
    {
      name: 'rock-structure', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
      merge: (persistedState, currentState) => {
        const savedState = persistedState as Partial<RockStructureState> | undefined
        return {
          ...currentState,
          ...savedState,
          activeType: savedState?.activeType || DEFAULT_STRUCTURE_TYPE,
          selectedScore: savedState?.selectedScore || DEFAULT_SELECTED_SCORE,
        }
      },
    }
  )
)
