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
    // 检查token状态
    const token = cookie.get('user_token')
    const hasToken = !!token

    // token优先级最高
    if (hasToken !== isLoggedIn) {
      setIsLoggedIn(hasToken)
      if (!hasToken) {
        setUserInfo(null)
      }
    }

    const publicPaths = ['/']
    
    // 如果未登录且不在公开页面（首页），重定向到首页
    if (!hasToken && !publicPaths.includes(location.pathname)) {
      sessionStorage.setItem('targetPath', location.pathname)
      navigate('/')
    }
  }, [isLoggedIn, location.pathname, navigate, setIsLoggedIn, setUserInfo])

  return <>{children}</>
}
