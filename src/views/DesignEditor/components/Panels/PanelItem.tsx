import React from "react"
import useAppContext from "~/hooks/useAppContext"
import panelItems from "./panelItems"
import useIsSidebarOpen from "~/hooks/useIsSidebarOpen"
import { Block } from "baseui/block"
import eventBus from "~/utils/eventBus"

interface State {
  panel: string
}

// 侧边栏宽度常量
const SIDEBAR_WIDTH = 364

function PanelsList() {
  const [state, setState] = React.useState<State>({ panel: "Text" })
  const isSidebarOpen = useIsSidebarOpen()
  const { activePanel, activeSubMenu } = useAppContext()
  
  // 追踪上一次的侧边栏状态，用于检测变化
  const prevIsSidebarOpenRef = React.useRef(isSidebarOpen)
  // 控制实际的宽度占位（动画结束后才改变）
  const [layoutWidth, setLayoutWidth] = React.useState(isSidebarOpen ? SIDEBAR_WIDTH : 0)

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

  // 处理侧边栏状态变化
  React.useEffect(() => {
    // 检测侧边栏状态是否发生变化
    if (prevIsSidebarOpenRef.current !== isSidebarOpen) {
      prevIsSidebarOpenRef.current = isSidebarOpen
      
      if (isSidebarOpen) {
        // 展开时：立即设置宽度，让动画可见
        setLayoutWidth(SIDEBAR_WIDTH)
        // 动画结束后通知 canvas 更新尺寸
        const timer = setTimeout(() => {
          eventBus.emit('sidebarAnimationEnd')
        }, 280)
        return () => clearTimeout(timer)
      } else {
        // 收起时：动画结束后再改变宽度
        const timer = setTimeout(() => {
          setLayoutWidth(0)
          eventBus.emit('sidebarAnimationEnd')
        }, 280)
        return () => clearTimeout(timer)
      }
    }
  }, [isSidebarOpen])

  // @ts-ignore
  const Component = panelItems[state.panel]

  return (
    <Block
      id="EditorPanelItem"
      $style={{
        // 外层容器：使用固定宽度占位，动画结束后才改变
        width: `${layoutWidth}px`,
        flex: "none",
        overflow: "hidden", // 隐藏超出部分，让侧边栏收回时不可见
        position: "relative",
      }}
    >
      {/* 内层容器：使用 transform 动画，不影响布局 */}
      <Block
        $style={{
          position: "relative",
          width: `${SIDEBAR_WIDTH}px`,
          height: "100%",
          background: "#ffffff",
          display: "flex",
          flexDirection: "column",
          borderRight: "1px solid #d7d8e3",
          borderLeft: "1px solid #d7d8e3",
          transform: isSidebarOpen ? "translateX(0)" : `translateX(-${SIDEBAR_WIDTH}px)`,
          transition: "transform 0.28s ease-out",
        }}
      >
        {Component && <Component />}
      </Block>
    </Block>
  )
}

export default PanelsList