import { backdropClasses } from '@mui/material'
import { styled } from 'baseui'
import { Button } from 'baseui/button'

export const LoginContainer = styled('div', {
  minHeight: '100vh',
  width: '100vw',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'center',
  background: '#ffffff',
})

export const LoginCard = styled('div', {
  width: '400px',
  padding: '2.5rem',
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  // border: '1px solid #000000',
  boxShadow: '0 2px 10px #c1d7b2',
})

export const LoginTitle = styled('h1', {
  fontSize: '20px',
  textAlign: 'center',
  marginBottom: '2rem',
  color: '#000000',
  fontWeight: '500',
})

export const VerifyButton = styled(Button, {
  width: '120px',
  marginLeft: '10px',
})

export const inputOverrides = {
  Root: {
    style: {
      borderRadius: '8px',
    }
  }
}

export const buttonOverrides = {
  Root: {
    style: {
      width: '100%',
      color: '#000',
      backgroundColor: '#c1d7b2',
      borderRadius: '8px',
      ':hover': {
        backgroundColor: '#a3c287',
      },
      ':active': {
        backgroundColor: '#8fb16f',
      }
    }
  }
}