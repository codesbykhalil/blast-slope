import { create } from 'zustand';
import { SurroundingState } from '../types';
import { initialSurroundingState } from './InitialStates';

// 创建周边状态管理
const useSurroundingStore = create<SurroundingState>((set) => ({
  ...initialSurroundingState,
  updateSurrounding: (field, value) => set((state) => ({ 
    [field]: value 
  })),
  
  // 批量更新多个字段
  updateMultipleSurroundingFields: (fields: Partial<SurroundingState>) => set((state) => ({
    ...fields
  })),
  
  // 重置所有字段到初始状态
  resetSurrounding: () => set(initialSurroundingState),
}));

export default useSurroundingStore;
