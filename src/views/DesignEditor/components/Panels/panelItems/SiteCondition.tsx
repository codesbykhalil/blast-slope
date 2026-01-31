import React from "react"
import { Block } from "baseui/block"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import {
  containerSpacingStyle,
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  labelStyle
} from "~/styles/typographyStyles"

export default function SiteCondition() {
  const setIsSidebarOpen = useSetIsSidebarOpen()

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* 顶部标题区域 */}
      <Block>
        <Block
          $style={{
            display: "flex",
            alignItems: "center",
            fontWeight: 500,
            justifyContent: "space-between",
            padding: "1.4rem 1.5rem 0.6rem",
          }}
        >
          <Block $style={{
            ...panelTitleContainerStyle,
            paddingBottom: "7px",
            marginBottom: "0px"
          }}>
            <span style={panelTitleNumberStyle}>8</span>
            <span style={panelTitleStyle}>现场工况与参数设计</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      <Scrollable>
      </Scrollable>
    </Block>
  )
}
