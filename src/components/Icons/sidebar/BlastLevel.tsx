import React from "react"

interface BlastLevelProps {
  size?: number
  isActive?: boolean
}

export default function BlastLevel({ size = 24, isActive = false }: BlastLevelProps) {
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
      {/* 岩石可爆性 - 爆炸飞散效果 */}
      {/* 中心爆炸核心 - 不规则形状 */}
      <path
        d="M9 9L11 7L13 9L15 8L14 11L16 12L14 14L15 16L12 15L10 17L10 14L7 13L9 11L8 9L9 9Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 左上 */}
      <path
        d="M6 5L7 3L9 4L8 6L6 5Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 上 */}
      <path
        d="M11 3L13 2L14 4L12 5L11 3Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 右上 */}
      <path
        d="M17 4L19 3L20 5L18 6L17 4Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 左 */}
      <path
        d="M3 10L5 9L5 12L3 12L3 10Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 右 */}
      <path
        d="M19 11L21 10L22 13L20 13L19 11Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 左下 */}
      <path
        d="M4 17L6 16L7 19L5 20L4 17Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 下 */}
      <path
        d="M11 19L13 18L14 21L11 21L11 19Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 向外飞散的碎块 - 右下 */}
      <path
        d="M18 17L20 16L21 19L19 20L18 17Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 小碎屑点 - 散布在周围 */}
      <circle cx="4" cy="6" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} />
      <circle cx="20" cy="8" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} />
      <circle cx="2" cy="14" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} />
      <circle cx="22" cy="16" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} />
      <circle cx="8" cy="21" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} />
      <circle cx="17" cy="21" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} />
    </svg>
  )
}
