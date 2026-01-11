import { styled } from 'baseui'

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
  padding: '2.5rem',
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)',
})

export const LoginTitle = styled('h1', {
  fontSize: '24px',
  textAlign: 'center',
  marginBottom: '2rem',
  color: '#1a1a1a',
  fontWeight: '600',
})

export const LoginSubtitle = styled('p', {
  fontSize: '14px',
  textAlign: 'center',
  marginBottom: '2rem',
  color: '#666',
  fontWeight: '400',
})

export const inputOverrides = {
  Root: {
    style: {
      borderRadius: '8px',
      borderColor: '#e0e0e0',
      ':focus-within': {
        borderColor: '#2855fc',
      }
    }
  },
  Input: {
    style: {
      fontSize: '14px',
    }
  }
}

// 主按钮样式 - 与爆区规划组件一致的蓝色
export const buttonOverrides = {
  Root: {
    style: {
      width: '100%',
      height: '44px',
      color: '#ffffff',
      backgroundColor: '#2855fc',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: '600',
      border: '1px solid #2855fc',
      transition: 'all 0.2s ease',
      ':hover': {
        backgroundColor: '#1e3fd1',
        borderColor: '#1e3fd1',
      },
      ':active': {
        backgroundColor: '#1a36b8',
        borderColor: '#1a36b8',
      }
    }
  }
}