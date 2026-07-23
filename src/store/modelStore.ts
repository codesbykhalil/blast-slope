import { create } from 'zustand';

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
  sourceModelUrl: string | null;
  fileType: FileType;
  thumbnails: Record<string, string>;
  setPlyFile: (file: File | null) => void;
  setPlyFileName: (name: string | null) => void;
  setPlyFileUrl: (url: string | null) => void;
  setSourceModelUrl: (url: string | null) => void;
  setFileType: (type: FileType) => void;
  setThumbnail: (key: string, dataUrl: string) => void;
  clearThumbnails: () => void;
  resetModelState: () => void;
}

// 移除 persist 中间件，刷新后状态自动重置
export const useModelStore = create<ModelState>()((set) => ({
  plyFile: null,
  plyFileName: null,
  plyFileUrl: null,
  sourceModelUrl: null,
  fileType: FileType.NONE,
  thumbnails: {},
  setPlyFile: (file) => set({ plyFile: file }),
  setPlyFileName: (name) => set({ plyFileName: name }),
  setPlyFileUrl: (url) => set({ plyFileUrl: url }),
  setSourceModelUrl: (url) => set({ sourceModelUrl: url }),
  setFileType: (type) => set({ fileType: type }),
  setThumbnail: (key, dataUrl) => set((state) => ({ thumbnails: { ...state.thumbnails, [key]: dataUrl } })),
  clearThumbnails: () => set({ thumbnails: {} }),
  resetModelState: () => set({
    plyFile: null,
    plyFileName: null,
    plyFileUrl: null,
    sourceModelUrl: null,
    fileType: FileType.NONE,
    thumbnails: {}
  })
}));
