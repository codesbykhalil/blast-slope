import React, { useEffect, useRef, useState } from "react"
import { createProjectApi } from "~/api/createProject"
import { projectsTree, Project } from "~/api/projectsTree"
import { blastAreaApi } from "~/api/blastArea"
import { initProjectData } from "~/utils/projectDataManager"
import ProjectManager from "~/utils/projectManager"
import { useUserStore } from "~/store/userStore"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"

const StakeNumberInputModal: React.FC<{
  visible: boolean
  onClose: () => void
  onConfirm: (stakeNumber: string) => Promise<void> | void
  projectName: string
  tunnelName: string
  workAreaName: string
  submitting: boolean
}> = ({ visible, onClose, onConfirm, projectName, tunnelName, workAreaName, submitting }) => {
  const [inputValue, setInputValue] = useState("")
  const modalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (visible) {
      setInputValue("")
    }
  }, [visible])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!submitting && modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    if (visible) {
      document.addEventListener("mousedown", handleClickOutside)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [visible, onClose, submitting])

  if (!visible) return null

  const canSubmit = Boolean(inputValue.trim()) && !submitting

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: "rgba(0, 0, 0, 0.4)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 3000,
      backdropFilter: "blur(2px)",
    }}>
      <div
        ref={modalRef}
        style={{
          background: "#fff",
          borderRadius: 12,
          padding: "24px",
          width: 400,
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)",
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: "#333" }}>
          输入桩号 / 断面
        </div>

        <div style={{ fontSize: 13, color: "#666", marginBottom: 20, padding: "8px 12px", background: "#f5f5f5", borderRadius: 6 }}>
          已选：{projectName} / {tunnelName} / {workAreaName}
        </div>

        <input
          type="text"
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          placeholder="请输入自定义桩号，例如：K0+100"
          autoFocus
          disabled={submitting}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "10px 12px",
            border: "1px solid #d9d9d9",
            borderRadius: 6,
            fontSize: 14,
            outline: "none",
            transition: "border-color 0.2s",
            marginBottom: 24,
          }}
          onFocus={(event) => event.target.style.borderColor = "#4a90e2"}
          onBlur={(event) => event.target.style.borderColor = "#d9d9d9"}
          onKeyDown={(event) => {
            if (event.key === "Enter" && canSubmit) {
              onConfirm(inputValue.trim())
            }
          }}
        />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <button
            style={{
              padding: "8px 20px",
              fontSize: 14,
              borderRadius: 6,
              background: "#f5f5f5",
              color: "#666",
              border: "1px solid #ddd",
              cursor: submitting ? "not-allowed" : "pointer",
              transition: "background 0.2s",
            }}
            disabled={submitting}
            onClick={onClose}
          >
            取消
          </button>
          <button
            style={{
              padding: "8px 20px",
              fontSize: 14,
              borderRadius: 6,
              background: canSubmit ? "linear-gradient(90deg, #4a90e2 0%, #7a2de7 100%)" : "#ccc",
              color: "#fff",
              fontWeight: 600,
              border: "none",
              cursor: canSubmit ? "pointer" : "not-allowed",
              boxShadow: canSubmit ? "0 2px 8px rgba(74,144,226,0.2)" : "none",
            }}
            disabled={!canSubmit}
            onClick={() => onConfirm(inputValue.trim())}
          >
            {submitting ? "创建中..." : "确认创建"}
          </button>
        </div>
      </div>
    </div>
  )
}

const CreateProjectModel: React.FC<{
  visible: boolean
  onClose: () => void
  onConfirm: (
    project: string,
    tunnel: string,
    workArea: string,
    stakeNumber: string,
    projectId: string,
    projectTitle: string
  ) => void
  anchorRef: React.RefObject<HTMLDivElement>
}> = ({ visible, onClose, onConfirm, anchorRef }) => {
  const [selectedProject, setSelectedProject] = useState<number | string | null>(null)
  const [selectedTunnel, setSelectedTunnel] = useState<number | string | null>(null)
  const [selectedWorkArea, setSelectedWorkArea] = useState<number | string | null>(null)
  const [showInputModal, setShowInputModal] = useState(false)
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [hasLoadedProjects, setHasLoadedProjects] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const { currentUser, userInfo } = useUserStore()

  useEffect(() => {
    if (visible) {
      if (!hasLoadedProjects || projects.length === 0) {
        loadProjects()
      }
    } else {
      setShowInputModal(false)
      setErrorMessage("")
    }
  }, [visible, hasLoadedProjects, projects.length])

  const loadProjects = async () => {
    setLoading(true)
    setErrorMessage("")

    try {
      const response = await projectsTree.getProjectsTree()
      if (response.code !== 1) {
        throw new Error(response.msg || "工程树加载失败")
      }

      setProjects(response.data)
      setHasLoadedProjects(true)
    } catch (error) {
      console.error("加载工程树失败:", error)
      setProjects([])
      setHasLoadedProjects(false)
      setErrorMessage("工程树加载失败，请稍后重试")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        !showInputModal &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        anchorRef.current &&
        !anchorRef.current.contains(event.target as Node)
      ) {
        onClose()
      }
    }

    if (visible) {
      document.addEventListener("mousedown", handleClickOutside)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [visible, onClose, anchorRef, showInputModal])

  const currentProject = projects.find(project => project.id === selectedProject)
  const currentTunnel = currentProject?.subprojects.find(tunnel => tunnel.id === selectedTunnel)
  const currentWorkArea = currentTunnel?.work_areas.find(workArea => workArea.id === selectedWorkArea)
  const isSelectionComplete = Boolean(currentProject && currentTunnel && currentWorkArea)

  const handleCreateProject = async (stakeNumber: string) => {
    if (!currentProject || !currentTunnel || !currentWorkArea) return

    const userId = currentUser?.id
      ?? userInfo?.data?.id
      ?? userInfo?.data?.user_id
      ?? userInfo?.data?.userId
      ?? userInfo?.data?.user_info?.id
      ?? userInfo?.data?.user_info?.user_id
      ?? userInfo?.data?.user_info?.userId
      ?? userInfo?.map?.user_id
      ?? userInfo?.map?.id
      ?? userInfo?.map?.userId
    if (userId === undefined || userId === null || userId === "") {
      setErrorMessage("未获取到用户ID，请重新登录后再创建项目")
      return
    }

    const payload = {
      project_id: "",
      user_id: userId,
      id: currentProject.id,
      name: currentProject.name,
      subproject_id: currentTunnel.id,
      subproject_name: currentTunnel.name,
      sub_project_name: currentTunnel.name,
      work_area_id: currentWorkArea.id,
      work_area_name: currentWorkArea.name,
      stake_number: stakeNumber,
    }

    setSubmitting(true)
    setErrorMessage("")

    try {
      const response = await createProjectApi.createUserProject(payload)
      if (response.code !== 1 || !response.data.project_id) {
        throw new Error(response.msg || "后端未返回 project_id")
      }

      const created = response.data
      const createdProjectId = created.project_id
      const createdProjectName = created.project_name || [
        created.admin_project_name || created.name,
        created.sub_project_name || created.subproject_name,
        created.work_area_name,
        created.stake_number,
      ].filter(Boolean).join("-")

      ProjectManager.setProjectId(createdProjectId)
      initProjectData({
        id: createdProjectId,
        adminProjectId: created.admin_project_id ?? created.id ?? currentProject.id,
        adminProjectName: created.admin_project_name || created.name || currentProject.name,
        subprojectId: created.sub_project_id ?? created.subproject_id ?? currentTunnel.id,
        subprojectName: created.sub_project_name || created.subproject_name || currentTunnel.name,
        workAreaId: created.work_area_id ?? currentWorkArea.id,
        projectName: createdProjectName,
        tunnelName: created.sub_project_name || created.subproject_name,
        workArea: created.work_area_name,
        pileNumber: created.stake_number,
      })

      const temporaryBlastAreaId = sessionStorage.getItem("temporaryBlastAreaId")
      if (temporaryBlastAreaId) {
        try {
          await blastAreaApi.bindBlastAreaToProject({
            blastAreaId: temporaryBlastAreaId,
            projectId: createdProjectId,
          })
          sessionStorage.removeItem("temporaryBlastAreaId")
          showGlobalMessage("success", "爆区数据已绑定到新项目")
        } catch (bindError: any) {
          console.error("绑定爆区到项目失败:", bindError)
          showGlobalMessage("warning", "项目创建成功，但爆区绑定失败，请稍后重试")
        }
      }

      onConfirm(
        created.admin_project_name || created.name || currentProject.name,
        created.sub_project_name || created.subproject_name || currentTunnel.name,
        created.work_area_name,
        created.stake_number,
        createdProjectId,
        createdProjectName
      )
      setShowInputModal(false)
      onClose()
    } catch (error) {
      console.error("创建用户项目失败:", error)
      setErrorMessage("创建项目失败，请稍后重试")
    } finally {
      setSubmitting(false)
    }
  }

  if (!visible) return null

  return (
    <>
      <div
        ref={dropdownRef}
        style={{
          position: "absolute",
          top: "110%",
          left: 0,
          zIndex: 2000,
          minWidth: 528,
          background: "#fff",
          borderRadius: 10,
          boxShadow: "0 4px 24px rgba(74,144,226,0.18)",
          display: "flex",
          padding: 0,
        }}
      >
        <div style={{ borderRight: "1px solid #e6e6e6", padding: "18px 0 18px 18px", minWidth: 132, background: "#f6faff", borderRadius: "10px 0 0 10px" }}>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 12 }}>选择工程</div>
          {loading ? (
            <div style={{ color: "#666", fontSize: 14, padding: "8px 16px" }}>加载中...</div>
          ) : projects.length === 0 ? (
            <div style={{ color: "#bbb", fontSize: 14, padding: "8px 16px" }}>暂无工程</div>
          ) : (
            projects.map((project) => (
              <div
                key={project.id}
                style={{
                  padding: "8px 16px",
                  borderRadius: 6,
                  marginBottom: 6,
                  cursor: "pointer",
                  fontSize: 14,
                  color: selectedProject === project.id ? "#357abd" : "#333",
                  background: selectedProject === project.id ? "#e3edfa" : "transparent",
                  fontWeight: selectedProject === project.id ? 600 : 400,
                }}
                onClick={() => {
                  setSelectedProject(project.id)
                  setSelectedTunnel(null)
                  setSelectedWorkArea(null)
                }}
              >
                {project.name}
              </div>
            ))
          )}
          {errorMessage && <div style={{ color: "#d4380d", fontSize: 12, padding: "8px 16px" }}>{errorMessage}</div>}
        </div>

        <div style={{ borderRight: "1px solid #e6e6e6", padding: "18px", minWidth: 150, background: "#fff" }}>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 12 }}>选择分项工程</div>
          {!selectedProject && <div style={{ color: "#bbb", marginTop: 10, fontSize: 14 }}>请先选择工程</div>}
          {currentProject?.subprojects.map((tunnel) => (
            <div
              key={tunnel.id}
              style={{
                padding: "8px 16px",
                borderRadius: 6,
                marginBottom: 6,
                cursor: "pointer",
                fontSize: 14,
                color: selectedTunnel === tunnel.id ? "#357abd" : "#333",
                background: selectedTunnel === tunnel.id ? "#e3edfa" : "transparent",
                fontWeight: selectedTunnel === tunnel.id ? 600 : 400,
              }}
              onClick={() => {
                setSelectedTunnel(tunnel.id)
                setSelectedWorkArea(null)
              }}
            >
              {tunnel.name}
            </div>
          ))}
        </div>

        <div style={{ padding: "18px", minWidth: 178, background: "#fff", borderRadius: "0 10px 10px 0", display: "flex", flexDirection: "column" }}>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 12 }}>选择工区</div>
          <div style={{ flex: 1, overflowY: "auto", minHeight: 100, marginBottom: 16 }}>
            {!selectedTunnel && <div style={{ color: "#bbb", marginTop: 10, fontSize: 14 }}>请先选择分项工程</div>}
            {currentTunnel?.work_areas.map((workArea) => (
              <div
                key={workArea.id}
                style={{
                  padding: "8px 16px",
                  borderRadius: 6,
                  marginBottom: 6,
                  cursor: "pointer",
                  fontSize: 14,
                  color: selectedWorkArea === workArea.id ? "#357abd" : "#333",
                  background: selectedWorkArea === workArea.id ? "#e3edfa" : "transparent",
                  fontWeight: selectedWorkArea === workArea.id ? 600 : 400,
                }}
                onClick={() => setSelectedWorkArea(workArea.id)}
              >
                {workArea.name}
              </div>
            ))}
          </div>

          <div style={{ textAlign: "right", marginTop: "auto" }}>
            <button
              style={{
                padding: "6px 20px",
                fontSize: 14,
                borderRadius: 6,
                background: isSelectionComplete ? "linear-gradient(90deg, #4a90e2 0%, #7a2de7 100%)" : "#ccc",
                color: "#fff",
                fontWeight: 600,
                border: "none",
                cursor: isSelectionComplete ? "pointer" : "not-allowed",
              }}
              disabled={!isSelectionComplete}
              onClick={() => setShowInputModal(true)}
            >
              下一步：输入桩号
            </button>
          </div>
        </div>
      </div>

      <StakeNumberInputModal
        visible={showInputModal}
        onClose={() => setShowInputModal(false)}
        projectName={currentProject?.name || ""}
        tunnelName={currentTunnel?.name || ""}
        workAreaName={currentWorkArea?.name || ""}
        submitting={submitting}
        onConfirm={handleCreateProject}
      />
    </>
  )
}

export default CreateProjectModel
