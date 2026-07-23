import { create } from "zustand"
import type {
  ModelCutBounds,
  ModelCutPoint,
  ModelCutProjection,
  ModelCutResult,
  ModelCutUploadData,
} from "~/utils/modelCutClient"

type RequestStatus = "idle" | "loading" | "success" | "error"

interface ModelCutState {
  projectEnabled: boolean
  uploadStatus: RequestStatus
  cutStatus: RequestStatus
  cloudId: string | null
  filename: string | null
  pointCount: number
  sampleCount: number
  bounds: ModelCutBounds | null
  projection: ModelCutProjection | null
  sample: ModelCutPoint[]
  selectedPoints: ModelCutPoint[]
  isSelecting: boolean
  alphaScale: number
  smoothIterations: number
  maxEdgeFactor: number
  result: ModelCutResult | null
  error: string | null
  setProjectEnabled: (enabled: boolean) => void
  beginUpload: () => void
  completeUpload: (data: ModelCutUploadData) => void
  failUpload: (message: string) => void
  setSelecting: (selecting: boolean) => void
  addPoint: (point: ModelCutPoint) => void
  undoPoint: () => void
  clearPoints: () => void
  setParameters: (params: Partial<Pick<ModelCutState, "alphaScale" | "smoothIterations" | "maxEdgeFactor">>) => void
  beginCut: () => void
  completeCut: (result: ModelCutResult) => void
  failCut: (message: string) => void
  clearResult: () => void
  reset: () => void
}

const initialState = {
  projectEnabled: false,
  uploadStatus: "idle" as RequestStatus,
  cutStatus: "idle" as RequestStatus,
  cloudId: null as string | null,
  filename: null as string | null,
  pointCount: 0,
  sampleCount: 0,
  bounds: null as ModelCutBounds | null,
  projection: null as ModelCutProjection | null,
  sample: [] as ModelCutPoint[],
  selectedPoints: [] as ModelCutPoint[],
  isSelecting: false,
  alphaScale: 4,
  smoothIterations: 0,
  maxEdgeFactor: 5,
  result: null as ModelCutResult | null,
  error: null as string | null,
}

export const useModelCutStore = create<ModelCutState>((set) => ({
  ...initialState,
  setProjectEnabled: (enabled) => set({ projectEnabled: enabled }),
  beginUpload: () => set({
    uploadStatus: "loading",
    cutStatus: "idle",
    cloudId: null,
    filename: null,
    pointCount: 0,
    sampleCount: 0,
    bounds: null,
    projection: null,
    sample: [],
    selectedPoints: [],
    isSelecting: false,
    result: null,
    error: null,
  }),
  completeUpload: (data) => set({
    uploadStatus: "success",
    cloudId: data.cloudId,
    filename: data.filename,
    pointCount: data.pointCount,
    sampleCount: data.sampleCount,
    bounds: data.bounds,
    projection: data.projection,
    sample: data.sample,
    error: null,
  }),
  failUpload: (message) => set({ uploadStatus: "error", error: message, isSelecting: false }),
  setSelecting: (selecting) => set({ isSelecting: selecting }),
  addPoint: (point) => set((state) => ({ selectedPoints: [...state.selectedPoints, point] })),
  undoPoint: () => set((state) => ({ selectedPoints: state.selectedPoints.slice(0, -1) })),
  clearPoints: () => set({ selectedPoints: [] }),
  setParameters: (params) => set(params),
  beginCut: () => set({ cutStatus: "loading", isSelecting: false, error: null }),
  completeCut: (result) => set({ cutStatus: "success", result, error: null }),
  failCut: (message) => set({ cutStatus: "error", error: message }),
  clearResult: () => set({ cutStatus: "idle", result: null, error: null }),
  reset: () => set({ ...initialState }),
}))
