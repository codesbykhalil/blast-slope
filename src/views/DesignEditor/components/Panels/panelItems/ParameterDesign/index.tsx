import React, { useEffect, useMemo } from "react";
import { Block } from "baseui/block";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { debounce } from 'lodash';
import { styled } from 'baseui';

// 导入组件
import Header from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/Header";
import { WorkflowContainer } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/WorkflowContainers";
import OutlineCoordinateTable from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/OutlineCoordinateTable";
import SaveButton from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/SaveButton";

// 导入区域组件
import DrillingSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/sections/DrillingSection";
import CuttingSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/sections/CuttingSection";
import SurroundingSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/sections/SurroundingSection";
import AuxiliarySection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/sections/AuxiliarySection";
import HoleSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/sections/HoleSection";

// 导入状态管理
import {
  useDrillingStore,
  useHoleDataStore,
  useCuttingStore,
  useSurroundingStore,
  useAuxiliaryStore
} from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store";
import { SaveProjectMessage, ActionType, HoleData } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/types";
import { initialProjectState } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store/InitialStates";
import { useParameterDesignStore } from "./store/parameterDesignStore";
import useGlobalParamsStore from "./store/GlobalParamsStore";

// 主组件
const ParameterDesign: React.FC = () => {
  const setIsSidebarOpen = useSetIsSidebarOpen();
  // 使用zustand持久化store
  const saveProjectMessage = useParameterDesignStore(state => state.saveProjectMessage);
  const setSaveProjectMessage = useParameterDesignStore(state => state.setSaveProjectMessage);

  // 用于同步数据到 store 的防抖函数
  const debouncedSet = useMemo(
    () => debounce((type: ActionType['type'], payload: string) => {
      let newMsg = { ...saveProjectMessage };
      switch (type) {
        case 'BURST_SPEED_UPDATED': newMsg.burstSpeed = payload; break;
        case 'DIAMETER_UPDATED': newMsg.diameter = payload; break;
        case 'CHARGE_TYPE_UPDATED': newMsg.chargeType = payload; break;
        default: break;
      }
      setSaveProjectMessage(newMsg);
    }, 300),
    [saveProjectMessage, setSaveProjectMessage]
  );

  // 创建防抖的保存函数
  const debouncedSave = useMemo(
    () => debounce(() => {
      const savedProjectMessage = collectAllData();
      sessionStorage.setItem('SavedProjectMessage', JSON.stringify(savedProjectMessage));
      console.log('数据已保存到sessionStorage:', savedProjectMessage);
    }, 500),
    []
  );

  useEffect(() => {
    // 监听所有store的变化
    const unsubDrilling = useDrillingStore.subscribe(
      (state) => {
        debouncedSet('DIAMETER_UPDATED', state.diameter);
        debouncedSet('BURST_SPEED_UPDATED', state.burstSpeed);
        debouncedSave();
      }
    );

    const unsubCutting = useCuttingStore.subscribe(() => {
      debouncedSave();
    });

    const unsubSurrounding = useSurroundingStore.subscribe(() => {
      debouncedSave();
    });

    const unsubAuxiliary = useAuxiliaryStore.subscribe(() => {
      debouncedSave();
    });

    const unsubHoleData = useHoleDataStore.subscribe(() => {
      debouncedSave();
    });

    return () => {
      unsubDrilling();
      unsubCutting();
      unsubSurrounding();
      unsubAuxiliary();
      unsubHoleData();
    };
  }, [debouncedSet, debouncedSave]);

  // 更新CuttingSection组件以使用holeDataStore
  const synchronizeCuttingData = async (responseData: HoleData[]) => {
    useHoleDataStore.getState().clearHoles();
    responseData.forEach(hole => {
      useHoleDataStore.getState().addHole({
        x1: hole.x1,
        y1: hole.y1,
        x2: hole.x2,
        y2: hole.y2
      });
    });
    useHoleDataStore.getState().setShowTable(true);
    debouncedSave(); // 同步数据后保存
  };

  // 收集所有数据
  const collectAllData = () => {
    const drillingData = useDrillingStore.getState();
    const cuttingData = useCuttingStore.getState();
    const surroundingData = useSurroundingStore.getState();
    const auxiliaryData = useAuxiliaryStore.getState();
    const holeData = useHoleDataStore.getState().holeData;
    const globalParams = {
      chargeDiameter: drillingData.diameter,
    };

    // 只保留需要的项目信息，去除冗余字段
    const { burstSpeed, chargeType, diameter, ...restProjectMsg } = saveProjectMessage;

    const savedProjectMessage = {
      DrillingData: drillingData,
      CuttingHoles: cuttingData,
      SurroundingHoles: surroundingData,
      AuxiliaryHoles: auxiliaryData,
      HoleData: holeData,
      globalParams,
      ...restProjectMsg // 只保留其余项目信息
    };

    return savedProjectMessage;
  };

  // 在组件挂载时尝试从sessionStorage加载数据
  useEffect(() => {
    const savedData = sessionStorage.getItem('SavedProjectMessage');
    if (savedData) {
      try {
        const parsedData = JSON.parse(savedData);
        // 恢复各个store的状态
        if (parsedData.DrillingData) useDrillingStore.setState(parsedData.DrillingData);
        if (parsedData.CuttingHoles) useCuttingStore.setState(parsedData.CuttingHoles);
        if (parsedData.SurroundingHoles) useSurroundingStore.setState(parsedData.SurroundingHoles);
        if (parsedData.AuxiliaryHoles) useAuxiliaryStore.setState(parsedData.AuxiliaryHoles);
        if (parsedData.HoleData) {
          useHoleDataStore.getState().clearHoles();
          parsedData.HoleData.forEach((hole: HoleData) => {
            useHoleDataStore.getState().addHole(hole);
          });
        }
        // 恢复全局参数
        if (parsedData.globalParams) useGlobalParamsStore.setState(parsedData.globalParams);
        console.log('从sessionStorage恢复数据成功');
      } catch (error) {
        console.error('加载保存的数据失败:', error);
      }
    }
  }, []);

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Header setIsSidebarOpen={setIsSidebarOpen} />
      <Scrollable>
        <Block padding={"0 1.5rem"}>
          {/* <OutlineCoordinateTable /> */}
          <WorkflowContainer>
            <DrillingSection />
            <CuttingSection setTableData={synchronizeCuttingData} />
            <SurroundingSection />
            <AuxiliarySection />
            {/* <HoleSection /> */}
          </WorkflowContainer>
        </Block>
      </Scrollable>
    </Block>
  );
};

export default ParameterDesign;
