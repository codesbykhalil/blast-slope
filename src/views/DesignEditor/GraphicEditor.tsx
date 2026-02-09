import React, { useEffect } from "react"
import Navbar from "./components/Navbar"
import Panels from "./components/Panels"
import Canvas from "./components/Canvas"
import Footer from "./components/Footer"
import Toolbox from "./components/Toolbox"
import EditorContainer from "./components/EditorContainer"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { useNavigate } from "react-router-dom"
import ChatAssistant from "~/components/ChatAssistant"
import { DesignEditorContext } from "~/contexts/DesignEditor"
import useAppContext from "~/hooks/useAppContext"
import { PanelType } from "~/constants/app-options"
import slopeLogo from "~/assets/icons/slope-logo.png"

/**
 * GraphicEditor组件
 * 
 * 处理全断面设计的主编辑器界面，能够根据用户从首页选择的模板加载对应配置
 */
function GraphicEditor() {
  const { setEditorType, setEditorConfig } = useDesignEditorContext()
  const navigate = useNavigate()
  const { setIsSidebarOpen } = React.useContext(DesignEditorContext)
  const { setActivePanel } = useAppContext()

  // 组件加载时确保侧边栏为打开状态，并设置活动面板为文件导入
  React.useEffect(() => {
    // 设置侧边栏为打开状态
    setIsSidebarOpen(true)
    
    // 设置活动面板为文件导入
    setActivePanel(PanelType.IMPORT)
    
    console.log('GraphicEditor: 侧边栏已设置为打开状态，活动面板设置为文件导入')

    // 监听页面加载完成事件，再次确保侧边栏打开和正确的活动面板
    const ensureSettings = () => {
      setTimeout(() => {
        setIsSidebarOpen(true)
        setActivePanel(PanelType.IMPORT)
        console.log('GraphicEditor: 页面加载完成后再次确保侧边栏打开和文件导入面板激活')
      }, 500)
    }

    window.addEventListener('load', ensureSettings)
    
    // 直接设置一个延时，确保在组件挂载后一段时间内再次设置
    // const timerId = setTimeout(() => {
    //   setIsSidebarOpen(true)
    //   setActivePanel(PanelType.ROCKSPECIES)
    //   console.log('GraphicEditor: 延时500ms后再次确保设置生效')
    // }, 500)
    
    // 清理函数
    return () => {
      window.removeEventListener('load', ensureSettings)
      // clearTimeout(timerId)
    }
  }, [setIsSidebarOpen, setActivePanel])

  // 组件加载时从localStorage获取选中的模板信息
  useEffect(() => {
    const selectedTemplateJson = localStorage.getItem('selectedTemplate')
    
    if (selectedTemplateJson) {
      try {
        const selectedTemplate = JSON.parse(selectedTemplateJson)
        
        // 设置编辑器类型和配置
        setEditorType(selectedTemplate.type)
        setEditorConfig({
          icon: selectedTemplate.icon,
          title: selectedTemplate.title,
        })
        
        console.log('从localStorage加载模板:', selectedTemplate)
      } catch (error) {
        console.error('解析模板信息失败:', error)
        // 解析失败时使用默认配置
        setDefaultConfig()
      }
    } else {
      // 如果没有选中的模板，使用默认配置
      console.log('未找到选中的模板，使用默认配置')
      setDefaultConfig()
    }
    
    // 设置默认配置的辅助函数
    function setDefaultConfig() {
      setEditorType("GRAPHIC")
      setEditorConfig({
        icon: slopeLogo, // 使用导入的边坡logo图标
        title: "边坡爆破设计",
      })
    }
  }, [setEditorType, setEditorConfig, navigate])

  return (
    <>
      <EditorContainer>
        <Navbar />
        <div style={{ display: "flex", flex: 1 }}>
          <Panels />
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <Toolbox />
            <Canvas />
            <Footer />
            <ChatAssistant />
          </div>
        </div>
      </EditorContainer>
    </>
  )
}

export default GraphicEditor

