import React, { useState, useEffect, useRef } from "react"
import { Block } from "baseui/block"
import { ChevronRight, ChevronLeft } from "baseui/icon"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { useNavigate } from "react-router-dom"
import { useUserStore } from '~/store/userStore'
import { isAuthSuccessCode, sanitizeLoginResponse, userApi } from '~/api/user'
import { showGlobalMessage } from '~/components/GlobalMessage/messageBus'
import { SITE_LOGO_URL } from "~/constants/siteLogo"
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
  RegisterButton,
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
  AuthModalContent,
  AuthFormPanel,
  AuthVisualPanel,
  AuthCloseButton,
  AuthHeader,
  AuthTitle,
  AuthInfoTitle,
  AuthInfoList,
  AuthInfoItem,
  AuthInfoIndex,
  AuthInfoText,
  AuthInfoDescription,
  BackButton,
  CloseButton,
  Title,
  InputWrapper,
  StyledInput,
  PasswordInputWrapper,
  PasswordToggle,
  FloatingLabel,
  InputErrorText,
  LoginButtonStyled,
  AuthSwitchPrompt,
  AuthSwitchLink,
} from '~/styles/loginModalStyles'

const carouselImages = [carousel1, carousel2, carousel3]
const PHONE_PATTERN = /^1\d{10}$/
const PASSWORD_LENGTH_PATTERN = /^.{6,20}$/
type PositiveIntegerField = "loginUsername" | "registerPhone" | "registerOrgId"
type PasswordField = "registerPassword"
const authDebugEnabled = import.meta.env.DEV && import.meta.env.VITE_AUTH_DEBUG !== 'false'
const getInitialRegisterForm = () => ({
  userName: '',
  realName: '',
  phone: '',
  password: '',
  confirmPassword: '',
  orgId: '',
})
const getInitialPositiveIntegerErrors = (): Record<PositiveIntegerField, boolean> => ({
  loginUsername: false,
  registerPhone: false,
  registerOrgId: false,
})
const getInitialPasswordErrors = (): Record<PasswordField, boolean> => ({
  registerPassword: false,
})

const logAuthUiDebug = (message: string, details?: Record<string, unknown>) => {
  if (!authDebugEnabled) return
  console.log(`[Auth UI] ${message}`, details || '')
}
const AUTH_INFO_ITEMS = [
  {
    index: "01",
    title: "地形导入与建模",
    description: "可自动或手动识别爆区",
  },
  {
    index: "02",
    title: "智能布孔与起爆网络设计",
    description: "自动生成可调整的炮孔布置与起爆方案",
  },
  {
    index: "03",
    title: "方案校核与导出",
    description: "定制化输出所需方案",
  },
  {
    index: "04",
    title: "AI大模型接入",
    description: "专业化大模型，自动产出优化结果",
  },
]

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
  const { isLoggedIn, username, setUsername, setIsLoggedIn, setUserInfo, clearSession } = useUserStore()
  const { setSelectedRockType, setSelectedRockTypeId, setSelectedStrength, setSelectedRangeIndex } = useRockStore()
  const { resetValues } = useRockStructureFaceStore()
  const { resetStructure } = useRockStructureStore()
  
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [registerForm, setRegisterForm] = useState(getInitialRegisterForm)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [isAuthModeLeaving, setIsAuthModeLeaving] = useState(false)
  const [isAuthModalClosing, setIsAuthModalClosing] = useState(false)
  const [isAboutModalClosing, setIsAboutModalClosing] = useState(false)
  const authModeTimerRef = useRef<number | null>(null)
  const modalCloseTimerRef = useRef<number | null>(null)
  const authBackdropMouseDownRef = useRef(false)
  const aboutBackdropMouseDownRef = useRef(false)
  const [isLoading, setIsLoading] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [showLeftButton, setShowLeftButton] = useState(false)
  const [showRightButton, setShowRightButton] = useState(false)
  const [showUserDropdown, setShowUserDropdown] = useState(false)
  const [showPasswordInLogin, setShowPasswordInLogin] = useState(false)
  const [usernameFocused, setUsernameFocused] = useState(false)
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [registerFocused, setRegisterFocused] = useState<Record<string, boolean>>({})
  const [positiveIntegerErrors, setPositiveIntegerErrors] = useState<Record<PositiveIntegerField, boolean>>(
    getInitialPositiveIntegerErrors
  )
  const [passwordErrors, setPasswordErrors] = useState<Record<PasswordField, boolean>>(getInitialPasswordErrors)
  const positiveIntegerFocusedRef = useRef<PositiveIntegerField | null>(null)
  const passwordFocusedRef = useRef<PasswordField | null>(null)
  const [showAboutModal, setShowAboutModal] = useState(false)

  // 自动轮播
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % carouselImages.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    return () => {
      if (authModeTimerRef.current !== null) {
        window.clearTimeout(authModeTimerRef.current)
      }
      if (modalCloseTimerRef.current !== null) {
        window.clearTimeout(modalCloseTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!showLoginModal || authMode !== 'register') return

    const resetTimer = window.setTimeout(() => {
      setRegisterForm(getInitialRegisterForm())
      setRegisterFocused({})
    }, 0)

    return () => window.clearTimeout(resetTimer)
  }, [authMode, showLoginModal])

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
      icon: SITE_LOGO_URL,
      title: "边坡爆破设计",
    })
    const targetPath = sessionStorage.getItem('targetPath') || '/index'
    sessionStorage.removeItem('targetPath')
    navigate(targetPath)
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

  const clearAuthModeTimer = () => {
    if (authModeTimerRef.current !== null) {
      window.clearTimeout(authModeTimerRef.current)
      authModeTimerRef.current = null
    }
  }

  const clearModalCloseTimer = () => {
    if (modalCloseTimerRef.current !== null) {
      window.clearTimeout(modalCloseTimerRef.current)
      modalCloseTimerRef.current = null
    }
  }

  const openAuthModal = (mode: 'login' | 'register') => {
    clearAuthModeTimer()
    clearModalCloseTimer()
    setIsAuthModeLeaving(false)
    setIsAuthModalClosing(false)
    setAuthMode(mode)
    if (mode === 'register') {
      setRegisterForm(getInitialRegisterForm())
      setRegisterFocused({})
    }
    positiveIntegerFocusedRef.current = null
    passwordFocusedRef.current = null
    setPositiveIntegerErrors(getInitialPositiveIntegerErrors())
    setPasswordErrors(getInitialPasswordErrors())
    setShowLoginModal(true)
  }

  const handleLoginClick = () => openAuthModal('login')

  const handleRegisterClick = () => openAuthModal('register')

  const handleHeroButtonClick = () => {
    if (isLoggedIn) {
      handleWorkspaceClick()
      return
    }

    sessionStorage.setItem('targetPath', '/index')
    openAuthModal('login')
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
      clearSession()
      setUsername('') // 清除用户名
      setEditorType('NONE')
      setShowUserDropdown(false)
      showGlobalMessage('success', '已退出登录')
    }
  }

  const handleCloseModal = () => {
    clearAuthModeTimer()
    setIsAuthModeLeaving(false)
    setIsLoading(false)
    setIsAuthModalClosing(true)
    clearModalCloseTimer()
    modalCloseTimerRef.current = window.setTimeout(() => {
      setShowLoginModal(false)
      setIsAuthModalClosing(false)
      modalCloseTimerRef.current = null
    }, 160)
  }

  const handleAboutClick = () => {
    clearModalCloseTimer()
    setIsAboutModalClosing(false)
    setShowAboutModal(true)
  }

  const handleCloseAboutModal = () => {
    setIsAboutModalClosing(true)
    clearModalCloseTimer()
    modalCloseTimerRef.current = window.setTimeout(() => {
      setShowAboutModal(false)
      setIsAboutModalClosing(false)
      modalCloseTimerRef.current = null
    }, 160)
  }

  const handleAboutBackdropMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    aboutBackdropMouseDownRef.current = event.target === event.currentTarget
  }

  const handleAboutBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (aboutBackdropMouseDownRef.current && event.target === event.currentTarget) {
      handleCloseAboutModal()
    }
    aboutBackdropMouseDownRef.current = false
  }

  const handleAuthBackdropMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    authBackdropMouseDownRef.current = event.target === event.currentTarget
  }

  const handleAuthBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (authBackdropMouseDownRef.current && event.target === event.currentTarget) {
      handleCloseModal()
    }
    authBackdropMouseDownRef.current = false
  }

  const handleAuthModeChange = (mode: 'login' | 'register') => {
    if (isLoading || authMode === mode) return
    clearAuthModeTimer()
    positiveIntegerFocusedRef.current = null
    passwordFocusedRef.current = null
    setPositiveIntegerErrors(getInitialPositiveIntegerErrors())
    setPasswordErrors(getInitialPasswordErrors())
    setIsAuthModeLeaving(true)
    authModeTimerRef.current = window.setTimeout(() => {
      if (mode === 'register') {
        setRegisterForm(getInitialRegisterForm())
        setRegisterFocused({})
      }
      setAuthMode(mode)
      setIsAuthModeLeaving(false)
      authModeTimerRef.current = null
    }, 140)
  }

  const handleModalLogin = async () => {
    if (!loginForm.username || !loginForm.password) {
      logAuthUiDebug('登录前端校验失败：缺少手机号或密码', {
        phone: loginForm.username,
        hasPassword: Boolean(loginForm.password),
      })
      showGlobalMessage('error', '请输入用户名和密码')
      return
    }

    setIsLoading(true)
    try {
      logAuthUiDebug('准备发送登录请求', {
        phone: loginForm.username,
        passwordLength: loginForm.password.length,
      })
      const loginResponse = await userApi.login({ 
        phone: loginForm.username,
        password: loginForm.password 
      })
      
      if (isAuthSuccessCode(loginResponse.data.code)) {
        const userInfo = sanitizeLoginResponse(loginResponse.data)
        setIsLoggedIn(true)
        setUserInfo(userInfo)
        setUsername(userInfo.data?.username || loginForm.username)
        showGlobalMessage('success', '登录成功')
        setShowLoginModal(false)
        // 登录成功后立即进入工作区
        handleWorkspaceClick()
      } else {
        logAuthUiDebug('登录后端返回非成功状态', {
          code: loginResponse.data.code,
          msg: loginResponse.data.msg,
        })
        showGlobalMessage('error', loginResponse.data.msg || '登录失败')
      }
    } catch (error) {
      logAuthUiDebug('登录请求异常，详见下方 error 对象')
      console.error('登录失败：', error)
      showGlobalMessage('error', '登录失败，请稍后重试')
    } finally {
      setIsLoading(false)
    }
  }

  const handleModalRegister = async () => {
    const userName = registerForm.userName.trim()
    const phone = registerForm.phone.trim()
    const password = registerForm.password
    const confirmPassword = registerForm.confirmPassword
    const orgId = Number(registerForm.orgId)

    if (!userName || !phone || !password || !confirmPassword || !registerForm.orgId.trim()) {
      logAuthUiDebug('注册前端校验失败：缺少必填项', {
        hasUserName: Boolean(userName),
        phone,
        hasPassword: Boolean(password),
        hasConfirmPassword: Boolean(confirmPassword),
        orgId: registerForm.orgId,
      })
      showGlobalMessage('error', '请填写用户名、手机号、密码、确认密码和组织机构ID')
      return
    }

    if (!PHONE_PATTERN.test(phone)) {
      logAuthUiDebug('注册前端校验失败：手机号格式不正确', {
        phone,
        pattern: PHONE_PATTERN.toString(),
      })
      showGlobalMessage('error', '手机号格式不正确')
      return
    }

    if (password !== confirmPassword) {
      logAuthUiDebug('注册前端校验失败：两次密码不一致', {
        passwordLength: password.length,
        confirmPasswordLength: confirmPassword.length,
      })
      showGlobalMessage('error', '两次输入的密码不一致')
      return
    }

    if (!Number.isInteger(orgId) || orgId <= 0) {
      logAuthUiDebug('注册前端校验失败：组织机构ID不是正整数', {
        rawOrgId: registerForm.orgId,
        parsedOrgId: orgId,
      })
      showGlobalMessage('error', '组织机构ID必须为正整数')
      return
    }

    setIsLoading(true)
    try {
      logAuthUiDebug('准备发送注册请求', {
        userName,
        realName: registerForm.realName.trim() || undefined,
        phone,
        orgId,
        passwordLength: password.length,
      })
      const registerResponse = await userApi.register({
        userName,
        realName: registerForm.realName.trim() || undefined,
        phone,
        password,
        orgId,
      })

      if (registerResponse.data.code === 1) {
        showGlobalMessage('success', '注册成功，请登录')
        setLoginForm({ username: phone, password: '' })
        setRegisterForm(getInitialRegisterForm())
        setRegisterFocused({})
        setPasswordErrors(getInitialPasswordErrors())
        passwordFocusedRef.current = null
        setAuthMode('login')
      } else {
        logAuthUiDebug('注册后端返回非成功状态', {
          code: registerResponse.data.code,
          msg: registerResponse.data.msg,
        })
        showGlobalMessage('error', registerResponse.data.msg || '注册失败')
      }
    } catch (error) {
      logAuthUiDebug('注册请求异常，详见下方 error 对象')
      console.error('注册失败：', error)
      showGlobalMessage('error', '注册失败，请稍后重试')
    } finally {
      setIsLoading(false)
    }
  }

  const handleAuthEnter = () => {
    if (authMode === 'login') {
      handleModalLogin()
      return
    }
    handleModalRegister()
  }

  const handlePositiveIntegerInput = (
    value: string,
    updateValue: (nextValue: string) => void,
    errorField: PositiveIntegerField
  ) => {
    if (value === '' || /^[1-9]\d*$/.test(value)) {
      updateValue(value)
      setPositiveIntegerErrors((prev) => ({ ...prev, [errorField]: false }))
      return
    }

    if (positiveIntegerFocusedRef.current === errorField) {
      setPositiveIntegerErrors((prev) => ({ ...prev, [errorField]: true }))
    }
  }

  const clearPositiveIntegerError = (field: PositiveIntegerField) => {
    setPositiveIntegerErrors((prev) => ({ ...prev, [field]: false }))
  }

  const handlePositiveIntegerFocus = (field: PositiveIntegerField, onFocus: () => void) => {
    positiveIntegerFocusedRef.current = field
    clearPositiveIntegerError(field)
    onFocus()
  }

  const handlePositiveIntegerBlur = (field: PositiveIntegerField, onBlur: () => void) => {
    if (positiveIntegerFocusedRef.current === field) {
      positiveIntegerFocusedRef.current = null
    }
    clearPositiveIntegerError(field)
    onBlur()
  }

  const handlePasswordInput = (
    value: string,
    updateValue: (nextValue: string) => void,
    errorField?: PasswordField
  ) => {
    updateValue(value)

    if (!errorField) return

    if (value === '' || PASSWORD_LENGTH_PATTERN.test(value)) {
      setPasswordErrors((prev) => ({ ...prev, [errorField]: false }))
      return
    }

    if (passwordFocusedRef.current === errorField) {
      setPasswordErrors((prev) => ({ ...prev, [errorField]: true }))
    }
  }

  const clearPasswordError = (field: PasswordField) => {
    setPasswordErrors((prev) => ({ ...prev, [field]: false }))
  }

  const handlePasswordFocus = (field: PasswordField | undefined, onFocus: () => void) => {
    if (field) {
      passwordFocusedRef.current = field
      clearPasswordError(field)
    }
    onFocus()
  }

  const handlePasswordBlur = (field: PasswordField | undefined, onBlur: () => void) => {
    if (field && passwordFocusedRef.current === field) {
      passwordFocusedRef.current = null
      clearPasswordError(field)
    }
    onBlur()
  }

  const setRegisterFieldFocus = (field: keyof typeof registerForm, isFocused: boolean) => {
    setRegisterFocused((prev) => ({ ...prev, [field]: isFocused }))
  }

  const renderAuthInput = ({
    label,
    value,
    onChange,
    isFocused,
    onFocus,
    onBlur,
    inputMode,
    name,
    autoComplete,
    hasError = false,
    errorText,
  }: {
    label: string
    value: string
    onChange: (value: string) => void
    isFocused: boolean
    onFocus: () => void
    onBlur: () => void
    inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
    name?: string
    autoComplete?: string
    hasError?: boolean
    errorText?: string
  }) => (
    <InputWrapper>
      <StyledInput
        value={value}
        inputMode={inputMode}
        name={name}
        autoComplete={autoComplete}
        $hasError={hasError}
        onChange={(e) => onChange(e.currentTarget.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            handleAuthEnter()
          }
        }}
      />
      <FloatingLabel $hasValue={!!value} $isFocused={isFocused}>
        {label}
      </FloatingLabel>
      {hasError && errorText ? (
        <InputErrorText>{errorText}</InputErrorText>
      ) : null}
    </InputWrapper>
  )

  const renderPositiveIntegerAuthInput = ({
    label,
    value,
    onValidChange,
    isFocused,
    onFocus,
    onBlur,
    errorField,
    name,
    autoComplete,
  }: {
    label: string
    value: string
    onValidChange: (value: string) => void
    isFocused: boolean
    onFocus: () => void
    onBlur: () => void
    errorField: PositiveIntegerField
    name?: string
    autoComplete?: string
  }) => {
    const shouldShowError = positiveIntegerFocusedRef.current === errorField && isFocused && positiveIntegerErrors[errorField]

    return renderAuthInput({
      label,
      value,
      inputMode: "numeric",
      name,
      autoComplete,
      onChange: (nextValue) => handlePositiveIntegerInput(nextValue, onValidChange, errorField),
      hasError: shouldShowError,
      errorText: "*请输入正整数",
      isFocused,
      onFocus: () => handlePositiveIntegerFocus(errorField, onFocus),
      onBlur: () => handlePositiveIntegerBlur(errorField, onBlur),
    })
  }

  const renderPasswordInput = ({
    label,
    value,
    onChange,
    isFocused,
    onFocus,
    onBlur,
    showToggle = true,
    name,
    autoComplete,
    errorField,
    errorText,
  }: {
    label: string
    value: string
    onChange: (value: string) => void
    isFocused: boolean
    onFocus: () => void
    onBlur: () => void
    showToggle?: boolean
    name?: string
    autoComplete?: string
    errorField?: PasswordField
    errorText?: string
  }) => (
    <InputWrapper>
      <PasswordInputWrapper>
        <StyledInput
          value={value}
          onChange={(e) => handlePasswordInput(e.currentTarget.value, onChange, errorField)}
          type={showPasswordInLogin ? "text" : "password"}
          name={name}
          autoComplete={autoComplete}
          $hasError={!!errorField && passwordFocusedRef.current === errorField && passwordErrors[errorField]}
          onFocus={() => handlePasswordFocus(errorField, onFocus)}
          onBlur={() => handlePasswordBlur(errorField, onBlur)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleAuthEnter()
            }
          }}
          style={showToggle ? { paddingRight: "32px" } : undefined}
        />
        {showToggle && (
          <PasswordToggle
            type="button"
            onClick={() => setShowPasswordInLogin(!showPasswordInLogin)}
          >
            <EyeIcon visible={showPasswordInLogin} />
          </PasswordToggle>
        )}
      </PasswordInputWrapper>
      <FloatingLabel $hasValue={!!value} $isFocused={isFocused}>
        {label}
      </FloatingLabel>
      {!!errorField && passwordFocusedRef.current === errorField && passwordErrors[errorField] && errorText ? (
        <InputErrorText>{errorText}</InputErrorText>
      ) : null}
    </InputWrapper>
  )

  return (
    <Container>
      {/* 顶部导航栏 */}
      <Header>
        <Logo>
          <LogoIcon src={SITE_LOGO_URL} alt="Logo" />
          <LogoText>边坡爆破智能设计平台</LogoText>
        </Logo>
        <HeaderCenter>
          <HeaderLink>产品介绍</HeaderLink>
          <HeaderLink>使用指南</HeaderLink>
          <HeaderLink href="https://sklpb.jhun.edu.cn/" target="_blank">技术支持</HeaderLink>
          <HeaderLink onClick={handleAboutClick}>关于我们</HeaderLink>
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
            <>
              <RegisterButton onClick={handleRegisterClick}>注册</RegisterButton>
              <LoginButton onClick={handleLoginClick}>登录</LoginButton>
            </>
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
        <ModalOverlay
          onMouseDown={handleAuthBackdropMouseDown}
          onClick={handleAuthBackdropClick}
        >
          <AuthModalContent
            className={`modal-center-fade${isAuthModalClosing ? ' is-closing' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <AuthCloseButton onClick={handleCloseModal}>✕</AuthCloseButton>
            <AuthFormPanel>
              <AuthHeader>
                {authMode === 'register' ? (
                  <BackButton
                    type="button"
                    onClick={() => handleAuthModeChange('login')}
                    aria-label="返回登录"
                  >
                    ←
                  </BackButton>
                ) : (
                  null
                )}
                <AuthTitle>{authMode === 'login' ? '登录账号' : '注册账号'}</AuthTitle>
              </AuthHeader>

              <Block
                key={authMode}
                className={`auth-mode-fade${isAuthModeLeaving ? ' is-leaving' : ''}`}
                marginTop="0.7rem"
              >
                {authMode === 'login' ? (
                  <>
                  {renderPositiveIntegerAuthInput({
                    label: "手机号",
                    value: loginForm.username,
                    onValidChange: (nextValue) => setLoginForm({ ...loginForm, username: nextValue }),
                    errorField: "loginUsername",
                    name: "username",
                    autoComplete: "username",
                    isFocused: usernameFocused,
                    onFocus: () => setUsernameFocused(true),
                    onBlur: () => setUsernameFocused(false),
                  })}

                  {renderPasswordInput({
                    label: "密码",
                    value: loginForm.password,
                    onChange: (value) => setLoginForm({ ...loginForm, password: value }),
                    isFocused: passwordFocused,
                    onFocus: () => setPasswordFocused(true),
                    onBlur: () => setPasswordFocused(false),
                    name: "current-password",
                    autoComplete: "current-password",
                  })}

                  <AuthSwitchPrompt>
                    还没有账号？
                    <AuthSwitchLink onClick={() => handleAuthModeChange('register')}>
                      去注册
                    </AuthSwitchLink>
                  </AuthSwitchPrompt>
                  </>
                ) : (
                  <>
                  {renderAuthInput({
                    label: "用户名",
                    value: registerForm.userName,
                    onChange: (value) => setRegisterForm({ ...registerForm, userName: value }),
                    isFocused: !!registerFocused.userName,
                    onFocus: () => setRegisterFieldFocus("userName", true),
                    onBlur: () => setRegisterFieldFocus("userName", false),
                    name: "new-username",
                    autoComplete: "name",
                  })}

                  {renderAuthInput({
                    label: "真实姓名（可选）",
                    value: registerForm.realName,
                    onChange: (value) => setRegisterForm({ ...registerForm, realName: value }),
                    isFocused: !!registerFocused.realName,
                    onFocus: () => setRegisterFieldFocus("realName", true),
                    onBlur: () => setRegisterFieldFocus("realName", false),
                    name: "real-name",
                    autoComplete: "name",
                  })}

                  {renderPositiveIntegerAuthInput({
                    label: "手机号",
                    value: registerForm.phone,
                    onValidChange: (nextValue) => setRegisterForm({ ...registerForm, phone: nextValue }),
                    errorField: "registerPhone",
                    name: "new-phone",
                    autoComplete: "tel",
                    isFocused: !!registerFocused.phone,
                    onFocus: () => setRegisterFieldFocus("phone", true),
                    onBlur: () => setRegisterFieldFocus("phone", false),
                  })}

                  {renderPositiveIntegerAuthInput({
                    label: "组织机构ID",
                    value: registerForm.orgId,
                    onValidChange: (nextValue) => setRegisterForm({ ...registerForm, orgId: nextValue }),
                    errorField: "registerOrgId",
                    name: "organization-id",
                    autoComplete: "organization",
                    isFocused: !!registerFocused.orgId,
                    onFocus: () => setRegisterFieldFocus("orgId", true),
                    onBlur: () => setRegisterFieldFocus("orgId", false),
                  })}

                  {renderPasswordInput({
                    label: "密码",
                    value: registerForm.password,
                    onChange: (value) => setRegisterForm({ ...registerForm, password: value }),
                    isFocused: !!registerFocused.password,
                    onFocus: () => setRegisterFieldFocus("password", true),
                    onBlur: () => setRegisterFieldFocus("password", false),
                    name: "new-password",
                    autoComplete: "new-password",
                    errorField: "registerPassword",
                    errorText: "*请输入6-20位密码",
                  })}

                  {renderPasswordInput({
                    label: "确认密码",
                    value: registerForm.confirmPassword,
                    onChange: (value) => setRegisterForm({ ...registerForm, confirmPassword: value }),
                    isFocused: !!registerFocused.confirmPassword,
                    onFocus: () => setRegisterFieldFocus("confirmPassword", true),
                    onBlur: () => setRegisterFieldFocus("confirmPassword", false),
                    showToggle: false,
                    name: "confirm-new-password",
                    autoComplete: "new-password",
                  })}

                  <AuthSwitchPrompt>
                    已有账号？
                    <AuthSwitchLink onClick={() => handleAuthModeChange('login')}>
                      去登录
                    </AuthSwitchLink>
                  </AuthSwitchPrompt>
                  </>
                )}

                <Block marginTop="0.5rem">
                  <LoginButtonStyled
                    onClick={isLoading ? undefined : authMode === 'login' ? handleModalLogin : handleModalRegister}
                    disabled={isLoading}
                  >
                    {isLoading ? (authMode === 'login' ? '登录中...' : '注册中...') : (authMode === 'login' ? '登录' : '注册')}
                  </LoginButtonStyled>
                </Block>
              </Block>
            </AuthFormPanel>
            <AuthVisualPanel>
              <AuthInfoTitle>核心优势</AuthInfoTitle>
              <AuthInfoList aria-label="平台能力说明">
                {AUTH_INFO_ITEMS.map((item) => (
                  <AuthInfoItem key={item.index}>
                    <AuthInfoIndex>{item.index}</AuthInfoIndex>
                    <div>
                      <AuthInfoText>{item.title}</AuthInfoText>
                      <AuthInfoDescription>{item.description}</AuthInfoDescription>
                    </div>
                  </AuthInfoItem>
                ))}
              </AuthInfoList>
            </AuthVisualPanel>
          </AuthModalContent>
        </ModalOverlay>
      )}

      {/* 关于我们弹窗 */}
      {showAboutModal && (
        <ModalOverlay
          onMouseDown={handleAboutBackdropMouseDown}
          onClick={handleAboutBackdropClick}
        >
          <ModalContent
            className={`modal-center-fade${isAboutModalClosing ? ' is-closing' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <CloseButton onClick={handleCloseAboutModal}>✕</CloseButton>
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
