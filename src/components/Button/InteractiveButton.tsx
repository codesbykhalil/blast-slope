import React, { useState } from 'react'

interface InteractiveButtonProps {
  onClick?: () => void
  children: React.ReactNode
  variant?: 'primary' | 'secondary' | 'auxiliary'
  disabled?: boolean
  style?: React.CSSProperties
  className?: string
}

// 按钮样式配置
const buttonVariants = {
  primary: {
    base: {
      backgroundColor: '#2855fc',
      borderColor: '#2855fc',
      color: '#ffffff',
    },
    hover: {
      backgroundColor: '#1e3fd1',
      borderColor: '#1e3fd1',
    },
  },
  secondary: {
    base: {
      backgroundColor: '#ffffff',
      borderColor: '#2855fc',
      color: '#2855fc',
    },
    hover: {
      backgroundColor: '#EFF6FF',
      borderColor: '#1D4ED8',
    },
  },
  auxiliary: {
    base: {
      backgroundColor: '#EFF6FF',
      borderColor: 'transparent',
      color: '#2855fc',
    },
    hover: {
      backgroundColor: '#DBEAFE',
      borderColor: 'transparent',
    },
  },
}

/**
 * 可交互按钮组件
 * 解决BaseUI的useStyletron不支持伪类的问题
 * 通过事件处理器实现悬停和点击效果，避免z-index遮挡问题
 */
export default function InteractiveButton({
  onClick,
  children,
  variant = 'primary',
  disabled = false,
  style = {},
  className = '',
}: InteractiveButtonProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isPressed, setIsPressed] = useState(false)

  const variantStyle = buttonVariants[variant]

  const baseStyle: React.CSSProperties = {
    cursor: disabled ? 'not-allowed' : 'pointer',
    padding: '8px',
    border: '1px solid',
    borderRadius: '18px',
    transition: 'all 0.2s',
    textAlign: 'center',
    width: '100%',
    position: 'relative',
    zIndex: 1,
    opacity: disabled ? 0.5 : 1,
    ...variantStyle.base,
  }

  const currentStyle: React.CSSProperties = {
    ...baseStyle,
    ...style,
    ...(isHovered && !disabled ? {
      ...variantStyle.hover,
      transform: 'translateY(-1px)',
      boxShadow: variant === 'primary' 
        ? '0 2px 4px rgba(40, 85, 252, 0.2)' 
        : '0 2px 4px rgba(0, 0, 0, 0.1)',
      zIndex: 10,
    } : {}),
    ...(isPressed && !disabled ? {
      transform: 'translateY(0)',
    } : {}),
  }

  const handleMouseEnter = () => {
    if (!disabled) setIsHovered(true)
  }

  const handleMouseLeave = () => {
    setIsHovered(false)
    setIsPressed(false)
  }

  const handleMouseDown = () => {
    if (!disabled) setIsPressed(true)
  }

  const handleMouseUp = () => {
    setIsPressed(false)
  }

  const handleClick = () => {
    if (!disabled && onClick) {
      onClick()
    }
  }

  return (
    <div
      className={className}
      style={currentStyle}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onClick={handleClick}
    >
      {children}
    </div>
  )
}
