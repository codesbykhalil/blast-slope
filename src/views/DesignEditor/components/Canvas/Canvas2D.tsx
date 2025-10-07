import React, { useRef } from "react"
import { useModelStore } from "../../../../store/modelStore"

interface Canvas3DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

export default function Canvas3D({ canvasRef = useRef<HTMLDivElement>(null) }: Canvas3DProps) {
  // 从 modelStore 获取 PLY 文件 URL 和文件类型（保留这个以便将来可能的扩展）
  const { plyFileUrl, fileType } = useModelStore();

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflowX: "hidden" }}>
      <div ref={canvasRef}
        style={{
          flex: 1,
          height: "120%",
          width: "100%",
          background: "#f5f7fa",
          borderRadius: "8px",
        }}>
        <iframe src="static/three2.html" style={{
          width: "100%",
          height: "100%",
          overflow: "hidden",
        }}></iframe>
      </div>
    </div>
  )
}