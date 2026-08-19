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

const isSuccessCode = (code: unknown) => code === 1 || code === 200 || code === "1" || code === "200"

const getFirstArray = (...values: any[]) => {
  return values.find(Array.isArray) || []
}

const normalizeWorkArea = (workArea: any): WorkArea => ({
  id: workArea?.id ?? workArea?.work_area_id ?? workArea?.workAreaId ?? workArea?.value ?? "",
  name: String(workArea?.name ?? workArea?.work_area_name ?? workArea?.workAreaName ?? workArea?.label ?? ""),
})

const normalizeSubProject = (subProject: any): SubProject => ({
  id: subProject?.id ?? subProject?.subproject_id ?? subProject?.sub_project_id ?? subProject?.subProjectId ?? subProject?.value ?? "",
  name: String(subProject?.name ?? subProject?.subproject_name ?? subProject?.sub_project_name ?? subProject?.subProjectName ?? subProject?.label ?? ""),
  work_areas: getFirstArray(
    subProject?.work_areas,
    subProject?.workAreas,
    subProject?.work_area_list,
    subProject?.workAreaList,
    subProject?.children,
  ).map(normalizeWorkArea).filter((workArea: WorkArea) => workArea.id !== "" && workArea.name),
})

const normalizeProject = (project: any): Project => ({
  id: project?.id ?? project?.project_id ?? project?.admin_project_id ?? project?.projectId ?? project?.value ?? "",
  name: String(project?.name ?? project?.project_name ?? project?.admin_project_name ?? project?.projectName ?? project?.label ?? ""),
  subprojects: getFirstArray(
    project?.subprojects,
    project?.subProjects,
    project?.sub_projects,
    project?.sub_project_list,
    project?.subProjectList,
    project?.tunnels,
    project?.children,
  ).map(normalizeSubProject).filter((subProject: SubProject) => subProject.id !== "" && subProject.name),
})

const normalizeProjectsTreeResponse = (payload: any): ProjectsTreeResponse => {
  const rawData = Array.isArray(payload) ? payload : getFirstArray(payload?.data, payload?.rows, payload?.list, payload?.map?.data)
  const code = payload?.code ?? payload?.status ?? (Array.isArray(payload) ? 1 : 0)
  const data = rawData.map(normalizeProject).filter((project: Project) => project.id !== "" && project.name)

  if (Array.isArray(rawData)) {
    return {
      code: isSuccessCode(code) ? 1 : Number(code ?? 0),
      msg: String(payload?.msg ?? "success"),
      data,
      map: payload?.map,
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
