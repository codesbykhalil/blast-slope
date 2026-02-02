import React from "react"

interface DrillPathProps {
  size?: number
  isActive?: boolean
}

export default function DrillPath({ size = 24, isActive = false }: DrillPathProps) {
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
      {/* 法向孔钻孔路径 - 垂直于边坡面 */}
      
      {/* 边坡面 - 倾斜线 */}
      <path
        d="M4 20L18 6"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      
      {/* 地面线 */}
      <path
        d="M2 21H20"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
      />
      
      {/* 法向孔 - 垂直于边坡面（与边坡面成90度） */}
      <path
        d="M12 20L18 14"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 2"
      />
      
      {/* 钻头 - 圆形表示钻头 */}
      <circle
        cx="18"
        cy="14"
        r="1.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill={isActive ? "#2855fc" : "none"}
      />
      
      {/* 直角符号 - 表示法向（垂直于边坡面） */}
      <path
        d="M14 17L15 18L16 17"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
