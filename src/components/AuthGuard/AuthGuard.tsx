import React from 'react'
import cookie from 'js-cookie'
import { useLocation, useNavigate } from 'react-router-dom'
import { useUserStore } from '~/store/userStore'

interface AuthGuardProps {
  children: React.ReactNode
}

const PUBLIC_PATHS = ['/']

export default function AuthGuard({ children }: AuthGuardProps) {
  const { isLoggedIn, setIsLoggedIn, clearSession } = useUserStore()
  const location = useLocation()
  const navigate = useNavigate()

  React.useEffect(() => {
    const hasToken = Boolean(cookie.get('user_token'))

    if (hasToken !== isLoggedIn) {
      if (hasToken) {
        setIsLoggedIn(true)
      } else {
        clearSession()
      }
    }

    if (!hasToken && !PUBLIC_PATHS.includes(location.pathname)) {
      sessionStorage.setItem('targetPath', location.pathname)
      navigate('/', { replace: true })
    }
  }, [clearSession, isLoggedIn, location.pathname, navigate, setIsLoggedIn])

  return <>{children}</>
}
