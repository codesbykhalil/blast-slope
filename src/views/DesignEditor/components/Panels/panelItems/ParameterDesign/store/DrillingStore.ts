import { create } from 'zustand';
import { DrillingState } from '../types';
import { initialDrillingState } from './InitialStates';

// 创建钻孔状态管理
const useDrillingStore = create<DrillingState>((set) => ({
  ...initialDrillingState,
  
  // 更新单个字段的值
  updateDrilling: (field, value) => set((state) => ({ 
    [field]: value 
  })),
  
  // 批量更新多个字段
  updateMultipleDrillingFields: (fields: Partial<DrillingState>) => set((state) => ({
    ...fields
  })),
  
  // 重置所有字段到初始状态
  resetDrilling: () => set(initialDrillingState),
}));

export default useDrillingStore;
