import React from "react"

interface SiteConditionProps {
  size?: number
  isActive?: boolean
}

export default function SiteCondition({ size = 24, isActive = false }: SiteConditionProps) {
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
      {/* 现场工况与参数设计 - 齿轮和参数调节 */}
      {/* 主齿轮 */}
      <circle
        cx="9"
        cy="9"
        r="4"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        fill="none"
      />
      <circle
        cx="9"
        cy="9"
        r="1.5"
        fill={isActive ? "#2855fc" : "currentColor"}
      />
      {/* 齿轮齿 */}
      <path d="M9 3V5" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      <path d="M9 13V15" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      <path d="M3 9H5" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      <path d="M13 9H15" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      <path d="M5.5 5.5L6.9 6.9" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      <path d="M11.1 11.1L12.5 12.5" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      <path d="M5.5 12.5L6.9 11.1" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      <path d="M11.1 6.9L12.5 5.5" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
      {/* 参数滑块 */}
      <path
        d="M17 6H22"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="19" cy="6" r="1.5" fill={isActive ? "#2855fc" : "currentColor"} />
      <path
        d="M17 12H22"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="20" cy="12" r="1.5" fill={isActive ? "#2855fc" : "currentColor"} />
      <path
        d="M17 18H22"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="1.5" fill={isActive ? "#2855fc" : "currentColor"} />
      {/* 底部文档/数据标记 */}
      <path
        d="M3 18H12V22H3V18Z"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M5 20H10" stroke={isActive ? "#2855fc" : "currentColor"} strokeWidth="1" strokeLinecap="round" opacity="0.5" />
    </svg>
  )
}
