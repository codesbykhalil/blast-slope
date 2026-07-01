import { CSSProperties } from "react"

export const tableContainerStyle: CSSProperties = {
  width: "100%",
  backgroundColor: "#ffffff",
  backdropFilter: "none",
  WebkitBackdropFilter: "none",
  fontSize: "12px",
  borderRadius: "10px",
  border: "1px solid rgba(226, 232, 240, 0.95)",
  overflow: "hidden",
  boxShadow: "0 12px 28px rgba(15, 23, 42, 0.06)",
  position: "relative",
}

export const tableStyle: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  backgroundColor: "transparent",
}

export const tableHeaderStyle: CSSProperties = {
  padding: "6px 4px",
  border: "1px solid rgba(226, 232, 240, 0.8)",
  borderBottom: "1px solid rgba(203, 213, 225, 0.95)",
  backgroundColor: "#f8fafc",
  fontWeight: "700",
  fontSize: "11px",
  color: "#475569",
}

export const tableCellStyle: CSSProperties = {
  padding: "4px 3px",
  border: "1px solid rgba(226, 232, 240, 0.72)",
  textAlign: "center",
  backgroundColor: "#ffffff",
  fontSize: "11px",
  color: "#64748b",
}

export const tableInputStyle: CSSProperties = {
  width: "100%",
  textAlign: "center",
  border: "none",
  outline: "none",
  padding: "1px 0",
  backgroundColor: "transparent",
  color: "#334155",
  caretColor: "#2563eb",
  fontSize: "11px",
}

export const panelTableContainerStyle: CSSProperties = {
  ...tableContainerStyle,
}

export const panelTableStyle: CSSProperties = {
  ...tableStyle,
  tableLayout: "fixed",
}

export const panelTableHeaderStyle: CSSProperties = {
  ...tableHeaderStyle,
  textAlign: "center",
  whiteSpace: "nowrap",
}

export const panelTableCellStyle: CSSProperties = {
  ...tableCellStyle,
  height: "32px",
  fontWeight: 400,
}

export const panelTableInputStyle: CSSProperties = {
  ...tableInputStyle,
  height: "100%",
  lineHeight: 1.2,
}

export const compactPanelTableHeaderStyle: CSSProperties = {
  ...panelTableHeaderStyle,
  padding: "6px 2px",
}

export const compactPanelTableCellStyle: CSSProperties = {
  ...panelTableCellStyle,
  padding: "3px 2px",
}

export const compactPanelTableInputStyle: CSSProperties = {
  ...panelTableInputStyle,
}

export const tableSidePagerStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  backgroundColor: "#ffffff",
  border: "1px solid rgba(226, 232, 240, 0.95)",
  borderRadius: "10px",
  boxShadow: "0 12px 28px rgba(15, 23, 42, 0.06)",
  marginLeft: "4px",
  width: "24px",
  overflow: "hidden",
}

export const tableSidePagerButtonStyle: CSSProperties = {
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: "transparent",
  color: "#64748b",
  cursor: "pointer",
  fontSize: "10px",
  userSelect: "none",
}

export const tableSidePagerButtonDisabledStyle: CSSProperties = {
  ...tableSidePagerButtonStyle,
  color: "#cbd5e1",
  cursor: "not-allowed",
}

export const tableSidePagerTextStyle: CSSProperties = {
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#64748b",
  fontSize: "9px",
  borderTop: "1px solid rgba(226, 232, 240, 0.8)",
  borderBottom: "1px solid rgba(226, 232, 240, 0.8)",
  userSelect: "none",
}

export const tablePaginationContainerStyle: CSSProperties = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  gap: "0.25rem",
  marginTop: "0.75rem",
}

export const tablePaginationButtonStyle: CSSProperties = {
  padding: "2px 6px",
  backgroundColor: "#1890ff",
  color: "#ffffff",
  border: "none",
  borderRadius: "4px",
  cursor: "pointer",
  fontSize: "10px",
  lineHeight: 1.4,
}

export const tablePaginationButtonDisabledStyle: CSSProperties = {
  ...tablePaginationButtonStyle,
  backgroundColor: "#d9d9d9",
  cursor: "not-allowed",
}

export const tablePaginationTextStyle: CSSProperties = {
  padding: "2px 6px",
  color: "#666666",
  fontSize: "10px",
}

export const tablePaginationInputStyle: CSSProperties = {
  width: "35px",
  textAlign: "center",
  marginRight: "4px",
  padding: "2px",
  border: "1px solid #d9d9d9",
  borderRadius: "4px",
  fontSize: "10px",
}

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
  height: "12px",
}

export const deleteButtonHoverHandlers = {
  onMouseOver: (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = "#ff7875"
    e.currentTarget.style.transform = "scale(1.05)"
  },
  onMouseOut: (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = "#ff4d4f"
    e.currentTarget.style.transform = "scale(1)"
  },
}

export const typeCellStyle: CSSProperties = {
  padding: "2px 3px",
  border: "1px solid rgba(226, 232, 240, 0.72)",
  textAlign: "center",
  backgroundColor: "#ffffff",
  fontSize: "9px",
  color: "#475569",
}

export const typeIndicatorStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "4px",
}

export const typeDotStyle: CSSProperties = {
  width: "14px",
  height: "14px",
  borderRadius: "50%",
  backgroundColor: "#64748b",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "9px",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
}

export const typeDotTopStyle: CSSProperties = {
  width: "8px",
  height: "8px",
  borderRadius: "50%",
  backgroundColor: "#16a34a",
}

export const typeDotBottomStyle: CSSProperties = {
  width: "8px",
  height: "8px",
  borderRadius: "50%",
  backgroundColor: "#f59e0b",
}

export const typeDotHintStyle: CSSProperties = {
  ...typeDotStyle,
  marginLeft: "5px",
  alignSelf: "center",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  margin: 0,
}
