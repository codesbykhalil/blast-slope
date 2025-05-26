import { create } from 'zustand';

// 全局工况信息状态接口
interface GlobalParamsState {
  // 钻孔与炸药参数
  chargeDiameter: string; // 装药直径，会被各个区域共享
  
  // 掏槽孔参数
  cuttingChargeDiameter: string;
  
  // 周边孔参数
  surroundingChargeDiameter: string;
  heterodyneAngle: string;
  
  // 辅助孔参数
  auxiliaryChargeDiameter: string;
  
  // 方法
  setChargeDiameter: (value: string) => void;
  setCuttingChargeDiameter: (value: string) => void;
  setSurroundingChargeDiameter: (value: string) => void;
  setHeterodyneAngle: (value: string) => void;
  setAuxiliaryChargeDiameter: (value: string) => void;
  
  // 保存所有参数到一个地方
  setAllParams: (params: Partial<Omit<GlobalParamsState, 'setChargeDiameter' | 'setCuttingChargeDiameter' | 'setSurroundingChargeDiameter' | 'setHeterodyneAngle' | 'setAuxiliaryChargeDiameter' | 'setAllParams' | 'resetParams'>>) => void;
  resetParams: () => void;
}

// 初始状态
const initialState = {
  chargeDiameter: '',
  cuttingChargeDiameter: '',
  surroundingChargeDiameter: '',
  heterodyneAngle: '0',
  auxiliaryChargeDiameter: '',
};

// 创建全局状态管理
const useGlobalParamsStore = create<GlobalParamsState>((set) => ({
  ...initialState,
  
  setChargeDiameter: (value: string) => set({ chargeDiameter: value }),
  setCuttingChargeDiameter: (value: string) => set({ cuttingChargeDiameter: value }),
  setSurroundingChargeDiameter: (value: string) => set({ surroundingChargeDiameter: value }),
  setHeterodyneAngle: (value: string) => set({ heterodyneAngle: value }),
  setAuxiliaryChargeDiameter: (value: string) => set({ auxiliaryChargeDiameter: value }),
  
  setAllParams: (params: Partial<Omit<GlobalParamsState, 'setChargeDiameter' | 'setCuttingChargeDiameter' | 'setSurroundingChargeDiameter' | 'setHeterodyneAngle' | 'setAuxiliaryChargeDiameter' | 'setAllParams' | 'resetParams'>>) => set(params),
  resetParams: () => set(initialState),
}));

export default useGlobalParamsStore; 