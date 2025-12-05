import { create } from 'zustand'

export type SelectionPoint = {
  x: number
  y: number
  z: number
  type: 'top' | 'bottom'
}

interface SelectionState {
  points: SelectionPoint[]
  vertexIndices: number[]
  plyContent: string | null
  updatedAt: number | null
  setSelectionData: (payload: { points: SelectionPoint[]; vertexIndices: number[]; plyContent: string }) => void
  clearSelection: () => void
}

export const useSelectionStore = create<SelectionState>((set) => ({
  points: [],
  vertexIndices: [],
  plyContent: null,
  updatedAt: null,
  setSelectionData: ({ points, vertexIndices, plyContent }) =>
    set({
      points: points.map((p) => ({ ...p })),
      vertexIndices: [...vertexIndices],
      plyContent,
      updatedAt: Date.now(),
    }),
  clearSelection: () =>
    set({
      points: [],
      vertexIndices: [],
      plyContent: null,
      updatedAt: Date.now(),
    }),
}))

