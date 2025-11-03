import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// 定义文件类型枚举
export enum FileType {
  MODEL = 'model',
  POINT_CLOUD = 'pointCloud',
  NONE = 'none'
}

interface ModelState {
  plyFile: File | null;
  plyFileName: string | null;
  plyFileUrl: string | null;
  fileType: FileType; // 新增文件类型字段
  // 缩略图缓存：key = `${fileName}|${fileType}` → dataURL
  thumbnails: Record<string, string>;
  setPlyFile: (file: File | null) => void;
  setPlyFileName: (name: string | null) => void;
  setPlyFileUrl: (url: string | null) => void;
  setFileType: (type: FileType) => void; // 新增设置文件类型的方法
  setThumbnail: (key: string, dataUrl: string) => void;
  clearThumbnails: () => void;
  resetModelState: () => void;
}

export const useModelStore = create<ModelState>()(
  persist(
    (set) => ({
      plyFile: null,
      plyFileName: null,
      plyFileUrl: null,
      fileType: FileType.NONE, // 默认为无类型
      thumbnails: {},
      setPlyFile: (file) => set({ plyFile: file }),
      setPlyFileName: (name) => set({ plyFileName: name }),
      setPlyFileUrl: (url) => set({ plyFileUrl: url }),
      setFileType: (type) => set({ fileType: type }), // 设置文件类型
      setThumbnail: (key, dataUrl) => set((state) => ({ thumbnails: { ...state.thumbnails, [key]: dataUrl } })),
      clearThumbnails: () => set({ thumbnails: {} }),
      resetModelState: () => set({
        plyFile: null,
        plyFileName: null,
        plyFileUrl: null,
        fileType: FileType.NONE,
        thumbnails: {}
      })
    }),
    {
      name: 'model-store',
      getStorage: () => sessionStorage,
    }
  )
);