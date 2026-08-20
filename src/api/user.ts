import axios from 'axios'
import cookie from 'js-cookie'
import request from '~/utils/request'
import { CurrentUser, UserRole } from '~/store/userStore'

const api_name = 'api/user'
const isDev = import.meta.env.DEV
const authDebugEnabled = isDev && import.meta.env.VITE_AUTH_DEBUG !== 'false'

// Token 过期时间（天）
const TOKEN_EXPIRES_DAYS = 7
export const isAuthSuccessCode = (code: unknown) => code === 200 

const normalizeRole = (role: unknown): UserRole => {
  const value = String(role ?? '').trim().toLowerCase()
  return ['admin', 'administrator', 'manager', '管理员', '0', 'true'].includes(value) ? 'admin' : 'user'
}

const firstDefined = (...values: any[]) => values.find(value => value !== undefined && value !== null && value !== '')

const redactAuthValue = (key: string, value: unknown): unknown => {
  const normalizedKey = key.toLowerCase()

  if (['password', 'token', 'user_token', 'authorization'].some(secretKey => normalizedKey.includes(secretKey))) {
    return typeof value === 'string' ? `[REDACTED:${value.length}]` : '[REDACTED]'
  }

  return value
}

const redactAuthPayload = (payload: unknown): unknown => {
  if (!payload || typeof payload !== 'object') return payload
  if (Array.isArray(payload)) return payload.map(redactAuthPayload)

  return Object.entries(payload as Record<string, unknown>).reduce<Record<string, unknown>>((result, [key, value]) => {
    result[key] = value && typeof value === 'object' ? redactAuthPayload(value) : redactAuthValue(key, value)
    return result
  }, {})
}

const parseDebugData = (data: unknown) => {
  if (typeof data !== 'string') return redactAuthPayload(data)

  try {
    return redactAuthPayload(JSON.parse(data))
  } catch {
    return data
  }
}

const logAuthDebug = (title: string, details: Record<string, unknown>) => {
  if (!authDebugEnabled) return

  console.groupCollapsed(title)
  Object.entries(details).forEach(([key, value]) => {
    console.log(key, value)
  })
  console.groupEnd()
}

export const normalizeLoginUser = (response: UserResponse): CurrentUser => {
  const userInfo = response.data?.user_info || {}
  const source = {
    ...(response.data || {}),
    ...userInfo,
    ...(response.map || {}),
  }
  const role = normalizeRole(firstDefined(source.role, source.userRole, source.admin))
  const username = String(firstDefined(source.username, source.userName, source.realName, source.name, source.phone) || '')

  return {
    id: firstDefined(source.id, source.userId, source.user_id),
    username,
    phone: source.phone,
    orgId: firstDefined(source.orgId, source.organizationId, source.org_id),
    role,
    isAdmin: role === 'admin',
    status: source.status,
  }
}

export const sanitizeLoginResponse = (response: UserResponse): SanitizedUserResponse => {
  const currentUser = normalizeLoginUser(response)

  return {
    code: response.code,
    msg: response.msg,
    data: currentUser ? {
      id: currentUser.id,
      username: currentUser.username,
      phone: currentUser.phone,
      orgId: currentUser.orgId,
      role: currentUser.role,
      status: currentUser.status,
    } : null,
    map: {
      ...(response.map || {}),
      user_id: currentUser.id,
      userId: currentUser.id,
      username: currentUser.username,
      phone: currentUser.phone,
      orgId: currentUser.orgId,
      role: currentUser.role,
      isAdmin: currentUser.isAdmin,
    },
  }
}

// 用户认证专用请求实例
// 开发环境：直连认证服务器；生产环境：走相对路径，由 nginx 反代 /user/
const authBaseURL = isDev ? import.meta.env.VITE_AUTH_API_URL : ''

const authRequest = axios.create({
  baseURL: authBaseURL,
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求拦截器 - 登出等接口需要带 token
authRequest.interceptors.request.use(
  config => {
    const token = cookie.get('user_token')
    if (token) {
      config.headers = config.headers || {}
      config.headers['token'] = token
    }
    logAuthDebug(`[Auth API] -> ${(config.method || 'GET').toUpperCase()} ${config.url || ''}`, {
      baseURL: config.baseURL || authBaseURL || '(same-origin)',
      url: config.url,
      method: config.method,
      withCredentials: config.withCredentials,
      hasCookieToken: Boolean(token),
      params: parseDebugData(config.params),
      data: parseDebugData(config.data),
    })
    return config
  },
  error => Promise.reject(error)
)

// 响应拦截器 - 处理登录返回的 token
authRequest.interceptors.response.use(
  response => {
    const url = response.config.url || ''
    const isSuccess = isAuthSuccessCode(response.data?.code)
    logAuthDebug(`[Auth API] <- ${response.status} ${url}`, {
      httpStatus: response.status,
      code: response.data?.code,
      msg: response.data?.msg,
      data: parseDebugData(response.data),
    })
    
    // 登录成功，保存 token
    if (url.includes('/login') && isSuccess) {
      const token = response.data.data?.user_token
      if (token) {
        cookie.set('user_token', token, { 
          expires: TOKEN_EXPIRES_DAYS,
          path: '/',
        })
        if (isDev) {
          console.log('Token 已保存')
        }
      }
    }
    
    return response
  },
  error => {
    const response = error?.response
    logAuthDebug(`[Auth API] !! ${response?.status || 'NETWORK'} ${error?.config?.url || ''}`, {
      message: error?.message,
      code: error?.code,
      httpStatus: response?.status,
      response: parseDebugData(response?.data),
      request: {
        baseURL: error?.config?.baseURL || authBaseURL || '(same-origin)',
        url: error?.config?.url,
        method: error?.config?.method,
        data: parseDebugData(error?.config?.data),
      },
    })
    return Promise.reject(error)
  }
)

interface UserResponse {
  code: number | string
  msg: string | null
  data: {
    user_info?: {
      id?: string | number
      userId?: string | number
      user_id?: string | number
      phone?: string
      username?: string
      userName?: string
      name?: string
      realName?: string
      password?: string
      orgId?: string | number
      organizationId?: string | number
      org_id?: string | number
      role?: string
      userRole?: string
      admin?: string | number | boolean
      status?: number
    }
    id?: string | number
    userId?: string | number
    user_id?: string | number
    phone?: string
    username?: string
    userName?: string
    realName?: string
    name?: string
    password?: string
    orgId?: string | number
    organizationId?: string | number
    org_id?: string | number
    role?: string
    userRole?: string
    admin?: string | number | boolean
    status?: number
  } | null
  map: Record<string, any>
}

interface SanitizedUserResponse {
  code: number | string
  msg: string | null
  data: {
    id?: string | number
    username: string
    phone?: string
    orgId?: string | number
    role: UserRole
    status?: number
  } | null
  map: Record<string, any>
}

export interface RegisterRequest {
  phone: string
  password: string
  orgId: string | number
  userName?: string
  realName?: string
}

interface RegisterResponse {
  code: number
  msg: string | null
  data: {
    id?: string | number
    userName?: string
    realName?: string
    phone?: string
    status?: number
    role?: number | string
    orgId?: string | number
  } | string | null
  map: Record<string, any>
}

export const userApi = {
  // 用户登录（使用生产环境）
  login: (data: { phone: string; password: string }): Promise<{ data: UserResponse }> => {
    return authRequest({
      url: `${api_name}/login`,
      method: 'post',
      data
    })
  },

  // 用户注册（公开接口，注册成功后不自动登录）
  register: (data: RegisterRequest): Promise<{ data: RegisterResponse }> => {
    return authRequest({
      url: `${api_name}/register`,
      method: 'post',
      data
    })
  },

  // 修改项目名称
  saveProjectName: (data: { projectId: string; newProjectName: string }) => {
    return request({
      url: `${api_name}/updateProjectName`,
      method: 'post',
      data
    })
  },

  // 保存本地JSON
  saveLocalJson: () => {
    return request({
      url: `/project/save_local_project/1879372245002420226`,
      method: 'get'
    })
  },

  // 用户退出（使用生产环境）
  logout: () => {
    return authRequest({
      url: `${api_name}/logout`,
      method: 'get'
    })
  }
}
