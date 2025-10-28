import React from "react"

interface ImportProps {
  size?: number
  isActive?: boolean
}

export default function Import({ size = 24, isActive = false }: ImportProps) {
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
      {/* 边坡地形轮廓 - 侧面视图，呈现坡面形状 */}
      <path
        d="M3 18L8 12L13 14L18 8L21 10"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 地形等高线1 */}
      <path
        d="M4 15C6 14 10 13 14 13C17 13 19 14 20 15"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.6"
      />
      {/* 地形等高线2 */}
      <path
        d="M5 19C8 18 12 17.5 16 17.5C18 17.5 19.5 18 20 19"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.6"
      />
      {/* 地面基线 */}
      <path
        d="M2 21H22"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 导入箭头 - 向下 */}
      <path
        d="M12 2V8M12 8L9 5M12 8L15 5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
