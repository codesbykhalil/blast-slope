function RockSpecies({ size, isActive }: { size: number; isActive?: boolean }) {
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
      {/* 岩石堆 - 底层大石块 */}
      <path
        d="M3 20L5 15L9 16L11 13L15 15L18 12L21 20H3Z"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 中层石块 */}
      <path
        d="M7 15L9 11L12 12L14 9L17 12"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 顶层小石块 */}
      <path
        d="M10 11L12 7L14 9"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 最顶部石块 */}
      <path
        d="M11 7L12 4L13 7"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default RockSpecies
