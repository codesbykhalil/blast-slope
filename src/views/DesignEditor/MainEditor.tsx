import React, { useState, useEffect } from "react"
import { Block } from "baseui/block"
import { ChevronRight, ChevronLeft } from "baseui/icon"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { DesignType } from "~/interfaces/DesignEditor"
import { useNavigate } from "react-router-dom"
import { useUserStore } from '~/store/userStore'
import { userApi } from '~/api/user'
import { toaster } from 'baseui/toast'
import { toast } from 'react-toastify'
import tunnel1Icon from "~/assets/icons/slope-logo.png"
import slopeLogo from "~/assets/icons/slope-logo.png"
import cookie from 'js-cookie'
import { useRockStore } from "~/store/imageStore"
import { useRockStructureStore } from '~/store/rockStructureStore'
import { useRockStructureFaceStore } from '~/store/rockStructureFaceStore'

// 导入轮播图片
import carousel1 from "~/assets/images/carousel/carousel-1.png"
import carousel2 from "~/assets/images/carousel/carousel-2.png"
import carousel3 from "~/assets/images/carousel/carousel-3.png"

// 导入首页样式
import {
  Container,
  Header,
  Logo,
  LogoIcon,
  LogoText,
  HeaderCenter,
  HeaderRight,
  LoginButton,
  UserMenu,
  UserDropdown,
  DropdownItem,
  HeaderLink,
  MainContent,
  LeftSection,
  HeroTitle,
  HeroDescription,
  HeroButton,
  RightSection,
  CarouselContainer,
  CarouselImage,
  CarouselButton,
  CarouselDots,
  Dot,
  AboutContent,
  AboutSection,
  AboutTitle,
  AboutText,
} from '~/styles/mainEditorStyles'

// 导入登录弹窗样式
import {
  ModalOverlay,
  ModalContent,
  CloseButton,
  Title,
  InputWrapper,
  StyledInput,
  PasswordInputWrapper,
  PasswordToggle,
  FloatingLabel,
  LoginButtonStyled,
} from '~/styles/loginModalStyles'

const carouselImages = [carousel1, carousel2, carousel3]

// 眼睛图标组件
function EyeIcon({ visible }: { visible: boolean }) {
  if (visible) {
    // 眼睛睁开（可见）
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    )
  } else {
    // 眼睛闭上（不可见）
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    )
  }
}

// 根据用户名生成颜色（与工作区导航栏一致）
function generateColorFromName(name: string): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
    '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B739', '#52B788',
    '#E63946', '#F77F00', '#06AED5', '#8338EC', '#FB5607'
  ]
  
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  
  return colors[Math.abs(hash) % colors.length]
}

// 用户名首字母头像组件（与工作区导航栏一致）
function UserAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const firstChar = name.charAt(0).toUpperCase()
  const bgColor = generateColorFromName(name)
  
  return (
    <div style={{
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: '50%',
      backgroundColor: bgColor,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#ffffff',
      fontSize: `${size * 0.45}px`,
      fontWeight: 600,
      userSelect: 'none',
      cursor: 'pointer',
      transition: 'all 0.2s',
    }}>
      {firstChar}
    </div>
  )
}

function MainEditor() {
  const { setEditorType, setEditorConfig } = useDesignEditorContext()
  const navigate = useNavigate()
  const { isLoggedIn, username, setUsername, setIsLoggedIn, setUserInfo } = useUserStore()
  const { setSelectedRockType, setSelectedRockTypeId, setSelectedStrength, setSelectedRangeIndex } = useRockStore()
  const { resetValues } = useRockStructureFaceStore()
  const { resetStructure } = useRockStructureStore()
  
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [isLoading, setIsLoading] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 })
  const [showLeftButton, setShowLeftButton] = useState(false)
  const [showRightButton, setShowRightButton] = useState(false)
  const [showUserDropdown, setShowUserDropdown] = useState(false)
  const [showPasswordInLogin, setShowPasswordInLogin] = useState(false)
  const [usernameFocused, setUsernameFocused] = useState(false)
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [showAboutModal, setShowAboutModal] = useState(false)

  // 自动轮播
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % carouselImages.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  // 点击外部关闭下拉菜单
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showUserDropdown) {
        setShowUserDropdown(false)
      }
    }
    
    if (showUserDropdown) {
      document.addEventListener('click', handleClickOutside)
    }
    
    return () => {
      document.removeEventListener('click', handleClickOutside)
    }
  }, [showUserDropdown])

  const handlePrevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + carouselImages.length) % carouselImages.length)
  }

  const handleNextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % carouselImages.length)
  }

  const handleWorkspaceClick = () => {
    setEditorType("GRAPHIC")
    setEditorConfig({
      icon: tunnel1Icon,
      title: "边坡爆破设计",
    })
    navigate("/index")
  }

  const handleSwitchAccount = () => {
    setUsername('')
    setLoginForm({ username: '', password: '' })
  }

  const handleCarouselMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const width = rect.width
    const leftZone = width * 0.2
    const rightZone = width * 0.8
    
    setShowLeftButton(x < leftZone)
    setShowRightButton(x > rightZone)
  }

  const handleCarouselMouseLeave = () => {
    setShowLeftButton(false)
    setShowRightButton(false)
  }

  const handleLoginClick = () => {
    setShowLoginModal(true)
  }

  const handleHeroButtonClick = () => {
    if (isLoggedIn) {
      handleWorkspaceClick()
    } else {
      setShowLoginModal(true)
    }
  }

  const handleAvatarClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setShowUserDropdown(!showUserDropdown)
  }

  const handleLogout = async () => {
    try {
      await userApi.logout()
    } catch (error) {
      console.error('登出API调用失败:', error)
    } finally {
      // 无论API是否成功，都执行本地登出操作
      // 清除 cookie
      cookie.remove('user_token')
      cookie.remove('selected_rock_type')
      cookie.remove('selected_rock_id')
      // 清除全局状态
      setSelectedRockType('')
      setSelectedRockTypeId(null)
      setSelectedStrength('120') // 重置为默认值
      setSelectedRangeIndex(null)
      resetValues()
      resetStructure()
      setIsLoggedIn(false)
      setUserInfo(null)
      setUsername('') // 清除用户名
      setEditorType('NONE')
      setShowUserDropdown(false)
      toaster.positive('已退出登录', { autoHideDuration: 2000 })
    }
  }

  const handleCloseModal = () => {
    setShowLoginModal(false)
  }

  const handleModalLogin = async () => {
    if (!loginForm.username || !loginForm.password) {
      toaster.negative('请输入用户名和密码', { autoHideDuration: 2000 })
      return
    }

    setIsLoading(true)
    try {
      const loginResponse = await userApi.login({ 
        phone: loginForm.username,
        password: loginForm.password 
      })
      
      if (loginResponse.data.code === 1) {
        const userInfo = {
          code: loginResponse.data.code,
          msg: loginResponse.data.msg,
          map: loginResponse.data.map || {},
          data: loginResponse.data.data
        }
        setIsLoggedIn(true)
        setUserInfo(userInfo)
        setUsername(loginForm.username)
        toaster.positive('登录成功', { autoHideDuration: 2000 })
        setShowLoginModal(false)
        // 登录成功后立即进入工作区
        handleWorkspaceClick()
      } else {
        toaster.negative(loginResponse.data.msg || '登录失败', { autoHideDuration: 2000 })
      }
    } catch (error) {
      console.error('登录失败：', error)
      toaster.negative('登录失败，请稍后重试', { autoHideDuration: 2000 })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Container>
      {/* 顶部导航栏 */}
      <Header>
        <Logo>
          <LogoIcon src={slopeLogo} alt="Logo" />
          <LogoText>边坡爆破智能设计平台</LogoText>
        </Logo>
        <HeaderCenter>
          <HeaderLink>产品介绍</HeaderLink>
          <HeaderLink>使用指南</HeaderLink>
          <HeaderLink href="https://sklpb.jhun.edu.cn/" target="_blank">技术支持</HeaderLink>
          <HeaderLink onClick={() => setShowAboutModal(true)}>关于我们</HeaderLink>
        </HeaderCenter>
        <HeaderRight>
          {isLoggedIn ? (
            <UserMenu>
              <div onClick={handleAvatarClick}>
                <UserAvatar name={username || '用户'} size={40} />
              </div>
              {showUserDropdown && (
                <UserDropdown>
                  <DropdownItem onClick={handleLogout}>退出登录</DropdownItem>
                </UserDropdown>
              )}
            </UserMenu>
          ) : (
            <LoginButton onClick={handleLoginClick}>登录</LoginButton>
          )}
        </HeaderRight>
      </Header>

      {/* 主内容区域 */}
      <MainContent>
        {/* 左侧文本区域 */}
        <LeftSection>
          <HeroTitle>智能化边坡爆破</HeroTitle>
          <HeroDescription>
            基于人工智能的边坡爆破设计平台，提供专业的爆破方案设计、参数优化、安全评估等功能。让边坡爆破设计更智能、更安全、更高效。
          </HeroDescription>
          <HeroButton onClick={handleHeroButtonClick}>
            {isLoggedIn ? '进入工作区' : '开始设计'}
          </HeroButton>
        </LeftSection>

        {/* 右侧轮播图区域 */}
        <RightSection>
          <CarouselContainer
            onMouseMove={handleCarouselMouseMove}
            onMouseLeave={handleCarouselMouseLeave}
          >
            {carouselImages.map((image, index) => (
              <CarouselImage
                key={index}
                src={image}
                alt={`轮播图 ${index + 1}`}
                style={{ opacity: index === currentImageIndex ? 1 : 0 }}
                onError={(e) => {
                  console.error(`轮播图 ${index + 1} 加载失败:`, image)
                  e.currentTarget.style.display = 'none'
                }}
              />
            ))}
            
            <CarouselButton 
              style={{ left: "24px" }} 
              onClick={handlePrevImage}
              $visible={showLeftButton}
            >
              <ChevronLeft size={24} />
            </CarouselButton>
            
            <CarouselButton 
              style={{ right: "24px" }} 
              onClick={handleNextImage}
              $visible={showRightButton}
            >
              <ChevronRight size={24} />
            </CarouselButton>
          
            <CarouselDots>
              {carouselImages.map((_, index) => (
                <Dot
                  key={index}
                  onClick={() => setCurrentImageIndex(index)}
                  style={{
                    backgroundColor: index === currentImageIndex ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.5)",
                    width: index === currentImageIndex ? "24px" : "8px",
                  }}
                />
              ))}
            </CarouselDots>
          </CarouselContainer>
        </RightSection>
      </MainContent>

      {/* 登录弹窗 */}
      {showLoginModal && (
        <ModalOverlay onClick={handleCloseModal}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <CloseButton onClick={handleCloseModal}>✕</CloseButton>
            <Title>登录账号</Title>
            
            <Block marginTop="2rem">
              <InputWrapper>
                <StyledInput
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.currentTarget.value })}
                  placeholder="用户名"
                  onFocus={() => setUsernameFocused(true)}
                  onBlur={() => setUsernameFocused(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleModalLogin()
                    }
                  }}
                />
                <FloatingLabel $hasValue={!!loginForm.username} $isFocused={usernameFocused}>
                  用户名
                </FloatingLabel>
              </InputWrapper>
              
              <InputWrapper>
                <PasswordInputWrapper>
                  <StyledInput
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.currentTarget.value })}
                    placeholder="密码"
                    type={showPasswordInLogin ? "text" : "password"}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleModalLogin()
                      }
                    }}
                    style={{ paddingRight: "40px" }}
                  />
                  <PasswordToggle 
                    type="button"
                    onClick={() => setShowPasswordInLogin(!showPasswordInLogin)}
                  >
                    <EyeIcon visible={showPasswordInLogin} />
                  </PasswordToggle>
                </PasswordInputWrapper>
                <FloatingLabel $hasValue={!!loginForm.password} $isFocused={passwordFocused}>
                  密码
                </FloatingLabel>
              </InputWrapper>
              
              <Block marginTop="2rem">
                <LoginButtonStyled onClick={isLoading ? undefined : handleModalLogin} disabled={isLoading}>
                  {isLoading ? '登录中...' : '登录'}
                </LoginButtonStyled>
              </Block>
            </Block>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* 关于我们弹窗 */}
      {showAboutModal && (
        <ModalOverlay onClick={() => setShowAboutModal(false)}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <CloseButton onClick={() => setShowAboutModal(false)}>✕</CloseButton>
            <Title>关于我们</Title>
            
            <AboutContent>
              <AboutSection>
                <AboutTitle>技术支持</AboutTitle>
                <AboutText>江汉大学精细爆破全国重点实验室</AboutText>
              </AboutSection>
              
              <AboutSection>
                <AboutTitle>联系方式</AboutTitle>
                <AboutText>电话：13283834260</AboutText>
                <AboutText>邮箱：52472106@qq.com</AboutText>
              </AboutSection>
              
              <AboutSection>
                <AboutTitle>平台简介</AboutTitle>
                <AboutText>
                  边坡爆破智能设计平台是基于人工智能技术的专业爆破设计系统，
                  为工程师提供智能化的爆破方案设计、参数优化和安全评估服务。
                </AboutText>
              </AboutSection>
            </AboutContent>
          </ModalContent>
        </ModalOverlay>
      )}
    </Container>
  )
}

export default MainEditor
