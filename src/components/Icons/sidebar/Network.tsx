import React from "react"

interface NetworkProps {
  size?: number
  isActive?: boolean
}

export default function Network({ size = 24, isActive = false }: NetworkProps) {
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
      {/* 起爆网络 - 不规则连接的炮孔 */}
      {/* 炮孔点 - 不规则分布 */}
      <circle cx="4" cy="8" r="2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" fill="none" />
      <circle cx="12" cy="4" r="2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" fill="none" />
      <circle cx="20" cy="7" r="2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" fill="none" />
      <circle cx="7" cy="15" r="2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" fill="none" />
      <circle cx="16" cy="13" r="2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" fill="none" />
      <circle cx="11" cy="20" r="2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" fill="none" />
      <circle cx="19" cy="18" r="2" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" fill="none" />
      {/* 连接线 - 不规则网络 */}
      <path
        d="M6 8L10 5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M14 4L18 6"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M5 10L6 13"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M9 15L14 13"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M18 8L17 11"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M8 17L10 18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M13 19L17 18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M17 15L18 16"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
    </svg>
  )
}
