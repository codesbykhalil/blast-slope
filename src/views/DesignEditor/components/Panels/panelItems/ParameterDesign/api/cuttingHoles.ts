import request from '~/utils/request'

// API endpoints
const ENDPOINTS = {
  CUTTING: '/cutting',
  CUTTING_ARRAY: '/cuttingArray',
  CUTTING_HOLES: '/cuttingHoles'
} as const

// 定义接口类型
interface TableData {
  [key: string]: any; // 根据实际数据结构定义具体类型
}

interface CuttingObject {
  [key: string]: any; // 根据实际数据结构定义具体类型
}

// API 方法集合
export const cuttingApi = {
  // 计算掏槽孔排距信息
  getCuttingArray: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING}/get_cuttingArray`,
      data: tableData,
      method: 'post'
    })
  },

  // 保存掏槽孔信息
  saveCutting: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING}/save_cutting`,
      data: tableData,
      method: 'post'
    })
  },

  // 保存掏槽排距表
  saveCuttingArray: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING_ARRAY}/save_cutting_array`,
      data: tableData,
      method: 'post'
    })
  },

  // 计算掏槽孔
  // getCutting(cuttingId){
  //     return request({
  //         url: `${ENDPOINTS.CUTTING_HOLES}/get_cutting_holes/${cuttingId}`,
  //         method: 'get'
  //     })
  // },

  // 计算直孔掏槽孔/辅助孔
  saveCuttingHoles: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING_HOLES}/save_cutting_holes`,
      data: tableData,
      method: 'post'
    })
  },

  // 查询掏槽孔
  getCuttingHoles: (projectId: string) => {
    return request({
      url: `${ENDPOINTS.CUTTING_HOLES}/read_cutting_holes/${projectId}`,
      method: 'get'
    })
  },
  // 查询信息
  getCuttingDatas: (projectId: string) => {
    return request.get(`${ENDPOINTS.CUTTING}/getCutting/${projectId}`)
  },
  // 计算直孔掏槽孔排距信息
  getCuttingStraightArray: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING}/get_cuttingStraightArray`,
      data: tableData,
      method: 'post'
    })
  },
  // 计算直孔掏槽孔排距信息
  get_default_straight_cutting_aux: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING_HOLES}/get_default_straight_cutting_aux`,
      data: tableData,
      method: 'post'
    })
  },
  // 计算直孔掏槽孔
  getstraightCutting: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING_HOLES}/get_straight_cutting_holes`,
      data: tableData,
      method: 'post'
    })
  },

  // 计算楔形掏槽孔
  getCutting: (cuttingObj: CuttingObject) => {
    return request({
      url: `${ENDPOINTS.CUTTING_HOLES}/get_cutting_holes`,
      method: 'post',
      data: cuttingObj
    })
  },
  // 保存掏槽排距表
  readCuttingArrayByProjectId: (projectId: string) => {
    return request({
      url: `${ENDPOINTS.CUTTING_ARRAY}/read_cuttingArray_by_projectId/${projectId}`,
      method: 'get'
    })
  },
  // 获取最小角度
  getMinAngle: (tableData: TableData) => {
    return request({
      url: `${ENDPOINTS.CUTTING}/get_min_angle`,
      data: tableData,
      method: 'post'
    })
  },
  // 获取掏槽孔级数
  getCuttingNum: (cuttingObj: CuttingObject) => {
    return request({
      url: `${ENDPOINTS.CUTTING}/get_cuttingNum`,
      data: cuttingObj,
      method: 'post'
    })
  }
}

export default cuttingApi
