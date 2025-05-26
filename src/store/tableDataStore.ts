import { create } from 'zustand'

interface TableData {
  id: number
  x1: number
  y1: number
  x2: number
  y2: number
  radius: number
}

interface TableDataStore {
  tableData: TableData[]
  setTableData: (data: TableData[]) => void
  deleteRow: (id: number) => void
  addRow: (data: Omit<TableData, 'id'>) => void
}

const initialData: TableData[] = [
  { id: 1, x1: 8.5, y1: -0.65, x2: -4.1, y2: -0.65, radius: 0 },
  { id: 2, x1: -4.1, y1: -0.65, x2: -4.465, y2: 1.477, radius: 0 },
  { id: 3, x1: -4.465, y1: 1.477, x2: -3.688, y2: 5.213, radius: 6.6 },
  { id: 4, x1: -3.688, y1: 5.213, x2: 8.087, y2: 5.215, radius: 6.7 },
  { id: 5, x1: 8.087, y1: 5.215, x2: 8.784, y2: 0.928, radius: 6.6 },
  { id: 6, x1: 8.784, y1: 0.928, x2: 8.5, y2: -0.65, radius: 0 }
]

const useTableDataStore = create<TableDataStore>((set) => ({
  tableData: initialData,
  setTableData: (data) => set({ tableData: data }),
  deleteRow: (id) => set((state) => ({
    tableData: state.tableData.filter((row) => row.id !== id)
  })),
  addRow: (data) => set((state) => ({
    tableData: [...state.tableData, { ...data, id: state.tableData.length + 1 }]
  }))
}))

export default useTableDataStore