import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ExplosiveKey = 'type' | 'density' | 'velocity' | 'heat'
export type MainHoleKey =
  | 'diameter'
  | 'chargeDiameter'
  | 'densityCoefficient'
  | 'drillingAngle'
  | 'unitConsumption'
  | 'throwStrengthType'
export type PerimeterHoleKey = 'diameter' | 'chargeDiameter' | 'overDepthCoefficient' | 'slopeAngle' | 'type'
export type BufferHoleKey = 'diameter' | 'chargeDiameter' | 'overDepthCoefficient'

export interface SiteConditionParams {
  stepHeight: string
  explosive: Record<ExplosiveKey, string>
  mainHole: Record<MainHoleKey, string>
  perimeterHole: Record<PerimeterHoleKey, string>
  bufferHole: Record<BufferHoleKey, string>
}

export const explosiveDefaultsByType: Record<string, Pick<SiteConditionParams['explosive'], 'density' | 'velocity' | 'heat'>> = {
  emulsion: {
    density: '1150',
    velocity: '4500',
    heat: '3200',
  },
  anfo: {
    density: '900',
    velocity: '3200',
    heat: '3800',
  },
  exanfo: {
    density: '920',
    velocity: '3500',
    heat: '3600',
  },
}

export const initialSiteConditionParams: SiteConditionParams = {
  stepHeight: '15',
  explosive: {
    type: 'emulsion',
    ...explosiveDefaultsByType.emulsion,
  },
  mainHole: {
    diameter: '90',
    chargeDiameter: '90',
    densityCoefficient: '1.25',
    drillingAngle: '90',
    unitConsumption: '',
    throwStrengthType: 'standard',
  },
  perimeterHole: {
    diameter: '90',
    chargeDiameter: '50',
    overDepthCoefficient: '0.15',
    slopeAngle: '30',
    type: 'presplit',
  },
  bufferHole: {
    diameter: '90',
    chargeDiameter: '50',
    overDepthCoefficient: '0.1',
  },
}

export const emptySiteConditionParams: SiteConditionParams = {
  stepHeight: '',
  explosive: {
    type: '',
    density: '',
    velocity: '',
    heat: '',
  },
  mainHole: {
    diameter: '',
    chargeDiameter: '',
    densityCoefficient: '',
    drillingAngle: '',
    unitConsumption: '',
    throwStrengthType: '',
  },
  perimeterHole: {
    diameter: '',
    chargeDiameter: '',
    overDepthCoefficient: '',
    slopeAngle: '',
    type: '',
  },
  bufferHole: {
    diameter: '',
    chargeDiameter: '',
    overDepthCoefficient: '',
  },
}

const normalizeParams = (
  params: Partial<SiteConditionParams> | undefined,
  fallback: SiteConditionParams = initialSiteConditionParams
): SiteConditionParams => ({
  stepHeight: params?.stepHeight ?? fallback.stepHeight,
  explosive: {
    ...fallback.explosive,
    ...params?.explosive,
  },
  mainHole: {
    ...fallback.mainHole,
    ...params?.mainHole,
  },
  perimeterHole: {
    ...fallback.perimeterHole,
    ...params?.perimeterHole,
  },
  bufferHole: {
    ...fallback.bufferHole,
    ...params?.bufferHole,
  },
})

const cloneParams = (params: SiteConditionParams): SiteConditionParams => ({
  stepHeight: params.stepHeight,
  explosive: { ...params.explosive },
  mainHole: { ...params.mainHole },
  perimeterHole: { ...params.perimeterHole },
  bufferHole: { ...params.bufferHole },
})

interface SiteConditionStore {
  params: SiteConditionParams
  calculationText: string
  setCalculationText: (text: string) => void
  setStepHeight: (stepHeight: string) => void
  setExplosive: (explosive: SiteConditionParams['explosive']) => void
  setMainHole: (mainHole: SiteConditionParams['mainHole']) => void
  setPerimeterHole: (perimeterHole: SiteConditionParams['perimeterHole']) => void
  setBufferHole: (bufferHole: SiteConditionParams['bufferHole']) => void
  resetState: () => void
}

export const useSiteConditionStore = create<SiteConditionStore>()(
  persist(
    (set) => ({
      params: cloneParams(initialSiteConditionParams),
      calculationText: '',
      setCalculationText: (text) => set({ calculationText: text }),
      setStepHeight: (stepHeight) =>
        set((state) => ({
          params: {
            ...state.params,
            stepHeight,
          },
        })),
      setExplosive: (explosive) =>
        set((state) => ({
          params: {
            ...state.params,
            explosive: { ...explosive },
          },
        })),
      setMainHole: (mainHole) =>
        set((state) => ({
          params: {
            ...state.params,
            mainHole: { ...mainHole },
          },
        })),
      setPerimeterHole: (perimeterHole) =>
        set((state) => ({
          params: {
            ...state.params,
            perimeterHole: { ...perimeterHole },
          },
        })),
      setBufferHole: (bufferHole) =>
        set((state) => ({
          params: {
            ...state.params,
            bufferHole: { ...bufferHole },
          },
        })),
      resetState: () =>
        set({
          params: cloneParams(emptySiteConditionParams),
          calculationText: '',
        }),
    }),
    {
      name: 'site-condition-storage',
      getStorage: () => sessionStorage,
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<SiteConditionStore> | undefined

        return {
          ...currentState,
          ...persisted,
          params: normalizeParams(persisted?.params, currentState.params),
        }
      },
    }
  )
)
