import React from 'react'
import { Modal, SIZE, ROLE } from 'baseui/modal'
import { Block } from 'baseui/block'
import { Button } from 'baseui/button'
import { useNavigate } from 'react-router-dom'
import { buttonColors, buttonSizes, buttonTypography, buttonEffects } from '~/styles/buttonStyles'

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
            borderRadius: '16px'
          }
        }
      }}
    >
      <Block padding="24px">
        <Block marginBottom="1.5rem">
          <h2 style={{ 
            textAlign: 'center', 
            margin: 0,
            fontSize: '18px',
            fontWeight: '600',
            color: '#333333'
          }}>
            请先登录
          </h2>
        </Block>
        
        <Block marginBottom="1.5rem" $style={{ 
          textAlign: 'center',
          fontSize: '14px',
          fontWeight: '400',
          color: '#666666'
        }}>
          您需要登录后才能使用此功能
        </Block>

        <Block display="flex" justifyContent="center" $style={{ gap: '12px' }}>
          <Button
            onClick={onClose}
            overrides={{
              Root: {
                style: {
                  width: '120px',
                  height: '40px',
                  cursor: 'pointer',
                  padding: buttonSizes.padding,
                  border: buttonSizes.borderWidth + ' solid ' + buttonColors.disabledBorder,
                  backgroundColor: buttonColors.secondaryBg,
                  borderRadius: buttonSizes.borderRadius,
                  transition: buttonEffects.transition,
                  fontSize: buttonTypography.fontSize,
                  fontWeight: buttonTypography.fontWeight,
                  color: buttonColors.textDisabled,
                  position: 'relative',
                  zIndex: buttonEffects.zIndexNormal,
                  ':hover': {
                    backgroundColor: '#F5F7FA',
                    borderColor: buttonColors.disabledBorder,
                    transform: buttonEffects.hoverTransform,
                    boxShadow: buttonEffects.hoverShadowNeutral,
                    zIndex: buttonEffects.zIndexHover,
                  },
                  ':active': {
                    transform: buttonEffects.activeTransform,
                    zIndex: buttonEffects.zIndexHover,
                  }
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
                  height: '40px',
                  cursor: 'pointer',
                  padding: buttonSizes.padding,
                  border: buttonSizes.borderWidth + ' solid ' + buttonColors.primary,
                  backgroundColor: buttonColors.primary,
                  borderRadius: buttonSizes.borderRadius,
                  transition: buttonEffects.transition,
                  fontSize: buttonTypography.fontSize,
                  fontWeight: buttonTypography.fontWeight,
                  color: buttonColors.text,
                  position: 'relative',
                  zIndex: buttonEffects.zIndexNormal,
                  ':hover': {
                    backgroundColor: buttonColors.primaryHover,
                    borderColor: buttonColors.primaryHover,
                    transform: buttonEffects.hoverTransform,
                    boxShadow: buttonEffects.hoverShadow,
                    zIndex: buttonEffects.zIndexHover,
                  },
                  ':active': {
                    transform: buttonEffects.activeTransform,
                    zIndex: buttonEffects.zIndexHover,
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