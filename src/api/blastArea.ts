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
}
