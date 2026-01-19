import { CSSProperties } from "react"

/**
 * 字体层次样式系统
 * 层级：组件标题 > 子标题 > 标签 > 数据
 */

// ============ 组件标题样式 ============
// 用于面板顶部的主标题

export const panelTitleStyle: CSSProperties = {
  fontSize: "20px",
  fontWeight: "bold",
  color: "#1a1a1a"
}

export const panelTitleContainerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px"
}

export const panelTitleNumberStyle: CSSProperties = {
  background: "rgb(41, 49, 55)",
  color: "white",
  width: "24px",
  height: "24px",
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "14px"
}

// ============ 子标题样式 ============
// 用于模块内的二级标题

export const sectionTitleStyle: CSSProperties = {
  fontSize: "14px",
  fontWeight: 600,
  color: "#333"
}

export const sectionTitleContainerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  marginBottom: "8px"
}

export const sectionTitleBarStyle: CSSProperties = {
  width: "4px",
  height: "14px",
  backgroundColor: "rgb(41, 49, 55)",
  borderRadius: "2px",
  display: "inline-block"
}

// ============ 标签样式 ============
// 用于表单标签、参数名称等

export const labelStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 400,
  color: "#666"
}

// ============ 数据/内容样式 ============
// 用于表格数据、输入框内容等

export const dataStyle: CSSProperties = {
  fontSize: "11px",
  color: "#999"
}

export const dataInputStyle: CSSProperties = {
  fontSize: "11px",
  color: "#666"
}

// ============ 辅助文字样式 ============
// 用于提示信息、说明文字等

export const hintStyle: CSSProperties = {
  fontSize: "11px",
  color: "#999",
  fontWeight: 400
}

export const linkStyle: CSSProperties = {
  fontSize: "12px",
  color: "#2196f3",
  textDecoration: "underline",
  cursor: "pointer"
}

// ============ 状态文字样式 ============
// 用于成功/错误/警告状态的文字

export const successTextStyle: CSSProperties = {
  fontSize: "12px",
  color: "#28a745"
}

export const errorTextStyle: CSSProperties = {
  fontSize: "12px",
  color: "#dc3545"
}

export const warningTextStyle: CSSProperties = {
  fontSize: "12px",
  color: "#ffc107"
}

// ============ 结果显示框样式 ============
// 用于显示计算结果、识别结果等

export const resultBoxStyle: CSSProperties = {
  width: "100%",
  padding: "8px",
  fontSize: "12px",
  fontWeight: 600,
  backgroundColor: "#E9E9EC",
  borderRadius: "8px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#000000",
  border: "1px solid #E9E9EC",
  boxSizing: "border-box",
  height: "36px"
}

// ============ 成功/失败提示框样式 ============

export const successBoxStyle: CSSProperties = {
  padding: "12px",
  backgroundColor: "#f0fff4",
  borderRadius: "8px",
  fontSize: "12px",
  color: "#28a745"
}

export const errorBoxStyle: CSSProperties = {
  padding: "12px",
  backgroundColor: "#fff5f5",
  borderRadius: "8px",
  fontSize: "12px",
  color: "#dc3545"
}

// ============ 容器间距样式 ============
// 用于统一各个模块容器之间的垂直间距

export const containerSpacingStyle: CSSProperties = {
  marginBottom: "0.75rem"
}
