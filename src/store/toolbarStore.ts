import { create } from 'zustand'

interface ToolbarState {
  isSelectingPoints: boolean
  setIsSelectingPoints: (value: boolean) => void
}

export const useToolbarStore = create<ToolbarState>((set) => ({
  isSelectingPoints: false,
  setIsSelectingPoints: (value: boolean) => set({ isSelectingPoints: value }),
}))
