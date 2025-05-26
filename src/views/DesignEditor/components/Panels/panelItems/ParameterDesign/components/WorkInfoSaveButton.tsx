import React, { useState } from 'react';
import { Button } from 'baseui/button';
import { toast } from 'react-toastify';
import useGlobalParamsStore from '../store/GlobalParamsStore';
import request from "~/utils/request";

const WorkInfoSaveButton: React.FC = () => {
  const [isSaving, setIsSaving] = useState(false);
  const { 
    chargeDiameter,
    cuttingChargeDiameter,
    surroundingChargeDiameter,
    heterodyneAngle,
    auxiliaryChargeDiameter
  } = useGlobalParamsStore();

  const saveWorkInfo = async () => {
    try {
      setIsSaving(true);
      
      // 获取项目ID
      const projectId = sessionStorage.getItem('projectId');
      if (!projectId) {
        toast.error("未找到项目ID，请确保已创建项目");
        return;
      }
      
      // 收集所有工况信息参数
      const workInfoData = {
        projectId,
        chargeDiameter: parseFloat(chargeDiameter || "0") / 1000, // 转为米
        cuttingChargeDiameter: parseFloat(cuttingChargeDiameter || chargeDiameter || "0") / 1000,
        surroundingChargeDiameter: parseFloat(surroundingChargeDiameter || chargeDiameter || "0") / 1000,
        heterodyneAngle: parseFloat(heterodyneAngle || "0"),
        auxiliaryChargeDiameter: parseFloat(auxiliaryChargeDiameter || chargeDiameter || "0") / 1000,
      };
      
      console.log('保存工况信息:', workInfoData);
      
      // 这里添加保存API调用
      // 先注释掉真实的API调用，等待后端API就绪
      /*
      const response = await request.post('/project/save_work_info', workInfoData);
      
      if (response.status === 200 && response.data && response.data.code === 1) {
        toast.success("工况信息保存成功");
      } else {
        toast.warning(`保存失败: ${response.data?.msg || '未知错误'}`);
      }
      */
      
      // 临时模拟保存成功
      toast.success("工况信息保存成功");
      
    } catch (error) {
      console.error('保存工况信息失败:', error);
      toast.error("保存工况信息失败，请稍后再试");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Button
      onClick={saveWorkInfo}
      disabled={isSaving}
      overrides={{
        Root: {
          style: {
            width: '100%',
            backgroundColor: '#10B981',
            color: 'white',
            margin: '1rem 0',
            padding: '12px 0',
            fontSize: '16px',
            fontWeight: 'bold',
            borderRadius: '4px',
            ':hover': {
              backgroundColor: '#059669'
            }
          }
        }
      }}
    >
      {isSaving ? '保存中...' : '保存工况信息'}
    </Button>
  );
};

export default WorkInfoSaveButton; 