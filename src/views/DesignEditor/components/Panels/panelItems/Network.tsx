import React, { useState, useCallback, useEffect, useMemo, useRef } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import { Input, SIZE } from "baseui/input"
import { Select } from "baseui/select"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import eventBus from "~/utils/eventBus"
import { usePanelStore } from "~/store/panelStore"
import { useNetworkStore } from "~/store/networkStore"
import { useBlastAreaStore, type BlastAreaPlaneSegmentType } from "~/store/blastAreaStore"
import NetworkLegend from "~/views/DesignEditor/components/Canvas/NetworkLegend"
import CanvasOverlayPanel from "~/views/DesignEditor/components/Canvas/CanvasOverlayPanel"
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
  errorBoxStyle
} from "~/styles/typographyStyles"
import {
  tableContainerStyle,
  tableStyle,
  tableHeaderStyle,
  tableCellStyle,
  tableInputStyle,
  tablePaginationContainerStyle,
  tablePaginationButtonStyle,
  tablePaginationButtonDisabledStyle,
  tablePaginationTextStyle,
  tablePaginationInputStyle,
} from "~/styles/tableStyles"
import {
  propertyInputOverrides,
  propertyLabelStyle,
  propertyPanelStyle,
  propertyRowStyle,
  propertyToggleStyle,
} from "~/styles/paramInputStyles"
import { sidebarSelectOverrides } from "~/styles/selectStyles"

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

interface InitiationTableGroup {
  key: string
  delayMs: number
  displayRow: number | null
  initiationIndexes: number[]
  sequences: number[]
  holeCount: number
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

const boundarySegmentColorMap: Record<BlastAreaPlaneSegmentType, string> = {
  FREE_FACE: "#16a34a",
  VARIABLE: "#2563eb",
  PERMANENT: "#dc2626",
}

function normalizeBoundarySegmentType(value: unknown): BlastAreaPlaneSegmentType {
  if (value === "FREE_FACE" || value === "VARIABLE" || value === "PERMANENT") return value
  return "VARIABLE"
}

function formatScaleLabel(value: number): string {
  if (value >= 1000) return `${Number((value / 1000).toFixed(value >= 10000 ? 0 : 1))} km`
  if (value >= 1) return `${Number(value.toFixed(value >= 10 ? 0 : 1))} m`
  return `${Number((value * 100).toFixed(0))} cm`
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

function buildInitiationTableGroups(initiations: DetonationNetworkInitiation[]): InitiationTableGroup[] {
  const groups = new Map<string, InitiationTableGroup>()

  initiations.forEach((initiation, initiationIndex) => {
    const displayRow = getInitiationDisplayRow(initiation)
    const key = displayRow === null
      ? `${initiation.delay_ms}:unknown:${initiationIndex}`
      : `${initiation.delay_ms}:row:${displayRow}`
    const existing = groups.get(key)
    if (existing) {
      existing.initiationIndexes.push(initiationIndex)
      existing.sequences.push(initiation.sequence)
      existing.holeCount += 1
      return
    }

    groups.set(key, {
      key,
      delayMs: initiation.delay_ms,
      displayRow,
      initiationIndexes: [initiationIndex],
      sequences: [initiation.sequence],
      holeCount: 1,
    })
  })

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      sequences: Array.from(new Set(group.sequences)).sort((a, b) => a - b),
    }))
    .sort((a, b) =>
      a.delayMs - b.delayMs ||
      (a.displayRow ?? Number.MAX_SAFE_INTEGER) - (b.displayRow ?? Number.MAX_SAFE_INTEGER) ||
      a.sequences[0] - b.sequences[0]
    )
}

function formatSequenceList(sequences: number[]): string {
  if (sequences.length === 0) return "-"
  const ranges: string[] = []
  let start = sequences[0]
  let end = start

  for (let index = 1; index < sequences.length; index += 1) {
    const value = sequences[index]
    if (value === end + 1) {
      end = value
      continue
    }
    ranges.push(start === end ? String(start) : `${start}-${end}`)
    start = value
    end = value
  }
  ranges.push(start === end ? String(start) : `${start}-${end}`)

  return ranges.join(", ")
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
  const [sequencePage, setSequencePage] = useState(1)
  const sequencePageSize = 10
  const canvasRef = useRef<HTMLCanvasElement>(null)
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
  const initiationGroups = useMemo(() => buildInitiationTableGroups(initiations), [initiations])
  const sequenceTotalPages = Math.max(1, Math.ceil(initiationGroups.length / sequencePageSize))
  const currentInitiationGroups = initiationGroups.slice(
    (sequencePage - 1) * sequencePageSize,
    sequencePage * sequencePageSize
  )

  useEffect(() => {
    if (sequencePage > sequenceTotalPages) setSequencePage(sequenceTotalPages)
  }, [sequencePage, sequenceTotalPages])

  useEffect(() => {
    setSequencePage(1)
  }, [selectedMode])

  const handleSequencePageChange = (page: number) => {
    setSequencePage(Math.min(sequenceTotalPages, Math.max(1, page)))
  }

  const commitGroupDelay = (group: InitiationTableGroup, rawText: string) => {
    setEditingTimes((prev) => {
      const nextState = { ...prev }
      delete nextState[group.key]
      return nextState
    })
    if (rawText.trim() === "") return

    const numeric = Number(rawText)
    if (!Number.isFinite(numeric)) return
    const nextDelay = Math.max(0, numeric)
    const groupIndexes = new Set(group.initiationIndexes)
    setInitiations(
      initiations.map((item, itemIndex) =>
        groupIndexes.has(itemIndex) ? { ...item, delay_ms: nextDelay } : item
      )
    )
    setHasModified(true)
  }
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
        setSequencePage(1)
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
    const canvas = canvasRef.current
    if (!showOrderChart || !canvas) return
    const context = canvas.getContext("2d")
    if (!context) return

    const holes = initiations.map((initiation, index) => ({
      x: initiation.x1,
      y: initiation.y1,
      sequence: initiation.sequence,
      holeIndex: getInitiationHoleIndex(initiation, index + 1),
    }))
    const { points: outline, segmentTypes: outlineSegmentTypes } = readBlastAreaBoundaryData()
    const colors = [
      "#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16",
      "#22c55e", "#10b981", "#14b8a6", "#06b6d4", "#0ea5e9",
      "#3b82f6", "#6366f1", "#8b5cf6", "#a855f7", "#d946ef",
    ]
    const getSequenceColor = (sequence: number) => colors[(sequence - 1) % colors.length]
    const holesBySequence = new Map<number, typeof holes>()
    holes.forEach((hole) => {
      const group = holesBySequence.get(hole.sequence) ?? []
      group.push(hole)
      holesBySequence.set(hole.sequence, group)
    })

    let width = 0
    let height = 0
    let centerX = 0
    let centerY = 0
    let fitScale = 1
    let contentCenterX = 0
    let contentCenterY = 0
    let drawingLeftX = 0
    let drawingBottomY = 0
    let zoom = 1
    let panX = 0
    let panY = 0
    let dragging = false
    let pointerX = 0
    let pointerY = 0

    const updateFit = () => {
      const points = [...outline, ...holes]
      if (points.length === 0) {
        centerX = 0
        centerY = 0
        fitScale = 1
        return
      }
      const xs = points.map((point) => point.x)
      const ys = points.map((point) => point.y)
      const minX = Math.min(...xs)
      const maxX = Math.max(...xs)
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)
      const rangeX = Math.max(maxX - minX, 1)
      const rangeY = Math.max(maxY - minY, 1)
      const padX = Math.min(44, Math.max(24, Math.round(width * 0.04)))
      const padTop = Math.min(64, Math.max(34, Math.round(height * 0.08)))
      const padBottom = Math.min(70, Math.max(42, Math.round(height * 0.1)))
      const drawableWidth = Math.max(1, width - padX * 2)
      const drawableHeight = Math.max(1, height - padTop - padBottom)
      const nextFitScale = Math.min(drawableWidth / rangeX, drawableHeight / rangeY)
      const drawWidth = rangeX * nextFitScale
      const drawHeight = rangeY * nextFitScale
      const offsetX = padX + (drawableWidth - drawWidth) / 2
      const offsetY = padTop + (drawableHeight - drawHeight) / 2
      centerX = (minX + maxX) / 2
      centerY = (minY + maxY) / 2
      contentCenterX = offsetX + drawWidth / 2
      contentCenterY = offsetY + drawHeight / 2
      drawingLeftX = offsetX
      drawingBottomY = offsetY + drawHeight
      fitScale = nextFitScale
    }

    const project = (x: number, y: number) => ({
      x: contentCenterX + panX + (x - centerX) * fitScale * zoom,
      y: contentCenterY + panY - (y - centerY) * fitScale * zoom,
    })

    const draw = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.clearRect(0, 0, width, height)

      if (outline.length > 1) {
        outline.forEach((start, index) => {
          const end = outline[(index + 1) % outline.length]
          const startScreen = project(start.x, start.y)
          const endScreen = project(end.x, end.y)
          const segmentType = normalizeBoundarySegmentType(
            outlineSegmentTypes[index] ?? start.boundaryType
          )
          context.beginPath()
          context.moveTo(startScreen.x, startScreen.y)
          context.lineTo(endScreen.x, endScreen.y)
          context.strokeStyle = boundarySegmentColorMap[segmentType]
          context.lineWidth = 2.2
          context.stroke()
        })
      }

      const ringRadius = 10
      holesBySequence.forEach((group, sequence) => {
        if (group.length < 2) return
        const sorted = [...group].sort((a, b) => a.holeIndex - b.holeIndex)
        context.strokeStyle = getSequenceColor(sequence)
        context.lineWidth = 2
        for (let index = 0; index < sorted.length - 1; index += 1) {
          const start = project(sorted[index].x, sorted[index].y)
          const end = project(sorted[index + 1].x, sorted[index + 1].y)
          const dx = end.x - start.x
          const dy = end.y - start.y
          const distance = Math.hypot(dx, dy)
          if (distance <= ringRadius * 2.5) continue
          const unitX = dx / distance
          const unitY = dy / distance
          context.beginPath()
          context.moveTo(start.x + unitX * ringRadius, start.y + unitY * ringRadius)
          context.lineTo(end.x - unitX * ringRadius, end.y - unitY * ringRadius)
          context.stroke()
        }
      })

      holes.forEach((hole) => {
        const screen = project(hole.x, hole.y)
        context.beginPath()
        context.arc(screen.x, screen.y, ringRadius, 0, Math.PI * 2)
        context.fillStyle = "rgba(255,255,255,0.94)"
        context.fill()
        context.strokeStyle = getSequenceColor(hole.sequence)
        context.lineWidth = 3
        context.stroke()
        context.fillStyle = "#111827"
        context.font = "600 10px Arial"
        context.textAlign = "center"
        context.textBaseline = "middle"
        context.fillText(String(hole.sequence), screen.x, screen.y)
      })

      const effectiveScale = Math.max(fitScale * zoom, Number.EPSILON)
      const targetScaleWidth = Math.min(180, Math.max(84, width * 0.14))
      const rawWorldLength = targetScaleWidth / effectiveScale
      const exponent = Math.floor(Math.log10(rawWorldLength || 1))
      const base = Math.pow(10, exponent)
      const normalized = rawWorldLength / base
      const niceMultiplier = normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1
      const worldScaleLength = niceMultiplier * base
      const scaleBarWidth = Math.min(
        Math.max(42, worldScaleLength * effectiveScale),
        Math.max(1, width - 24)
      )
      const scaleBarX = Math.max(12, Math.min(width - scaleBarWidth - 12, drawingLeftX))
      const scaleBarY = Math.min(height - 18, drawingBottomY + 28)

      context.save()
      context.lineCap = "round"
      context.strokeStyle = "rgba(15, 23, 42, 0.78)"
      context.lineWidth = 2
      context.beginPath()
      context.moveTo(scaleBarX, scaleBarY)
      context.lineTo(scaleBarX + scaleBarWidth, scaleBarY)
      context.stroke()
      context.lineWidth = 1.5
      context.beginPath()
      context.moveTo(scaleBarX, scaleBarY - 5)
      context.lineTo(scaleBarX, scaleBarY + 5)
      context.moveTo(scaleBarX + scaleBarWidth, scaleBarY - 5)
      context.lineTo(scaleBarX + scaleBarWidth, scaleBarY + 5)
      context.stroke()
      context.font = "600 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      context.fillStyle = "rgba(15, 23, 42, 0.82)"
      context.textAlign = "center"
      context.textBaseline = "bottom"
      context.fillText(
        formatScaleLabel(worldScaleLength),
        scaleBarX + scaleBarWidth / 2,
        scaleBarY - 7
      )
      context.restore()
    }

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      width = Math.max(1, bounds.width)
      height = Math.max(1, bounds.height)
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      updateFit()
      draw()
    }

    const getPointer = (event: PointerEvent | WheelEvent) => {
      const bounds = canvas.getBoundingClientRect()
      return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
    }
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      const pointer = getPointer(event)
      const previousZoom = zoom
      const nextZoom = Math.min(8, Math.max(0.5, zoom * (event.deltaY < 0 ? 1.12 : 0.89)))
      panX = pointer.x - contentCenterX - ((pointer.x - contentCenterX - panX) / previousZoom) * nextZoom
      panY = pointer.y - contentCenterY - ((pointer.y - contentCenterY - panY) / previousZoom) * nextZoom
      zoom = nextZoom
      draw()
    }
    const handlePointerDown = (event: PointerEvent) => {
      dragging = true
      const pointer = getPointer(event)
      pointerX = pointer.x
      pointerY = pointer.y
      canvas.setPointerCapture(event.pointerId)
      canvas.style.cursor = "grabbing"
    }
    const handlePointerMove = (event: PointerEvent) => {
      if (!dragging) return
      const pointer = getPointer(event)
      panX += pointer.x - pointerX
      panY += pointer.y - pointerY
      pointerX = pointer.x
      pointerY = pointer.y
      draw()
    }
    const handlePointerUp = (event: PointerEvent) => {
      dragging = false
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
      canvas.style.cursor = "grab"
    }
    const resetView = () => {
      zoom = 1
      panX = 0
      panY = 0
      draw()
    }

    canvas.addEventListener("wheel", handleWheel, { passive: false })
    canvas.addEventListener("pointerdown", handlePointerDown)
    canvas.addEventListener("pointermove", handlePointerMove)
    canvas.addEventListener("pointerup", handlePointerUp)
    canvas.addEventListener("pointercancel", handlePointerUp)
    canvas.addEventListener("dblclick", resetView)
    let resizeObserver: ResizeObserver | null = null
    window.addEventListener("resize", resize)
    const drawFrameId = window.requestAnimationFrame(() => {
      resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null
      resizeObserver?.observe(canvas)
      resize()
    })

    return () => {
      window.cancelAnimationFrame(drawFrameId)
      resizeObserver?.disconnect()
      window.removeEventListener("resize", resize)
      canvas.removeEventListener("wheel", handleWheel)
      canvas.removeEventListener("pointerdown", handlePointerDown)
      canvas.removeEventListener("pointermove", handlePointerMove)
      canvas.removeEventListener("pointerup", handlePointerUp)
      canvas.removeEventListener("pointercancel", handlePointerUp)
      canvas.removeEventListener("dblclick", resetView)
    }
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
              <span style={sectionTitleStyle}>起爆顺序表</span>
            </Block>

            <div style={tableContainerStyle}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>序号</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>排数</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>炮孔数</th>
                    <th style={{ ...tableHeaderStyle, width: "25%" }}>时序 (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {initiationGroups.length > 0 ? (
                    currentInitiationGroups.map((group) => {
                      return (
                        <tr key={group.key}>
                          <td style={{ ...tableCellStyle, width: "25%" }}>{formatSequenceList(group.sequences)}</td>
                          <td style={{ ...tableCellStyle, width: "25%" }}>{group.displayRow ?? "-"}</td>
                          <td style={{ ...tableCellStyle, width: "25%" }}>{group.holeCount}</td>
                          <td style={{ ...tableCellStyle, width: "25%" }}>
                            <input
                              type="number"
                              value={editingTimes[group.key] ?? String(group.delayMs)}
                              onChange={(e) => {
                                const rawText = e.target.value
                                setEditingTimes((prev) => ({ ...prev, [group.key]: rawText }))
                              }}
                              onBlur={(event) => commitGroupDelay(group, event.currentTarget.value)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") event.currentTarget.blur()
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

            {sequenceTotalPages > 1 && (
              <div style={tablePaginationContainerStyle}>
                <button
                  onClick={() => handleSequencePageChange(1)}
                  disabled={sequencePage === 1}
                  style={sequencePage === 1 ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
                >
                  首页
                </button>
                <button
                  onClick={() => handleSequencePageChange(sequencePage - 1)}
                  disabled={sequencePage === 1}
                  style={sequencePage === 1 ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
                >
                  上一页
                </button>
                <span style={tablePaginationTextStyle}>
                  <input
                    type="number"
                    min="1"
                    max={sequenceTotalPages}
                    value={sequencePage}
                    onChange={(event) => {
                      const page = parseInt(event.target.value)
                      if (page >= 1 && page <= sequenceTotalPages) {
                        handleSequencePageChange(page)
                      }
                    }}
                    style={tablePaginationInputStyle}
                  />
                  / {sequenceTotalPages}
                </span>
                <button
                  onClick={() => handleSequencePageChange(sequencePage + 1)}
                  disabled={sequencePage === sequenceTotalPages}
                  style={sequencePage === sequenceTotalPages ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
                >
                  下一页
                </button>
                <button
                  onClick={() => handleSequencePageChange(sequenceTotalPages)}
                  disabled={sequencePage === sequenceTotalPages}
                  style={sequencePage === sequenceTotalPages ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
                >
                  尾页
                </button>
              </div>
            )}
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

      <CanvasOverlayPanel
        open={showOrderChart}
        title="起爆顺序图"
        contentStyle={{ borderRadius: "8px" }}
      >
        <canvas
          ref={canvasRef}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            display: "block",
            cursor: "grab",
            touchAction: "none",
          }}
        />
        {showOrderChart && initiations.length > 0 && (
          <NetworkLegend initiations={initiations} />
        )}
      </CanvasOverlayPanel>
    </Block>
  )
}
