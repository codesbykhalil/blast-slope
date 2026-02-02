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
      {/* 原子结构 - 中心核心 + 三个轨道椭圆 */}
      
      {/* 中心核心 - 六边形 */}
      <path
        d="M12 8L14.5 9.5L14.5 12.5L12 14L9.5 12.5L9.5 9.5L12 8Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      
      {/* 轨道1 - 水平椭圆 */}
      <ellipse
        cx="12"
        cy="11"
        rx="9"
        ry="4"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      
      {/* 轨道2 - 倾斜椭圆（左上到右下） */}
      <ellipse
        cx="12"
        cy="11"
        rx="9"
        ry="4"
        transform="rotate(60 12 11)"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      
      {/* 轨道3 - 倾斜椭圆（右上到左下） */}
      <ellipse
        cx="12"
        cy="11"
        rx="9"
        ry="4"
        transform="rotate(-60 12 11)"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
    </svg>
  )
}
