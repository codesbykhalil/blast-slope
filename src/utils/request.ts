import axios from 'axios'
import cookie from 'js-cookie'
import { userApi } from '~/api/user'
import { useUserStore } from '~/store/userStore'

const request = axios.create({
  baseURL: 'http://111.229.115.234:8099',  // 更新为实际的API服务器地址
  timeout: 30000,  // 将默认超时时间设置为 30 秒
  withCredentials: true
})

// 请求拦截器
request.interceptors.request.use(
  config => {
    if (!config.headers) {
      config.headers = {}
    }
    config.headers['Content-Type'] = 'application/json'
    const token = cookie.get('user_token')
    if (token) {
      config.headers['token'] = token
    }

    console.log('请求配置：', {
      url: config.url,
      method: config.method,
      headers: config.headers,
      data: config.data
    })
    
    return config
  },
  error => {
    console.error('请求拦截器错误:', error)
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  response => {
    // 处理登录和注册接口的 token
    if ((response.config.url?.includes('/login') || response.config.url?.includes('/register')) && response.data.code === 1) {
      const token = response.data.map.user_token
      if (token) {
        cookie.set('user_token', token, { 
          expires: 365,
          path: '/',
        })
      }
    }

    // 处理密码修改接口的 token
    if (response.config.url?.includes('/update') && response.data.code === 1) {
      console.log('密码修改成功')
      cookie.remove('user_token')
      useUserStore.getState().setIsLoggedIn(false)
      useUserStore.getState().setUserInfo(null)
    }

    return response
  },
  error => {
    // 处理token失效
    if (error.response?.status === 401) {
      cookie.remove('user_token', { path: '/' })
      useUserStore.getState().setIsLoggedIn(false)
      useUserStore.getState().setUserInfo(null)
      
      // 记录当前路径以便登录后重定向
      const currentPath = window.location.pathname
      if (currentPath !== '/login') {
        localStorage.setItem('auth_redirect', currentPath)
      }
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default request