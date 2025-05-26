import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Block } from "baseui/block"
import { Input } from "baseui/input"
import { Button } from "baseui/button"
import { userApi } from '~/api/user'
import { toaster } from 'baseui/toast'
import { LoginContainer, LoginCard, LoginTitle, inputOverrides, buttonOverrides } from '~/styles/loginStyles'

export default function UpdatePassword() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleUpdatePassword = async () => {
    if (!username || !oldPassword || !newPassword || !confirmPassword) {
      toaster.negative('请填写所有字段')
      return
    }

    if (newPassword !== confirmPassword) {
      toaster.negative('两次输入的新密码不一致')
      return
    }

    if (oldPassword === newPassword) {
      toaster.negative('新密码不能与旧密码相同')
      return
    }

    setIsLoading(true)
    
    try {
      const response = await userApi.updatePassword({
        phone: username,
        password: oldPassword,
        newPassword
      })
      
      if (response.data.code === 1) {
        toaster.positive('密码修改成功，请使用新密码登录')
        // 清空表单数据
        setUsername('')
        setOldPassword('')
        setNewPassword('')
        setConfirmPassword('')
        
        // 延迟导航
        setTimeout(() => {
          navigate('/login', { replace: true })
        }, 1500)
      } else {
        toaster.negative('修改失败：' + response.data.msg)
      }
    } catch (error) {
      console.error('修改密码请求错误:', error)
      toaster.negative('修改失败，请稍后重试')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <LoginContainer>
      <LoginCard>
        <LoginTitle>修改密码</LoginTitle>
        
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
            value={oldPassword}
            onChange={e => setOldPassword(e.target.value)}
            placeholder="请输入原密码"
            type="password"
            clearable
            size="default"
            overrides={inputOverrides}
          />
        </Block>

        <Block marginBottom="1.5rem">
          <Input
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="请输入新密码"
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
            placeholder="再次确认新密码"
            type="password"
            clearable
            size="default"
            overrides={inputOverrides}
          />
        </Block>

        <Block marginBottom="1.5rem">
          <Button
            onClick={handleUpdatePassword}
            size="default"
            isLoading={isLoading}
            overrides={buttonOverrides}
          >
            确认修改
          </Button>
        </Block>

        <Block display="flex" justifyContent="center">
          <Button
            kind="tertiary"
            size="compact"
            onClick={() => navigate('/login')}
            disabled={isLoading}
          >
            返回登录
          </Button>
        </Block>
      </LoginCard>
    </LoginContainer>
  )
}