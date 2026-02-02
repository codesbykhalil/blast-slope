import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UserState {
  isLoggedIn: boolean
  username: string  // 单独存储用户名
  userInfo: {
    code: number
    msg: string | null
    data: {
      username: string
      phone: string
      password: string
      status?: number
    } | null
    map: Record<string, any>
  } | null
  validateLogin: (username: string, password: string) => boolean
  setIsLoggedIn: (status: boolean) => void
  setUsername: (username: string) => void
  setUserInfo: (info: any) => void
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      isLoggedIn: false,
      username: '',
      userInfo: null,
      setIsLoggedIn: (status) => set({ isLoggedIn: status }),
      setUsername: (username) => set({ username }),
      setUserInfo: (info) => set({ userInfo: info }),
      validateLogin: (username, password) => {
        const state = get()
        if (!state.userInfo?.data) {
          return false
        }
        return Boolean(
          state.userInfo.data.username === username && 
          state.userInfo.data.password === password
        )
      }
    }),
    {
      name: 'user-storage',
      partialize: (state) => ({
        userInfo: state.userInfo,
        isLoggedIn: state.isLoggedIn,
        username: state.username
      })
    }
  )
)