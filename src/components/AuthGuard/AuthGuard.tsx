import React from 'react'
import cookie from 'js-cookie'
import { useUserStore } from '~/store/userStore'

interface AuthGuardProps {
  children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const { isLoggedIn, setIsLoggedIn, clearSession } = useUserStore()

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

  return <>{children}</>
}
