// 按钮相关样式定义
export const buttonColors = {
  primary: '#3b82f6',
  background: '#3b82f6',
  backgroundHover: '#2563eb',
  text: '#ffffff',
  danger: '#ff4d4f',
  dangerHover: '#ff7875'
}

// 按钮基础样式
export const buttonBaseStyle = {
  cursor: "pointer",
  padding: "8px",
  border: "none",
  backgroundColor: buttonColors.background,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center",
  flex: "1",
  ":hover": {
    backgroundColor: buttonColors.backgroundHover,
  },
}

// 按钮文字样式
export const buttonTextStyle = {
  fontSize: "12px",
  fontWeight: "600",
  color: buttonColors.text
}

// 按钮容器样式
export const buttonContainerStyle = {
  marginBottom: "1rem",
  display: "flex",
  justifyContent: "center",
  gap: "8px"
}

// 确定并绘图按钮样式
export const confirmButtonStyle = {
  cursor: "default",
  padding: "8px",
  border: "none",
  backgroundColor: buttonColors.background,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center",
  width: "100%",
  ":hover": {
    backgroundColor: buttonColors.backgroundHover,
  },
}

// 保存数据按钮样式
export const saveButtonStyle = {
  cursor: "pointer",
  padding: "8px",
  border: "none",
  backgroundColor: buttonColors.background,
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center",
  marginBottom: "16px",
  ":hover": {
    backgroundColor: buttonColors.backgroundHover,
  },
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

// 置灰按钮样式 - 用于无数据时的禁用状态
export const disabledButtonStyle = {
  cursor: "not-allowed",
  padding: "8px",
  border: "none",
  backgroundColor: "#f5f5f5",
  borderRadius: "8px",
  transition: "all 0.2s",
  textAlign: "center",
  width: "100%",
  opacity: 0.6
}

// 置灰按钮文字样式
export const disabledButtonTextStyle = {
  fontSize: "12px",
  fontWeight: "600",
  color: "#999999",
}
