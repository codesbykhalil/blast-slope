import { styled } from "baseui"

// 弹窗遮罩层
export const ModalOverlay = styled("div", {
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: "rgba(0, 0, 0, 0.5)",
  backdropFilter: "blur(8px)",
  WebkitBackdropFilter: "blur(8px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 1000,
})

// 弹窗内容容器
export const ModalContent = styled("div", {
  width: "100%",
  maxWidth: "440px",
  backgroundColor: "rgba(255,255,255,0.98)",
  backdropFilter: "blur(20px) saturate(180%)",
  WebkitBackdropFilter: "blur(20px) saturate(180%)",
  borderRadius: "20px",
  border: "1px solid rgba(255,255,255,0.3)",
  boxShadow: "0 20px 60px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05)",
  padding: "3rem",
  display: "flex",
  flexDirection: "column",
  gap: "2rem",
  position: "relative",
})

// 关闭按钮
export const CloseButton = styled("button", {
  position: "absolute",
  top: "1.5rem",
  right: "1.5rem",
  background: "none",
  border: "none",
  fontSize: "24px",
  color: "#999999",
  cursor: "pointer",
  padding: "4px",
  lineHeight: "1",
  transition: "color 0.2s",
  ":hover": {
    color: "#333333",
  },
})

// 弹窗标题
export const Title = styled("h1", {
  fontSize: "28px",
  fontWeight: "700",
  color: "#1a1a1a",
  textAlign: "center",
  letterSpacing: "-0.02em",
})

// 输入框容器
export const InputWrapper = styled("div", {
  position: "relative",
  marginBottom: "1.5rem",
})

// 输入框样式
export const StyledInput = styled("input", {
  width: "100%",
  padding: "14px 16px",
  fontSize: "15px",
  border: "2px solid #e5e7eb",
  borderRadius: "12px",
  outline: "none",
  transition: "all 0.2s",
  backgroundColor: "#ffffff",
  color: "#1a1a1a",
  "::placeholder": {
    color: "transparent",
  },
  ":focus": {
    borderColor: "#333333",
  },
  // 移除浏览器自动填充的背景色，改为淡灰色
  ":-webkit-autofill": {
    WebkitBoxShadow: "0 0 0 1000px #f5f7fa inset",
    WebkitTextFillColor: "#1a1a1a",
    transition: "background-color 5000s ease-in-out 0s",
  },
  ":-webkit-autofill:hover": {
    WebkitBoxShadow: "0 0 0 1000px #f5f7fa inset",
    WebkitTextFillColor: "#1a1a1a",
  },
  ":-webkit-autofill:focus": {
    WebkitBoxShadow: "0 0 0 1000px #f5f7fa inset",
    WebkitTextFillColor: "#1a1a1a",
  },
  ":-webkit-autofill:active": {
    WebkitBoxShadow: "0 0 0 1000px #f5f7fa inset",
    WebkitTextFillColor: "#1a1a1a",
  },
})

// 密码输入框容器
export const PasswordInputWrapper = styled("div", {
  position: "relative",
  width: "100%",
})

// 密码查看/隐藏按钮
export const PasswordToggle = styled("button", {
  position: "absolute",
  right: "12px",
  top: "50%",
  transform: "translateY(-50%)",
  background: "none",
  border: "none",
  cursor: "pointer",
  padding: "4px",
  color: "#999999",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "color 0.2s",
  ":hover": {
    color: "#666666",
  },
})

// 浮动标签
export const FloatingLabel = styled("label", ({ $hasValue, $isFocused }: { $hasValue: boolean; $isFocused: boolean }) => ({
  position: "absolute",
  left: "12px",
  top: ($hasValue || $isFocused) ? "0" : "50%",
  transform: ($hasValue || $isFocused) ? "translateY(-50%)" : "translateY(-50%)",
  fontSize: ($hasValue || $isFocused) ? "12px" : "15px",
  color: "#666666",
  backgroundColor: "#ffffff",
  padding: "0 4px",
  transition: "all 0.2s",
  pointerEvents: "none",
  fontWeight: "500",
}))

// 登录按钮
export const LoginButtonStyled = styled("button", {
  width: "100%",
  padding: "14px 24px",
  backgroundColor: "#2855fc",
  color: "#ffffff",
  border: "none",
  borderRadius: "24px",
  fontSize: "16px",
  fontWeight: "500",
  cursor: "pointer",
  transition: "all 0.2s",
  ":hover": {
    backgroundColor: "#1e3fd1",
    transform: "translateY(-1px)",
    boxShadow: "0 4px 12px rgba(40, 85, 252, 0.3)",
  },
  ":disabled": {
    opacity: 0.6,
    cursor: "not-allowed",
    transform: "none",
  },
})
