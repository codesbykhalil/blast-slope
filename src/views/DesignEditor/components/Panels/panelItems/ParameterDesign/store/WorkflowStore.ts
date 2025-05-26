import { create } from 'zustand';
import { WorkflowState } from '../types';

// 创建工作流状态管理
const useWorkflowStore = create<WorkflowState>((set) => ({
  activeStep: 1,
  completedSteps: [],
  hoveredStep: null,
  setActiveStep: (step) => set({ activeStep: step }),
  setCompletedSteps: (steps) => set({ completedSteps: steps }),
  addCompletedStep: (step) => set((state) => {
    const newCompletedSteps = state.completedSteps.includes(step) 
      ? state.completedSteps 
      : [...state.completedSteps, step];
    return { 
      completedSteps: newCompletedSteps,
      // 如果是最后一步完成，清除激活状态
      activeStep: step === 4 ? 0 : state.activeStep 
    };
  }),
  setHoveredStep: (step) => set({ hoveredStep: step }),
}));

export default useWorkflowStore;
