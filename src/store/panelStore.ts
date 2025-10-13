import { create } from 'zustand'

interface PanelState {
  predictionPanel: string | null
  networkOrderChart: boolean
  taiJiaModal: boolean
  setPredictionPanel: (panel: string | null) => void
  setNetworkOrderChart: (show: boolean) => void
  setTaiJiaModal: (show: boolean) => void
  closeAllPanels: () => void
}

export const usePanelStore = create<PanelState>((set) => ({
  predictionPanel: null,
  networkOrderChart: false,
  taiJiaModal: false,
  setPredictionPanel: (panel) => set({ predictionPanel: panel }),
  setNetworkOrderChart: (show) => set({ networkOrderChart: show }),
  setTaiJiaModal: (show) => set({ taiJiaModal: show }),
  closeAllPanels: () => set({ predictionPanel: null, networkOrderChart: false, taiJiaModal: false })
})) 