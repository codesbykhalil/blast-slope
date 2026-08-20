import React, { useEffect, useRef, useState } from "react"
import { styled } from "baseui"
import { Button } from "baseui/button"
import { useEditor } from "@layerhub-io/react"
import { Block } from "baseui/block"
import { Theme } from "baseui/theme"
import { StatefulPopover, PLACEMENT } from "baseui/popover"
import { ChevronDown } from "baseui/icon"
import { useNavigate } from "react-router-dom"
import { useUserStore } from "~/store/userStore"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { userApi } from "~/api/user"
import cookie from 'js-cookie'
// 导入 useRockStore，用于操作岩石相关全局状态
import { useRockStore } from "~/store/imageStore"
import { useRockStructureStore } from '~/store/rockStructureStore'
import { useRockStructureFaceStore } from '~/store/rockStructureFaceStore'
// 导入创建新项目弹窗组件
import CreateProjectModel from './CreateProjectModel'
import { usePanelStore } from "~/store/panelStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useModelStore } from "~/store/modelStore"
import { useModelCutStore } from "~/store/modelCutStore"
import CloudFileModal from './CloudFileModal'
import SaveFileModal from './SaveFileModal'
import { mockSaveToCloudApi, saveToLocalFile, getCurrentProjectData } from '~/api/saveFile'
import { clearProjectData } from "~/utils/projectDataManager"
import ProjectManager from "~/utils/projectManager"
import eventBus from "~/utils/eventBus"
import { showGlobalMessage } from '~/components/GlobalMessage/messageBus'
import { toast } from 'react-toastify'
import { toaster } from 'baseui/toast'
// 导入菜单图标
import { User, Folder, Settings, Book, LogOut } from '~/components/Icons/menu'

const Container = styled<"div", {}, Theme>("div", ({ $theme }) => ({
  height: "56px",
  background: "linear-gradient(to right, #3b82f6, #60a5fa)", // 进一步减淡的蓝色渐变
  width: "100%",
  display: "flex",
  padding: "0 2rem",
  alignItems: "center",
  justifyContent: "space-between",
  position: "relative",
  zIndex: 1000,
  boxShadow: "0 4px 16px rgba(59, 130, 246, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.2)", // 调整阴影颜色
}))

const TitleContainer = styled("div", {
  display: "flex",
  alignItems: "center",
  gap: "1rem",
})

const IconWrapper = styled("div", {
  width: "32px",
  height: "32px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "8px", // 与按钮圆角保持一致
  overflow: "hidden", // 确保圆角生效
  "& img": {
    width: "100%",
    height: "100%",
    objectFit: "contain",
  },
})

const NavButton = styled(Button, {
  backgroundColor: "transparent !important",
  color: "#ffffff !important",
  position: "relative",
  zIndex: 1001,
  height: "32px !important",
  minWidth: "auto",
  padding: "0 20px !important",
  fontSize: "12px !important",
  fontWeight: "600 !important",
  border: "none !important",
  boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
  borderRadius: "18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
  backdropFilter: "blur(8px)",
  textShadow: "0 1px 2px rgba(0,0,0,0.2)",

  ":hover": {
    transform: "translateY(-2px)",
    boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
  },

  ":active": {
    transform: "translateY(0)",
    boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
  },
})

const CreateProjectButton = styled(NavButton, {
  background: "linear-gradient(45deg, #3b82f6, #2563eb)",
  ":hover": {
    background: "linear-gradient(45deg, #2563eb, #1d4ed8)",
    transform: "translateY(-2px)",
    boxShadow: "0 4px 12px rgba(59, 130, 246, 0.3)",
  },
  ":active": {
    background: "linear-gradient(45deg, #1d4ed8, #1e40af)",
    transform: "translateY(0)",
    boxShadow: "0 2px 6px rgba(59, 130, 246, 0.2)",
  },
})

const OpenButton = styled(NavButton, {
  background: "linear-gradient(45deg, #3b82f6, #2563eb)",
  ":hover": {
    background: "linear-gradient(45deg, #2563eb, #1d4ed8)",
    transform: "translateY(-2px)",
    boxShadow: "0 4px 12px rgba(37, 99, 235, 0.3)",
  },
  ":active": {
    background: "linear-gradient(45deg, #1d4ed8, #1e40af)",
    transform: "translateY(0)",
    boxShadow: "0 2px 6px rgba(37, 99, 235, 0.2)",
  },
})

const SaveButton = styled(NavButton, {
  background: "linear-gradient(45deg, #3b82f6, #2563eb)",
  ":hover": {
    background: "linear-gradient(45deg, #2563eb, #1d4ed8)",
    transform: "translateY(-2px)",
    boxShadow: "0 4px 12px rgba(29, 78, 216, 0.3)",
  },
  ":active": {
    background: "linear-gradient(45deg, #1d4ed8, #1e40af)",
    transform: "translateY(0)",
    boxShadow: "0 2px 6px rgba(29, 78, 216, 0.2)",
  },
})

const SaveLocalButton = styled(NavButton, {
  background: "linear-gradient(45deg, #1e40af, #1e3a8a)",
  ":hover": {
    background: "linear-gradient(45deg, #1e3a8a, #1e3a8a)",
    transform: "translateY(-2px)",
    boxShadow: "0 4px 12px rgba(30, 64, 175, 0.3)",
  },
  ":active": {
    background: "linear-gradient(45deg, #1e3a8a, #1e3a8a)",
    transform: "translateY(0)",
    boxShadow: "0 2px 6px rgba(30, 64, 175, 0.2)",
  },
})

const Title = styled(Block, {
  color: "#ffffff",
  fontSize: "18px",
  fontWeight: 600,
  letterSpacing: "0.5px",
  padding: "0 12px",
  borderLeft: "3px solid rgba(255, 255, 255, 0.8)",
})

const CurrentProjectTitle = styled("div", {
  position: "absolute",
  left: "50%",
  top: "50%",
  transform: "translate(-50%, -50%)",
  maxWidth: "34vw",
  minWidth: "160px",
  padding: "0 16px",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 700,
  lineHeight: "32px",
  textAlign: "center",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  pointerEvents: "none",
  textShadow: "0 1px 3px rgba(0, 0, 0, 0.22)",
})

const UserMenuContainer = styled("div", {
  position: "fixed",
  top: 0,
  right: 0,
  height: "100vh",
  width: "380px",
  background: "#ffffff",
  boxShadow: "-4px 0 24px rgba(0,0,0,0.15)",
  transform: "translateX(100%)",
  transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
  zIndex: 2000,
  borderTopLeftRadius: "12px",
  borderBottomLeftRadius: "12px",
})

const UserMenuOverlay = styled("div", {
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: "rgba(0,0,0,0.4)",
  opacity: 0,
  visibility: "hidden",
  transition: "all 0.3s ease",
  zIndex: 1999,
})

const MenuItem = styled("div", {
  display: "flex",
  alignItems: "center",
  padding: "10px 20px",
  cursor: "pointer",
  color: "#24292f",
  fontSize: "15px",
  transition: "background 0.2s ease",
  ":hover": {
    background: "#f6f8fa",
  },
})

const MenuDivider = styled("div", {
  height: "1px",
  background: "#d0d7de",
  margin: "8px 0",
})

const MenuHeader = styled("div", {
  padding: "16px 20px",
  borderBottom: "1px solid #d0d7de",
  borderTopLeftRadius: "12px",
})

const UserName = styled("div", {
  color: "#24292f",
  fontSize: "16px",
  fontWeight: 600,
  marginLeft: "12px",
  marginTop: "0",
})

const UserInfo = styled("div", {
  display: "flex",
  alignItems: "center",
  cursor: "pointer",
  borderRadius: "50%",
  transition: "all 0.2s ease",
  ":hover": {
    background: "rgba(255, 255, 255, 0.1)",
    boxShadow: "0 0 0 2px rgba(255, 255, 255, 0.2)",
  },
})

// 根据用户名生成颜色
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

// 用户名首字母头像组件
function UserAvatar({ name, size = 36 }: { name: string; size?: number }) {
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
      fontSize: `${size * 0.45}px`, // 从0.5减小到0.45
      fontWeight: 600,
      userSelect: 'none',
    }}>
      {firstChar}
    </div>
  )
}

function UserMenu({ onClose, onLogout }: { onClose: () => void; onLogout: () => void }) {
  const navigate = useNavigate()
  const { setEditorType } = useDesignEditorContext()
  const { clearSession, currentUser, userInfo, username: storedUsername } = useUserStore()
  // 这里直接用 useRockStore 获取岩石相关 setter，不会影响原有需求
  const { setSelectedRockType, setSelectedRockTypeId, setSelectedStrength, setSelectedRangeIndex } = useRockStore()
  const { resetValues } = useRockStructureFaceStore()
  const { resetStructure } = useRockStructureStore()
  const resetBlastAreaState = useBlastAreaStore(state => state.resetState)
  const resetModelState = useModelStore(state => state.resetModelState)
  
  // 获取用户名
  const username = currentUser?.username || storedUsername || userInfo?.map?.username || '用户'
  
  const handleMenuItemClick = async (label: string) => {
    // 退出登录
    if (label === "退出登录") {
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
        resetBlastAreaState()
        const currentModelState = useModelStore.getState()
        new Set([currentModelState.plyFileUrl, currentModelState.sourceModelUrl]).forEach((url) => {
          if (url?.startsWith("blob:")) URL.revokeObjectURL(url)
        })
        resetModelState()
        useModelCutStore.getState().reset()
        eventBus.emit('clearModel')
        eventBus.emit('clearAllSceneArtifacts')
        eventBus.emit('startCanvasRendering')
        onLogout()
        clearSession()
        // 不清除用户名，保留用户信息
        setEditorType('NONE')
        onClose()
        // 显示退出成功提示
        showGlobalMessage('success', '已退出登录')
        navigate('/')  // 导航到首页
      }
    }
  }

  const menuItems = [
    { label: "个人资料", icon: User },
    { label: "我的项目", icon: Folder },
    { label: "系统设置", icon: Settings },
    { label: "帮助文档", icon: Book },
    { label: "退出登录", icon: LogOut },
  ]

  return (
    <>
      <UserMenuOverlay 
        onClick={onClose}
        style={{
          opacity: 1,
          visibility: "visible"
        }}
      />
      <UserMenuContainer
        style={{
          transform: "translateX(0)"
        }}
      >
        <MenuHeader>
          <Block display="flex" alignItems="center" justifyContent="space-between">
            <Block display="flex" alignItems="center">
              <UserAvatar name={username} size={40} />
              <UserName>{username}</UserName>
            </Block>
            <Button
              onClick={onClose}
              overrides={{
                BaseButton: {
                  style: {
                    backgroundColor: "transparent",
                    color: "#666",
                    padding: "8px",
                    minWidth: "auto",
                    ":hover": {
                      backgroundColor: "rgba(0,0,0,0.05)",
                    }
                  }
                }
              }}
            >
              ✕
            </Button>
          </Block>
        </MenuHeader>

        {menuItems.map((item, index) => {
          const IconComponent = item.icon
          return (
            <React.Fragment key={index}>
              <MenuItem onClick={() => handleMenuItemClick(item.label)}>
                <span style={{ marginRight: "12px", display: "flex", alignItems: "center", color: "#6B7280" }}>
                  <IconComponent size={18} />
                </span>
                {item.label}
              </MenuItem>
              {index === 2 && <MenuDivider />}
            </React.Fragment>
          )
        })}
      </UserMenuContainer>
    </>
  )
}

const Navbar = () => {
  const editor = useEditor()
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const { editorConfig } = useDesignEditorContext()
  const [dropdownVisible, setDropdownVisible] = useState(false)
  const [cloudFileVisible, setCloudFileVisible] = useState(false)
  const [saveFileModalVisible, setSaveFileModalVisible] = useState(false)
  const [currentProjectTitle, setCurrentProjectTitle] = useState(() => {
    return sessionStorage.getItem('currentProjectTitle') || ''
  })
  const anchorRef = useRef<HTMLDivElement>(null)
  const fileButtonRef = useRef<HTMLDivElement>(null)
  const closeAllPanels = usePanelStore(state => state.closeAllPanels)
  
  // 获取用户信息 - 优先使用单独存储的用户名
  const { currentUser, userInfo, username: storedUsername } = useUserStore()
  const username = currentUser?.username || storedUsername || userInfo?.map?.username || '用户'

  useEffect(() => {
    const unsubscribe = eventBus.on("openCreateProjectModal", () => {
      closeAllPanels()
      setDropdownVisible(true)
    })
    return () => unsubscribe()
  }, [closeAllPanels])

  const clearProjectSession = () => {
    setCurrentProjectTitle('')
    sessionStorage.removeItem('currentProjectTitle')
    sessionStorage.removeItem('AllProjectData')
    sessionStorage.removeItem('SavedProjectMessage')
    sessionStorage.removeItem('workFace')
    clearProjectData()
    ProjectManager.clearProjectId()
  }

  const handleOpenFile = () => {
    closeAllPanels()
    setCloudFileVisible(true)
  }

  const handleSave = () => {
    closeAllPanels()
    setSaveFileModalVisible(true)
  }

  const handleSaveConfirm = async (fileName: string, saveType: 'cloud' | 'local' | 'both') => {
    try {
      const currentData = getCurrentProjectData()
      let cloudSuccess = false;
      let localSuccess = false;
      
      if (saveType === 'cloud' || saveType === 'both') {
        // 保存到云端
        const response = await mockSaveToCloudApi.saveProject({
          projectId: currentData.projectId,
          fileName,
          projectData: currentData.projectData,
          outlineData: currentData.outlineData,
          timestamp: currentData.timestamp
        })
        
        if (response.code === 1) {
          cloudSuccess = true;
          console.log('云端保存结果:', response.data)
          // 只在单独保存云端时显示提示
          if (saveType === 'cloud') {
            showGlobalMessage('success', `文件已成功保存到云端: ${fileName}`)
          }
        } else {
          showGlobalMessage('error', `云端保存失败: ${response.msg}`)
          if (saveType === 'cloud') return // 如果只保存云端且失败，直接返回
        }
      }
      
      if (saveType === 'local' || saveType === 'both') {
        // 保存到本地
        const saveData = {
          fileName,
          projectId: currentData.projectId,
          projectData: currentData.projectData,
          outlineData: currentData.outlineData,
          savedAt: currentData.timestamp,
          version: '1.0.0'
        }
        
        const success = saveToLocalFile(saveData, fileName)
        
        if (success) {
          localSuccess = true;
          // 只在单独保存本地时显示提示
          if (saveType === 'local') {
            showGlobalMessage('success', `文件已成功保存到本地: ${fileName}.json`)
          }
        } else {
          showGlobalMessage('error', '本地保存失败，请重试')
        }
      }
      
      if (saveType === 'both') {
        if (cloudSuccess && localSuccess) {
          showGlobalMessage('success', `文件已同时保存到云端和本地: ${fileName}`)
        } else if (cloudSuccess) {
          showGlobalMessage('error', `文件已保存到云端，但本地保存失败: ${fileName}`)
        } else if (localSuccess) {
          showGlobalMessage('error', `文件已保存到本地，但云端保存失败: ${fileName}`)
        }
      }
      
    } catch (error: any) {
      console.error('保存失败:', error)
    }
  }

  const getDefaultFileName = () => {
    const now = new Date()
    const dateStr = now.toISOString().slice(0, 19).replace(/[T:]/g, '-')
    const projectId = sessionStorage.getItem('projectId') || 'project'
    return `${projectId}_${dateStr}`
  }

  return (
    <Container>
      <TitleContainer>
        {editorConfig.icon && (
          <IconWrapper>
            <img src={editorConfig.icon} alt="边坡爆破设计" />
          </IconWrapper>
        )}
        <Title>
          边坡爆破设计
        </Title>
      </TitleContainer>

      {currentProjectTitle && (
        <CurrentProjectTitle title={currentProjectTitle}>
          {currentProjectTitle}
        </CurrentProjectTitle>
      )}

      <Block display="flex" alignItems="center" gridGap="1rem">
        <Block display="flex" gridGap="12px">
          {/* 用 div 包裹按钮和下拉菜单，便于定位 */}
          <div style={{ position: "relative", display: "inline-block" }} ref={anchorRef}>
            <CreateProjectButton
              onClick={() => 
                {
                  closeAllPanels()
                  setDropdownVisible((v) => !v)
                }
              }
              overrides={{
                BaseButton: {
                  style: {
                    fontSize: "12px !important",
                    fontWeight: "600 !important",
                  }
                }
              }}
            >
              创建新项目
            </CreateProjectButton>
            {/* 下拉菜单 */}
            <CreateProjectModel
              visible={dropdownVisible}
              onClose={() => setDropdownVisible(false)}
              onConfirm={(project, tunnel, workArea, stakeNumber, _projectId, projectTitle) => {
                const title = projectTitle || [project, tunnel, workArea, stakeNumber]
                  .map(item => item.trim())
                  .filter(Boolean)
                  .join(' / ')

                setCurrentProjectTitle(title)
                sessionStorage.setItem('currentProjectTitle', title)
                setDropdownVisible(false)
              }}
              anchorRef={anchorRef}
            />
          </div>
          <div ref={fileButtonRef}>
            <OpenButton 
              onClick={handleOpenFile}
              overrides={{
                BaseButton: {
                  style: {
                    fontSize: "12px !important",
                    fontWeight: "600 !important",
                  }
                }
              }}
            >
              打开云端/服务文件
            </OpenButton>
          </div>
          <SaveButton 
            onClick={handleSave}
            overrides={{
              BaseButton: {
                style: {
                  fontSize: "12px !important",
                  fontWeight: "600 !important",
                }
              }
            }}
          >
            保存为云端/本地文件
          </SaveButton>
        </Block>

        <Block 
          height="24px" 
          width="3px" 
          backgroundColor="rgba(255, 255, 255, 0.8)"
        />

        <UserInfo onClick={() => {
          closeAllPanels()
          setIsUserMenuOpen(true)
        }}>
          <UserAvatar name={username} size={36} />
        </UserInfo>
      </Block>

      {isUserMenuOpen && (
        <UserMenu
          onClose={() => setIsUserMenuOpen(false)}
          onLogout={clearProjectSession}
        />
      )}

      <CloudFileModal
        visible={cloudFileVisible}
        anchorRef={fileButtonRef}
        onClose={() => setCloudFileVisible(false)}
      />

      <SaveFileModal
        visible={saveFileModalVisible}
        onClose={() => setSaveFileModalVisible(false)}
        onConfirm={handleSaveConfirm}
        defaultFileName={getDefaultFileName()}
      />
    </Container>
  )
}

export default Navbar
