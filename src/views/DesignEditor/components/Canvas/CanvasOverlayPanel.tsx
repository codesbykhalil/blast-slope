import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { createPortal } from "react-dom"

export const CANVAS_OVERLAY_HOST_ID = "EditorCanvasOverlayHost"

export function CanvasOverlayHost() {
  return (
    <div
      id={CANVAS_OVERLAY_HOST_ID}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 2300,
        pointerEvents: "none",
      }}
    />
  )
}

interface CanvasOverlayPanelProps {
  open: boolean
  title: string
  children: ReactNode
  contentStyle?: CSSProperties
}

export default function CanvasOverlayPanel({
  open,
  title,
  children,
  contentStyle,
}: CanvasOverlayPanelProps) {
  const [host, setHost] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setHost(document.getElementById(CANVAS_OVERLAY_HOST_ID))
  }, [])

  if (!host) return null

  return createPortal(
    <section
      aria-hidden={!open}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 1,
        display: "flex",
        flexDirection: "column",
        padding: "12px",
        background: "rgba(250,250,250,0.98)",
        visibility: open ? "visible" : "hidden",
        opacity: open ? 1 : 0,
        transform: open ? "translateX(0)" : "translateX(-12px)",
        transition: "opacity 160ms ease, transform 160ms ease",
        pointerEvents: open ? "auto" : "none",
        willChange: "opacity, transform",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          minHeight: "24px",
          marginBottom: "8px",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 600, color: "#333" }}>
          {title}
        </h2>
      </header>

      <div
        style={{
          flex: 1,
          width: "100%",
          minHeight: 0,
          position: "relative",
          overflow: "hidden",
          ...contentStyle,
        }}
      >
        {children}
      </div>
    </section>,
    host
  )
}
