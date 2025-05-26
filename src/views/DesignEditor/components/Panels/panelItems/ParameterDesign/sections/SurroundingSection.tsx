import React, { useState, useEffect, useRef } from "react";
import { Input, SIZE } from "baseui/input";
import { Button } from "baseui/button";
import { useStyletron } from "styletron-react";
import { toast } from 'react-toastify';
import { useSurroundingStore } from "../store";
import useGlobalParamsStore from "../store/GlobalParamsStore";
import { getInputWithUnitOverrides } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/utils/helpers";
import CollapsibleSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/CollapsibleSection";
import { FormGroup, FormLabel } from '../styles/formStyles';
import { Block } from "baseui/block";
import { ChangeEvent } from 'react';

// 周边孔设置组件
const SurroundingSection: React.FC = React.memo(() => {
  const [css] = useStyletron();
  const {
    surDc,
    heterodyneAngle,
    surHoleSpacing,
    blastThick,
    updateSurrounding,
    updateMultipleSurroundingFields,
    resetSurrounding
  } = useSurroundingStore();
  
  // 使用全局工况参数状态
  const { 
    chargeDiameter,
    surroundingChargeDiameter, 
    setSurroundingChargeDiameter,
    setHeterodyneAngle
  } = useGlobalParamsStore();
  
  // 添加状态管理和加载状态
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  
  // 添加防重复提示的状态
  const [lastToast, setLastToast] = useState<{message: string, time: number, type: string}>({
    message: '',
    time: 0,
    type: ''
  });
  
  // 添加ref用于跟踪字段的原始值，仅在实际改变时保存
  const previousValues = useRef({
    surDc,
    heterodyneAngle,
    surHoleSpacing,
    blastThick
  });
  
  // 防抖动timer
  const debounceTimerRef = useRef<any>(null);
  
  // 获取项目ID
  const projectId = sessionStorage.getItem('projectId') || '';

  // 创建防重复提示函数
  const showToast = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const currentTime = Date.now();
    // 如果相同消息在3秒内已经显示过，则不重复显示
    if (lastToast.message === message && currentTime - lastToast.time < 3000 && lastToast.type === type) {
      return;
    }
    
    // 更新最后显示的提示信息
    setLastToast({
      message,
      time: currentTime,
      type
    });
    
    // 根据类型显示不同的提示
    switch(type) {
      case 'success':
        toast.success(message);
        break;
      case 'warning':
        toast.warning(message);
        break;
      case 'error':
        toast.error(message);
        break;
      default:
        toast.info(message);
    }
  };

  // 当钻孔与炸药的装药直径发生变化时，自动使用钻孔与炸药的装药直径
  useEffect(() => {
    if (chargeDiameter) {
      updateSurrounding('surDc', chargeDiameter);
      setSurroundingChargeDiameter(chargeDiameter);
      console.log('已同步周边孔装药直径:', chargeDiameter);
    }
  }, [chargeDiameter, updateSurrounding, setSurroundingChargeDiameter]);

  // 处理装药直径变化
  const handleChargeDiameterChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    updateSurrounding('surDc', value);
    setSurroundingChargeDiameter(value);
  };

  // 处理外插角变化
  const handleHeterodyneAngleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    updateSurrounding('heterodyneAngle', value);
    setHeterodyneAngle(value);
  };

  // 在组件加载时从全局状态获取数据
  useEffect(() => {
    // 如果全局状态中有相关数据，则使用全局状态中的数据
    if (surroundingChargeDiameter) {
      updateSurrounding('surDc', surroundingChargeDiameter);
    }
    
    if (heterodyneAngle) {
      updateSurrounding('heterodyneAngle', heterodyneAngle);
    }
    
    // 设置初始加载完成
    setIsInitialLoading(false);
  }, []); // 仅在组件挂载时执行一次
  
  // 处理回车键按下事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault(); // 防止表单默认提交行为
      
      // 更新全局状态
      setSurroundingChargeDiameter(surDc);
      setHeterodyneAngle(heterodyneAngle);
      showToast("参数已更新", "success");
    }
  };

  // 重置表单函数
  const handleReset = () => {
    if (window.confirm('确定要重置周边孔设置吗？所有数据将恢复默认值。')) {
      resetSurrounding();
      showToast('周边孔设置已重置', 'info');
      
      // 重置后更新ref中的值
      previousValues.current = {
        surDc: '',
        heterodyneAngle: '',
        surHoleSpacing: '',
        blastThick: ''
      };
      
      // 重置全局状态中的周边孔参数
      setSurroundingChargeDiameter('');
      setHeterodyneAngle('0');
    }
  };

  return (
    <CollapsibleSection
      title="周边孔设置"
      sectionKey="surrounding"
      stepNumber={3}
      isLastStep={false}
    >
      <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
        <FormGroup>
          <FormLabel>装药直径：</FormLabel>
          <Input
            value={surDc}
            onChange={handleChargeDiameterChange}
            onKeyDown={handleKeyDown}
            endEnhancer={() => "mm"}
            size={SIZE.compact}
            disabled={isLoading}
            overrides={getInputWithUnitOverrides()}
            type="text"
            placeholder={chargeDiameter ? `默认使用钻孔直径 ${chargeDiameter}mm` : "请输入装药直径"}
          />
        </FormGroup>
        
        <FormGroup>
          <FormLabel>外插角度：</FormLabel>
          <Input
            value={heterodyneAngle}
            onChange={handleHeterodyneAngleChange}
            onKeyDown={handleKeyDown}
            size={SIZE.compact}
            disabled={isLoading}
            overrides={getInputWithUnitOverrides()}
            endEnhancer={() => "°"}
            type="text"
            placeholder="请输入外插角"
          />
        </FormGroup>
      </div>
    </CollapsibleSection>
  );
});

export default SurroundingSection;
