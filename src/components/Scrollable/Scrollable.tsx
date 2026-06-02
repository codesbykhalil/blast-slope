import Scrollbars from "@layerhub-io/react-custom-scrollbar"
import React from "react"

export default function ({ children, autoHide }: { children: React.ReactNode; autoHide?: boolean }) {
  return (
    <div style={{ flex: 1, position: "relative" }}>
      <div style={{ height: "100%", width: "100%", position: "absolute", overflow: "hidden" }}>
        <Scrollbars autoHide={autoHide}>
          <div style={{ paddingRight: 14, boxSizing: 'border-box' }}>{children}</div>
        </Scrollbars>
      </div>
    </div>
  )
}
