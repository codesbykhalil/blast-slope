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
      {/* 岩体结构 - 两级斜阶梯状边坡 */}
      {/* 整体轮廓 - 斜向阶梯 */}
      <path
        d="M2 20L2 14L6 12L6 8L10 6L10 3L22 3L22 20Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 第一级斜坡面 */}
      <path
        d="M10 3L6 8"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 第二级斜坡面 */}
      <path
        d="M6 12L2 14"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 台阶面纹理 */}
      <path
        d="M12 5H18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M8 10H18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M4 17H18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />
    </svg>
  )
}
