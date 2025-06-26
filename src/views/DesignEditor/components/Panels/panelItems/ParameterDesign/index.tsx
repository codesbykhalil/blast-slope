import React from "react";
import { Block } from "baseui/block";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import Header from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/Header";
import SettingBP from "./settingbp";

const ParameterDesign: React.FC = () => {
  const setIsSidebarOpen = useSetIsSidebarOpen();

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Header setIsSidebarOpen={setIsSidebarOpen} />
      <Scrollable>
        <Block padding={"0 1.5rem"}>
          <SettingBP />
        </Block>
      </Scrollable>
    </Block>
  );
};

export default ParameterDesign;
