import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ModelState {
  plyFile: File | null;
  plyFileName: string | null;
  plyFileUrl: string | null;
  setPlyFile: (file: File | null) => void;
  setPlyFileName: (name: string | null) => void;
  setPlyFileUrl: (url: string | null) => void;
  resetModelState: () => void;
}

export const useModelStore = create<ModelState>()(
  persist(
    (set) => ({
      plyFile: null,
      plyFileName: null,
      plyFileUrl: null,
      setPlyFile: (file) => set({ plyFile: file }),
      setPlyFileName: (name) => set({ plyFileName: name }),
      setPlyFileUrl: (url) => set({ plyFileUrl: url }),
      resetModelState: () => set({
        plyFile: null,
        plyFileName: null,
        plyFileUrl: null
      })
    }),
    {
      name: 'model-store', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
);