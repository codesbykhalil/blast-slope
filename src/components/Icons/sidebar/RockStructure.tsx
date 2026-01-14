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
      {/* 岩体结构 - 两级台阶状边坡 */}
      {/* 主轮廓：左下起点 → 斜坡上升 → 第一级平台 → 斜坡上升 → 第二级平台 → 斜坡下降 → 右下终点 */}
      <path
        d="M2 20L5 14L9 14L11 8L16 8L19 5L22 12L22 20Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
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
