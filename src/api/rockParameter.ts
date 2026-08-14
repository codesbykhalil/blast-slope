import request from '~/utils/request'

export interface RockParameterCalculateRequest {
  structure_score: number
  structural_plane_score: number
  ucs: number
  rock_type_id?: string | number
  mi?: number
  slope_height: number
  D?: number
}

export interface RockParameterCalculateResponse {
  success: boolean
  message: string
  data?: {
    gsi?: number
    cohesion_mpa?: number | null
    internal_friction_angle_deg?: number | null
    hoek_brown_equivalent_parameters_applied?: boolean
    hoek_brown_equivalent_parameters_message?: string
  } | null
}

export const rockParameterApi = {
  calculate(data: RockParameterCalculateRequest) {
    return request.post<RockParameterCalculateResponse>('/api/rock-parameter/calculate', data)
  },
}
