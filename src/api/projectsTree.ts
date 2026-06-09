import request from "~/utils/request"

export interface WorkArea {
  id: number | string
  name: string
}

export interface SubProject {
  id: number | string
  name: string
  work_areas: WorkArea[]
}

export interface Project {
  id: number | string
  name: string
  subprojects: SubProject[]
}

export interface ProjectsTreeResponse {
  code: number
  msg: string
  data: Project[]
  map?: Record<string, any>
}

const normalizeProjectsTreeResponse = (payload: any): ProjectsTreeResponse => {
  if (Array.isArray(payload)) {
    return { code: 1, msg: "success", data: payload }
  }

  if (Array.isArray(payload?.data)) {
    return {
      code: Number(payload.code ?? 1),
      msg: String(payload.msg ?? "success"),
      data: payload.data,
      map: payload.map,
    }
  }

  return {
    code: Number(payload?.code ?? 0),
    msg: String(payload?.msg ?? "工程树响应格式错误"),
    data: [],
    map: payload?.map,
  }
}

export const projectsTree = {
  async getProjectsTree(): Promise<ProjectsTreeResponse> {
    const response = await request({
      url: "/api/projectsTree",
      method: "get",
    })

    return normalizeProjectsTreeResponse(response.data)
  },
}

export default projectsTree
