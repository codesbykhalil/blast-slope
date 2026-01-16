import { CSSProperties } from "react"

// 表格容器样式 - 磨砂效果，圆角边框，轻微阴影，淡蓝色边框（最外圈）
export const tableContainerStyle: CSSProperties = {
  width: "100%",
  backgroundColor: "rgba(248, 252, 255, 0.6)", // 调淡蓝色背景
  backdropFilter: "blur(25px) saturate(200%)",
  WebkitBackdropFilter: "blur(25px) saturate(200%)",
  fontSize: "12px",
  borderRadius: "8px",
  border: "1px solid rgba(255, 255, 255, 0.2)", // 与单元格边框颜色一致
  overflow: "hidden",
  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.4)",
  position: "relative"
}

// 表格基础样式 - 透明背景，边框合并
export const tableStyle: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  backgroundColor: "transparent"
}

// 表格头部样式 - 半透明背景，底部边框，让磨砂效果透过来
export const tableHeaderStyle: CSSProperties = {
  padding: "2px 3px",
  border: "1px solid rgba(255, 255, 255, 0.2)", // 恢复为白色边框，与单元格一致
  borderBottom: "1px solid rgba(0, 0, 0, 0.1)",
  backgroundColor: "rgba(248, 248, 251, 0.4)",
  fontWeight: "600",
  fontSize: "11px",
  color: "#666"  // 表头用中灰色，区分数据
}

// 表格单元格样式 - 透明背景，让磨砂效果透过来
export const tableCellStyle: CSSProperties = {
  padding: "1px 3px",
  border: "1px solid rgba(255, 255, 255, 0.2)", // 恢复为白色边框，与最外圈一致
  textAlign: "center",
  backgroundColor: "transparent",
  fontSize: "11px",
  color: "#999"  // 数据用浅灰色，降低视觉权重
}

// 表格输入框样式 - 透明背景，无边框，超紧凑内边距
export const tableInputStyle: CSSProperties = {
  width: "100%",
  textAlign: "center",
  border: "none",
  outline: "none",
  padding: "0px",
  backgroundColor: "transparent",
  color: "#666",  // 输入数据用中灰色
  caretColor: "#2D3748",
  fontSize: "11px"
}

// 删除按钮样式 - 红色背景，超紧凑尺寸
export const deleteButtonStyle: CSSProperties = {
  padding: "0px 2px",
  backgroundColor: "#ff4d4f",
  color: "white",
  border: "none",
  borderRadius: "2px",
  cursor: "pointer",
  fontSize: "8px",
  transition: "all 0.3s ease",
  boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
  letterSpacing: "0",
  minWidth: "16px",
  height: "12px"
}

// 删除按钮悬停效果处理器
export const deleteButtonHoverHandlers = {
  onMouseOver: (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = "#ff7875";
    e.currentTarget.style.transform = "scale(1.05)";
  },
  onMouseOut: (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = "#ff4d4f";
    e.currentTarget.style.transform = "scale(1)";
  },
}

// 类型单元格样式 - 用于显示坡顶点/坡脚点类型
export const typeCellStyle: CSSProperties = {
  padding: "1px 3px",
  border: "1px solid rgba(221, 221, 221, 0.2)",
  textAlign: "center",
  backgroundColor: "transparent",
  fontSize: "9px",
  color: "#666"
}

// 类型指示器容器样式 - 水平排列圆点和文字
export const typeIndicatorStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "4px"
}

// 类型圆点基础样式（带"i"符号的统一样式）- 减小尺寸
export const typeDotStyle: CSSProperties = {
  width: "14px", // 从16px减小到14px
  height: "14px", // 从16px减小到14px
  borderRadius: "50%",
  backgroundColor: "#666",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "9px", // 从10px减小到9px，保持比例
  color: "white",
  fontWeight: "bold",
  cursor: "pointer"
}

// 坡顶点圆点样式 - 绿色（保持原有的小圆点，用于表格内）
export const typeDotTopStyle: CSSProperties = {
  width: "8px",
  height: "8px",
  borderRadius: "50%",
  backgroundColor: "#28a745"
}

// 坡脚点圆点样式 - 橙色（保持原有的小圆点，用于表格内）
export const typeDotBottomStyle: CSSProperties = {
  width: "8px",
  height: "8px",
  borderRadius: "50%",
  backgroundColor: "#ffa500"
}

// 选点提示圆点样式
export const typeDotHintStyle: CSSProperties = {
  ...typeDotStyle,
  marginLeft: "5px", // 减小间距
  alignSelf: "center", // 确保垂直居中对齐
  display: "flex", // 确保flex布局生效
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0, // 防止flex容器中缩小
  margin: 0
}
