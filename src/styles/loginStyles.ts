import { styled } from 'baseui'
import { buttonColors, buttonSizes, buttonTypography, buttonEffects } from './buttonStyles'

export const LoginContainer = styled('div', {
  minHeight: '100vh',
  width: '100vw',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'center',
  background: '#f5f7fa',
})

export const LoginCard = styled('div', {
  width: '400px',
  padding: '32px',
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
  position: 'relative',
})

export const LoginTitle = styled('h1', {
  fontSize: '24px',
  textAlign: 'center',
  marginBottom: '2rem',
  color: '#333333',
  fontWeight: '600',
})

export const LoginSubtitle = styled('p', {
  fontSize: '14px',
  textAlign: 'center',
  marginBottom: '2rem',
  color: '#666666',
  fontWeight: '400',
})

export const inputOverrides = {
  Root: {
    style: {
      borderRadius: '12px',
      borderColor: '#E5E7EB',
      backgroundColor: '#ffffff',
      height: '48px',
      transition: buttonEffects.transition,
      ':hover': {
        borderColor: '#000000',
      },
      ':focus-within': {
        borderColor: buttonColors.primary,
      }
    }
  },
  Input: {
    style: {
      fontSize: '14px',
      color: '#333333',
      '::placeholder': {
        color: '#999999',
      }
    }
  }
}

// 主按钮样式 - 使用公共按钮样式
export const buttonOverrides = {
  Root: {
    style: {
      width: '100%',
      height: '48px',
      color: buttonColors.text,
      backgroundColor: buttonColors.primary,
      borderRadius: buttonSizes.borderRadius,
      fontSize: '14px',
      fontWeight: buttonTypography.fontWeight,
      border: buttonSizes.borderWidth + ' solid ' + buttonColors.primary,
      transition: buttonEffects.transition,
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
}
