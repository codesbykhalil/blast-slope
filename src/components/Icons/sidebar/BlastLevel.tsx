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
      {/* 岩石可爆性 - 岩石从中心爆炸裂开 */}
      {/* 左上碎块 */}
      <path
        d="M3 4L6 3L9 6L7 9L4 8L3 4Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 右上碎块 */}
      <path
        d="M15 3L18 2L21 5L20 9L16 8L15 3Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 左下碎块 */}
      <path
        d="M2 14L4 12L7 14L6 18L3 19L2 14Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 右下碎块 */}
      <path
        d="M17 15L20 14L22 17L21 21L17 20L17 15Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 底部碎块 */}
      <path
        d="M9 18L12 17L15 19L14 22L10 22L9 18Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 中心爆炸点 */}
      <circle
        cx="12"
        cy="12"
        r="2"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        fill="none"
      />
      {/* 爆炸裂纹线 - 从中心向外 */}
      <path
        d="M10 10L7 7"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
      <path
        d="M14 10L17 6"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
      <path
        d="M10 14L6 16"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
      <path
        d="M14 14L18 16"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
      <path
        d="M12 14L12 17"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
    </svg>
  )
}
