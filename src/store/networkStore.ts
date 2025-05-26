import { create } from 'zustand'

interface State {
    dosage: number | null
    setDosage: (value: number | null) => void
}

export const useNetworkStore = create<State>((set) => ({
    dosage: null,
    setDosage: (value) => set(() => ({ dosage: value })),
}))
