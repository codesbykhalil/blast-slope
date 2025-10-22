import { CSSProperties } from "react"

// 参数输入框容器样式
export const paramInputContainerStyle: CSSProperties = {
  marginBottom: "12px"
}

// 参数标签样式
export const paramLabelStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: "500",
  color: "#000",
  minWidth: "80px"
}

// 参数输入框样式
export const paramInputStyle: CSSProperties = {
  backgroundColor: "#ffffff",
  borderRadius: "4px",
  flex: 1,
  height: "32px"
}

// 参数输入框覆盖样式
export const paramInputOverrides = {
  Input: {
    style: paramInputStyle
  }
}

// 信息图标容器样式
export const infoIconContainerStyle: CSSProperties = {
  position: "relative",
  display: "inline-block",
  marginLeft: "8px",
  cursor: "pointer"
}

// 信息图标样式
export const infoIconStyle: CSSProperties = {
  width: "16px",
  height: "16px",
  borderRadius: "50%",
  backgroundColor: "#666",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "10px",
  color: "white",
  fontWeight: "bold"
}

// 工具提示样式
export const tooltipStyle: CSSProperties = {
  position: "absolute",
  bottom: "100%",
  left: "50%",
  transform: "translateX(-50%)",
  backgroundColor: "#333",
  color: "white",
  padding: "8px 12px",
  borderRadius: "4px",
  fontSize: "11px",
  whiteSpace: "nowrap",
  opacity: 0,
  visibility: "hidden",
  transition: "all 0.2s",
  zIndex: 1000,
  marginBottom: "4px"
}

// 工具提示悬停样式
export const tooltipHoverStyle = {
  ":hover": {
    opacity: "1 !important",
    visibility: "visible !important"
  }
}
