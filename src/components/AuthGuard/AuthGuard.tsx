import React from 'react'
import cookie from 'js-cookie'
import { Navigate, useLocation } from 'react-router-dom'
import { useUserStore } from '~/store/userStore'

interface AuthGuardProps {
  children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const { isLoggedIn, setIsLoggedIn, clearSession } = useUserStore()
  const location = useLocation()
  const isHomePage = location.pathname === '/'

  React.useEffect(() => {
    const hasToken = Boolean(cookie.get('user_token'))

    if (hasToken !== isLoggedIn) {
      if (hasToken) {
        setIsLoggedIn(true)
      } else {
        clearSession()
      }
    }
  }, [clearSession, isLoggedIn, setIsLoggedIn])

  if (!isHomePage && !isLoggedIn && !cookie.get('user_token')) {
    sessionStorage.setItem('targetPath', `${location.pathname}${location.search}${location.hash}`)
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
