import React, { useState, useCallback, useRef, useMemo, useEffect } from "react"
import type { Placement } from "@floating-ui/react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { createPortal } from "react-dom"
import { Z_INDEX } from "~/constants/zIndex"
import {
  midpointOnPolylineChain,
  placementFromCanvasNormal,
} from "~/views/DesignEditor/components/Panels/panelItems/blastBoundaryGeometry"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import DownloadIcon from "~/components/Icons/toolbar/Download"
import UndoIcon from "~/components/Icons/toolbar/Undo"
import RedoIcon from "~/components/Icons/toolbar/Redo"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import eventBus from "~/utils/eventBus"
import { useSelectionStore } from "~/store/selectionStore"
import { useToolbarStore } from "~/store/toolbarStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { blastAreaApi, type BoundaryType, type ManualBoundaryPoint } from "~/api/blastArea"
import { getFlaskApiUrl } from "~/utils/apiConfig"
import { parseValidateAndSubmit } from "~/utils/blastAreaCsvImport"
import {
  buttonBaseStyle,
  buttonTextStyle,
  buttonContainerStyle,
  primaryButtonStyle,
  primaryButtonStyleWithPosition,
  primaryButtonTextStyle,
  secondaryButtonStyle,
  secondaryButtonTextStyle,
  auxiliaryButtonStyle,
  auxiliaryButtonTextStyle,
  primaryDisabledStyle,
  auxiliaryDisabledStyle,
  disabledTextStyle,
  disabledButtonStyle,
  disabledButtonTextStyle,
  baseUIButtonOverrides,
  baseUISelectedButtonOverrides,
  baseUIDangerButtonOverrides
} from "~/styles/buttonStyles"
import {
  typeDotHintStyle
} from "~/styles/tableStyles"
import {
  containerSpacingStyle,
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  labelStyle
} from "~/styles/typographyStyles"

/** 爆区闭环微线段 → 业务上的「整条边界」分组（与 createBlastAreaClosedLoop 折线顺序一致） */
type BlastBoundaryLogicalGroup = {
  label: "top" | "bridge" | "upper" | "close"
  microIndices: number[]
}

type BlastBoundarySegType = BoundaryType
type ManualBoundaryField = "x" | "y" | "z" | "boundaryLine" | "boundaryType"
type ManualBoundaryTypeValue = BoundaryType | "-"
type ManualBoundaryRow = {
  id: number
  controlPoint: number
  x: string
  y: string
  z: string
  boundaryLine: string
  boundaryType: ManualBoundaryTypeValue
}

type BlastBoundaryHoleMarker = {
  seq: number
  x: number
  y: number
  z?: number
}

type BlastBoundaryObjectTooltip =
  | {
      kind: "hole"
      seq: number
      x: number
      y: number
      z?: number
      clientX: number
      clientY: number
    }
  | {
      kind: "segment"
      index: number
      type: BoundaryType
      length: number
      clientX: number
      clientY: number
    }

function normalizeManualBoundaryRows(rows: ManualBoundaryRow[]): ManualBoundaryRow[] {
  return rows.map((row, index) => ({
    ...row,
    id: index + 1,
    controlPoint: index + 1,
    boundaryLine: `${index + 1}-${index === rows.length - 1 ? 1 : index + 2}`,
  }))
}

function normalizeBoundaryType(value: string | undefined): BoundaryType {
  const upper = (value || "").trim().toUpperCase()
  if (upper === "PERMANENT") return "PERMANENT"
  if (upper === "VARIABLE") return "VARIABLE"
  if (upper === "FREE" || upper === "FREE_FACE") return "FREE_FACE"
  return "VARIABLE"
}

function hasManualBoundaryCoordinates(row: Pick<ManualBoundaryRow, "x" | "y">): boolean {
  return Number.isFinite(Number(row.x)) && Number.isFinite(Number(row.y))
}

function resolveManualBoundaryType(
  row: Pick<ManualBoundaryRow, "x" | "y" | "boundaryType">
): ManualBoundaryTypeValue {
  if (!hasManualBoundaryCoordinates(row)) return "-"
  return row.boundaryType === "-" ? "VARIABLE" : row.boundaryType
}

function buildBlastBoundaryLogicalGroups(nTop: number, nUpper: number): BlastBoundaryLogicalGroup[] {
  const numTopEdges = Math.max(0, nTop - 1)
  const numUpperEdges = Math.max(0, nUpper - 1)
  const bridgeIdx = numTopEdges
  const upperStart = numTopEdges + 1
  const closeIdx = numTopEdges + numUpperEdges + 1
  const groups: BlastBoundaryLogicalGroup[] = []
  if (numTopEdges > 0) {
    groups.push({
      label: "top",
      microIndices: Array.from({ length: numTopEdges }, (_, i) => i),
    })
  }
  groups.push({ label: "bridge", microIndices: [bridgeIdx] })
  if (numUpperEdges > 0) {
    groups.push({
      label: "upper",
      microIndices: Array.from({ length: numUpperEdges }, (_, i) => upperStart + i),
    })
  }
  groups.push({ label: "close", microIndices: [closeIdx] })
  return groups
}

function buildMicroToLogicalMap(groups: BlastBoundaryLogicalGroup[], totalMicro: number): number[] {
  const map = new Array<number>(totalMicro).fill(-1)
  groups.forEach((g, logicalIdx) => {
    g.microIndices.forEach((mi) => {
      if (mi >= 0 && mi < totalMicro) map[mi] = logicalIdx
    })
  })
  return map
}

function expandLogicalSegmentTypesToMicro(
  logicalTypes: BlastBoundarySegType[],
  groups: BlastBoundaryLogicalGroup[],
  totalMicro: number
): BlastBoundarySegType[] {
  const out = Array.from({ length: totalMicro }, () => "VARIABLE" as BlastBoundarySegType)
  groups.forEach((g, logicalIdx) => {
    const t = logicalTypes[logicalIdx] || "FREE_FACE"
    g.microIndices.forEach((mi) => {
      if (mi >= 0 && mi < totalMicro) out[mi] = t
    })
  })
  return out
}

function buildDefaultLogicalSegmentTypes(groups: BlastBoundaryLogicalGroup[]): BlastBoundarySegType[] {
  return groups.map((g) => (g.label === "upper" ? "FREE_FACE" : "VARIABLE"))
}

/** 与弹窗内 boundarySignature 一致，供 API 回调里判断是否沿用已保存的线段类型 */
function computeBlastBoundaryConfigSignature(
  sortedTop: Array<{ x: number; y: number }>,
  sortedUpper: Array<{ x: number; y: number }>
): string {
  const nTop = sortedTop.length
  const nUpper = sortedUpper.length
  if (nTop < 1 || nUpper < 1) return "0"
  const groups = buildBlastBoundaryLogicalGroups(nTop, nUpper)
  const microCount = Math.max(0, nTop - 1) + 1 + Math.max(0, nUpper - 1) + 1
  const t0 = sortedTop[0]
  const u0 = sortedUpper[0]
  const uL = sortedUpper[sortedUpper.length - 1]
  return `lg|${groups.length}|${microCount}|${nTop}|${nUpper}|t0:${t0.x},${t0.y}|u0:${u0.x},${u0.y}|uL:${uL.x},${uL.y}`
}

/** 视口参考点 + Floating UI placement（法向由画布坐标推出） */
function buildBlastSingleSegmentPopoverState(
  cache: Array<{ x1: number; y1: number; x2: number; y2: number }>,
  segmentIndex: number,
  rect: DOMRect
): { refClientX: number; refClientY: number; placement: Placement } | null {
  if (segmentIndex < 0 || segmentIndex >= cache.length) return null
  const { mx, my, nx, ny } = midpointOnPolylineChain(cache, [segmentIndex])
  return {
    refClientX: rect.left + mx,
    refClientY: rect.top + my,
    placement: placementFromCanvasNormal(nx, ny),
  }
}

type BlastAreaMode = "full" | "manualOnly" | "tailOnly"

type BlastAreaProps = {
  mode?: BlastAreaMode
  embedded?: boolean
  portalHost?: boolean
}

export default function BlastArea({ mode = "manualOnly", embedded = false, portalHost = false }: BlastAreaProps = {}) {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const showHeader = !embedded
  const showManualBoundary = mode !== "tailOnly"
  const showTailSections = mode !== "manualOnly"
  const ContentWrapper = embedded ? React.Fragment : Scrollable
  const contentWrapperProps = embedded ? {} : {}
  const selectionPoints = useSelectionStore((state) => state.points)
  const isSelectingPoints = useToolbarStore((state) => state.isSelectingPoints)
  const setIsSelectingPoints = useToolbarStore((state) => state.setIsSelectingPoints)
  
  // 使用持久化的store管理数据
  const {
    coordTableData,
    slopeTopData,
    slopeBottomData,
    upperBoundaryData,
    lowerBoundaryData,
    blastAreaDrawEnabled,
    slopeDrawEnabled,
    blastBoundaryLoopSignature,
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    setCoordTableData,
    setSlopeTopData,
    setSlopeBottomData,
    setUpperBoundaryData,
    setLowerBoundaryData,
    setBlastAreaDrawEnabled,
    setSlopeDrawEnabled,
    setParamValues,
    setBlastBoundaryLoop,
    boundaryConfigSignature,
    boundarySegmentTypes,
    manualBoundaryRows,
    blastAreaPlaneOpen: showBlastAreaPlane,
    blastAreaPlaneAvailable,
    setBoundaryConfig,
    setManualBoundaryRows,
    setBlastAreaPlaneOpen: setShowBlastAreaPlane,
    setBlastAreaPlaneAvailable,
    resetState
  } = useBlastAreaStore()
  
  // 确认弹窗状态
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  
  // 分页状态
  const [coordTablePage, setCoordTablePage] = useState(0)
  const [slopeTopPage, setSlopeTopPage] = useState(0)
  const [slopeBottomPage, setSlopeBottomPage] = useState(0)
  const PAGE_SIZE = 4
  
  // 定义颜色主题（仅用于非按钮相关的样式）
  const colors = {
    dangerBackground: '#fff2f0',
    success: '#28a745',
    successBackground: '#f0fff4',
    warning: '#dc3545',
    warningBackground: '#fff5f5',
    tableHeader: '#f8f8fb',
    tableBorder: '#ddd',
    inputText: '#111827',
    inputCaret: '#2D3748'
  }

  // 使用公共样式中的BaseUI overrides
  const buttonOverrides = baseUIButtonOverrides
  const selectedButtonOverrides = baseUISelectedButtonOverrides
  const dangerButtonOverrides = baseUIDangerButtonOverrides

  const inputOverrides = {
    Input: {
      style: {
        width: "100%",
        textAlign: "center",
        border: "none",
        outline: "none",
        padding: "6px 0",
        backgroundColor: "transparent",
        color: colors.inputText,
        caretColor: colors.inputCaret,
        fontSize: "12px"
      }
    }
  }

  const blastAreaTableContainerStyle: React.CSSProperties = {
    width: "100%",
    backgroundColor: "#fff",
    fontSize: "14px",
    border: "1px solid #ddd",
    borderRadius: 0,
    overflow: "hidden",
    boxShadow: "none",
    position: "relative"
  }

  const blastAreaTableStyle: React.CSSProperties = {
    width: "100%",
    borderCollapse: "collapse",
    backgroundColor: "#fff",
    tableLayout: "fixed"
  }

  const blastAreaTableHeaderStyle: React.CSSProperties = {
    padding: "9px 6px",
    border: "1px solid #ddd",
    backgroundColor: "#f8f8fb",
    fontWeight: 700,
    fontSize: "16px",
    lineHeight: 1.2,
    color: "#000",
    textAlign: "center"
  }

  const blastAreaTableCellStyle: React.CSSProperties = {
    height: "42px",
    padding: "4px 6px",
    border: "1px solid #ddd",
    textAlign: "center",
    backgroundColor: "#fff",
    fontSize: "16px",
    lineHeight: 1.2,
    color: "#000",
    fontWeight: 400
  }

  const blastAreaTableInputStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    textAlign: "center",
    border: "none",
    outline: "none",
    padding: 0,
    backgroundColor: "transparent",
    color: "#000",
    caretColor: "#000",
    fontSize: "16px",
    lineHeight: 1.2
  }

  const blastAreaPagerStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    backgroundColor: "#fff",
    border: "1px solid #ddd",
    borderRadius: 0,
    boxShadow: "none",
    marginLeft: "4px",
    width: "26px",
    overflow: "hidden"
  }

  const manualBoundaryTableHeaderStyle: React.CSSProperties = {
    ...blastAreaTableHeaderStyle,
    padding: "8px 2px",
    fontSize: "14px",
    whiteSpace: "nowrap"
  }

  const manualBoundaryTableCellStyle: React.CSSProperties = {
    ...blastAreaTableCellStyle,
    height: "38px",
    padding: "3px 2px",
    fontSize: "14px"
  }

  const manualBoundarySelectedTableCellStyle: React.CSSProperties = {
    ...manualBoundaryTableCellStyle,
    backgroundColor: "#eaf2ff",
    color: "#1f66ff",
    fontWeight: 700,
    boxShadow: "inset 0 0 0 1px rgba(31, 102, 255, 0.22)"
  }

  const manualBoundaryTableInputStyle: React.CSSProperties = {
    ...blastAreaTableInputStyle,
    fontSize: "14px"
  }

  const manualBoundaryTypeSelectStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    border: "none",
    borderRadius: 0,
    backgroundColor: "transparent",
    color: "#000",
    fontSize: "11px",
    lineHeight: 1,
    outline: "none",
    padding: "0 2px",
    cursor: "pointer"
  }

  const manualBoundaryUnknownTypeStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: "100%",
    color: "#000",
    fontSize: "14px",
    lineHeight: 1
  }

  const manualBoundaryImportActionsStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "nowrap",
    marginBottom: "12px"
  }

  const manualBoundaryImportButtonStyle: React.CSSProperties = {
    position: "relative",
    height: "38px",
    minWidth: 0,
    flex: "1 1 0",
    padding: "0 12px",
    borderRadius: "19px",
    border: "1px solid #c9c9c9",
    backgroundColor: "#fff",
    color: "#000",
    fontSize: "16px",
    fontWeight: 400,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    cursor: "pointer",
    overflow: "hidden",
    whiteSpace: "nowrap"
  }

  const manualBoundaryImportDotStyle: React.CSSProperties = {
    width: "16px",
    height: "16px",
    borderRadius: "50%",
    backgroundColor: "#43c71f",
    flexShrink: 0
  }

  const manualBoundaryImportDotRedStyle: React.CSSProperties = {
    ...manualBoundaryImportDotStyle,
    backgroundColor: "#e1261c"
  }

  const manualBoundaryControlsStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    width: "100%",
    boxSizing: "border-box",
    marginTop: "12px",
    overflow: "hidden"
  }

  const manualBoundaryControlRowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box"
  }

  const manualBoundaryUndoRedoRowStyle: React.CSSProperties = {
    ...manualBoundaryControlRowStyle,
    justifyContent: "space-between",
    gap: "8px"
  }

  const manualBoundaryControlButtonStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
    height: "34px",
    padding: "0 10px",
    borderRadius: "17px",
    border: "1px solid #c9c9c9",
    backgroundColor: "#fff",
    color: "#000",
    fontSize: "15px",
    fontWeight: 400,
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxSizing: "border-box",
    whiteSpace: "nowrap"
  }

  const manualBoundaryIconButtonStyle: React.CSSProperties = {
    width: "78px",
    height: "44px",
    borderRadius: "5px",
    border: "none",
    backgroundColor: "#eeeeee",
    color: "#7a7a7a",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxSizing: "border-box",
    padding: 0,
    flexShrink: 0
  }

  const manualBoundaryIconButtonDisabledStyle: React.CSSProperties = {
    ...manualBoundaryIconButtonStyle,
    color: "#bdbdbd",
    cursor: "not-allowed",
    opacity: 0.75
  }

  const manualBoundaryClearButtonStyle: React.CSSProperties = {
    ...manualBoundaryControlButtonStyle,
    flex: "0 1 78px",
    height: "44px",
    borderRadius: "5px"
  }

  const manualBoundaryWideButtonStyle: React.CSSProperties = {
    ...manualBoundaryControlButtonStyle,
    width: "100%",
    flex: "0 0 100%"
  }

  const manualBoundaryPrimaryButtonStyle: React.CSSProperties = {
    ...manualBoundaryWideButtonStyle,
    height: "38px",
    borderColor: "#1f66ff",
    backgroundColor: "#1f66ff",
    color: "#fff",
    fontSize: "16px",
    fontWeight: 500
  }
  
  const [selectedModes, setSelectedModes] = useState<string[]>([])
  const [manualBoundaryUndoStack, setManualBoundaryUndoStack] = useState<ManualBoundaryRow[][]>([])
  const [manualBoundaryRedoStack, setManualBoundaryRedoStack] = useState<ManualBoundaryRow[][]>([])

  // 本地输入状态管理
  const [localInputs, setLocalInputs] = useState<{[key: string]: string}>({})
  const [editedPoints, setEditedPoints] = useState<Set<string>>(new Set())

  // 边界选择模块状态（方案5：弹窗内线段选择 + 下拉菜单设置类型）
  const [hasBoundaryLineModified, setHasBoundaryLineModified] = useState(false)
  const [showSlopeLinesInCanvas, setShowSlopeLinesInCanvas] = useState(false)

  // 线段类型配置（方案5：一次只编辑“线段”，不编辑端点）
  type BoundarySegmentType = BoundaryType
  const [segmentTypes, setSegmentTypes] = useState<BoundarySegmentType[]>([])
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | null>(null)
  const [blastBoundaryHoleMarkers, setBlastBoundaryHoleMarkers] = useState<BlastBoundaryHoleMarker[]>([])
  const [highlightedBlastBoundaryHole, setHighlightedBlastBoundaryHole] = useState<number | null>(null)
  const [showBlastBoundaryHoleLabels, setShowBlastBoundaryHoleLabels] = useState(true)
  const [blastBoundaryObjectTooltip, setBlastBoundaryObjectTooltip] =
    useState<BlastBoundaryObjectTooltip | null>(null)
  const initialSegmentTypesRef = useRef<BoundarySegmentType[]>([])

  // Popup 布局常量（与 Network 顺序图弹窗一致）
  const SIDEBAR_ICON_WIDTH = 60
  const SIDEBAR_PANEL_WIDTH = 364
  const SIDEBAR_WIDTH = SIDEBAR_ICON_WIDTH + SIDEBAR_PANEL_WIDTH
  const NAVBAR_HEIGHT = 56
  // 2D canvas 弹窗内：绘制/拾取爆区边界线段
  const blastBoundaryCanvasWrapRef = useRef<HTMLDivElement | null>(null)
  const blastBoundaryCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const segmentScreenCacheRef = useRef<Array<{ x1: number; y1: number; x2: number; y2: number }>>([])
  const holeScreenCacheRef = useRef<Array<BlastBoundaryHoleMarker & { sx: number; sy: number }>>([])
  const blastBoundaryObjectTooltipRef = useRef<HTMLDivElement | null>(null)

  const [segmentPopoverState, setSegmentPopoverState] = useState<{
    refClientX: number
    refClientY: number
    placement: Placement
  } | null>(null)

  const closeBlastSegmentPopover = useCallback(() => {
    setSelectedSegmentIndex(null)
    setSegmentPopoverState(null)
    setBlastBoundaryObjectTooltip(null)
    blastBoundaryCanvasRef.current?.focus({ preventScroll: true })
  }, [])
  const closeBlastAreaPlane = useCallback(() => {
    setShowBlastAreaPlane(false)
    closeBlastSegmentPopover()
  }, [closeBlastSegmentPopover])
  const handleDownloadBlastBoundaryCanvas = useCallback(() => {
    const canvas = blastBoundaryCanvasRef.current
    if (!canvas) return

    const link = document.createElement("a")
    link.download = `爆区边界选择-${new Date().toISOString().slice(0, 10)}.png`
    link.href = canvas.toDataURL("image/png")
    link.click()
  }, [])

  // 路径A（用于爆区边界图）：与 createBlastAreaClosedLoop 一致的数据拓扑
  // 坡顶段来自“框选爆区平面范围”表格中的坡顶部分，后半段来自后端上边界线
  const blastBoundarySegments = useMemo(() => {
    // 优先使用“刚刚发给 Canvas 的闭环数据”（持久化）保证同源
    const slopeTopPoints = blastBoundaryLoopSlopeTopPoints?.length
      ? blastBoundaryLoopSlopeTopPoints
      : coordTableData
          .slice(0, Math.max(0, coordTableData.length - 2))
          .map((p, idx) => ({ id: idx + 1, x: p.x, y: p.y, z: 0 }))

    const upperPoints = blastBoundaryLoopUpperBoundaryPoints?.length
      ? blastBoundaryLoopUpperBoundaryPoints
      : upperBoundaryData

    const sortedTopPoints = [...slopeTopPoints].sort((a, b) => (a.id || 0) - (b.id || 0))
    const sortedUpperPoints = [...upperPoints].sort((a, b) => (a.id || 0) - (b.id || 0))

    if (!sortedTopPoints.length || !sortedUpperPoints.length) return []

    const loopPoints: Array<{ x: number; y: number }> = []
    sortedTopPoints.forEach((p) => loopPoints.push({ x: p.x, y: p.y }))
    loopPoints.push({ x: sortedUpperPoints[0].x, y: sortedUpperPoints[0].y })
    for (let i = 1; i < sortedUpperPoints.length; i++) {
      loopPoints.push({ x: sortedUpperPoints[i].x, y: sortedUpperPoints[i].y })
    }
    loopPoints.push({ x: sortedTopPoints[0].x, y: sortedTopPoints[0].y })

    const segments: Array<{ start: { x: number; y: number }; end: { x: number; y: number } }> = []
    for (let i = 0; i < loopPoints.length - 1; i++) {
      segments.push({
        start: loopPoints[i],
        end: loopPoints[i + 1],
      })
    }
    return segments
  }, [
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    coordTableData,
    upperBoundaryData
  ])

  // 与上方拼环逻辑同源：用于定义线段分段范围
  const blastBoundaryTopPointCount = useMemo(() => {
    if (blastBoundaryLoopSlopeTopPoints?.length) return blastBoundaryLoopSlopeTopPoints.length
    return Math.max(0, coordTableData.length - 2)
  }, [blastBoundaryLoopSlopeTopPoints, coordTableData])
  const blastBoundaryUpperPointCount = useMemo(() => {
    if (blastBoundaryLoopUpperBoundaryPoints?.length) return blastBoundaryLoopUpperBoundaryPoints.length
    return upperBoundaryData.length
  }, [blastBoundaryLoopUpperBoundaryPoints, upperBoundaryData.length])

  /** 业务边界段：坡顶整条折线、过桥、后端上边界整条折线、闭合边 —— 每段对应一种类型，不再按折线边逐段点击 */
  const blastBoundaryLogicalGroups = useMemo(
    () => buildBlastBoundaryLogicalGroups(blastBoundaryTopPointCount, blastBoundaryUpperPointCount),
    [blastBoundaryTopPointCount, blastBoundaryUpperPointCount]
  )
  const blastBoundaryLogicalSegmentCount = blastBoundaryLogicalGroups.length
  const blastBoundaryMicroCount = blastBoundarySegments.length

  const boundarySignature = useMemo(() => {
    if (!blastBoundarySegments.length) return "0"
    const sortedTop = blastBoundaryLoopSlopeTopPoints?.length
      ? [...blastBoundaryLoopSlopeTopPoints].sort((a, b) => (a.id || 0) - (b.id || 0))
      : coordTableData
          .slice(0, Math.max(0, coordTableData.length - 2))
          .map((p) => ({ x: p.x, y: p.y }))
    const sortedUpper = blastBoundaryLoopUpperBoundaryPoints?.length
      ? [...blastBoundaryLoopUpperBoundaryPoints].sort((a, b) => (a.id || 0) - (b.id || 0))
      : upperBoundaryData.map((p) => ({ x: p.x, y: p.y }))
    if (!sortedTop.length || !sortedUpper.length) return "0"
    return computeBlastBoundaryConfigSignature(sortedTop, sortedUpper)
  }, [
    blastBoundarySegments.length,
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    coordTableData,
    upperBoundaryData,
  ])

  const lastBoundarySignatureRef = useRef<string>("")

  const SEGMENT_TYPE_OPTIONS: BoundarySegmentType[] = ["FREE_FACE", "VARIABLE", "PERMANENT"]
  const segmentTypeLabelMap: Record<BoundarySegmentType, string> = {
    FREE_FACE: "自由边界",
    VARIABLE: "可变边界",
    PERMANENT: "永久边界"
  }
  const segmentTypeColorMap: Record<BoundarySegmentType, string> = {
    FREE_FACE: "#16a34a",
    VARIABLE: "#2563eb",
    PERMANENT: "#dc2626"
  }
  const formatScaleLabel = (value: number) => {
    if (value >= 1000) return `${Number((value / 1000).toFixed(value >= 10000 ? 0 : 1))} km`
    if (value >= 1) return `${Number(value.toFixed(value >= 10 ? 0 : 1))} m`
    return `${Number((value * 100).toFixed(0))} cm`
  }
  const formatTooltipNumber = (value: number, digits = 1) =>
    Number.isFinite(value) ? Number(value.toFixed(digits)).toString() : "-"
  const getBoundarySegmentLength = useCallback((index: number) => {
    const seg = blastBoundarySegments[index]
    if (!seg) return 0
    return Math.hypot(seg.end.x - seg.start.x, seg.end.y - seg.start.y)
  }, [blastBoundarySegments])
  const showBoundarySegmentTooltip = useCallback((
    index: number,
    anchor: { clientX: number; clientY: number }
  ) => {
    setBlastBoundaryObjectTooltip({
      kind: "segment",
      index,
      type: segmentTypes[index] || "FREE_FACE",
      length: getBoundarySegmentLength(index),
      clientX: anchor.clientX,
      clientY: anchor.clientY,
    })
  }, [getBoundarySegmentLength, segmentTypes])
  const selectBlastBoundarySegment = useCallback((index: number) => {
    const canvas = blastBoundaryCanvasRef.current
    const cache = segmentScreenCacheRef.current
    if (!canvas || !cache?.length || index < 0 || index >= cache.length) return

    const rect = canvas.getBoundingClientRect()
    const pop = buildBlastSingleSegmentPopoverState(cache, index, rect)
    if (!pop) return

    setSelectedSegmentIndex(index)
    setSegmentPopoverState(pop)
    showBoundarySegmentTooltip(index, {
      clientX: pop.refClientX,
      clientY: pop.refClientY,
    })
  }, [showBoundarySegmentTooltip])
  const holeLabelStep = useMemo(() => {
    const count = blastBoundaryHoleMarkers.length
    if (count <= 80) return 1
    if (count <= 180) return 5
    if (count <= 420) return 10
    return 20
  }, [blastBoundaryHoleMarkers.length])
  
  // Tooltip状态管理
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{x: number, y: number}>({x: 0, y: 0})

  // 通用输入处理函数
  const createInputHandler = (prefix: string, updateFunction: (id: number, field: 'x' | 'y', value: number) => void) => {
    const handleInputChange = (pointId: number, field: 'x' | 'y', value: string, event?: React.ChangeEvent<HTMLInputElement>) => {
      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      
      // 标记该坐标点已被编辑
      setEditedPoints(prev => new Set(prev).add(key))
      
      // 特殊处理负号输入：如果输入的是负号且光标不在开头，清空并设置负号
      if (value.includes('-') && event) {
        const input = event.target
        const cursorPosition = input.selectionStart || 0
        
        // 如果负号不在开头，说明用户是在中间位置输入的负号
        if (cursorPosition > 0 && value.indexOf('-') > 0) {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))
          // 设置光标到负号后面
          setTimeout(() => {
            input.setSelectionRange(1, 1)
          }, 0)
          return
        }
        
        // 如果负号在开头，正常处理
        if (value === '-') {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))
          return
        }
      }
      
      // 如果输入的是空值，直接设置
      if (value === '') {
        setLocalInputs(prev => ({ ...prev, [key]: '' }))
        return
      }
      
      // 其他情况：验证是否为有效的数字格式
      if (/^-?\d*\.?\d*$/.test(value)) {
        setLocalInputs(prev => ({ ...prev, [key]: value }))
      }
    }

    const handleInputComplete = (pointId: number, field: 'x' | 'y', value: string) => {
      const numValue = parseFloat(value) || 0
      updateFunction(pointId, field, numValue)
      // 清除本地状态
      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      setLocalInputs(prev => {
        const newState = { ...prev }
        delete newState[key]
        return newState
      })
    }

    return { handleInputChange, handleInputComplete }
  }

  // 更新坐标数据
  const updateCoordData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = coordTableData.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    );
    setCoordTableData(newData);
  };

  // 更新坡顶数据
  const updateSlopeTopData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = slopeTopData.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    );
    setSlopeTopData(newData);
  };

  // 更新坡脚数据
  const updateSlopeBottomData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = slopeBottomData.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    );
    setSlopeBottomData(newData);
  };

  // 创建各种输入处理器
  const coordInputHandler = createInputHandler('', updateCoordData)
  const slopeTopInputHandler = createInputHandler('slopeTop', updateSlopeTopData)
  const slopeBottomInputHandler = createInputHandler('slopeBottom', updateSlopeBottomData)

  const pushManualBoundaryHistory = (currentRows: ManualBoundaryRow[]) => {
    setManualBoundaryUndoStack((prev) => [...prev, currentRows])
    setManualBoundaryRedoStack([])
  }

  const syncManualBoundaryRowsFromSegmentType = (logicalIndex: number, type: BoundarySegmentType) => {
    setManualBoundaryRows((prev) =>
      prev.map((row, index) =>
        index === logicalIndex && hasManualBoundaryCoordinates(row)
          ? { ...row, boundaryType: type }
          : row
      )
    )
  }

  const syncSegmentTypesFromManualBoundaryRow = (rowIndex: number, type: BoundarySegmentType) => {
    setSegmentTypes((prev) =>
      prev.map((current, index) => (index === rowIndex ? type : current))
    )
  }

  const handleManualBoundaryChange = (id: number, field: ManualBoundaryField, value: string) => {
    const target = manualBoundaryRows.find((row) => row.id === id)
    if (!target || target[field] === value) return

    pushManualBoundaryHistory(manualBoundaryRows)
    setManualBoundaryRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row

        const nextRow = { ...row, [field]: value }
        if (field === "x" || field === "y") {
          nextRow.boundaryType = resolveManualBoundaryType(nextRow)
        } else if (field === "boundaryType") {
          nextRow.boundaryType = hasManualBoundaryCoordinates(nextRow)
            ? (value as ManualBoundaryTypeValue)
            : "-"
        }

        return nextRow
      })
    )

    if (field === "boundaryType" && hasManualBoundaryCoordinates(target)) {
      const rowIndex = manualBoundaryRows.findIndex((row) => row.id === id)
      if (rowIndex >= 0) {
        syncSegmentTypesFromManualBoundaryRow(rowIndex, normalizeBoundaryType(value))
      }
    }
  }

  const handleManualBoundaryFileImport = (
    type: "cad" | "csv",
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return

    // TODO: 接入后端手动边界导入 API。
    console.log("[BlastArea] manual boundary import pending API:", { type, file })
    event.target.value = ""
  }

  const handleManualBoundaryUndo = () => {
    if (manualBoundaryUndoStack.length === 0) return

    const previousRows = manualBoundaryUndoStack[manualBoundaryUndoStack.length - 1]
    setManualBoundaryUndoStack((prev) => prev.slice(0, -1))
    setManualBoundaryRedoStack((prev) => [...prev, manualBoundaryRows])
    setManualBoundaryRows(previousRows)
  }

  const handleManualBoundaryRedo = () => {
    if (manualBoundaryRedoStack.length === 0) return

    const nextRows = manualBoundaryRedoStack[manualBoundaryRedoStack.length - 1]
    setManualBoundaryRedoStack((prev) => prev.slice(0, -1))
    setManualBoundaryUndoStack((prev) => [...prev, manualBoundaryRows])
    setManualBoundaryRows(nextRows)
  }

  const handleManualBoundaryClear = () => {
    pushManualBoundaryHistory(manualBoundaryRows)
    setManualBoundaryRows((prev) =>
      prev.map((row) => ({
        ...row,
        x: "",
        y: "",
        z: "",
        boundaryType: "-",
      }))
    )
  }

  const handleManualBoundaryAddPointOrLine = () => {
    console.log("[BlastArea] manual boundary add point/line pending API")
  }

  const handleManualBoundaryDrawPlane = () => {
    console.log("[BlastArea] manual boundary draw plane pending API")
  }

  // 处理选择模式切换


  const handleManualBoundaryFileImportImplemented = (
    type: "cad" | "csv",
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return

    const applyImportedPoints = (points: ManualBoundaryPoint[]) => {
      if (points.length < 3) {
        alert("Import requires at least 3 valid boundary points.")
        return
      }

      pushManualBoundaryHistory(manualBoundaryRows)
      setManualBoundaryRows(
        normalizeManualBoundaryRows(
          points.map((point, index) => ({
            id: index + 1,
            controlPoint: index + 1,
            x: String(point.x),
            y: String(point.y),
            z: String(point.z ?? 0),
            boundaryLine: "",
            boundaryType: normalizeBoundaryType(point.boundaryType),
          }))
        )
      )
    }

    if (type === "csv") {
      parseValidateAndSubmit(file)
        .then((points) => {
          console.log("[BlastArea] CSV parsed points:", points)
          applyImportedPoints(points)
          alert(`CSV解析成功，共${points.length}个点。`)
        })
        .catch((error) => {
          console.error("[BlastArea] CSV import failed:", error)
          alert(error instanceof Error ? error.message : "CSV导入失败，请检查文件格式。")
        })
      event.target.value = ""
      return
    }

    blastAreaApi
      .importManualBoundaryFile(file, type)
      .then((response) => {
        const points = response.data?.data?.points || []
        applyImportedPoints(points)
      })
      .catch((error) => {
        console.error("[BlastArea] CAD import failed:", error)
        alert("CAD import requires backend parsing. Please implement /blast-area/manual-boundary/import.")
      })
    event.target.value = ""
  }

  const handleManualBoundaryAddPointOrLineImplemented = () => {
    pushManualBoundaryHistory(manualBoundaryRows)
    setManualBoundaryRows((prev) =>
      normalizeManualBoundaryRows([
        ...prev,
        {
          id: prev.length + 1,
          controlPoint: prev.length + 1,
          x: "",
          y: "",
          z: "",
          boundaryLine: "",
          boundaryType: "-",
        },
      ])
    )
  }

  const handleManualBoundaryDrawPlaneImplemented = () => {
    const points = manualBoundaryRows
      .map((row) => {
        const x = Number(row.x)
        const y = Number(row.y)
        const z = Number(row.z || 0)
        if (!hasManualBoundaryCoordinates(row)) return null
        return {
          id: row.controlPoint,
          x,
          y,
          z: Number.isFinite(z) ? z : 0,
          boundaryType: normalizeBoundaryType(row.boundaryType),
        }
      })
      .filter((point): point is ManualBoundaryPoint => Boolean(point))

    if (points.length < 3) {
      alert("Please enter at least 3 valid boundary points before drawing.")
      return
    }

    const slopeTopPoints = points.slice(0, 1).map((point) => ({
      id: point.id,
      x: point.x,
      y: point.y,
      z: point.z,
    }))
    const upperBoundaryPoints = points.map((point) => ({
      id: point.id,
      x: point.x,
      y: point.y,
      z: point.z,
    }))
    const logicalGroups = buildBlastBoundaryLogicalGroups(
      slopeTopPoints.length,
      upperBoundaryPoints.length
    )
    const signature = computeBlastBoundaryConfigSignature(
      slopeTopPoints.map((point) => ({ x: point.x, y: point.y })),
      upperBoundaryPoints.map((point) => ({ x: point.x, y: point.y }))
    )
    const logicalTypes = logicalGroups.map((group, index) => {
      const point = points[Math.min(index, points.length - 1)]
      return point?.boundaryType || (group.label === "upper" ? "FREE_FACE" : "VARIABLE")
    })
    const totalMicro =
      Math.max(0, slopeTopPoints.length - 1) +
      1 +
      Math.max(0, upperBoundaryPoints.length - 1) +
      1
    const segmentTypesForLoop = expandLogicalSegmentTypesToMicro(
      logicalTypes,
      logicalGroups,
      totalMicro
    )

    setCoordTableData(points.map((point) => ({ id: point.id, x: point.x, y: point.y })))
    setUpperBoundaryData(upperBoundaryPoints)
    setLowerBoundaryData([])
    setSlopeTopData(slopeTopPoints.map((point) => ({ id: point.id, x: point.x, y: point.y })))
    setSlopeBottomData([])
    setBlastBoundaryLoop({
      signature,
      slopeTopPoints,
      upperBoundaryPoints,
    })
    setBoundaryConfig({
      signature,
      segmentTypes: segmentTypesForLoop,
    })
    setSegmentTypes(segmentTypesForLoop)
    initialSegmentTypesRef.current = [...segmentTypesForLoop]
    setHasBoundaryLineModified(false)
    setBlastAreaPlaneAvailable(true)
    setShowBlastAreaPlane(true)
    setShowSlopeLinesInCanvas(false)
    eventBus.emit("drawSlopeLines", { topPoints: [], bottomPoints: [] })
    eventBus.emit("createBlastAreaClosedLoop", {
      slopeTopPoints,
      upperBoundaryPoints,
      segmentTypes: segmentTypesForLoop,
    })
    eventBus.emit("setBlastAreaClosedLoopVisible", true)
  }

  const handleSelectionModeChange = (modeId: string, group: string) => {
    setSelectedModes(prev => {
      if (prev.includes(modeId)) {
        return prev.filter(id => id !== modeId);
      } else {
        return [...prev, modeId];
      }
    });
  }



  // Tooltip处理函数
  const handleTooltipShow = (tooltipId: string, event: React.MouseEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltipPosition({
      x: rect.left + rect.width / 2,
      y: rect.top - 10
    });
    setActiveTooltip(tooltipId);
  };

  const handleTooltipHide = () => {
    setActiveTooltip(null);
  };

  // 添加坐标数据
  const addCoordData = () => {
    const newId = coordTableData.length + 1;
    setCoordTableData([...coordTableData, { id: newId, x: 0, y: 0 }]);
  };

  // 添加坡顶数据
  const addSlopeTopData = () => {
    const newId = slopeTopData.length + 1;
    setSlopeTopData([...slopeTopData, { id: newId, x: 0, y: 0 }]);
  };

  // 添加坡脚数据
  const addSlopeBottomData = () => {
    const newId = slopeBottomData.length + 1;
    setSlopeBottomData([...slopeBottomData, { id: newId, x: 0, y: 0 }]);
  };

  // 检查是否有有效数据
  const hasValidCoordData = coordTableData.some(item => item.x !== 0 || item.y !== 0);
  // 检查是否有边界线数据（用于绘制坡顶线和坡脚线）
  const hasBoundaryData = upperBoundaryData.length > 0 || lowerBoundaryData.length > 0;
  // 检查表格中是否有有效的坡顶坡脚数据（用于显示）
  const hasValidSlopeData = slopeTopData.some(item => item.x !== 0 || item.y !== 0) || 
                           slopeBottomData.some(item => item.x !== 0 || item.y !== 0);
  
  // 检查是否有手动选点数据（用于触发后端API）
  const hasManualSelectionPoints = selectionPoints.length > 0;
  // 后端API调用状态
  const [isProcessing, setIsProcessing] = useState(false);
  const step1Done = hasValidCoordData || hasManualSelectionPoints
  const step2Done = hasBoundaryData
  const step3Done =
    blastBoundarySegments.length > 0 &&
    boundaryConfigSignature === boundarySignature &&
    boundarySegmentTypes.length === blastBoundaryMicroCount
  const step1InProgress = (isSelectingPoints || isProcessing) && !step1Done
  const step2InProgress = step1Done && isProcessing && !step2Done
  const step3InProgress = step2Done && !step3Done && showBlastAreaPlane

  const stepColorDone = "#111111"
  const stepColorActive = "#a3a3a3"
  const stepColorPending = "#e5e7eb"
  const stepTextPrimary = "#111111"
  const stepTextMuted = "#9ca3af"

  const step1ConnectorColor = step1Done
    ? stepColorDone
    : step1InProgress
      ? stepColorActive
      : stepColorPending
  // 仅随步骤 2 的完成/进行态变色；勿用 step1Done，否则重做步骤 1 时仍会显示「已完成」的黑色连线
  const step2ConnectorColor = step2Done
    ? stepColorDone
    : step2InProgress
      ? stepColorActive
      : stepColorPending

  // 调用后端API处理选点数据
  const callBackendAPI = useCallback(async () => {
    const selectionState = useSelectionStore.getState();
    
    if (selectionState.points.length < 3) {
      console.warn('[BlastArea] 选点数量不足');
      alert('请至少选择3个点形成选区');
      return;
    }
    
    setIsProcessing(true);
    // 本次识别将覆盖旧边界：先重置边界修改态与爆区平面显示可用性
    setHasBoundaryLineModified(false)
    setBlastAreaPlaneAvailable(false)
    setShowBlastAreaPlane(false)
    setSegmentTypes([])
    setSelectedSegmentIndex(null)
    setSegmentPopoverState(null)
    eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
    setShowSlopeLinesInCanvas(false)
    eventBus.emit("setBlastAreaClosedLoopVisible", true)
    
    try {
      console.log('[BlastArea] ===== 开始处理选区数据 =====');
      console.log('[BlastArea] 手动选点数:', selectionState.points.length);
      
      // 第一步：请求Canvas3D扩展选区并生成PLY内容
      // 这会将手动选取的点扩展为多边形内的所有模型顶点
      const expandResult = await new Promise<{ success: boolean; plyContent: string; vertexCount: number; error?: string }>((resolve) => {
        eventBus.emit('expandSelectionAndGeneratePLY', (result: { success: boolean; plyContent: string; vertexCount: number; error?: string }) => {
          resolve(result);
        });
        
        // 超时处理
        setTimeout(() => {
          resolve({ success: false, plyContent: '', vertexCount: 0, error: '请求超时' });
        }, 10000);
      });
      
      if (!expandResult.success) {
        throw new Error(expandResult.error || '扩展选区失败');
      }
      
      console.log('[BlastArea] 扩展选区成功，顶点数:', expandResult.vertexCount);
      
      if (expandResult.vertexCount < 10) {
        console.warn('[BlastArea] 警告：顶点数较少，可能影响后端处理质量');
      }
      
      // 第二步：发送PLY数据到后端
      const blob = new Blob([expandResult.plyContent], { type: 'text/plain' });
      const formData = new FormData();
      formData.append('ply_file', blob, 'selected_region.ply');
      formData.append('generate_type', 'boundary');
      
      const apiUrl = getFlaskApiUrl('/process_slope_ply');
      console.log('[BlastArea] 发送请求到:', apiUrl, '数据大小:', blob.size, 'bytes');
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }
      
      const data = await response.json();
      console.log('[BlastArea] 后端返回数据:', data);
      
      if (data.success) {
        // 处理默认参数（如果后端返回了）
        if (data.default_params) {
          console.log('[BlastArea] 收到默认参数:', data.default_params);
          setParamValues(data.default_params);
          console.log('[BlastArea] 已设置默认参数到store');
        }
        
        // 处理返回的边界线数据
        if (data.slope_boundary_lines && data.slope_boundary_lines.length > 0) {
          console.log('[BlastArea] 收到边界线数据:', data.slope_boundary_lines.length, '条');
          
          // 分离坡顶线和坡脚线
          const upperBoundary = data.slope_boundary_lines.find((line: any) => line.type === 'upper_boundary');
          const lowerBoundary = data.slope_boundary_lines.find((line: any) => line.type === 'lower_boundary');
          
          // 存储边界线数据并填充表格
          if (upperBoundary && upperBoundary.point_info) {
            const upperData = upperBoundary.point_info.map((pt: any, idx: number) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0
            }));
            setUpperBoundaryData(upperData);
            // 同时填充坡顶表格（用于显示）
            setSlopeTopData(upperData.map((pt: any) => ({ id: pt.id, x: pt.x, y: pt.y })));
            console.log('[BlastArea] 已存储并填充坡顶边界线数据:', upperData.length, '个点');
          }
          
          if (lowerBoundary && lowerBoundary.point_info) {
            const lowerData = lowerBoundary.point_info.map((pt: any, idx: number) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0
            }));
            setLowerBoundaryData(lowerData);
            // 同时填充坡脚表格（用于显示）
            setSlopeBottomData(lowerData.map((pt: any) => ({ id: pt.id, x: pt.x, y: pt.y })));
            console.log('[BlastArea] 已存储并填充坡脚边界线数据:', lowerData.length, '个点');
          }
          
          // 路径A：手动坡顶点 + 上边界线，保持与 createBlastAreaClosedLoop 一致
          const topPoints = selectionState.points.filter((p) => p.type === 'top')
          if (topPoints.length > 0 && upperBoundary && upperBoundary.point_info && upperBoundary.point_info.length >= 2) {
            const upperBoundaryFirst = upperBoundary.point_info[0]
            const upperBoundaryLast = upperBoundary.point_info[upperBoundary.point_info.length - 1]

            // 框选爆区表格沿用当前业务展示：手动点 + 上边界首尾点
            const blastAreaPoints = [
              ...topPoints.map((pt, idx) => ({ id: idx + 1, x: pt.x, y: pt.y })),
              { id: topPoints.length + 1, x: upperBoundaryFirst.x, y: upperBoundaryFirst.y },
              { id: topPoints.length + 2, x: upperBoundaryLast.x, y: upperBoundaryLast.y }
            ]
            setCoordTableData(blastAreaPoints)
            console.log('[BlastArea] 已填充爆区坐标数据（路径A）:', blastAreaPoints.length, '个点')

            // 持久化：把“发给 Canvas 的闭环数据”写入 store，保证爆区边界弹窗同源
            const slopeTopPointsForLoop = topPoints.map((pt, idx) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0,
            }))

            const upperBoundaryPointsForLoop = (upperBoundary.point_info || []).map((pt: any, idx: number) => ({
              // 若后端没有提供 id，则用 0（全部相同 id 时 canvas sort 不会打乱原始顺序）
              id: typeof pt?.id === "number" ? pt.id : 0,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0,
            }))

            const sortedTopForSig = [...slopeTopPointsForLoop].sort((a, b) => (a.id || 0) - (b.id || 0))
            const sortedUpperForSig = [...upperBoundaryPointsForLoop].sort((a, b) => (a.id || 0) - (b.id || 0))
            const loopSignature = computeBlastBoundaryConfigSignature(
              sortedTopForSig.map((p) => ({ x: p.x, y: p.y })),
              sortedUpperForSig.map((p) => ({ x: p.x, y: p.y }))
            )
            const nTop = slopeTopPointsForLoop.length
            const nUpper = upperBoundaryPointsForLoop.length
            const logicalGroupsForLoop = buildBlastBoundaryLogicalGroups(nTop, nUpper)
            const logicalLen = logicalGroupsForLoop.length
            const totalMicroForLoop =
              Math.max(0, nTop - 1) + 1 + Math.max(0, nUpper - 1) + 1
            const defaultLogicalTypes = buildDefaultLogicalSegmentTypes(logicalGroupsForLoop)
            const hasPersistedForLoop = boundaryConfigSignature === loopSignature
            const segmentTypesForLoop =
              hasPersistedForLoop && boundarySegmentTypes.length === totalMicroForLoop
                ? boundarySegmentTypes.map((type) => normalizeBoundaryType(type))
                : hasPersistedForLoop && boundarySegmentTypes.length === logicalLen
                  ? expandLogicalSegmentTypesToMicro(
                      boundarySegmentTypes.map((type) => normalizeBoundaryType(type)),
                      logicalGroupsForLoop,
                      totalMicroForLoop
                    )
                  : expandLogicalSegmentTypesToMicro(
                      defaultLogicalTypes,
                      logicalGroupsForLoop,
                      totalMicroForLoop
                    )
            setBlastBoundaryLoop({
              signature: loopSignature,
              slopeTopPoints: slopeTopPointsForLoop,
              upperBoundaryPoints: upperBoundaryPointsForLoop,
            })

            eventBus.emit('createBlastAreaClosedLoop', {
              slopeTopPoints: slopeTopPointsForLoop,
              upperBoundaryPoints: upperBoundary.point_info,
              segmentTypes: segmentTypesForLoop
            })
            console.log('[BlastArea] 已请求绘制爆区闭环（路径A）')

            setBlastAreaPlaneAvailable(true)
          } else {
            console.warn('[BlastArea] 路径A数据不足（坡顶点或上边界线不足），无法创建爆区闭环')
            setBlastAreaPlaneAvailable(false)
          }
          
          // 通知Canvas3D显示边界线
          eventBus.emit('displayBoundaryLines', data.slope_boundary_lines);
        } else {
          console.warn('[BlastArea] 后端返回成功但无边界线数据');
          alert('处理成功，但未能生成边界线。可能是选区内的点云数据不足或不符合边坡特征。');
        }
        
        // 处理网格边界线数据（如果有）- 存储数据供工具栏按钮使用，不立即显示
        if (data.mesh_boundary_lines && data.mesh_boundary_lines.length > 0) {
          console.log('[BlastArea] 收到网格边界线数据:', data.mesh_boundary_lines.length, '条');
          // 存储网格边界线数据到eventBus状态，供工具栏"网格边界"按钮使用
          eventBus.setState('meshBoundaryLinesData', data.mesh_boundary_lines);
          console.log('[BlastArea] 网格边界线数据已存储，等待用户点击工具栏"网格边界"按钮显示');
        }
        
        console.log('[BlastArea] 后端处理成功');
        
        // 显示结果信息
        if (data.result_info) {
          console.log('[BlastArea] 处理结果:', data.result_info);
        }
      } else {
        console.error('[BlastArea] 后端处理失败:', data.error);
        alert('处理失败: ' + (data.error || '未知错误'));
      }
    } catch (error) {
      console.error('[BlastArea] 调用后端API出错:', error);
      alert('处理出错: ' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setIsProcessing(false);
    }
  }, []);

  // 处理确定并绘图 - 框选爆区
  const handleDrawBlastArea = () => {
    // 如果正在选点模式，弹出确认弹窗
    if (isSelectingPoints) {
      setShowConfirmDialog(true);
      return;
    }
    
    // 执行实际的绘图逻辑
    executeDrawBlastArea();
  };
  
  // 实际执行绘图的函数
  const executeDrawBlastArea = () => {
    // 如果有手动选点数据，优先调用后端API
    if (hasManualSelectionPoints) {
      // 关闭选点模式
      setIsSelectingPoints(false);
      eventBus.emit('disableSlopePointSelection');
      callBackendAPI();
      return;
    }
    
    // 否则使用表格中的坐标数据
    if (!hasValidCoordData) return;
    
    // 发送坐标点到Canvas进行标记
    eventBus.emit('markCoordinatePoints', coordTableData);
    console.log('发送爆区坐标点:', coordTableData);
  };
  
  // 确认弹窗 - 确定按钮
  const handleConfirmDialogOk = () => {
    setShowConfirmDialog(false);
    // 关闭选点模式
    setIsSelectingPoints(false);
    eventBus.emit('disableSlopePointSelection');
    // 执行绘图
    executeDrawBlastArea();
  };
  
  // 确认弹窗 - 取消按钮
  const handleConfirmDialogCancel = () => {
    setShowConfirmDialog(false);
  };

  // 处理确定并绘图 - 坡顶坡脚线（使用后端返回的边界线数据绘制）
  const handleDrawSlopeLine = () => {
    // 优先使用后端返回的边界线数据
    const hasUpperBoundary = upperBoundaryData.length > 0;
    const hasLowerBoundary = lowerBoundaryData.length > 0;
    
    if (!hasUpperBoundary && !hasLowerBoundary) {
      alert('没有边界线数据，请先完成框选爆区的识别操作');
      return;
    }

    // 再次点击：关闭坡顶坡脚线并恢复闭环线
    if (showSlopeLinesInCanvas) {
      eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
      setShowSlopeLinesInCanvas(false)
      return
    }

    // 首次点击：显示坡顶坡脚线并隐藏闭环线，避免重叠冲突
    const topLinePoints = upperBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    const bottomLinePoints = lowerBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    eventBus.emit('drawSlopeLines', { topPoints: topLinePoints, bottomPoints: bottomLinePoints })
    eventBus.emit("setBlastAreaClosedLoopVisible", false)
    setShowSlopeLinesInCanvas(true)
  };

  // 保存边界修改：保存“线段类型”配置（第3点）
  const handleSaveBoundaryChanges = () => {
    if (!hasBoundaryLineModified) return
    // TODO: 后续可以把 segmentTypes 与每条线段的坐标/序号发送给后端或写入store
    console.log("[BlastArea] 保存边界线段类型配置:", segmentTypes)
    initialSegmentTypesRef.current = [...segmentTypes]
    setHasBoundaryLineModified(false)
  }

  // 处理显示/关闭爆区平面图（复用 Network 顺序图按钮的切换写法）
  const handleToggleBlastAreaPlane = useCallback(() => {
    const nextOpen = !showBlastAreaPlane
    setShowBlastAreaPlane(nextOpen)
    // 打开平面图时恢复闭环显示，并关闭坡顶坡脚线，避免视觉冲突
    if (nextOpen) {
      if (showSlopeLinesInCanvas) {
        eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
        setShowSlopeLinesInCanvas(false)
      }
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
    }
  }, [showBlastAreaPlane, showSlopeLinesInCanvas])

  // 同步手动选点结果到表格
  // 使用 ref 追踪是否已经从后端获取过数据，避免手动选点覆盖后端数据
  const hasReceivedBackendDataRef = useRef(false)
  
  // 当后端返回边界线数据时，标记已获取后端数据
  React.useEffect(() => {
    if (upperBoundaryData.length > 0 || lowerBoundaryData.length > 0) {
      hasReceivedBackendDataRef.current = true
      setSlopeDrawEnabled(true)
    }
  }, [upperBoundaryData, lowerBoundaryData])
  
  React.useEffect(() => {
    // 如果没有选点数据，不做任何操作
    if (!selectionPoints || selectionPoints.length === 0) {
      return
    }
    
    // 如果已经从后端获取过数据，不要用手动选点覆盖
    // 后端数据已经包含了完整的边界线信息
    if (hasReceivedBackendDataRef.current) {
      console.log('[BlastArea] 已有后端数据，跳过手动选点同步')
      return
    }

    const topPoints = selectionPoints.filter((p) => p.type === 'top')
    const bottomPoints = selectionPoints.filter((p) => p.type === 'bottom')

    if (topPoints.length) {
      const newTopData = topPoints.map((point, index) => ({
        id: index + 1,
        x: point.x,
        y: point.y,
      }))
      setSlopeTopData(newTopData)
      console.log('[BlastArea] 已填充坡顶数据:', newTopData)
    }

    if (bottomPoints.length) {
      const newBottomData = bottomPoints.map((point, index) => ({
        id: index + 1,
        x: point.x,
        y: point.y,
      }))
      setSlopeBottomData(newBottomData)
      console.log('[BlastArea] 已填充坡底数据:', newBottomData)
    }
  }, [selectionPoints])

  // 监听一键清除事件，重置所有模块的状态和数据
  React.useEffect(() => {
    const handleClearAll = () => {
      // 与 Canvas 一键清除对齐：先清空选点，避免本组件 selectionPoints effect 把表格再次写满
      useSelectionStore.getState().clearSelection()
      // 重置后端数据标记
      hasReceivedBackendDataRef.current = false
      // 重置分页
      setCoordTablePage(0)
      setSlopeTopPage(0)
      setSlopeBottomPage(0)
      // 清空本地输入缓存，否则表格仍显示旧数字（覆盖在 store 的 0 之上）
      setLocalInputs({})
      setEditedPoints(new Set())
      lastBoundarySignatureRef.current = ""
      // 重置所有表格数据和按钮状态到默认值
      resetState()

      setShowBlastAreaPlane(false)
      setBlastAreaPlaneAvailable(false)
      setShowSlopeLinesInCanvas(false)
      setHasBoundaryLineModified(false)
      setSegmentTypes([])
      setSelectedSegmentIndex(null)
      setSegmentPopoverState(null)
      setShowConfirmDialog(false)
      eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetState])

  // 组件挂载时，检查是否已有后端数据（从持久化存储恢复）
  React.useEffect(() => {
    if (upperBoundaryData.length > 0 || lowerBoundaryData.length > 0) {
      hasReceivedBackendDataRef.current = true
      console.log('[BlastArea] 从持久化存储恢复后端数据标记')
    }
  }, []) // 只在组件挂载时执行一次

  // 当有有效坐标数据或手动选点数据时，启用框选爆区绘图按钮
  React.useEffect(() => {
    const hasData = coordTableData.some(item => item.x !== 0 || item.y !== 0) || selectionPoints.length > 0
    setBlastAreaDrawEnabled(hasData)
  }, [coordTableData, selectionPoints, setBlastAreaDrawEnabled])

  // 爆区边界按钮可用态：基于持久化恢复的数据自动判定，避免切页返回后置灰
  React.useEffect(() => {
    const canOpenBoundaryPlane =
      blastBoundarySegments.length > 0
    setBlastAreaPlaneAvailable(canOpenBoundaryPlane)
    if (!canOpenBoundaryPlane && showBlastAreaPlane) {
      setShowBlastAreaPlane(false)
    }
  }, [blastBoundarySegments.length])

  // 注：本模块的“爆区平面图”改为弹窗内独立绘制，不再控制 Canvas3D 的闭环线显隐

  // 初始化并重绘：爆区边界选择弹窗（方案5：线段点击高亮 + 下拉菜单设置线段类型）
  React.useEffect(() => {
    if (!showBlastAreaPlane) return
    if (blastAreaPlaneAvailable !== true) return

    const segmentLen = blastBoundaryMicroCount
    if (segmentLen <= 0 || !blastBoundarySegments.length) return

    // 边界数据发生变化时，重置为“自由面边界”并清除未保存修改态
    const needReset =
      lastBoundarySignatureRef.current !== boundarySignature || segmentTypes.length !== segmentLen

    if (needReset) {
      lastBoundarySignatureRef.current = boundarySignature
      const hasPersisted =
        boundaryConfigSignature === boundarySignature &&
        Array.isArray(boundarySegmentTypes) &&
        boundarySegmentTypes.length === segmentLen

      const defaultTypes = expandLogicalSegmentTypesToMicro(
        buildDefaultLogicalSegmentTypes(blastBoundaryLogicalGroups),
        blastBoundaryLogicalGroups,
        segmentLen
      )
      // 兼容旧持久化：微段数量与逻辑段数量不一致时丢弃旧配置
      const legacyMicroPersisted =
        boundaryConfigSignature === boundarySignature &&
        Array.isArray(boundarySegmentTypes) &&
        boundarySegmentTypes.length === blastBoundaryMicroCount &&
        blastBoundaryMicroCount !== segmentLen
      // 兼容旧持久化：若历史全 FREE（旧逻辑）则迁移到新默认分配
      const persistedTypes = boundarySegmentTypes.map((type) => normalizeBoundaryType(type))
      const shouldMigrateFromLegacyAllFree =
        hasPersisted &&
        boundarySegmentTypes.every((t) => t === "FREE") &&
        defaultTypes.some((t) => t !== "FREE_FACE")

      const nextTypes =
        hasPersisted && !shouldMigrateFromLegacyAllFree && !legacyMicroPersisted
          ? ([...persistedTypes] as BoundarySegmentType[])
          : defaultTypes

      initialSegmentTypesRef.current = [...nextTypes]
      setSegmentTypes(nextTypes)
      setHasBoundaryLineModified(false)
    }

    // 每次打开弹窗先清空选择（避免用户以为之前选择仍然有效）
    setSelectedSegmentIndex(null)
    setSegmentPopoverState(null)
  }, [
    showBlastAreaPlane,
    blastAreaPlaneAvailable,
    blastBoundarySegments.length,
    blastBoundaryLogicalSegmentCount,
    blastBoundaryLogicalGroups,
    blastBoundaryMicroCount,
    boundarySignature,
    segmentTypes.length,
    boundaryConfigSignature,
    boundarySegmentTypes
  ])

  // 保存置灰：当 segmentTypes 与“打开弹窗时的初始类型”不一致才算已修改
  React.useEffect(() => {
    if (!showBlastAreaPlane) return
    const init = initialSegmentTypesRef.current
    if (!init.length) return
    const modified = segmentTypes.some((t, i) => (init[i] || "FREE_FACE") !== t)
    setHasBoundaryLineModified(modified)
  }, [segmentTypes, showBlastAreaPlane])

  React.useEffect(() => {
    if (!portalHost) return

    const unsubscribe = eventBus.on("displayBlastBoundaryHoles", (data?: {
      holes?: Array<{ seq?: number; x: number; y: number; z?: number }>
      highlightIndex?: number | null
    }) => {
      const nextHoles = (data?.holes || [])
        .map((hole, index) => ({
          seq: Number(hole.seq ?? index + 1),
          x: Number(hole.x),
          y: Number(hole.y),
          z: hole.z === undefined ? undefined : Number(hole.z),
        }))
        .filter((hole) => Number.isFinite(hole.x) && Number.isFinite(hole.y))

      setBlastBoundaryHoleMarkers(nextHoles)
      setHighlightedBlastBoundaryHole(data?.highlightIndex ?? null)
      if (nextHoles.length > 0) {
        setShowBlastAreaPlane(true)
      }
    })

    return () => unsubscribe()
  }, [portalHost])

  // 边界选择模块持久化（参考 blast-area/network 的 sessionStorage persist 逻辑）
  React.useEffect(() => {
    if (!boundarySignature || boundarySignature === "0") return
    if (!segmentTypes.length) return
    if (!blastBoundaryMicroCount) return
    setBoundaryConfig({
      signature: boundarySignature,
      segmentTypes,
    })
    eventBus.emit("updateBlastAreaClosedLoopSegmentTypes", {
      signature: boundarySignature,
      segmentTypes,
    })
  }, [
    boundarySignature,
    segmentTypes,
    setBoundaryConfig,
    blastBoundaryMicroCount,
  ])

  // 绘制爆区边界线段（2D canvas，复用拾取/高亮逻辑）
  React.useEffect(() => {
    if (!showBlastAreaPlane) return
    if (!blastAreaPlaneAvailable) return
    if (!blastBoundarySegments.length) return

    const canvas = blastBoundaryCanvasRef.current
    const wrap = blastBoundaryCanvasWrapRef.current
    if (!canvas || !wrap) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const width = Math.max(1, wrap.clientWidth)
    const height = Math.max(1, wrap.clientHeight)

    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    // 使用 CSS 像素坐标绘制
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const xs: number[] = []
    const ys: number[] = []
    blastBoundarySegments.forEach((seg) => {
      xs.push(seg.start.x, seg.end.x)
      ys.push(seg.start.y, seg.end.y)
    })

    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)

    const rangeX = maxX - minX || 1
    const rangeY = maxY - minY || 1

    const padX = Math.min(36, Math.max(24, Math.round(width * 0.04)))
    const padTop = 56
    const padBottom = 64
    const drawableWidth = Math.max(1, width - padX * 2)
    const drawableHeight = Math.max(1, height - padTop - padBottom)
    const scale = Math.min(drawableWidth / rangeX, drawableHeight / rangeY)

    // 居中显示：避免长宽比不一致时贴左上
    const drawWidth = rangeX * scale
    const drawHeight = rangeY * scale
    const offsetX = padX + (drawableWidth - drawWidth) / 2
    const offsetY = padTop + (drawableHeight - drawHeight) / 2
    const drawingLeftX = offsetX
    const drawingBottomY = offsetY + drawHeight

    const toScreen = (p: { x: number; y: number }) => ({
      x: (p.x - minX) * scale + offsetX,
      y: (maxY - p.y) * scale + offsetY
    })

    const screenSegments = blastBoundarySegments.map((seg) => {
      const s = toScreen(seg.start)
      const e = toScreen(seg.end)
      return { x1: s.x, y1: s.y, x2: e.x, y2: e.y }
    })
    segmentScreenCacheRef.current = screenSegments
    holeScreenCacheRef.current = blastBoundaryHoleMarkers.map((hole) => {
      const point = toScreen(hole)
      return { ...hole, sx: point.x, sy: point.y }
    })

    // 清屏（透明背景，不绘制额外底色/边框）
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = "#f8fafc"
    ctx.fillRect(0, 0, width, height)

    ctx.save()
    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)"
    ctx.lineWidth = 1
    const gridStep = 48
    for (let x = offsetX % gridStep; x < width; x += gridStep) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    for (let y = offsetY % gridStep; y < height; y += gridStep) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
    ctx.restore()

    if (blastBoundaryHoleMarkers.length > 0) {
      const statText = showBlastBoundaryHoleLabels
        ? `炮孔 ${blastBoundaryHoleMarkers.length} 个 · 编号每 ${holeLabelStep} 个显示`
        : `炮孔 ${blastBoundaryHoleMarkers.length} 个 · 序号已隐藏`
      ctx.save()
      ctx.font = "600 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      const statWidth = Math.max(208, ctx.measureText(statText).width + 28)
      const statHeight = 30
      const statX = drawingLeftX-48
      const statY = Math.max(10, offsetY - statHeight - 10)
      const statRadius = 15

      ctx.beginPath()
      ctx.moveTo(statX + statRadius, statY)
      ctx.lineTo(statX + statWidth - statRadius, statY)
      ctx.quadraticCurveTo(statX + statWidth, statY, statX + statWidth, statY + statRadius)
      ctx.lineTo(statX + statWidth, statY + statHeight - statRadius)
      ctx.quadraticCurveTo(statX + statWidth, statY + statHeight, statX + statWidth - statRadius, statY + statHeight)
      ctx.lineTo(statX + statRadius, statY + statHeight)
      ctx.quadraticCurveTo(statX, statY + statHeight, statX, statY + statHeight - statRadius)
      ctx.lineTo(statX, statY + statRadius)
      ctx.quadraticCurveTo(statX, statY, statX + statRadius, statY)
      ctx.closePath()
      ctx.fillStyle = "rgba(255, 255, 255, 0.86)"
      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)"
      ctx.lineWidth = 1
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = "#334155"
      ctx.textAlign = "left"
      ctx.textBaseline = "middle"
      ctx.fillText(statText, statX + 14, statY + statHeight / 2)
      ctx.restore()
    }

    for (let i = 0; i < screenSegments.length; i++) {
      const s = screenSegments[i]
      const isSelected = selectedSegmentIndex !== null && selectedSegmentIndex === i
      const type = segmentTypes[i] || "FREE_FACE"

      ctx.beginPath()
      ctx.moveTo(s.x1, s.y1)
      ctx.lineTo(s.x2, s.y2)

      if (selectedSegmentIndex === null) {
        // 未选中时直接按线段类型显示颜色（不再全灰）
        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 1
        ctx.lineWidth = 2
      } else if (isSelected) {
        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 1
        ctx.lineWidth = 4
      } else {
        // 其他线段保持类型色，仅降低透明度
        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 2
      }

      ctx.stroke()
      ctx.globalAlpha = 1
    }

    // 提示（默认无面板时，仍然给一句轻提示）
    if (blastBoundaryHoleMarkers.length > 0) {
      const markerRadius = blastBoundaryHoleMarkers.length > 220 ? 4.5 : 5.5
      holeScreenCacheRef.current.forEach((hole) => {
        const point = { x: hole.sx, y: hole.sy }
        const isHighlighted = highlightedBlastBoundaryHole !== null && highlightedBlastBoundaryHole === hole.seq
        const shouldShowLabel =
          showBlastBoundaryHoleLabels &&
          !isHighlighted &&
          (
            hole.seq === 1 ||
            hole.seq === blastBoundaryHoleMarkers.length ||
            hole.seq % holeLabelStep === 0
          )

        ctx.save()
        ctx.beginPath()
        ctx.arc(point.x, point.y, isHighlighted ? markerRadius + 7 : markerRadius + 3, 0, Math.PI * 2)
        ctx.fillStyle = isHighlighted ? "rgba(220, 38, 38, 0.16)" : "rgba(37, 99, 235, 0.12)"
        ctx.fill()

        ctx.beginPath()
        ctx.arc(point.x, point.y, isHighlighted ? markerRadius + 2 : markerRadius, 0, Math.PI * 2)
        ctx.fillStyle = isHighlighted ? "#dc2626" : "#2563eb"
        ctx.fill()
        ctx.lineWidth = 1.75
        ctx.strokeStyle = "#ffffff"
        ctx.stroke()

        if (!shouldShowLabel) {
          ctx.restore()
          return
        }

        const label = String(hole.seq)
        ctx.font = `${isHighlighted ? "700" : "650"} 11px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial`
        const textWidth = Math.max(22, ctx.measureText(label).width + 12)
        const labelHeight = 18
        const labelX = Math.min(width - textWidth - 10, Math.max(10, point.x + 8))
        const labelY = Math.min(height - labelHeight - 10, Math.max(10, point.y - 20))
        const radius = 9

        ctx.beginPath()
        ctx.moveTo(labelX + radius, labelY)
        ctx.lineTo(labelX + textWidth - radius, labelY)
        ctx.quadraticCurveTo(labelX + textWidth, labelY, labelX + textWidth, labelY + radius)
        ctx.lineTo(labelX + textWidth, labelY + labelHeight - radius)
        ctx.quadraticCurveTo(labelX + textWidth, labelY + labelHeight, labelX + textWidth - radius, labelY + labelHeight)
        ctx.lineTo(labelX + radius, labelY + labelHeight)
        ctx.quadraticCurveTo(labelX, labelY + labelHeight, labelX, labelY + labelHeight - radius)
        ctx.lineTo(labelX, labelY + radius)
        ctx.quadraticCurveTo(labelX, labelY, labelX + radius, labelY)
        ctx.closePath()
        ctx.fillStyle = isHighlighted ? "#dc2626" : "rgba(30, 64, 175, 0.88)"
        ctx.fill()

        ctx.fillStyle = "#ffffff"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(label, labelX + textWidth / 2, labelY + labelHeight / 2 + 0.5)
        ctx.restore()
      })
    }

    const targetScaleWidth = Math.min(180, Math.max(84, width * 0.14))
    const rawWorldLength = targetScaleWidth / scale
    const exponent = Math.floor(Math.log10(rawWorldLength || 1))
    const base = Math.pow(10, exponent)
    const normalized = rawWorldLength / base
    const niceMultiplier = normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1
    const worldScaleLength = niceMultiplier * base
    const scaleBarWidth = Math.max(42, worldScaleLength * scale)
    const scaleBarX = drawingLeftX
    const scaleBarY = Math.min(height - 28, drawingBottomY + 28)
    const scaleLabel = formatScaleLabel(worldScaleLength)

    ctx.save()
    ctx.lineCap = "round"
    ctx.strokeStyle = "rgba(15, 23, 42, 0.78)"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(scaleBarX, scaleBarY)
    ctx.lineTo(scaleBarX + scaleBarWidth, scaleBarY)
    ctx.stroke()
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(scaleBarX, scaleBarY - 5)
    ctx.lineTo(scaleBarX, scaleBarY + 5)
    ctx.moveTo(scaleBarX + scaleBarWidth, scaleBarY - 5)
    ctx.lineTo(scaleBarX + scaleBarWidth, scaleBarY + 5)
    ctx.stroke()
    ctx.font = "600 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)"
    ctx.textAlign = "center"
    ctx.textBaseline = "bottom"
    ctx.fillText(scaleLabel, scaleBarX + scaleBarWidth / 2, scaleBarY - 7)
    ctx.restore()

    if (selectedSegmentIndex === null) {
      ctx.fillStyle = "rgba(100, 116, 139, 0.9)"
      ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      ctx.textAlign = "center"
      ctx.fillText("点击边界链选择类型", width / 2, 18)
    }
  }, [
    showBlastAreaPlane,
    blastAreaPlaneAvailable,
    blastBoundarySegments,
    boundarySignature,
    selectedSegmentIndex,
    segmentTypes,
    blastBoundaryMicroCount,
    blastBoundaryHoleMarkers,
    highlightedBlastBoundaryHole,
    holeLabelStep,
    showBlastBoundaryHoleLabels
  ])

  // 拾取线段：点击线段则选中并弹出类型切换浮层；点击空白则关闭浮层
  React.useEffect(() => {
    if (!showBlastAreaPlane) return

    const canvas = blastBoundaryCanvasRef.current
    if (!canvas) return

    const handlePointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top

      const cache = segmentScreenCacheRef.current
      if (!cache || cache.length === 0) return

      const holeCache = holeScreenCacheRef.current
      if (holeCache.length > 0) {
        const markerRadius = holeCache.length > 220 ? 4.5 : 5.5
        const holeThreshold = Math.max(12, markerRadius + 7)
        let minHoleDist = Infinity
        let holeCandidate: (BlastBoundaryHoleMarker & { sx: number; sy: number }) | null = null
        for (const hole of holeCache) {
          const dist = Math.hypot(px - hole.sx, py - hole.sy)
          if (dist < minHoleDist) {
            minHoleDist = dist
            holeCandidate = hole
          }
        }

        if (holeCandidate && minHoleDist <= holeThreshold) {
          setHighlightedBlastBoundaryHole(holeCandidate.seq)
          setSelectedSegmentIndex(null)
          setSegmentPopoverState(null)
          setBlastBoundaryObjectTooltip({
            kind: "hole",
            seq: holeCandidate.seq,
            x: holeCandidate.x,
            y: holeCandidate.y,
            z: holeCandidate.z,
            clientX: rect.left + holeCandidate.sx + 16,
            clientY: rect.top + holeCandidate.sy,
          })
          eventBus.emit("selectBlastBoundaryHole", { index: holeCandidate.seq })
          return
        }
      }

      const pointToSegmentDistance = (
        x: number,
        y: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number
      ) => {
        const dx = x2 - x1
        const dy = y2 - y1
        if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1)
        const t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
        const tClamped = Math.max(0, Math.min(1, t))
        const closestX = x1 + tClamped * dx
        const closestY = y1 + tClamped * dy
        return Math.hypot(x - closestX, y - closestY)
      }

      let minDist = Infinity
      let candidate = -1
      for (let i = 0; i < cache.length; i++) {
        const seg = cache[i]
        const dist = pointToSegmentDistance(px, py, seg.x1, seg.y1, seg.x2, seg.y2)
        if (dist < minDist) {
          minDist = dist
          candidate = i
        }
      }

      const threshold = 8 // CSS px
      if (candidate >= 0 && minDist <= threshold) {
        selectBlastBoundarySegment(candidate)
      } else {
        setSelectedSegmentIndex(null)
        setSegmentPopoverState(null)
        setBlastBoundaryObjectTooltip(null)
      }
    }

    canvas.addEventListener("pointerdown", handlePointerDown)
    return () => {
      canvas.removeEventListener("pointerdown", handlePointerDown)
    }
  }, [showBlastAreaPlane, selectBlastBoundarySegment])

  // 窗口缩放或画布区域尺寸变化时，按同一套法向逻辑刷新锚点（避免浮层与线脱节）
  React.useEffect(() => {
    if (!showBlastAreaPlane || selectedSegmentIndex === null) return
    const canvas = blastBoundaryCanvasRef.current
    const wrap = blastBoundaryCanvasWrapRef.current
    if (!canvas) return

    const refreshAnchor = () => {
      const cache = segmentScreenCacheRef.current
      const idx = selectedSegmentIndex
      if (!cache?.length || idx === null) return
      const rect = canvas.getBoundingClientRect()
      const next = buildBlastSingleSegmentPopoverState(cache, idx, rect)
      if (next) {
        setSegmentPopoverState(next)
        showBoundarySegmentTooltip(idx, {
          clientX: next.refClientX,
          clientY: next.refClientY,
        })
      }
    }

    let timeoutId: ReturnType<typeof setTimeout>
    const debounced = () => {
      clearTimeout(timeoutId)
      timeoutId = setTimeout(refreshAnchor, 80)
    }

    window.addEventListener("resize", debounced)
    const ro =
      wrap && typeof ResizeObserver !== "undefined" ? new ResizeObserver(debounced) : null
    if (wrap && ro) ro.observe(wrap)

    return () => {
      clearTimeout(timeoutId)
      window.removeEventListener("resize", debounced)
      ro?.disconnect()
    }
  }, [showBlastAreaPlane, selectedSegmentIndex, showBoundarySegmentTooltip])

  // 点击画布外空白处关闭浮层（不影响在弹层内操作）
  const segmentTypePopoverRef = useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    if (!showBlastAreaPlane) return

    const handleDocPointerDown = (e: PointerEvent) => {
      const canvas = blastBoundaryCanvasRef.current
      if (!canvas) return

      const pop = segmentTypePopoverRef.current
      const objectTooltip = blastBoundaryObjectTooltipRef.current
      const target = e.target as Node

      // 点在弹层内：不关闭
      if (pop && pop.contains(target)) return
      if (objectTooltip && objectTooltip.contains(target)) return
      // 点在画布内：交给画布拾取逻辑
      if (canvas.contains(target)) return

      closeBlastSegmentPopover()
    }

    document.addEventListener("pointerdown", handleDocPointerDown)
    return () => document.removeEventListener("pointerdown", handleDocPointerDown)
  }, [showBlastAreaPlane, closeBlastSegmentPopover])

  // 处理文件导入
  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    
    if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      // 处理Excel文件
      handleExcelImport(file);
    } else if (fileExtension === 'dwg' || fileExtension === 'dxf') {
      // 处理CAD文件
      handleCADImport(file);
    } else {
      alert('不支持的文件格式，请选择Excel文件(.xlsx, .xls)或CAD文件(.dwg, .dxf)');
    }
    
    // 清空input值，允许重复选择同一文件
    event.target.value = '';
  };

  // 处理Excel文件导入
  const handleExcelImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        // 这里可以集成Excel解析库，如xlsx
        // 暂时使用简单的文本解析作为示例
        const text = e.target?.result as string;
        console.log('Excel文件内容:', text);
        
        // 模拟解析Excel数据
        const currentLength = coordTableData.length;
        const mockData = [
          { id: currentLength + 1, x: 100, y: 200 },
          { id: currentLength + 2, x: 150, y: 250 },
          { id: currentLength + 3, x: 200, y: 300 }
        ];
        
        setCoordTableData([...coordTableData, ...mockData]);
        alert('Excel文件导入成功！');
      } catch (error) {
        console.error('Excel文件解析失败:', error);
        alert('Excel文件解析失败，请检查文件格式');
      }
    };
    reader.readAsText(file);
  };

  // 处理CAD文件导入
  const handleCADImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        console.log('CAD文件内容:', text);
        
        // 模拟解析CAD数据
        const currentLength = coordTableData.length;
        const mockData = [
          { id: currentLength + 1, x: 300, y: 400 },
          { id: currentLength + 2, x: 350, y: 450 },
          { id: currentLength + 3, x: 400, y: 500 }
        ];
        
        setCoordTableData([...coordTableData, ...mockData]);
        alert('CAD文件导入成功！');
      } catch (error) {
        console.error('CAD文件解析失败:', error);
        alert('CAD文件解析失败，请检查文件格式');
      }
    };
    reader.readAsText(file);
  };


  return (
    <Block $style={{ flex: 1, height: embedded ? "100%" : undefined, display: "flex", flexDirection: "column" }}>
      {/* 顶部标题区域 */}
      {showHeader && (
      <Block>
        <Block
          $style={{
            display: "flex",
            alignItems: "center",
            fontWeight: 500,
            justifyContent: "space-between",
            padding: "1.4rem 1.5rem 0.6rem",
          }}
        >
          <Block
            $style={{
              ...panelTitleContainerStyle,
              paddingBottom: "7px",
              marginBottom: "0px"
            } as any}
          >
            <span style={panelTitleNumberStyle}>2</span>
            <span style={panelTitleStyle}>二维爆区规划</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      )}
      
      {/* 可滚动的内容区域 */}
      <ContentWrapper {...contentWrapperProps}>
        <Block padding={embedded ? "0" : "0 1.5rem 0"}>
          
          {showManualBoundary && (
          <Block $style={{ ...(containerSpacingStyle as any), position: "relative" }} marginTop="0">
            <Block
              $style={{
                position: "absolute",
                left: 0,
                top: "0px",
                bottom: "0px",
                width: "16px",
                display: "none"
              }}
            >
              <Block
                $style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: "2px",
                  height: "calc(50% - 8px)",
                  transform: "translate(-50%, -50%)",
                }}
              >
                <Block
                  $style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: "2px",
                    height: "calc(100% - 6px)",
                    backgroundColor: step1ConnectorColor,
                  }}
                />
                <Block
                  $style={{
                    position: "absolute",
                    left: "50%",
                    bottom: 0,
                    transform: "translateX(-50%)",
                    width: 0,
                    height: 0,
                    borderLeft: "4px solid transparent",
                    borderRight: "4px solid transparent",
                    borderTop: `6px solid ${step1ConnectorColor}`,
                  }}
                />
              </Block>
              <Block
                $style={{
                  position: "absolute",
                  left: 0,
                  top: "19px",
                  transform: "translateY(-50%)",
                  boxSizing: "border-box",
                  width: "16px",
                  height: "16px",
                  borderRadius: "50%",
                  backgroundColor: "transparent",
                  border: `2px solid ${
                    step1Done
                      ? stepColorDone
                      : step1InProgress
                        ? stepColorActive
                        : stepColorPending
                  }`,
                  color:
                    step1Done || step1InProgress ? stepTextPrimary : stepTextMuted,
                  fontSize: "10px",
                  fontWeight: 600,
                  lineHeight: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <span style={{ display: "block", transform: "translateY(-1px)" }}>1</span>
              </Block>
            </Block>

          {/* 手动定义爆破区域边界(段) */}
          <Block $style={{ marginBottom: "0.75rem" }} marginTop="0">
            <div style={manualBoundaryImportActionsStyle}>
              <label style={manualBoundaryImportButtonStyle}>
                <span style={manualBoundaryImportDotStyle} />
                <span>{"CAD导入"}</span>
                <input
                  type="file"
                  accept=".dwg,.dxf"
                  onChange={(event) => handleManualBoundaryFileImportImplemented("cad", event)}
                  style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                />
              </label>
              <label style={manualBoundaryImportButtonStyle}>
                <span style={manualBoundaryImportDotRedStyle} />
                <span>{"CSV导入"}</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={(event) => handleManualBoundaryFileImportImplemented("csv", event)}
                  style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                />
              </label>
            </div>

            <Block $style={sectionTitleContainerStyle as any}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>手动定义爆破区域边界(段)</span>
            </Block>

            <div style={{ ...blastAreaTableContainerStyle, overflow: "hidden" }}>
              <table style={blastAreaTableStyle}>
                <thead>
                  <tr>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "16%" }}>控制点</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "12%" }}>x</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "12%" }}>y</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "12%" }}>z</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "18%" }}>边界线</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "30%" }}>边界类型</th>
                  </tr>
                </thead>
                <tbody>
                  {manualBoundaryRows.map((row, rowIndex) => {
                    const isRowSelected = selectedSegmentIndex === rowIndex
                    const rowCellStyle = isRowSelected
                      ? manualBoundarySelectedTableCellStyle
                      : manualBoundaryTableCellStyle

                    return (
                    <tr
                      key={row.id}
                      onClick={() => {
                        if (rowIndex < segmentScreenCacheRef.current.length) {
                          selectBlastBoundarySegment(rowIndex)
                        }
                      }}
                      style={{ cursor: rowIndex < segmentScreenCacheRef.current.length ? "pointer" : "default" }}
                    >
                      <td style={rowCellStyle}>{row.controlPoint}</td>
                      {(["x", "y", "z", "boundaryLine", "boundaryType"] as ManualBoundaryField[]).map((field) => {
                        const hasCoordinates = hasManualBoundaryCoordinates(row)

                        return (
                          <td key={field} style={rowCellStyle}>
                            {field === "boundaryLine" ? (
                              row.boundaryLine
                            ) : field === "boundaryType" ? (
                              hasCoordinates ? (
                                <select
                                  aria-label={`手动边界控制点${row.controlPoint}边界类型`}
                                  value={row.boundaryType === "-" ? "VARIABLE" : row.boundaryType}
                                  onChange={(e) => handleManualBoundaryChange(row.id, "boundaryType", normalizeBoundaryType(e.target.value))}
                                  style={manualBoundaryTypeSelectStyle}
                                >
                                  {SEGMENT_TYPE_OPTIONS.map((type) => (
                                    <option key={type} value={type}>
                                      {segmentTypeLabelMap[type]}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span style={manualBoundaryUnknownTypeStyle}>-</span>
                              )
                            ) : (
                              <input
                                type="text"
                                aria-label={`手动边界控制点${row.controlPoint}${field}`}
                                value={row[field]}
                                onChange={(e) => handleManualBoundaryChange(row.id, field, e.target.value)}
                                style={manualBoundaryTableInputStyle}
                              />
                            )}
                          </td>
                        )
                      })}
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div style={manualBoundaryControlsStyle}>
              <div style={manualBoundaryUndoRedoRowStyle}>
                <button
                  type="button"
                  aria-label="撤销"
                  onClick={handleManualBoundaryUndo}
                  disabled={manualBoundaryUndoStack.length === 0}
                  style={
                    manualBoundaryUndoStack.length === 0
                      ? manualBoundaryIconButtonDisabledStyle
                      : manualBoundaryIconButtonStyle
                  }
                >
                  <UndoIcon size={28} />
                </button>
                <button
                  type="button"
                  aria-label="重做"
                  onClick={handleManualBoundaryRedo}
                  disabled={manualBoundaryRedoStack.length === 0}
                  style={
                    manualBoundaryRedoStack.length === 0
                      ? manualBoundaryIconButtonDisabledStyle
                      : manualBoundaryIconButtonStyle
                  }
                >
                  <RedoIcon size={28} />
                </button>
                <button type="button" onClick={handleManualBoundaryClear} style={manualBoundaryClearButtonStyle}>
                  清空
                </button>
              </div>
              <div style={manualBoundaryControlRowStyle}>
                <button type="button" onClick={handleManualBoundaryAddPointOrLineImplemented} style={manualBoundaryWideButtonStyle}>
                  添加边界点/线
                </button>
              </div>
              <div style={manualBoundaryControlRowStyle}>
                <button type="button" onClick={handleManualBoundaryDrawPlaneImplemented} style={manualBoundaryPrimaryButtonStyle}>
                  确认并绘制爆区平面图
                </button>
              </div>
            </div>
          </Block>
          {/* 框选爆区平面范围 */}
          </Block>
          )}
          {showTailSections && (
          <>
          <Block $style={{ marginBottom: "0" }} marginTop="0">
            <Block $style={sectionTitleContainerStyle as any}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>爆区范围初步选取</span>
            </Block>
            
            {/* 导入坐标按钮 - 主按钮样式 */}
            <div style={{ marginBottom: "8px" }}>
              <div
                className={css(primaryButtonStyleWithPosition)}
              >
                <input
                  type="file"
                  accept=".xlsx,.xls,.dwg,.dxf"
                  onChange={handleFileImport}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer',
                    zIndex: 1
                  }}
                />
                <div style={primaryButtonTextStyle}>
                  导入坐标
                </div>
              </div>
            </div>

            {/* 坐标表格 - 带分页 */}
            <div style={{ marginBottom: 8, display: 'flex', alignItems: 'stretch' }}>
              <div style={{ ...blastAreaTableContainerStyle, flex: 1 }}>
                <table style={blastAreaTableStyle}>
                    <thead>
                      <tr>
                      <th style={{...blastAreaTableHeaderStyle, width: "33%"}}>ID</th>
                      <th style={{...blastAreaTableHeaderStyle, width: "33%"}}>X</th>
                      <th style={{...blastAreaTableHeaderStyle, width: "34%"}}>Y</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coordTableData
                        .slice(coordTablePage * PAGE_SIZE, (coordTablePage + 1) * PAGE_SIZE)
                        .map((item, idx) => (
                        <tr key={item.id}>
                        <td style={blastAreaTableCellStyle}>{coordTablePage * PAGE_SIZE + idx + 1}</td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                              aria-label={`坐标点${coordTablePage * PAGE_SIZE + idx + 1}的X值`}
                              value={localInputs[`${item.id}-x`] !== undefined 
                                ? localInputs[`${item.id}-x`] 
                                : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                              }
                              onFocus={(e) => {
                                const pointKey = `${item.id}-x`
                                const isDefaultValue = item.x === 0
                                const isNotEdited = !editedPoints.has(pointKey)
                                
                                if (isDefaultValue && isNotEdited) {
                                  e.target.select();
                                }
                              }}
                              onChange={(e) => {
                                const value = e.target.value;
                              coordInputHandler.handleInputChange(item.id, 'x', value, e);
                              }}
                              onBlur={(e) => {
                                coordInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  coordInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                  e.currentTarget.blur();
                                }
                              }}
                            style={blastAreaTableInputStyle}
                            />
                          </td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                              aria-label={`坐标点${coordTablePage * PAGE_SIZE + idx + 1}的Y值`}
                              value={localInputs[`${item.id}-y`] !== undefined 
                                ? localInputs[`${item.id}-y`] 
                                : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                              }
                              onFocus={(e) => {
                                const pointKey = `${item.id}-y`
                                const isDefaultValue = item.y === 0
                                const isNotEdited = !editedPoints.has(pointKey)
                                
                                if (isDefaultValue && isNotEdited) {
                                  e.target.select();
                                }
                              }}
                              onChange={(e) => {
                                const value = e.target.value;
                              coordInputHandler.handleInputChange(item.id, 'y', value, e);
                              }}
                              onBlur={(e) => {
                                coordInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  coordInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                  e.currentTarget.blur();
                                }
                              }}
                            style={blastAreaTableInputStyle}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              {/* 分页控制 - 右侧竖直排列，与表格样式统一 */}
              {coordTableData.length > PAGE_SIZE && (
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  backgroundColor: 'rgba(248, 252, 255, 0.6)',
                  backdropFilter: 'blur(25px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(25px) saturate(200%)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
                  marginLeft: '4px',
                  width: '22px',
                  overflow: 'hidden'
                }}>
                  <div
                    onClick={() => coordTablePage > 0 && setCoordTablePage(p => p - 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                      backgroundColor: 'transparent',
                      color: coordTablePage === 0 ? '#ccc' : '#666',
                      cursor: coordTablePage === 0 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∧
                  </div>
                  <div style={{ 
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px', 
                    color: '#666',
                    borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                    userSelect: 'none'
                  }}>
                    {coordTablePage + 1}/{Math.ceil(coordTableData.length / PAGE_SIZE)}
                  </div>
                  <div
                    onClick={() => coordTablePage < Math.ceil(coordTableData.length / PAGE_SIZE) - 1 && setCoordTablePage(p => p + 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'transparent',
                      color: coordTablePage >= Math.ceil(coordTableData.length / PAGE_SIZE) - 1 ? '#ccc' : '#666',
                      cursor: coordTablePage >= Math.ceil(coordTableData.length / PAGE_SIZE) - 1 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∨
                  </div>
                </div>
              )}
              </div>

            {/* 确定并绘图按钮 - 辅助按钮样式 */}
            <div style={{ marginTop: "16px", marginBottom: "0.5rem" }}>
              <div
                onClick={handleDrawBlastArea}
                className={css(blastAreaDrawEnabled ? auxiliaryButtonStyle : auxiliaryDisabledStyle)}
                style={{ cursor: blastAreaDrawEnabled && !isProcessing ? 'pointer' : 'not-allowed' }}
              >
                <div style={blastAreaDrawEnabled ? auxiliaryButtonTextStyle : disabledTextStyle}>
                  {isProcessing ? '处理中...' : '确定并绘图'}
                </div>
              </div>
            </div>

          </Block>

          {/* 智能识别坡顶坡脚线 */}
          <Block $style={{ ...(containerSpacingStyle as any), position: "relative" }}>
            <Block
              $style={{
                position: "absolute",
                left: 0,
                top: "0px",
                bottom: "0px",
                width: "16px",
                display: "none"
              }}
            >
              <Block
                $style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: "2px",
                  height: "calc(50% - 8px)",
                  transform: "translate(-50%, -50%)",
                }}
              >
                <Block
                  $style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: "2px",
                    height: "calc(100% - 6px)",
                    backgroundColor: step2ConnectorColor,
                  }}
                />
                <Block
                  $style={{
                    position: "absolute",
                    left: "50%",
                    bottom: 0,
                    transform: "translateX(-50%)",
                    width: 0,
                    height: 0,
                    borderLeft: "4px solid transparent",
                    borderRight: "4px solid transparent",
                    borderTop: `6px solid ${step2ConnectorColor}`,
                  }}
                />
              </Block>
              <Block
                $style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  boxSizing: "border-box",
                  width: "16px",
                  height: "16px",
                  borderRadius: "50%",
                  backgroundColor: "transparent",
                  border: `2px solid ${
                    step2Done
                      ? stepColorDone
                      : step2InProgress
                        ? stepColorActive
                        : stepColorPending
                  }`,
                  color:
                    step2Done || step2InProgress || step1Done
                      ? stepTextPrimary
                      : stepTextMuted,
                  fontSize: "10px",
                  fontWeight: 600,
                  lineHeight: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <span style={{ display: "block", transform: "translateY(-1px)" }}>2</span>
              </Block>
            </Block>
            <Block $style={sectionTitleContainerStyle as any}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>智能识别坡顶坡脚线</span>
              <div 
                style={typeDotHintStyle} 
                onMouseEnter={(e) => handleTooltipShow('slopeLineHint', e)}
                onMouseLeave={handleTooltipHide}
              >
                i
              </div>
            </Block>
            
            {/* 坡顶点表格 - 带分页 */}
            <div style={{ marginBottom: 6, display: 'flex', alignItems: 'stretch' }}>
              <div style={{ ...blastAreaTableContainerStyle, flex: 1 }}>
                <table style={blastAreaTableStyle}>
                  <thead>
                    <tr>
                      <th style={{...blastAreaTableHeaderStyle, width: "33%"}}>坡顶点</th>
                      <th style={{...blastAreaTableHeaderStyle, width: "33%"}}>X</th>
                      <th style={{...blastAreaTableHeaderStyle, width: "34%"}}>Y</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slopeTopData
                      .slice(slopeTopPage * PAGE_SIZE, (slopeTopPage + 1) * PAGE_SIZE)
                      .map((item, idx) => (
                      <tr key={`top-${item.id}`}>
                        <td style={blastAreaTableCellStyle}>{slopeTopPage * PAGE_SIZE + idx + 1}</td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡顶点${slopeTopPage * PAGE_SIZE + idx + 1}的X值`}
                            value={localInputs[`slopeTop-${item.id}-x`] !== undefined 
                              ? localInputs[`slopeTop-${item.id}-x`] 
                              : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeTop-${item.id}-x`
                              const isDefaultValue = item.x === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeTopInputHandler.handleInputChange(item.id, 'x', value, e);
                            }}
                            onBlur={(e) => {
                              slopeTopInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeTopInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={blastAreaTableInputStyle}
                          />
                        </td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡顶点${slopeTopPage * PAGE_SIZE + idx + 1}的Y值`}
                            value={localInputs[`slopeTop-${item.id}-y`] !== undefined 
                              ? localInputs[`slopeTop-${item.id}-y`] 
                              : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeTop-${item.id}-y`
                              const isDefaultValue = item.y === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeTopInputHandler.handleInputChange(item.id, 'y', value, e);
                            }}
                            onBlur={(e) => {
                              slopeTopInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeTopInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={blastAreaTableInputStyle}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 分页控制 - 右侧竖直排列，与表格样式统一 */}
              {slopeTopData.length > PAGE_SIZE && (
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  backgroundColor: 'rgba(248, 252, 255, 0.6)',
                  backdropFilter: 'blur(25px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(25px) saturate(200%)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
                  marginLeft: '4px',
                  width: '22px',
                  overflow: 'hidden'
                }}>
                  <div
                    onClick={() => slopeTopPage > 0 && setSlopeTopPage(p => p - 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                      backgroundColor: 'transparent',
                      color: slopeTopPage === 0 ? '#ccc' : '#666',
                      cursor: slopeTopPage === 0 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∧
                  </div>
                  <div style={{ 
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px', 
                    color: '#666',
                    borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                    userSelect: 'none'
                  }}>
                    {slopeTopPage + 1}/{Math.ceil(slopeTopData.length / PAGE_SIZE)}
                  </div>
                  <div
                    onClick={() => slopeTopPage < Math.ceil(slopeTopData.length / PAGE_SIZE) - 1 && setSlopeTopPage(p => p + 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'transparent',
                      color: slopeTopPage >= Math.ceil(slopeTopData.length / PAGE_SIZE) - 1 ? '#ccc' : '#666',
                      cursor: slopeTopPage >= Math.ceil(slopeTopData.length / PAGE_SIZE) - 1 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∨
                  </div>
                </div>
              )}
            </div>

            {/* 坡脚点表格 - 带分页 */}
            <div style={{ marginBottom: 8, display: 'flex', alignItems: 'stretch' }}>
              <div style={{ ...blastAreaTableContainerStyle, flex: 1 }}>
                <table style={blastAreaTableStyle}>
                  <thead>
                    <tr>
                      <th style={{...blastAreaTableHeaderStyle, width: "33%"}}>坡脚点</th>
                      <th style={{...blastAreaTableHeaderStyle, width: "33%"}}>X</th>
                      <th style={{...blastAreaTableHeaderStyle, width: "34%"}}>Y</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slopeBottomData
                      .slice(slopeBottomPage * PAGE_SIZE, (slopeBottomPage + 1) * PAGE_SIZE)
                      .map((item, idx) => (
                      <tr key={`bottom-${item.id}`}>
                        <td style={blastAreaTableCellStyle}>{slopeBottomPage * PAGE_SIZE + idx + 1}</td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡脚点${slopeBottomPage * PAGE_SIZE + idx + 1}的X值`}
                            value={localInputs[`slopeBottom-${item.id}-x`] !== undefined 
                              ? localInputs[`slopeBottom-${item.id}-x`] 
                              : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeBottom-${item.id}-x`
                              const isDefaultValue = item.x === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeBottomInputHandler.handleInputChange(item.id, 'x', value, e);
                            }}
                            onBlur={(e) => {
                              slopeBottomInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeBottomInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={blastAreaTableInputStyle}
                          />
                        </td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡脚点${slopeBottomPage * PAGE_SIZE + idx + 1}的Y值`}
                            value={localInputs[`slopeBottom-${item.id}-y`] !== undefined 
                              ? localInputs[`slopeBottom-${item.id}-y`] 
                              : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeBottom-${item.id}-y`
                              const isDefaultValue = item.y === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeBottomInputHandler.handleInputChange(item.id, 'y', value, e);
                            }}
                            onBlur={(e) => {
                              slopeBottomInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeBottomInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={blastAreaTableInputStyle}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 分页控制 - 右侧竖直排列，与表格样式统一 */}
              {slopeBottomData.length > PAGE_SIZE && (
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  backgroundColor: 'rgba(248, 252, 255, 0.6)',
                  backdropFilter: 'blur(25px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(25px) saturate(200%)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
                  marginLeft: '4px',
                  width: '22px',
                  overflow: 'hidden'
                }}>
                  <div
                    onClick={() => slopeBottomPage > 0 && setSlopeBottomPage(p => p - 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                      backgroundColor: 'transparent',
                      color: slopeBottomPage === 0 ? '#ccc' : '#666',
                      cursor: slopeBottomPage === 0 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∧
                  </div>
                  <div style={{ 
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px', 
                    color: '#666',
                    borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                    userSelect: 'none'
                  }}>
                    {slopeBottomPage + 1}/{Math.ceil(slopeBottomData.length / PAGE_SIZE)}
                  </div>
                  <div
                    onClick={() => slopeBottomPage < Math.ceil(slopeBottomData.length / PAGE_SIZE) - 1 && setSlopeBottomPage(p => p + 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'transparent',
                      color: slopeBottomPage >= Math.ceil(slopeBottomData.length / PAGE_SIZE) - 1 ? '#ccc' : '#666',
                      cursor: slopeBottomPage >= Math.ceil(slopeBottomData.length / PAGE_SIZE) - 1 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∨
                  </div>
                </div>
              )}
            </div>

            {/* 确定并绘图按钮 - 辅助按钮样式 */}
            <div style={{ marginTop: "16px", marginBottom: "0.5rem" }}>
              <div
                onClick={handleDrawSlopeLine}
                className={css(slopeDrawEnabled ? auxiliaryButtonStyle : auxiliaryDisabledStyle)}
                style={{ cursor: slopeDrawEnabled ? 'pointer' : 'not-allowed' }}
              >
                <div style={slopeDrawEnabled ? auxiliaryButtonTextStyle : disabledTextStyle}>
                  {showSlopeLinesInCanvas ? "再次点击关闭坡顶坡脚线" : "确定并绘图"}
                </div>
                </div>
            </div>
          </Block>

          {/* 边界设置 */}
          <Block $style={{ ...(containerSpacingStyle as any), position: "relative" }} marginTop="1rem">
              <Block
                $style={{
                  position: "absolute",
                  left: 0,
                  top: "0px",
                  bottom: "0px",
                  width: "16px",
                  display: "none"
                }}
              >
                <Block
                  $style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    boxSizing: "border-box",
                    width: "16px",
                    height: "16px",
                    borderRadius: "50%",
                    backgroundColor: "transparent",
                    border: `2px solid ${
                      step3Done
                        ? stepColorDone
                        : step3InProgress
                          ? stepColorActive
                          : stepColorPending
                    }`,
                    color:
                      step3Done || step3InProgress || step2Done
                        ? stepTextPrimary
                        : stepTextMuted,
                    fontSize: "10px",
                    fontWeight: 600,
                    lineHeight: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <span style={{ display: "block", transform: "translateY(-1px)" }}>3</span>
                </Block>
              </Block>

              <Block $style={sectionTitleContainerStyle as any}>
                <span style={sectionTitleBarStyle}></span>
                <span style={sectionTitleStyle}>边界设置</span>
              </Block>

              <div
                className={css(!blastAreaPlaneAvailable ? auxiliaryDisabledStyle : auxiliaryButtonStyle)}
                onClick={blastAreaPlaneAvailable ? handleToggleBlastAreaPlane : undefined}
                style={{ marginTop: "0.5rem", cursor: !blastAreaPlaneAvailable ? "not-allowed" : "pointer" }}
                title={
                  blastAreaPlaneAvailable
                    ? showBlastAreaPlane
                      ? "关闭爆区平面图"
                      : "在平面图中选择线段并配置边界类型"
                    : "请先完成前两步后再设置边界"
                }
              >
                <div style={!blastAreaPlaneAvailable ? disabledTextStyle : auxiliaryButtonTextStyle}>
                  {showBlastAreaPlane ? "关闭爆区平面图" : "打开爆区平面图"}
                </div>
              </div>

              <Block marginTop="0.75rem" $style={{ ...labelStyle, color: "#999", lineHeight: 1.6 } as any}>
                说明：选择爆区边界某一段后修改类型，系统将自动保存。
              </Block>
          </Block>
          </>
          )}

        </Block>
      </ContentWrapper>

      {/* 爆区边界选择弹窗（方案5：线段选择 + 下拉菜单设置类型） */}
      <div
        style={{
          position: "fixed",
          top: `${NAVBAR_HEIGHT}px`,
          left: `${SIDEBAR_WIDTH}px`,
          width: `calc(100% - ${SIDEBAR_WIDTH}px)`,
          height: `calc(100vh - ${NAVBAR_HEIGHT}px)`,
          background: "linear-gradient(180deg, rgba(248, 250, 252, 0.98) 0%, rgba(241, 245, 249, 0.98) 100%)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          zIndex: Z_INDEX.blastAreaPlane,
          boxShadow: "inset 1px 0 0 rgba(148, 163, 184, 0.22), 0 24px 80px rgba(15, 23, 42, 0.12)",
          transition: "all 0.3s cubic-bezier(.4,0,.2,1)",
          display: "flex",
          flexDirection: "column",
          padding: "18px 24px 24px",
          visibility: showBlastAreaPlane ? "visible" : "hidden",
          opacity: showBlastAreaPlane ? 1 : 0,
          clipPath: showBlastAreaPlane ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
          pointerEvents: showBlastAreaPlane ? "auto" : "none",
        }}
      >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 0 14px 0" }}>
            <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 600, color: "#333" }}>爆区边界选择</h2>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                onClick={() => setShowBlastBoundaryHoleLabels((prev) => !prev)}
                title={showBlastBoundaryHoleLabels ? "隐藏序号" : "显示序号"}
                style={{
                  height: "38px",
                  padding: "0 13px",
                  background: "rgba(255,255,255,0.9)",
                  border: "1px solid rgba(148, 163, 184, 0.44)",
                  borderRadius: "10px",
                  fontSize: "13px",
                  fontWeight: 600,
                  lineHeight: "36px",
                  cursor: "pointer",
                  color: "#0f172a",
                  whiteSpace: "nowrap",
                }}
              >
                {showBlastBoundaryHoleLabels ? "隐藏序号" : "显示序号"}
              </button>
              <button
                onClick={handleDownloadBlastBoundaryCanvas}
                title="下载图片"
                style={{
                  width: "38px",
                  height: "38px",
                  background: "rgba(255,255,255,0.9)",
                  border: "1px solid rgba(148, 163, 184, 0.44)",
                  borderRadius: "10px",
                  cursor: "pointer",
                  color: "#334155",
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <DownloadIcon size={18} />
              </button>
              <button
                onClick={closeBlastAreaPlane}
                title="关闭"
                style={{
                  width: "38px",
                  height: "38px",
                  background: "rgba(255,255,255,0.9)",
                  border: "1px solid rgba(148, 163, 184, 0.44)",
                  borderRadius: "10px",
                  fontSize: "20px",
                  lineHeight: "34px",
                  cursor: "pointer",
                  color: "#475569",
                  padding: 0,
                }}
              >
                ×
              </button>
            </div>
          </div>

          {/* 右上角图例 */}
          <div
            style={{
              position: "absolute",
              top: "92px",
              right: "48px",
              zIndex: Z_INDEX.blastAreaPlaneChild,
              background: "rgba(255,255,255,0.1)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              border: "1px solid rgba(148, 163, 184, 0.26)",
              borderRadius: "10px",
              padding: "10px 12px",
              display: "flex",
              flexDirection: "column",
              gap: "7px",
              minWidth: "142px",
              boxShadow: "0 14px 36px rgba(15, 23, 42, 0.10)",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 2 }}>图例</div>
            {SEGMENT_TYPE_OPTIONS.map((t) => (
              <div key={t} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: 12, color: "#374151" }}>
                <span
                  style={{
                    width: "18px",
                    height: "3px",
                    borderRadius: "2px",
                    background: segmentTypeColorMap[t],
                    display: "inline-block",
                  }}
                />
                <span>{segmentTypeLabelMap[t]}</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flex: 1 }}>
            <div
              ref={blastBoundaryCanvasWrapRef}
              style={{
                flex: 1,
                minWidth: 0,
                borderRadius: "12px",
                background: "#f8fafc",
                border: "1px solid rgba(148, 163, 184, 0.24)",
                overflow: "hidden",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.78), 0 18px 46px rgba(15, 23, 42, 0.08)",
              }}
            >
              <canvas
                ref={blastBoundaryCanvasRef}
                tabIndex={-1}
                aria-label="爆区边界平面图"
                style={{ width: "100%", height: "100%", display: "block" }}
              />
            </div>
          </div>

          {showBlastAreaPlane && blastBoundaryObjectTooltip && createPortal(
            <div
              ref={blastBoundaryObjectTooltipRef}
              style={{
                position: "fixed",
                left: blastBoundaryObjectTooltip.clientX,
                top: blastBoundaryObjectTooltip.clientY,
                transform:
                  blastBoundaryObjectTooltip.kind === "hole"
                    ? "translate(0, -50%)"
                    : "translate(-50%, -112%)",
                minWidth: blastBoundaryObjectTooltip.kind === "segment" ? "160px" : "90px",
                padding: "12px 14px",
                borderRadius: "10px",
                background: "rgba(239, 246, 255, 0.94)",
                border: "1px solid rgba(191, 219, 254, 0.92)",
                boxShadow: "0 12px 30px rgba(37, 99, 235, 0.18)",
                color: "#1e40af",
                zIndex: Z_INDEX.floatingPopover + 1,
                pointerEvents: blastBoundaryObjectTooltip.kind === "segment" ? "auto" : "none",
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial",
              }}
            >
              {blastBoundaryObjectTooltip.kind === "hole" ? (
                <>
                  <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.18 }}>
                    炮孔 #{blastBoundaryObjectTooltip.seq}
                  </div>
                  <div style={{ marginTop: 7, fontSize: 12, fontWeight: 700, color: "#64748b", lineHeight: 1.4 }}>
                    x {formatTooltipNumber(blastBoundaryObjectTooltip.x)}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", lineHeight: 1.4 }}>
                    y {formatTooltipNumber(blastBoundaryObjectTooltip.y)}
                  </div>
                  {Number.isFinite(blastBoundaryObjectTooltip.z) && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", lineHeight: 1.4 }}>
                      z {formatTooltipNumber(Number(blastBoundaryObjectTooltip.z))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.18 }}>
                    边界线 {manualBoundaryRows[blastBoundaryObjectTooltip.index]?.boundaryLine || `${blastBoundaryObjectTooltip.index + 1}`}
                  </div>
                  <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", flex: "0 0 auto" }}>类型：</span>
                    <select
                      aria-label={`边界线${manualBoundaryRows[blastBoundaryObjectTooltip.index]?.boundaryLine || blastBoundaryObjectTooltip.index + 1}类型`}
                      value={blastBoundaryObjectTooltip.type}
                      onChange={(e) => {
                        const nextType = normalizeBoundaryType(e.target.value)
                        const index = blastBoundaryObjectTooltip.index
                        setSegmentTypes((prev) =>
                          prev.map((t, i) => (i === index ? nextType : t))
                        )
                        setBlastBoundaryObjectTooltip((prev) =>
                          prev?.kind === "segment" && prev.index === index
                            ? { ...prev, type: nextType }
                            : prev
                        )
                        syncManualBoundaryRowsFromSegmentType(index, nextType)
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        flex: "1 1 auto",
                        minWidth: 0,
                        height: "24px",
                        border: "1px solid rgba(148, 163, 184, 0.38)",
                        borderRadius: "6px",
                        background: "rgba(255, 255, 255, 0.78)",
                        color: "#1e40af",
                        fontSize: 12,
                        fontWeight: 700,
                        outline: "none",
                        padding: "0 6px",
                        cursor: "pointer",
                      }}
                    >
                      {SEGMENT_TYPE_OPTIONS.map((type) => (
                        <option key={type} value={type}>
                          {segmentTypeLabelMap[type]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", lineHeight: 1.55 }}>
                    长度：约 {formatTooltipNumber(blastBoundaryObjectTooltip.length)} m
                  </div>
                </>
              )}
            </div>,
            document.body
          )}
        </div>
      
      {/* Portal Tooltip */}
      {activeTooltip && createPortal(
        <div
          style={{
            position: "fixed",
            left: tooltipPosition.x,
            top: tooltipPosition.y,
            transform: "translateX(-50%)",
            backgroundColor: "#333",
            color: "white",
            padding: "8px 12px",
            borderRadius: "4px",
            fontSize: "11px",
            whiteSpace: "normal",
            maxWidth: "300px",
            wordWrap: "break-word",
            zIndex: Z_INDEX.tooltip,
            pointerEvents: "none",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)"
          }}
        >
          {activeTooltip === 'slopeLineHint' && '可在3D模型上手动选点'}
        </div>,
        document.body
      )}
      
      {/* 确认弹窗 - 选点完成确认 */}
      {showConfirmDialog && createPortal(
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: Z_INDEX.modalBackdrop
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleConfirmDialogCancel();
            }
          }}
        >
          <div
            style={{
              position: "relative",
              zIndex: Z_INDEX.modalContent,
              backgroundColor: "white",
              borderRadius: "12px",
              padding: "24px",
              minWidth: "320px",
              maxWidth: "400px",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)"
            }}
          >
            <div style={{ 
              fontSize: "16px", 
              fontWeight: 600, 
              color: "#1a1a1a",
              marginBottom: "16px",
              textAlign: "center"
            }}>
              确认选点完成
            </div>
            <div style={{ 
              fontSize: "14px", 
              color: "#666",
              marginBottom: "24px",
              textAlign: "center",
              lineHeight: "1.5"
            }}>
              当前正在选点模式中，是否已完成选点？
              <br />
              点击"确定"将结束选点并开始处理数据。
            </div>
            <div style={{ 
              display: "flex", 
              gap: "12px",
              justifyContent: "center"
            }}>
              <div
                onClick={handleConfirmDialogCancel}
                className={css(secondaryButtonStyle)}
                style={{ width: "auto", minWidth: "80px" }}
              >
                <div style={secondaryButtonTextStyle}>取消</div>
              </div>
              <div
                onClick={handleConfirmDialogOk}
                className={css(primaryButtonStyle)}
                style={{ width: "auto", minWidth: "80px" }}
              >
                <div style={primaryButtonTextStyle}>确定</div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </Block>
  )
}
