import React from 'react'
import { Modal, SIZE, ROLE } from 'baseui/modal'
import { Block } from 'baseui/block'
import { Button } from 'baseui/button'
import { useNavigate } from 'react-router-dom'
import { color } from 'echarts'

interface LoginModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const navigate = useNavigate()

  const handleLogin = () => {
    // 保存当前路径用于登录后跳转回来
    sessionStorage.setItem('previousPath', window.location.pathname)
    navigate('/login')
    onClose()
  }

  return (
    <Modal
      onClose={onClose}
      isOpen={isOpen}
      animate
      autoFocus
      size={SIZE.default}
      role={ROLE.dialog}
      overrides={{
        Dialog: {
          style: {
            width: '400px',
            borderRadius: '8px'
          }
        }
      }}
    >
      <Block padding="2rem">
        <Block marginBottom="2rem">
          <h2 style={{ textAlign: 'center', margin: 0 }}>请先登录</h2>
        </Block>
        
        <Block marginBottom="1.5rem" $style={{ textAlign: 'center' }}>
          您需要登录后才能使用此功能
        </Block>

        <Block display="flex" justifyContent="center" $style={{ gap: '1rem' }}>
          <Button
            onClick={onClose}
            kind="secondary"
            overrides={{
              Root: {
                style: {
                  width: '120px'
                }
              }
            }}
          >
            取消
          </Button>
          <Button
            onClick={handleLogin}
            overrides={{
              Root: {
                style: {
                  width: '120px',
                  color: '#000',
                  backgroundColor: '#c1d7b2',
                  ':hover': {
                    backgroundColor: '#a3c287'
                  }
                }
              }
            }}
          >
            去登录
          </Button>
        </Block>
      </Block>
    </Modal>
  )
}