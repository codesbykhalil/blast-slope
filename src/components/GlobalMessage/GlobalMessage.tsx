import { useEffect, useState } from "react"
import { styled } from "baseui"
import { GlobalMessagePayload, subscribeGlobalMessage } from "./messageBus"

const MessageViewport = styled("div", {
  position: "fixed",
  top: "18px",
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: 5000,
  pointerEvents: "none",
})

const MessageCard = styled<"div", { $visible: boolean }>("div", ({ $visible }) => ({
  minWidth: "220px",
  maxWidth: "420px",
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "10px 44px 10px 16px",
  color: "#111111",
  backgroundColor: "#ffffff",
  borderRadius: "10px",
  boxShadow: "0 10px 28px rgba(15, 23, 42, 0.14), 0 1px 3px rgba(15, 23, 42, 0.08)",
  fontSize: "14px",
  fontWeight: 500,
  lineHeight: 1.4,
  opacity: $visible ? 1 : 0,
  transform: $visible ? "translateY(0) scale(1)" : "translateY(-8px) scale(0.98)",
  transition: "opacity 160ms ease, transform 160ms ease",
}))

const IconWrap = styled<"span", { $type: GlobalMessagePayload["type"] }>("span", ({ $type }) => ({
  position: "absolute",
  right: "16px",
  top: "50%",
  transform: "translateY(-50%)",
  width: "18px",
  height: "18px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  color: $type === "success" ? "#16a34a" : "#dc2626",
}))

function MessageIcon({ type }: { type: GlobalMessagePayload["type"] }) {
  if (type === "success") {
    return (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <circle cx="9" cy="9" r="8" stroke="currentColor" strokeWidth="1.8" />
        <path d="M5.25 9.15L7.75 11.55L12.85 6.45" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M6.4 6.4L11.6 11.6M11.6 6.4L6.4 11.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function GlobalMessageHost() {
  const [message, setMessage] = useState<GlobalMessagePayload | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    return subscribeGlobalMessage((nextMessage) => {
      setMessage(nextMessage)
      requestAnimationFrame(() => setVisible(true))
    })
  }, [])

  useEffect(() => {
    if (!message) return

    const hideTimer = window.setTimeout(() => {
      setVisible(false)
    }, message.duration)
    const removeTimer = window.setTimeout(() => {
      setMessage(null)
    }, message.duration + 180)

    return () => {
      window.clearTimeout(hideTimer)
      window.clearTimeout(removeTimer)
    }
  }, [message])

  if (!message) return null

  return (
    <MessageViewport>
      <MessageCard $visible={visible}>
        <span style={{ width: "100%", textAlign: "center" }}>{message.text}</span>
        <IconWrap $type={message.type}>
          <MessageIcon type={message.type} />
        </IconWrap>
      </MessageCard>
    </MessageViewport>
  )
}

export default GlobalMessageHost
