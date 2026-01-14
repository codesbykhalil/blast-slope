import React from "react"

interface DrillPathProps {
  size?: number
  isActive?: boolean
}

export default function DrillPath({ size = 24, isActive = false }: DrillPathProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        transition: "all 0.3s ease",
        transform: isActive ? 'scale(1.05) translateY(-2px)' : 'scale(1)',
        filter: isActive ? 'drop-shadow(0 4px 8px rgba(40, 85, 252, 0.3))' : 'none'
      }}
    >
      {/* 钻孔路径 - 在边坡上钻孔 */}
      {/* 边坡轮廓 */}
      <path
        d="M2 20L8 12L22 12L22 20Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 钻孔1 - 垂直钻入边坡 */}
      <path
        d="M12 8V18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 2"
      />
      {/* 钻孔2 */}
      <path
        d="M17 8V18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 2"
      />
      {/* 钻头1 */}
      <path
        d="M10.5 6L12 8L13.5 6L12 4Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 钻头2 */}
      <path
        d="M15.5 6L17 8L18.5 6L17 4Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 底部地面线 */}
      <path
        d="M2 20H22"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
