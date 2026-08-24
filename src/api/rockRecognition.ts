import axios from "axios"

export interface RockRecognitionInputs {
  rock_shape: string
  grain_size: string
  surface_texture: string
  hardness: string
  odor_after_wetting: string
  water_absorption: string
  knock_sound: string
  fracture_luster: string
}

export interface RockRecognitionResult {
  rockName?: string
  rockNameZh?: string
  rockNameEn?: string
  confidence?: string
  basis?: string
  rawText?: string
  workflowRunId?: string
  taskId?: string
}

const getApiBaseUrl = () => import.meta.env.VITE_API_BASE_URL || ""

export const recognizeRockImage = async (file: File, inputs: RockRecognitionInputs): Promise<RockRecognitionResult> => {
  const formData = new FormData()
  formData.append("image", file)
  formData.append("user", "rock-recognition-web")
  Object.entries(inputs).forEach(([key, value]) => {
    formData.append(key, value || "无法判断")
  })

  const response = await axios.post(`${getApiBaseUrl()}/api/rock-recognition/recognize`, formData, {
    timeout: 120000,
    withCredentials: true,
  })

  const payload = response.data
  if (![1, 200].includes(Number(payload?.code))) {
    throw new Error(payload?.msg || "岩样识别失败")
  }

  return payload?.data || {}
}