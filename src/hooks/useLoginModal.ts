import { useState } from 'react'
import { useUserStore } from '~/store/userStore'

export default function useLoginModal() {
  const [isOpen, setIsOpen] = useState(false)
  const { isLoggedIn } = useUserStore()

  const checkLogin = (callback?: () => void) => {
    if (!isLoggedIn) {
      setIsOpen(true)
      return false
    }
    callback?.()
    return true
  }

  return {
    isOpen,
    setIsOpen,
    checkLogin
  }
}