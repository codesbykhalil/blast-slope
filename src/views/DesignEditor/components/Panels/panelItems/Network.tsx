import React, { useState, useCallback, useEffect, useRef } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import { getDetonationNetworkApiUrl } from "~/utils/apiConfig"
import eventBus from "~/utils/eventBus"
import { usePanelStore } from "~/store/panelStore"
import { useNetworkStore } from "~/store/networkStore"
import NetworkLegend from "~/views/DesignEditor/components/Canvas/NetworkLegend"
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle,
  auxiliaryButtonStyle,
  auxiliaryButtonTextStyle,
  auxiliaryDisabledStyle
} from "~/styles/buttonStyles"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  successBoxStyle,
  errorBoxStyle,
  labelStyle,
  dataStyle
} from "~/styles/typographyStyles"
import {
  tableContainerStyle,
  tableStyle,
  tableHeaderStyle,
  tableCellStyle,
  tableInputStyle
} from "~/styles/tableStyles"

// 常量定义
const SIDEBAR_ICON_WIDTH = 60
const SIDEBAR_PANEL_WIDTH = 364
const SIDEBAR_WIDTH = SIDEBAR_ICON_WIDTH + SIDEBAR_PANEL_WIDTH
const NAVBAR_HEIGHT = 56

interface DetonationHole {
  hole_index: number
  coordinates: [number, number] | [number, number, number]
  detonation_sequence: number
}

interface DetonationSequence {
  sequence: number
  row_index: number
  holes: DetonationHole[]
  detonation_time?: number
}

export default function Network() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isProcessing, setIsProcessing] = useState(false)
  const [hasModified, setHasModified] = useState(false) // 跟踪表格是否被修改
  const [editingTimes, setEditingTimes] = useState<Record<number, string>>({})
  const [hasHolesData, setHasHolesData] = useState(false) // 跟踪是否有布孔数据
  const canvasRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  
  // 使用Zustand store持久化起爆网络数据
  const result = useNetworkStore(state => state.result)
  const setResult = useNetworkStore(state => state.setResult)
  const networkData = useNetworkStore(state => state.networkData)
  const setNetworkData = useNetworkStore(state => state.setNetworkData)
  const detonationSequences = useNetworkStore(state => state.detonationSequences)
  const setDetonationSequences = useNetworkStore(state => state.setDetonationSequences)
  const detonationMode = useNetworkStore(state => state.detonationMode)
  const setDetonationMode = useNetworkStore(state => state.setDetonationMode)

  // 使用全局状态管理弹窗显示
  const showOrderChart = usePanelStore(state => state.networkOrderChart)
  const setShowOrderChart = usePanelStore(state => state.setNetworkOrderChart)

  // 检查是否有布孔数据
  useEffect(() => {
    const checkHolesData = () => {
      const holesDataStr = sessionStorage.getItem('holes_data')
      if (holesDataStr) {
        try {
          const holesData = JSON.parse(holesDataStr)
          const hasData = holesData.timestamp && holesData.all_holes && holesData.all_holes.length > 0
          setHasHolesData(hasData)
        } catch {
          setHasHolesData(false)
        }
      } else {
        setHasHolesData(false)
      }
    }
    
    // 初始检查
    checkHolesData()
    
    // 监听 storage 事件（跨标签页同步）
    window.addEventListener('storage', checkHolesData)
    
    // 定期检查（因为同一标签页内的 sessionStorage 变化不会触发 storage 事件）
    const interval = setInterval(checkHolesData, 1000)
    
    return () => {
      window.removeEventListener('storage', checkHolesData)
      clearInterval(interval)
    }
  }, [])

  // 组件挂载时检查是否有模型，如果没有模型则清除起爆网络数据
  useEffect(() => {
    // 检查是否有模型文件名（表示已加载模型）
    const hasModel = sessionStorage.getItem('currentModelFileName')
    if (!hasModel) {
      console.log("[Network] 页面加载时未检测到模型，清除起爆网络数据")
      setResult(null)
      setNetworkData(null)
      setDetonationSequences([])
      setShowOrderChart(false)
      setHasModified(false)
    }
  }, [setResult, setNetworkData, setDetonationSequences, setShowOrderChart])

  // 组件卸载时关闭弹窗
  useEffect(() => {
    return () => {
      setShowOrderChart(false)
    }
  }, [setShowOrderChart])

  // 监听一键清除事件
  useEffect(() => {
    const handleClearAll = () => {
      // 一键清除只清除爆区规划数据，不清除起爆网络数据
      // 起爆网络数据保持不变，因为它依赖于布孔数据
      console.log("[Network] 一键清除触发 - 起爆网络数据保持不变")
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [])

  // 监听模型更新事件，清除起爆网络数据
  useEffect(() => {
    const handleModelUpdate = () => {
      console.log("[Network] 模型更新，清除起爆网络数据")
      setResult(null)
      setIsProcessing(false)
      setNetworkData(null)
      setDetonationSequences([])
      setShowOrderChart(false)
      setHasModified(false)
    }
    const unsubscribe = eventBus.on('modelLoadComplete', handleModelUpdate)
    return () => unsubscribe()
  }, [setResult, setNetworkData, setDetonationSequences, setShowOrderChart])

  // 计算起爆网络
  const handleCalculateNetwork = useCallback(async () => {
    setIsProcessing(true)
    setResult(null)

    try {
      // 检查 sessionStorage 中是否有炮孔数据
      const holesDataStr = sessionStorage.getItem('holes_data')
      if (!holesDataStr) {
        setResult("错误：未找到炮孔数据，请先完成一键布孔")
        return
      }

      let holesData
      try {
        holesData = JSON.parse(holesDataStr)
      } catch (parseError) {
        setResult("错误：炮孔数据格式错误，请重新进行一键布孔")
        sessionStorage.removeItem('holes_data')
        return
      }
      
      // 检查数据时间戳，确保是最新的布孔数据
      const holesTimestamp = holesData.timestamp
      if (!holesTimestamp) {
        setResult("错误：炮孔数据无效（缺少时间戳），请重新进行一键布孔")
        sessionStorage.removeItem('holes_data')
        return
      }
      
      // 检查数据是否完整
      const allHoles = holesData.all_holes
      if (!allHoles || !Array.isArray(allHoles) || allHoles.length === 0) {
        setResult("错误：炮孔数据为空或格式错误，请重新进行一键布孔")
        sessionStorage.removeItem('holes_data')
        return
      }
      
      console.log("[Network] ===== 起爆网络数据读取 =====")
      console.log("[Network] 数据时间戳:", new Date(holesTimestamp).toLocaleString())
      console.log("[Network] all_holes排数:", allHoles.length)

      const totalPoints = allHoles.reduce((sum: number, row: any[]) => sum + row.length, 0)
      console.log("[Network] all_holes总点数:", totalPoints)

      if (totalPoints === 0) {
        setResult("错误：炮孔数据为空，请重新进行一键布孔")
        return
      }

      // 直接使用 all_holes 数据，按排分组发送给后端
      const holes_by_row = allHoles.map((rowHoles: any[], index: number) => ({
        row_index: index + 1,
        num_holes: rowHoles.length,
        holes: rowHoles
      }))

      console.log("[Network] 发送到后端:", holes_by_row.length, "排,", totalPoints, "个点")
      console.log("[Network] ===========================")

      const apiUrl = getDetonationNetworkApiUrl("/design_detonation_network")
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          holes_by_row,
          detonation_mode: detonationMode
        })
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`)
      }

      const data = await response.json()
      console.log("[Network] 后端返回数据:", data)
      
      if (data.success) {
        setNetworkData(data)
      const normalizedSequences: DetonationSequence[] = (data.detonation_sequence || []).map((seq: DetonationSequence) => ({
        ...seq,
        detonation_time:
          typeof seq.detonation_time === "number" && !Number.isNaN(seq.detonation_time)
            ? seq.detonation_time
            : (seq.sequence - 1) * 25
      }))
      setDetonationSequences(normalizedSequences)
      setEditingTimes({})
        setResult(`起爆网络设计成功！共 ${data.total_sequences} 次起爆，${data.total_holes} 个炮孔`)
        setHasModified(false) // 重新计算后重置修改状态
      } else {
        setResult(`起爆网络设计失败: ${data.error || "未知错误"}`)
      }
    } catch (error) {
      console.error("[Network] 起爆网络设计出错:", error)
      setResult(`起爆网络设计出错: ${error instanceof Error ? error.message : "未知错误"}`)
    } finally {
      setIsProcessing(false)
    }
  }, [setResult, setNetworkData, setDetonationSequences, detonationMode])

  // 处理显示/关闭起爆顺序图
  const handleToggleOrderChart = useCallback(() => {
    setShowOrderChart(!showOrderChart)
  }, [showOrderChart, setShowOrderChart])

  // 保存修改后的数据
  const handleSaveModifications = useCallback(() => {
    // 保存到持久化store（detonationSequences本身已是持久化字段）
    setDetonationSequences([...detonationSequences])
    if (networkData) {
      setNetworkData({
        ...networkData,
        detonation_sequence: detonationSequences
      })
    }
    setEditingTimes({})
    setResult("起爆时间修改保存成功！")
    setHasModified(false)
  }, [detonationSequences, networkData, setDetonationSequences, setNetworkData, setResult])

  // 初始化Three.js场景
  useEffect(() => {
    if (!showOrderChart || !canvasRef.current) {
      // 弹窗关闭时清理场景
      if (sceneRef.current) {
        while (sceneRef.current.children.length > 0) {
          const object = sceneRef.current.children[0]
          sceneRef.current.remove(object)
          if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
            if (object.geometry) object.geometry.dispose()
            if (object.material) {
              if (Array.isArray(object.material)) {
                object.material.forEach(m => m.dispose())
              } else {
                object.material.dispose()
              }
            }
          }
        }
      }
      return
    }

    const container = canvasRef.current
    const width = container.clientWidth
    const height = container.clientHeight

    // 创建场景
    const scene = new THREE.Scene()
    scene.background = null
    sceneRef.current = scene

    // 创建正交相机
    const aspect = width / height
    const frustumSize = 100
    const camera = new THREE.OrthographicCamera(
      -frustumSize * aspect / 2,
      frustumSize * aspect / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      1000
    )
    camera.position.set(0, 0, 100)
    camera.lookAt(0, 0, 0)
    cameraRef.current = camera

    // 创建渲染器
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // 创建控制器
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableRotate = false
    controls.enableZoom = true
    controls.enablePan = true
    controls.target.set(0, 0, 0)
    controlsRef.current = controls

    // 渲染循环
    let animationId: number
    const animate = () => {
      animationId = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    // 清理函数
    return () => {
      // 停止动画循环
      if (animationId) {
        cancelAnimationFrame(animationId)
      }
      
      // 清理场景中的所有对象
      if (scene) {
        while (scene.children.length > 0) {
          const object = scene.children[0]
          scene.remove(object)
          if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
            if (object.geometry) object.geometry.dispose()
            if (object.material) {
              if (Array.isArray(object.material)) {
                object.material.forEach(m => m.dispose())
              } else {
                object.material.dispose()
              }
            }
          }
        }
      }
      
      // 清理渲染器
      if (renderer && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
        renderer.dispose()
        renderer.forceContextLoss()
      }
      
      // 清理控制器
      if (controls) {
        controls.dispose()
      }
      
      // 清空引用
      sceneRef.current = null
      rendererRef.current = null
      cameraRef.current = null
      controlsRef.current = null
    }
  }, [showOrderChart])

  // 绘制起爆顺序图
  useEffect(() => {
    if (!showOrderChart || !sceneRef.current || !detonationSequences.length) return

    const scene = sceneRef.current

    // 清除之前的对象（正确释放资源）
    const objectsToRemove = [...scene.children]
    objectsToRemove.forEach(object => {
      scene.remove(object)
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        if (object.geometry) object.geometry.dispose()
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(m => m.dispose())
          } else {
            object.material.dispose()
          }
        }
      }
    })

    console.log("[Network] 开始绘制起爆顺序图")

    // 收集所有炮孔坐标
    const allHoles: Array<{ x: number; y: number; sequence: number; holeIndex: number }> = []
    detonationSequences.forEach(seq => {
      seq.holes.forEach(hole => {
        allHoles.push({
          x: hole.coordinates[0],
          y: hole.coordinates[1],
          sequence: seq.sequence,
          holeIndex: hole.hole_index
        })
      })
    })

    if (allHoles.length === 0) return

    // 计算边界
    const xCoords = allHoles.map(h => h.x)
    const yCoords = allHoles.map(h => h.y)
    const minX = Math.min(...xCoords)
    const maxX = Math.max(...xCoords)
    const minY = Math.min(...yCoords)
    const maxY = Math.max(...yCoords)

    const centerX = (minX + maxX) / 2
    const centerY = (minY + maxY) / 2
    const rangeX = maxX - minX
    const rangeY = maxY - minY

    // 调整相机视野，使内容居中显示
    if (cameraRef.current && controlsRef.current) {
      const frustumSize = Math.max(rangeX, rangeY) * 1.2
      const aspect = canvasRef.current!.clientWidth / canvasRef.current!.clientHeight
      cameraRef.current.left = -frustumSize * aspect / 2
      cameraRef.current.right = frustumSize * aspect / 2
      cameraRef.current.top = frustumSize / 2
      cameraRef.current.bottom = -frustumSize / 2
      cameraRef.current.updateProjectionMatrix()
      
      // 设置相机和控制器的目标为数据中心
      cameraRef.current.position.set(centerX, centerY, 100)
      controlsRef.current.target.set(centerX, centerY, 0)
      controlsRef.current.update()
    }

    // 获取爆区轮廓数据
    let blastAreaOutline: Array<{ x: number; y: number }> = []
    try {
      const holesDataStr = sessionStorage.getItem('holes_data')
      if (holesDataStr) {
        const holesData = JSON.parse(holesDataStr)
        if (holesData.vertices && Array.isArray(holesData.vertices)) {
          blastAreaOutline = holesData.vertices.map((v: any) => ({
            x: Array.isArray(v) ? v[0] : v.x,
            y: Array.isArray(v) ? v[1] : v.y
          }))
        }
      }
    } catch (error) {
      console.error('[Network] 读取爆区轮廓数据失败:', error)
    }

    // 绘制爆区轮廓线
    if (blastAreaOutline.length > 0) {
      const points = blastAreaOutline.map(p => new THREE.Vector3(p.x, p.y, 0))
      points.push(points[0]) // 闭合
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
      const material = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 })
      const line = new THREE.Line(geometry, material)
      scene.add(line)
    }

    // 颜色映射函数
    const getSequenceColor = (sequence: number): number => {
      const colors = [
        0xef4444, 0xf97316, 0xf59e0b, 0xeab308, 0x84cc16,
        0x22c55e, 0x10b981, 0x14b8a6, 0x06b6d4, 0x0ea5e9,
        0x3b82f6, 0x6366f1, 0x8b5cf6, 0xa855f7, 0xd946ef
      ]
      return colors[(sequence - 1) % colors.length]
    }

    // 圆环半径（增大尺寸）
    const ringRadius = rangeX * 0.018

    // 按起爆顺序分组炮孔
    const holesBySequence = new Map<number, Array<{ x: number; y: number; holeIndex: number }>>()
    allHoles.forEach(hole => {
      if (!holesBySequence.has(hole.sequence)) {
        holesBySequence.set(hole.sequence, [])
      }
      holesBySequence.get(hole.sequence)!.push({ x: hole.x, y: hole.y, holeIndex: hole.holeIndex })
    })

    // 绘制每个起爆段的连接线
    holesBySequence.forEach((holes, sequence) => {
      if (holes.length < 2) return

      // 按炮孔索引排序，确保连接顺序正确
      const sortedHoles = [...holes].sort((a, b) => a.holeIndex - b.holeIndex)
      
      const color = getSequenceColor(sequence)
      
      // 创建连接线
      for (let i = 0; i < sortedHoles.length - 1; i++) {
        const start = sortedHoles[i]
        const end = sortedHoles[i + 1]
        
        // 计算两点之间的方向向量
        const dx = end.x - start.x
        const dy = end.y - start.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        
        if (distance < ringRadius * 2.5) continue // 如果两点太近，不绘制连接线
        
        // 归一化方向向量
        const dirX = dx / distance
        const dirY = dy / distance
        
        // 计算线段的起点和终点（从圆环边缘开始和结束）
        const startX = start.x + dirX * ringRadius
        const startY = start.y + dirY * ringRadius
        const endX = end.x - dirX * ringRadius
        const endY = end.y - dirY * ringRadius
        
        // 绘制连接线
        const points = [
          new THREE.Vector3(startX, startY, -0.1),
          new THREE.Vector3(endX, endY, -0.1)
        ]
        const lineGeometry = new THREE.BufferGeometry().setFromPoints(points)
        const lineMaterial = new THREE.LineBasicMaterial({ color, linewidth: 2 })
        const line = new THREE.Line(lineGeometry, lineMaterial)
        scene.add(line)
      }
    })

    // 绘制炮孔（空心圆环 + 序号）
    allHoles.forEach(hole => {
      const color = getSequenceColor(hole.sequence)
      
      // 绘制空心圆环
      const ringGeometry = new THREE.RingGeometry(
        ringRadius * 0.75,
        ringRadius,
        32
      )
      const ringMaterial = new THREE.MeshBasicMaterial({ 
        color,
        side: THREE.DoubleSide
      })
      const ring = new THREE.Mesh(ringGeometry, ringMaterial)
      ring.position.set(hole.x, hole.y, 0)
      scene.add(ring)

      // 创建文字纹理（起爆序号）
      const canvas = document.createElement('canvas')
      const size = 128
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')!
      
      context.fillStyle = '#000000'
      context.font = 'bold 80px Arial'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(hole.sequence.toString(), size / 2, size / 2)
      
      const texture = new THREE.CanvasTexture(canvas)
      const textMaterial = new THREE.SpriteMaterial({ map: texture })
      const sprite = new THREE.Sprite(textMaterial)
      sprite.scale.set(ringRadius * 1.5, ringRadius * 1.5, 1)
      sprite.position.set(hole.x, hole.y, 0.2)
      scene.add(sprite)
    })

    console.log("[Network] 起爆顺序图绘制完成，共", allHoles.length, "个炮孔")

  }, [showOrderChart, detonationSequences])

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block
        $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.4rem 1.5rem 0.6rem",
        }}
      >
        <Block $style={{ ...panelTitleContainerStyle, paddingBottom: "7px" }}>
          <span style={panelTitleNumberStyle}>10</span>
          <span style={panelTitleStyle}>起爆网络设计</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <Block padding="0 1.5rem">
          {/* 起爆方式标题 */}
          <Block marginBottom="0.5rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>起爆方式</span>
            </Block>
          </Block>

          {/* 起爆方式选择 - 复用一键布孔切换滑块样式 */}
          <Block marginBottom="1rem">
            <Block
              $style={{
                position: "relative",
                display: "flex",
                backgroundColor: "#ffffff",
                borderRadius: "18px",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
                padding: "2px",
                overflow: "hidden"
              }}
            >
              <Block
                $style={{
                  position: "absolute",
                  top: "2px",
                  left:
                    detonationMode === "row"
                      ? "2px"
                      : detonationMode === "v"
                        ? "calc(33.333% + 1px)"
                        : "calc(66.666% + 1px)",
                  width: "calc(33.333% - 3px)",
                  height: "calc(100% - 4px)",
                  backgroundColor: "#2855fc",
                  borderRadius: "18px",
                  transition: "left 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  zIndex: 0,
                  pointerEvents: "none"
                }}
              />
              <Block
                $style={{
                  flex: 1,
                  padding: "8px 0",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "color 0.2s ease, font-weight 0.2s ease",
                  borderRadius: "18px",
                  color: detonationMode === "row" ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: detonationMode === "row" ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: detonationMode === "row" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => setDetonationMode("row")}
              >
                排间起爆
              </Block>
              <Block
                $style={{
                  flex: 1,
                  padding: "8px 0",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "color 0.2s ease, font-weight 0.2s ease",
                  borderRadius: "18px",
                  color: detonationMode === "v" ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: detonationMode === "v" ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: detonationMode === "v" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => setDetonationMode("v")}
              >
                V型起爆
              </Block>
              <Block
                $style={{
                  flex: 1,
                  padding: "8px 0",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "color 0.2s ease, font-weight 0.2s ease",
                  borderRadius: "18px",
                  color: detonationMode === "wave" ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: detonationMode === "wave" ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: detonationMode === "wave" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => setDetonationMode("wave")}
              >
                波浪起爆
              </Block>
            </Block>
          </Block>

          {/* 计算按钮 - 根据是否有布孔数据决定状态 */}
          <div
            className={css(hasHolesData && !isProcessing ? primaryButtonStyle : primaryDisabledStyle)}
            onClick={hasHolesData && !isProcessing ? handleCalculateNetwork : undefined}
            style={{ cursor: hasHolesData && !isProcessing ? "pointer" : "not-allowed" }}
          >
            <div style={hasHolesData && !isProcessing ? primaryButtonTextStyle : disabledTextStyle}>
              {isProcessing ? "计算中..." : "计算起爆网络"}
            </div>
          </div>

          {/* 显示起爆顺序图按钮 */}
          <div
            className={css(!networkData ? auxiliaryDisabledStyle : auxiliaryButtonStyle)}
            onClick={networkData ? handleToggleOrderChart : undefined}
            style={{ marginTop: "0.5rem", cursor: !networkData ? "not-allowed" : "pointer" }}
          >
            <div style={!networkData ? disabledTextStyle : auxiliaryButtonTextStyle}>
              {showOrderChart ? '关闭起爆顺序图' : '显示起爆顺序图'}
            </div>
          </div>

          {/* 起爆网络信息 - 固定显示 */}
          <Block marginTop="1rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>起爆网络信息</span>
            </Block>
            
            {networkData ? (
              <>
                <Block $style={{ ...dataStyle, marginBottom: "4px" }}>
                  总起爆次数: {networkData.total_sequences} 次
                </Block>
                <Block $style={{ ...dataStyle, marginBottom: "8px" }}>
                  总炮孔数: {networkData.total_holes} 个
                </Block>
              </>
            ) : (
              <Block $style={{ ...labelStyle, color: "#999", marginTop: "8px" }}>
                请先计算起爆网络
              </Block>
            )}
          </Block>

          {/* 起爆顺序表 - 固定显示 */}
          <Block marginTop="1rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>起爆顺序</span>
            </Block>
            
            <div style={tableContainerStyle}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>起爆序号</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>排号</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>炮孔数</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>起爆时间(ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {detonationSequences.length > 0 ? (
                    detonationSequences.map((seq) => (
                      <tr key={seq.sequence}>
                        <td style={{ ...tableCellStyle, width: "25%" }}>{seq.sequence}</td>
                        <td style={{ ...tableCellStyle, width: "25%" }}>第{seq.row_index}排</td>
                        <td style={{ ...tableCellStyle, width: "25%" }}>{seq.holes.length}</td>
                        <td style={{ ...tableCellStyle, width: "25%" }}>
                          <input
                            type="number"
                            value={
                              editingTimes[seq.sequence] ??
                              (typeof seq.detonation_time === "number"
                                ? String(seq.detonation_time)
                                : String((seq.sequence - 1) * 25))
                            }
                            onChange={(e) => {
                              const rawText = e.target.value
                              setEditingTimes((prev) => ({ ...prev, [seq.sequence]: rawText }))
                              if (rawText.trim() === "") {
                                setHasModified(true)
                                return
                              }
                              const raw = Number(rawText)
                              if (!Number.isFinite(raw)) {
                                return
                              }
                              const next = Math.max(0, raw)
                              setDetonationSequences(
                                detonationSequences.map((item) =>
                                  item.sequence === seq.sequence
                                    ? { ...item, detonation_time: next }
                                    : item
                                )
                              )
                              setHasModified(true)
                            }}
                            onBlur={() => {
                              setEditingTimes((prev) => {
                                const draft = prev[seq.sequence]
                                if (typeof draft === "undefined") return prev
                                const nextState = { ...prev }
                                delete nextState[seq.sequence]
                                return nextState
                              })
                            }}
                            className={css({
                              ...tableInputStyle,
                              width: "100%",
                              boxSizing: "border-box",
                              minWidth: 0,
                              MozAppearance: "textfield",
                              "::-webkit-outer-spin-button": {
                                WebkitAppearance: "none",
                                margin: 0
                              },
                              "::-webkit-inner-spin-button": {
                                WebkitAppearance: "none",
                                margin: 0
                              }
                            })}
                          />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <>
                      <tr>
                        <td colSpan={4} style={{ ...tableCellStyle, textAlign: "center", borderBottom: "none", padding: "8px" }}>
                          &nbsp;
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} style={{ 
                          ...tableCellStyle, 
                          textAlign: "center", 
                          borderBottom: "none",
                          color: "#999",
                          fontSize: "12px",
                          padding: "8px"
                        }}>
                          请先计算起爆网络
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} style={{ ...tableCellStyle, textAlign: "center", borderBottom: "none", padding: "8px" }}>
                          &nbsp;
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} style={{ ...tableCellStyle, textAlign: "center", padding: "8px" }}>
                          &nbsp;
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </Block>

          {/* 保存按钮 - 放在最下方 */}
          {networkData && (
            <div
              className={css(hasModified ? primaryButtonStyle : primaryDisabledStyle)}
              onClick={hasModified ? handleSaveModifications : undefined}
              style={{ 
                marginTop: "1rem",
                cursor: hasModified ? "pointer" : "not-allowed"
              }}
            >
              <div style={hasModified ? primaryButtonTextStyle : disabledTextStyle}>
                手动修改后请点击保存
              </div>
            </div>
          )}

          {result && (
            <Block marginTop="1rem" $style={result.includes("成功") ? successBoxStyle : errorBoxStyle}>
              {result}
            </Block>
          )}
        </Block>
      </Scrollable>

      {/* 起爆顺序图弹窗 - 单层毛玻璃 */}
      <div
        style={{
          position: 'fixed',
          top: `${NAVBAR_HEIGHT}px`,
          left: `${SIDEBAR_WIDTH}px`,
          width: `calc(100% - ${SIDEBAR_WIDTH}px)`,
          height: `calc(100vh - ${NAVBAR_HEIGHT}px)`,
          background: 'rgba(250,250,250,0.95)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          zIndex: 2000,
          boxShadow: '2px 0 20px rgba(0,0,0,0.1)',
          transition: 'all 0.3s cubic-bezier(.4,0,.2,1)',
          display: 'flex',
          flexDirection: 'column',
          padding: "20px",
          visibility: showOrderChart ? 'visible' : 'hidden',
          opacity: showOrderChart ? 1 : 0,
          clipPath: showOrderChart ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)'
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 600, color: "#333" }}>起爆顺序图</h2>
          <button 
            onClick={() => setShowOrderChart(false)}
            style={{
              background: "none",
              border: "none",
              fontSize: "20px",
              cursor: "pointer",
              color: "#666",
              padding: "5px"
            }}
          >
            ×
          </button>
        </div>
        
        <div
          ref={canvasRef}
          style={{ 
            flex: 1,
            width: '100%',
            height: '100%',
            borderRadius: '8px',
            position: 'relative'
          }}
        >
          {/* 图例区域 */}
          {showOrderChart && detonationSequences.length > 0 && (
            <NetworkLegend detonationSequences={detonationSequences} />
          )}
        </div>
      </div>
    </Block>
  )
}
