import React from "react"

interface RockStructureProps {
  size?: number
  isActive?: boolean
}

export default function RockStructure({ size = 24, isActive = false }: RockStructureProps) {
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
      {/* 岩体结构 - 边坡分层结构示意 */}
      {/* 边坡轮廓线 - 从左上到右下的斜坡 */}
      <path
        d="M3 6L12 3L21 8"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 第一层岩层 */}
      <path
        d="M4 9L11 6.5L20 10.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 第二层岩层 */}
      <path
        d="M5 12L10 10L19 13"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 第三层岩层 */}
      <path
        d="M6 15L9 13.5L18 16"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 底部基岩 */}
      <path
        d="M3 21H21"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 左侧边坡面 */}
      <path
        d="M3 6V21"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 右侧边坡面 */}
      <path
        d="M21 8V21"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 岩层节理/裂隙标记 - 小竖线 */}
      <path
        d="M8 7.5V9.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M14 5.5V7.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M16 9V11"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M12 11V13"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M15 14V16"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}
