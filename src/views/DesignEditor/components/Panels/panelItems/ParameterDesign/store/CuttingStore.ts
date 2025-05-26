import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CuttingState } from '../types';
import { initialCuttingState } from './InitialStates';

// 创建掏槽状态管理
const useCuttingStore = create<CuttingState>()(
  persist(
    (set) => ({
      ...initialCuttingState,
      
      // 更新单个字段的值
      updateCutting: (field, value) => set((state) => ({ 
        [field]: value 
      })),
      
      // 批量更新多个字段
      updateMultipleCuttingFields: (fields: Partial<CuttingState>) => set((state) => ({
        ...fields
      })),
      
      // 重置所有字段到初始状态
      resetCutting: () => set(initialCuttingState),
    }),
    {
      name: 'cutting-storage', // 存储的key名
      partialize: (state) => ({
        cuttingDc: state.cuttingDc,
        cuttingNum: state.cuttingNum,
        cuttingRow: state.cuttingRow,
        cuttingN: state.cuttingN,
        emptyCuttingDc: state.emptyCuttingDc,
        emptyHoles: state.emptyHoles,
        radio1: state.radio1,
        adjustFactor: state.adjustFactor,
        radio2: state.radio2,
        radio3: state.radio3,
        machineLength: state.machineLength,
        minAngle: state.minAngle,
        firstAngle: state.firstAngle,
        radio4: state.radio4,
        FSTC: state.FSTC,
        FSTC_depth: state.FSTC_depth,
        duplexLength: state.duplexLength
      }),
    }
  )
);

export default useCuttingStore;
