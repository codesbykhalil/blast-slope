import React, { useState } from 'react';
import { Button, SIZE } from 'baseui/button';
import { toast } from 'react-toastify';
import { useDrillingStore, useCuttingStore, useSurroundingStore, useAuxiliaryStore } from '../store';
import useGlobalParamsStore from '../store/GlobalParamsStore';
import projectApi from '../api/saveProject';

interface SaveButtonProps {
  text?: string;
  onSaveSuccess?: () => void;
  onSaveError?: (error: any) => void;
}

const SaveButton: React.FC<SaveButtonProps> = ({ 
  text = '保存工况参数', 
  onSaveSuccess, 
  onSaveError 
}) => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  // 获取各个组件的状态
  const drillingState = useDrillingStore();
  const cuttingState = useCuttingStore();
  const surroundingState = useSurroundingStore();
  const auxiliaryState = useAuxiliaryStore();
  
  // 获取全局参数状态
  const globalParams = useGlobalParamsStore();
  
  // 处理保存操作
  const handleSave = async () => {
    // 防止重复提交
    if (isLoading) return;
    
    try {
      setIsLoading(true);
      toast.info("正在保存工况参数...");
      
      // 设置认证信息到sessionStorage (固定值)
      sessionStorage.setItem('SESSION', 'YmYzZWVjYWEtY2Q0OC00MTI2LWIzMGItNjlmYjBkYWE5Njhj');
      sessionStorage.setItem('token', 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIiwiaWF0IjoxNzA1Mzk1OTMzLCJleHAiOjE3MDU0ODIzMzMsInBob25lIjoiMTg3ODMwMTAwNDIifQ.sAtcOyxXu6VRuOTRApZFht4kL41DWE2FTtgPAYWPr0E');
      
      // 使用全局参数状态中的值替代局部状态中的值（如果存在）
      const mergedDrillingState = {
        ...drillingState,
        // 如果全局参数中的chargeDiameter存在，则使用它
        ...(globalParams.chargeDiameter ? { diameter: globalParams.chargeDiameter } : {})
      };
      
      console.log('合并后的钻孔状态:', mergedDrillingState);
      
      // 检查必填字段是否已填写
      if (!mergedDrillingState.diameter) {
        toast.warning("请先填写炮孔直径再保存");
        setIsLoading(false);
        return;
      }
      
      // 调用API保存所有状态，使用合并后的状态
      const response = await projectApi.saveProject(
        mergedDrillingState,
        cuttingState,
        surroundingState,
        auxiliaryState
      );
      
      console.log('工况参数保存响应:', response);
      
      // 检查响应状态
      if (response && response.code === 1) {
        // 保存成功
        toast.success("工况参数保存成功！");
        
        // 显示项目ID
        if (response.data && response.data.projectId) {
          console.log(`项目ID: ${response.data.projectId}`);
        }
        
        // 调用成功回调
        if (onSaveSuccess) onSaveSuccess();
      } else {
        // 保存失败
        const errorMsg = response?.msg || '未知错误';
        toast.error(`保存失败: ${errorMsg}`);
        console.error('保存失败详情:', response);
        
        // 调用错误回调
        if (onSaveError) onSaveError(response);
      }
    } catch (error: any) {
      console.error('保存工况参数失败:', error);
      
      // 提供更详细的错误信息
      let errorMessage = "保存失败，请稍后重试";
      
      if (error.response) {
        if (error.response.status === 401 || error.response.status === 403) {
          errorMessage = "认证失败，请重新登录";
        } else if (error.response.status === 404) {
          errorMessage = "API地址不存在，请检查服务器配置";
        } else if (error.response.status >= 500) {
          errorMessage = "服务器内部错误，请联系管理员";
        }
        
        if (error.response.data && error.response.data.msg) {
          errorMessage += `：${error.response.data.msg}`;
        }
      } else if (error.request) {
        errorMessage = "无法连接到服务器，请检查网络连接";
      } else {
        errorMessage = `错误: ${error.message}`;
      }
      
      toast.error(errorMessage);
      
      // 调用错误回调
      if (onSaveError) onSaveError(error);
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <Button
      onClick={handleSave}
      isLoading={isLoading}
      size={SIZE.large}
      overrides={{
        Root: {
          style: {
            backgroundColor: '#10B981',
            color: 'white',
            borderRadius: '8px',
            width: '100%',
            padding: '16px 24px',
            fontSize: '16px',
            fontWeight: '600',
            boxShadow: '0 4px 6px rgba(16, 185, 129, 0.2)',
            border: 'none',
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            ':hover': {
              backgroundColor: '#059669',
              boxShadow: '0 6px 8px rgba(16, 185, 129, 0.3)',
              transform: 'translateY(-1px)'
            },
            ':active': {
              backgroundColor: '#047857',
              boxShadow: '0 2px 4px rgba(16, 185, 129, 0.2)',
              transform: 'translateY(1px)'
            }
          }
        },
        LoadingSpinner: {
          style: {
            borderTopColor: 'white',
          }
        }
      }}
    >
      {isLoading ? '保存中...' : text}
    </Button>
  );
};

export default SaveButton; 