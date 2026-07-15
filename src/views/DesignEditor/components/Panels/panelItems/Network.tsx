import React, { useState, useCallback, useEffect, useRef } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import { Input, SIZE } from "baseui/input"
import { Select } from "baseui/select"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import eventBus from "~/utils/eventBus"
import { usePanelStore } from "~/store/panelStore"
import { useNetworkStore } from "~/store/networkStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import NetworkLegend from "~/views/DesignEditor/components/Canvas/NetworkLegend"
import {
  computeBlastBoundaryConfigSignature,
  getSortedTopUpperForBoundary,
} from "~/utils/slopeLayoutBoundary"
import {
  postDetonationNetwork,
  type DetonationAlgorithm,
  type DetonationNetworkHole,
  type DetonationNetworkInitiation,
} from "~/utils/detonationNetworkClient"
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
import {
  propertyInputOverrides,
  propertyLabelStyle,
  propertyPanelStyle,
  propertyRowStyle,
  propertyToggleStyle,
} from "~/styles/paramInputStyles"
import { sidebarSelectOverrides } from "~/styles/selectStyles"
const SIDEBAR_ICON_WIDTH = 60
const SIDEBAR_PANEL_WIDTH = 364
const SIDEBAR_WIDTH = SIDEBAR_ICON_WIDTH + SIDEBAR_PANEL_WIDTH
const NAVBAR_HEIGHT = 56

interface SelectOption {
  label: string
  id: FrontendDetonationMode
}

type FrontendDetonationMode =
  | "inter_row"
  | "odd_even"
  | "hole_by_hole"
  | "v_shaped"
  | "diagonal"
  | "wave"

interface AutoHolePersistedHole {
  index?: number
  collar?: { x?: number; y?: number; z?: number }
  bottom?: { x?: number; y?: number; z?: number }
  rowIndex?: number
  displayRow?: number
  colInRow?: number
}

function toFiniteNumber(value: unknown, fallback = 0) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function readCurrentBoundarySignature(): string | null {
  const state = useBlastAreaStore.getState()
  const sorted = getSortedTopUpperForBoundary({
    blastBoundaryLoopSlopeTopPoints: state.blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints: state.blastBoundaryLoopUpperBoundaryPoints,
    coordTableData: state.coordTableData,
    upperBoundaryData: state.upperBoundaryData,
  })
  if (!sorted) return null
  return computeBlastBoundaryConfigSignature(
    sorted.sortedTop.map((point) => ({ x: point.x, y: point.y })),
    sorted.sortedUpper.map((point) => ({ x: point.x, y: point.y }))
  )
}

function readAutoHoleNetworkPayload(): {
  holes: DetonationNetworkHole[]
} | null {
  const saved = localStorage.getItem("slope-auto-holes")
  if (!saved) return null

  const parsed = JSON.parse(saved)
  const currentBoundarySignature = readCurrentBoundarySignature()
  if (!currentBoundarySignature || parsed?.boundarySignature !== currentBoundarySignature) return null
  const persistedHoles: AutoHolePersistedHole[] = Array.isArray(parsed?.holes) ? parsed.holes : []
  if (persistedHoles.length === 0) return null

  const holes: DetonationNetworkHole[] = persistedHoles.map((hole, index) => {
    const holeIndex = toFiniteNumber(hole.index, index + 1)
    const x = toFiniteNumber(hole.collar?.x)
    const y = toFiniteNumber(hole.collar?.y)
    const z = toFiniteNumber(hole.collar?.z)
    const rawRowIndex = Number(hole.rowIndex)
    const rawDisplayRow = Number(hole.displayRow)
    const rowIndexLooksLikeDisplayRow =
      Number.isFinite(rawRowIndex) &&
      Number.isFinite(rawDisplayRow) &&
      rawRowIndex === rawDisplayRow &&
      rawDisplayRow > 0
    const safeRowIndex = rowIndexLooksLikeDisplayRow
      ? Math.max(0, Math.floor(rawDisplayRow) - 1)
      : Number.isFinite(rawRowIndex)
        ? Math.max(0, Math.floor(rawRowIndex))
        : Number.isFinite(rawDisplayRow)
          ? Math.max(0, Math.floor(rawDisplayRow) - 1)
          : 0
    const safeDisplayRow = Number.isFinite(rawDisplayRow)
      ? Math.max(1, Math.floor(rawDisplayRow))
      : safeRowIndex + 1
    const colInRow = Number.isFinite(Number(hole.colInRow))
      ? Math.max(1, Math.floor(Number(hole.colInRow)))
      : undefined

    return {
      id: holeIndex,
      x1: x,
      y1: y,
      z1: z,
      row_index: safeRowIndex,
      display_row: safeDisplayRow,
      col_in_row: colInRow,
    }
  })

  return { holes }
}

interface BlastAreaBoundaryPoint {
  x: number
  y: number
  boundaryType?: string
}

function getInitiationDisplayRow(initiation: DetonationNetworkInitiation): number | null {
  if (typeof initiation.display_row === "number") return initiation.display_row
  if (typeof initiation.row_index === "number") return initiation.row_index + 1
  return null
}

function getInitiationHoleIndex(initiation: DetonationNetworkInitiation, fallback: number): number {
  const value = initiation.hole_index ?? initiation.col_in_row ?? initiation.id
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

interface BlastAreaBoundaryData {
  points: BlastAreaBoundaryPoint[]
  segmentTypes: string[]
}

function readBlastAreaBoundaryData(): BlastAreaBoundaryData {
  try {
    const persisted = sessionStorage.getItem("blast-area-store-v2")
    if (!persisted) return { points: [], segmentTypes: [] }
    const parsed = JSON.parse(persisted)
    const planeData = parsed?.state?.blastAreaPlaneData
    if (!Array.isArray(planeData?.points)) return { points: [], segmentTypes: [] }
    const points = planeData.points
      .map((point: any) => ({
        x: Number(point.x),
        y: Number(point.y),
        boundaryType: typeof point.boundaryType === "string" ? point.boundaryType : undefined,
      }))
      .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
    const segmentTypes = Array.isArray(planeData.segmentTypes)
      ? planeData.segmentTypes.map((type: unknown) => String(type))
      : []
    return { points, segmentTypes }
  } catch (error) {
    console.error("[Network] 读取爆区轮廓线:", error)
    return { points: [], segmentTypes: [] }
  }
}

function readBlastAreaOutline(): BlastAreaBoundaryPoint[] {
  return readBlastAreaBoundaryData().points
}

function readFreeFacePoints(): number[][] {
  const { points, segmentTypes } = readBlastAreaBoundaryData()
  const pointCount = points.length
  if (pointCount < 2) return []

  const types = points.map((point, index) => segmentTypes[index] ?? point.boundaryType ?? "")
  const freeSegmentCount = types.filter((type) => type === "FREE_FACE").length
  if (freeSegmentCount === 0) return []

  const startIndex = types.findIndex(
    (type, index) => type === "FREE_FACE" && types[(index - 1 + pointCount) % pointCount] !== "FREE_FACE"
  )
  const traversalStart = startIndex >= 0 ? startIndex : 0
  const runs: number[][][] = []
  let currentRun: number[][] = []

  for (let offset = 0; offset < pointCount; offset += 1) {
    const index = (traversalStart + offset) % pointCount
    if (types[index] !== "FREE_FACE") {
      if (currentRun.length > 0) runs.push(currentRun)
      currentRun = []
      continue
    }

    const start = points[index]
    const end = points[(index + 1) % pointCount]
    if (currentRun.length === 0) currentRun.push([start.x, start.y])
    currentRun.push([end.x, end.y])
  }
  if (currentRun.length > 0) runs.push(currentRun)

  return runs.sort((a, b) => b.length - a.length)[0] ?? []
}

interface DetonationParameterState {
  inter_row_delay_ms: string
  sequence_delay_ms: string
  hole_delay_ms: string
  step_delay_ms: string
  center_col_top: string
  axis_hit_ratio: string
  delay_a_ms: string
  delay_b_ms: string
  center_delay_ms: string
  pair_base_delay_ms: string
  merge_same_time: boolean
  col_stride: string
  search_radius: string
  max_span: string
  max_holes_per_row: string
}

const DETONATION_OPTIONS: SelectOption[] = [
  { id: "inter_row", label: "排间顺序起爆" },
  { id: "odd_even", label: "排间奇偶起爆" },
  { id: "hole_by_hole", label: "逐孔蛇形起爆" },
  { id: "v_shaped", label: "V型起爆" },
  { id: "diagonal", label: "对角线起爆" },
  { id: "wave", label: "波浪型起爆" },
]

const MODE_TO_ALGORITHM: Record<FrontendDetonationMode, DetonationAlgorithm> = {
  inter_row: "INTER_ROW_SEQUENTIAL",
  odd_even: "ODD_EVEN_DET",
  hole_by_hole: "HOLE_BY_HOLE",
  v_shaped: "V_SHAPED",
  diagonal: "DIAGONAL",
  wave: "WAVE",
}

const DEFAULT_DETONATION_PARAMS: DetonationParameterState = {
  inter_row_delay_ms: "25",
  sequence_delay_ms: "25",
  hole_delay_ms: "25",
  step_delay_ms: "25",
  center_col_top: "",
  axis_hit_ratio: "28",
  delay_a_ms: "20",
  delay_b_ms: "25",
  center_delay_ms: "0",
  pair_base_delay_ms: "100",
  merge_same_time: false,
  col_stride: "1",
  search_radius: "4.5",
  max_span: "10",
  max_holes_per_row: "12",
}

const preventWheelChange = (event: React.WheelEvent<HTMLInputElement>) => {
  event.currentTarget.blur()
}

function coerceDetonationMode(value: unknown): FrontendDetonationMode {
  if (value === "row" || value === "INTER_ROW_SEQUENTIAL") return "inter_row"
  if (value === "ODD_EVEN_DET") return "odd_even"
  if (value === "HOLE_BY_HOLE") return "hole_by_hole"
  if (value === "v" || value === "V_SHAPED") return "v_shaped"
  if (value === "DIAGONAL") return "diagonal"
  if (value === "wave" || value === "WAVE") return "wave"
  return DETONATION_OPTIONS.some((option) => option.id === value)
    ? value as FrontendDetonationMode
    : "inter_row"
}

function readParamNumber(value: string, fallback: number) {
  if (value.trim() === "") return fallback
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function buildDetonationRequest(
  algorithm: DetonationAlgorithm,
  holes: DetonationNetworkHole[],
  params: DetonationParameterState
): Parameters<typeof postDetonationNetwork>[0] {
  const base = {
    algorithm,
    holes,
  }

  if (algorithm === "INTER_ROW_SEQUENTIAL") {
    return {
      ...base,
      inter_row_delay_ms: readParamNumber(params.inter_row_delay_ms, 25),
    }
  }

  if (algorithm === "ODD_EVEN_DET") {
    return {
      ...base,
      sequence_delay_ms: readParamNumber(params.sequence_delay_ms, 25),
    }
  }

  if (algorithm === "HOLE_BY_HOLE") {
    return {
      ...base,
      hole_delay_ms: readParamNumber(params.hole_delay_ms, 25),
    }
  }

  if (algorithm === "V_SHAPED") {
    return {
      ...base,
      center_col_top: params.center_col_top.trim() === "" ? null : readParamNumber(params.center_col_top, 0),
      axis_hit_ratio: readParamNumber(params.axis_hit_ratio, 28) / 100,
      delay_a_ms: readParamNumber(params.delay_a_ms, 20),
      delay_b_ms: readParamNumber(params.delay_b_ms, 25),
      center_delay_ms: readParamNumber(params.center_delay_ms, 0),
      pair_base_delay_ms: readParamNumber(params.pair_base_delay_ms, 100),
      merge_same_time: params.merge_same_time,
    }
  }

  if (algorithm === "DIAGONAL") {
    return {
      ...base,
      step_delay_ms: readParamNumber(params.step_delay_ms, 25),
      col_stride: Math.max(1, Math.floor(readParamNumber(params.col_stride, 1))),
      search_radius: readParamNumber(params.search_radius, 4.5),
    }
  }

  const freeFacePoints = readFreeFacePoints()
  return {
    ...base,
    free_face_points: freeFacePoints.length > 0 ? freeFacePoints : undefined,
    max_span: readParamNumber(params.max_span, 10),
    max_holes_per_row: Math.max(1, Math.floor(readParamNumber(params.max_holes_per_row, 12))),
    step_delay_ms: readParamNumber(params.step_delay_ms, 25),
  }
}

export default function Network() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isProcessing, setIsProcessing] = useState(false)
  const [hasModified, setHasModified] = useState(false)
  const [editingTimes, setEditingTimes] = useState<Record<string, string>>({})
  const [hasHolesData, setHasHolesData] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const result = useNetworkStore(state => state.result)
  const setResult = useNetworkStore(state => state.setResult)
  const networkData = useNetworkStore(state => state.networkData)
  const setNetworkData = useNetworkStore(state => state.setNetworkData)
  const initiations = useNetworkStore(state => state.initiations)
  const setInitiations = useNetworkStore(state => state.setInitiations)
  const detonationMode = useNetworkStore(state => state.detonationMode)
  const setDetonationMode = useNetworkStore(state => state.setDetonationMode)
  const showOrderChart = usePanelStore(state => state.networkOrderChart)
  const setShowOrderChart = usePanelStore(state => state.setNetworkOrderChart)
  const boundaryConfigSignature = useBlastAreaStore(state => state.boundaryConfigSignature)
  const blastBoundaryLoopSignature = useBlastAreaStore(state => state.blastBoundaryLoopSignature)
  const [networkParams, setNetworkParams] = useState<DetonationParameterState>(DEFAULT_DETONATION_PARAMS)
  const selectedMode = coerceDetonationMode(detonationMode)
  const selectedAlgorithm = MODE_TO_ALGORITHM[selectedMode]
  const renderParamInput = (
    key: keyof DetonationParameterState,
    label: string,
    placeholder: string,
    unit: string
  ) => (
    <Block $style={propertyRowStyle}>
      <span style={propertyLabelStyle}>{label}</span>
      <Input
        value={String(networkParams[key])}
        placeholder={placeholder}
        onChange={(event) => {
          const value = event.currentTarget.value
          setNetworkParams((prev) => ({ ...prev, [key]: value }))
        }}
        onWheel={preventWheelChange}
        size={SIZE.compact}
        type="number"
        endEnhancer={unit}
        overrides={propertyInputOverrides}
      />
    </Block>
  )
  const renderMergeParam = () => (
    <Block $style={propertyRowStyle}>
      <span style={propertyLabelStyle}>合并同一时刻事件</span>
      <input
        type="checkbox"
        checked={networkParams.merge_same_time}
        onChange={(event) => setNetworkParams((prev) => ({ ...prev, merge_same_time: event.target.checked }))}
        className={css(propertyToggleStyle)}
      />
    </Block>
  )
  const renderAlgorithmParams = () => {
    if (selectedMode === "inter_row") {
      return renderParamInput("inter_row_delay_ms", "相邻排起爆时差", "25", "ms")
    }
    if (selectedMode === "odd_even") {
      return renderParamInput("sequence_delay_ms", "相邻起爆序号时差", "25", "ms")
    }
    if (selectedMode === "hole_by_hole") {
      return renderParamInput("hole_delay_ms", "逐孔时差", "25", "ms")
    }
    if (selectedMode === "v_shaped") {
      return (
        <>
          {renderParamInput("center_col_top", "首排中心孔", "自动", "列")}
          {renderParamInput("axis_hit_ratio", "中轴命中阈值比例", "28", "%")}
          {renderParamInput("delay_a_ms", "V型一级延时", "20", "ms")}
          {renderParamInput("delay_b_ms", "V型二级延时", "25", "ms")}
          {renderParamInput("center_delay_ms", "中心孔延时", "0", "ms")}
          {renderParamInput("pair_base_delay_ms", "左右组起始延时", "100", "ms")}
          {renderMergeParam()}
        </>
      )
    }
    if (selectedMode === "diagonal") {
      return (
        <>
          {renderParamInput("step_delay_ms", "沿路径步进时差", "25", "ms")}
          {renderParamInput("col_stride", "对角线步进列跨度", "1", "列")}
          {renderParamInput("search_radius", "对角线追踪搜索半径", "4.5", "m")}
        </>
      )
    }
    return (
      <>
        {renderParamInput("step_delay_ms", "沿路径步进时差", "25", "ms")}
        {renderParamInput("max_span", "波浪连线最大允许跨度", "10", "m")}
        {renderParamInput("max_holes_per_row", "波浪每排最多参与孔数", "12", "个")}
      </>
    )
  }
  useEffect(() => {
    const checkHolesData = () => {
      try {
        const payload = readAutoHoleNetworkPayload()
        setHasHolesData(Boolean(payload && payload.holes.length > 0))
      } catch {
        setHasHolesData(false)
      }
    }
    checkHolesData()
    window.addEventListener('storage', checkHolesData)
    const updateSub = eventBus.on("autoHoleDataUpdated", checkHolesData)
    const clearSub = eventBus.on("clearAllSceneArtifacts", checkHolesData)

    return () => {
      window.removeEventListener('storage', checkHolesData)
      updateSub()
      clearSub()
    }
  }, [blastBoundaryLoopSignature, boundaryConfigSignature])
  useEffect(() => {

    const hasModel = sessionStorage.getItem('currentModelFileName')
    if (!hasModel) {
      setResult(null)
      setNetworkData(null)
      setInitiations([])
      setShowOrderChart(false)
      setHasModified(false)
      setHasHolesData(false)
    }
  }, [setResult, setNetworkData, setInitiations, setShowOrderChart])
  useEffect(() => {
    return () => {
      setShowOrderChart(false)
    }
  }, [setShowOrderChart])
  useEffect(() => {
    const handleClearAll = () => {
      setResult(null)
      setIsProcessing(false)
      setNetworkData(null)
      setInitiations([])
      setShowOrderChart(false)
      setHasModified(false)
      setHasHolesData(false)
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [setResult, setNetworkData, setInitiations, setShowOrderChart])
  useEffect(() => {
    const handleModelUpdate = () => {
      setResult(null)
      setIsProcessing(false)
      setNetworkData(null)
      setInitiations([])
      setShowOrderChart(false)
      setHasModified(false)
    }
    const unsubscribe = eventBus.on('modelLoadComplete', handleModelUpdate)
    return () => unsubscribe()
  }, [setResult, setNetworkData, setInitiations, setShowOrderChart])
  const handleCalculateNetwork = useCallback(async () => {
    setIsProcessing(true)
    setResult(null)
    setNetworkData(null)
    setInitiations([])
    setShowOrderChart(false)
    setHasModified(false)
    setEditingTimes({})

    try {
      const payload = readAutoHoleNetworkPayload()
      if (!payload || payload.holes.length === 0) {
        setResult("错误：无数据，请先进行布孔")
        return
      }

      const data = await postDetonationNetwork(buildDetonationRequest(selectedAlgorithm, payload.holes, networkParams))
      if (data.success) {
        setNetworkData(data)
        setInitiations(data.initiations)
        setEditingTimes({})
        setResult(`起爆网络设计成功: ${data.total_sequences} sequences, ${data.total_holes} holes`)
        setHasModified(false)
      } else {
        setResult(`起爆网络设计失败: ${data.error || "Unknown error"}`)
      }
    } catch (error) {
      console.error("[Network] 起爆网络设计失败:", error)
      setResult(`起爆网络设计失败: ${error instanceof Error ? error.message : "Unknown error"}`)
    } finally {
      setIsProcessing(false)
    }
  }, [
    setResult,
    setNetworkData,
    setInitiations,
    setShowOrderChart,
    selectedAlgorithm,
    networkParams,
  ])
  const handleToggleOrderChart = useCallback(() => {
    setShowOrderChart(!showOrderChart)
  }, [showOrderChart, setShowOrderChart])
  const handleSaveModifications = useCallback(() => {

    setInitiations([...initiations])
    if (networkData) {
      setNetworkData({
        ...networkData,
        initiations
      })
    }
    setEditingTimes({})
    setResult("起爆时间修改保存成功！")
    setHasModified(false)
  }, [initiations, networkData, setInitiations, setNetworkData, setResult])
  useEffect(() => {
    if (!showOrderChart || !canvasRef.current) {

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
    const scene = new THREE.Scene()
    scene.background = null
    sceneRef.current = scene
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
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)
    rendererRef.current = renderer
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableRotate = false
    controls.enableZoom = true
    controls.enablePan = true
    controls.target.set(0, 0, 0)
    controlsRef.current = controls
    let animationId: number
    const animate = () => {
      animationId = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()
    return () => {

      if (animationId) {
        cancelAnimationFrame(animationId)
      }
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
      if (renderer && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
        renderer.dispose()
        renderer.forceContextLoss()
      }
      if (controls) {
        controls.dispose()
      }
      sceneRef.current = null
      rendererRef.current = null
      cameraRef.current = null
      controlsRef.current = null
    }
  }, [showOrderChart])
  useEffect(() => {
    if (!showOrderChart || !sceneRef.current || !initiations.length) return

    const scene = sceneRef.current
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

    const allHoles: Array<{ x: number; y: number; sequence: number; holeIndex: number }> = []
    initiations.forEach((initiation, index) => {
      allHoles.push({
        x: initiation.x1,
        y: initiation.y1,
        sequence: initiation.sequence,
        holeIndex: getInitiationHoleIndex(initiation, index + 1)
      })
    })

    if (allHoles.length === 0) return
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
    if (cameraRef.current && controlsRef.current) {
      const frustumSize = Math.max(rangeX, rangeY) * 1.2
      const aspect = canvasRef.current!.clientWidth / canvasRef.current!.clientHeight
      cameraRef.current.left = -frustumSize * aspect / 2
      cameraRef.current.right = frustumSize * aspect / 2
      cameraRef.current.top = frustumSize / 2
      cameraRef.current.bottom = -frustumSize / 2
      cameraRef.current.updateProjectionMatrix()
      cameraRef.current.position.set(centerX, centerY, 100)
      controlsRef.current.target.set(centerX, centerY, 0)
      controlsRef.current.update()
    }
    const blastAreaOutline = readBlastAreaOutline()
    if (blastAreaOutline.length > 0) {
      const points = blastAreaOutline.map(p => new THREE.Vector3(p.x, p.y, 0))
      points.push(points[0])
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
      const material = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 })
      const line = new THREE.Line(geometry, material)
      scene.add(line)
    }
    const getSequenceColor = (sequence: number): number => {
      const colors = [
        0xef4444, 0xf97316, 0xf59e0b, 0xeab308, 0x84cc16,
        0x22c55e, 0x10b981, 0x14b8a6, 0x06b6d4, 0x0ea5e9,
        0x3b82f6, 0x6366f1, 0x8b5cf6, 0xa855f7, 0xd946ef
      ]
      return colors[(sequence - 1) % colors.length]
    }
    const ringRadius = rangeX * 0.018
    const holesBySequence = new Map<number, Array<{ x: number; y: number; holeIndex: number }>>()
    allHoles.forEach(hole => {
      if (!holesBySequence.has(hole.sequence)) {
        holesBySequence.set(hole.sequence, [])
      }
      holesBySequence.get(hole.sequence)!.push({ x: hole.x, y: hole.y, holeIndex: hole.holeIndex })
    })
    holesBySequence.forEach((holes, sequence) => {
      if (holes.length < 2) return
      const sortedHoles = [...holes].sort((a, b) => a.holeIndex - b.holeIndex)

      const color = getSequenceColor(sequence)
      for (let i = 0; i < sortedHoles.length - 1; i++) {
        const start = sortedHoles[i]
        const end = sortedHoles[i + 1]
        const dx = end.x - start.x
        const dy = end.y - start.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        if (distance < ringRadius * 2.5) continue
        const dirX = dx / distance
        const dirY = dy / distance
        const startX = start.x + dirX * ringRadius
        const startY = start.y + dirY * ringRadius
        const endX = end.x - dirX * ringRadius
        const endY = end.y - dirY * ringRadius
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
    allHoles.forEach(hole => {
      const color = getSequenceColor(hole.sequence)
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
  }, [showOrderChart, initiations])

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
          {}
          <Block marginBottom="0">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>起爆方式</span>
            </Block>
          </Block>

          {}
          <Block marginBottom="0.75rem">
            <Select
              options={DETONATION_OPTIONS}
              value={DETONATION_OPTIONS.filter((option) => option.id === selectedMode)}
              labelKey="label"
              valueKey="id"
              filterOptions={null}
              filterOutSelected={false}
              clearable={false}
              searchable={false}
              onChange={({ value }) => {
                const nextMode = value[0]?.id
                if (nextMode) setDetonationMode(nextMode as FrontendDetonationMode)
              }}
              overrides={sidebarSelectOverrides}
            />
          </Block>

          <Block marginBottom="0.75rem">
            <Block $style={{ ...sectionTitleContainerStyle, marginBottom: "6px" }}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>起爆参数</span>
            </Block>
            <Block $style={propertyPanelStyle}>
              {renderAlgorithmParams()}
            </Block>
          </Block>


          {}
          <div
            className={css(hasHolesData && !isProcessing ? primaryButtonStyle : primaryDisabledStyle)}
            onClick={hasHolesData && !isProcessing ? handleCalculateNetwork : undefined}
            style={{ cursor: hasHolesData && !isProcessing ? "pointer" : "not-allowed" }}
          >
            <div style={hasHolesData && !isProcessing ? primaryButtonTextStyle : disabledTextStyle}>
              {isProcessing ? "计算中..." : "计算起爆网络"}
            </div>
          </div>

          {}
          <div
            className={css(!networkData ? auxiliaryDisabledStyle : auxiliaryButtonStyle)}
            onClick={networkData ? handleToggleOrderChart : undefined}
            style={{ marginTop: "0.5rem", cursor: !networkData ? "not-allowed" : "pointer" }}
          >
            <div style={!networkData ? disabledTextStyle : auxiliaryButtonTextStyle}>
              {showOrderChart ? "隐藏起爆网络顺序图" : "显示起爆网络顺序图"}
            </div>
          </div>

          {}
          <Block marginTop="1rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>起爆网络信息</span>
            </Block>

            {networkData ? (
              <>
                <Block $style={{ ...dataStyle, marginBottom: "4px" }}>
                  总顺序: {networkData.total_sequences}
                </Block>
                <Block $style={{ ...dataStyle, marginBottom: "8px" }}>
                  总孔数: {networkData.total_holes}
                </Block>
              </>
            ) : (
              <Block $style={{ ...labelStyle, color: "#999", marginTop: "8px" }}>
                请先计算起爆网络
              </Block>
            )}
          </Block>

          {}
          <Block marginTop="1rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>起爆顺序表</span>
            </Block>

            <div style={tableContainerStyle}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>序号</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>排数</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>炮孔</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>时序 (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {initiations.length > 0 ? (
                    initiations.map((initiation, initiationIndex) => {
                      const editKey = `${initiation.sequence}:${initiationIndex}`
                      const displayRow = getInitiationDisplayRow(initiation)
                      return (
                        <tr key={`${initiation.sequence}:${String(initiation.id)}:${initiationIndex}`}>
                          <td style={{ ...tableCellStyle, width: "25%" }}>{initiation.sequence}</td>
                          <td style={{ ...tableCellStyle, width: "25%" }}>{displayRow ?? "-"}</td>
                          <td style={{ ...tableCellStyle, width: "25%" }}>{initiation.label || String(initiation.id)}</td>
                          <td style={{ ...tableCellStyle, width: "25%" }}>
                            <input
                              type="number"
                              value={editingTimes[editKey] ?? String(initiation.delay_ms)}
                              onChange={(e) => {
                                const rawText = e.target.value
                                setEditingTimes((prev) => ({ ...prev, [editKey]: rawText }))
                                if (rawText.trim() === "") {
                                  setHasModified(true)
                                  return
                                }
                                const raw = Number(rawText)
                                if (!Number.isFinite(raw)) {
                                  return
                                }
                                const next = Math.max(0, raw)
                                setInitiations(
                                  initiations.map((item, itemIndex) =>
                                    itemIndex === initiationIndex
                                      ? { ...item, delay_ms: next }
                                      : item
                                  )
                                )
                                setHasModified(true)
                              }}
                              onBlur={() => {
                                setEditingTimes((prev) => {
                                  const draft = prev[editKey]
                                  if (typeof draft === "undefined") return prev
                                  const nextState = { ...prev }
                                  delete nextState[editKey]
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
                      )
                    })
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

          {}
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
            <Block
              marginTop="1rem"
              $style={result.startsWith("起爆网络设计成功") || result === "起爆时间修改保存成功！" ? successBoxStyle : errorBoxStyle}
            >
              {result}
            </Block>
          )}
        </Block>
      </Scrollable>

      {}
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
            x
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
          {}
          {showOrderChart && initiations.length > 0 && (
            <NetworkLegend initiations={initiations} />
          )}
        </div>
      </div>
    </Block>
  )
}
