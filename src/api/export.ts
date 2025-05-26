import request from '~/utils/request'
import { BlastCostCalculationRequest, BlastCostCalculationResponse, costApi } from './cost'

const api_name = '/excel'

// 爆破参数优化请求接口
export interface BlastOptimizationRequest {
  projectId: string
  // 六个爆破参数
  param1: number | string  // 参数1（例如：炮孔直径）
  param2: number | string  // 参数2（例如：装药量）
  param3: number | string  // 参数3（例如：炮孔间距）
  param4: number | string  // 参数4（例如：排距）
  param5: number | string  // 参数5（例如：堵塞长度）
  param6: number | string  // 参数6（例如：起爆延时）
}

// 爆破参数优化响应接口
export interface BlastOptimizationResponse {
  code: number
  msg: string | null
  data: {
    projectId: string
    suggestions: string[]  // 优化建议列表
    optimizedParams?: {
      param1?: number | string
      param2?: number | string
      param3?: number | string
      param4?: number | string
      param5?: number | string
      param6?: number | string
    }
  } | null
  map: Record<string, any>
}

// 添加ChatMessage接口
export interface ChatMessage {
  role: string
  content: string
}

// 添加AiChatRequest接口
export interface AiChatRequest {
  messages: ChatMessage[]
  stream: boolean
}

export interface AiChatData {
  messages: [
    {
      role: string
      content: string
    },
    {
      role: string
      content: string
    },
   ] | null
   stream: boolean
}

// 导出格式枚举
export enum ExportFormat {
  XLSX = 'xlsx',
  DXF = 'dxf',
  WORD = 'docx',
  PDF = 'pdf'
}

export const exportApi = {
  // 导出炮孔信息表格(xlsx文件)
  exportBlastHolesTable: (projectId: string): Promise<Blob> => {
    return request({
      url: `${api_name}/blast_holes_table/${projectId}`,
      method: 'get',
      responseType: 'blob'
    }).then(response => response.data)
  },

  // 导出炮孔布置图（dxf文件）
  exportBlastHolesLayout: (projectId: string): Promise<Blob> => {
    return request({
      url: `${api_name}/blast_holes_layout/${projectId}`,
      method: 'get',
      responseType: 'blob'
    }).then(response => response.data)
  },

  // 生成爆破软件说明书(word文件)
  exportBlastManual: (projectId: string): Promise<Blob> => {
    return request({
      url: `${api_name}/blast_manual/${projectId}`,
      method: 'get',
      responseType: 'blob'
    }).then(response => response.data)
  },

  // 导出完整爆破方案(pdf文件)
  exportBlastPlan: (projectId: string): Promise<Blob> => {
    return request({
      url: `${api_name}/blast_plan/${projectId}`,
      method: 'get',
      responseType: 'blob'
    }).then(response => response.data)
  },

  // 获取爆破参数优化建议（大模型接口）
  getBlastOptimization: (data: BlastOptimizationRequest): Promise<{ data: BlastOptimizationResponse }> => {
    return request({
      url: `${api_name}/optimize`,
      method: 'post',
      data
    })
  },

  // 保存优化后的爆破参数
  saveOptimizedParams: (data: BlastOptimizationRequest & { suggestions: string[] }): Promise<{ data: BlastOptimizationResponse }> => {
    return request({
      url: `${api_name}/save_optimization`,
      method: 'post',
      data
    })
  },

  // 修改AiChat方法，使用新的请求体格式
  AiChat: (data: AiChatRequest): Promise<{ data: AiChatData }> => {
    return request({
      url: `http://212.64.29.33:1126/chat`,
      method: 'post',
      data,
      timeout: 120000, // 增加超时时间到120秒（2分钟）
      withCredentials: false, // 禁用凭证发送，避免CORS问题
      headers: {
        'Content-Type': 'application/json'
      }
    })
  },
  
  // 爆破成本计算相关方法，直接从 costApi 导出
  calculateBlastCost: costApi.calculateBlastCost,
  saveBlastCost: costApi.saveBlastCost,
  getBlastCost: costApi.getBlastCost}
