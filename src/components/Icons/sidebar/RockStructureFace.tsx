import React from "react"

interface RockStructureFaceProps {
  size?: number
  isActive?: boolean
}

export default function RockStructureFace({ size = 24, isActive = false }: RockStructureFaceProps) {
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
      {/* 岩石结构面 - 左上岩石压在右下岩石之上 */}
      {/* 右下岩石 - 只画露出的部分 */}
      <path
        d="M16 14L20 9L22 14L21 21L14 22L7 20L6 15L10 14"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 右下岩石纹理 */}
      <path
        d="M11 17L15 18L19 16"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />
      {/* 左上岩石 - 完整绘制 */}
      <path
        d="M2 8L4 2L14 2L17 6L16 14L10 16L3 14L2 8Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 左上岩石纹理 */}
      <path
        d="M5 5L9 6L13 4"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M4 10L8 11L12 10"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />
    </svg>
  )
}
