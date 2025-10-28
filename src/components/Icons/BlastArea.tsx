import React from "react"

interface BlastAreaProps {
  size?: number
  isActive?: boolean
}

export default function BlastArea({ size = 24, isActive = false }: BlastAreaProps) {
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
      {/* 边坡外轮廓 - 俯视图 */}
      <path
        d="M3 4C3 4 5 3 8 3C11 3 13 4 15 4C17 4 19 3 21 3C21 3 22 5 22 8C22 11 21 13 21 15C21 17 22 19 22 21C22 21 20 22 17 22C14 22 12 21 10 21C8 21 6 22 3 22C3 22 2 20 2 17C2 14 3 12 3 10C3 8 2 6 2 4C2 4 3 3 3 4Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 爆破区域 - 不规则多边形 */}
      <path
        d="M8 8L10 7L13 8L15 7L16 9L17 12L16 15L14 16L11 16L9 15L7 12L7 10L8 8Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={isActive ? "rgba(40, 85, 252, 0.1)" : "none"}
      />
      {/* 爆破点标记1 */}
      <circle
        cx="10"
        cy="10"
        r="1.5"
        fill={isActive ? "#2855fc" : "currentColor"}
      />
      {/* 爆破点标记2 */}
      <circle
        cx="14"
        cy="10"
        r="1.5"
        fill={isActive ? "#2855fc" : "currentColor"}
      />
      {/* 爆破点标记3 */}
      <circle
        cx="12"
        cy="13"
        r="1.5"
        fill={isActive ? "#2855fc" : "currentColor"}
      />
    </svg>
  )
}
