import React, { useState, useEffect, useRef } from "react";
import { Input, SIZE } from "baseui/input";
import { Block } from "baseui/block";
import { Button } from "baseui/button";
import { toast } from 'react-toastify';
import axios from 'axios';
import request from "~/utils/request";
import { useDrillingStore } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store";
import useGlobalParamsStore from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store/GlobalParamsStore";
import { getInputWithUnitOverrides, getCoordInputOverrides } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/utils/helpers";
import CollapsibleSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/CollapsibleSection";
import { FormGroup, FormLabel } from '../styles/formStyles';

// 钻孔与炸药组件
const DrillingSection: React.FC = React.memo(() => {
  const {
    diameter,
    advance,
    radio,
    density,
    burstSpeed,
    offsetX,
    offsetY,
    updateDrilling,
    updateMultipleDrillingFields,
    resetDrilling
  } = useDrillingStore();

  // 使用全局参数状态
  const { 
    chargeDiameter, 
    setChargeDiameter 
  } = useGlobalParamsStore();

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [calculationResult, setCalculationResult] = useState<any>(null);
  const [lastSavedTime, setLastSavedTime] = useState<number>(0);
  
  // 添加防重复提示的状态
  const [lastToast, setLastToast] = useState<{message: string, time: number, type: string}>({
    message: '',
    time: 0,
    type: ''
  });
  
  // 添加ref用于跟踪字段的原始值，仅在实际改变时保存
  const previousValues = useRef({
    diameter,
    advance,
    radio,
    density,
    burstSpeed
  });
  
  // 防抖动timer
  const debounceTimerRef = useRef<any>(null);

  // 当本地直径值变化时，同步到全局状态
  useEffect(() => {
    if (diameter && diameter !== chargeDiameter) {
      setChargeDiameter(diameter);
      console.log('已同步炮孔直径到全局状态:', diameter);
    }
  }, [diameter, chargeDiameter, setChargeDiameter]);

  // 当全局状态的装药直径发生变化时，如果当前未设置值，则使用全局值
  useEffect(() => {
    if (chargeDiameter && (!diameter || chargeDiameter !== diameter)) {
      updateDrilling('diameter', chargeDiameter);
      console.log('已从全局状态更新本地炮孔直径:', chargeDiameter);
    }
  }, [chargeDiameter, diameter, updateDrilling]);

  // 在组件加载时，如果本地已有直径值，同步到全局状态
  useEffect(() => {
    if (diameter && diameter !== chargeDiameter) {
      setChargeDiameter(diameter);
      console.log('初始化: 已同步炮孔直径到全局状态:', diameter);
    }
  }, []);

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

  // 添加控制台输出，帮助调试
  useEffect(() => {
    console.log('DrillingSection rendered with state:', {
      diameter, advance, radio, density, burstSpeed, offsetX, offsetY
    });

    // 当本地直径值变化时，同步到全局状态
    if (diameter) {
      setChargeDiameter(diameter);
    }
  }, [diameter, advance, radio, density, burstSpeed, offsetX, offsetY, setChargeDiameter]);
  
  // 值变化检测函数
  const hasValueChanged = () => {
    const prev = previousValues.current;
    const hasChanged = 
      prev.diameter !== diameter || 
      prev.advance !== advance || 
      prev.radio !== radio || 
      prev.density !== density || 
      prev.burstSpeed !== burstSpeed;
    
    // 如果值发生了变化，更新ref中的值
    if (hasChanged) {
      previousValues.current = {
        diameter,
        advance,
        radio,
        density,
        burstSpeed
      };
    }
    
    return hasChanged;
  };

  // 重置表单函数
  const handleReset = () => {
    if (window.confirm('确定要重置钻孔与炸药设置吗？所有数据将恢复默认值。')) {
      resetDrilling();
      setCalculationResult(null);
      showToast('钻孔与炸药设置已重置', 'info');
      
      // 重置后更新ref中的值
      previousValues.current = {
        diameter: '',
        advance: '',
        radio: '',
        density: '',
        burstSpeed: ''
      };

      // 重置全局状态
      setChargeDiameter('');
    }
  };

  // 处理直径变化
  const handleDiameterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    console.log(`输入炮孔直径: ${value}`);
    updateDrilling("diameter", value);
    setChargeDiameter(value); // 同步到全局状态
  };

  // 处理回车键按下事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault(); // 防止表单默认提交行为
      
      // 仅更新全局状态
      if (hasValueChanged()) {
        setChargeDiameter(diameter);
        console.log('Updated global state with diameter:', diameter);
        showToast("参数已更新", "success");
      }
    }
  };

  // 处理输入框失去焦点事件 - 只更新全局状态而不调用API
  const handleBlur = () => {
    // 如果数据没有变化，直接返回
    if (!hasValueChanged()) return;
    
    // 仅更新全局状态
    setChargeDiameter(diameter);
    console.log('Updated global state with diameter:', diameter);
  };

  // 处理设计进尺变化
  const handleAdvanceChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    console.log(`输入设计进尺: ${value}`);
    updateDrilling("advance", value);
  };

  // 处理炸药密度变化
  const handleDensityChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    console.log(`输入炸药密度: ${value}`);
    updateDrilling("density", value);
  };

  // 处理炸药爆速变化
  const handleBurstSpeedChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    console.log(`输入炸药爆速: ${value}`);
    updateDrilling("burstSpeed", value);
  };

  // 处理炸药类型变化
  const handleRadioChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    console.log("炸药类型变化:", value);
    updateDrilling("radio", value);
    // 更新previousValues中的值
    if (radio !== value) {
      previousValues.current.radio = value;
    }
    showToast("参数已更新", "success");
  };

  const handleSave = async () => {
    // 如果已经在加载中，不要重复触发保存
    if (isLoading) return;
    
    console.log('Saving drilling section...');
    setIsLoading(true);
    
    try {
      // 准备保存的项目数据
      const projectData = {
        // 基本信息
        rockId: '', // 如需要，可以从projectReducer获取
        ucs: '', 
        structureScore: '',
        structuralPlaneScore: '',
        s12: '',
        index: '',
        
        // 钻孔与炸药相关信息
        diameter: diameter || '',
        burstSpeed: burstSpeed || '',
        chargeType: radio || '1', // 炸药类型
        
        // 项目ID - 如果存在就用现有的，不存在则不传，让后端生成
        projectId: sessionStorage.getItem('projectId') || ''
      };

      // 记录请求内容
      console.log('发送的数据:', projectData);

      // 检查所有必填字段
      if (!projectData.diameter) {
        showToast("请填写炮孔直径", "warning");
        setIsLoading(false);
        return;
      }
      
      if (!projectData.chargeType) {
        showToast("请选择炸药类型", "warning");
        setIsLoading(false);
        return;
      }

      // 添加加载提示
      showToast("正在保存工程信息...", "info");

      // 直接使用axios发送请求到指定URL - 确保URL正确
      const response = await request.post(
        '/project/save_project', 
        projectData
      );
      
      // 详细记录响应
      console.log('服务器完整响应:', JSON.stringify(response.data, null, 2));
      
      // 检查响应中是否包含有效数据
      if (!response.data) {
        console.error('API响应中没有data字段');
        showToast("服务器返回数据格式错误", "error");
        setIsLoading(false);
        return;
      }
      
      // 检查业务状态码
      if (response.data.code === 0) {
        const errorMsg = response.data.msg || '未知错误';
        console.error(`API返回错误: ${errorMsg}`);
        
        if (errorMsg === 'not login') {
          showToast("用户未登录，请先登录后再试", "error");
        } else {
          showToast(`保存失败: ${errorMsg}`, "error");
        }
        
        setIsLoading(false);
        return;
      }
      
      // 成功保存
      if (response.data.code === 1) {
        const projectId = response.data.data?.projectId;
        
        // 保存项目ID到会话存储
        if (projectId) {
          sessionStorage.setItem('projectId', projectId);
          console.log('项目ID已保存到会话存储:', projectId);
        }
        
        // 显示成功消息
        showToast("钻孔与炸药信息保存成功", "success");
        
        // 如果有计算结果，保存到状态
        if (response.data.data && response.data.data.calculationResult) {
          setCalculationResult(response.data.data.calculationResult);
        }
      }
    } catch (error) {
      console.error('保存钻孔与炸药失败:', error);
      
      // 处理错误
      if (axios.isAxiosError(error) && error.response) {
        console.error('API错误详情:', error.response.status, error.response.data);
        const responseData = error.response.data as Record<string, any>;
        if (responseData?.msg === "not login") {
          showToast("用户未登录，请先登录后再试", "error");
        } else {
          showToast(responseData?.msg || '服务器错误', "error");
        }
      } else {
        showToast(error instanceof Error ? error.message : '保存钻孔与炸药设置失败', "error");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <CollapsibleSection
      title="钻孔与炸药"
      sectionKey="drilling"
      stepNumber={1}
    >
      <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
        <FormGroup>
          <FormLabel>炮孔直径：</FormLabel>
          <Input
            value={diameter}
            onChange={handleDiameterChange}
            endEnhancer={() => "mm"}
            size={SIZE.compact}
            type="number"
            overrides={getInputWithUnitOverrides()}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          />
        </FormGroup>

        <FormGroup>
          <FormLabel>设计进尺：</FormLabel>
          <Input
            value={advance}
            onChange={handleAdvanceChange}
            endEnhancer={() => "m"}
            size={SIZE.compact}
            type="number"
            overrides={getInputWithUnitOverrides()}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          />
        </FormGroup>

        <FormGroup>
          <FormLabel>炸药类型：</FormLabel>
          <div style={{ 
            position: 'relative', 
            maxWidth: '247px', 
            minWidth: '170px',
            width: '100%' // 确保宽度与其他输入框一致
          }}>
            <select 
              value={radio}
              onChange={handleRadioChange}
              style={{
                display: 'block',
                width: '100%',
                padding: '8px 12px',
                paddingRight: '32px',
                borderRadius: '4px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                fontSize: '14px',
                color: '#242424',
                height: '40px',
                transition: 'all 0.3s ease',
                boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
                cursor: 'pointer',
                outline: 'none',
                textAlign: 'center'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
                e.currentTarget.style.boxShadow = '0px 4px 8px rgba(0, 0, 0, 0.1)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff';
                e.currentTarget.style.boxShadow = '0px 2px 4px rgba(0, 0, 0, 0.05)';
              }}
              onFocus={(e) => {
                e.currentTarget.style.boxShadow = '0 0 0 2px rgba(99, 179, 237, 0.4)';
                e.currentTarget.style.borderColor = '#63b3ed';
              }}
              onBlur={(e) => {
                e.currentTarget.style.boxShadow = '0px 2px 4px rgba(0, 0, 0, 0.05)';
                e.currentTarget.style.borderColor = '#e2e8f0';
              }}
            >
              <option value="" disabled style={{textAlign: 'center'}}>请选择炸药类型</option>
              <option value="1" style={{textAlign: 'center'}}>32mm/长300mm成品乳化炸药</option>
              <option value="2" style={{textAlign: 'center'}}>40mm/长300mm成品乳化炸药</option>
            </select>
          </div>
        </FormGroup>

        <FormGroup>
          <FormLabel>炸药密度：</FormLabel>
          <Input
            value={density}
            onChange={handleDensityChange}
            endEnhancer={() => "kg/cm³"}
            size={SIZE.compact}
            type="number"
            overrides={getInputWithUnitOverrides()}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          />
        </FormGroup>

        <FormGroup>
          <FormLabel>炸药爆速：</FormLabel>
          <Input
            value={burstSpeed}
            onChange={handleBurstSpeedChange}
            endEnhancer={() => "m/s"}
            size={SIZE.compact}
            type="number"
            overrides={getInputWithUnitOverrides()}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          />
        </FormGroup>

        {/* 添加计算结果展示框 */}
        {calculationResult && (
          <div style={{ 
            marginTop: '20px',
            padding: '12px',
            backgroundColor: '#f8f9fa',
            borderRadius: '8px'
          }}>
            <div style={{ 
              fontWeight: 'bold', 
              marginBottom: '10px',
              fontSize: '15px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <span style={{
                width: '6px',
                height: '16px',
                backgroundColor: '#2D3748',
                borderRadius: '3px',
                display: 'inline-block'
              }}></span>
              计算结果
            </div>
            <div style={{ fontSize: '14px', lineHeight: '1.5' }}>
              {Object.entries(calculationResult).map(([key, value]: [string, any]) => (
                <div key={key} style={{ marginBottom: '8px', display: 'flex' }}>
                  <span style={{ fontWeight: '500', minWidth: '120px' }}>{key}:</span>
                  <span>{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* 添加加载指示器 - 优化样式以减少对布局的影响 */}
        {isLoading && (
          <div style={{ 
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 10,
            backgroundColor: 'rgba(255, 255, 255, 0.7)',
            borderRadius: '50%',
            padding: '10px'
          }}>
            <div style={{
              display: 'inline-block',
              width: '1.8rem',
              height: '1.8rem',
              borderRadius: '50%',
              border: '0.2rem solid #e2e8f0',
              borderTopColor: '#3182ce',
              animation: 'spin 1s linear infinite'
            }}></div>
            <style>{`
              @keyframes spin {
                to { transform: rotate(360deg); }
              }
            `}</style>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
});

export default DrillingSection;
