import { useEffect, useState } from "react"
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
import useIsSidebarOpen from "~/hooks/useIsSidebarOpen"
import { useBlastAreaStore } from "~/store/blastAreaStore"

const SIDEBAR_PANEL_WIDTH = 364
const SIDEBAR_ANIMATION_MS = 280

/**
 * 边坡爆破设计工作区主编辑器。
 */
function GraphicEditor() {
  const { setEditorType, setEditorConfig } = useDesignEditorContext()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const isSidebarOpen = useIsSidebarOpen()
  const { activePanel, setActivePanel } = useAppContext()
  const setBlastAreaPlaneOpen = useBlastAreaStore((state) => state.setBlastAreaPlaneOpen)
  const [canvasSidebarOffset, setCanvasSidebarOffset] = useState(() =>
    isSidebarOpen ? SIDEBAR_PANEL_WIDTH : 0
  )

  useEffect(() => {
    setEditorType("GRAPHIC")
    setEditorConfig({
      icon: SITE_LOGO_URL,
      title: "边坡爆破设计",
    })
    setIsSidebarOpen(true)
    setActivePanel(PanelType.IMPORT)
  }, [setEditorType, setEditorConfig, setIsSidebarOpen, setActivePanel])

  useEffect(() => {
    if (activePanel !== PanelType.BLASTAREA) {
      setBlastAreaPlaneOpen(false)
    }
  }, [activePanel, setBlastAreaPlaneOpen])

  useEffect(() => {
    if (!isSidebarOpen) {
      setBlastAreaPlaneOpen(false)
    }
    const timeoutId = window.setTimeout(() => {
      setCanvasSidebarOffset(isSidebarOpen ? SIDEBAR_PANEL_WIDTH : 0)
    }, SIDEBAR_ANIMATION_MS)
    return () => window.clearTimeout(timeoutId)
  }, [isSidebarOpen, setBlastAreaPlaneOpen])

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"))
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [canvasSidebarOffset])

  return (
    <EditorContainer>
      <Navbar />
      <div style={{ display: "flex", flex: 1 }}>
        <Panels />
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            marginLeft: canvasSidebarOffset,
          }}
        >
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

