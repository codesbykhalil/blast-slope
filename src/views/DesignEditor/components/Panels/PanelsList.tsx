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
  width: "80px",
  backgroundColor: "#ffffff",
  display: "flex",
  padding: "6px 0", // 增加上下内边距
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
  const [css, theme] = useStyletron()
  // @ts-ignore
  const Icon = Icons[icon]
  const isActive = name === activePanel

  return (
    <Block
      id={"EditorPanelList"}
      onClick={() => {
        setIsSidebarOpen(true)
        setActivePanel(name)
      }}
      $style={{
        width: "80px",
        height: "80px", // 增加高度
        backgroundColor:"#ffffff",
        display: "flex",
        alignItems: "center",
        flexDirection: "column",
        justifyContent: "center",
        fontFamily: "Uber Move Text",
        fontWeight: 500,
        fontSize: "0.7rem",
        userSelect: "none",
        padding: "20px 0", // 调整内边距
        transition: "all 0.3s ease",
        gap: "5px", // 增加图标和文本间距
        position: "relative",
        ':before': {
          content: '""',
          position: "absolute",
          left: 0,
          top: "50%",
          transform: "translateY(-50%)",
          // width: 0,
          // height: "32px", // 增加指示条高度
          backgroundColor: theme.colors.primary,
          transition: "width 0.3s ease"
        },
        ":hover": {
          cursor: "pointer",
          transform: "translateY(-1px)",
          boxShadow: isActive ? "0 4px 12px rgba(0, 0, 0, 0.1)" : "none",
        },
      }}
    >
      <Block
        $style={{
         
          transition: "color 0.3s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}
      >
        <Icon size={24} isActive={isActive} />
      </Block>
      <Block
        $style={{
          color: isActive ? theme.colors.primary : theme.colors.contentPrimary,
          transition: "color 0.3s ease",
          // marginTop: "8px", // 调整上边距
          // marginBottom: "8px", // 调整下边距
        }}
      >
        {label}
      </Block>
    </Block>
  )
}

export default PanelsList