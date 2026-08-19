import request from "~/utils/request"

export interface WorkArea {
  id: number | string
  name: string
  tunnel_id?: number | string
  status?: number
  created_at?: string
  updated_at?: string
  stake_numbers?: StakeNumber[]
}

export interface Tunnel {
  id: number | string
  name: string
  project_id?: number | string
  status?: number
  created_at?: string
  updated_at?: string
  work_areas: WorkArea[]
}

export interface Project {
  id: number | string
  name: string
  status?: number
  created_at?: string
  updated_at?: string
  tunnels: Tunnel[]
}

export interface StakeNumber {
  id: number | string
  number: string
  work_area_id: number | string
  status?: number
  created_at?: string
  updated_at?: string
}

export interface ProjectsTreeResponse {
  code: number
  msg: string
  data: Project[]
}

export interface CreateProjectRequest {
  project_name?: string
  admin_project_id?: number | string
  sub_project_id?: number | string
  work_area_id?: number | string
  stake_number?: string
}

export interface CreateUserProjectRequest {
  project_id: string
  user_id: number | string
  id: number | string
  name: string
  subproject_id: number | string
  subproject_name: string
  sub_project_name: string
  work_area_id: number | string
  work_area_name: string
  stake_number: string
}

export interface CreateUserProjectResponseData {
  id?: number | string
  name?: string
  project_id: string
  user_id?: number | string
  admin_project_id?: number | string
  admin_project_name?: string
  subproject_id?: number | string
  subproject_name?: string
  sub_project_id?: number | string
  sub_project_name: string
  work_area_id: number | string
  work_area_name: string
  stake_number: string
  project_name?: string
  created_at?: string
}

export interface CreateUserProjectResponse {
  code: number
  msg: string
  data: CreateUserProjectResponseData
}

const mockProjectsTree: Project[] = [
  {
    id: 1,
    name: "示例工程",
    tunnels: [
      {
        id: 11,
        name: "示例分项工程",
        work_areas: [
          { id: 111, name: "示例工区A"},
          { id: 112, name: "示例工区B" },
        ],
      },
    ],
  },
]

const normalizeProjectsTreeResponse = (payload: any): ProjectsTreeResponse => {
  if (Array.isArray(payload)) {
    return { code: 1, msg: "success", data: payload }
  }

  if (Array.isArray(payload?.data)) {
    return {
      code: Number(payload.code ?? 1),
      msg: String(payload.msg ?? "success"),
      data: payload.data,
    }
  }

  return { code: 0, msg: "工程树响应格式错误", data: [] }
}

const isSuccessCode = (code: unknown) => code === 1 || code === 200 || code === "1" || code === "200"

export const createProjectApi = {
  async getProjectsTree(): Promise<ProjectsTreeResponse> {
    try {
      const response = await request({
        url: "/api/projectsTree",
        method: "get",
      })

      const normalized = normalizeProjectsTreeResponse(response.data)
      if (normalized.code === 1 && normalized.data.length > 0) {
        return normalized
      }

      return {
        code: 1,
        msg: normalized.msg || "后端暂无工程树数据，已使用临时示例数据",
        data: mockProjectsTree,
      }
    } catch (error) {
      console.warn("[createProjectApi] GET /api/projectsTree failed, using temporary tree:", error)
      return {
        code: 1,
        msg: "后端工程树接口暂不可用，已使用临时示例数据",
        data: mockProjectsTree,
      }
    }
  },

  async createUserProject(data: CreateUserProjectRequest): Promise<CreateUserProjectResponse> {
    try {
      const response = await request({
        url: "/api/user/createProject",
        method: "post",
        data,
      })

      const created = response.data?.data || response.data?.map || response.data || {}
      const code = response.data?.code ?? response.status
      const createdProjectId = created.project_id ?? created.projectId ?? created.id ?? ""

      return {
        code: isSuccessCode(code) ? 1 : Number(code ?? 0),
        msg: String(response.data?.msg ?? "success"),
        data: {
          ...data,
          ...created,
          admin_project_id: created.admin_project_id ?? created.id ?? data.id,
          admin_project_name: created.admin_project_name ?? created.name ?? data.name,
          sub_project_id: created.sub_project_id ?? created.subproject_id ?? data.subproject_id,
          sub_project_name: created.sub_project_name ?? created.subproject_name ?? data.subproject_name,
          project_id: String(createdProjectId || ""),
        },
      }
    } catch (error) {
      console.warn("[createProjectApi] POST /api/user/createProject failed:", error)
      return {
        code: 0,
        msg: "后端创建接口暂不可用，无法获取后端生成的 project_id",
        data: {
          ...data,
          project_id: "",
          created_at: new Date().toISOString(),
        },
      }
    }
  },
}

export default createProjectApi
