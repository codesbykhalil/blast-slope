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
      {/* 岩石结构面 - 边坡与岩层 */}
      {/* 边坡轮廓线 */}
      <path
        d="M3 20L8 12L14 8L20 4"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 岩层结构线1 - 与边坡平行 */}
      <path
        d="M5 20L10 13L15 10L19 7"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.7"
      />
      {/* 岩层结构线2 */}
      <path
        d="M8 20L12 15L16 12L19 10"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.7"
      />
      {/* 岩层结构线3 */}
      <path
        d="M12 20L15 16L18 14"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.7"
      />
      {/* 底部地面线 */}
      <path
        d="M2 21H22"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 岩石纹理点 */}
      <circle cx="6" cy="17" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} opacity="0.5" />
      <circle cx="10" cy="15" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} opacity="0.5" />
      <circle cx="14" cy="13" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} opacity="0.5" />
      <circle cx="9" cy="18" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} opacity="0.5" />
      <circle cx="15" cy="17" r="0.8" fill={isActive ? "#2855fc" : "currentColor"} opacity="0.5" />
    </svg>
  )
}
