import React, { useState, useCallback, useRef, useMemo, useEffect } from "react"
import type { Placement } from "@floating-ui/react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { createPortal } from "react-dom"
import { Z_INDEX } from "~/constants/zIndex"
import { BlastSegmentTypePopover } from "~/views/DesignEditor/components/Panels/panelItems/BlastSegmentTypePopover"
import {
  midpointOnPolylineChain,
  placementFromCanvasNormal,
} from "~/views/DesignEditor/components/Panels/panelItems/blastBoundaryGeometry"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import UndoIcon from "~/components/Icons/toolbar/Undo"
import RedoIcon from "~/components/Icons/toolbar/Redo"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import eventBus from "~/utils/eventBus"
import { useSelectionStore } from "~/store/selectionStore"
import { useToolbarStore } from "~/store/toolbarStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { blastAreaApi, type BoundaryType, type ManualBoundaryPoint, type SaveBlastAreaRequest } from "~/api/blastArea"
import { getFlaskApiUrl } from "~/utils/apiConfig"
import { parseValidateAndSubmit } from "~/utils/blastAreaCsvImport"
import { parseDxfBoundaryFile } from "~/utils/blastAreaDxfImport"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"
import ProjectManager from "~/utils/projectManager"
import { getProjectData } from "~/utils/projectDataManager"
import {
  buttonBaseStyle,
  buttonTextStyle,
  buttonContainerStyle,
  buttonColors,
  buttonEffects,
  buttonSizes,
  buttonTypography,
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
  compactPanelTableCellStyle,
  compactPanelTableHeaderStyle,
  compactPanelTableInputStyle,
  panelTableCellStyle,
  panelTableContainerStyle,
  panelTableHeaderStyle,
  panelTableInputStyle,
  panelTableStyle,
  tablePaginationButtonDisabledStyle,
  tablePaginationButtonStyle,
  tablePaginationContainerStyle,
  tablePaginationInputStyle,
  tablePaginationTextStyle,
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

function areBoundarySegmentTypesEqual(a: BoundaryType[], b: BoundaryType[]): boolean {
  return a.length === b.length && a.every((type, index) => type === b[index])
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
function computeBlastBoundaryConfigSignature(
  sortedTop: Array<{ x: number; y: number }>,
  sortedUpper?: Array<{ x: number; y: number }>
): string {
  const points = sortedUpper ? [...sortedTop, ...sortedUpper] : sortedTop
  if (points.length < 3) return "0"
  const first = points[0]
  const last = points[points.length - 1]
  return `loop|${points.length}|first:${first.x},${first.y}|last:${last.x},${last.y}`
}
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
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [isSavingManualBoundary, setIsSavingManualBoundary] = useState(false)
  const [coordTablePage, setCoordTablePage] = useState(1)
  const [slopeTopPage, setSlopeTopPage] = useState(1)
  const [slopeBottomPage, setSlopeBottomPage] = useState(1)
  const PAGE_SIZE = 4
  const getTotalTablePages = (rowCount: number) => Math.max(1, Math.ceil(rowCount / PAGE_SIZE))
  const clampTablePage = (page: number, rowCount: number) =>
    Math.min(Math.max(page, 1), getTotalTablePages(rowCount))
  const renderTablePagination = (
    rowCount: number,
    currentPage: number,
    setPage: React.Dispatch<React.SetStateAction<number>>
  ) => {
    const totalPages = getTotalTablePages(rowCount)
    if (totalPages <= 1) return null

    const handlePageChange = (page: number) => {
      setPage(clampTablePage(page, rowCount))
    }

    return (
      <div style={tablePaginationContainerStyle}>
        <button
          onClick={() => handlePageChange(1)}
          disabled={currentPage === 1}
          style={currentPage === 1 ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
        >
          首页
        </button>
        <button
          onClick={() => handlePageChange(currentPage - 1)}
          disabled={currentPage === 1}
          style={currentPage === 1 ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
        >
          上一页
        </button>
        <span style={tablePaginationTextStyle}>
          <input
            type="number"
            min="1"
            max={totalPages}
            value={currentPage}
            onChange={(e) => {
              const page = parseInt(e.target.value, 10)
              if (Number.isFinite(page)) {
                handlePageChange(page)
              }
            }}
            style={tablePaginationInputStyle}
          />
          / {totalPages}
        </span>
        <button
          onClick={() => handlePageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          style={currentPage === totalPages ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
        >
          下一页
        </button>
        <button
          onClick={() => handlePageChange(totalPages)}
          disabled={currentPage === totalPages}
          style={currentPage === totalPages ? tablePaginationButtonDisabledStyle : tablePaginationButtonStyle}
        >
          尾页
        </button>
      </div>
    )
  }

  useEffect(() => {
    setCoordTablePage((page) => clampTablePage(page, coordTableData.length))
  }, [coordTableData.length])

  useEffect(() => {
    setSlopeTopPage((page) => clampTablePage(page, slopeTopData.length))
  }, [slopeTopData.length])

  useEffect(() => {
    setSlopeBottomPage((page) => clampTablePage(page, slopeBottomData.length))
  }, [slopeBottomData.length])

  const buttonOverrides = baseUIButtonOverrides
  const selectedButtonOverrides = baseUISelectedButtonOverrides
  const dangerButtonOverrides = baseUIDangerButtonOverrides

  const blastAreaTableContainerStyle = panelTableContainerStyle
  const blastAreaTableStyle = panelTableStyle
  const blastAreaTableHeaderStyle = panelTableHeaderStyle
  const blastAreaTableCellStyle = panelTableCellStyle
  const blastAreaTableInputStyle = panelTableInputStyle
  const manualBoundaryTableHeaderStyle = compactPanelTableHeaderStyle
  const manualBoundaryTableCellStyle = compactPanelTableCellStyle
  const manualBoundaryTableInputStyle = compactPanelTableInputStyle
  const manualBoundarySelectedTableCellStyle: React.CSSProperties = {
    ...manualBoundaryTableCellStyle,
    backgroundColor: "rgba(40, 85, 252, 0.08)",
    color: "#1e3a8a",
    fontWeight: 700,
  }

  const manualBoundaryTypeSelectStyle: React.CSSProperties = {
    ...manualBoundaryTableInputStyle,
    border: "none",
    borderRadius: 0,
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
    color: manualBoundaryTableCellStyle.color,
    fontSize: "14px",
    lineHeight: 1
  }

  const manualBoundaryImportActionsStyle: React.CSSProperties = {
    marginBottom: "0.5rem"
  }

  const manualBoundaryImportGroupStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "stretch",
    width: "100%",
    height: "36px",
    border: "1px solid rgba(203, 213, 225, 0.95)",
    borderRadius: buttonSizes.borderRadius,
    backgroundColor: "#ffffff",
    overflow: "hidden",
    boxSizing: "border-box",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)"
  }

  const manualBoundaryImportButtonStyle: React.CSSProperties = {
    position: "relative",
    flex: "1 1 0",
    minWidth: 0,
    border: "none",
    backgroundColor: "transparent",
    color: "#334155",
    fontSize: buttonTypography.fontSize,
    fontWeight: buttonTypography.fontWeight,
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    cursor: "pointer",
    transition: buttonEffects.transition,
    whiteSpace: "nowrap",
    ":hover": {
      backgroundColor: "rgba(148, 163, 184, 0.08)",
    },
    ":active": {
      backgroundColor: "rgba(148, 163, 184, 0.18)",
    }
  }

  const manualBoundaryImportFileTypeStyle: React.CSSProperties = {
    fontSize: buttonTypography.fontSize,
    fontWeight: buttonTypography.fontWeight,
    color: "inherit",
    letterSpacing: "0"
  }

  const manualBoundaryImportDividerStyle: React.CSSProperties = {
    width: "1px",
    alignSelf: "stretch",
    backgroundColor: "rgba(203, 213, 225, 0.8)",
    flexShrink: 0
  }

  const manualBoundaryControlsStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    width: "100%",
    boxSizing: "border-box",
    marginTop: "8px",
    overflow: "hidden"
  }

  const manualBoundaryControlRowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box"
  }

  const manualBoundaryUndoRedoRowStyle: React.CSSProperties = {
    ...manualBoundaryControlRowStyle,
    justifyContent: "space-between"
  }

  const manualBoundaryUndoRedoGroupStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flex: "1 1 0",
    minWidth: 0
  }

  const manualBoundaryControlButtonStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
    height: "32px",
    padding: "0 10px",
    borderRadius: "16px",
    border: `1px solid ${buttonColors.secondaryBorder}`,
    backgroundColor: buttonColors.secondaryBg,
    color: buttonColors.textPrimary,
    fontSize: buttonTypography.fontSize,
    fontWeight: buttonTypography.fontWeightMedium,
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxSizing: "border-box",
    whiteSpace: "nowrap",
    transition: buttonEffects.transition,
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
    ":hover": {
      backgroundColor: "#f1f5f9",
      borderColor: "rgba(148, 163, 184, 0.42)",
    },
    ":active": {
      backgroundColor: "#e2e8f0",
      borderColor: "rgba(148, 163, 184, 0.52)",
    }
  }

  const manualBoundaryIconButtonStyle: React.CSSProperties = {
    ...manualBoundaryControlButtonStyle,
    padding: 0,
    borderRadius: "16px",
    border: `1px solid rgba(37, 99, 235, 0.14)`,
    backgroundColor: "#f8fafc",
    color: buttonColors.textPrimary,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxSizing: "border-box",
    flex: "1 1 0",
    flexShrink: 0
  }

  const manualBoundaryIconButtonDisabledStyle: React.CSSProperties = {
    ...manualBoundaryIconButtonStyle,
    color: buttonColors.textDisabled,
    cursor: "not-allowed",
    opacity: 0.7,
    ":hover": {
      backgroundColor: "#f8fafc",
      borderColor: "rgba(37, 99, 235, 0.14)",
    },
    ":active": {
      backgroundColor: "#f8fafc",
      borderColor: "rgba(37, 99, 235, 0.14)",
    }
  }

  const manualBoundaryClearButtonStyle: React.CSSProperties = {
    ...manualBoundaryControlButtonStyle,
    flex: "1 1 0",
    backgroundColor: "#ffffff",
    color: "#334155",
    borderColor: "rgba(148, 163, 184, 0.32)",
    ":hover": {
      backgroundColor: "#f8fafc",
      borderColor: "rgba(148, 163, 184, 0.42)",
    },
    ":active": {
      backgroundColor: "#f1f5f9",
      borderColor: "rgba(148, 163, 184, 0.52)",
    }
  }

  const manualBoundaryWideButtonStyle: React.CSSProperties = {
    ...manualBoundaryControlButtonStyle,
    width: "100%",
    flex: "0 0 100%"
  }

  const manualBoundaryPrimaryButtonStyle: React.CSSProperties = {
    ...manualBoundaryWideButtonStyle,
    borderColor: buttonColors.primary,
    backgroundColor: buttonColors.primary,
    color: buttonColors.text,
    boxShadow: "0 4px 12px rgba(40, 85, 252, 0.18)"
  }

  const [selectedModes, setSelectedModes] = useState<string[]>([])
  const [manualBoundaryUndoStack, setManualBoundaryUndoStack] = useState<ManualBoundaryRow[][]>([])
  const [manualBoundaryRedoStack, setManualBoundaryRedoStack] = useState<ManualBoundaryRow[][]>([])
  const [localInputs, setLocalInputs] = useState<{[key: string]: string}>({})
  const [editedPoints, setEditedPoints] = useState<Set<string>>(new Set())
  const [hasBoundaryLineModified, setHasBoundaryLineModified] = useState(false)
  const [showSlopeLinesInCanvas, setShowSlopeLinesInCanvas] = useState(false)
  type BoundarySegmentType = BoundaryType
  const [segmentTypes, setSegmentTypes] = useState<BoundarySegmentType[]>([])
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | null>(null)
  const [blastBoundaryHoleMarkers, setBlastBoundaryHoleMarkers] = useState<BlastBoundaryHoleMarker[]>([])
  const [highlightedBlastBoundaryHole, setHighlightedBlastBoundaryHole] = useState<number | null>(null)
  const showBlastBoundaryHoleLabels = true
  const [blastBoundaryObjectTooltip, setBlastBoundaryObjectTooltip] =
    useState<BlastBoundaryObjectTooltip | null>(null)
  const initialSegmentTypesRef = useRef<BoundarySegmentType[]>([])

  const blastBoundaryCanvasWrapRef = useRef<HTMLDivElement | null>(null)
  const blastBoundaryCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const segmentScreenCacheRef = useRef<Array<{ x1: number; y1: number; x2: number; y2: number }>>([])
  const holeScreenCacheRef = useRef<Array<BlastBoundaryHoleMarker & { sx: number; sy: number }>>([])
  const blastBoundaryObjectTooltipRef = useRef<HTMLDivElement | null>(null)
  const [blastAreaPlaneHost, setBlastAreaPlaneHost] = useState<HTMLElement | null>(null)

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

  useEffect(() => {
    const syncBlastAreaPlaneHost = () => {
      setBlastAreaPlaneHost(document.getElementById("blast-area-plane-canvas-host"))
    }

    syncBlastAreaPlaneHost()
    if (!showBlastAreaPlane) return

    const frame = window.requestAnimationFrame(syncBlastAreaPlaneHost)
    return () => window.cancelAnimationFrame(frame)
  }, [showBlastAreaPlane])
  const manualBoundaryLoopPoints = useMemo(() => {
    const points = manualBoundaryRows
      .filter((row) => hasManualBoundaryCoordinates(row))
      .map((row) => ({
        id: row.controlPoint,
        x: Number(row.x),
        y: Number(row.y),
        z: Number(row.z || 0),
        boundaryType: normalizeBoundaryType(row.boundaryType),
      }))

    if (points.length < 3) return []
    return [...points, { ...points[0] }]
  }, [manualBoundaryRows])

  const blastBoundarySegments = useMemo(() => {
    if (manualBoundaryLoopPoints.length < 4) return []

    const segments: Array<{ start: { x: number; y: number }; end: { x: number; y: number } }> = []
    for (let i = 0; i < manualBoundaryLoopPoints.length - 1; i++) {
      segments.push({
        start: manualBoundaryLoopPoints[i],
        end: manualBoundaryLoopPoints[i + 1],
      })
    }
    return segments
  }, [manualBoundaryLoopPoints])
  const blastBoundaryTopPointCount = useMemo(() => {
    return Math.max(0, manualBoundaryLoopPoints.length - 1)
  }, [manualBoundaryLoopPoints])
  const blastBoundaryUpperPointCount = useMemo(() => {
    return 0
  }, [])
  const blastBoundaryLogicalGroups = useMemo(
    () => [],
    []
  )
  const blastBoundaryLogicalSegmentCount = blastBoundaryLogicalGroups.length
  const blastBoundaryMicroCount = blastBoundarySegments.length

  const boundarySignature = useMemo(() => {
    if (!blastBoundarySegments.length) return "0"
    return computeBlastBoundaryConfigSignature(manualBoundaryLoopPoints.slice(0, -1))
  }, [
    blastBoundarySegments.length,
    manualBoundaryLoopPoints,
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
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{x: number, y: number}>({x: 0, y: 0})
  const createInputHandler = (prefix: string, updateFunction: (id: number, field: 'x' | 'y', value: number) => void) => {
    const handleInputChange = (pointId: number, field: 'x' | 'y', value: string, event?: React.ChangeEvent<HTMLInputElement>) => {
      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      setEditedPoints(prev => new Set(prev).add(key))
      if (value.includes('-') && event) {
        const input = event.target
        const cursorPosition = input.selectionStart || 0
        if (cursorPosition > 0 && value.indexOf('-') > 0) {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))

          setTimeout(() => {
            input.setSelectionRange(1, 1)
          }, 0)
          return
        }
        if (value === '-') {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))
          return
        }
      }
      if (value === '') {
        setLocalInputs(prev => ({ ...prev, [key]: '' }))
        return
      }
      if (/^-?\d*\.?\d*$/.test(value)) {
        setLocalInputs(prev => ({ ...prev, [key]: value }))
      }
    }

    const handleInputComplete = (pointId: number, field: 'x' | 'y', value: string) => {
      const numValue = parseFloat(value) || 0
      updateFunction(pointId, field, numValue)

      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      setLocalInputs(prev => {
        const newState = { ...prev }
        delete newState[key]
        return newState
      })
    }

    return { handleInputChange, handleInputComplete }
  }
  const updateCoordData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = coordTableData.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    );
    setCoordTableData(newData);
  };
  const updateSlopeTopData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = slopeTopData.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    );
    setSlopeTopData(newData);
  };
  const updateSlopeBottomData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = slopeBottomData.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    );
    setSlopeBottomData(newData);
  };
  const coordInputHandler = createInputHandler('', updateCoordData)
  const slopeTopInputHandler = createInputHandler('slopeTop', updateSlopeTopData)
  const slopeBottomInputHandler = createInputHandler('slopeBottom', updateSlopeBottomData)

  const pushManualBoundaryHistory = (currentRows: ManualBoundaryRow[]) => {
    setManualBoundaryUndoStack((prev) => [...prev, currentRows])
    setManualBoundaryRedoStack([])
  }

  const syncManualBoundaryRowsFromSegmentType = (logicalIndex: number, type: BoundarySegmentType) => {
    setManualBoundaryRows((prev) => {
      let segmentIndex = -1
      return prev.map((row) => {
        if (!hasManualBoundaryCoordinates(row)) return row
        segmentIndex += 1
        return segmentIndex === logicalIndex ? { ...row, boundaryType: type } : row
      })
    })
  }

  const getManualBoundarySegmentTypes = (rows: ManualBoundaryRow[]) =>
    rows
      .filter((row) => hasManualBoundaryCoordinates(row))
      .map((row) => normalizeBoundaryType(row.boundaryType))

  const syncManualBoundarySegmentTypes = (rows: ManualBoundaryRow[]) => {
    const nextTypes = getManualBoundarySegmentTypes(rows)
    setSegmentTypes(nextTypes)
    initialSegmentTypesRef.current = [...nextTypes]
    setHasBoundaryLineModified(false)
    if (boundarySignature && boundarySignature !== "0") {
      setBoundaryConfig({
        signature: boundarySignature,
        segmentTypes: nextTypes,
      })
    }
    if (showBlastAreaPlane && boundarySignature && boundarySignature !== "0") {
      eventBus.emit("updateBlastAreaClosedLoopSegmentTypes", {
        signature: boundarySignature,
        segmentTypes: nextTypes,
      })
    }
  }

  const handleManualBoundaryChange = (id: number, field: ManualBoundaryField, value: string) => {
    const target = manualBoundaryRows.find((row) => row.id === id)
    if (!target || target[field] === value) return

    pushManualBoundaryHistory(manualBoundaryRows)
    const nextRows = manualBoundaryRows.map((row) => {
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

    setManualBoundaryRows(nextRows)
    syncManualBoundarySegmentTypes(nextRows)
    if (field === "boundaryType" && hasManualBoundaryCoordinates(target)) {
      const validRowIndex = nextRows
        .filter((row) => hasManualBoundaryCoordinates(row))
        .findIndex((row) => row.id === id)
      const nextType = normalizeBoundaryType(value)
      setBlastBoundaryObjectTooltip((prev) =>
        prev?.kind === "segment" && prev.index === validRowIndex
          ? { ...prev, type: nextType }
          : prev
      )
    }

  }

  const handleManualBoundaryFileImport = (
    type: "cad" | "csv",
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return
    console.log("[BlastArea] manual boundary import pending API:", { type, file })
    showGlobalMessage("success", "导入成功")
    event.target.value = ""
  }

  const handleManualBoundaryUndo = () => {
    if (manualBoundaryUndoStack.length === 0) {
      showGlobalMessage("error", "没有可撤回的操作")
      return
    }

    const previousRows = manualBoundaryUndoStack[manualBoundaryUndoStack.length - 1]
    setManualBoundaryUndoStack((prev) => prev.slice(0, -1))
    setManualBoundaryRedoStack((prev) => [...prev, manualBoundaryRows])
    setManualBoundaryRows(previousRows)
    syncManualBoundarySegmentTypes(previousRows)
    showGlobalMessage("success", "撤回成功")
  }

  const handleManualBoundaryRedo = () => {
    if (manualBoundaryRedoStack.length === 0) {
      showGlobalMessage("error", "没有可重做的操作")
      return
    }

    const nextRows = manualBoundaryRedoStack[manualBoundaryRedoStack.length - 1]
    setManualBoundaryRedoStack((prev) => prev.slice(0, -1))
    setManualBoundaryUndoStack((prev) => [...prev, manualBoundaryRows])
    setManualBoundaryRows(nextRows)
    syncManualBoundarySegmentTypes(nextRows)
    showGlobalMessage("success", "重做成功")
  }

  const handleManualBoundaryClear = () => {
    pushManualBoundaryHistory(manualBoundaryRows)
    const nextRows = manualBoundaryRows.map((row) => ({
        ...row,
        x: "",
        y: "",
        z: "",
        boundaryType: "-",
      }))
    setManualBoundaryRows(nextRows)
    syncManualBoundarySegmentTypes(nextRows)
    showGlobalMessage("success", "清空成功")
  }

  const handleManualBoundaryAddPointOrLine = () => {
    console.log("[BlastArea] manual boundary add point/line pending API")
  }

  const handleManualBoundaryDrawPlane = () => {
    console.log("[BlastArea] manual boundary draw plane pending API")
  }
  const handleManualBoundaryFileImportImplemented = (
    type: "cad" | "csv",
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return

    const importLabel = type === "cad" ? "CAD" : "CSV"

    const applyImportedPoints = (points: ManualBoundaryPoint[]) => {
      if (points.length < 3) {
        showGlobalMessage("error", "至少需要 3 个有效边界点")
        return
      }

      pushManualBoundaryHistory(manualBoundaryRows)
      const nextRows = normalizeManualBoundaryRows(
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
      setManualBoundaryRows(nextRows)
      syncManualBoundarySegmentTypes(nextRows)
    }

    const parseTask =
      type === "csv"
        ? parseValidateAndSubmit(file)
        : parseDxfBoundaryFile(file)

    parseTask
      .then((points) => {
        console.log(`[BlastArea] ${importLabel} parsed points:`, points)
        applyImportedPoints(points)
        showGlobalMessage("success", `${importLabel}导入成功，共 ${points.length} 个点`)
      })
      .catch((error) => {
        console.error(`[BlastArea] ${importLabel} import failed:`, error)
        showGlobalMessage("error", error instanceof Error ? error.message : `${importLabel}导入失败，请检查文件格式`)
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

  const handleManualBoundaryDrawPlaneImplemented = async () => {
    if (showBlastAreaPlane) {
      closeBlastAreaPlane()
      return
    }
    if (isSavingManualBoundary) return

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
      showGlobalMessage("error", "请至少输入 3 个有效边界点")
      return
    }

    const projectData = getProjectData()
    const rawProjectId = projectData.id ?? ProjectManager.getProjectId()
    const projectIdText = String(rawProjectId ?? "").trim()
    if (!projectIdText) {
      showGlobalMessage("error", "未获取到项目ID，请先创建项目")
      return
    }

    const projectIdNumber = Number(projectIdText)
    const projectId =
      /^\d+$/.test(projectIdText) && Number.isSafeInteger(projectIdNumber)
        ? projectIdNumber
        : projectIdText
    const stakeNumber = projectData.pileNumber || ""
    const areaName = projectData.workArea
      ? stakeNumber
        ? `${projectData.workArea}-${stakeNumber}爆破`
        : `${projectData.workArea}爆破`
      : projectData.projectName || sessionStorage.getItem("currentProjectTitle") || "爆区"
    const payload: SaveBlastAreaRequest = {
      projectId,
      areaName,
      stakeNumber,
      geometries: points.map((point, index) => ({
        vertexIndex: point.id,
        coordX: point.x,
        coordY: point.y,
        coordZ: point.z ?? 0,
        nextVertexIndex: points[(index + 1) % points.length].id,
        boundaryType: segmentTypeLabelMap[normalizeBoundaryType(point.boundaryType)],
      })),
    }

    setIsSavingManualBoundary(true)
    try {
      const response = await blastAreaApi.saveBlastArea(payload)
      const result = response.data
      if (typeof result?.code === "number" && result.code !== 0 && result.code !== 200) {
        throw new Error(result.msg || "保存爆区失败")
      }
      console.log("[BlastArea] 保存爆区成功:", payload, result)
    } catch (error) {
      console.error("[BlastArea] 保存爆区失败:", error)
      const responseData = (error as { response?: { data?: { msg?: string; message?: string } } }).response?.data
      showGlobalMessage("error", responseData?.msg || responseData?.message || (error instanceof Error ? error.message : "保存爆区失败"))
      return
    } finally {
      setIsSavingManualBoundary(false)
    }

    const loopPoints = [...points, points[0]]
    const signature = computeBlastBoundaryConfigSignature(points.map((point) => ({ x: point.x, y: point.y })))
    const segmentTypesForLoop = points.map((point) => normalizeBoundaryType(point.boundaryType))

    setCoordTableData(points.map((point) => ({ id: point.id, x: point.x, y: point.y })))
    setUpperBoundaryData([])
    setLowerBoundaryData([])
    setSlopeTopData([])
    setSlopeBottomData([])
    setBlastBoundaryLoop({
      signature,
      slopeTopPoints: points,
      upperBoundaryPoints: [],
    })
    setBoundaryConfig({
      signature,
      segmentTypes: segmentTypesForLoop,
    })
    lastBoundarySignatureRef.current = signature
    setSegmentTypes(segmentTypesForLoop)
    initialSegmentTypesRef.current = [...segmentTypesForLoop]
    setHasBoundaryLineModified(false)
    setBlastAreaPlaneAvailable(true)
    setShowBlastAreaPlane(true)
    setShowSlopeLinesInCanvas(false)
    eventBus.emit("drawSlopeLines", { topPoints: [], bottomPoints: [] })
    eventBus.emit("createBlastAreaClosedLoop", {
      slopeTopPoints: points,
      upperBoundaryPoints: [],
      loopPoints: loopPoints.map((point) => ({
        id: point.id,
        x: point.x,
        y: point.y,
        z: point.z,
      })),
      segmentTypes: segmentTypesForLoop,
      projectToSurface: true,
      selectionProjection: "xy",
    })
    eventBus.emit("setBlastAreaClosedLoopVisible", true)
    showGlobalMessage("success", "爆区保存并绘制成功")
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
  const addCoordData = () => {
    const newId = coordTableData.length + 1;
    setCoordTableData([...coordTableData, { id: newId, x: 0, y: 0 }]);
  };
  const addSlopeTopData = () => {
    const newId = slopeTopData.length + 1;
    setSlopeTopData([...slopeTopData, { id: newId, x: 0, y: 0 }]);
  };
  const addSlopeBottomData = () => {
    const newId = slopeBottomData.length + 1;
    setSlopeBottomData([...slopeBottomData, { id: newId, x: 0, y: 0 }]);
  };
  const hasValidCoordData = coordTableData.some(item => item.x !== 0 || item.y !== 0);

  const hasBoundaryData = upperBoundaryData.length > 0 || lowerBoundaryData.length > 0;

  const hasValidSlopeData = slopeTopData.some(item => item.x !== 0 || item.y !== 0) ||
                           slopeBottomData.some(item => item.x !== 0 || item.y !== 0);
  const hasManualSelectionPoints = selectionPoints.length > 0;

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

  const step2ConnectorColor = step2Done
    ? stepColorDone
    : step2InProgress
      ? stepColorActive
      : stepColorPending
  const callBackendAPI = useCallback(async () => {
    const selectionState = useSelectionStore.getState();

    if (selectionState.points.length < 3) {
      console.warn('[BlastArea] 选点数量不足');
      alert('请至少选择3个点形成选区');
      return;
    }

    setIsProcessing(true);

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
      const expandResult = await new Promise<{ success: boolean; plyContent: string; vertexCount: number; error?: string }>((resolve) => {
        eventBus.emit('expandSelectionAndGeneratePLY', (result: { success: boolean; plyContent: string; vertexCount: number; error?: string }) => {
          resolve(result);
        });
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

        if (data.default_params) {
          console.log('[BlastArea] 收到默认参数:', data.default_params);
          setParamValues(data.default_params);
          console.log('[BlastArea] 已设置默认参数到store');
        }
        if (data.slope_boundary_lines && data.slope_boundary_lines.length > 0) {
          console.log('[BlastArea] 收到边界线数据:', data.slope_boundary_lines.length, '条');
          const upperBoundary = data.slope_boundary_lines.find((line: any) => line.type === 'upper_boundary');
          const lowerBoundary = data.slope_boundary_lines.find((line: any) => line.type === 'lower_boundary');
          if (upperBoundary && upperBoundary.point_info) {
            const upperData = upperBoundary.point_info.map((pt: any, idx: number) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0
            }));
            setUpperBoundaryData(upperData);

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

            setSlopeBottomData(lowerData.map((pt: any) => ({ id: pt.id, x: pt.x, y: pt.y })));
            console.log('[BlastArea] 已存储并填充坡脚边界线数据:', lowerData.length, '个点');
          }
          const topPoints = selectionState.points.filter((p) => p.type === 'top')
          if (topPoints.length > 0 && upperBoundary && upperBoundary.point_info && upperBoundary.point_info.length >= 2) {
            const upperBoundaryFirst = upperBoundary.point_info[0]
            const upperBoundaryLast = upperBoundary.point_info[upperBoundary.point_info.length - 1]
            const blastAreaPoints = [
              ...topPoints.map((pt, idx) => ({ id: idx + 1, x: pt.x, y: pt.y })),
              { id: topPoints.length + 1, x: upperBoundaryFirst.x, y: upperBoundaryFirst.y },
              { id: topPoints.length + 2, x: upperBoundaryLast.x, y: upperBoundaryLast.y }
            ]
            setCoordTableData(blastAreaPoints)
            console.log('[BlastArea] 已填充爆区坐标数据（路径A）:', blastAreaPoints.length, '个点')
            const slopeTopPointsForLoop = topPoints.map((pt, idx) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0,
            }))

            const upperBoundaryPointsForLoop = (upperBoundary.point_info || []).map((pt: any, idx: number) => ({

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
          eventBus.emit('displayBoundaryLines', data.slope_boundary_lines);
        } else {
          console.warn('[BlastArea] 后端返回成功但无边界线数据');
          alert('处理成功，但未能生成边界线。可能是选区内的点云数据不足或不符合边坡特征。');
        }
        if (data.mesh_boundary_lines && data.mesh_boundary_lines.length > 0) {
          console.log('[BlastArea] 收到网格边界线数据:', data.mesh_boundary_lines.length, '条');

          eventBus.setState('meshBoundaryLinesData', data.mesh_boundary_lines);
          console.log('[BlastArea] 网格边界线数据已存储，等待用户点击工具栏"网格边界"按钮显示');
        }

        console.log('[BlastArea] 后端处理成功');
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
  const handleDrawBlastArea = () => {

    if (isSelectingPoints) {
      setShowConfirmDialog(true);
      return;
    }
    executeDrawBlastArea();
  };
  const executeDrawBlastArea = () => {

    if (hasManualSelectionPoints) {

      setIsSelectingPoints(false);
      eventBus.emit('disableSlopePointSelection');
      callBackendAPI();
      return;
    }
    if (!hasValidCoordData) return;
    eventBus.emit('markCoordinatePoints', coordTableData);
    console.log('发送爆区坐标点:', coordTableData);
  };
  const handleConfirmDialogOk = () => {
    setShowConfirmDialog(false);

    setIsSelectingPoints(false);
    eventBus.emit('disableSlopePointSelection');

    executeDrawBlastArea();
  };
  const handleConfirmDialogCancel = () => {
    setShowConfirmDialog(false);
  };
  const handleDrawSlopeLine = () => {

    const hasUpperBoundary = upperBoundaryData.length > 0;
    const hasLowerBoundary = lowerBoundaryData.length > 0;

    if (!hasUpperBoundary && !hasLowerBoundary) {
      alert('没有边界线数据，请先完成框选爆区的识别操作');
      return;
    }
    if (showSlopeLinesInCanvas) {
      eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
      setShowSlopeLinesInCanvas(false)
      return
    }
    const topLinePoints = upperBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    const bottomLinePoints = lowerBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    eventBus.emit('drawSlopeLines', { topPoints: topLinePoints, bottomPoints: bottomLinePoints })
    eventBus.emit("setBlastAreaClosedLoopVisible", false)
    setShowSlopeLinesInCanvas(true)
  };
  const handleSaveBoundaryChanges = () => {
    if (!hasBoundaryLineModified) return

    console.log("[BlastArea] 保存边界线段类型配置:", segmentTypes)
    initialSegmentTypesRef.current = [...segmentTypes]
    setHasBoundaryLineModified(false)
  }
  const handleToggleBlastAreaPlane = useCallback(() => {
    const nextOpen = !showBlastAreaPlane
    setShowBlastAreaPlane(nextOpen)

    if (nextOpen) {
      if (showSlopeLinesInCanvas) {
        eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
        setShowSlopeLinesInCanvas(false)
      }
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
    }
  }, [showBlastAreaPlane, showSlopeLinesInCanvas])
  const hasReceivedBackendDataRef = useRef(false)
  React.useEffect(() => {
    if (upperBoundaryData.length > 0 || lowerBoundaryData.length > 0) {
      hasReceivedBackendDataRef.current = true
      setSlopeDrawEnabled(true)
    }
  }, [upperBoundaryData, lowerBoundaryData])

  React.useEffect(() => {

    if (!selectionPoints || selectionPoints.length === 0) {
      return
    }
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
  React.useEffect(() => {
    const handleClearAll = () => {

      useSelectionStore.getState().clearSelection()

      hasReceivedBackendDataRef.current = false

      setCoordTablePage(0)
      setSlopeTopPage(0)
      setSlopeBottomPage(0)

      setLocalInputs({})
      setEditedPoints(new Set())
      lastBoundarySignatureRef.current = ""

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
  React.useEffect(() => {
    if (upperBoundaryData.length > 0 || lowerBoundaryData.length > 0) {
      hasReceivedBackendDataRef.current = true
      console.log('[BlastArea] 从持久化存储恢复后端数据标记')
    }
  }, [])
  React.useEffect(() => {
    const hasData = coordTableData.some(item => item.x !== 0 || item.y !== 0) || selectionPoints.length > 0
    setBlastAreaDrawEnabled(hasData)
  }, [coordTableData, selectionPoints, setBlastAreaDrawEnabled])
  React.useEffect(() => {
    const canOpenBoundaryPlane =
      blastBoundarySegments.length > 0
    setBlastAreaPlaneAvailable(canOpenBoundaryPlane)
    if (!canOpenBoundaryPlane && showBlastAreaPlane) {
      setShowBlastAreaPlane(false)
    }
  }, [blastBoundarySegments.length])
  React.useEffect(() => {
    if (!showBlastAreaPlane) return
    if (blastAreaPlaneAvailable !== true) return

    const segmentLen = blastBoundaryMicroCount
    if (segmentLen <= 0 || !blastBoundarySegments.length) return
    const hasStoreTypesForCurrentLoop =
      boundaryConfigSignature === boundarySignature &&
      Array.isArray(boundarySegmentTypes) &&
      boundarySegmentTypes.length === segmentLen
    const normalizedStoreTypes = hasStoreTypesForCurrentLoop
      ? boundarySegmentTypes.map((type) => normalizeBoundaryType(type))
      : []

    if (
      hasStoreTypesForCurrentLoop &&
      !areBoundarySegmentTypesEqual(segmentTypes, normalizedStoreTypes)
    ) {
      const nextTypes = [...normalizedStoreTypes] as BoundarySegmentType[]
      setSegmentTypes(nextTypes)
      initialSegmentTypesRef.current = [...nextTypes]
      setHasBoundaryLineModified(false)
      return
    }

    const needReset =
      lastBoundarySignatureRef.current !== boundarySignature || segmentTypes.length !== segmentLen

    if (needReset) {
      lastBoundarySignatureRef.current = boundarySignature
      const hasPersisted = hasStoreTypesForCurrentLoop

      const defaultTypes = expandLogicalSegmentTypesToMicro(
        buildDefaultLogicalSegmentTypes(blastBoundaryLogicalGroups),
        blastBoundaryLogicalGroups,
        segmentLen
      )

      const legacyMicroPersisted =
        boundaryConfigSignature === boundarySignature &&
        Array.isArray(boundarySegmentTypes) &&
        boundarySegmentTypes.length === blastBoundaryMicroCount &&
        blastBoundaryMicroCount !== segmentLen

      const persistedTypes = normalizedStoreTypes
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

        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 1
        ctx.lineWidth = 2
      } else if (isSelected) {
        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 1
        ctx.lineWidth = 4
      } else {

        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 2
      }

      ctx.stroke()
      ctx.globalAlpha = 1
    }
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

      const threshold = 8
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
  }, [showBlastAreaPlane, showBoundarySegmentTooltip])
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
  const segmentTypePopoverRef = useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    if (!showBlastAreaPlane) return

    const handleDocPointerDown = (e: PointerEvent) => {
      const canvas = blastBoundaryCanvasRef.current
      if (!canvas) return

      const pop = segmentTypePopoverRef.current
      const objectTooltip = blastBoundaryObjectTooltipRef.current
      const target = e.target as Node
      if (pop && pop.contains(target)) return

      if (canvas.contains(target)) return

      closeBlastSegmentPopover()
    }

    document.addEventListener("pointerdown", handleDocPointerDown)
    return () => document.removeEventListener("pointerdown", handleDocPointerDown)
  }, [showBlastAreaPlane, closeBlastSegmentPopover])
  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileExtension = file.name.split('.').pop()?.toLowerCase();

    if (fileExtension === 'xlsx' || fileExtension === 'xls') {

      handleExcelImport(file);
    } else if (fileExtension === 'dwg' || fileExtension === 'dxf') {

      handleCADImport(file);
    } else {
      showGlobalMessage("error", "不支持的文件格式，请选择 Excel 或 CAD 文件")
    }
    event.target.value = '';
  };
  const handleExcelImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        console.log('Excel文件内容:', text);
        const currentLength = coordTableData.length;
        const mockData = [
          { id: currentLength + 1, x: 100, y: 200 },
          { id: currentLength + 2, x: 150, y: 250 },
          { id: currentLength + 3, x: 200, y: 300 }
        ];

        setCoordTableData([...coordTableData, ...mockData]);
        showGlobalMessage("success", "Excel 文件导入成功")
      } catch (error) {
        console.error('Excel文件解析失败:', error);
        showGlobalMessage("error", "Excel 文件解析失败，请检查文件格式")
      }
    };
    reader.readAsText(file);
  };
  const handleCADImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        console.log('CAD文件内容:', text);
        const currentLength = coordTableData.length;
        const mockData = [
          { id: currentLength + 1, x: 300, y: 400 },
          { id: currentLength + 2, x: 350, y: 450 },
          { id: currentLength + 3, x: 400, y: 500 }
        ];

        setCoordTableData([...coordTableData, ...mockData]);
        showGlobalMessage("success", "CAD 文件导入成功")
      } catch (error) {
        console.error('CAD文件解析失败:', error);
        showGlobalMessage("error", "CAD 文件解析失败，请检查文件格式")
      }
    };
    reader.readAsText(file);
  };
  return (
    <Block $style={{ flex: 1, height: embedded ? "100%" : undefined, display: "flex", flexDirection: "column" }}>
      {}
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

      {}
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

          {}
          <Block $style={{ marginBottom: "1rem" }} marginTop="0">
            <div style={manualBoundaryImportActionsStyle}>
              <div style={manualBoundaryImportGroupStyle}>
                <label className={css(manualBoundaryImportButtonStyle)}>
                  <span style={manualBoundaryImportFileTypeStyle}>CAD</span>
                  <span>导入</span>
                  <input
                    type="file"
                    accept=".dwg,.dxf"
                    onChange={(event) => handleManualBoundaryFileImportImplemented("cad", event)}
                    style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                  />
                </label>
                <span style={manualBoundaryImportDividerStyle} />
                <label className={css(manualBoundaryImportButtonStyle)}>
                  <span style={manualBoundaryImportFileTypeStyle}>CSV</span>
                  <span>导入</span>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={(event) => handleManualBoundaryFileImportImplemented("csv", event)}
                    style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                  />
                </label>
              </div>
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
                    const hasCoordinates = hasManualBoundaryCoordinates(row)
                    const segmentIndex = manualBoundaryRows
                      .slice(0, rowIndex)
                      .filter((item) => hasManualBoundaryCoordinates(item)).length
                    const canSelectSegment =
                      hasCoordinates && segmentIndex < segmentScreenCacheRef.current.length
                    const isRowSelected =
                      canSelectSegment && selectedSegmentIndex === segmentIndex
                    const rowCellStyle = isRowSelected
                      ? manualBoundarySelectedTableCellStyle
                      : manualBoundaryTableCellStyle

                    return (
                    <tr
                      key={row.id}
                      onClick={() => {
                        if (canSelectSegment) {
                          selectBlastBoundarySegment(segmentIndex)
                        }
                      }}
                      style={{ cursor: canSelectSegment ? "pointer" : "default" }}
                    >
                      <td style={rowCellStyle}>{row.controlPoint}</td>
                      {(["x", "y", "z", "boundaryLine", "boundaryType"] as ManualBoundaryField[]).map((field) => {
                        return (
                          <td key={field} style={rowCellStyle}>
                            {field === "boundaryLine" ? (
                              row.boundaryLine
                            ) : field === "boundaryType" ? (
                              hasCoordinates ? (
                                <select
                                  aria-label={`手动边界控制点${row.controlPoint}边界类型`}
                                  value={row.boundaryType === "-" ? "VARIABLE" : row.boundaryType}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    e.stopPropagation()
                                    handleManualBoundaryChange(row.id, "boundaryType", normalizeBoundaryType(e.target.value))
                                  }}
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
                <div style={manualBoundaryUndoRedoGroupStyle}>
                  <button
                    type="button"
                    aria-label="撤销"
                    onClick={handleManualBoundaryUndo}
                    disabled={manualBoundaryUndoStack.length === 0}
                    className={css(
                      manualBoundaryUndoStack.length === 0
                        ? manualBoundaryIconButtonDisabledStyle
                        : manualBoundaryIconButtonStyle
                    )}
                  >
                    <UndoIcon size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="重做"
                    onClick={handleManualBoundaryRedo}
                    disabled={manualBoundaryRedoStack.length === 0}
                    className={css(
                      manualBoundaryRedoStack.length === 0
                        ? manualBoundaryIconButtonDisabledStyle
                        : manualBoundaryIconButtonStyle
                    )}
                  >
                    <RedoIcon size={18} />
                  </button>
                </div>
                <button type="button" onClick={handleManualBoundaryClear} className={css(manualBoundaryClearButtonStyle)}>
                  清空
                </button>
              </div>
              <div style={manualBoundaryControlRowStyle}>
                <button
                  type="button"
                  onClick={handleManualBoundaryAddPointOrLineImplemented}
                  className={css(auxiliaryButtonStyle)}
                >
                  <div style={auxiliaryButtonTextStyle}>添加边界点/线</div>
                </button>
              </div>
              <div style={manualBoundaryControlRowStyle}>
                <button
                  type="button"
                  onClick={handleManualBoundaryDrawPlaneImplemented}
                  disabled={isSavingManualBoundary}
                  className={css(primaryButtonStyle)}
                  style={{ cursor: isSavingManualBoundary ? "not-allowed" : "pointer" }}
                >
                  <div style={primaryButtonTextStyle}>
                    {isSavingManualBoundary ? "保存中..." : showBlastAreaPlane ? "关闭爆区平面图" : "确认并绘制爆区平面图"}
                  </div>
                </button>
              </div>
            </div>
          </Block>
          {}
          </Block>
          )}
          {showTailSections && (
          <>
          <Block $style={{ marginBottom: "0" }} marginTop="0">
            <Block $style={sectionTitleContainerStyle as any}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>爆区范围初步选取</span>
            </Block>

            {}
            <div style={{ marginBottom: "0.5rem" }}>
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

            {}
            <div style={{ marginBottom: "0.5rem", display: 'flex', alignItems: 'stretch' }}>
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
                        .slice((coordTablePage - 1) * PAGE_SIZE, coordTablePage * PAGE_SIZE)
                        .map((item, idx) => (
                        <tr key={item.id}>
                        <td style={blastAreaTableCellStyle}>{(coordTablePage - 1) * PAGE_SIZE + idx + 1}</td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                              aria-label={`坐标点${(coordTablePage - 1) * PAGE_SIZE + idx + 1}的X值`}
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
                              aria-label={`坐标点${(coordTablePage - 1) * PAGE_SIZE + idx + 1}的Y值`}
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
              </div>
              {renderTablePagination(coordTableData.length, coordTablePage, setCoordTablePage)}

            {}
            <div style={{ marginTop: "1rem", marginBottom: "1rem" }}>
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

          {}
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

            {}
            <div style={{ marginBottom: "0.5rem", display: 'flex', alignItems: 'stretch' }}>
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
                      .slice((slopeTopPage - 1) * PAGE_SIZE, slopeTopPage * PAGE_SIZE)
                      .map((item, idx) => (
                      <tr key={`top-${item.id}`}>
                        <td style={blastAreaTableCellStyle}>{(slopeTopPage - 1) * PAGE_SIZE + idx + 1}</td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡顶点${(slopeTopPage - 1) * PAGE_SIZE + idx + 1}的X值`}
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
                            aria-label={`坡顶点${(slopeTopPage - 1) * PAGE_SIZE + idx + 1}的Y值`}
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
            </div>
            {renderTablePagination(slopeTopData.length, slopeTopPage, setSlopeTopPage)}

            {}
            <div style={{ marginBottom: "0.5rem", display: 'flex', alignItems: 'stretch' }}>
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
                      .slice((slopeBottomPage - 1) * PAGE_SIZE, slopeBottomPage * PAGE_SIZE)
                      .map((item, idx) => (
                      <tr key={`bottom-${item.id}`}>
                        <td style={blastAreaTableCellStyle}>{(slopeBottomPage - 1) * PAGE_SIZE + idx + 1}</td>
                        <td style={blastAreaTableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡脚点${(slopeBottomPage - 1) * PAGE_SIZE + idx + 1}的X值`}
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
                            aria-label={`坡脚点${(slopeBottomPage - 1) * PAGE_SIZE + idx + 1}的Y值`}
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
            </div>
            {renderTablePagination(slopeBottomData.length, slopeBottomPage, setSlopeBottomPage)}

            {}
            <div style={{ marginTop: "1rem", marginBottom: "1rem" }}>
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

          {}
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

              <Block marginTop="1rem" $style={{ ...labelStyle, color: "#999", lineHeight: 1.6 } as any}>

                说明：选择爆区边界某一段后修改类型，系统将自动保存。
              </Block>
          </Block>
          </>
          )}

        </Block>
      </ContentWrapper>

      {blastAreaPlaneHost && createPortal(
      <div
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          background: "#f5f7fa",
          zIndex: Z_INDEX.blastAreaPlane,
          display: "block",
          visibility: showBlastAreaPlane ? "visible" : "hidden",
          opacity: showBlastAreaPlane ? 1 : 0,
          pointerEvents: showBlastAreaPlane ? "auto" : "none",
        }}
      >
          {}
          <div
            style={{
              position: "absolute",
              top: "92px",
              right: "48px",
              zIndex: Z_INDEX.blastAreaPlaneChild,
              background: "rgba(255,255,255,0.86)",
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

          <div style={{ position: "absolute", inset: 0 }}>
            <div
              ref={blastBoundaryCanvasWrapRef}
              style={{
                position: "absolute",
                inset: 0,
                background: "#f5f7fa",
                overflow: "hidden",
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

          {showBlastAreaPlane &&
            selectedSegmentIndex !== null &&
            segmentPopoverState && (
              <BlastSegmentTypePopover
                ref={segmentTypePopoverRef}
                open
                refClientX={segmentPopoverState.refClientX}
                refClientY={segmentPopoverState.refClientY}
                placement={segmentPopoverState.placement}
                segmentTypes={segmentTypes}
                selectedSegmentIndex={selectedSegmentIndex}
                onSegmentTypeChange={(nextType) => {
                  const curType = segmentTypes[selectedSegmentIndex] || "FREE_FACE"
                  if (nextType === curType) return
                  const nextTypes = segmentTypes.map((t, i) => (i === selectedSegmentIndex ? nextType : t))
                  setSegmentTypes(nextTypes)
                  if (boundarySignature && boundarySignature !== "0") {
                    setBoundaryConfig({
                      signature: boundarySignature,
                      segmentTypes: nextTypes,
                    })
                  }
                  setBlastBoundaryObjectTooltip((prev) =>
                    prev?.kind === "segment" && prev.index === selectedSegmentIndex
                      ? { ...prev, type: nextType }
                      : prev
                  )
                  syncManualBoundaryRowsFromSegmentType(selectedSegmentIndex, nextType)
                }}
                onRequestClose={closeBlastSegmentPopover}
                options={SEGMENT_TYPE_OPTIONS}
                optionLabels={segmentTypeLabelMap}
              />
            )}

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
        </div>,
        blastAreaPlaneHost
      )}

      {}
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

      {}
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

