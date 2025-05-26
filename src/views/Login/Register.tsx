import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Block } from "baseui/block"
import { Input } from "baseui/input"
import { Button } from "baseui/button"
import { useUserStore } from '~/store/userStore'
import { userApi } from '~/api/user'
import { toaster } from 'baseui/toast'
import { LoginContainer, LoginCard, LoginTitle, inputOverrides, buttonOverrides } from '~/styles/loginStyles'

export default function Register() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')        // 实际存储用户名
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')   // 实际存储手机号
  const [confirmPassword, setConfirmPassword] = useState('')
  const setIsLoggedIn = useUserStore((state) => state.setIsLoggedIn)
  const setUserInfo = useUserStore((state) => state.setUserInfo)

  const handleRegister = async () => {
    if (!username || !phone || !password) {
      toaster.negative('请填写完整信息')
      return
    }

    try {
      const response = await userApi.register({
        username: phone,     // 用户名
        phone: username,     // 手机号
        password,
        status: 1
      })
      
      if (response.data.msg === "该用户已存在") {
        try {
          const loginResponse = await userApi.login({ 
            phone: phone,
            password 
          })
          if (loginResponse.data.code === 1) {
            const userInfo = {
              code: loginResponse.data.code,
              msg: loginResponse.data.msg,
              map: loginResponse.data.map || {},
              data: {
                phone,
                password,
                username,
                status: 1
              }
            }
            setUserInfo(userInfo)
            setIsLoggedIn(true)
            toaster.positive('自动登录成功')
            navigate('/')
          }
        } catch (error) {
          toaster.negative('自动登录失败，请手动登录')
          navigate('/login')
        }
      } else if (response.data.code === 1) {
        // 新用户注册成功
        const userInfo = {
          code: response.data.code,
          msg: response.data.msg,
          map: response.data.map || {},
          data: {
            phone,
            password,
            username,
            status: 1
          }
        }
        setUserInfo(userInfo)
        setIsLoggedIn(true)
        toaster.positive('注册成功，请登录')
        navigate('/login')
      } else {
        toaster.negative(response.data.msg || '注册失败')
      }
    } catch (error) {
      console.error('注册错误：', error)
      toaster.negative('注册失败，请稍后重试')
    }
  }

  return (
    <LoginContainer>
      <LoginCard>
        <LoginTitle>用户注册</LoginTitle>
        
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

        <Block marginBottom="1.5rem">
          <Input
            value={phone}
            onChange={e => setPhone(e.target.value)}
            placeholder="请输入手机号"
            clearable
            size="default"
            overrides={inputOverrides}
          />
        </Block>

        <Block marginBottom="1.5rem">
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

        <Block marginBottom="2rem">
          <Input
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="请确认密码"
            type="password"
            clearable
            size="default"
            overrides={inputOverrides}
          />
        </Block>

        <Block marginBottom="1.5rem">
          <Button
            onClick={handleRegister}
            size="default"
            overrides={buttonOverrides}
          >
            注册
          </Button>
        </Block>

        <Block display="flex" justifyContent="center">
          <Button
            kind="tertiary"
            size="compact"
            onClick={() => navigate('/login')}
          >
            已有账号？去登录
          </Button>
        </Block>
      </LoginCard>
    </LoginContainer>
  )
}