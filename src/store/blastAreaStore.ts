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

export const DEFAULT_BENCH_HEIGHT_METERS = 5;

type ManualBoundaryTypeValue = 'FREE_FACE' | 'VARIABLE' | 'PERMANENT' | '-';
export type BlastAreaPlaneSegmentType = 'FREE_FACE' | 'VARIABLE' | 'PERMANENT';

interface ManualBoundaryRow {
  id: number;
  controlPoint: number;
  x: string;
  y: string;
  z: string;
  boundaryLine: string;
  boundaryType: ManualBoundaryTypeValue;
  source?: 'manual' | 'recognized_crest_start' | 'recognized_crest_end';
}

type ManualBoundaryRowsAction =
  | ManualBoundaryRow[]
  | ((prev: ManualBoundaryRow[]) => ManualBoundaryRow[]);

export interface BlastAreaPlanePoint {
  id: number;
  x: number;
  y: number;
  z?: number;
  boundaryType?: BlastAreaPlaneSegmentType;
}

export interface BlastAreaPlaneHole {
  seq: number;
  x: number;
  y: number;
  z?: number;
}

export interface BlastAreaPlaneGeometry {
  offsetPolygon: Array<{ x: number; y: number }>;
  cutSegments: Array<[{ x: number; y: number }, { x: number; y: number }]>;
  contourPoints: Array<{ x: number; y: number }>;
}

export interface BlastAreaPlaneData {
  points: BlastAreaPlanePoint[];
  segmentTypes: BlastAreaPlaneSegmentType[];
  holes: BlastAreaPlaneHole[];
  highlightedHoleSeq: number | null;
  geometry?: BlastAreaPlaneGeometry | null;
}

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
  blastAreaPlaneData: BlastAreaPlaneData | null;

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
  setParamValues: (params: Partial<BlastParams> | Record<string, unknown>) => void;
  setBlastAreaDrawEnabled: (enabled: boolean) => void;
  setSlopeDrawEnabled: (enabled: boolean) => void;
  setBoundaryConfig: (payload: {
    signature: string;
    segmentTypes: Array<'FREE_FACE' | 'VARIABLE' | 'PERMANENT'>;
  }) => void;
  setManualBoundaryRows: (action: ManualBoundaryRowsAction) => void;
  setBlastAreaPlaneOpen: (open: boolean) => void;
  setBlastAreaPlaneAvailable: (available: boolean) => void;
  setBlastAreaPlaneData: (data: BlastAreaPlaneData | null) => void;
  setBlastAreaPlaneHoles: (holes: BlastAreaPlaneHole[], highlightedHoleSeq?: number | null) => void;
  setBlastAreaPlaneHighlightedHole: (seq: number | null) => void;
  setBlastAreaPlaneSegmentType: (index: number, segmentType: BlastAreaPlaneSegmentType) => void;
  setBlastAreaPlaneGeometry: (geometry: BlastAreaPlaneGeometry | null) => void;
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
  superDepth: '0.15',
  slopeAngle: '',
  benchHeight: String(DEFAULT_BENCH_HEIGHT_METERS),
  holeSpacing: '',
  rowSpacing: '',
  minResistanceLine: '',
  unitConsumption: ''
};

const normalizeParamValues = (params: Partial<BlastParams> | Record<string, unknown>): BlastParams => {
  const rawParams = params as Record<string, unknown>
  const getParamValue = (camelKey: keyof BlastParams, snakeKey: string) => {
    const value = rawParams[camelKey] ?? rawParams[snakeKey]
    return value === undefined || value === null ? undefined : String(value)
  }

  return {
    ...defaultParamValues,
    ...params,
    superDepth: getParamValue('superDepth', 'super_depth') ?? defaultParamValues.superDepth,
    slopeAngle: getParamValue('slopeAngle', 'slope_angle') ?? defaultParamValues.slopeAngle,
    benchHeight: getParamValue('benchHeight', 'bench_height') ?? defaultParamValues.benchHeight,
    holeSpacing: getParamValue('holeSpacing', 'hole_spacing') ?? defaultParamValues.holeSpacing,
    rowSpacing: getParamValue('rowSpacing', 'row_spacing') ?? defaultParamValues.rowSpacing,
    minResistanceLine: getParamValue('minResistanceLine', 'min_resistance_line') ?? defaultParamValues.minResistanceLine,
    unitConsumption: getParamValue('unitConsumption', 'unit_consumption') ?? defaultParamValues.unitConsumption,
  }
};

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
      blastAreaPlaneData: null,
      blastBoundaryLoopSignature: '',
      blastBoundaryLoopSlopeTopPoints: [],
      blastBoundaryLoopUpperBoundaryPoints: [],
      
      setCoordTableData: (data) => set({ coordTableData: data }),
      setSlopeTopData: (data) => set({ slopeTopData: data }),
      setSlopeBottomData: (data) => set({ slopeBottomData: data }),
      setUpperBoundaryData: (data) => set({ upperBoundaryData: data }),
      setLowerBoundaryData: (data) => set({ lowerBoundaryData: data }),
      setParamValues: (params) => {
        set((state) => {
          const normalized = normalizeParamValues({
            ...state.paramValues,
            ...params,
          })
          console.info('[blastAreaStore] setParamValues', {
            raw: params,
            previous: state.paramValues,
            normalized,
            hasHoleSpacing: normalized.holeSpacing !== '',
            hasRowSpacing: normalized.rowSpacing !== '',
          })
          return { paramValues: normalized }
        })
      },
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
      setBlastAreaPlaneData: (data) => set({ blastAreaPlaneData: data }),
      setBlastAreaPlaneHoles: (holes, highlightedHoleSeq = null) =>
        set((state) => ({
          blastAreaPlaneData: state.blastAreaPlaneData
            ? {
                ...state.blastAreaPlaneData,
                holes: [...holes],
                highlightedHoleSeq,
              }
            : null,
        })),
      setBlastAreaPlaneHighlightedHole: (seq) =>
        set((state) => ({
          blastAreaPlaneData: state.blastAreaPlaneData
            ? {
                ...state.blastAreaPlaneData,
                highlightedHoleSeq: seq,
              }
            : null,
        })),
      setBlastAreaPlaneGeometry: (geometry) =>
        set((state) => ({
          blastAreaPlaneData: state.blastAreaPlaneData
            ? {
                ...state.blastAreaPlaneData,
                geometry,
              }
            : null,
        })),
      setBlastAreaPlaneSegmentType: (index, segmentType) =>
        set((state) => {
          const planeData = state.blastAreaPlaneData;
          if (!planeData || index < 0 || index >= planeData.points.length) return {};

          const nextSegmentTypes: BlastAreaPlaneSegmentType[] = Array.from(
            { length: planeData.points.length },
            (_, typeIndex) =>
              planeData.segmentTypes[typeIndex] ||
              planeData.points[typeIndex]?.boundaryType ||
              'VARIABLE'
          );
          nextSegmentTypes[index] = segmentType;

          let validSegmentIndex = -1;
          const nextManualBoundaryRows = state.manualBoundaryRows.map((row) => {
            const xText = String(row.x ?? '').trim();
            const yText = String(row.y ?? '').trim();
            const hasCoordinates =
              xText !== '' && yText !== '' && Number.isFinite(Number(xText)) && Number.isFinite(Number(yText));
            if (!hasCoordinates) return row;
            validSegmentIndex += 1;
            return validSegmentIndex === index ? { ...row, boundaryType: segmentType } : row;
          });

          return {
            blastAreaPlaneData: {
              ...planeData,
              points: planeData.points.map((point, pointIndex) =>
                pointIndex === index ? { ...point, boundaryType: segmentType } : point
              ),
              segmentTypes: nextSegmentTypes,
            },
            boundarySegmentTypes: nextSegmentTypes,
            manualBoundaryRows: nextManualBoundaryRows,
          };
        }),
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
        blastAreaPlaneData: null,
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
        const merged = {
          ...currentState,
          ...persisted,
        };
        if (!merged.blastAreaPlaneData) {
          merged.blastAreaPlaneOpen = false;
          merged.blastAreaPlaneAvailable = false;
        }
        return merged;
      },
    }
  )
);
