import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SafetyCheckState {
  protectionDistance: string; // 保护对象距震源距离(m)
  allowedVelocity: string; // 允许安全振动速度(cm/s)
  minWarningDistance: string; // 最小警戒距离(m)
  
  setProtectionDistance: (value: string) => void;
  setAllowedVelocity: (value: string) => void;
  setMinWarningDistance: (value: string) => void;
  resetState: () => void;
}

const initialState = {
  protectionDistance: '',
  allowedVelocity: '',
  minWarningDistance: '',
};

export const useSafetyCheckStore = create<SafetyCheckState>()(
  persist(
    (set) => ({
      ...initialState,
      
      setProtectionDistance: (value: string) => set({ protectionDistance: value }),
      setAllowedVelocity: (value: string) => set({ allowedVelocity: value }),
      setMinWarningDistance: (value: string) => set({ minWarningDistance: value }),
      resetState: () => set(initialState),
    }),
    {
      name: 'safety-check-storage',
    }
  )
);
