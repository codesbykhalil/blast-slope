import React, { useRef, useEffect } from "react"
import { mockCreateProjectApi } from "~/api/mockCreateProject"
import { Project, Tunnel, WorkArea, StakeNumber } from "~/api/createProject"

// 桩号选择弹窗组件
const StakeNumberModal: React.FC<{
  visible: boolean
  onClose: () => void
  onConfirm: (stakeNumber: string) => void
  stakeNumbers: StakeNumber[]
  projectName: string
  tunnelName: string
  workAreaName: string
}> = ({ visible, onClose, onConfirm, stakeNumbers, projectName, tunnelName, workAreaName }) => {
  const [selectedStakeNumber, setSelectedStakeNumber] = React.useState<string | null>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  // 点击外部关闭弹窗
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose()
      }
    }
    if (visible) {
      document.addEventListener("mousedown", handleClickOutside)
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [visible, onClose])

  if (!visible) return null

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: "rgba(0, 0, 0, 0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 3000,
    }}>
      <div
        ref={modalRef}
        style={{
          background: "#fff",
          borderRadius: 12,
          padding: "24px",
          minWidth: 400,
          maxWidth: 500,
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)",
        }}
      >
        <div style={{ 
          fontSize: 18, 
          fontWeight: 600, 
          marginBottom: 8,
          color: "#333"
        }}>
          选择桩号
        </div>
        <div style={{ 
          fontSize: 14, 
          color: "#666", 
          marginBottom: 20,
          lineHeight: 1.5
        }}>
          {projectName} - {tunnelName} - {workAreaName}
        </div>
        
        <div style={{ 
          maxHeight: 300, 
          overflowY: "auto",
          border: "1px solid #e6e6e6",
          borderRadius: 8,
          padding: "12px"
        }}>
          {stakeNumbers.map((stakeNumber) => (
            <div
              key={stakeNumber.id}
              style={{
                padding: "12px 16px",
                borderRadius: 6,
                marginBottom: 8,
                cursor: "pointer",
                fontSize: 14,
                color: selectedStakeNumber === stakeNumber.number ? "#357abd" : "#333",
                background: selectedStakeNumber === stakeNumber.number ? "#e3edfa" : "#f8f9fa",
                fontWeight: selectedStakeNumber === stakeNumber.number ? 600 : 400,
                transition: "all 0.2s",
                border: selectedStakeNumber === stakeNumber.number ? "1px solid #357abd" : "1px solid transparent",
              }}
              onClick={() => setSelectedStakeNumber(stakeNumber.number)}
            >
              {stakeNumber.number}
            </div>
          ))}
        </div>

        <div style={{ 
          marginTop: 24, 
          display: "flex", 
          justifyContent: "flex-end",
          gap: 12
        }}>
          <button
            style={{
              padding: "8px 20px",
              fontSize: 14,
              borderRadius: 6,
              background: "#f5f5f5",
              color: "#666",
              border: "1px solid #ddd",
              cursor: "pointer",
              transition: "background 0.2s",
            }}
            onClick={onClose}
          >
            取消
          </button>
          <button
            style={{
              padding: "8px 20px",
              fontSize: 14,
              borderRadius: 6,
              background: selectedStakeNumber
                ? "linear-gradient(90deg, #4a90e2 0%, #7a2de7 100%)"
                : "#ccc",
              color: "#fff",
              fontWeight: 600,
              border: "none",
              cursor: selectedStakeNumber ? "pointer" : "not-allowed",
              boxShadow: "0 2px 8px rgba(74,144,226,0.10)",
              transition: "background 0.2s",
            }}
            disabled={!selectedStakeNumber}
            onClick={() => {
              if (selectedStakeNumber) {
                onConfirm(selectedStakeNumber)
              }
            }}
          >
            确认
          </button>
        </div>
      </div>
    </div>
  )
}

// 下拉菜单组件
const CreateProjectModel: React.FC<{
  visible: boolean
  onClose: () => void
  onConfirm: (project: string, tunnel: string, workArea: string, stakeNumber: string) => void
  anchorRef: React.RefObject<HTMLDivElement>
}> = ({ visible, onClose, onConfirm, anchorRef }) => {
  const [selectedProject, setSelectedProject] = React.useState<number | null>(null)
  const [selectedTunnel, setSelectedTunnel] = React.useState<number | null>(null)
  const [selectedWorkArea, setSelectedWorkArea] = React.useState<number | null>(null)
  const [showStakeNumberModal, setShowStakeNumberModal] = React.useState(false)
  const [projects, setProjects] = React.useState<Project[]>([])
  const [loading, setLoading] = React.useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // 加载工程数据
  useEffect(() => {
    if (visible) {
      console.log('CreateProjectModel 变为可见，开始加载数据')
      loadProjects()
    }
  }, [visible])

  // 监控projects状态变化
  useEffect(() => {
    console.log('projects状态变化:', projects)
    console.log('当前选中状态 - 工程:', selectedProject, '隧道:', selectedTunnel, '工区:', selectedWorkArea)
  }, [projects, selectedProject, selectedTunnel, selectedWorkArea])

  const loadProjects = async () => {
    setLoading(true)
    try {
      const response = await mockCreateProjectApi.getProjectsWithDetails()
      console.log('API响应:', response)
      if (response.code === 1) {
        setProjects(response.data)
        console.log('设置的项目数据:', response.data)
      }
    } catch (error) {
      console.error('加载工程数据失败:', error)
    } finally {
      setLoading(false)
    }
  }

  // 点击外部关闭下拉菜单
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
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
  }, [visible, onClose, anchorRef])

  // 获取当前选中的隧道对象
  const getCurrentTunnel = () => {
    const project = projects.find(p => p.id === selectedProject)
    return project?.tunnels.find(t => t.id === selectedTunnel)
  }

  // 获取当前选中的工区对象
  const getCurrentWorkArea = () => {
    const tunnel = getCurrentTunnel()
    return tunnel?.work_areas.find(w => w.id === selectedWorkArea)
  }

  // 获取当前选中的项目名称
  const getCurrentProjectName = () => {
    const project = projects.find(p => p.id === selectedProject)
    return project?.name || ""
  }

  // 获取当前选中的隧道名称
  const getCurrentTunnelName = () => {
    const tunnel = getCurrentTunnel()
    return tunnel?.name || ""
  }

  // 获取当前选中的工区名称
  const getCurrentWorkAreaName = () => {
    const workArea = getCurrentWorkArea()
    return workArea?.name || ""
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
          minWidth: 480,
        background: "#fff",
        borderRadius: 10,
        boxShadow: "0 4px 24px rgba(74,144,226,0.18)",
        display: "flex",
        padding: 0,
      }}
    >
      {/* 左侧工程列表 */}
      <div style={{
        borderRight: "1px solid #e6e6e6",
        padding: "18px 0 18px 18px",
        minWidth: 120,
        background: "#f6faff",
      }}>
        <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 12 }}>选择工程</div>
        {/* 调试信息 */}
        <div style={{ fontSize: 12, color: "#999", marginBottom: 8, padding: "0 16px" }}>
          数据状态: {loading ? '加载中' : `已加载 ${projects.length} 个工程`}
        </div>
          {loading ? (
            <div style={{ color: "#666", fontSize: 14, padding: "8px 16px" }}>加载中...</div>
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
              transition: "background 0.2s",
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
      </div>

        {/* 中间隧道列表 */}
      <div style={{
          borderRight: "1px solid #e6e6e6",
        padding: "18px 18px 18px 18px",
        minWidth: 140,
        background: "#fff",
      }}>
        <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 12 }}>选择隧道</div>
        {/* 调试信息 */}
        <div style={{ fontSize: 12, color: "#999", marginBottom: 8, padding: "0 16px" }}>
          选中工程: {selectedProject ? `ID: ${selectedProject}` : '未选择'} | 
          隧道数量: {selectedProject ? projects.find(p => p.id === selectedProject)?.tunnels.length || 0 : 0}
        </div>
          {!selectedProject && (
          <div style={{ color: "#bbb", marginTop: 10 }}>请先选择工程</div>
        )}
          {selectedProject && projects.find(p => p.id === selectedProject)?.tunnels.length === 0 && (
            <div style={{ color: "#bbb", marginTop: 10 }}>该工程暂无隧道</div>
          )}
          {selectedProject && projects.find(p => p.id === selectedProject)?.tunnels.map((tunnel) => (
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
                transition: "background 0.2s",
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

        {/* 右侧工区列表 */}
        <div style={{
          padding: "18px 18px 18px 18px",
          minWidth: 140,
          background: "#fff",
        }}>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 12 }}>选择工区</div>
          {/* 调试信息 */}
          <div style={{ fontSize: 12, color: "#999", marginBottom: 8, padding: "0 16px" }}>
            选中隧道: {selectedTunnel ? `ID: ${selectedTunnel}` : '未选择'} | 
            工区数量: {selectedTunnel ? getCurrentTunnel()?.work_areas.length || 0 : 0}
          </div>
          {!selectedTunnel && (
            <div style={{ color: "#bbb", marginTop: 10 }}>请先选择隧道</div>
          )}
          {selectedTunnel && getCurrentTunnel()?.work_areas.length === 0 && (
            <div style={{ color: "#bbb", marginTop: 10 }}>该隧道暂无工区</div>
          )}
          {selectedTunnel && getCurrentTunnel()?.work_areas.map((workArea) => (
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
              transition: "background 0.2s",
            }}
              onClick={() => setSelectedWorkArea(workArea.id)}
          >
              {workArea.name}
          </div>
        ))}
          
        {/* 确认按钮 */}
        <div style={{ marginTop: 18, textAlign: "right" }}>
          <button
            style={{
              padding: "6px 24px",
              fontSize: 14,
              borderRadius: 6,
                background: selectedProject && selectedTunnel && selectedWorkArea
                ? "linear-gradient(90deg, #4a90e2 0%, #7a2de7 100%)"
                : "#ccc",
              color: "#fff",
              fontWeight: 600,
              border: "none",
                cursor: selectedProject && selectedTunnel && selectedWorkArea ? "pointer" : "not-allowed",
              boxShadow: "0 2px 8px rgba(74,144,226,0.10)",
              transition: "background 0.2s",
            }}
              disabled={!selectedProject || !selectedTunnel || !selectedWorkArea}
            onClick={() => {
                if (selectedProject && selectedTunnel && selectedWorkArea) {
                  setShowStakeNumberModal(true)
              }
            }}
          >
            确认
          </button>
        </div>
      </div>
    </div>

      {/* 桩号选择弹窗 */}
      <StakeNumberModal
        visible={showStakeNumberModal}
        onClose={() => setShowStakeNumberModal(false)}
        onConfirm={(stakeNumber) => {
          onConfirm(
            getCurrentProjectName(),
            getCurrentTunnelName(),
            getCurrentWorkAreaName(),
            stakeNumber
          )
          setShowStakeNumberModal(false)
        }}
        stakeNumbers={getCurrentWorkArea()?.stake_numbers || []}
        projectName={getCurrentProjectName()}
        tunnelName={getCurrentTunnelName()}
        workAreaName={getCurrentWorkAreaName()}
      />
    </>
  )
}

export default CreateProjectModel