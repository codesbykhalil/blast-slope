import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface State {
    dosage: number | null
    setDosage: (value: number | null) => void
}

interface Storage {
    dosage: number | null
}

export const useDenatorNetworkDesign = create<State>()(
    persist(
        (set) => ({
            dosage: null,
            setDosage: (value) => set(() => ({
                dosage: value
            }))
        }),
        {
            name: 'blast-design-storage',
            partialize: (state) => ({ 
                dosage: state.dosage 
            })
        }
    )
)
