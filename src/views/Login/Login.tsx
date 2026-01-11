import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Block } from "baseui/block"
import { Input } from "baseui/input"
import { Button } from "baseui/button"
import { useUserStore } from '~/store/userStore'
import { userApi } from '~/api/user'
import { toaster } from 'baseui/toast'
import { LoginContainer, LoginCard, LoginTitle, LoginSubtitle, inputOverrides, buttonOverrides } from '~/styles/loginStyles'

export default function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const setIsLoggedIn = useUserStore((state) => state.setIsLoggedIn)
  const setUserInfo = useUserStore((state) => state.setUserInfo)

  const handleLogin = async () => {
    if (!username || !password) {
      toaster.negative('请输入用户名和密码')
      return
    }
    
    setIsLoading(true)
    try {
      const loginResponse = await userApi.login({ 
        phone: username,
        password 
      })
      
      if (loginResponse.data.code === 1) {
        const userInfo = {
          code: loginResponse.data.code,
          msg: loginResponse.data.msg,
          map: loginResponse.data.map || {},
          data: loginResponse.data.data
        }
        setIsLoggedIn(true)
        setUserInfo(userInfo)
        toaster.positive('登录成功')
        navigate('/')
      } else {
        toaster.negative(loginResponse.data.msg || '登录失败')
      }
    } catch (error) {
      console.error('登录失败：', error)
      toaster.negative('登录失败，请稍后重试')
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleLogin()
    }
  }

  return (
    <LoginContainer>
      <LoginCard>
        <LoginTitle>登录账号</LoginTitle>
        
        <Block marginBottom="1.25rem">
          <Input
            value={username}
            onChange={e => setUsername(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="请输入用户名"
            clearable
            size="default"
            overrides={inputOverrides}
          />
        </Block>

        <Block marginBottom="2rem">
          <Input
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="请输入密码"
            type="password"
            clearable
            size="default"
            overrides={inputOverrides}
          />
        </Block>

        <Button
          onClick={handleLogin}
          isLoading={isLoading}
          overrides={buttonOverrides}
        >
          登 录
        </Button>
      </LoginCard>
    </LoginContainer>
  )
}