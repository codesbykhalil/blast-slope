import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface GroundStressState {
  tunnelDepthValue: string
  stressValue: string
  setTunnelDepthValue: (value: string) => void
  setStressValue: (value: string) => void
}

export const useGroundStressStore = create<GroundStressState>()(
  persist(
    (set) => ({
      tunnelDepthValue: '500',
      stressValue: '60',
      setTunnelDepthValue: (value) => set({ tunnelDepthValue: value }),
      setStressValue: (value) => set({ stressValue: value })
    }),
    {
      name: 'ground-stress', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
) 