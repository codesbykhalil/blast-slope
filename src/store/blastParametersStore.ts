import { create } from 'zustand';

interface BlastParameters {
  free_surface: number[];
  explosion_boundary: number[][];
  hole_spacing: number;
  row_spacing: number;
  front_row_burden: number;
  R: number;
  directions: number[];
  tau: number;
  theta: number;
  grid_size: number[];
  length: number;
  vertices: number[][];
}

interface BlastParametersStore {
  parameters: BlastParameters;
  setParameters: (parameters: BlastParameters) => void;
  updateParameter: <K extends keyof BlastParameters>(key: K, value: BlastParameters[K]) => void;
}

const defaultParameters: BlastParameters = {
  free_surface: [0, 10],
  explosion_boundary: [[10, 0]],
  hole_spacing: 10,
  row_spacing: 10,
  front_row_burden: 5,
  R: 0,
  directions: [1, 1],
  tau: 0.3,
  theta: 15,
  grid_size: [8, 16],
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