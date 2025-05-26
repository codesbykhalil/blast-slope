import { create } from 'zustand';
import { AuxiliaryState } from '../types';
import { initialAuxiliaryState } from './InitialStates';

// 创建辅助孔状态管理
const useAuxiliaryStore = create<AuxiliaryState>((set) => ({
  ...initialAuxiliaryState,
  
  // 更新单个字段的值
  updateAuxiliary: (field, value) => set((state) => ({ 
    [field]: value 
  })),
  
  // 批量更新多个字段
  updateMultipleAuxiliaryFields: (fields: Partial<AuxiliaryState>) => set((state) => ({
    ...fields
  })),
  
  // 重置所有字段到初始状态
  resetAuxiliary: () => set(initialAuxiliaryState),
}));

export default useAuxiliaryStore;
