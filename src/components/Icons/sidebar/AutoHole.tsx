import React from "react"

interface AutoHoleProps {
  size?: number
  isActive?: boolean
}

export default function AutoHole({ size = 24, isActive = false }: AutoHoleProps) {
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
      {/* 一键布孔 - 自动排列的炮孔阵列 */}
      {/* 边坡轮廓 */}
      <path
        d="M2 20L2 12L8 8L22 8L22 20Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 炮孔阵列 - 规则排列 */}
      {/* 第一排 */}
      <circle cx="10" cy="11" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="14" cy="11" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="18" cy="11" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      {/* 第二排 */}
      <circle cx="6" cy="14" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="10" cy="14" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="14" cy="14" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="18" cy="14" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      {/* 第三排 */}
      <circle cx="6" cy="17" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="10" cy="17" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="14" cy="17" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      <circle cx="18" cy="17" r="1.2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1.5" fill="none" />
      {/* 一键标记 - 闪电符号 */}
      <path
        d="M4 2L2 5H5L3 8"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
