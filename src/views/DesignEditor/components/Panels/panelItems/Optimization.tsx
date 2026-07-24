import React from "react";
import { Block } from "baseui/block";
import { useStyletron } from "baseui";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
} from "~/styles/typographyStyles";

export default function SchemeOptimization() {
  const [css] = useStyletron();
  const setIsSidebarOpen = useSetIsSidebarOpen();

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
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
          <span style={panelTitleNumberStyle}>16</span>
          <span style={panelTitleStyle}>爆破爆破效果评估</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <Block padding={"0 1.5rem"}>
          {/* 内容待添加 */}
        </Block>
      </Scrollable>
    </Block>
  );
}
