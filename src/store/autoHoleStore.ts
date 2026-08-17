import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type BlastDesignParamKey =
  | 'holeSpacing'
  | 'rowSpacing'
  | 'holeDepth'
  | 'extraDepth'
  | 'chargingFactor'
  | 'stemmingLength'
  | 'linearChargeDensity'

export type BlastDesignParamGroupKey = 'mainBlastParams' | 'presplitParams' | 'bufferParams'
export type AutoHoleMethod = 'row' | 'adaptive' | null
export type AdaptiveHoleType = 'rectangular' | 'plum' | null

export interface RecommendedDesignValue {
  recommended: number | string | null
  design: number | string | null
}

export type BlastDesignParamGroup = Partial<Record<BlastDesignParamKey, RecommendedDesignValue>>

export interface BlastDesignParamsState {
  mainBlastParams: BlastDesignParamGroup
  presplitParams: BlastDesignParamGroup
  bufferParams: BlastDesignParamGroup
}

const createEmptyParam = (): RecommendedDesignValue => ({
  recommended: null,
  design: null,
})

export const createEmptyBlastDesignParams = (): BlastDesignParamsState => ({
  mainBlastParams: {
    holeSpacing: createEmptyParam(),
    rowSpacing: createEmptyParam(),
    holeDepth: createEmptyParam(),
    extraDepth: createEmptyParam(),
    chargingFactor: createEmptyParam(),
    stemmingLength: createEmptyParam(),
  },
  presplitParams: {
    holeSpacing: createEmptyParam(),
    rowSpacing: createEmptyParam(),
    holeDepth: createEmptyParam(),
    extraDepth: createEmptyParam(),
    stemmingLength: createEmptyParam(),
    linearChargeDensity: createEmptyParam(),
  },
  bufferParams: {
    holeSpacing: createEmptyParam(),
    rowSpacing: createEmptyParam(),
    holeDepth: createEmptyParam(),
    extraDepth: createEmptyParam(),
    stemmingLength: createEmptyParam(),
    chargingFactor: createEmptyParam(),
    linearChargeDensity: createEmptyParam(),
  },
})

const normalizeCalculateGroup = (
  currentGroup: BlastDesignParamGroup,
  incomingGroup: Record<string, unknown> | null | undefined,
  templateGroup: BlastDesignParamGroup
): BlastDesignParamGroup => {
  const next: BlastDesignParamGroup = {}
  for (const key of Object.keys(templateGroup) as BlastDesignParamKey[]) {
    const value =
      incomingGroup?.[key] ??
      currentGroup[key]?.recommended ??
      null
    next[key] = {
      recommended: value as number | string | null,
      design: value as number | string | null,
    }
  }
  return next
}

export const pickDesignBlastParams = (params: BlastDesignParamsState) => ({
  mainBlastParams: Object.fromEntries(
    Object.entries(params.mainBlastParams).map(([key, value]) => [key, value?.design ?? null])
  ),
  presplitParams: Object.fromEntries(
    Object.entries(params.presplitParams).map(([key, value]) => [key, value?.design ?? null])
  ),
  bufferParams: Object.fromEntries(
    Object.entries(params.bufferParams).map(([key, value]) => [key, value?.design ?? null])
  ),
})

interface AutoHoleStore {
  // 数据状态
  result: string | null
  designParams: BlastDesignParamsState

  // 布孔方式和参数
  holeMethod: AutoHoleMethod
  adaptiveType: AdaptiveHoleType
  rowCount: number
  toleranceThreshold: number
  adjustmentThreshold: number
  useThrowDirection: boolean
  throwDirection: number

  // 设置方法
  setResult: (result: string | null) => void
  setRecommendedDesignParams: (params: Partial<Record<BlastDesignParamGroupKey, Record<string, unknown>>>) => void
  updateDesignParam: (
    groupKey: BlastDesignParamGroupKey,
    paramKey: BlastDesignParamKey,
    value: number | string | null
  ) => void
  setHoleMethod: (method: AutoHoleMethod) => void
  setAdaptiveType: (type: AdaptiveHoleType) => void
  setRowCount: (count: number) => void
  setToleranceThreshold: (threshold: number) => void
  setAdjustmentThreshold: (threshold: number) => void
  setUseThrowDirection: (enabled: boolean) => void
  setThrowDirection: (direction: number) => void

  // 重置方法
  resetState: () => void
}

export const useAutoHoleStore = create<AutoHoleStore>()(
  persist(
    (set) => ({
      // 初始状态
      result: null,
      designParams: createEmptyBlastDesignParams(),
      holeMethod: 'adaptive',
      adaptiveType: 'rectangular',
      rowCount: 0,
      toleranceThreshold: 0.1,
      adjustmentThreshold: 0,
      useThrowDirection: false,
      throwDirection: 0,

      // 设置方法
      setResult: (result) => set({ result }),
      setRecommendedDesignParams: (params) => set((state) => ({
        designParams: (() => {
          const template = createEmptyBlastDesignParams()
          return {
            mainBlastParams: normalizeCalculateGroup(
              state.designParams.mainBlastParams,
              params.mainBlastParams,
              template.mainBlastParams
            ),
            presplitParams: normalizeCalculateGroup(
              state.designParams.presplitParams,
              params.presplitParams,
              template.presplitParams
            ),
            bufferParams: normalizeCalculateGroup(
              state.designParams.bufferParams,
              params.bufferParams,
              template.bufferParams
            ),
          }
        })(),
      })),
      updateDesignParam: (groupKey, paramKey, value) => set((state) => ({
        designParams: {
          ...state.designParams,
          [groupKey]: {
            ...state.designParams[groupKey],
            [paramKey]: {
              recommended: state.designParams[groupKey][paramKey]?.recommended ?? null,
              design: value,
            },
          },
        },
      })),
      setHoleMethod: (method) => set({ holeMethod: method }),
      setAdaptiveType: (type) => set({ adaptiveType: type }),
      setRowCount: (count) => set({ rowCount: count }),
      setToleranceThreshold: (threshold) => set({ toleranceThreshold: threshold }),
      setAdjustmentThreshold: (threshold) => set({ adjustmentThreshold: threshold }),
      setUseThrowDirection: (enabled) => set({ useThrowDirection: enabled }),
      setThrowDirection: (direction) => set({ throwDirection: direction }),

      // 重置方法
      resetState: () => set({
        result: null,
        designParams: createEmptyBlastDesignParams(),
        holeMethod: 'adaptive',
        adaptiveType: 'rectangular',
        rowCount: 0,
        toleranceThreshold: 0.1,
        adjustmentThreshold: 0,
        useThrowDirection: false,
        throwDirection: 0,
      })
    }),
    {
      name: 'auto-hole-storage',
      getStorage: () => sessionStorage,
      version: 3,
      migrate: (persistedState, _version) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return persistedState as AutoHoleStore
        }

        return {
          ...(persistedState as Partial<AutoHoleStore>),
          holeMethod: 'adaptive',
          adaptiveType:
            (persistedState as Partial<AutoHoleStore>).adaptiveType === 'plum'
              ? 'plum'
              : 'rectangular',
          useThrowDirection: Boolean((persistedState as Partial<AutoHoleStore>).useThrowDirection),
          throwDirection: Number.isFinite(Number((persistedState as Partial<AutoHoleStore>).throwDirection))
            ? Number((persistedState as Partial<AutoHoleStore>).throwDirection)
            : 0,
        }
      }
    }
  )
)
