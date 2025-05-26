import React, { useState, useEffect, useRef } from "react";
import { Input, SIZE } from "baseui/input";
import { Button } from "baseui/button";
import { toast } from 'react-toastify';
import { useAuxiliaryStore } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store";
import useGlobalParamsStore from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store/GlobalParamsStore";
import { getInputWithUnitOverrides } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/utils/helpers";
import CollapsibleSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/CollapsibleSection";
import { FormGroup, FormLabel } from '../styles/formStyles';
import { ChangeEvent } from 'react';

// 辅助孔设置组件
const AuxiliarySection: React.FC = React.memo(() => {
  const {
    auxDc,
    ratioRow,
    ratioSpacing,
    updateAuxiliary,
    updateMultipleAuxiliaryFields,
    resetAuxiliary
  } = useAuxiliaryStore();
  
  // 使用全局工况参数状态
  const { 
    chargeDiameter,
    auxiliaryChargeDiameter, 
    setAuxiliaryChargeDiameter
  } = useGlobalParamsStore();
  
  // 加载状态
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  // 添加防重复提示的状态
  const [lastToast, setLastToast] = useState<{message: string, time: number, type: string}>({
    message: '',
    time: 0,
    type: ''
  });
  
  // 添加ref用于跟踪字段的原始值，仅在实际改变时保存
  const previousValues = useRef({
    auxDc,
    ratioRow,
    ratioSpacing
  });

  // 处理装药直径变化
  const handleChargeDiameterChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    updateAuxiliary("auxDc", value);
    setAuxiliaryChargeDiameter(value);
  };
  
  // 当钻孔与炸药的装药直径发生变化时，自动使用钻孔与炸药的装药直径
  useEffect(() => {
    if (chargeDiameter) {
      updateAuxiliary('auxDc', chargeDiameter);
      setAuxiliaryChargeDiameter(chargeDiameter);
      console.log('已同步辅助孔装药直径:', chargeDiameter);
    }
  }, [chargeDiameter, updateAuxiliary, setAuxiliaryChargeDiameter]);
  
  // 在组件加载时从全局状态获取数据
  useEffect(() => {
    // 如果全局状态中有相关数据，则使用全局状态中的数据
    if (auxiliaryChargeDiameter) {
      updateAuxiliary('auxDc', auxiliaryChargeDiameter);
    }
  }, []); // 仅在组件挂载时执行一次
  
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
  
  // 处理回车键按下事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault(); // 防止表单默认提交行为
      
      // 更新全局状态
      setAuxiliaryChargeDiameter(auxDc);
      showToast("参数已更新", "success");
    }
  };

  // 重置表单函数
  const handleReset = () => {
    if (window.confirm('确定要重置辅助孔设置吗？所有数据将恢复默认值。')) {
      resetAuxiliary();
      showToast('辅助孔设置已重置', 'info');
      
      // 重置后更新ref中的值
      previousValues.current = {
        auxDc: '',
        ratioRow: '',
        ratioSpacing: ''
      };
      
      // 重置全局状态
      setAuxiliaryChargeDiameter('');
    }
  };

  return (
    <CollapsibleSection
      title="辅助孔设置"
      sectionKey="help"
      stepNumber={4}
      isLastStep={true}
    >
      <div style={{display: 'flex', flexDirection: 'column', gap: '14px', position: 'relative'}}>
        <FormGroup>
          <FormLabel>装药直径：</FormLabel>
          <Input
            value={auxDc}
            onChange={handleChargeDiameterChange}
            endEnhancer={() => "mm"}
            size={SIZE.compact}
            type="number"
            overrides={getInputWithUnitOverrides()}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder={chargeDiameter ? `默认使用钻孔直径 ${chargeDiameter}mm` : "请输入装药直径"}
          />
        </FormGroup>
      </div>
    </CollapsibleSection>
  );
});

export default AuxiliarySection;
