import axios from 'axios'
import cookie from 'js-cookie'
import { useUserStore } from '~/store/userStore'

const isDev = import.meta.env.DEV

// 业务接口请求实例
const request = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 30000,
  withCredentials: true
})

// 请求拦截器
request.interceptors.request.use(
  config => {
    config.headers['Content-Type'] = 'application/json'
    
    const token = cookie.get('user_token')
    if (token) {
      expires: 30,
      config.headers['token'] = token
    }

    // 仅开发环境打印请求日志
    if (isDev) {
      console.log('请求配置：', {
        url: config.url,
        method: config.method,
        data: config.data
      })
    }
    
    return config
  },
  error => {
    if (isDev) {
      console.error('请求拦截器错误:', error)
    }
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  response => response,
  error => {
    // 处理 token 失效（401）
    if (error.response?.status === 401) {
      cookie.remove('user_token', { path: '/' })
      useUserStore.getState().setIsLoggedIn(false)
      useUserStore.getState().setUserInfo(null)
      
      const currentPath = window.location.pathname
      if (currentPath !== '/login') {
        sessionStorage.setItem('targetPath', currentPath)
      }
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default request