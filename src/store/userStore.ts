import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type UserRole = 'admin' | 'user'

export interface CurrentUser {
  id?: string | number
  username: string
  phone?: string
  orgId?: string | number
  role: UserRole
  isAdmin: boolean
  status?: number
}

interface LegacyUserInfo {
  code: number
  msg: string | null
  data: (Omit<CurrentUser, 'isAdmin'> & {
    user_id?: string | number
    userId?: string | number
    user_info?: Record<string, any>
  }) | null
  map: Record<string, any>
}

interface UserState {
  isLoggedIn: boolean
  username: string
  currentUser: CurrentUser | null
  userInfo: LegacyUserInfo | null
  validateLogin: (username: string, password: string) => boolean
  setIsLoggedIn: (status: boolean) => void
  setUsername: (username: string) => void
  setCurrentUser: (user: CurrentUser | null) => void
  setUserInfo: (info: LegacyUserInfo | null) => void
  clearSession: () => void
}

const normalizeRole = (role: unknown): UserRole => {
  const value = String(role ?? '').trim().toLowerCase()
  return ['admin', 'administrator', 'manager', '管理员', '0', 'true'].includes(value) ? 'admin' : 'user'
}

const toCurrentUser = (info: LegacyUserInfo | null): CurrentUser | null => {
  if (!info) return null

  const nestedUserInfo = info.data?.user_info || {}
  const source = {
    ...(info.data || {}),
    ...nestedUserInfo,
    ...(info.map || {}),
  }
  const role = normalizeRole(source.role ?? source.userRole ?? source.admin)
  const username = String(source.username || source.name || source.phone || '')

  return {
    id: source.id ?? source.userId ?? source.user_id,
    username,
    phone: source.phone,
    orgId: source.orgId ?? source.organizationId ?? source.org_id,
    role,
    isAdmin: role === 'admin',
    status: source.status,
  }
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      isLoggedIn: false,
      username: '',
      currentUser: null,
      userInfo: null,
      setIsLoggedIn: (status) => set({ isLoggedIn: status }),
      setUsername: (username) => set({ username }),
      setCurrentUser: (user) => set({
        currentUser: user,
        username: user?.username || '',
      }),
      setUserInfo: (info) => {
        const currentUser = toCurrentUser(info)
        set({
          userInfo: info,
          currentUser,
          username: currentUser?.username || '',
        })
      },
      clearSession: () => set({
        isLoggedIn: false,
        username: '',
        currentUser: null,
        userInfo: null,
      }),
      validateLogin: () => false,
    }),
    {
      name: 'user-storage',
      partialize: (state) => ({
        userInfo: state.userInfo,
        currentUser: state.currentUser,
        isLoggedIn: state.isLoggedIn,
        username: state.username,
      }),
    }
  )
)
