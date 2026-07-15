import { useEffect, useId, useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { useStyletron } from "baseui"
import { buttonColors, buttonEffects, buttonTypography } from "~/styles/buttonStyles"

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}

const dialogButtonStyle = {
  flex: "0 0 88px",
  minWidth: 0,
  height: "32px",
  padding: "0 10px",
  borderRadius: "16px",
  border: "1px solid rgba(148, 163, 184, 0.32)",
  backgroundColor: "#ffffff",
  color: "#334155",
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeightMedium,
  lineHeight: 1,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  boxSizing: "border-box" as const,
  whiteSpace: "nowrap" as const,
  transition: buttonEffects.transition,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  ":hover": {
    backgroundColor: "#f8fafc",
    borderColor: "rgba(148, 163, 184, 0.42)",
  },
  ":active": {
    backgroundColor: "#f1f5f9",
    borderColor: "rgba(148, 163, 184, 0.52)",
  },
  ":focus-visible": {
    outline: "2px solid rgba(40, 85, 252, 0.28)",
    outlineOffset: "2px",
  },
}

const dialogDangerButtonStyle = {
  ...dialogButtonStyle,
  color: "#ffffff",
  borderColor: buttonColors.danger,
  backgroundColor: buttonColors.danger,
  ":hover": {
    color: "#ffffff",
    borderColor: "#d9363e",
    backgroundColor: "#d9363e",
  },
  ":active": {
    color: "#ffffff",
    borderColor: "#b91c1c",
    backgroundColor: "#b91c1c",
  },
  ":focus-visible": {
    outline: "2px solid rgba(255, 77, 79, 0.3)",
    outlineOffset: "2px",
  },
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [css] = useStyletron()
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const onCancelRef = useRef(onCancel)
  const titleId = useId()

  useEffect(() => {
    onCancelRef.current = onCancel
  }, [onCancel])

  useEffect(() => {
    if (!open) return

    const frameId = window.requestAnimationFrame(() => {
      cancelButtonRef.current?.focus()
    })
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancelRef.current()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        backgroundColor: "rgba(15, 23, 42, 0.42)",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          width: "min(360px, 100%)",
          padding: "24px",
          borderRadius: "8px",
          backgroundColor: "#ffffff",
          boxShadow: "0 16px 40px rgba(15, 23, 42, 0.22)",
        }}
      >
        <h2
          id={titleId}
          style={{
            margin: 0,
            color: "#1f2937",
            fontSize: "16px",
            fontWeight: 600,
            lineHeight: 1.4,
          }}
        >
          {title}
        </h2>
        <div
          style={{
            margin: "10px 0 20px",
            color: "#64748b",
            fontSize: "13px",
            lineHeight: 1.6,
          }}
        >
          {description}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className={css(dialogButtonStyle)}
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={css(dialogDangerButtonStyle)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
