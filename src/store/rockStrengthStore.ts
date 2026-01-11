import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface RockStrengthState {
  // 基础状态
  ucs: number | null;                    // 单轴抗压强度值 (MPa)
  selectedStrength: string;              // 格式化的强度字符串，如 "175 MPa"
  selectedRangeIndex: number | null;     // 选中的强度范围索引 (0-5)
  ucsOrigin: 'input' | 'upload' | 'range' | null;  // UCS值的来源
  uploadedImages: string[];              // 上传文件后返回的图片列表
  
  // 基础设置方法
  setUcs: (ucs: number | null) => void;
  setSelectedStrength: (strength: string) => void;
  setSelectedRangeIndex: (index: number | null) => void;
  setUcsOrigin: (origin: 'input' | 'upload' | 'range' | null) => void;
  setUploadedImages: (images: string[]) => void;
  
  // 复合方法
  selectFromRange: (index: number, midValue: number) => void;  // 从范围选择
  inputUCS: (value: number) => void;                           // 手动输入UCS
  updateFromUpload: (data: { ucs: number; images: string[] }) => void;  // 从上传更新
  resetState: () => void;                                      // 重置状态
}

// 判断数值所属范围
const determineRange = (value: number): number | null => {
  if (value > 250) return 0;
  if (value >= 100 && value <= 250) return 1;
  if (value >= 50 && value < 100) return 2;
  if (value >= 25 && value < 50) return 3;
  if (value >= 5 && value < 25) return 4;
  if (value >= 1 && value < 5) return 5;
  return null;
};

const initialState = {
  ucs: null,
  selectedStrength: '',
  selectedRangeIndex: null,
  ucsOrigin: null as 'input' | 'upload' | 'range' | null,
  uploadedImages: [],
};

// 创建持久化的store
export const useRockStrengthStore = create<RockStrengthState>()(
  persist(
    (set) => ({
      ...initialState,
      
      // 基础设置方法
      setUcs: (ucs) => set({ ucs }),
      setSelectedStrength: (strength) => set({ selectedStrength: strength }),
      setSelectedRangeIndex: (index) => set({ selectedRangeIndex: index }),
      setUcsOrigin: (origin) => set({ ucsOrigin: origin }),
      setUploadedImages: (images) => set({ uploadedImages: images }),
      
      // 从范围选择
      selectFromRange: (index, midValue) => set({
        ucs: midValue,
        selectedStrength: `${midValue} MPa`,
        selectedRangeIndex: index,
        ucsOrigin: 'range',
      }),
      
      // 手动输入UCS
      inputUCS: (value) => set({
        ucs: value,
        selectedStrength: `${value.toFixed(3)} MPa`,
        selectedRangeIndex: determineRange(value),
        ucsOrigin: 'input',
      }),
      
      // 从上传更新
      updateFromUpload: (data) => set({
        ucs: data.ucs,
        selectedStrength: `${data.ucs.toFixed(3)} MPa`,
        selectedRangeIndex: determineRange(data.ucs),
        ucsOrigin: 'upload',
        uploadedImages: data.images,
      }),
      
      // 重置状态
      resetState: () => set(initialState),
    }),
    {
      name: 'rock-strength',
      getStorage: () => sessionStorage,
    }
  )
);
