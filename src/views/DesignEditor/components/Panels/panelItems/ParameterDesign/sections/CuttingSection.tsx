import React, { useState, useEffect, useRef } from "react";
import { Input, SIZE } from "baseui/input";
import { RadioGroup } from "baseui/radio";
import { Block } from "baseui/block";
import { Button } from "baseui/button";
import axios from 'axios';
import { nanoid } from 'nanoid';
import { toast } from 'react-toastify';
import request from "~/utils/request";
import { useCuttingStore } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store";
import useGlobalParamsStore from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store/GlobalParamsStore";
import { getInputWithUnitOverrides } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/utils/helpers";
import CollapsibleSection from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/components/CollapsibleSection";
import { HoleData, CuttingArrayItem, CuttingObjType, CuttingSectionProps } from "../types";
import styles from '~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/styles';
import { FormGroup, FormLabel, RadioFormGroup, RadioLabel } from '../styles/formStyles';
import { useStyletron } from 'baseui';
import { ChangeEvent } from 'react';

// 掏槽孔设置组件
const CuttingSection: React.FC<CuttingSectionProps> = React.memo(({ setTableData }) => {
  const {
    cuttingDc,
    cuttingNum,
    cuttingRow,
    radio1,
    radio2,
    radio3,
    radio4,
    adjustFactor,
    FSTC,//中心解炮
    duplexLength,//解炮孔深
    machineLength,
    minAngle,
    firstAngle,
    updateCutting,
    updateMultipleCuttingFields,
    resetCutting
  } = useCuttingStore();
  
  // 使用全局工况参数状态
  const { 
    chargeDiameter,
    cuttingChargeDiameter,
    setCuttingChargeDiameter
  } = useGlobalParamsStore();
  
  // 添加状态管理掏槽孔计算结果
  const [cuttingData, setCuttingData] = useState<any>(null);
  const [cuttingTable, setCuttingTable] = useState<CuttingArrayItem[]>([]);
  const [cuttingId, setCuttingId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showDiagram, setShowDiagram] = useState<boolean>(false);
  const [lastSavedTime, setLastSavedTime] = useState<number>(0);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  
  // 添加防重复提示的状态
  const [lastToast, setLastToast] = useState<{message: string, time: number, type: string}>({
    message: '',
    time: 0,
    type: ''
  });
  
  // 添加ref用于跟踪字段的原始值，仅在实际改变时保存
  const previousValues = useRef({
    cuttingDc,
    cuttingNum,
    cuttingRow,
    radio1,
    radio2,
    radio3,
    radio4,
    adjustFactor: adjustFactor || '0.5',
    FSTC,
    duplexLength,
    machineLength,
    minAngle,
    firstAngle
  });
  
  // 防抖动timer
  const debounceTimerRef = useRef<any>(null);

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

  // 处理装药直径变化
  const handleChargeDiameterChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    updateCutting("cuttingDc", value);
    setCuttingChargeDiameter(value);
  };
  
  // 当钻孔与炸药的装药直径发生变化时，自动使用钻孔与炸药的装药直径
  useEffect(() => {
    if (chargeDiameter) {
      updateCutting('cuttingDc', chargeDiameter);
      setCuttingChargeDiameter(chargeDiameter);
      console.log('已同步掏槽孔装药直径:', chargeDiameter);
    }
  }, [chargeDiameter, updateCutting, setCuttingChargeDiameter]);
  
  // 添加一个useEffect来记录组件状态，帮助调试
  useEffect(() => {
    console.log('CuttingSection rendered with state:', {
      cuttingDc, cuttingNum, cuttingRow, radio1, radio2, radio3, radio4
    });
  }, [cuttingDc, cuttingNum, cuttingRow, radio1, radio2, radio3, radio4]);
  
  // 在组件加载时获取数据
  useEffect(() => {
    // 获取项目ID
    const projectId = sessionStorage.getItem('projectId');
    if (projectId) {
      fetchCuttingData(projectId);
    } else {
      // 如果没有项目ID，设置初始加载完成
      setIsInitialLoading(false);
    }
  }, []); // 仅在组件挂载时执行一次
  
  // 获取掏槽孔数据
  const fetchCuttingData = async (projectId: string) => {
    try {
      setIsLoading(true);
      console.log('正在获取掏槽孔数据，项目ID:', projectId);
      
      // 调用API获取项目数据
      const response = await request.get(`/project/get_project/${projectId}`);
      
      console.log('项目数据响应:', response.data);
      
      if (response.status === 200 && response.data && response.data.code === 1) {
        const projectData = response.data.data;
        
        // 映射和填充数据
        let cuttingData: any = {};
        
        // 根据API返回的数据结构进行不同字段的提取
        if (projectData.cuttingDc !== undefined) {
          cuttingData.cuttingDc = projectData.cuttingDc;
        }
        
        if (projectData.cuttingNum !== undefined) {
          cuttingData.cuttingNum = projectData.cuttingNum;
        }
        
        if (projectData.cuttingRow !== undefined) {
          cuttingData.cuttingRow = projectData.cuttingRow;
        }
        
        if (projectData.radio1 !== undefined) {
          cuttingData.radio1 = projectData.radio1;
        }
        
        if (projectData.radio2 !== undefined) {
          cuttingData.radio2 = projectData.radio2;
        }
        
        if (projectData.radio3 !== undefined) {
          cuttingData.radio3 = projectData.radio3;
        }
        
        if (projectData.radio4 !== undefined) {
          cuttingData.radio4 = projectData.radio4;
        }
        
        if (projectData.adjustFactor !== undefined) {
          cuttingData.adjustFactor = projectData.adjustFactor;
        }
        
        if (projectData.FSTC !== undefined) {
          cuttingData.FSTC = projectData.FSTC;
        }
        
        if (projectData.FSTC_depth !== undefined) {
          cuttingData.FSTC_depth = projectData.FSTC_depth;
        }
        
        if (projectData.machineLength !== undefined) {
          cuttingData.machineLength = projectData.machineLength;
        }
        
        if (projectData.minAngle !== undefined) {
          cuttingData.minAngle = projectData.minAngle;
        }
        
        if (projectData.firstAngle !== undefined) {
          cuttingData.firstAngle = projectData.firstAngle;
        }
        
        console.log('掏槽孔数据提取:', cuttingData);
        
        // 使用updateMultipleCuttingFields更新多个字段
        if (Object.keys(cuttingData).length > 0) {
          updateMultipleCuttingFields(cuttingData);
          
          // 同时更新previousValues引用，避免自动保存
          previousValues.current = {
            ...previousValues.current,
            ...cuttingData
          };
          
          // 更新全局状态
          if (cuttingData.cuttingDc) {
            setCuttingChargeDiameter(cuttingData.cuttingDc.toString());
          }
          
          console.log('掏槽孔数据填充成功');
          showToast("掏槽孔数据加载成功", "success");
        }
      } else {
        console.warn('获取项目数据失败:', response.data);
      }
    } catch (error) {
      console.error('获取掏槽孔数据失败:', error);
    } finally {
      setIsLoading(false);
      // 使用setTimeout确保值填充后再关闭初始加载标志
      setTimeout(() => setIsInitialLoading(false), 500);
    }
  };

  // 值变化检测函数
  const hasValueChanged = () => {
    const prev = previousValues.current;
    const hasChanged = 
      prev.cuttingDc !== cuttingDc || 
      prev.cuttingNum !== cuttingNum || 
      prev.cuttingRow !== cuttingRow || 
      prev.radio1 !== radio1 || 
      prev.radio2 !== radio2 || 
      prev.radio3 !== radio3 || 
      prev.radio4 !== radio4 || 
      prev.adjustFactor !== adjustFactor || 
      prev.FSTC !== FSTC || 
      prev.duplexLength !== duplexLength || 
      prev.machineLength !== machineLength || 
      prev.minAngle !== minAngle || 
      prev.firstAngle !== firstAngle;
    
    // 如果值发生了变化，更新ref中的值
    if (hasChanged) {
      previousValues.current = {
        cuttingDc,
        cuttingNum,
        cuttingRow,
        radio1,
        radio2,
        radio3,
        radio4,
        adjustFactor,
        FSTC,
        duplexLength, 
        machineLength,
        minAngle,
        firstAngle
      };
    }
    
    return hasChanged;
  };

  // 处理回车键按下事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault(); // 防止表单默认提交行为
      
      // 如果是初始加载中，不触发保存
      if (isInitialLoading) return;
      
      // 清除现有的防抖timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      
      // 只更新全局状态，不调用API计算
      if (hasValueChanged()) {
        setCuttingChargeDiameter(cuttingDc);
        console.log('Updated global state with cuttingDc:', cuttingDc);
        showToast("参数已更新", "success");
      }
    }
  };

  // 处理输入框失去焦点事件 - 只更新全局状态
  const handleBlur = () => {
    // 如果是初始加载中，不触发保存
    if (isInitialLoading) return;
    
    // 如果数据没有变化，直接返回
    if (!hasValueChanged()) return;
    
    // 清除现有的防抖timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    // 只更新全局状态，不调用API计算
    setCuttingChargeDiameter(cuttingDc);
    console.log('Updated global state with cuttingDc:', cuttingDc);
  };

  const calculateCuttingHoles = async () => {
    // 如果已经在计算中，不要重复触发
    if (isLoading) return;
    
    try {
      // 显示计算中提示并设置状态
      showToast("计算中...", "info");
      setIsLoading(true);
      
      // 获取项目ID
      const currentProjectId = sessionStorage.getItem('projectId');
      if (!currentProjectId) {
        showToast("未找到项目ID，请确保已创建项目", "error");
        setIsLoading(false);
        return;
      }
      
      // 准备计算参数
      const cuttingObj: CuttingObjType = {
        projectId: currentProjectId,
        cuttingDc: parseFloat(cuttingDc) || 0,
        cuttingNum: parseFloat(cuttingNum) || 0,
        cuttingRow: parseFloat(cuttingRow) || 0,
        cuttingDipAngle1: 0, // 默认值，后端可能需要
        decoupledHoles: radio1, // 是否添加中心解炮
        duplexLength: radio2, // 复式掏槽长度
        emptyCuttingDc: '', // 空孔直径
        emptyHoles: '', // 空孔数
        isComplex: radio3 // 是否考虑钻机操作性
      };
      
      // 添加可选字段
      if (adjustFactor) {
        cuttingObj.adjustmentFactor = parseFloat(adjustFactor);
      }
      
      if (machineLength) {
        cuttingObj.machineLength = parseFloat(machineLength);
      }
      
      if (minAngle) {
        cuttingObj.minAngle = parseFloat(minAngle);
      }
      
      // 详细记录参数
      console.log('发送掏槽孔计算参数:', JSON.stringify(cuttingObj, null, 2));
      
      // 验证必填字段
      if (!cuttingObj.cuttingDc || !cuttingObj.cuttingNum || !cuttingObj.cuttingRow) {
        showToast("请填写所有必要的掏槽孔参数", "error");
        setIsLoading(false);
        return;
      }
      
      // 调用API计算掏槽孔
      const response = await request.post(
        '/cutting/calculate_cutting',
        cuttingObj
      );
      
      // 详细记录完整API响应
      console.log('掏槽孔计算完整响应:', JSON.stringify(response.data, null, 2));
      
      // 添加更详细的数据检查和日志
      if (!response.data) {
        console.error('API响应中没有data字段');
        showToast("服务器返回数据格式错误", "error");
        setIsLoading(false);
        return;
      }
      
      // 检查响应状态码和结果码
      if (response.data.code === 0) {
        const errorMsg = response.data.msg || '未知错误';
        console.error(`API返回错误: ${errorMsg}`);
        
        if (errorMsg === 'not login') {
          showToast("用户未登录，请先登录后再试", "error");
        } else {
          showToast(`计算失败: ${errorMsg}`, "error");
        }
        
        setIsLoading(false);
        return;
      }
      
      // 检查data是否存在，可能是空或undefined
      if (!response.data.data) {
        console.error('响应中data.data为空或不存在');
        showToast("计算结果为空，请检查参数是否正确", "warning");
        setIsLoading(false);
        return;
      }
      
      // 提取响应中的数据
      const responseData = response.data.data;
      console.log('掏槽孔响应数据结构:', Object.keys(responseData));
      
      // 设置掏槽ID - 如果有的话
      if (responseData.cuttingId) {
        setCuttingId(responseData.cuttingId);
        console.log('已设置掏槽孔ID:', responseData.cuttingId);
      }
      
      // 解析表格数据
      let cuttingArrays: any[] = [];
      
      // 根据不同的后端响应格式提取数据
      if (responseData.cuttingArrays) {
        cuttingArrays = Array.isArray(responseData.cuttingArrays) 
          ? responseData.cuttingArrays 
          : [responseData.cuttingArrays];
      } else if (Array.isArray(responseData)) {
        cuttingArrays = responseData;
      } else if (typeof responseData === 'object') {
        // 尝试从对象中提取数组
        const possibleArrays = Object.values(responseData).filter(
          value => Array.isArray(value)
        );
        if (possibleArrays.length > 0) {
          cuttingArrays = possibleArrays[0] as any[];
        }
      }
      
      console.log('解析后的掏槽孔数组:', cuttingArrays);
      
      if (cuttingArrays.length === 0) {
        showToast("未能解析掏槽孔计算结果", "warning");
        setIsLoading(false);
        return;
      }
      
      // 更新掏槽孔表格数据
      setCuttingTable(cuttingArrays);
      
      // 处理孔位数据并传递给父组件
      const holeData = processHoleData(cuttingArrays);
      
      // 如果有设置表格数据的回调，调用它
      if (setTableData && typeof setTableData === 'function') {
        setTableData(holeData);
      }
      
      showToast("掏槽孔计算成功", "success");
    } catch (error) {
      console.error('计算掏槽孔失败:', error);
      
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
        showToast(error instanceof Error ? error.message : '掏槽孔设置计算失败', "error");
      }
    } finally {
      setIsLoading(false);
    }
  };
  
  // 处理掏槽孔数据转换为表格数据格式
  const processHoleData = (cuttingArrays: CuttingArrayItem[]): HoleData[] => {
    if (!cuttingArrays || cuttingArrays.length === 0) return [];
    
    // 将cuttingArrays转换为HoleData格式
    const holeData: HoleData[] = [];
    
    cuttingArrays.forEach((item) => {
      // 计算孔口和孔底坐标
      // 这里需要根据实际数据结构进行转换
      // 示例转换逻辑 - 需要根据实际数据调整
      const x1 = item.orificeX || 0;
      const y1 = item.orificeY || 0;
      const x2 = item.bottomX || 0;
      const y2 = item.bottomY || 0;
      
      holeData.push({
        id: nanoid(),
        x1,
        y1,
        x2,
        y2
      });
    });
    
    return holeData;
  };

  // 定义EnhancedRadioGroup组件的接口
  interface EnhancedRadioGroupProps {
    label: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    options?: Array<{value: string; label: string}>;
    containerStyle?: React.CSSProperties;
  }

  // 自定义Radio组件
  const CustomRadio: React.FC<{
    children: React.ReactNode;
    value: string;
    checked?: boolean;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  }> = ({ children, value, checked, onChange }) => {
    // 创建一个唯一的ID，用于关联label和input
    const id = `radio-${value}-${Math.random().toString(36).substring(2, 9)}`;
    
    // 当点击容器时，手动触发onChange
    const handleClick = () => {
      if (!checked && onChange) {
        const event = {
          target: { value }
        } as React.ChangeEvent<HTMLInputElement>;
        onChange(event);
      }
    };
    
    return (
      <div
        style={{
          marginRight: '12px',
          cursor: 'pointer',
          fontSize: '14px',
          display: 'flex',
          alignItems: 'center'
        }}
        onClick={handleClick}
      >
        <input
          id={id}
          type="radio"
          value={value}
          checked={checked}
          onChange={onChange}
          style={{ marginRight: '4px' }}
        />
        <label htmlFor={id} style={{ cursor: 'pointer' }}>{children}</label>
      </div>
    );
  };

  // 添加一个新的组件，集成RadioFormGroup、RadioLabel和RadioGroup
  const EnhancedRadioGroup = ({ 
    label, 
    value, 
    onChange, 
    options = [
      { value: "1", label: "是" },
      { value: "2", label: "否" }
    ],
    containerStyle = {}
  }: EnhancedRadioGroupProps) => {
    
    const [css] = useStyletron();
    
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      // 仅当值真正变化时触发onChange和保存
      if (value !== e.target.value) {
        onChange(e);
        
        // 更新previousValues中的值
        // 这里需要根据label确定是更新哪个字段
        if (label.includes("复式掏槽")) {
          previousValues.current.radio1 = e.target.value;
        } else if (label.includes("解炮孔")) {
          previousValues.current.radio2 = e.target.value;
        } else if (label.includes("台车")) {
          previousValues.current.radio3 = e.target.value;
        } else if (label.includes("辅助掏槽")) {
          previousValues.current.radio4 = e.target.value;
        }
        
        // 只记录日志，不触发计算
        console.log(`选项 ${label} 变更为: ${e.target.value}`);
      }
    };
    
    return (
      <RadioFormGroup style={{
        ...containerStyle,
        justifyContent: 'flex-start', // 覆盖space-between样式，使标签和按钮靠近
        gap: '5px' // 减少标签和按钮间距
      }}>
        <RadioLabel>{label}</RadioLabel>
        <div className={css({
          display: 'flex',
          gap: '16px',
          marginLeft: ['根据钻臂长度计算掏槽倾角：'].includes(label) ? '32px' : '-3px'
        })}>
          {options.map((option) => (
            <CustomRadio
              key={option.value}
              value={option.value}
              checked={value === option.value}
              onChange={handleChange}
            >
              {option.label}
            </CustomRadio>
          ))}
        </div>
      </RadioFormGroup>
    );
  };

  // 重置表单函数
  const handleReset = () => {
    if (window.confirm('确定要重置掏槽孔设置吗？所有数据将恢复默认值。')) {
      resetCutting();
      setCuttingData(null);
      setCuttingTable([]);
      setCuttingId('');
      setShowDiagram(false);
      showToast('掏槽孔设置已重置', 'info');
      
      // 重置后更新ref中的值
      previousValues.current = {
        cuttingDc: '',
        cuttingNum: '',
        cuttingRow: '',
        radio1: '1',
        radio2: '1',
        radio3: '2',
        radio4: '1',
        adjustFactor: '0.5',
        FSTC: '15',
        duplexLength: '15',
        machineLength: '0',
        minAngle: '0',
        firstAngle: '0'
      };
      
      // 重置全局状态
      setCuttingChargeDiameter('');
    }
  };

  // 处理掏槽级数变化
  const handleCuttingNumChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    console.log(`选择掏槽级数: ${value}`);
    updateCutting("cuttingNum", value);
  };

  return (
    <CollapsibleSection
      title="掏槽孔设置"
      sectionKey="cutting"
      stepNumber={2}
      isLastStep={false}
    >
      <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
        <FormGroup>
          <FormLabel>装药直径：</FormLabel>
          <Input
            value={cuttingDc}
            onChange={handleChargeDiameterChange}
            size={SIZE.compact}
            type="text"
            overrides={getInputWithUnitOverrides()}
            endEnhancer={() => "mm"}
            placeholder={chargeDiameter ? `默认使用钻孔直径 ${chargeDiameter}mm` : "请输入装药直径"}
          />
        </FormGroup>

        <FormGroup>
          <FormLabel>掏槽级数：</FormLabel>
          <div style={{ 
            position: 'relative', 
            maxWidth: '247px', 
            minWidth: '170px',
            width: '100%' // 确保宽度与其他输入框一致
          }}>
            <select 
              value={cuttingNum}
              onChange={handleCuttingNumChange}
              style={{
                display: 'block',
                width: '100%',
                padding: '8px 12px',
                paddingRight: '0px',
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
              <option value="" disabled>请选择掏槽级数</option>
              <option value="5">5</option>
              <option value="4">4</option>
              <option value="3">3</option>
              <option value="2">2</option>
              <option value="1">1</option>
            </select>
          </div>
        </FormGroup>

        <FormGroup>
          <FormLabel>掏槽高度：</FormLabel>
          <Input
            value={cuttingRow}
            onChange={(e) => {
              console.log(`输入掏槽高度: ${e.target.value}`);
              updateCutting("cuttingRow", e.target.value);
            }}
            endEnhancer={() => "m"}
            size={SIZE.compact}
            type="number"
            overrides={getInputWithUnitOverrides()}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          />
        </FormGroup>

        <EnhancedRadioGroup
          label="复式掏槽："
          value={radio1}
          onChange={e => {
            console.log("复式掏槽值变化:", e.target.value);
            updateCutting("radio1", e.target.value);
          }}
        />

        {radio1 === "1" && (
          <FormGroup>
            <FormLabel>调整系数：</FormLabel>
            <Input
              value={adjustFactor || '0.5'}
              onChange={(e) => updateCutting("adjustFactor", e.target.value)}
              size={SIZE.compact}
              type="number"
              overrides={getInputWithUnitOverrides()}
              onKeyDown={handleKeyDown}
              onBlur={handleBlur}
              placeholder="0.5"
            />
          </FormGroup>
        )}

        <EnhancedRadioGroup
          label="是否解炮："
          value={radio2}
          onChange={e => {
            console.log("解炮孔值变化:", e.target.value);
            updateCutting("radio2", e.target.value);
          }}
        />

        {radio2 === "1" && (
          <FormGroup>
            <FormLabel>解炮深度：</FormLabel>
            <Input
              value={duplexLength}
              onChange={(e) => updateCutting("duplexLength", e.target.value)}
              size={SIZE.compact}
              type="number"
              overrides={getInputWithUnitOverrides()}
              onKeyDown={handleKeyDown}
              onBlur={handleBlur}
              endEnhancer={() => "m"}
            />
          </FormGroup>
        )}

        <EnhancedRadioGroup
          label="根据钻臂长度计算掏槽倾角："
          value={radio3}
          onChange={e => {
            console.log("台车计算角度值变化:", e.target.value);
            updateCutting("radio3", e.target.value);
          }}
        />

        {radio3 === "1" && (
          <>
            <FormGroup>
              <FormLabel>凿岩机臂长：</FormLabel>
              <Input
                value={machineLength}
                onChange={(e) => updateCutting("machineLength", e.target.value)}
                size={SIZE.compact}
                type="number"
                overrides={getInputWithUnitOverrides()}
                onKeyDown={handleKeyDown}
                onBlur={handleBlur}
              />
            </FormGroup>
            <FormGroup>
              <FormLabel>一掏角度：</FormLabel>
              <Input
                value={firstAngle}
                onChange={(e) => updateCutting("firstAngle", e.target.value)}
                size={SIZE.compact}
                type="number"
                overrides={getInputWithUnitOverrides()}
                onKeyDown={handleKeyDown}
                onBlur={handleBlur}
              />
            </FormGroup>
          </>
        )}
      </div>
    </CollapsibleSection>
  );
});

export default CuttingSection;
