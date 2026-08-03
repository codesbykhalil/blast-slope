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
export type PerimeterHoleKey = 'diameter' | 'chargeDiameter' | 'overDepthCoefficient' | 'type'
export type BufferHoleKey = 'diameter' | 'chargeDiameter' | 'overDepthCoefficient'

export interface SiteConditionParams {
  stepHeight: string
  explosive: Record<ExplosiveKey, string>
  mainHole: Record<MainHoleKey, string>
  perimeterHole: Record<PerimeterHoleKey, string>
  bufferHole: Record<BufferHoleKey, string>
}

export const initialSiteConditionParams: SiteConditionParams = {
  stepHeight: '1.5',
  explosive: {
    type: 'emulsion',
    density: '1100',
    velocity: '4100',
    heat: '3200',
  },
  mainHole: {
    diameter: '90',
    chargeDiameter: '70',
    densityCoefficient: '1.25',
    drillingAngle: '90',
    unitConsumption: '',
    throwStrengthType: 'standard',
  },
  perimeterHole: {
    diameter: '90',
    chargeDiameter: '50',
    overDepthCoefficient: '0.15',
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
    type: '',
  },
  bufferHole: {
    diameter: '',
    chargeDiameter: '',
    overDepthCoefficient: '',
  },
}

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
    }
  )
)
