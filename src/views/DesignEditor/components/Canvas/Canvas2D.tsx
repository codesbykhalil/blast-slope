import React, { useRef } from "react"

interface Canvas2DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

export default function Canvas2D({ canvasRef = useRef<HTMLDivElement>(null) }: Canvas2DProps) {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflowX: "hidden" }}>
      <div ref={canvasRef}
        style={{
          flex: 1,
          height: "100%",
          width: "100%",
          background: "#f5f7fa",
          borderRadius: "8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "18px",
          color: "#666"
        }}>
        2D视图模式
      </div>
    </div>
  )
}