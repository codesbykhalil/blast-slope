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
  
  // 新增爆破参数
  hole_spacing: number; // 炮孔间距
  row_spacing: number; // 排距
  front_row_burden: number; // 抵抗线/最小抵抗线
  R: number; // 装药半径/孔半径
  tau: number; // 相对起爆延时系数
  theta: number; // 炮孔倾角
  grid_size: number[]; // 炮孔布置网格规模
  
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
  
  // 新增爆破参数
  hole_spacing: 3.5, // 默认炮孔间距 3.5m
  row_spacing: 3.0, // 默认排距 3.0m
  front_row_burden: 3.0, // 默认抵抗线 3.0m
  R: 0.045, // 默认装药半径 45mm (90mm直径的一半)
  tau: 1.0, // 默认相对起爆延时系数
  theta: 75, // 默认炮孔倾角 75°
  grid_size: [5, 10], // 默认网格规模 5行10列
  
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