// 按钮相关样式定义

// ==================== 按钮设计令牌 ====================
// 颜色
export const buttonColors = {
  // 品牌主色
  primary: '#2855fc',
  primaryHover: '#1D4ED8',
  // 文字颜色
  text: '#ffffff',
  textPrimary: '#2855fc',
  textDisabled: '#9CA3AF',
  // 背景颜色
  secondaryBg: '#ffffff',
  secondaryHoverBg: '#EFF6FF',
  auxiliaryBg: '#F5F7FA',
  auxiliaryHoverBg: '#E5E7EB',
  disabledBg: '#E5E7EB',
  // 边框颜色
  secondaryBorder: '#2855fc',
  secondaryHoverBorder: '#1D4ED8',
  disabledBorder: '#D1D5DB',
  // 危险色
  danger: '#ff4d4f',
  dangerHover: '#ff7875'
}

// 尺寸和间距
export const buttonSizes = {
  padding: '8px',
  paddingLarge: '12px',
  borderRadius: '18px',
  borderWidth: '1px',
}

// 字体
export const buttonTypography = {
  fontSize: '12px',
  fontWeight: '600',
  fontWeightMedium: '500',
}

// 动画和效果
export const buttonEffects = {
  transition: 'all 0.2s',
  hoverTransform: 'translateY(-1px)',
  activeTransform: 'translateY(0)',
  hoverShadow: '0 2px 4px rgba(40, 85, 252, 0.2)',
  hoverShadowNeutral: '0 2px 4px rgba(0, 0, 0, 0.1)',
  activeShadow: '0 2px 6px rgba(0,0,0,0.15)',
  zIndexNormal: 1,
  zIndexHover: 10,
}

// ==================== 主按钮样式====================
// 蓝色填充 + 白色文字，视觉权重最高
export const primaryButtonStyle = {
  cursor: "pointer",
  padding: buttonSizes.padding,
  border: buttonSizes.borderWidth + " solid " + buttonColors.primary,
  backgroundColor: buttonColors.primary,
  borderRadius: buttonSizes.borderRadius,
  transition: buttonEffects.transition,
  textAlign: "center" as const,
  width: "100%",
  position: "relative" as const,
  zIndex: buttonEffects.zIndexNormal,
  ":hover": {
    backgroundColor: buttonColors.primaryHover,
    borderColor: buttonColors.primaryHover,
    transform: buttonEffects.hoverTransform,
    boxShadow: buttonEffects.hoverShadow,
    zIndex: buttonEffects.zIndexHover,
  },
  ":active": {
    transform: buttonEffects.activeTransform,
    zIndex: buttonEffects.zIndexHover,
  },
}

// 主按钮样式 - 用于文件上传等需要相对定位的场景
export const primaryButtonStyleWithPosition = {
  ...primaryButtonStyle,
  position: "relative" as const,
  flex: "none" as const,
}

export const primaryButtonTextStyle = {
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeight,
  color: buttonColors.text
}

// ==================== 次按钮样式====================
// 白色背景 + 蓝色边框 + 蓝色文字，降低视觉权重
export const secondaryButtonStyle = {
  cursor: "pointer",
  padding: buttonSizes.padding,
  border: buttonSizes.borderWidth + " solid " + buttonColors.secondaryBorder,
  backgroundColor: buttonColors.secondaryBg,
  borderRadius: buttonSizes.borderRadius,
  transition: buttonEffects.transition,
  textAlign: "center" as const,
  width: "100%",
  position: "relative" as const,
  zIndex: buttonEffects.zIndexNormal,
  ":hover": {
    backgroundColor: buttonColors.secondaryHoverBg,
    borderColor: buttonColors.secondaryHoverBorder,
    transform: buttonEffects.hoverTransform,
    boxShadow: buttonEffects.hoverShadowNeutral,
    zIndex: buttonEffects.zIndexHover,
  },
  ":active": {
    transform: buttonEffects.activeTransform,
    zIndex: buttonEffects.zIndexHover,
  },
}

export const secondaryButtonTextStyle = {
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeight,
  color: buttonColors.textPrimary
}

// ==================== 次按钮样式二====================
// 淡蓝背景 + 蓝色文字，弱化非核心操作
export const auxiliaryButtonStyle = {
  cursor: "pointer",
  padding: buttonSizes.padding,
  border: "none",
  backgroundColor: buttonColors.secondaryHoverBg, // 淡蓝色常态 #EFF6FF
  borderRadius: buttonSizes.borderRadius,
  transition: buttonEffects.transition,
  textAlign: "center" as const,
  width: "100%",
  position: "relative" as const,
  zIndex: buttonEffects.zIndexNormal,
  ":hover": {
    backgroundColor: "#DBEAFE", // 淡蓝色悬停
    transform: buttonEffects.hoverTransform,
    boxShadow: buttonEffects.hoverShadowNeutral,
    zIndex: buttonEffects.zIndexHover,
  },
  ":active": {
    transform: buttonEffects.activeTransform,
    zIndex: buttonEffects.zIndexHover,
  },
}

export const auxiliaryButtonTextStyle = {
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeight,
  color: buttonColors.textPrimary
}

// ==================== 禁用状态样式 ====================
// 主按钮禁用
export const primaryDisabledStyle = {
  cursor: "not-allowed",
  padding: buttonSizes.padding,
  border: buttonSizes.borderWidth + " solid " + buttonColors.disabledBg,
  backgroundColor: buttonColors.disabledBg,
  borderRadius: buttonSizes.borderRadius,
  transition: buttonEffects.transition,
  textAlign: "center" as const,
  width: "100%",
  boxShadow: "none",
}

// 次按钮禁用
export const secondaryDisabledStyle = {
  cursor: "not-allowed",
  padding: buttonSizes.padding,
  border: buttonSizes.borderWidth + " solid " + buttonColors.disabledBorder,
  backgroundColor: buttonColors.secondaryBg,
  borderRadius: buttonSizes.borderRadius,
  transition: buttonEffects.transition,
  textAlign: "center" as const,
  width: "100%",
}

// 次按钮二禁用
export const auxiliaryDisabledStyle = {
  cursor: "not-allowed",
  padding: buttonSizes.padding,
  border: "none",
  backgroundColor: "#E0E4EA", // 加深的灰色
  borderRadius: buttonSizes.borderRadius,
  transition: buttonEffects.transition,
  textAlign: "center" as const,
  width: "100%",
}

export const disabledTextStyle = {
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeight,
  color: buttonColors.textDisabled
}

// ==================== 按钮文本溢出处理样式 ====================
// 用于长文本按钮的文本溢出处理
export const buttonTextOverflowStyle = {
  whiteSpace: "nowrap" as const,
  overflow: "hidden" as const,
  textOverflow: "ellipsis" as const,
}

// ==================== BaseUI Button Overrides ====================
// 用于BaseUI Button组件的overrides配置
export const baseUIButtonOverrides = {
  BaseButton: {
    style: {
      cursor: "pointer",
      padding: buttonSizes.paddingLarge,
      border: "none",
      borderRadius: buttonSizes.borderRadius,
      transition: buttonEffects.transition,
      textAlign: "center" as const,
      fontSize: buttonTypography.fontSize,
      fontWeight: buttonTypography.fontWeightMedium,
      backgroundColor: buttonColors.primary,
      color: buttonColors.text,
      ":hover": {
        backgroundColor: buttonColors.primaryHover,
      },
    }
  }
}

// BaseUI Button - 选中状态
export const baseUISelectedButtonOverrides = {
  BaseButton: {
    style: {
      cursor: "pointer",
      padding: buttonSizes.paddingLarge,
      border: "none",
      borderRadius: buttonSizes.borderRadius,
      transition: buttonEffects.transition,
      textAlign: "center" as const,
      fontSize: buttonTypography.fontSize,
      fontWeight: buttonTypography.fontWeightMedium,
      backgroundColor: buttonColors.primary,
      color: buttonColors.text,
      ":hover": {
        backgroundColor: buttonColors.primaryHover,
      },
    }
  }
}

// BaseUI Button - 危险状态
export const baseUIDangerButtonOverrides = {
  BaseButton: {
    style: {
      cursor: "pointer",
      padding: buttonSizes.paddingLarge,
      border: "none",
      borderRadius: buttonSizes.borderRadius,
      transition: buttonEffects.transition,
      textAlign: "center" as const,
      fontSize: buttonTypography.fontSize,
      fontWeight: buttonTypography.fontWeightMedium,
      backgroundColor: buttonColors.danger,
      color: buttonColors.text,
      ":hover": {
        backgroundColor: buttonColors.dangerHover,
      },
    }
  }
}

// ==================== 兼容旧代码的导出 ====================
// 按钮基础样式（兼容旧代码，映射到次按钮样式）
export const buttonBaseStyle = {
  cursor: "pointer",
  padding: buttonSizes.padding,
  border: buttonSizes.borderWidth + " solid " + buttonColors.secondaryBorder,
  backgroundColor: buttonColors.secondaryBg,
  borderRadius: buttonSizes.borderRadius,
  transition: buttonEffects.transition,
  textAlign: "center" as const,
  flex: "1",
  position: "relative" as const,
  zIndex: buttonEffects.zIndexNormal,
  ":hover": {
    backgroundColor: buttonColors.secondaryHoverBg,
    borderColor: buttonColors.secondaryHoverBorder,
    transform: buttonEffects.hoverTransform,
    boxShadow: buttonEffects.hoverShadowNeutral,
    zIndex: buttonEffects.zIndexHover,
  },
  ":active": {
    transform: buttonEffects.activeTransform,
    zIndex: buttonEffects.zIndexHover,
  },
}

// 按钮文字样式（兼容旧代码，映射到次按钮文字样式）
export const buttonTextStyle = {
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeight,
  color: buttonColors.textPrimary
}

// 按钮容器样式
export const buttonContainerStyle = {
  marginBottom: "1rem",
  display: "flex",
  justifyContent: "center",
  gap: "8px"
}

// 确定并绘图按钮样式（映射到主按钮样式）
export const confirmButtonStyle = primaryButtonStyle

// 保存数据按钮样式（映射到辅助按钮样式）
export const saveButtonStyle = {
  ...auxiliaryButtonStyle,
  marginBottom: "16px",
}

// 删除按钮样式
export const deleteButtonStyle = {
  padding: "0px 4px",
  backgroundColor: buttonColors.danger,
  color: "white",
  border: "none",
  borderRadius: "4px",
  cursor: "pointer",
  fontSize: buttonTypography.fontSize,
  transition: buttonEffects.transition,
  boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
  letterSpacing: "0",
  width: "30px"
}

// 删除按钮悬停事件处理
export const deleteButtonHoverHandlers = {
  onMouseOver: (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = buttonColors.dangerHover;
  },
  onMouseOut: (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = buttonColors.danger;
  }
}

// 置灰按钮样式（兼容旧代码）
export const disabledButtonStyle = primaryDisabledStyle

// 置灰按钮文字样式（兼容旧代码）
export const disabledButtonTextStyle = disabledTextStyle
