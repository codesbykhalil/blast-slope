import { create } from 'zustand'
import { SaveProjectMessage } from '../types'
import { initialProjectState } from './InitialStates'

interface ParameterDesignStoreState {
  saveProjectMessage: SaveProjectMessage
  setSaveProjectMessage: (msg: SaveProjectMessage) => void
}

export const useParameterDesignStore = create<ParameterDesignStoreState>()(
  (set) => ({
    saveProjectMessage: initialProjectState,
    setSaveProjectMessage: (msg) => set({ saveProjectMessage: msg }),
  })
) 