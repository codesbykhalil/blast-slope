function Strength({ size, isActive }: { size: number; isActive?: boolean }) {
  const color = isActive ? "#3b82f6" : "currentColor"
  
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      height={size} 
      viewBox="0 0 24 24"
      style={{
        filter: isActive ? "drop-shadow(0 0 3px rgba(59, 130, 246, 0.5))" : "none",
        transition: "filter 0.3s ease"
      }}
    >
      {/* 压力测试机 - 左立柱 */}
      <path
        d="M5 4V20"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* 右立柱 */}
      <path
        d="M19 4V20"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* 顶部横梁 */}
      <path
        d="M5 4H19"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* 底部基座 */}
      <path
        d="M3 20H21"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* 压头 */}
      <path
        d="M8 8H16V10H8V8Z"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 试样 */}
      <rect
        x="9"
        y="13"
        width="6"
        height="4"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        rx="0.5"
      />
      {/* 压力指示箭头 */}
      <path
        d="M12 10V13M10 11.5L12 13L14 11.5"
        stroke={color}
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default Strength
