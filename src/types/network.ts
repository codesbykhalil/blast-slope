// 起爆网络设计相关类型定义

// 起爆网络设计请求参数接口
export interface NetworkCalculationRequest {
  I: number                    // 单响药量限制(kg)
  project_id: string          // 项目ID
  blast_type?: 'wedge' | 'straight' | 'step'  // 爆破类型：楔形掏槽、直孔掏槽、分台阶法
  step_type?: 'up' | 'middle' | 'down'        // 分台阶法类型：上台阶、中台阶、下台阶
}

// 起爆网络设计响应数据接口
export interface NetworkCalculationResponse {
  Serial_num: number          // 序号
  Hole_type: string          // 炮孔类型
  Explosive_amount: number   // 装药量(kg)
  Firing_sequence: number    // 起爆顺序
  Time: number               // 起爆时间(ms)
  X1: number                 // 炮孔口X坐标(m)
  Y1: number                 // 炮孔口Y坐标(m)
  Z1: number                 // 炮孔口Z坐标(m)
  X2: number                 // 炮孔底X坐标(m)
  Y2: number                 // 炮孔底Y坐标(m)
  Z2: number                 // 炮孔底Z坐标(m)
  cuttingId?: number | null  // 掏槽孔ID（可为null）
  holeLength?: number | null // 孔深（单位：m，可为null）
  rollingCount?: number      // 药卷个数（周边孔默认为0）
  cuttingNum?: number | null // 掏槽孔级数（掏槽孔专用，用于分类，可为null）
  shrinkNum?: number | null  // 辅助孔内缩层数（辅助孔专用，用于分类，可为null）
  isBottom?: number | null   // 周边孔是否底板（周边孔专用，0=拱墙孔，1=底板孔，可为null）
}

// 起爆网络设计API响应接口
export interface NetworkApiResponse {
  code: number
  message: string
  data: NetworkCalculationResponse[]
}

// 炮孔参数表数据接口
export interface BlastHoleParams {
  serialNumber: number        // 序号
  category: string           // 炮孔类型
  count: number              // 孔数
  holeLength?: number | null // 孔深(m)
  dosage: number             // 装药量(kg)
  cartridgeCount: number     // 药卷个数
  time: number               // 起爆时间(ms)
  order: number              // 起爆顺序
  cuttingNum?: number | null // 掏槽孔级数（掏槽孔专用，用于获取groupNo）
  shrinkNum?: number | null  // 辅助孔内缩层数（辅助孔专用，用于获取groupNo）
  isBottom?: number | null   // 周边孔是否底板（周边孔专用，0=拱墙孔，1=底板孔，用于获取groupNo）
}

// 起爆网络设计保存数据接口
export interface NetworkDesignData {
  projectId: string
  singleChargeLimit: number
  blastType: string
  networkData: NetworkCalculationResponse[]
}

// 起爆网络设计保存响应接口
export interface NetworkDesignSaveResponse {
  success: boolean
  message: string
}

// 起爆网络设计获取响应接口
export interface NetworkDesignGetResponse {
  singleChargeLimit: number
  blastType: string
  networkData: NetworkCalculationResponse[]
  createdAt: string
  updatedAt: string
}

// 单响药量限制验证请求接口
export interface ChargeLimitValidationRequest {
  projectId: string
  singleChargeLimit: number
}

// 单响药量限制验证响应接口
export interface ChargeLimitValidationResponse {
  valid: boolean
  message: string
  suggestions?: string[]
}

// 起爆网络统计信息接口
export interface NetworkStatistics {
  totalHoles: number
  totalCharge: number
  maxSingleCharge: number
  blastTypes: Array<{
    type: string
    count: number
    charge: number
  }>
  timeRange: {
    min: number
    max: number
  }
}

// 爆破类型枚举
export enum BlastType {
  WEDGE = 'wedge',           // 楔形掏槽
  STRAIGHT = 'straight',     // 直孔掏槽
  STEP = 'step'              // 分台阶法
}

// 分台阶法类型枚举
export enum StepType {
  UP = 'up',                 // 上台阶
  MIDDLE = 'middle',         // 中台阶
  DOWN = 'down'              // 下台阶
}

// 炮孔类型枚举
export enum HoleType {
  CUTTING = '掏槽孔',
  BLASTING = '崩落孔',
  AUXILIARY = '辅助孔',
  FLOOR = '底板孔',
  PERIPHERAL = '周边孔'
}

// 起爆网络计算状态枚举
export enum NetworkCalculationStatus {
  IDLE = 'idle',             // 空闲状态
  CALCULATING = 'calculating', // 计算中
  SUCCESS = 'success',       // 计算成功
  ERROR = 'error'            // 计算失败
}

// 起爆顺序参数表保存请求接口
export interface SequenceRowUpdate {
  type: 'cutting' | 'auxiliary' | 'surrounding'  // 炮孔类型
  groupNo: number              // 分组编号（从类型中提取，如"掏槽孔-1" → groupNo = 1）
  firingSeq: number            // 起爆顺序
  blastTimeMs: number          // 起爆时间(ms)
  explosiveAmountKg: number    // 装药量(kg)
  cartridgeCount: number       // 药卷个数
  holeLength: number           // 孔深(米) - 后端根据type映射到对应表的字段：cut_hole_length/aux_hole_length/sur_hole_length
}

export interface SaveSequenceTableRequest {
  projectId: string  // 改为string类型，避免精度丢失
  rows: SequenceRowUpdate[]
}

export interface SaveSequenceTableResponse {
  success: boolean
  message: string
}

// 炮孔信息DTO接口
export interface HolesInfoDTO {
  // 根据后端实际返回的数据结构定义，这里先定义通用结构
  [key: string]: any
}

// 炮孔信息API响应接口
export interface HolesInfoResponse {
  code: number
  msg: string | null
  data: HolesInfoDTO | null
}





