import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface RockSpeciesState {
  selectedRockType: string;
  selectedRockTypeId: string | number | null;
  uploadedImage: string | null;
  uploadedFileName: string | null;
  setSelectedRockType: (type: string) => void;
  setSelectedRockTypeId: (id: string | number | null) => void;
  setUploadedImage: (image: string | null) => void;
  setUploadedFileName: (filename: string | null) => void;
  resetState: () => void;
}

// 创建持久化的store
export const useRockSpeciesStore = create<RockSpeciesState>()(
  persist(
    (set) => ({
      selectedRockType: '',
      selectedRockTypeId: null,
      uploadedImage: null,
      uploadedFileName: null,
      setSelectedRockType: (type) => set({ selectedRockType: type }),
      setSelectedRockTypeId: (id) => set({ selectedRockTypeId: id }),
      setUploadedImage: (image) => set({ uploadedImage: image }),
      setUploadedFileName: (filename) => set({ uploadedFileName: filename }),
      resetState: () => set({
        selectedRockType: '',
        selectedRockTypeId: null,
        uploadedImage: null,
        uploadedFileName: null
      })
    }),
    {
      name: 'rock-species', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
); 