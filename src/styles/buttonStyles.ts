// 按钮相关样式定义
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

// ==================== 主按钮样式====================
// 蓝色填充 + 白色文字，视觉权重最高
export const primaryButtonStyle = {
  cursor: "pointer",
  padding: "8px",
  border: "1px solid " + buttonColors.primary,
  backgroundColor: buttonColors.primary,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center" as const,
  width: "100%",
  ":hover": {
    backgroundColor: buttonColors.primaryHover,
    borderColor: buttonColors.primaryHover,
  },
}

// 主按钮样式 - 用于文件上传等需要相对定位的场景
export const primaryButtonStyleWithPosition = {
  ...primaryButtonStyle,
  position: "relative" as const,
  flex: "none" as const,
}

export const primaryButtonTextStyle = {
  fontSize: "12px",
  fontWeight: "600",
  color: buttonColors.text
}

// ==================== 次按钮样式====================
// 白色背景 + 蓝色边框 + 蓝色文字，降低视觉权重
export const secondaryButtonStyle = {
  cursor: "pointer",
  padding: "8px",
  border: "1px solid " + buttonColors.secondaryBorder,
  backgroundColor: buttonColors.secondaryBg,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center" as const,
  width: "100%",
  ":hover": {
    backgroundColor: buttonColors.secondaryHoverBg,
    borderColor: buttonColors.secondaryHoverBorder,
  },
}

export const secondaryButtonTextStyle = {
  fontSize: "12px",
  fontWeight: "600",
  color: buttonColors.textPrimary
}

// ==================== 次按钮样式二====================
// 淡蓝背景 + 蓝色文字，弱化非核心操作
export const auxiliaryButtonStyle = {
  cursor: "pointer",
  padding: "8px",
  border: "none",
  backgroundColor: buttonColors.secondaryHoverBg, // 淡蓝色常态 #EFF6FF
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center" as const,
  width: "100%",
  ":hover": {
    backgroundColor: "#DBEAFE", // 淡蓝色悬停
  },
}

export const auxiliaryButtonTextStyle = {
  fontSize: "12px",
  fontWeight: "600",
  color: buttonColors.textPrimary
}

// ==================== 禁用状态样式 ====================
// 主按钮禁用
export const primaryDisabledStyle = {
  cursor: "not-allowed",
  padding: "8px",
  border: "1px solid " + buttonColors.disabledBg,
  backgroundColor: buttonColors.disabledBg,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center" as const,
  width: "100%",
  boxShadow: "none",
}

// 次按钮禁用
export const secondaryDisabledStyle = {
  cursor: "not-allowed",
  padding: "8px",
  border: "1px solid " + buttonColors.disabledBorder,
  backgroundColor: buttonColors.secondaryBg,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center" as const,
  width: "100%",
}

// 次按钮二禁用
export const auxiliaryDisabledStyle = {
  cursor: "not-allowed",
  padding: "8px",
  border: "none",
  backgroundColor: "#E0E4EA", // 加深的灰色
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center" as const,
  width: "100%",
}

export const disabledTextStyle = {
  fontSize: "12px",
  fontWeight: "600",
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
      padding: "12px",
      border: "none",
      borderRadius: "8px",
      transition: "all 0.2s",
      textAlign: "center" as const,
      fontSize: "12px",
      fontWeight: "500",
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
      padding: "12px",
      border: "none",
      borderRadius: "8px",
      transition: "all 0.2s",
      textAlign: "center" as const,
      fontSize: "12px",
      fontWeight: "500",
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
      padding: "12px",
      border: "none",
      borderRadius: "8px",
      transition: "all 0.2s",
      textAlign: "center" as const,
      fontSize: "12px",
      fontWeight: "500",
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
  padding: "8px",
  border: "1px solid " + buttonColors.secondaryBorder,
  backgroundColor: buttonColors.secondaryBg,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center" as const,
  flex: "1",
  ":hover": {
    backgroundColor: buttonColors.secondaryHoverBg,
    borderColor: buttonColors.secondaryHoverBorder,
  },
}

// 按钮文字样式（兼容旧代码，映射到次按钮文字样式）
export const buttonTextStyle = {
  fontSize: "12px",
  fontWeight: "600",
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
  fontSize: "12px",
  transition: "all 0.3s ease",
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
