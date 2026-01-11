import React from "react"
import useAppContext from "~/hooks/useAppContext"
import panelItems from "./panelItems"
import useIsSidebarOpen from "~/hooks/useIsSidebarOpen"
import { Block } from "baseui/block"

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
      id="EditorPanelItem"
      $style={{
        // 外层容器：宽度动画
        width: isSidebarOpen ? "364px" : "0px",
        flex: "none",
        overflow: "hidden",
        transition: "width 0.28s ease-out",
        borderRight: isSidebarOpen ? "1px solid #d7d8e3" : "none",
        borderLeft: isSidebarOpen ? "1px solid #d7d8e3" : "none",
      }}
    >
      {/* 内层容器：固定宽度，内容不压缩 */}
      <Block
        $style={{
          width: "364px",
          minWidth: "364px",
          height: "100%",
          background: "#ffffff",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {Component && <Component />}
      </Block>
    </Block>
  )
}

export default PanelsList