import { useState } from "react"
import { useStyletron } from "baseui"
import { BASE_ITEMS } from "~/constants/app-options"
import useAppContext from "~/hooks/useAppContext"
import { styled } from "baseui"
import Icons from "~/components/Icons"
import { useTranslation } from "react-i18next"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import { Block } from "baseui/block"

const Container = styled("div", (props) => ({
  width: "80px",
  backgroundColor: "#ffffff",
  display: "flex",
  padding: "6px 0",
}))

function PanelsList() {
  const { activePanel } = useAppContext()
  const { t } = useTranslation("editor")
  return (
    <Container> 
      <Scrollable autoHide={true}>
        {BASE_ITEMS.map((panelListItem) => (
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
        width: "80px",
        height: "75px",
        backgroundColor: "transparent",
        display: "flex",
        alignItems: "center",
        flexDirection: "column",
        justifyContent: "center",
        fontFamily: "Uber Move Text",
        fontWeight: 500,
        fontSize: "0.7rem",
        userSelect: "none",
        padding: "6px",
        transition: "all 0.2s ease",
        gap: "6px",
        position: "relative",
        borderRadius: "12px",
        cursor: "pointer",
        marginRight: "6px",
      }}
    >
      <Block
        $style={{
          width: "34px",
          height: "34px",
          borderRadius: "10px",
          backgroundColor: "transparent",
          transition: "background-color 0.25s ease, transform 0.25s ease, color 0.25s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: showHighlight ? "translateY(-2px)" : "none",
          color: isActive ? "#2855fc" : "#8E8E8E",
        }}
      >
        <Icon size={24} isActive={isActive} />
      </Block>
      <Block
        $style={{
          color: isActive ? "#2855fc" : "#8E8E8E",
          transition: "color 0.3s ease",
          fontSize: "0.65rem",
          fontWeight: 500,
          lineHeight: "1.2",
          textAlign: "center",
          maxWidth: "70px",
          overflow: "hidden",
          textOverflow: "ellipsis",
          display: "block"
        }}
      >
        {label}
      </Block>
    </Block>
  )
}

export default PanelsList