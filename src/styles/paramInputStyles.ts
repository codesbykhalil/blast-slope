import { CSSProperties } from "react"
import { dataInputStyle, labelStyle, sectionTitleStyle } from "~/styles/typographyStyles"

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

// 参数设计组件的表格式参数控件
export const parameterDesignNativeSelectOptionStyle = {
  textAlign: "center" as const,
  color: "#000000",
  backgroundColor: "#ffffff",
  fontSize: dataInputStyle.fontSize,
  fontWeight: dataInputStyle.fontWeight,
}

export const parameterDesignSectionTitleStyle = {
  ...sectionTitleStyle,
  color: "#111827",
}

export const parameterDesignLabelTextStyle = {
  ...labelStyle,
  color: "#000000",
}

export const parameterDesignValueTextStyle = {
  ...dataInputStyle,
  color: "#000000",
}

export const parameterDesignInputOverrides = {
  Root: {
    style: {
      width: "100%",
      backgroundColor: "transparent",
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      outline: "none",
      transition: "all 0.3s ease",
      display: "flex",
      alignItems: "center",
      position: "relative",
      minHeight: "32px",
    },
  },
  Input: {
    style: {
      backgroundColor: "transparent",
      color: parameterDesignValueTextStyle.color,
      fontSize: parameterDesignValueTextStyle.fontSize,
      fontWeight: parameterDesignValueTextStyle.fontWeight,
      lineHeight: parameterDesignValueTextStyle.lineHeight,
      paddingTop: "8px",
      paddingBottom: "8px",
      paddingLeft: "10px",
      paddingRight: "10px",
      minHeight: "32px",
      outline: "none",
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      transition: "all 0.3s ease",
      textAlign: "center" as const,
      position: "absolute",
      left: "50%",
      transform: "translateX(-50%)",
      width: "calc(100% - 56px)",
      maxWidth: "calc(100% - 56px)",
      boxSizing: "border-box" as const,
      ":focus": {
        outline: "none",
        border: "none",
        borderStyle: "none",
        borderWidth: "0",
        boxShadow: "none",
      },
    },
  },
  InputContainer: {
    style: {
      backgroundColor: "transparent",
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      flex: "1",
      minWidth: "0",
      display: "flex",
      alignItems: "center",
      position: "relative",
      minHeight: "32px",
    },
  },
  EndEnhancer: {
    style: {
      backgroundColor: "transparent",
      paddingRight: "12px",
      paddingLeft: "0",
      color: parameterDesignValueTextStyle.color,
      fontSize: parameterDesignValueTextStyle.fontSize,
      fontWeight: parameterDesignValueTextStyle.fontWeight,
      lineHeight: parameterDesignValueTextStyle.lineHeight,
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      transition: "all 0.3s ease",
      minHeight: "32px",
      display: "flex",
      alignItems: "center",
      justifyContent: "flex-end",
      textAlign: "right" as const,
      position: "absolute",
      right: "0",
      top: "0",
      bottom: "0",
      width: "56px",
      minWidth: "56px",
      maxWidth: "56px",
    },
  },
}

export const parameterDesignTableShellStyle: CSSProperties = {
  width: "100%",
  backgroundColor: "white",
  fontSize: parameterDesignValueTextStyle.fontSize,
  fontWeight: parameterDesignValueTextStyle.fontWeight,
  lineHeight: parameterDesignValueTextStyle.lineHeight,
  overflow: "visible",
}

export const parameterDesignTableStyle: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  overflow: "visible",
}

export const parameterDesignLabelCellStyle: CSSProperties = {
  padding: "6px 8px",
  border: "1px solid #ddd",
  backgroundColor: "#f8f8fb",
  fontSize: parameterDesignLabelTextStyle.fontSize,
  fontWeight: parameterDesignLabelTextStyle.fontWeight,
  lineHeight: parameterDesignLabelTextStyle.lineHeight,
  color: parameterDesignLabelTextStyle.color,
  width: "96px",
  textAlign: "center",
  verticalAlign: "middle",
}

export const parameterDesignValueCellStyle: CSSProperties = {
  padding: "0",
  border: "1px solid #ddd",
}

export const parameterDesignSelectValueCellStyle: CSSProperties = {
  ...parameterDesignValueCellStyle,
  position: "relative",
  overflow: "visible",
  verticalAlign: "middle",
}

export const parameterDesignNativeSelectContainerStyle: CSSProperties = {
  position: "relative",
  width: "100%",
  overflow: "visible",
  zIndex: 1000,
  minHeight: "32px",
  display: "flex",
  alignItems: "center",
}

export const parameterDesignNativeSelectStyle: CSSProperties = {
  display: "block",
  width: "100%",
  padding: "6px 56px 6px 0",
  border: "none",
  backgroundColor: "transparent",
  fontSize: parameterDesignValueTextStyle.fontSize,
  fontWeight: parameterDesignValueTextStyle.fontWeight,
  lineHeight: parameterDesignValueTextStyle.lineHeight,
  color: "transparent",
  height: "32px",
  cursor: "pointer",
  outline: "none",
  appearance: "none",
  WebkitAppearance: "none",
  MozAppearance: "none",
  position: "relative",
  zIndex: 1000,
}

export const parameterDesignNativeSelectDisplayStyle: CSSProperties = {
  position: "absolute",
  top: "50%",
  transform: "translate(-50%, -50%)",
  pointerEvents: "none",
  fontSize: parameterDesignValueTextStyle.fontSize,
  fontWeight: parameterDesignValueTextStyle.fontWeight,
  lineHeight: parameterDesignValueTextStyle.lineHeight,
  color: "#000000",
  zIndex: 2,
  textAlign: "center",
  whiteSpace: "nowrap",
  maxWidth: "calc(100% - 56px)",
  overflow: "hidden",
  textOverflow: "ellipsis",
}

export const parameterDesignNativeSelectArrowStyle: CSSProperties = {
  position: "absolute",
  right: "12px",
  top: "50%",
  transform: "translateY(-50%)",
  pointerEvents: "none",
  fontSize: "10px",
  color: "#000000",
  zIndex: 2,
}

// 工程属性面板
export const propertyPanelStyle = {
  width: "100%",
  backgroundColor: "transparent",
  border: "none",
  borderRadius: 0,
  overflow: "visible",
  boxSizing: "border-box" as const,
}

export const propertyRowStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 88px",
  alignItems: "center",
  columnGap: "6px",
  minHeight: "36px",
  padding: "3px 0",
  borderBottom: "1px solid #eef2f7",
  backgroundColor: "transparent",
  boxSizing: "border-box" as const,
  ":last-child": {
    borderBottom: "none",
  },
}

export const propertyLabelStyle: CSSProperties = {
  ...labelStyle,
  minWidth: 0,
  color: "#475569",
  overflowWrap: "anywhere",
}

export const propertyInputOverrides = {
  Root: {
    style: {
      width: "100%",
      minHeight: "30px",
      backgroundColor: "#f8fafc",
      border: "1px solid #f1f5f9",
      borderRadius: "4px",
      boxShadow: "none",
      transition: "background-color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease",
      ":hover": {
        backgroundColor: "#ffffff",
        borderColor: "#cbd5e1",
      },
      ":focus-within": {
        backgroundColor: "#ffffff",
        borderColor: "#2855fc",
        boxShadow: "0 0 0 2px rgba(40, 85, 252, 0.14)",
      },
    },
  },
  InputContainer: {
    style: {
      minHeight: "28px",
      backgroundColor: "transparent",
      border: "none",
      boxShadow: "none",
    },
  },
  Input: {
    style: {
      minHeight: "28px",
      paddingTop: "0",
      paddingBottom: "0",
      paddingLeft: "5px",
      paddingRight: "5px",
      backgroundColor: "transparent",
      color: "#111827",
      fontSize: dataInputStyle.fontSize,
      fontWeight: dataInputStyle.fontWeight,
      lineHeight: dataInputStyle.lineHeight,
      textAlign: "right" as const,
      fontVariantNumeric: "tabular-nums",
      boxShadow: "none",
      outline: "none",
    },
  },
  EndEnhancer: {
    style: {
      minHeight: "20px",
      minWidth: "26px",
      paddingLeft: "6px",
      paddingRight: "6px",
      backgroundColor: "transparent",
      color: "#64748b",
      fontSize: dataInputStyle.fontSize,
      fontWeight: dataInputStyle.fontWeight,
      lineHeight: dataInputStyle.lineHeight,
      justifyContent: "center",
      whiteSpace: "nowrap" as const,
      boxSizing: "border-box" as const,
    },
  },
}

export const propertyToggleStyle = {
  appearance: "none" as const,
  WebkitAppearance: "none" as const,
  position: "relative" as const,
  justifySelf: "end",
  width: "32px",
  height: "18px",
  margin: 0,
  border: "1px solid #cbd5e1",
  borderRadius: "9px",
  backgroundColor: "#cbd5e1",
  cursor: "pointer",
  transition: "background-color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease",
  "::after": {
    content: '\"\"',
    position: "absolute" as const,
    top: "2px",
    left: "2px",
    width: "12px",
    height: "12px",
    borderRadius: "50%",
    backgroundColor: "#ffffff",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.2)",
    transition: "transform 0.16s ease",
  },
  ":checked": {
    backgroundColor: "#2855fc",
    borderColor: "#2855fc",
  },
  ":checked::after": {
    transform: "translateX(14px)",
  },
  ":focus-visible": {
    outline: "none",
    boxShadow: "0 0 0 3px rgba(40, 85, 252, 0.16)",
  },
}
