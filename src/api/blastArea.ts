import request from "~/utils/request"

export type BoundaryType = "FREE_FACE" | "VARIABLE" | "PERMANENT"

export interface ManualBoundaryPoint {
  id: number
  x: number
  y: number
  z: number
  boundaryType?: BoundaryType
}

export interface ManualBoundaryImportResponse {
  code: number
  msg: string | null
  data: {
    points: ManualBoundaryPoint[]
  } | null
}

export type BlastAreaBoundaryTypeLabel = "自由边界" | "可变边界" | "永久边界"

export interface SaveBlastAreaGeometry {
  vertexIndex: number
  coordX: number
  coordY: number
  coordZ: number
  nextVertexIndex: number
  boundaryType: BlastAreaBoundaryTypeLabel
}

export interface SaveBlastAreaRequest {
  projectId?: string | number
  areaName: string
  stakeNumber: string
  geometries: SaveBlastAreaGeometry[]
}

export interface SaveBlastAreaResponse {
  code?: number
  msg?: string | null
  message?: string
  blastAreaId?: number | string | null
  projectId?: number | string | null
  temporary?: boolean
  geometries?: unknown
  data?: {
    blastAreaId?: number | string | null
    projectId?: number | string | null
    temporary?: boolean
    geometries?: unknown
  }
}

export interface BindBlastAreaRequest {
  blastAreaId: number | string
  projectId: number | string
}

export const blastAreaApi = {
  importManualBoundaryFile: (
    file: File,
    fileType: "cad" | "csv"
  ): Promise<{ data: ManualBoundaryImportResponse }> => {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("fileType", fileType)

    return request({
      url: "/blast-area/manual-boundary/import",
      method: "post",
      data: formData,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    })
  },

  saveBlastArea: (data: SaveBlastAreaRequest): Promise<{ data: SaveBlastAreaResponse }> => {
    return request({
      url: "/api/blast-area/saveBlastArea",
      method: "post",
      data,
    })
  },

  bindBlastAreaToProject: (data: BindBlastAreaRequest): Promise<{ data: SaveBlastAreaResponse }> => {
    return request({
      url: "/api/blast-area/bindBlastAreaToProject",
      method: "post",
      data,
    })
  },
}
