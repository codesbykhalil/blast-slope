import { create } from 'zustand';

interface BlastParameters {
  // 台阶参数
  bench_height: number; // 台阶高度(H)m
  
  // 主爆孔参数
  main_hole_diameter: number; // 炮孔直径(D)mm
  main_explosive_type: string; // 炸药类型
  main_explosive_density: number; // 炸药密度
  main_explosive_velocity: number; // 炸药爆速
  
  // 周边孔参数
  perimeter_hole_diameter: number; // 炮孔直径(D)mm
  perimeter_explosive_type: string; // 炸药类型
  perimeter_explosive_density: number; // 炸药密度
  perimeter_explosive_velocity: number; // 炸药爆速
  
  // 保留原有必要参数
  free_surface: number[];
  explosion_boundary: number[][];
  vertices: number[][];
  directions: number[];
  length: number;
}

interface BlastParametersStore {
  parameters: BlastParameters;
  setParameters: (parameters: BlastParameters) => void;
  updateParameter: <K extends keyof BlastParameters>(key: K, value: BlastParameters[K]) => void;
}

const defaultParameters: BlastParameters = {
  // 台阶参数
  bench_height: 10, // 默认台阶高度 10m
  
  // 主爆孔参数
  main_hole_diameter: 90, // 默认炮孔直径 90mm
  main_explosive_type: '乳化炸药', // 默认炸药类型
  main_explosive_density: 1.0, // 默认炸药密度
  main_explosive_velocity: 3500, // 默认炸药爆速
  
  // 周边孔参数
  perimeter_hole_diameter: 75, // 默认炮孔直径 75mm
  perimeter_explosive_type: '乳化炸药', // 默认炸药类型
  perimeter_explosive_density: 0.8, // 默认炸药密度
  perimeter_explosive_velocity: 3200, // 默认炸药爆速
  
  // 保留原有必要参数
  free_surface: [0, 10],
  explosion_boundary: [[10, 0]],
  directions: [1, 1],
  length: 500,
  vertices: []
};

export const useBlastParametersStore = create<BlastParametersStore>((set) => ({
  parameters: defaultParameters,
  setParameters: (parameters) => set({ parameters }),
  updateParameter: (key, value) =>
    set((state) => ({
      parameters: {
        ...state.parameters,
        [key]: value
      }
    }))
}));