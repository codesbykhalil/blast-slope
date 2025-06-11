import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// 定义文件类型枚举
export enum FileType {
  MODEL = 'model',
  POINT_CLOUD = 'pointCloud',
  IMAGE = 'image',
  NONE = 'none'
}

interface ModelState {
  plyFile: File | null;
  plyFileName: string | null;
  plyFileUrl: string | null;
  fileType: FileType; // 新增文件类型字段
  setPlyFile: (file: File | null) => void;
  setPlyFileName: (name: string | null) => void;
  setPlyFileUrl: (url: string | null) => void;
  setFileType: (type: FileType) => void; // 新增设置文件类型的方法
  resetModelState: () => void;
}

export const useModelStore = create<ModelState>()(
  persist(
    (set) => ({
      plyFile: null,
      plyFileName: null,
      plyFileUrl: null,
      fileType: FileType.NONE, // 默认为无类型
      setPlyFile: (file) => set({ plyFile: file }),
      setPlyFileName: (name) => set({ plyFileName: name }),
      setPlyFileUrl: (url) => set({ plyFileUrl: url }),
      setFileType: (type) => set({ fileType: type }), // 设置文件类型
      resetModelState: () => set({
        plyFile: null,
        plyFileName: null,
        plyFileUrl: null,
        fileType: FileType.NONE
      })
    }),
    {
      name: 'model-store',
      getStorage: () => sessionStorage,
    }
  )
);