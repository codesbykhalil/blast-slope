import React from "react"

interface StrengthProps {
  size?: number
  isActive?: boolean
}

export default function Strength({ size = 24, isActive = false }: StrengthProps) {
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
      {/* 岩石强度 - 压力测试机 */}
      {/* 左立柱 */}
      <path
        d="M5 3V21"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 右立柱 */}
      <path
        d="M19 3V21"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 顶部横梁 - 带圆角 */}
      <path
        d="M7 5H17"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 顶部压头手柄 */}
      <rect
        x="10"
        y="3"
        width="4"
        height="2"
        rx="0.5"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        fill="none"
      />
      {/* 压头 T 形 */}
      <path
        d="M12 5V8"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M9 8H15"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 压头向下延伸 */}
      <path
        d="M12 8V11"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* 底部基座 - 圆角矩形 */}
      <rect
        x="4"
        y="15"
        width="16"
        height="3"
        rx="1"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="2"
        fill="none"
      />
      {/* 底部支脚左 */}
      <path
        d="M6 18V21L8 21L8 18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* 底部支脚右 */}
      <path
        d="M16 18V21L18 21L18 18"
        stroke={isActive ? "#2855fc" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
