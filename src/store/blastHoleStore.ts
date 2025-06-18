import { create } from 'zustand'

// 在 BlastHole 接口中添加 holeType 字段
interface BlastHole {
  id: number
  x1: number
  y1: number
  z1: number
  x2: number
  y2: number
  z2: number
  holeType?: string; // 新增炮孔类型字段
}

interface BlastHoleState {
  blastHoles: BlastHole[]
  updateSource: string
  nextId: number
  addHole: (hole: Omit<BlastHole, 'id'>) => void
  deleteHole: (id: number) => void
  updateHole: (id: number, updates: Partial<BlastHole>) => void
  updateHoleWithSource: (id: number, updates: Partial<BlastHole>, source: string) => void
  setBlastHoles: (holes: BlastHole[]) => void
}

const useBlastHoleStore = create<BlastHoleState>((set) => ({
  blastHoles: [
    
  ],
  updateSource: '',
  nextId: 1,
  addHole: (hole) => set((state) => ({
    blastHoles: [...state.blastHoles, { ...hole, id: state.nextId }],
    nextId: state.nextId + 1,
    updateSource: 'input'
  })),
  deleteHole: (id) => set((state) => ({
    blastHoles: state.blastHoles.filter((hole) => hole.id !== id),
    updateSource: 'input'
  })),
  updateHole: (id, updates) => set((state) => ({
    blastHoles: state.blastHoles.map((hole) =>
      hole.id === id ? { ...hole, ...updates } : hole
    ),
    updateSource: 'input'
  })),
  updateHoleWithSource: (id, updates, source) => set((state) => ({
    blastHoles: state.blastHoles.map((hole) =>
      hole.id === id ? { ...hole, ...updates } : hole
    ),
    updateSource: source
  })),
  setBlastHoles: (holes) => set(() => ({
    blastHoles: holes,
    nextId: holes.length > 0 ? Math.max(...holes.map((h) => h.id)) + 1 : 1,
    updateSource: 'input'
  })),
}))

export default useBlastHoleStore
