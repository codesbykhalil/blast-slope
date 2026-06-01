import axios from 'axios'
import cookie from 'js-cookie'
import request from '~/utils/request'

const api_name = '/user'
const isDev = import.meta.env.DEV

// Token 过期时间（天）
const TOKEN_EXPIRES_DAYS = 7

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
      config.headers['token'] = token
    }
    return config
  },
  error => Promise.reject(error)
)

// 响应拦截器 - 处理登录返回的 token
authRequest.interceptors.response.use(
  response => {
    const url = response.config.url || ''
    const isSuccess = response.data.code === 1
    
    // 登录成功，保存 token
    if (url.includes('/login') && isSuccess) {
      const token = response.data.map?.user_token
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
  error => Promise.reject(error)
)

interface UserResponse {
  code: number
  msg: string | null
  data: {
    phone?: string
    username?: string
    password: string
    status?: number
  } | null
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