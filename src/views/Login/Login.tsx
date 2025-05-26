import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Block } from "baseui/block"
import { Input } from "baseui/input"
import { Button } from "baseui/button"
import { useUserStore } from '~/store/userStore'
import { userApi } from '~/api/user'
import { toaster } from 'baseui/toast'
import { LoginContainer, LoginCard, LoginTitle, inputOverrides, buttonOverrides } from '~/styles/loginStyles'

export default function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const setIsLoggedIn = useUserStore((state) => state.setIsLoggedIn)
  const setUserInfo = useUserStore((state) => state.setUserInfo)

  const handleLogin = async () => {
    if (!username || !password) {
      toaster.negative('请输入用户名和密码')
      return
    }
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
        navigate('/')
        toaster.positive('登录成功')
      } else {
        toaster.negative(loginResponse.data.msg || '登录失败')
      }
    } catch (error) {
      console.error('登录失败：', error)
      toaster.negative('登录失败，请稍后重试')
    }
  }

  return (
    <LoginContainer>
      <LoginCard>
        <LoginTitle>用户登录</LoginTitle>
        
        <Block marginBottom="1.5rem">
          <Input
            value={username}
            onChange={e => setUsername(e.target.value)}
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
            placeholder="请输入密码"
            type="password"
            clearable
            size="default"
            overrides={inputOverrides}
          />
        </Block>

        <Block marginBottom="1.5rem">
          <Button
            onClick={handleLogin}
            size="default"
            overrides={buttonOverrides}
          >
            登录
          </Button>
        </Block>

        <Block display="flex" justifyContent="space-between">
          <Button
            kind="tertiary"
            size="compact"
            onClick={() => navigate('/register')}
          >
            注册账号
          </Button>
          <Button
            kind="tertiary"
            size="compact"
            onClick={() => navigate('/update-password')}
          >
            修改密码
          </Button>
        </Block>
      </LoginCard>
    </LoginContainer>
  )
}