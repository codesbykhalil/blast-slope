import { CSSProperties } from "react"

/**
 * 优化的字体层次样式系统
 * 标准化字号、行高、字重，提升视觉层次和可读性
 * 层级：组件标题 > 子标题 > 标签 > 数据
 */

// ============ 字体基础规范 ============
// 字号：24px, 16px, 14px, 12px, 11px
// 行高：标题 1.2, 正文 1.5
// 字重：700 Bold, 600 SemiBold, 500 Medium, 400 Regular

// ============ 组件标题样式 ============
// 用于面板顶部的主标题

export const panelTitleStyle: CSSProperties = {
  fontSize: "20px",
  fontWeight: 700,
  lineHeight: 1.2,
  color: "#1a1a1a",
  letterSpacing: "-0.01em"
}

export const panelTitleContainerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px"
}

export const panelTitleNumberStyle: CSSProperties = {
  background: "rgb(41, 49, 55)",
  color: "#ffffff",
  width: "24px",
  height: "24px",
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "14px",
  fontWeight: 600,
  lineHeight: 1
}

// ============ 子标题样式 ============
// 用于模块内的二级标题

export const sectionTitleStyle: CSSProperties = {
  fontSize: "14px",
  fontWeight: 600,
  lineHeight: 1.2,
  color: "#333333",
  letterSpacing: "-0.005em"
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
  display: "inline-block",
  flexShrink: 0
}

// ============ 标签样式 ============
// 用于表单标签、参数名称等

export const labelStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#666666"
}

// ============ 列表项标题样式 ============
// 用于列表中的项目标题，层级低于子标题

export const listItemTitleStyle: CSSProperties = {
  fontSize: "13px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#333333"
}

// ============ 数据/内容样式 ============
// 用于表格数据、输入框内容等

export const dataStyle: CSSProperties = {
  fontSize: "11px",
  fontWeight: 400,
  lineHeight: 1.5,
  color: "#999999"
}

export const dataInputStyle: CSSProperties = {
  fontSize: "11px",
  fontWeight: 400,
  lineHeight: 1.5,
  color: "#666666"
}

// ============ 辅助文字样式 ============
// 用于提示信息、说明文字等

export const hintStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 400,
  lineHeight: 1.5,
  color: "#999999"
}

export const linkStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#2196f3",
  textDecoration: "underline",
  cursor: "pointer"
}

// ============ 状态文字样式 ============
// 用于成功/错误/警告状态的文字

export const successTextStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#28a745"
}

export const errorTextStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#dc3545"
}

export const warningTextStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#ffc107"
}

// ============ 文件名显示样式 ============
// 用于显示导入的文件名

export const fileNameStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#666666"
}

// ============ 结果显示框样式 ============
// 用于显示计算结果、识别结果等

export const resultBoxStyle: CSSProperties = {
  width: "100%",
  padding: "8px",
  fontSize: "12px",
  fontWeight: 600,
  lineHeight: 1.5,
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
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#28a745"
}

export const errorBoxStyle: CSSProperties = {
  padding: "12px",
  backgroundColor: "#fff5f5",
  borderRadius: "8px",
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1.5,
  color: "#dc3545"
}

// ============ 容器间距样式 ============
// 用于统一各个模块容器之间的垂直间距

export const containerSpacingStyle: CSSProperties = {
  marginBottom: "0.75rem"
}
