import request from "~/utils/request"

export interface SaveSiteConditionRequest {
  project_id: number | string
  user_id: number | string
  admin_project_id: number | string
  admin_project_name: string
  subproject_id: number | string
  subproject_name: string
  work_area_id: number | string
  work_area_name: string
  stake_number: string
  blast_area_id: number | string
  step_height: number
  explosive_type: string
  explosive_density: number
  detonation_velocity: number
  explosion_heat: number
  main_hole_diameter: number
  main_charge_diameter: number
  main_specific_consumption: number | null
  clear_main_specific_consumption?: boolean
  main_hole_spacing_ratio: number
  main_hole_drilling_angle: number
  perimeter_hole_diameter: number
  perimeter_charge_diameter: number
  perimeter_overdrill_coeff: number
  slope_angle: number
  perimeter_type: string
  buffer_hole_diameter: number
  buffer_charge_diameter: number
  buffer_overdrill_coeff: number
  throw_strength_type: string
  blast_level: string
  rock_type_id: number | string | null
  rock_species: number | null
  rock_strength: number | null
  rock_structure: number | null
  rock_structure_face: number | null
}

export interface SaveSiteConditionResponse {
  code: number
  msg: string
  data: Record<string, any> | null
  map?: Record<string, any>
}

export interface RowSpacingCalculateRequest {
  project_id?: number | string
  step_height: number
  main_hole_diameter: number
  main_charge_diameter?: number
  main_hole_spacing_ratio: number
  main_hole_drilling_angle?: number
  drillingAngle?: number
  main_specific_consumption?: number | null
  ignore_project_powder_factor?: boolean
  explosive_type?: string
  explosive_density?: number
  detonation_velocity?: number
  explosion_heat?: number
  rock_blastability?: string
  blast_type?: string
  rock_type_id?: number | string | null
  structure_score?: number | null
  structural_plane_score?: number | null
  ucs?: number | null
  rock_cohesion?: number | null
  internal_friction_angle?: number | null
}

export interface BlastDesignParamResponse {
  holeSpacing?: number | string | null
  rowSpacing?: number | string | null
  holeDepth?: number | string | null
  extraDepth?: number | string | null
  vertical_depth?: number | string | null
  along_hole_depth?: number | string | null
  stemmingLength?: number | string | null
  chargingFactor?: number | string | null
  linearChargeDensity?: number | string | null
}

export interface RowSpacingCalculateResponse {
  code: number
  msg: string
  data: {
    rowSpacing?: number
    holeSpacing?: number
    row_spacing?: number
    hole_spacing?: number
    burden?: number
    spacing?: number
    method?: string
    source?: string
    subdrillingBlastabilityIndex?: number
    subdrilling?: Record<string, any>
    internalFrictionAngle?: number
    rockCohesion?: number
    parameters_used?: Record<string, any>
    parametersUsed?: Record<string, any>
    mainBlastParams?: BlastDesignParamResponse
    presplitParams?: BlastDesignParamResponse
    bufferParams?: BlastDesignParamResponse
  } | null
}

export const siteConditionApi = {
  saveProjects(data: SaveSiteConditionRequest): Promise<{ data: SaveSiteConditionResponse }> {
    return request({
      url: "/api/user/saveProjects",
      method: "post",
      data,
    })
  },
  calculateRowSpacing(data: RowSpacingCalculateRequest): Promise<{ data: RowSpacingCalculateResponse }> {
    return request({
      url: "/api/blast/parameters/calculate",
      method: "post",
      data,
    })
  },
}

export default siteConditionApi
