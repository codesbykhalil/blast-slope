export interface Page {
  id: string
  name: string
}

export interface FontItem {
  name: string
  url: string
}

// 新增API响应数据类型
export interface ApiResponseItem {
  row: number;       // 行号
  x: number;         // X坐标
  y: number;         // Y坐标
  z: number;         // Z坐标
}
