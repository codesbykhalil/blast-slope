import React, { Suspense } from "react"
import useAppContext from "~/hooks/useAppContext"
import panelItems from "./panelItems"
import useIsSidebarOpen from "~/hooks/useIsSidebarOpen"
import { Block } from "baseui/block"
import { PANEL_NAV_WIDTH, SIDEBAR_PANEL_WIDTH } from "./layout"

interface State {
  panel: string
}

function PanelsList() {
  const [state, setState] = React.useState<State>({ panel: "Text" })
  const isSidebarOpen = useIsSidebarOpen()
  const { activePanel, activeSubMenu } = useAppContext()

  React.useEffect(() => {
    setState({ panel: activePanel })
  }, [activePanel])

  React.useEffect(() => {
    if (activeSubMenu) {
      setState({ panel: activeSubMenu })
    } else {
      setState({ panel: activePanel })
    }
  }, [activeSubMenu])

  // @ts-ignore
  const Component = panelItems[state.panel]

  return (
    <Block
      id="EditorPanelItemViewport"
      $style={{
        position: "absolute",
        left: `${PANEL_NAV_WIDTH}px`,
        top: 0,
        bottom: 0,
        width: `${SIDEBAR_PANEL_WIDTH}px`,
        flex: "0 0 auto",
        overflow: "hidden",
        pointerEvents: isSidebarOpen ? "auto" : "none",
        zIndex: 1,
      }}
    >
      <Block
        id="EditorPanelItem"
        $style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          background: "#FFFFFF",
          width: `${SIDEBAR_PANEL_WIDTH}px`,
          minWidth: `${SIDEBAR_PANEL_WIDTH}px`,
          borderRight: "1px solid #d7d8e3",
          borderLeft: "1px solid #d7d8e3",
          display: "flex",
          transform: isSidebarOpen ? "translateX(0)" : "translateX(-100%)",
          opacity: isSidebarOpen ? 1 : 0,
          transition: "transform 0.28s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease",
          overflow: "hidden",
          boxShadow: isSidebarOpen ? "8px 0 24px rgba(15, 23, 42, 0.08)" : "none",
          willChange: "transform, opacity",
        }}
      >
        {Component && (
          <Suspense
            fallback={
              <Block
                $style={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#64748b",
                  fontSize: "13px",
                }}
              >
                加载中...
              </Block>
            }
          >
            <Component />
          </Suspense>
        )}
      </Block>
    </Block>
  )
}

export default PanelsList
