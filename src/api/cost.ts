import request from '~/utils/request'

const api_name = '/cost'

// 爆破成本计算请求接口
export interface BlastCostCalculationRequest {
  projectId: string
  // 成本相关参数
  laborCost: number        // 人工成本(元/人天)
  laborCount: number       // 人员数量(人)
  explosiveCost: number    // 炸药单价(元/kg)
  explosiveAmount: number  // 炸药用量(kg)
  detonatorCost: number    // 雷管单价(元/个)
  detonatorCount: number   // 雷管数量(个)
  equipmentCost: number    // 设备费用(元/天)
  equipmentDays: number    // 设备使用天数(天)
  otherCosts: number       // 其他费用(元)
}

// 爆破成本计算响应接口
export interface BlastCostCalculationResponse {
  code: number
  msg: string | null
  data: {
    projectId: string
    totalCost: number      // 总成本(元)
    laborTotalCost: number // 人工总成本(元)
    explosiveTotalCost: number // 炸药总成本(元)
    detonatorTotalCost: number // 雷管总成本(元)
    equipmentTotalCost: number // 设备总成本(元)
    otherCosts: number     // 其他费用(元)
    costPerCubicMeter: number  // 单位方量成本(元/m³)
    costBreakdown: {       // 成本构成比例
      labor: number        // 人工成本比例
      explosive: number    // 炸药成本比例
      detonator: number    // 雷管成本比例
      equipment: number    // 设备成本比例
      other: number        // 其他成本比例
    }
  } | null
  map: Record<string, any>
}

export const costApi = {
  // 计算爆破成本
  calculateBlastCost: (data: BlastCostCalculationRequest): Promise<{ data: BlastCostCalculationResponse }> => {
    return request({
      url: `${api_name}/calculate`,
      method: 'post',
      data
    })
  },
  
  // 保存爆破成本计算结果
  saveBlastCost: (data: BlastCostCalculationRequest & { totalCost: number }): Promise<{ data: BlastCostCalculationResponse }> => {
    return request({
      url: `${api_name}/save`,
      method: 'post',
      data
    })
  },
  
  // 获取已保存的爆破成本
  getBlastCost: (projectId: string): Promise<{ data: BlastCostCalculationResponse }> => {
    return request({
      url: `${api_name}/get/${projectId}`,
      method: 'get'
    })
  }
}

export default costApi