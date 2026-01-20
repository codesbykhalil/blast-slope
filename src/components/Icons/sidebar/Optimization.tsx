import React from "react"

interface OptimizationProps {
  size?: number
  isActive?: boolean
}

export default function Optimization({ size = 24, isActive = false }: OptimizationProps) {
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
      {/* 方案优化 - 齿轮+向上趋势箭头 */}
      {/* 齿轮 */}
      <circle
        cx="12"
        cy="12"
        r="3"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M12 2V5M12 19V22M22 12H19M5 12H2M19.07 4.93L17 7M7 17L4.93 19.07M19.07 19.07L17 17M7 7L4.93 4.93"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 向上趋势箭头 */}
      <path
        d="M16 8L20 4L16 4"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M20 4L16 8"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
