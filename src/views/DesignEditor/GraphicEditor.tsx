import { useEffect } from "react"
import Navbar from "./components/Navbar"
import Panels from "./components/Panels"
import Canvas from "./components/Canvas"
import Footer from "./components/Footer"
import Toolbox from "./components/Toolbox"
import EditorContainer from "./components/EditorContainer"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import ChatAssistant from "~/components/ChatAssistant"
import useAppContext from "~/hooks/useAppContext"
import { PanelType } from "~/constants/app-options"
import { SITE_LOGO_URL } from "~/constants/siteLogo"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"

/**
 * 边坡爆破设计工作区主编辑器。
 */
function GraphicEditor() {
  const { setEditorType, setEditorConfig } = useDesignEditorContext()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const { setActivePanel } = useAppContext()

  useEffect(() => {
    setEditorType("GRAPHIC")
    setEditorConfig({
      icon: SITE_LOGO_URL,
      title: "边坡爆破设计",
    })
    setIsSidebarOpen(true)
    setActivePanel(PanelType.IMPORT)
  }, [setEditorType, setEditorConfig, setIsSidebarOpen, setActivePanel])

  return (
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
  )
}

export default GraphicEditor

