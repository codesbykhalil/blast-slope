import React from "react"

interface RockSpeciesProps {
  size?: number
  isActive?: boolean
}

export default function RockSpecies({ size = 24, isActive = false }: RockSpeciesProps) {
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
      {/* 岩石种类 - 堆叠的不规则岩石块 */}
      {/* 底层左侧石块 */}
      <path
        d="M2 21L3 18L6 17L8 19L7 21H2Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 底层中间石块 */}
      <path
        d="M7 21L9 17L13 18L12 21H7Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 底层右侧石块 */}
      <path
        d="M12 21L14 18L17 17L19 19L18 21H12Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 底层最右小石块 */}
      <path
        d="M18 21L20 19L22 20L21 21H18Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 中层左侧不规则石块 */}
      <path
        d="M4 17L5 14L8 13L10 15L9 17L6 17L4 17Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 中层中间大石块 */}
      <path
        d="M9 16L10 12L14 11L16 13L15 17L12 17L9 16Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 中层右侧石块 */}
      <path
        d="M15 16L17 13L20 14L19 17L16 17L15 16Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 顶层左侧石块 - 加大 */}
      <path
        d="M5 13L7 8L11 9L12 12L9 13L5 13Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 顶层右侧石块 - 加大 */}
      <path
        d="M12 12L14 7L18 8L17 12L14 13L12 12Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
