import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface RockStructureState {
  selectedValues: {
    roughness: number
    weathering: number
    cementing: number
  }
  totalScore: number
  setSelectedValue: (type: 'roughness' | 'weathering' | 'cementing', value: number) => void
  resetValues: () => void
}

function calcTotalScore(values: {roughness: number, weathering: number, cementing: number}) {
  return (values.roughness || 0) + (values.weathering || 0) + (values.cementing || 0)
}

export const useRockStructureFaceStore = create<RockStructureState>()(
  persist(
    (set, get) => ({
      selectedValues: {
        roughness: 3,
        weathering: 5,
        cementing: 4
      },
      totalScore: 3 + 5 + 4,
      setSelectedValue: (type, value) => set((state) => {
        const newValues = {
          ...state.selectedValues,
          [type]: state.selectedValues[type] === value ? 0 : value
        }
        return {
          selectedValues: newValues,
          totalScore: calcTotalScore(newValues)
        }
      }),
      resetValues: () => set({
        selectedValues: {
          roughness: 0,
          weathering: 0,
          cementing: 0
        },
        totalScore: 0
      })
    }),
    {
      name: 'rock-structure-face', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
)