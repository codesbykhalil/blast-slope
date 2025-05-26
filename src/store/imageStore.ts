import { create } from 'zustand'

// 图像相关状态
interface ImageStore {
  imageList: string[]
  setImageList: (images: string[]) => void
}

const useImageStore = create<ImageStore>((set) => ({
  imageList: [],
  setImageList: (images) => set({ imageList: images }),
}))

// 岩石相关状态
interface RockStore {
  selectedStrength: string
  setSelectedStrength: (value: string) => void
  selectedRangeIndex: number | null
  setSelectedRangeIndex: (index: number | null) => void
  selectedRockType: string
  setSelectedRockType: (value: string) => void
  selectedRockTypeId: string | number | null
  setSelectedRockTypeId: (id: string | number | null) => void
  uscValue: string
  setUscValue: (value: string) => void
  explosiveIndex: string
  setExplosiveIndex: (value: string) => void
  uploadStatus?: {
    isUploading: boolean
    countdown: number
    fileName: string
  }
  fileName: string
  setFileName: (name: string) => void
  isModalOpen: boolean
  setIsModalOpen: (isOpen: boolean) => void
}

const useRockStore = create<RockStore>((set) => ({
  selectedStrength: '120',
  setSelectedStrength: (value) => set({ selectedStrength: value }),
  selectedRangeIndex: 1,
  setSelectedRangeIndex: (index) => set({ selectedRangeIndex: index }),
  selectedRockType: '闪长岩',
  setSelectedRockType: (value) => set({ selectedRockType: value }),
  selectedRockTypeId: 24,
  setSelectedRockTypeId: (id) => set({ selectedRockTypeId: id }),
  uscValue: '',
  setUscValue: (value) => set({ uscValue: value }),
  explosiveIndex: '',
  setExplosiveIndex: (value) => set({ explosiveIndex: value }),
  fileName: '',
  setFileName: (name) => set({ fileName: name }),
  isModalOpen: false,
  setIsModalOpen: (isOpen) => set({ isModalOpen: isOpen }),
}))

// 隧道相关状态
interface TunnelStore {
  tunnelDepthValue: string
  setTunnelDepthValue: (value: string) => void
  stressValue: string
  setStressValue: (value: string) => void
  blastLevelvalue: string
  setBlastLevelvalue: (value: string) => void
}

const useTunnelStore = create<TunnelStore>((set) => ({
  tunnelDepthValue: '',
  setTunnelDepthValue: (value) => set({ tunnelDepthValue: value }),
  stressValue: '',
  setStressValue: (value) => set({ stressValue: value }),
  blastLevelvalue: '',
  setBlastLevelvalue: (value) => set({ blastLevelvalue: value }),
}))

// 兼容层 - 为了保持与现有代码的兼容性
// 这样现有代码可以继续使用useImageStore而不需要立即修改所有引用
const useLegacyImageStore = create((set) => ({
  imageList: [],
  setImageList: (images: string[]) => {
    set({ imageList: images })
    useImageStore.getState().setImageList(images)
  },
  uscValue: '',
  setUscValue: (value: string) => {
    set({ uscValue: value })
    useRockStore.getState().setUscValue(value)
  },
  explosiveIndex: '',
  setExplosiveIndex: (value: string) => {
    set({ explosiveIndex: value })
    useRockStore.getState().setExplosiveIndex(value)
  },
  selectedStrength: '120',
  setSelectedStrength: (value: string) => {
    set({ selectedStrength: value })
    useRockStore.getState().setSelectedStrength(value)
  },
  selectedRangeIndex: 1,
  setSelectedRangeIndex: (index: number | null) => {
    set({ selectedRangeIndex: index })
    useRockStore.getState().setSelectedRangeIndex(index)
  },
  selectedRockType: '',
  setSelectedRockType: (value: string) => {
    set({ selectedRockType: value })
    useRockStore.getState().setSelectedRockType(value)
  },
  selectedRockTypeId: null,
  setSelectedRockTypeId: (id: string | number | null) => {
    set({ selectedRockTypeId: id })
    useRockStore.getState().setSelectedRockTypeId(id)
  },
  tunnelDepthValue: '',
  setTunnelDepthValue: (value: string) => {
    set({ tunnelDepthValue: value })
    useTunnelStore.getState().setTunnelDepthValue(value)
  },
  stressValue: '',
  setStressValue: (value: string) => {
    set({ stressValue: value })
    useTunnelStore.getState().setStressValue(value)
  },
  blastLevelvalue: '',
  setBlastLevelvalue: (value: string) => {
    set({ blastLevelvalue: value })
    useTunnelStore.getState().setBlastLevelvalue(value)
  }
}))

// 导出存储
export { useImageStore, useRockStore, useTunnelStore }
export default useLegacyImageStore

export type { ImageStore, RockStore, TunnelStore }