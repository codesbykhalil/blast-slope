import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// 坐标点数据类型
interface CoordPoint {
  id: number;
  x: number;
  y: number;
}

// 带z坐标的点数据类型（用于边界线）
interface CoordPoint3D {
  id: number;
  x: number;
  y: number;
  z: number;
}

// 爆区参数类型
interface BlastParams {
  superDepth: string;
  slopeAngle: string;
  benchHeight: string; // 台阶高度
  holeSpacing: string; // 孔距
  rowSpacing: string; // 排距
  minResistanceLine: string; // 最小抵抗线
  unitConsumption: string; // 单耗
}

type ManualBoundaryTypeValue = 'FREE_FACE' | 'VARIABLE' | 'PERMANENT' | '-';

interface ManualBoundaryRow {
  id: number;
  controlPoint: number;
  x: string;
  y: string;
  z: string;
  boundaryLine: string;
  boundaryType: ManualBoundaryTypeValue;
}

type ManualBoundaryRowsAction =
  | ManualBoundaryRow[]
  | ((prev: ManualBoundaryRow[]) => ManualBoundaryRow[]);

interface BlastAreaState {
  // 框选爆区坐标数据
  coordTableData: CoordPoint[];
  // 手动选择的坡顶点数据
  slopeTopData: CoordPoint[];
  // 手动选择的坡脚点数据
  slopeBottomData: CoordPoint[];
  // 后端识别的坡顶边界线数据（边坡边缘）
  upperBoundaryData: CoordPoint3D[];
  // 后端识别的坡脚边界线数据（边坡边缘）
  lowerBoundaryData: CoordPoint3D[];
  // 爆区参数
  paramValues: BlastParams;
  // 按钮激活状态
  blastAreaDrawEnabled: boolean;
  slopeDrawEnabled: boolean;
  // 边界选择模块持久化（按边界签名存储线段类型）
  boundaryConfigSignature: string;
  boundarySegmentTypes: Array<'FREE_FACE' | 'VARIABLE' | 'PERMANENT'>;
  manualBoundaryRows: ManualBoundaryRow[];
  blastAreaPlaneOpen: boolean;
  blastAreaPlaneAvailable: boolean;

  // 爆区边界图（弹窗）用于绘制/拾取的“闭环数据”，与 createBlastAreaClosedLoop 事件保持同源
  blastBoundaryLoopSignature: string;
  blastBoundaryLoopSlopeTopPoints: CoordPoint3D[];
  blastBoundaryLoopUpperBoundaryPoints: CoordPoint3D[];
  
  // 设置方法
  setCoordTableData: (data: CoordPoint[]) => void;
  setSlopeTopData: (data: CoordPoint[]) => void;
  setSlopeBottomData: (data: CoordPoint[]) => void;
  setUpperBoundaryData: (data: CoordPoint3D[]) => void;
  setLowerBoundaryData: (data: CoordPoint3D[]) => void;
  setParamValues: (params: Partial<BlastParams>) => void;
  setBlastAreaDrawEnabled: (enabled: boolean) => void;
  setSlopeDrawEnabled: (enabled: boolean) => void;
  setBoundaryConfig: (payload: {
    signature: string;
    segmentTypes: Array<'FREE_FACE' | 'VARIABLE' | 'PERMANENT'>;
  }) => void;
  setManualBoundaryRows: (action: ManualBoundaryRowsAction) => void;
  setBlastAreaPlaneOpen: (open: boolean) => void;
  setBlastAreaPlaneAvailable: (available: boolean) => void;
  setBlastBoundaryLoop: (payload: {
    signature: string;
    slopeTopPoints: CoordPoint3D[];
    upperBoundaryPoints: CoordPoint3D[];
  }) => void;

  setBlastBoundaryLoop: (payload: {
    signature: string;
    slopeTopPoints: CoordPoint3D[];
    upperBoundaryPoints: CoordPoint3D[];
  }) => void;
  
  // 重置方法
  resetState: () => void;
}

// 默认值
const defaultCoordTableData: CoordPoint[] = [
  { id: 1, x: 0, y: 0 },
  { id: 2, x: 100, y: 0 },
  { id: 3, x: 100, y: 50 },
  { id: 4, x: 0, y: 50 }
];

const defaultSlopeTopData: CoordPoint[] = [
  { id: 1, x: 0, y: 0 },
  { id: 2, x: 0, y: 0 }
];

const defaultSlopeBottomData: CoordPoint[] = [
  { id: 1, x: 0, y: 0 },
  { id: 2, x: 0, y: 0 }
];

const defaultUpperBoundaryData: CoordPoint3D[] = [
  { id: 3, x: 100, y: 50, z: 0 },
  { id: 4, x: 0, y: 50, z: 0 }
];
const defaultLowerBoundaryData: CoordPoint3D[] = [];

const defaultManualBoundaryRows: ManualBoundaryRow[] = [
  { id: 1, controlPoint: 1, x: '0', y: '0', z: '0', boundaryLine: '1-2', boundaryType: 'FREE_FACE' },
  { id: 2, controlPoint: 2, x: '100', y: '0', z: '0', boundaryLine: '2-3', boundaryType: 'VARIABLE' },
  { id: 3, controlPoint: 3, x: '100', y: '50', z: '0', boundaryLine: '3-4', boundaryType: 'PERMANENT' },
  { id: 4, controlPoint: 4, x: '0', y: '50', z: '0', boundaryLine: '4-1', boundaryType: 'VARIABLE' },
];

const defaultBoundaryConfigSignature = 'lg|4|4|2|2|t0:0,0|u0:100,50|uL:0,50';
const defaultBoundarySegmentTypes: Array<'FREE_FACE' | 'VARIABLE' | 'PERMANENT'> = [
  'FREE_FACE',
  'VARIABLE',
  'PERMANENT',
  'VARIABLE',
];

const defaultParamValues: BlastParams = {
  superDepth: '',
  slopeAngle: '',
  benchHeight: '',
  holeSpacing: '',
  rowSpacing: '',
  minResistanceLine: '',
  unitConsumption: ''
};

const normalizeParamValues = (params: Partial<BlastParams>): BlastParams => ({
  ...defaultParamValues,
  ...params
});

// 创建持久化的store
function isLegacyEmptyDefaultManualBoundaryRows(rows: unknown): boolean {
  if (!Array.isArray(rows) || rows.length !== 4) return false;
  return rows.every((row: any) => row?.x === '' && row?.y === '' && row?.z === '' && row?.boundaryType === '-');
}

export const useBlastAreaStore = create<BlastAreaState>()(
  persist(
    (set) => ({
      coordTableData: defaultCoordTableData,
      slopeTopData: defaultSlopeTopData,
      slopeBottomData: defaultSlopeBottomData,
      upperBoundaryData: defaultUpperBoundaryData,
      lowerBoundaryData: defaultLowerBoundaryData,
      paramValues: defaultParamValues,
      blastAreaDrawEnabled: false,
      slopeDrawEnabled: false,
      boundaryConfigSignature: defaultBoundaryConfigSignature,
      boundarySegmentTypes: defaultBoundarySegmentTypes,
      manualBoundaryRows: defaultManualBoundaryRows,
      blastAreaPlaneOpen: false,
      blastAreaPlaneAvailable: false,
      blastBoundaryLoopSignature: '',
      blastBoundaryLoopSlopeTopPoints: [],
      blastBoundaryLoopUpperBoundaryPoints: [],
      
      setCoordTableData: (data) => set({ coordTableData: data }),
      setSlopeTopData: (data) => set({ slopeTopData: data }),
      setSlopeBottomData: (data) => set({ slopeBottomData: data }),
      setUpperBoundaryData: (data) => set({ upperBoundaryData: data }),
      setLowerBoundaryData: (data) => set({ lowerBoundaryData: data }),
      setParamValues: (params) => set({ paramValues: normalizeParamValues(params) }),
      setBlastAreaDrawEnabled: (enabled) => set({ blastAreaDrawEnabled: enabled }),
      setSlopeDrawEnabled: (enabled) => set({ slopeDrawEnabled: enabled }),
      setBoundaryConfig: ({ signature, segmentTypes }) =>
        set({
          boundaryConfigSignature: signature,
          boundarySegmentTypes: [...segmentTypes],
        }),
      setManualBoundaryRows: (action) =>
        set((state) => ({
          manualBoundaryRows:
            typeof action === 'function'
              ? action(state.manualBoundaryRows)
              : action,
        })),
      setBlastAreaPlaneOpen: (open) => set({ blastAreaPlaneOpen: open }),
      setBlastAreaPlaneAvailable: (available) => set({ blastAreaPlaneAvailable: available }),
      setBlastBoundaryLoop: ({ signature, slopeTopPoints, upperBoundaryPoints }) =>
        set({
          blastBoundaryLoopSignature: signature,
          blastBoundaryLoopSlopeTopPoints: [...slopeTopPoints],
          blastBoundaryLoopUpperBoundaryPoints: [...upperBoundaryPoints],
        }),
      
      resetState: () => set({
        coordTableData: defaultCoordTableData,
        slopeTopData: defaultSlopeTopData,
        slopeBottomData: defaultSlopeBottomData,
        upperBoundaryData: defaultUpperBoundaryData,
        lowerBoundaryData: defaultLowerBoundaryData,
        paramValues: defaultParamValues,
        blastAreaDrawEnabled: false,
        slopeDrawEnabled: false,
        boundaryConfigSignature: defaultBoundaryConfigSignature,
        boundarySegmentTypes: defaultBoundarySegmentTypes,
        manualBoundaryRows: defaultManualBoundaryRows,
        blastAreaPlaneOpen: false,
        blastAreaPlaneAvailable: false,
        blastBoundaryLoopSignature: '',
        blastBoundaryLoopSlopeTopPoints: [],
        blastBoundaryLoopUpperBoundaryPoints: []
      })
    }),
    {
      name: 'blast-area-store-v2', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<BlastAreaState>) || {};
        if (isLegacyEmptyDefaultManualBoundaryRows(persisted.manualBoundaryRows)) {
          return currentState;
        }
        return {
          ...currentState,
          ...persisted,
        };
      },
    }
  )
);
