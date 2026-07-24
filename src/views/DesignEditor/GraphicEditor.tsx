import { useEffect, useState } from "react"
import Navbar from "./components/Navbar"
import Panels from "./components/Panels"
import Canvas from "./components/Canvas"
import EditorContainer from "./components/EditorContainer"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import ChatAssistant from "~/components/ChatAssistant"
import useAppContext from "~/hooks/useAppContext"
import { PanelType } from "~/constants/app-options"
import { SITE_LOGO_URL } from "~/constants/siteLogo"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import useIsSidebarOpen from "~/hooks/useIsSidebarOpen"
import { CanvasOverlayHost } from "./components/Canvas/CanvasOverlayPanel"
import { SIDEBAR_PANEL_WIDTH } from "./components/Panels/layout"

const SIDEBAR_ANIMATION_MS = 280

/**
 * 边坡爆破设计工作区主编辑器。
 */
function GraphicEditor() {
  const { setEditorType, setEditorConfig } = useDesignEditorContext()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const isSidebarOpen = useIsSidebarOpen()
  const { setActivePanel } = useAppContext()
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
    const timeoutId = window.setTimeout(() => {
      setCanvasSidebarOffset(isSidebarOpen ? SIDEBAR_PANEL_WIDTH : 0)
    }, SIDEBAR_ANIMATION_MS)
    return () => window.clearTimeout(timeoutId)
  }, [isSidebarOpen])

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"))
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [canvasSidebarOffset])

  return (
    <EditorContainer>
      <Navbar />
      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>
        <Panels />
        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            marginLeft: canvasSidebarOffset,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <Canvas />
          <CanvasOverlayHost />
          <ChatAssistant />
        </div>
      </div>
    </EditorContainer>
  )
}

export default GraphicEditor

