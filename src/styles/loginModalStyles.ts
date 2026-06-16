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

export const AuthHeader = styled("div", {
  minHeight: "40px",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
  gap: "12px",
  marginBottom: "1.4rem",
})

export const AuthTitle = styled("h1", {
  fontSize: "28px",
  fontWeight: "700",
  color: "#1a1a1a",
  textAlign: "left",
  letterSpacing: "-0.02em",
  margin: 0,
  lineHeight: 1.2,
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

export const AuthCloseButton = styled("button", {
  position: "absolute",
  top: "0",
  right: "-44px",
  width: "36px",
  height: "36px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: "#ffffff",
  borderRadius: "50%",
  boxShadow: "0 8px 18px rgba(0, 0, 0, 0.16)",
  fontSize: "18px",
  color: "#111111",
  cursor: "pointer",
  padding: 0,
  lineHeight: 1,
  transition: "background-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease",
  zIndex: 2,
  ":hover": {
    backgroundColor: "#f7f7f7",
    transform: "translateY(-1px)",
    boxShadow: "0 10px 22px rgba(0, 0, 0, 0.2)",
  },
})

// 返回按钮
export const BackButton = styled("button", {
  justifySelf: "start",
  background: "none",
  border: "none",
  fontSize: "20px",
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
  fontSize: "21px",
  fontWeight: "700",
  color: "#1a1a1a",
  textAlign: "center",
  letterSpacing: "-0.02em",
  margin: 0,
  lineHeight: 1.2,
})

// 输入框容器
export const InputWrapper = styled("div", {
  position: "relative",
  width: "100%",
  margin: "0 0 1rem",
})

// 输入框样式
export const StyledInput = styled("input", ({ $hasError }: { $hasError?: boolean }) => ({
  width: "100%",
  padding: "8px 11px",
  fontSize: "13px",
  border: $hasError ? "2px solid #ef4444" : "2px solid #e5e7eb",
  borderRadius: "9px",
  outline: "none",
  transition: "all 0.2s",
  backgroundColor: "#ffffff",
  color: "#1a1a1a",
  boxSizing: "border-box",
  ":focus": {
    borderColor: $hasError ? "#ef4444" : "#333333",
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
}))

export const InputErrorText = styled("div", {
  marginTop: "4px",
  color: "#ef4444",
  fontSize: "11px",
  fontWeight: 500,
  lineHeight: 1.4,
})

// 密码输入框容器
export const PasswordInputWrapper = styled("div", {
  position: "relative",
  width: "100%",
})

// 密码查看/隐藏按钮
export const PasswordToggle = styled("button", {
  position: "absolute",
  right: "7px",
  top: "50%",
  transform: "translateY(-50%)",
  background: "none",
  border: "none",
  cursor: "pointer",
  padding: "2px",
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
  left: "8px",
  top: ($hasValue || $isFocused) ? "0" : "18px",
  transform: ($hasValue || $isFocused) ? "translateY(-50%)" : "translateY(-50%)",
  fontSize: ($hasValue || $isFocused) ? "11px" : "13px",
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
  display: "block",
  margin: "0 auto",
  padding: "9px 18px",
  backgroundColor: "#2855fc",
  color: "#ffffff",
  border: "none",
  borderRadius: "24px",
  fontSize: "14px",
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

export const AuthModalContent = styled("div", {
  width: "728px",
  height: "600px",
  maxWidth: "calc(100vw - 32px)",
  maxHeight: "calc(100vh - 32px)",
  backgroundColor: "#ffffff",
  border: "none",
  borderRadius: "20px",
  boxShadow: "0 20px 60px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05)",
  padding: 0,
  gap: 0,
  overflow: "visible",
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  position: "relative",
  transformOrigin: "center center",
  boxSizing: "border-box",
})

export const AuthFormPanel = styled("div", {
  minWidth: 0,
  padding: "42px 38px",
  display: "flex",
  flexDirection: "column",
  overflowY: "auto",
  backgroundColor: "#ffffff",
  borderTopLeftRadius: "20px",
  borderBottomLeftRadius: "20px",
})

export const AuthVisualPanel = styled("div", {
  minWidth: 0,
  position: "relative",
  overflow: "hidden",
  backgroundColor: "#f3f4f6",
  borderTopRightRadius: "20px",
  borderBottomRightRadius: "20px",
  padding: "42px 38px",
  boxSizing: "border-box",
  cursor: "default",
})

export const AuthInfoTitle = styled("div", {
  color: "#1f2937",
  fontSize: "28px",
  fontWeight: 700,
  lineHeight: 1.25,
  marginBottom: "1.4rem",
})

export const AuthInfoList = styled("div", {
  display: "flex",
  flexDirection: "column",
  gap: "26px",
})

export const AuthInfoItem = styled("div", {
  display: "grid",
  gridTemplateColumns: "34px 1fr",
  columnGap: "14px",
  alignItems: "start",
  color: "#374151",
  cursor: "default",
})

export const AuthInfoIndex = styled("div", {
  width: "34px",
  height: "34px",
  borderRadius: "50%",
  border: "1px solid #9ca3af",
  color: "#374151",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "13px",
  fontWeight: 700,
  boxSizing: "border-box",
})

export const AuthInfoText = styled("div", {
  color: "#374151",
  fontSize: "14px",
  fontWeight: 600,
  lineHeight: 1.45,
})

export const AuthInfoDescription = styled("div", {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: 1.6,
  marginTop: "4px",
})

export const AuthSwitchPrompt = styled("div", {
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "4px",
  margin: "0 0 1rem",
  padding: 0,
  border: "none",
  backgroundColor: "transparent",
  color: "#666666",
  fontSize: "13px",
  lineHeight: 1.5,
  cursor: "default",
})

export const AuthSwitchLink = styled("span", {
  padding: "2px 6px",
  borderRadius: "7px",
  color: "#2855fc",
  fontSize: "13px",
  fontWeight: 600,
  cursor: "pointer",
  transition: "background-color 0.2s ease, color 0.2s ease",
  ":hover": {
    backgroundColor: "#eef6ff",
    color: "#2855fc",
  },
  ":active": {
    backgroundColor: "#dcecff",
    color: "#1e3fd1",
  },
})
