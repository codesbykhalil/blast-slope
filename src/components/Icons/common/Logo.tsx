function Logo({ size }: { size: number }) {
  return (
    <img 
      src="/images/logo/不连续面.png" 
      alt="Logo" 
      style={{ 
        width: size, 
        height: size 
      }}
    />
  )
}

export default Logo
