import React from 'react'
import cookie from 'js-cookie'
import { useLocation, useNavigate } from 'react-router-dom'
import { useUserStore } from '~/store/userStore'

interface AuthGuardProps {
  children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const { isLoggedIn, setIsLoggedIn, setUserInfo } = useUserStore()
  const location = useLocation()
  const navigate = useNavigate()

  React.useEffect(() => {
    console.log('当前路径:', location.pathname)
    console.log('登录状态:', isLoggedIn)
    
    // 检查token状态
    const token = cookie.get('user_token')
    const hasToken = !!token
    console.log("登录状态:", isLoggedIn, "Token状态:", hasToken)

    // token优先级最高
    if (hasToken !== isLoggedIn) {
      setIsLoggedIn(hasToken)
      if (!hasToken) {
        setUserInfo(null)
      }
    }

    const publicPaths = ['/login', '/register', '/', '/update-password']
    const loginRelatedPaths = ['/login', '/register', '/update-password']
    
    // 如果在登录相关页面且token存在  则重定向到首页
    if (hasToken && loginRelatedPaths.includes(location.pathname)) {
      console.log('已登录，从登录相关页面返回首页')
      const targetPath = sessionStorage.getItem('targetPath') || '/'
      sessionStorage.removeItem('targetPath')
      navigate(targetPath, { replace: true })
      return
    }
    
    // 如果未登录  则重定向到登录页
    if (!hasToken && !publicPaths.includes(location.pathname)) {
      console.log('需要登录，准备跳转')
      sessionStorage.setItem('targetPath', location.pathname)
      navigate('/login')
    }
  }, [isLoggedIn, location.pathname, navigate, setIsLoggedIn, setUserInfo])

  return <>{children}</>
}