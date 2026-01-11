import request from '~/utils/request'
import type {
  NetworkCalculationRequest,
  NetworkCalculationResponse,
  NetworkApiResponse,
  BlastHoleParams,
  NetworkDesignData,
  NetworkDesignSaveResponse,
  NetworkDesignGetResponse,
  ChargeLimitValidationRequest,
  ChargeLimitValidationResponse,
  NetworkStatistics,
  SaveSequenceTableRequest,
  SaveSequenceTableResponse,
  HolesInfoResponse
} from '~/types/network'

// API 基础路径 - 使用全局request直接访问后端（不使用代理）
const API_BASE = '/api/blast'

// 起爆网络设计API服务 - 使用全局request直接访问后端，不使用代理
export const networkApi = {
  /**
   * 计算全断面楔形掏槽起爆顺序 - 使用全局request
   * @param data 请求参数
   * @returns 起爆时序数据
   */
  calculateWedgeSequence: async (data: NetworkCalculationRequest): Promise<{ data: NetworkApiResponse }> => {
    console.log('🚀 [NetworkApi] 发送请求到:', `${API_BASE}/firing-sequence`);
    console.log('🚀 [NetworkApi] 请求数据:', { projectId: data.project_id });
    console.log('🚀 [NetworkApi] 注意: 单响药量限制参数(I:', data.I, ')未发送到后端，请确认后端是否需要此参数');
    
    try {
      const response = await request({
        url: `${API_BASE}/firing-sequence`,
        method: 'post',
        data: {
          projectId: data.project_id  // 项目ID，保持字符串格式避免精度丢失
          // 注意：根据后端FiringSequenceRequest定义，暂时不发送I参数（单响药量限制）
          // 如果后端需要此参数，请更新后端接口定义
        }
      });
      console.log('✅ [NetworkApi] 请求成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 请求失败:', error);
      throw error;
    }
  },

  /**
   * 获取起爆网络设计图片 - 使用全局request
   * @param projectId 项目ID
   * @returns 图片数据（PNG格式）
   */
  getNetworkImage: async (projectId: string): Promise<{ data: Blob }> => {
    console.log('🚀 [NetworkApi] 获取起爆时序图片:', `${API_BASE}/preview-blast`);
    console.log('🚀 [NetworkApi] 图片参数:', { projectId });
    
    try {
      const response = await request({
        url: `${API_BASE}/preview-blast`,
        method: 'get',
        params: {
          projectId: projectId  // 项目ID，保持字符串格式避免精度丢失
        },
        responseType: 'blob'
      });
      console.log('✅ [NetworkApi] 起爆时序图片获取成功');
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 起爆时序图片获取失败:', error);
      throw error;
    }
  },

  /**
   * 获取起爆网络设计图片（保存后调用） - 使用全局request
   * @param projectId 项目ID
   * @returns 图片数据（PNG格式）
   */
  getNetworkImage2: async (projectId: string): Promise<{ data: Blob }> => {
    console.log('🚀 [NetworkApi] 获取起爆时序图片（保存后）:', `${API_BASE}/preview-blast2`);
    console.log('🚀 [NetworkApi] 图片参数:', { projectId });
    
    try {
      const response = await request({
        url: `${API_BASE}/preview-blast2`,
        method: 'get',
        params: {
          projectId: projectId  // 项目ID，保持字符串格式避免精度丢失
        },
        responseType: 'blob'
      });
      console.log('✅ [NetworkApi] 起爆时序图片（保存后）获取成功');
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 起爆时序图片（保存后）获取失败:', error);
      throw error;
    }
  },

  /**
   * 计算全断面直孔掏槽起爆顺序 - 使用全局request
   * @param data 请求参数
   * @returns 起爆时序数据
   */
  calculateStraightSequence: async (data: NetworkCalculationRequest): Promise<{ data: NetworkApiResponse }> => {
    console.log('🚀 [NetworkApi] 直孔掏槽起爆顺序:', `${API_BASE}/straight-sequence`);
    
    try {
      const response = await request({
        url: `${API_BASE}/straight-sequence`,
        method: 'post',
        data: {
          projectId: data.project_id  // 项目ID，保持字符串格式避免精度丢失
          // 注意：I参数(单响药量限制)未发送，请确认后端接口定义
        }
      });
      console.log('✅ [NetworkApi] 直孔掏槽请求成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 直孔掏槽请求失败:', error);
      throw error;
    }
  },

  /**
   * 计算分台阶法起爆顺序 - 使用全局request
   * @param data 请求参数
   * @returns 起爆时序数据
   */
  calculateStepSequence: async (data: NetworkCalculationRequest): Promise<{ data: NetworkApiResponse }> => {
    const { step_type, ...requestData } = data
    
    let endpoint = ''
    switch (step_type) {
      case 'up':
        endpoint = 'up-sequence'
        break
      case 'middle':
        endpoint = 'md-sequence'
        break
      case 'down':
        endpoint = 'dw-sequence'
        break
      default:
        endpoint = 'up-sequence'
    }

    console.log('🚀 [NetworkApi] 分台阶法起爆顺序:', `${API_BASE}/${endpoint}`);
    
    try {
      const response = await request({
        url: `${API_BASE}/${endpoint}`,
        method: 'post',
        data: {
          projectId: requestData.project_id  // 项目ID，保持字符串格式避免精度丢失
          // 注意：I参数(单响药量限制)未发送，请确认后端接口定义
        }
      });
      console.log('✅ [NetworkApi] 分台阶法请求成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 分台阶法请求失败:', error);
      throw error;
    }
  },

  /**
   * 获取炮孔参数表数据 - 使用全局request
   * @param projectId 项目ID
   * @returns 炮孔参数数据
   */
  getBlastHoleParams: async (projectId: string): Promise<{ data: BlastHoleParams[] }> => {
    console.log('🚀 [NetworkApi] 获取炮孔参数:', `${API_BASE}/hole-params/${projectId}`);
    
    try {
      const response = await request({
        url: `${API_BASE}/hole-params/${projectId}`,
        method: 'get'
      });
      console.log('✅ [NetworkApi] 炮孔参数获取成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 炮孔参数获取失败:', error);
      throw error;
    }
  },

  /**
   * 删除项目的起爆网络计算结果（用于重新计算前清空旧数据） - 使用全局request
   * @param projectId 项目ID
   * @returns 删除结果
   */
  deleteNetworkData: async (projectId: string): Promise<any> => {
    try {
      console.log('🗑️ [NetworkApi] 删除起爆网络数据:', `${API_BASE}/network-data/${projectId}`);
      const response = await request({
        url: `${API_BASE}/network-data/${projectId}`,
        method: 'delete'
      });
      console.log('✅ [NetworkApi] 起爆网络数据删除成功');
      return response;
    } catch (error: any) {
      // 如果接口不存在（404），不抛出错误，只记录警告（可能是后端还未实现此接口）
      if (error.response?.status === 404) {
        console.warn('⚠️ [NetworkApi] 删除起爆网络数据接口不存在（后端可能未实现），跳过删除操作');
        return { data: { code: 0, msg: '删除接口未实现' } };
      }
      console.error('❌ [NetworkApi] /api/blast/network-data 接口请求失败:', error);
      // 不抛出错误，允许继续执行（如果后端不支持删除，继续计算）
      return { data: { code: 0, msg: error.message || '删除失败' } };
    }
  },

  /**
   * 保存起爆网络设计结果 - 使用全局request
   * @param data 起爆网络设计数据
   * @returns 保存结果
   */
  saveNetworkDesign: async (data: NetworkDesignData): Promise<{ data: NetworkDesignSaveResponse }> => {
    console.log('🚀 [NetworkApi] 保存设计结果:', `${API_BASE}/save-design`);
    
    try {
      const response = await request({
        url: `${API_BASE}/save-design`,
        method: 'post',
        data
      });
      console.log('✅ [NetworkApi] 设计结果保存成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 设计结果保存失败:', error);
      throw error;
    }
  },

  /**
   * 保存起爆顺序参数表 - 使用全局request
   * @param data 起爆顺序参数表数据
   * @returns 保存结果
   */
  saveSequenceTable: async (data: SaveSequenceTableRequest): Promise<{ data: SaveSequenceTableResponse }> => {
    console.log('🚀 [NetworkApi] 保存起爆顺序参数表:', `${API_BASE}/save-sequence-table`);
    console.log('🚀 [NetworkApi] 请求数据:', data);
    
    try {
      const response = await request({
        url: `${API_BASE}/save-sequence-table`,
        method: 'post',
        data
      });
      console.log('✅ [NetworkApi] 起爆顺序参数表保存成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 起爆顺序参数表保存失败:', error);
      throw error;
    }
  },

  /**
   * 获取已保存的起爆网络设计 - 使用全局request
   * @param projectId 项目ID
   * @returns 起爆网络设计数据
   */
  getNetworkDesign: async (projectId: string): Promise<{ data: NetworkDesignGetResponse }> => {
    console.log('🚀 [NetworkApi] 获取设计结果:', `${API_BASE}/get-design/${projectId}`);
    
    try {
      const response = await request({
        url: `${API_BASE}/get-design/${projectId}`,
        method: 'get'
      });
      console.log('✅ [NetworkApi] 设计结果获取成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 设计结果获取失败:', error);
      throw error;
    }
  },

  /**
   * 验证单响药量限制 - 使用全局request
   * @param data 验证参数
   * @returns 验证结果
   */
  validateSingleChargeLimit: async (data: ChargeLimitValidationRequest): Promise<{ data: ChargeLimitValidationResponse }> => {
    console.log('🚀 [NetworkApi] 验证药量限制:', `${API_BASE}/validate-charge`);
    
    try {
      const response = await request({
        url: `${API_BASE}/validate-charge`,
        method: 'post',
        data
      });
      console.log('✅ [NetworkApi] 药量验证成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 药量验证失败:', error);
      throw error;
    }
  },

  /**
   * 获取起爆网络统计信息 - 使用全局request
   * @param projectId 项目ID
   * @returns 统计信息
   */
  getNetworkStatistics: async (projectId: string): Promise<{ data: NetworkStatistics }> => {
    console.log('🚀 [NetworkApi] 获取统计信息:', `${API_BASE}/statistics/${projectId}`);
    
    try {
      const response = await request({
        url: `${API_BASE}/statistics/${projectId}`,
        method: 'get'
      });
      console.log('✅ [NetworkApi] 统计信息获取成功:', response.data);
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] 统计信息获取失败:', error);
      throw error;
    }
  },

  /**
   * 下载DXF文件 - 使用全局request
   * @param projectId 项目ID
   * @returns DXF文件流
   */
  downloadDxfFile: async (projectId: string): Promise<{ data: Blob }> => {
    console.log('🚀 [NetworkApi] 下载DXF文件:', `${API_BASE}/download-dxf`);
    
    try {
      const response = await request({
        url: `${API_BASE}/download-dxf`,
        method: 'get',
        params: {
          projectId: projectId  // 保持字符串格式避免精度丢失，后端应能处理字符串转Long
        },
        responseType: 'blob'
      });
      console.log('✅ [NetworkApi] DXF文件下载成功');
      return response;
    } catch (error: any) {
      console.error('❌ [NetworkApi] DXF文件下载失败:', error);
      throw error;
    }
  },

  /**
   * 获取炮孔信息 - 使用全局request
   * @param projectId 项目ID
   * @returns 炮孔信息数据
   */
  getHolesInfo: async (projectId: string): Promise<{ data: HolesInfoResponse }> => {
    console.log('🚀 [NetworkApi] 获取炮孔信息:', `/holes-info`);
    console.log('🚀 [NetworkApi] 请求参数:', { projectId });
    
    try {
      const response = await request({
        url: `/holes-info`,
        method: 'get',
        params: {
          projectId: projectId  // 保持字符串格式，后端应能处理字符串转Long
        }
      });
      console.log('✅ [NetworkApi] 炮孔信息获取成功:', response.data);
      return response;
    } catch (error: any) {
      // 如果是CORS错误，提供更友好的错误信息
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CORS') || error.message?.includes('Network Error')) {
        console.warn('⚠️ [NetworkApi] 炮孔信息获取失败（可能是CORS问题）:', error.message);
        console.warn('⚠️ [NetworkApi] 提示：此错误通常由后端CORS配置导致，不影响其他功能');
        // 返回一个空的数据结构，避免应用崩溃
        return {
          data: {
            code: 0,
            msg: '获取炮孔信息失败：CORS错误，请检查后端配置',
            data: null
          } as any
        };
      }
      console.error('❌ [NetworkApi] 炮孔信息获取失败:', error);
      throw error;
    }
  }
}

export default networkApi
