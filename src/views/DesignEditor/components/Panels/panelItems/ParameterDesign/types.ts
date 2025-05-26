// 工作流状态接口
export interface WorkflowState {
  activeStep: number;
  completedSteps: number[];
  hoveredStep: number | null;
  setActiveStep: (step: number) => void;
  setCompletedSteps: (steps: number[]) => void;
  addCompletedStep: (step: number) => void;
  setHoveredStep: (step: number | null) => void;
}

// 保存项目消息接口
export interface SaveProjectMessage {
  chargeType: string;
  burstSpeed: string;
  diameter: string;
}

// 孔数据接口
export interface HoleData {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

// 表格样式覆盖接口
export interface TableOverrides {
  Root?: {
    style: React.CSSProperties;
  };
  TableHeadCell?: {
    style: React.CSSProperties;
  };
  TableBodyCell?: {
    style: React.CSSProperties;
  };
}

// 掏槽对象类型接口
export interface CuttingObjType {
  cuttingDc: number;
  cuttingNum: number;
  cuttingRow: number;
  cuttingDipAngle1: number;
  projectId: string;
  decoupledHoles: string;
  duplexLength: string;
  emptyCuttingDc: string;
  emptyHoles: string;
  isComplex: string;
  adjustmentFactor?: number;
  machineLength?: number;
  minAngle?: number;
}

// 掏槽数组项接口
export interface CuttingArrayItem {
  cuttingNum: number;
  orificeRow: number;
  orificeSpacing: number;
  bottomRow: number;
  bottomSpacing: number;
  cuttingDipAngle: number;
  orificeX?: number;
  orificeY?: number;
  bottomX?: number;
  bottomY?: number;
  cuttingId?: string;
}

// Action类型
export type ActionType = 
  | { type: 'ROCK_ID_UPDATED'; payload: string }
  | { type: 'UCS_UPDATED'; payload: string }
  | { type: 'STRUCTURE_SCORE_UPDATED'; payload: string }
  | { type: 'STRUCTURAL_PLANE_SCORE_UPDATED'; payload: string }
  | { type: 'S12_UPDATED'; payload: string }
  | { type: 'INDEX_UPDATED'; payload: string }
  | { type: 'BURST_SPEED_UPDATED'; payload: string }
  | { type: 'DIAMETER_UPDATED'; payload: string }
  | { type: 'CHARGE_TYPE_UPDATED'; payload: string };

// 区域键类型
export type SectionKey = 'drilling' | 'cutting' | 'surrounding' | 'explosive' | 'help' | 'hole';

// 可折叠区域属性接口
export interface CollapsibleSectionProps {
  title: React.ReactNode;
  sectionKey: SectionKey;
  children: React.ReactNode;
  onSave?: () => void;
  stepNumber: number;
  isLastStep?: boolean;
}

// 步骤指示器属性接口
export interface StepIndicatorProps {
  number: number;
  isActive: boolean;
  isCompleted: boolean;
  isHovered: boolean;
  isLast: boolean;
}

// 增强单选框组属性接口
export interface EnhancedRadioGroupProps {
  label: string;
  value: string;
  onChange: (e: any) => void;
  options?: Array<{value: string; label: string}>;
  containerStyle?: React.CSSProperties;
}

// 文本组件接口
export interface TextComponent {
  id: string;
  metadata: {
    preview: string;
  };
}

// 文本组件项属性接口
export interface TextComponentItemProps {
  component: {
    layers: any[];
    preview: string;
  };
  onClick: (option: any) => void;
}

// API响应接口
export interface ApiResponse<T> {
  data: T;
  status: number;
  message?: string;
}

// 计算结果接口
export interface CalculationResult {
  holeSpacing: string;
  blastThickness: string;
}

// 保存数据接口
export interface SaveData {
  projectId: string;
  [key: string]: any;
}

// 项目数据接口
export interface ProjectData {
  chargeType: string;
  burstSpeed: string;
  diameter: string;
}

// 计算API接口
export interface CalculateApi {
  saveProject(data: ProjectData): Promise<ApiResponse<string>>;
  getProject(projectId: string): Promise<ApiResponse<ProjectData>>;
  // 其他方法...
}

// 钻孔状态接口
export interface DrillingState {
  diameter: string;
  advance: string;
  radio: string;
  density: string;
  burstSpeed: string;
  offsetX: string;
  offsetY: string;
  updateDrilling: (field: keyof Omit<DrillingState, 'updateDrilling' | 'updateMultipleDrillingFields' | 'resetDrilling'>, value: string) => void;
  updateMultipleDrillingFields: (fields: Partial<DrillingState>) => void;
  resetDrilling: () => void;
}

// 掏槽状态接口
export interface CuttingState {
  cuttingDc: string;//掏槽孔深  
  cuttingNum: string;//掏槽孔数
  cuttingRow: string;//掏槽孔排距
  cuttingN: string;//掏槽孔排数
  emptyCuttingDc: string;//空孔深
  emptyHoles: string;//空孔数
  radio1: string;//是否添加中心解炮
  adjustFactor: string;//复式掏槽
  radio2: string;
  FSTC: string;//中心解炮
  FSTC_depth: string;//解炮孔深
  duplexLength: string;//解炮孔深
  radio3: string;
  machineLength: string;//凿岩台车臂长
  minAngle: string;//最小角度
  firstAngle: string;//第一排角度
  radio4: string;
  updateCutting: (field: keyof Omit<CuttingState, 'updateCutting' | 'updateMultipleCuttingFields' | 'resetCutting'>, value: string) => void;
  updateMultipleCuttingFields: (fields: Partial<CuttingState>) => void;
  resetCutting: () => void;
}

// 周边状态接口
export interface SurroundingState {
  surDc: string;
  heterodyneAngle: string;
  surHoleSpacing: string;
  blastThick: string;
  updateSurrounding: (field: keyof Omit<SurroundingState, 'updateSurrounding' | 'updateMultipleSurroundingFields' | 'resetSurrounding'>, value: string) => void;
  updateMultipleSurroundingFields: (fields: Partial<SurroundingState>) => void;
  resetSurrounding: () => void;
}

// 辅助状态接口
export interface AuxiliaryState {
  auxDc: string;
  ratioRow: string;//辅助孔排距系数
  ratioSpacing: string;//辅助孔间距系数
  updateAuxiliary: (field: keyof Omit<AuxiliaryState, 'updateAuxiliary' | 'updateMultipleAuxiliaryFields' | 'resetAuxiliary'>, value: string) => void;
  updateMultipleAuxiliaryFields: (fields: Partial<AuxiliaryState>) => void;
  resetAuxiliary: () => void;
}

// 孔数据状态接口
export interface HoleDataState {
  holeData: HoleData[];
  showTable: boolean;
  holeArrangement: any[];
  addHole: (newHole?: Partial<Omit<HoleData, 'id'>>) => void;
  updateHole: (id: string, field: keyof Omit<HoleData, 'id'>, value: number) => void;
  deleteHole: (id: string) => void;
  clearHoles: () => void;
  setShowTable: (show: boolean) => void;
  updateHoleArrangement: (arrangement: any[]) => void;
  getHoleArrangement: () => any[];
}

// 额外的类型和接口

// 垂直步骤指示器属性接口
export interface VerticalStepIndicatorProps {
  number: number;
  isActive: boolean;
  isCompleted: boolean;
  isHovered: boolean;
  isLastStep: boolean;
}

// 头部属性接口
export interface HeaderProps {
  setIsSidebarOpen: (open: boolean) => void;
}

// 工作流容器属性接口
export interface WorkflowContainerProps {
  children: React.ReactNode;
}

// 掏槽部分属性接口
export interface CuttingSectionProps {
  setTableData?: (data: HoleData[]) => void;
}

// 表格组件属性
export interface TableComponentProps {
  // 表格组件的属性如有需要
}
