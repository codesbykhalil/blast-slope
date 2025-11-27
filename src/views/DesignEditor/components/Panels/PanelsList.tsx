import { useState } from "react"
import { useStyletron } from "baseui"
import { BASE_ITEMS, VIDEO_PANEL_ITEMS } from "~/constants/app-options"
import useAppContext from "~/hooks/useAppContext"
import { styled } from "baseui"
import Icons from "~/components/Icons"
import { useTranslation } from "react-i18next"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import useEditorType from "~/hooks/useEditorType"
import Scrollable from "~/components/Scrollable"
import { Block } from "baseui/block"

const Container = styled("div", (props) => ({
  width: "60px",
  backgroundColor: "#ffffff",
  display: "flex",
  padding: "6px 0",
}))

function PanelsList() {
  const { activePanel } = useAppContext()
  const { t } = useTranslation("editor")
  const editorType = useEditorType()
  const PANEL_ITEMS = editorType === "VIDEO" ? VIDEO_PANEL_ITEMS : BASE_ITEMS
  return (
    <Container> 
      <Scrollable autoHide={true}>
        {PANEL_ITEMS.map((panelListItem) => (
          <PanelListItem
            label={t(`panels.panelsList.${panelListItem.id}`)}
            name={panelListItem.name}
            key={panelListItem.name}
            icon={panelListItem.name} //调取属性
            activePanel={activePanel}
          />
        ))}
      </Scrollable>
    </Container>
  )
}

function PanelListItem({ label, icon, activePanel, name }: any) {
  const { setActivePanel } = useAppContext()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [, theme] = useStyletron()
  // @ts-ignore
  const Icon = Icons[icon]
  const isActive = name === activePanel
  const [isHovered, setIsHovered] = useState(false)
  const showHighlight = isActive || isHovered

  return (
    <Block
      id={"EditorPanelList"}
      onClick={() => {
        setIsSidebarOpen(true)
        setActivePanel(name)
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      $style={{
        width: "60px",
        height: "60px",
        backgroundColor: "transparent",
        display: "flex",
        alignItems: "center",
        flexDirection: "column",
        justifyContent: "center",
        fontFamily: "Uber Move Text",
        fontWeight: 500,
        fontSize: "0.7rem",
        userSelect: "none",
        padding: "12px 0",
        transition: "all 0.2s ease",
        gap: "5px",
        position: "relative",
        borderRadius: "12px",
        cursor: "pointer",
      }}
    >
      <Block
        $style={{
          width: "34px",
          height: "34px",
          borderRadius: "10px",
          backgroundColor: showHighlight ? "rgba(59, 130, 246, 0.18)" : "transparent",
          transition: "background-color 0.25s ease, transform 0.25s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: showHighlight ? "translateY(-2px)" : "none",
        }}
      >
        <Icon size={20} isActive={isActive} />
      </Block>
      <Block
        $style={{
          color: isActive ? theme.colors.primary : theme.colors.contentPrimary,
          transition: "color 0.3s ease",
          display: "none"
        }}
      >
        {label}
      </Block>
    </Block>
  )
}

export default PanelsList