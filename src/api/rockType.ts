import request from "~/utils/request"

export const ROCK_TYPE_CODES = {
  igneous: "002001",
  sedimentary: "002002",
  metamorphic: "002003",
} as const

export type RockTypeCategory = keyof typeof ROCK_TYPE_CODES

export interface RockTypeItem {
  id: string | number
  name: string
  foreign_name: string
  type_code: string
  type_code_name?: string
}

export interface RockTypeResponse {
  code: number
  msg: string
  data: RockTypeItem[]
}

const normalizeRockTypeResponse = (payload: any): RockTypeResponse => {
  const data = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : []

  return {
    code: Number(payload?.code ?? (data.length ? 1 : 0)),
    msg: String(payload?.msg ?? "success"),
    data: data.map((item: any) => ({
      id: item.id,
      name: String(item.name ?? ""),
      foreign_name: String(item.foreign_name ?? ""),
      type_code: String(item.type_code ?? "").trim(),
      type_code_name: item.type_code_name ? String(item.type_code_name) : undefined,
    })),
  }
}

export const rockTypeApi = {
  async getAll(): Promise<RockTypeResponse> {
    const response = await request({
      url: "/api/rockType/all",
      method: "get",
    })
   console.log("岩石种类接口响应：", response.data)
    return normalizeRockTypeResponse(response.data)
  },
}

export default rockTypeApi
