import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface RockStrengthState {
  selectedStrength: string;
  selectedRangeIndex: number | null;
  setSelectedStrength: (strength: string) => void;
  setSelectedRangeIndex: (index: number | null) => void;
}

// 创建持久化的store
export const useRockStrengthStore = create<RockStrengthState>()(
  persist(
    (set) => ({
      selectedStrength: '',
      selectedRangeIndex: null,
      setSelectedStrength: (strength) => set({ selectedStrength: strength }),
      setSelectedRangeIndex: (index) => set({ selectedRangeIndex: index }),
    }),
    {
      name: 'rock-strength', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
); 