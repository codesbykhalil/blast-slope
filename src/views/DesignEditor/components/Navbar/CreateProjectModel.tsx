import React, { useEffect, useRef, useState } from "react"
import { createProjectApi } from "~/api/createProject"
import { projectsTree, Project } from "~/api/projectsTree"
import { blastAreaApi } from "~/api/blastArea"
import { initProjectData } from "~/utils/projectDataManager"
import ProjectManager from "~/utils/projectManager"
import { useUserStore } from "~/store/userStore"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"
import eventBus from "~/utils/eventBus"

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
      eventBus.emit("projectCreated", {
        projectId: createdProjectId,
        projectName: createdProjectName,
      })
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

  const StepIndicator = ({ step, label, active, done }: { step: number; label: string; active: boolean; done: boolean }) => (
    <div style={{ display: "flex", alignItems: "center", flex: 1 }}>
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: "50%",
          background: done ? "linear-gradient(90deg, #4a90e2 0%, #7a2de7 100%)" : active ? "linear-gradient(90deg, #4a90e2 0%, #7a2de7 100%)" : "#e8e8e8",
          color: done || active ? "#fff" : "#999",
          fontSize: 13,
          fontWeight: 600,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          boxShadow: done || active ? "0 2px 8px rgba(74,144,226,0.3)" : "none",
        }}
      >
        {done ? "✓" : step}
      </div>
      <div
        style={{
          marginLeft: 10,
          fontSize: 14,
          fontWeight: active || done ? 600 : 400,
          color: done ? "#4a90e2" : active ? "#333" : "#bbb",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </div>
    </div>
  )

  const step1Done = selectedProject !== null
  const step2Done = selectedTunnel !== null
  const step3Done = selectedWorkArea !== null
  const step1Active = true
  const step2Active = step1Done
  const step3Active = step1Done && step2Done

  return (
    <>
      <div
        ref={dropdownRef}
        style={{
          position: "absolute",
          top: "110%",
          left: 0,
          zIndex: 2000,
          minWidth: 420,
          width: 460,
          background: "#fff",
          borderRadius: 12,
          boxShadow: "0 4px 24px rgba(74,144,226,0.18)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div style={{
          padding: "18px 24px",
          background: "linear-gradient(135deg, #f6faff 0%, #f0f4ff 100%)",
          borderBottom: "1px solid #eef2f7",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#222" }}>创建项目</div>
            {errorMessage && <div style={{ color: "#d4380d", fontSize: 12 }}>{errorMessage}</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
            <StepIndicator step={1} label="选择工程" active={step1Active} done={step1Done} />
            <div style={{ width: 28, height: 2, background: step2Done ? "#4a90e2" : "#e0e0e0", margin: "0 8px", borderRadius: 1 }} />
            <StepIndicator step={2} label="选择分项工程" active={step2Active} done={step2Done} />
            <div style={{ width: 28, height: 2, background: step3Done ? "#4a90e2" : "#e0e0e0", margin: "0 8px", borderRadius: 1 }} />
            <StepIndicator step={3} label="选择工区" active={step3Active} done={step3Done} />
          </div>
        </div>

        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "8px 0",
          maxHeight: 440,
        }}>
          <div style={{
            padding: "14px 24px",
            borderBottom: step1Done ? "1px solid #f0f0f0" : "none",
            background: step1Active && !step1Done ? "#fafcff" : "transparent",
            transition: "background 0.2s",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: step1Done ? 6 : 10 }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    background: step1Done ? "rgba(74,144,226,0.1)" : "rgba(74,144,226,0.15)",
                    color: step1Done ? "#4a90e2" : "#4a90e2",
                    fontSize: 12,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 8,
                  }}
                >
                  1
                </div>
                <span style={{ fontSize: 14, fontWeight: 600, color: "#333" }}>选择工程</span>
              </div>
              {step1Done && (
                <div style={{
                  fontSize: 13,
                  color: "#357abd",
                  background: "#e8f0fa",
                  padding: "3px 10px",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontWeight: 500,
                }}
                  onClick={() => {
                    setSelectedProject(null)
                    setSelectedTunnel(null)
                    setSelectedWorkArea(null)
                  }}
                >
                  重新选择
                </div>
              )}
            </div>
            {step1Done ? (
              <div style={{
                padding: "10px 14px",
                background: "linear-gradient(90deg, #e3edfa 0%, #eef5ff 100%)",
                borderRadius: 6,
                fontSize: 14,
                color: "#357abd",
                fontWeight: 500,
                borderLeft: "3px solid #4a90e2",
              }}>
                {currentProject?.name}
              </div>
            ) : (
              <div style={{
                maxHeight: 160,
                overflowY: "auto",
                padding: "4px",
                background: "#fafbfc",
                borderRadius: 8,
              }}>
                {loading ? (
                  <div style={{ color: "#666", fontSize: 14, padding: "12px 16px", textAlign: "center" }}>加载中...</div>
                ) : projects.length === 0 ? (
                  <div style={{ color: "#bbb", fontSize: 14, padding: "12px 16px", textAlign: "center" }}>暂无工程</div>
                ) : (
                  projects.map((project) => (
                    <div
                      key={project.id}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 6,
                        marginBottom: 4,
                        cursor: "pointer",
                        fontSize: 14,
                        color: selectedProject === project.id ? "#357abd" : "#444",
                        background: selectedProject === project.id ? "#e3edfa" : "transparent",
                        fontWeight: selectedProject === project.id ? 600 : 400,
                        transition: "all 0.15s",
                      }}
                      onClick={() => {
                        setSelectedProject(project.id)
                        setSelectedTunnel(null)
                        setSelectedWorkArea(null)
                      }}
                      onMouseEnter={(e) => {
                        if (selectedProject !== project.id) {
                          e.currentTarget.style.background = "#f3f7fd"
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedProject !== project.id) {
                          e.currentTarget.style.background = "transparent"
                        }
                      }}
                    >
                      {project.name}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div style={{
            padding: "14px 24px",
            borderBottom: step2Done ? "1px solid #f0f0f0" : "none",
            background: step2Active && !step2Done ? "#fafcff" : "transparent",
            opacity: step2Active ? 1 : 0.45,
            pointerEvents: step2Active ? "auto" : "none",
            transition: "all 0.2s",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: step2Done ? 6 : 10 }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    background: step2Done ? "rgba(74,144,226,0.1)" : "rgba(74,144,226,0.15)",
                    color: step2Done ? "#4a90e2" : "#4a90e2",
                    fontSize: 12,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 8,
                  }}
                >
                  2
                </div>
                <span style={{ fontSize: 14, fontWeight: 600, color: "#333" }}>选择分项工程</span>
              </div>
              {step2Done && (
                <div style={{
                  fontSize: 13,
                  color: "#357abd",
                  background: "#e8f0fa",
                  padding: "3px 10px",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontWeight: 500,
                }}
                  onClick={() => {
                    setSelectedTunnel(null)
                    setSelectedWorkArea(null)
                  }}
                >
                  重新选择
                </div>
              )}
            </div>
            {step2Done ? (
              <div style={{
                padding: "10px 14px",
                background: "linear-gradient(90deg, #e3edfa 0%, #eef5ff 100%)",
                borderRadius: 6,
                fontSize: 14,
                color: "#357abd",
                fontWeight: 500,
                borderLeft: "3px solid #4a90e2",
              }}>
                {currentTunnel?.name}
              </div>
            ) : !step2Active ? (
              <div style={{
                padding: "14px",
                background: "#fafafa",
                borderRadius: 6,
                fontSize: 13,
                color: "#bbb",
                textAlign: "center",
                border: "1px dashed #e5e5e5",
              }}>
                ↑ 请先完成上一步：选择工程
              </div>
            ) : (
              <div style={{
                maxHeight: 160,
                overflowY: "auto",
                padding: "4px",
                background: "#fafbfc",
                borderRadius: 8,
              }}>
                {!currentProject?.subprojects?.length ? (
                  <div style={{ color: "#bbb", fontSize: 14, padding: "12px 16px", textAlign: "center" }}>暂无分项工程</div>
                ) : (
                  currentProject.subprojects.map((tunnel) => (
                    <div
                      key={tunnel.id}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 6,
                        marginBottom: 4,
                        cursor: "pointer",
                        fontSize: 14,
                        color: selectedTunnel === tunnel.id ? "#357abd" : "#444",
                        background: selectedTunnel === tunnel.id ? "#e3edfa" : "transparent",
                        fontWeight: selectedTunnel === tunnel.id ? 600 : 400,
                        transition: "all 0.15s",
                      }}
                      onClick={() => {
                        setSelectedTunnel(tunnel.id)
                        setSelectedWorkArea(null)
                      }}
                      onMouseEnter={(e) => {
                        if (selectedTunnel !== tunnel.id) {
                          e.currentTarget.style.background = "#f3f7fd"
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedTunnel !== tunnel.id) {
                          e.currentTarget.style.background = "transparent"
                        }
                      }}
                    >
                      {tunnel.name}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div style={{
            padding: "14px 24px",
            background: step3Active && !step3Done ? "#fafcff" : "transparent",
            opacity: step3Active ? 1 : 0.45,
            pointerEvents: step3Active ? "auto" : "none",
            transition: "all 0.2s",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: step3Done ? 6 : 10 }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    background: step3Done ? "rgba(74,144,226,0.1)" : "rgba(74,144,226,0.15)",
                    color: step3Done ? "#4a90e2" : "#4a90e2",
                    fontSize: 12,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 8,
                  }}
                >
                  3
                </div>
                <span style={{ fontSize: 14, fontWeight: 600, color: "#333" }}>选择工区</span>
              </div>
              {step3Done && (
                <div style={{
                  fontSize: 13,
                  color: "#357abd",
                  background: "#e8f0fa",
                  padding: "3px 10px",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontWeight: 500,
                }}
                  onClick={() => setSelectedWorkArea(null)}
                >
                  重新选择
                </div>
              )}
            </div>
            {step3Done ? (
              <div style={{
                padding: "10px 14px",
                background: "linear-gradient(90deg, #e3edfa 0%, #eef5ff 100%)",
                borderRadius: 6,
                fontSize: 14,
                color: "#357abd",
                fontWeight: 500,
                borderLeft: "3px solid #4a90e2",
              }}>
                {currentWorkArea?.name}
              </div>
            ) : !step3Active ? (
              <div style={{
                padding: "14px",
                background: "#fafafa",
                borderRadius: 6,
                fontSize: 13,
                color: "#bbb",
                textAlign: "center",
                border: "1px dashed #e5e5e5",
              }}>
                ↑ 请先完成上一步：选择分项工程
              </div>
            ) : (
              <div style={{
                maxHeight: 160,
                overflowY: "auto",
                padding: "4px",
                background: "#fafbfc",
                borderRadius: 8,
              }}>
                {!currentTunnel?.work_areas?.length ? (
                  <div style={{ color: "#bbb", fontSize: 14, padding: "12px 16px", textAlign: "center" }}>暂无工区</div>
                ) : (
                  currentTunnel.work_areas.map((workArea) => (
                    <div
                      key={workArea.id}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 6,
                        marginBottom: 4,
                        cursor: "pointer",
                        fontSize: 14,
                        color: selectedWorkArea === workArea.id ? "#357abd" : "#444",
                        background: selectedWorkArea === workArea.id ? "#e3edfa" : "transparent",
                        fontWeight: selectedWorkArea === workArea.id ? 600 : 400,
                        transition: "all 0.15s",
                      }}
                      onClick={() => setSelectedWorkArea(workArea.id)}
                      onMouseEnter={(e) => {
                        if (selectedWorkArea !== workArea.id) {
                          e.currentTarget.style.background = "#f3f7fd"
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedWorkArea !== workArea.id) {
                          e.currentTarget.style.background = "transparent"
                        }
                      }}
                    >
                      {workArea.name}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div style={{
          padding: "16px 24px",
          background: "#fafbfc",
          borderTop: "1px solid #eef2f7",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}>
          <div style={{ fontSize: 12, color: "#888" }}>
            {isSelectionComplete ? (
              <span style={{ color: "#4a90e2", fontWeight: 500 }}>✓ 已完成选择，可进行下一步</span>
            ) : (
              <span>请按步骤完成以上选择</span>
            )}
          </div>
          <button
            style={{
              padding: "9px 28px",
              fontSize: 14,
              borderRadius: 8,
              background: isSelectionComplete ? "linear-gradient(90deg, #4a90e2 0%, #7a2de7 100%)" : "#d9d9d9",
              color: "#fff",
              fontWeight: 600,
              border: "none",
              cursor: isSelectionComplete ? "pointer" : "not-allowed",
              boxShadow: isSelectionComplete ? "0 3px 10px rgba(74,144,226,0.3)" : "none",
              transition: "all 0.2s",
            }}
            disabled={!isSelectionComplete}
            onClick={() => setShowInputModal(true)}
            onMouseEnter={(e) => {
              if (isSelectionComplete) {
                e.currentTarget.style.transform = "translateY(-1px)"
                e.currentTarget.style.boxShadow = "0 5px 14px rgba(74,144,226,0.4)"
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)"
              e.currentTarget.style.boxShadow = isSelectionComplete ? "0 3px 10px rgba(74,144,226,0.3)" : "none"
            }}
          >
            下一步：输入桩号
          </button>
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
