import { create } from 'zustand';
import { nanoid } from 'nanoid';
import { HoleDataState, HoleData } from '../types';
import { initialHoleDataState } from './InitialStates';

// 创建孔数据状态管理
const useHoleDataStore = create<HoleDataState>((set, get) => ({
  ...initialHoleDataState,
  addHole: (newHole = {}) => set((state) => ({ 
    holeData: [
      ...state.holeData, 
      { 
        id: nanoid(), 
        x1: newHole.x1 || 0, 
        y1: newHole.y1 || 0, 
        x2: newHole.x2 || 0, 
        y2: newHole.y2 || 0 
      } 
    ] 
  })),
  updateHole: (id, field, value) => set((state) => ({
    holeData: state.holeData.map(hole => 
      hole.id === id ? { ...hole, [field]: value } : hole
    )
  })),
  deleteHole: (id) => set((state) => ({
    holeData: state.holeData.filter(hole => hole.id !== id)
  })),
  clearHoles: () => set({ holeData: [] }),
  setShowTable: (show) => set({ showTable: show }),
  // 更新孔排列表
  updateHoleArrangement: (arrangement) => set({ holeArrangement: arrangement }),
  // 获取孔排列表
  getHoleArrangement: () => get().holeArrangement
}));

export default useHoleDataStore;
