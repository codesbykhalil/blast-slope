import React from "react"

interface ReferenceProps {
  size?: number
  isActive?: boolean
}

export default function Reference({ size = 24, isActive = false }: ReferenceProps) {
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
      {/* 药量调整  - 带雷管的炸药卷堆叠 */}
      {/* 左侧炸药卷 */}
      <ellipse
        cx="7"
        cy="8"
        rx="3"
        ry="1.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      <path
        d="M4 8V18C4 19.1 5.3 20 7 20C8.7 20 10 19.1 10 18V8"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      {/* 左侧雷管 */}
      <rect
        x="5.5"
        y="4"
        width="3"
        height="4"
        rx="0.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      {/* 雷管引线 */}
      <path
        d="M7 4V2"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* 左侧条纹 */}
      <path
        d="M4 12H10"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        fill="none"
        opacity="0.5"
      />
      <path
        d="M4 16H10"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        fill="none"
        opacity="0.5"
      />
      
      {/* 右上炸药卷 */}
      <ellipse
        cx="16"
        cy="7"
        rx="2.5"
        ry="1.2"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      <path
        d="M13.5 7V14C13.5 14.9 14.6 15.5 16 15.5C17.4 15.5 18.5 14.9 18.5 14V7"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      {/* 右上雷管 */}
      <rect
        x="14.5"
        y="3.5"
        width="3"
        height="3.5"
        rx="0.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      {/* 雷管引线 */}
      <path
        d="M16 3.5V1.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* 右上条纹 */}
      <path
        d="M13.5 10H18.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        fill="none"
        opacity="0.5"
      />
      
      {/* 右下炸药卷（较小） */}
      <ellipse
        cx="18"
        cy="17"
        rx="2"
        ry="1"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      <path
        d="M16 17V22C16 22.6 16.9 23 18 23C19.1 23 20 22.6 20 22V17"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      {/* 右下条纹 */}
      <path
        d="M16 19.5H20"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        fill="none"
        opacity="0.5"
      />
    </svg>
  )
}
