import axios from 'axios';
import { DrillingState, CuttingState, SurroundingState, AuxiliaryState } from '../types';

// 定义接口用于保存所有工况数据
interface SaveProjectParams {
  // 项目ID，如果是更新则需要
  id?: string;
  
  // 岩石和地质参数
  rockId?: string;
  ucs?: string;
  structureScore?: string;
  structuralPlaneScore?: string;
  explosivityIndex?: number;
  buriedDeep?: string;
  initialGroundStress?: number;
  
  // 钻孔与炸药相关参数
  holeDiameter?: number | string;  // 对应 diameter，炮孔直径
  holeLength?: string;            // 对应 advance，设计进尺
  explosiveDensity?: string;      // 对应 density，炸药密度
  d?: string;                     // 对应 burstSpeed，炸药爆速
  chargeType?: number | string;   // 对应 radio，装药类型
  offsetX?: string;               // X坐标偏移量
  offsetY?: string;               // Y坐标偏移量
  
  // 其他参数
  excavationCode?: string;
  isMachine?: number;
  
  // 附加参数，可扩展
  [key: string]: any;
}

/**
 * 将各个组件的状态映射到API参数
 */
export function mapStatesToApiParams(
  drillingState: Partial<DrillingState>,
  cuttingState?: Partial<CuttingState>,
  surroundingState?: Partial<SurroundingState>,
  auxiliaryState?: Partial<AuxiliaryState>
): SaveProjectParams {
  // 从会话存储中获取项目ID
  const projectId = sessionStorage.getItem('projectId') || '';
  
  return {
    // 如果存在项目ID，将其作为id参数
    ...(projectId ? { id: projectId } : {}),
    
    // 从钻孔与炸药状态获取参数
    holeDiameter: drillingState.diameter ? parseFloat(drillingState.diameter) / 1000 : undefined, // 转换为米
    holeLength: drillingState.advance || '',
    explosiveDensity: drillingState.density || '',
    d: drillingState.burstSpeed || '',
    chargeType: drillingState.radio || '1', // 默认为1
    offsetX: drillingState.offsetX || '0',
    offsetY: drillingState.offsetY || '0',
    
    // 其它参数保留
    explosivityIndex: 8,  // 默认爆炸性指数
    buriedDeep: '100',  // 默认埋深
    initialGroundStress: 2550000,  // 默认初始地应力
    excavationCode: '001001',  // 默认开挖代码
    isMachine: 0  // 默认非机械
  };
}

/**
 * 保存项目信息到后端API
 */
export async function saveProjectToApi(params: SaveProjectParams) {
  try {
    // 请求前记录参数
    console.log('发送到服务器的参数:', JSON.stringify(params, null, 2));
    
    // 硬编码认证信息
    const session = 'YmYzZWVjYWEtY2Q0OC00MTI2LWIzMGItNjlmYjBkYWE5Njhj';
    const token = 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIiwiaWF0IjoxNzA1Mzk1OTMzLCJleHAiOjE3MDU0ODIzMzMsInBob25lIjoiMTg3ODMwMTAwNDIifQ.sAtcOyxXu6VRuOTRApZFht4kL41DWE2FTtgPAYWPr0E';
    
    // 确保参数格式正确
    const formattedParams = {
      id: params.id || "",
      strength1: "100",
      strength2: 2.55,
      rockId: params.rockId || "9",
      ucs: params.ucs || "1000000",
      indexNum: 8,
      structureScore: params.structureScore || "13",
      structuralPlaneScore: params.structuralPlaneScore || 12,
      explosivityIndex: params.explosivityIndex || 8,
      buriedDeep: params.buriedDeep || "100",
      initialGroundStress: params.initialGroundStress || 2550000,
      holeDiameter: params.holeDiameter || 0.05,
      holeLength: params.holeLength || "4.7",
      explosiveDensity: params.explosiveDensity || "1100",
      d: params.d || "4100",
      excavationCode: params.excavationCode || "001001",
      tunnelName: null,
      workArea: null,
      workFace: null,
      mileage: null,
      isMachine: params.isMachine || 0,
      chargeType: params.chargeType || 1,
      offsetX: params.offsetX || "",
      offsetY: params.offsetY || ""
    };
    
    console.log('格式化后的参数:', JSON.stringify(formattedParams, null, 2));
    
    // 检查当前sessionStorage中的projectId
    const existingProjectId = sessionStorage.getItem('projectId');
    console.log('保存前sessionStorage中的projectId:', existingProjectId);
    
    try {
      // 尝试直接设置一个测试值，验证sessionStorage是否可用
      sessionStorage.setItem('testItem', 'testValue');
      const testValue = sessionStorage.getItem('testItem');
      console.log('测试sessionStorage是否正常:', testValue === 'testValue');
      sessionStorage.removeItem('testItem');
    } catch (storageError) {
      console.error('sessionStorage测试失败:', storageError);
    }
    
    // 直接使用fetch API，绕过axios可能的限制
    const response = await fetch('http://111.229.115.234:8089/project/save_project', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `SESSION=${session}`,
        'token': token,
        'Accept': '*/*',
        'Accept-Encoding': 'gzip, deflate, br',
        'User-Agent': 'PostmanRuntime-ApipostRuntime/1.1.0',
        'Connection': 'keep-alive',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify(formattedParams),
      credentials: 'include',
      mode: 'cors'
    });
    
    // 解析响应
    const responseData = await response.json();
    
    // 记录完整的响应
    console.log('服务器响应状态:', response.status);
    console.log('服务器响应头:', Object.fromEntries([...response.headers]));
    console.log('响应数据:', JSON.stringify(responseData, null, 2));
    
    // 检查响应中的项目ID
    let projectId = null;
    
    // 多种路径检查，确保能找到projectId
    if (responseData && responseData.code === 1) {
      if (responseData.data && responseData.data.projectId) {
        projectId = responseData.data.projectId;
        console.log('从responseData.data.projectId找到项目ID:', projectId);
      } else if (responseData.data && responseData.data.id) {
        projectId = responseData.data.id;
        console.log('从responseData.data.id找到项目ID:', projectId);
      } else if (responseData.id) {
        projectId = responseData.id;
        console.log('从responseData.id找到项目ID:', projectId);
      } else if (formattedParams.id) {
        // 如果以上都找不到，但formattedParams中有id，则使用该id
        projectId = formattedParams.id;
        console.log('使用请求参数中的id作为项目ID:', projectId);
      }
    }
    
    // 如果找到了projectId，无论是否为首次创建，都保存它
    if (projectId) {
      console.log('最终找到项目ID:', projectId);
      try {
        window.sessionStorage.setItem('projectId', projectId);
        console.log('已保存项目ID到sessionStorage');
        
        // 验证是否成功保存
        const savedId = window.sessionStorage.getItem('projectId');
        console.log('验证保存的项目ID:', savedId);
        
        if (savedId !== projectId) {
          console.error('保存失败，预期值:', projectId, '实际保存值:', savedId);
        }
      } catch (storageError) {
        console.error('保存projectId到sessionStorage失败:', storageError);
        
        // 尝试使用localStorage作为备选
        try {
          window.localStorage.setItem('projectId', projectId);
          console.log('已保存项目ID到localStorage (sessionStorage失败的备选方案)');
        } catch (localStorageError) {
          console.error('保存到localStorage也失败:', localStorageError);
        }
      }
    } else {
      console.warn('服务器响应中未找到项目ID，响应数据结构:', responseData);
    }
    
    return responseData;
  } catch (error: any) {
    console.error('保存项目信息失败:', error);
    // 更详细的错误记录
    console.error('错误详情:', error.message);
    console.error('错误堆栈:', error.stack);
    throw error;
  }
}

// 导出API函数
export const projectApi = {
  saveProject: async (
    drillingState: Partial<DrillingState>,
    cuttingState?: Partial<CuttingState>,
    surroundingState?: Partial<SurroundingState>,
    auxiliaryState?: Partial<AuxiliaryState>
  ) => {
    // 将状态映射到API参数
    const apiParams = mapStatesToApiParams(
      drillingState,
      cuttingState,
      surroundingState,
      auxiliaryState
    );
    
    // 保存到API
    return saveProjectToApi(apiParams);
  }
};

export default projectApi; 