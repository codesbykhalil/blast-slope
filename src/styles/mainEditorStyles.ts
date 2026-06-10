import { styled } from "baseui"

// 首页容器
export const Container = styled("div", {
  minHeight: "100vh",
  width: "100vw",
  display: "flex",
  flexDirection: "column",
  backgroundColor: "#f5f7fa",
  overflow: "hidden",
})

// 顶部导航栏
export const Header = styled("div", {
  height: "72px",
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "0 3rem",
  backgroundColor: "#ffffff",
  boxShadow: "0 2px 12px rgba(0,0,0,0.12)",
  zIndex: 100,
  position: "relative",
})

export const Logo = styled("div", {
  display: "flex",
  alignItems: "center",
  gap: "12px",
})

export const LogoIcon = styled("img", {
  width: "40px",
  height: "40px",
  objectFit: "contain",
  borderRadius: "8px",
})

export const LogoText = styled("div", {
  fontSize: "18px",
  fontWeight: "600",
  color: "#1a1a1a",
})

export const HeaderCenter = styled("div", {
  position: "absolute",
  left: "50%",
  transform: "translateX(-50%)",
  display: "flex",
  gap: "32px",
  alignItems: "center",
  fontSize: "14px",
  color: "#666666",
})

export const HeaderRight = styled("div", {
  display: "flex",
  gap: "16px",
  alignItems: "center",
})

export const LoginButton = styled("button", {
  padding: "8px 24px",
  backgroundColor: "#2855fc",
  color: "#ffffff",
  border: "none",
  borderRadius: "18px",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
  transition: "all 0.2s",
  ":hover": {
    backgroundColor: "#1e3fd1",
    transform: "translateY(-1px)",
    boxShadow: "0 4px 12px rgba(40, 85, 252, 0.3)",
  },
})

export const RegisterButton = styled("button", {
  padding: "8px 24px",
  backgroundColor: "#ffffff",
  color: "#111111",
  border: "1px solid #cfd4dc",
  borderRadius: "18px",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
  transition: "background-color 0.2s, border-color 0.2s, transform 0.2s, box-shadow 0.2s",
  ":hover": {
    backgroundColor: "#f3f4f6",
    borderColor: "#b8bec8",
    color: "#111111",
    transform: "translateY(-1px)",
    boxShadow: "0 4px 12px rgba(17, 24, 39, 0.08)",
  },
  ":active": {
    backgroundColor: "#e9ebef",
    borderColor: "#aeb5c0",
    transform: "translateY(0)",
    boxShadow: "none",
  },
})

export const UserMenu = styled("div", {
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: "12px",
})

export const UserDropdown = styled("div", {
  position: "absolute",
  top: "calc(100% + 8px)",
  right: 0,
  backgroundColor: "#ffffff",
  borderRadius: "8px",
  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
  padding: "8px 0",
  minWidth: "160px",
  zIndex: 1000,
})

export const DropdownItem = styled("div", {
  padding: "10px 16px",
  fontSize: "14px",
  color: "#333333",
  cursor: "pointer",
  transition: "all 0.2s",
  ":hover": {
    backgroundColor: "#f5f7fa",
  },
})

export const HeaderLink = styled("a", {
  cursor: "pointer",
  transition: "color 0.2s",
  ":hover": {
    color: "#2855fc",
  },
})

// 主内容区域
export const MainContent = styled("div", {
  flex: 1,
  display: "flex",
  width: "100%",
  overflow: "hidden",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "3rem 8rem 3rem 8rem",
  backgroundColor: "#fafbfc",
  gap: "2rem",
})

export const LeftSection = styled("div", {
  flex: "0 0 auto",
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  maxWidth: "500px",
  paddingRight: "0",
})

export const HeroTitle = styled("h1", {
  fontSize: "48px",
  fontWeight: "700",
  color: "#1a1a1a",
  marginBottom: "1.5rem",
  lineHeight: "1.2",
  letterSpacing: "-0.02em",
})

export const HeroDescription = styled("p", {
  fontSize: "16px",
  color: "#666666",
  marginBottom: "2.5rem",
  lineHeight: "1.8",
  fontWeight: "400",
})

export const HeroButton = styled("button", {
  padding: "14px 32px",
  backgroundColor: "#2855fc",
  color: "#ffffff",
  border: "none",
  borderRadius: "24px",
  fontSize: "16px",
  fontWeight: "500",
  cursor: "pointer",
  transition: "all 0.2s",
  alignSelf: "flex-start",
  ":hover": {
    backgroundColor: "#1e3fd1",
    transform: "translateY(-2px)",
    boxShadow: "0 8px 20px rgba(40, 85, 252, 0.3)",
  },
})

export const RightSection = styled("div", {
  flex: "1",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  position: "relative",
})

// 轮播图相关
export const CarouselContainer = styled("div", {
  position: "relative",
  width: "100%",
  maxWidth: "560px",
  height: "360px",
  overflow: "hidden",
  boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
})

export const CarouselImage = styled("img", {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  position: "absolute",
  top: 0,
  left: 0,
  transition: "opacity 0.5s ease-in-out",
})

export const CarouselButton = styled("button", ({ $visible }: { $visible: boolean }) => ({
  position: "absolute",
  top: "50%",
  transform: "translateY(-50%)",
  backgroundColor: "rgba(255,255,255,0.95)",
  border: "none",
  borderRadius: "50%",
  width: "52px",
  height: "52px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
  zIndex: 10,
  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
  opacity: $visible ? 1 : 0,
  pointerEvents: $visible ? "auto" : "none",
  ":hover": {
    backgroundColor: "#ffffff",
    boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
    transform: "translateY(-50%) scale(1.05)",
  },
}))

export const CarouselDots = styled("div", {
  position: "absolute",
  bottom: "24px",
  left: "50%",
  transform: "translateX(-50%)",
  display: "flex",
  gap: "8px",
  zIndex: 10,
  backgroundColor: "rgba(0,0,0,0.3)",
  padding: "8px 16px",
  borderRadius: "20px",
  backdropFilter: "blur(10px)",
})

export const Dot = styled("button", {
  width: "8px",
  height: "8px",
  borderRadius: "4px",
  border: "none",
  backgroundColor: "rgba(255,255,255,0.5)",
  cursor: "pointer",
  transition: "all 0.3s",
  padding: 0,
  ":hover": {
    backgroundColor: "rgba(255,255,255,0.8)",
  },
})

// 关于我们弹窗相关
export const AboutContent = styled("div", {
  marginTop: "1rem",
  display: "flex",
  flexDirection: "column",
  gap: "1.5rem",
})

export const AboutSection = styled("div", {
  display: "flex",
  flexDirection: "column",
  gap: "0.5rem",
})

export const AboutTitle = styled("h3", {
  fontSize: "16px",
  fontWeight: "600",
  color: "#1a1a1a",
  marginBottom: "0.25rem",
})

export const AboutText = styled("p", {
  fontSize: "14px",
  color: "#666666",
  lineHeight: "1.6",
  margin: "0",
})
