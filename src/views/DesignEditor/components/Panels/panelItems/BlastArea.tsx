import React, { useState, useCallback, useRef, useMemo, useEffect } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { createPortal } from "react-dom"
import { Z_INDEX } from "~/constants/zIndex"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import UndoIcon from "~/components/Icons/toolbar/Undo"
import RedoIcon from "~/components/Icons/toolbar/Redo"
import DeleteIcon from "~/components/Icons/toolbar/Delete"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import eventBus from "~/utils/eventBus"
import { useSelectionStore } from "~/store/selectionStore"
import { useToolbarStore } from "~/store/toolbarStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useModelStore } from "~/store/modelStore"
import { useModelCutStore } from "~/store/modelCutStore"
import { blastAreaApi, type BoundaryType, type ManualBoundaryPoint, type SaveBlastAreaRequest } from "~/api/blastArea"
import { getFlaskApiUrl } from "~/utils/apiConfig"
import {
  extractBlastAreaOutline,
  fetchOutlineSourceFile,
  prepareAsciiPly,
} from "~/utils/blastAreaOutlineClient"
import { parseValidateAndSubmit } from "~/utils/blastAreaCsvImport"
import { parseDxfBoundaryFile } from "~/utils/blastAreaDxfImport"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"
import ProjectManager from "~/utils/projectManager"
import { getProjectData } from "~/utils/projectDataManager"
import {
  buttonColors,
  buttonEffects,
  buttonSizes,
  buttonTypography,
  primaryButtonStyle,
  primaryDisabledStyle,
  primaryButtonStyleWithPosition,
  primaryButtonTextStyle,
  secondaryButtonStyle,
  secondaryButtonTextStyle,
  auxiliaryButtonStyle,
  auxiliaryButtonTextStyle,
  auxiliaryDisabledStyle,
  disabledTextStyle,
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
} from "~/styles/typographyStyles"

type BlastBoundaryLogicalGroup = {
  label: "top" | "bridge" | "upper" | "close"
  microIndices: number[]
}

type BlastBoundarySegType = BoundaryType
const OUTLINE_RECOGNITION_ENABLED = false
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
  source?: "manual" | "recognized_crest_start" | "recognized_crest_end"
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
  const xText = String(row.x ?? "").trim()
  const yText = String(row.y ?? "").trim()
  return xText !== "" && yText !== "" && Number.isFinite(Number(xText)) && Number.isFinite(Number(yText))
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

function computeManualBoundaryRowsSignature(rows: ManualBoundaryRow[]): string {
  const points = rows
    .filter((row) => hasManualBoundaryCoordinates(row))
    .map((row) => ({ x: Number(row.x), y: Number(row.y) }))
  return computeBlastBoundaryConfigSignature(points)
}

function isRecognizedCrestEndpoint(row: ManualBoundaryRow): boolean {
  return row.source === "recognized_crest_start" || row.source === "recognized_crest_end"
}

type BlastAreaMode = "full" | "manualOnly" | "tailOnly"

type BlastAreaProps = {
  mode?: BlastAreaMode
  embedded?: boolean
}

export default function BlastArea({
  mode = "manualOnly",
  embedded = false,
}: BlastAreaProps = {}) {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const showHeader = !embedded
  const showManualBoundary = mode !== "tailOnly"
  const showTailSections = mode !== "manualOnly"
  const ContentWrapper = embedded ? React.Fragment : Scrollable
  const contentWrapperProps = embedded ? {} : {}
  const selectionPoints = useSelectionStore((state) => state.points)
  const isSelectingPoints = useToolbarStore((state) => state.isSelectingPoints)
  const setIsSelectingPoints = useToolbarStore((state) => state.setIsSelectingPoints)
  const hasOriginalOutlineSource = useModelStore((state) => Boolean(state.plyFile && /\.ply$/i.test(state.plyFile.name)))
  const hasCutOutlineSource = useModelCutStore((state) => (
    state.cutStatus === "success" && Boolean(state.result?.downloadUrl)
  ))
  const hasOutlineSourceModel = hasOriginalOutlineSource || hasCutOutlineSource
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
    setBlastAreaPlaneData,
    setBlastAreaPlaneSegmentType,
    resetState
  } = useBlastAreaStore()
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [isSavingManualBoundary, setIsSavingManualBoundary] = useState(false)
  const [isRecognizingOutline, setIsRecognizingOutline] = useState(false)
  const [, setOutlineRecognitionMessage] = useState("")
  const [, setOutlineSourceLabel] = useState("")
  const outlineAbortRef = useRef<AbortController | null>(null)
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
    backgroundColor: "rgba(37, 99, 235, 0.08)",
    color: "#1e40af",
    boxShadow: "inset 0 1px 0 rgba(37, 99, 235, 0.08), inset 0 -1px 0 rgba(37, 99, 235, 0.08)"
  }
  const manualBoundaryRecognizedTableCellStyle: React.CSSProperties = {
    ...manualBoundaryTableCellStyle,
    backgroundColor: "#e8f0ff",
    color: "#1f66ff",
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

  const manualBoundaryDeleteButtonStyle: React.CSSProperties = {
    width: "24px",
    height: "24px",
    padding: 0,
    border: "1px solid rgba(239, 68, 68, 0.18)",
    borderRadius: "50%",
    backgroundColor: "#fff5f5",
    color: "#ef4444",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    transition: buttonEffects.transition,
    ":hover": {
      backgroundColor: "#fee2e2",
      borderColor: "rgba(239, 68, 68, 0.34)",
      color: "#dc2626",
    },
    ":active": {
      backgroundColor: "#fecaca",
      borderColor: "rgba(220, 38, 38, 0.42)",
    }
  }

  const manualBoundaryDeleteButtonDisabledStyle: React.CSSProperties = {
    ...manualBoundaryDeleteButtonStyle,
    backgroundColor: "#f8fafc",
    borderColor: "rgba(148, 163, 184, 0.22)",
    color: "#cbd5e1",
    cursor: "not-allowed",
    ":hover": {
      backgroundColor: "#f8fafc",
      borderColor: "rgba(148, 163, 184, 0.22)",
      color: "#cbd5e1",
    },
    ":active": {
      backgroundColor: "#f8fafc",
      borderColor: "rgba(148, 163, 184, 0.22)",
    }
  }

  const manualBoundaryTableAddButtonStyle: React.CSSProperties = {
    position: "absolute",
    left: "-11px",
    bottom: "-11px",
    zIndex: 1,
    width: "22px",
    height: "22px",
    padding: 0,
    border: "1px solid rgba(37, 99, 235, 0.28)",
    borderRadius: "50%",
    backgroundColor: "#ffffff",
    color: buttonColors.primary,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    transition: buttonEffects.transition,
    boxShadow: "0 2px 6px rgba(15, 23, 42, 0.12)",
    ":hover": {
      backgroundColor: "#eff6ff",
      borderColor: "rgba(37, 99, 235, 0.46)",
    },
    ":active": {
      backgroundColor: "#dbeafe",
      borderColor: "rgba(37, 99, 235, 0.58)",
    }
  }

  const manualBoundaryTableAddIconLineStyle: React.CSSProperties = {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: "10px",
    height: "2px",
    borderRadius: "1px",
    backgroundColor: "currentColor",
    transform: "translate(-50%, -50%)",
    pointerEvents: "none"
  }

  const manualBoundaryTableAddIconVerticalLineStyle: React.CSSProperties = {
    ...manualBoundaryTableAddIconLineStyle,
    width: "2px",
    height: "10px"
  }

  const manualBoundaryClearButtonStyle: React.CSSProperties = {
    ...manualBoundaryControlButtonStyle,
    flex: "1 1 0",
    backgroundColor: "#ffffff",
    color: "#334155",
    border: "1px solid rgba(148, 163, 184, 0.32)",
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
  const initialSegmentTypesRef = useRef<BoundarySegmentType[]>([])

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
  const validManualBoundaryPointCount = useMemo(
    () => manualBoundaryRows.filter((row) => !isRecognizedCrestEndpoint(row) && hasManualBoundaryCoordinates(row)).length,
    [manualBoundaryRows]
  )
  const hasRecognizedCrestEndpoints = useMemo(() => (
    upperBoundaryData.length >= 2 &&
    manualBoundaryRows.some((row) => row.source === "recognized_crest_start") &&
    manualBoundaryRows.some((row) => row.source === "recognized_crest_end")
  ), [manualBoundaryRows, upperBoundaryData.length])
  const canRecognizeModelOutline =
    hasOutlineSourceModel && !isRecognizingOutline
  const canDrawManualBoundaryPlane =
    !isSavingManualBoundary &&
    (hasRecognizedCrestEndpoints ? validManualBoundaryPointCount >= 2 : validManualBoundaryPointCount >= 3)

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
  const selectBlastBoundarySegment = useCallback((index: number) => {
    if (index < 0 || index >= blastBoundarySegments.length) return
    setSelectedSegmentIndex(index)
  }, [blastBoundarySegments.length])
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

  const getManualBoundarySegmentTypes = (rows: ManualBoundaryRow[]) =>
    rows
      .filter((row) => hasManualBoundaryCoordinates(row))
      .map((row) => normalizeBoundaryType(row.boundaryType))

  const writeBoundarySegmentTypes = (signature: string, nextTypes: BoundarySegmentType[]) => {
    if (!signature || signature === "0" || !nextTypes.length) return
    setBoundaryConfig({
      signature,
      segmentTypes: nextTypes,
    })
  }

  const syncManualBoundarySegmentTypes = (rows: ManualBoundaryRow[]) => {
    const nextTypes = getManualBoundarySegmentTypes(rows)
    const nextSignature = computeManualBoundaryRowsSignature(rows)
    setSegmentTypes(nextTypes)
    initialSegmentTypesRef.current = [...nextTypes]
    setHasBoundaryLineModified(false)
    writeBoundarySegmentTypes(nextSignature, nextTypes)
  }

  const handleManualBoundaryChange = (id: number, field: ManualBoundaryField, value: string) => {
    const target = manualBoundaryRows.find((row) => row.id === id)
    if (!target || isRecognizedCrestEndpoint(target) || target[field] === value) return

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

    if (field === "boundaryType") {
      const segmentIndex = nextRows
        .filter((row) => hasManualBoundaryCoordinates(row))
        .findIndex((row) => row.id === id)

      if (segmentIndex >= 0) {
        const nextType = normalizeBoundaryType(value)
        const nextTypes = getManualBoundarySegmentTypes(nextRows)
        setBlastAreaPlaneSegmentType(segmentIndex, nextType)
        eventBus.emit("updateBlastAreaClosedLoopSegmentTypes", {
          signature: computeManualBoundaryRowsSignature(nextRows),
          segmentTypes: nextTypes,
        })
      }
      return
    }

    setBlastAreaPlaneAvailable(false)
    setShowBlastAreaPlane(false)
    setBlastAreaPlaneData(null)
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
    const nextRows: ManualBoundaryRow[] = []
    setManualBoundaryRows(nextRows)
    syncManualBoundarySegmentTypes(nextRows)
    setSelectedSegmentIndex(null)
    setUpperBoundaryData([])
    setLowerBoundaryData([])
    setSlopeTopData([])
    setSlopeBottomData([])
    setBlastAreaPlaneAvailable(false)
    setShowBlastAreaPlane(false)
    setBlastAreaPlaneData(null)
    eventBus.emit("drawSlopeLines", { topPoints: [], bottomPoints: [] })
    showGlobalMessage("success", "清空成功")
  }

  const handleManualBoundaryDelete = (id: number) => {
    const target = manualBoundaryRows.find((row) => row.id === id)
    if (!target) return
    if (isRecognizedCrestEndpoint(target)) {
      showGlobalMessage("error", "识别坡顶端点不可删除")
      return
    }

    pushManualBoundaryHistory(manualBoundaryRows)
    const nextRows = normalizeManualBoundaryRows(manualBoundaryRows.filter((row) => row.id !== id))
    setManualBoundaryRows(nextRows)
    syncManualBoundarySegmentTypes(nextRows)
    setSelectedSegmentIndex(null)
    setBlastAreaPlaneAvailable(false)
    setShowBlastAreaPlane(false)
    setBlastAreaPlaneData(null)
    showGlobalMessage("success", "删除成功")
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
      setUpperBoundaryData([])
      setLowerBoundaryData([])
      setSlopeTopData([])
      setSlopeBottomData([])
      eventBus.emit("drawSlopeLines", { topPoints: [], bottomPoints: [] })
      setBlastAreaPlaneAvailable(false)
      setShowBlastAreaPlane(false)
      setBlastAreaPlaneData(null)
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
    setManualBoundaryRows((prev) => {
      const editableRows = prev.filter((row) => !isRecognizedCrestEndpoint(row))
      const recognizedStart = prev.find((row) => row.source === "recognized_crest_start")
      const recognizedEnd = prev.find((row) => row.source === "recognized_crest_end")
      return normalizeManualBoundaryRows([
        ...editableRows,
        {
          id: prev.length + 1,
          controlPoint: prev.length + 1,
          x: "",
          y: "",
          z: "",
          boundaryLine: "",
          boundaryType: "-",
          source: "manual",
        },
        ...(recognizedStart ? [recognizedStart] : []),
        ...(recognizedEnd ? [recognizedEnd] : []),
      ])
    })
  }

  const handleManualBoundaryDrawPlaneImplemented = async () => {
    if (isSavingManualBoundary) return
    if (!canDrawManualBoundaryPlane) {
      showGlobalMessage("error", hasRecognizedCrestEndpoints
        ? "请至少输入 2 个有效边界点"
        : "请至少输入 3 个有效边界点")
      return
    }

    const toPoint = (row: ManualBoundaryRow): ManualBoundaryPoint | null => {
      if (!hasManualBoundaryCoordinates(row)) return null
      const z = Number(row.z || 0)
      return {
        id: row.controlPoint,
        x: Number(row.x),
        y: Number(row.y),
        z: Number.isFinite(z) ? z : 0,
        boundaryType: normalizeBoundaryType(row.boundaryType),
      }
    }
    const editablePoints = manualBoundaryRows
      .filter((row) => !isRecognizedCrestEndpoint(row))
      .map((row) => {
        return toPoint(row)
      })
      .filter((point): point is ManualBoundaryPoint => Boolean(point))
    const recognizedStart = manualBoundaryRows.find((row) => row.source === "recognized_crest_start")
    const recognizedEnd = manualBoundaryRows.find((row) => row.source === "recognized_crest_end")
    const usesRecognizedCrest = Boolean(hasRecognizedCrestEndpoints && recognizedStart && recognizedEnd)
    let points: ManualBoundaryPoint[]

    if (usesRecognizedCrest) {
      const start = toPoint(recognizedStart!)
      const end = toPoint(recognizedEnd!)
      if (!start || !end || editablePoints.length < 2) {
        showGlobalMessage("error", "识别坡顶线或手动边界点无效")
        return
      }
      const crestInterior = upperBoundaryData
        .slice(1, -1)
        .reverse()
        .map((point) => ({
          id: 0,
          x: point.x,
          y: point.y,
          z: point.z,
          boundaryType: "VARIABLE" as BoundaryType,
        }))
      points = [
        { ...start, boundaryType: "FREE_FACE" as BoundaryType },
        ...editablePoints,
        { ...end, boundaryType: "VARIABLE" as BoundaryType },
        ...crestInterior,
      ].map((point, index) => ({ ...point, id: index + 1 }))
      points[points.length - 1].boundaryType = "VARIABLE"
    } else {
      points = editablePoints
    }

    if (points.length < 3) {
      showGlobalMessage("error", "请至少输入 3 个有效边界点")
      return
    }

    const projectData = getProjectData()
    const rawProjectId = projectData.id ?? ProjectManager.getProjectId()
    const projectIdText = String(rawProjectId ?? "").trim()
    const hasProjectId = Boolean(projectIdText)

    const projectId = hasProjectId
      ? /^\d+$/.test(projectIdText) && Number.isSafeInteger(Number(projectIdText))
        ? Number(projectIdText)
        : projectIdText
      : undefined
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

    let savedBlastAreaId: string | number | null = null
    let saveTemporary = false

    setIsSavingManualBoundary(true)
    try {
      const response = await blastAreaApi.saveBlastArea(payload)
      const result = response.data
      if (typeof result?.code === "number" && result.code !== 0 && result.code !== 200) {
        throw new Error(result.msg || result.message || "保存爆区失败")
      }
      savedBlastAreaId = result?.blastAreaId ?? result?.data?.blastAreaId ?? null
      saveTemporary = result?.temporary === true || result?.data?.temporary === true
      if (savedBlastAreaId != null) {
        sessionStorage.setItem("temporaryBlastAreaId", String(savedBlastAreaId))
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
    if (!usesRecognizedCrest) {
      setUpperBoundaryData([])
      setLowerBoundaryData([])
      setSlopeTopData([])
      setSlopeBottomData([])
    }
    setBlastBoundaryLoop({
      signature,
      slopeTopPoints: points,
      upperBoundaryPoints: [],
    })
    setBoundaryConfig({
      signature,
      segmentTypes: segmentTypesForLoop,
    })
    setBlastAreaPlaneData({
      points: points.map((point) => ({
        id: point.id,
        x: point.x,
        y: point.y,
        z: point.z,
        boundaryType: normalizeBoundaryType(point.boundaryType),
      })),
      segmentTypes: segmentTypesForLoop,
      holes: [],
      highlightedHoleSeq: null,
    })
    lastBoundarySignatureRef.current = signature
    setSegmentTypes(segmentTypesForLoop)
    initialSegmentTypesRef.current = [...segmentTypesForLoop]
    setHasBoundaryLineModified(false)
    setBlastAreaPlaneAvailable(true)
    setShowBlastAreaPlane(true)
    setShowSlopeLinesInCanvas(usesRecognizedCrest)
    if (!usesRecognizedCrest) {
      eventBus.emit("drawSlopeLines", { topPoints: [], bottomPoints: [] })
    }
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
    })
    eventBus.emit("setBlastAreaClosedLoopVisible", true)
    if (!saveTemporary) {
      showGlobalMessage("success", "爆区保存并绘制成功")
    } else {
      showGlobalMessage("success", "爆区边界已暂存（未关联项目，稍后创建项目可自动绑定）")
    }
  }

  const handleRecognizeModelOutline = async () => {
    if (isRecognizingOutline) return

    const modelState = useModelStore.getState()
    const cutState = useModelCutStore.getState()
    let sourceFile: File | null = null
    let sourceLabel = ""
    outlineAbortRef.current?.abort()
    const controller = new AbortController()
    outlineAbortRef.current = controller
    setIsRecognizingOutline(true)
    let timedOut = false
    const timeoutId = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, 5 * 60 * 1000)

    try {
      if (cutState.cutStatus === "success" && cutState.result?.downloadUrl) {
        const filename = `cut-${cutState.result.resultId || "model"}.ply`
        sourceFile = await fetchOutlineSourceFile(cutState.result.downloadUrl, filename, controller.signal)
        sourceLabel = "剖切模型"
      } else if (modelState.plyFile) {
        sourceFile = modelState.plyFile
        sourceLabel = "原始模型"
      }

      if (!sourceFile) {
        showGlobalMessage("error", "未找到可用于识别的 PLY 模型")
        return
      }

      setOutlineRecognitionMessage("正在准备模型")

      const asciiPly = await prepareAsciiPly(sourceFile)
      setOutlineRecognitionMessage("正在识别坡顶线")
      const outline = await extractBlastAreaOutline(asciiPly, controller.signal)
      if (!outline.upperBoundary) {
        throw new Error("未识别到有效坡顶线")
      }

      const topPoints = outline.upperBoundary.points.map(([x, y, z], index) => ({ id: index + 1, x, y, z }))
      const bottomPoints = (outline.lowerBoundary?.points ?? []).map(([x, y, z], index) => ({ id: index + 1, x, y, z }))
      setUpperBoundaryData(topPoints)
      setLowerBoundaryData(bottomPoints)
      setSlopeTopData(topPoints.map((point) => ({ id: point.id, x: point.x, y: point.y })))
      setSlopeBottomData(bottomPoints.map((point) => ({ id: point.id, x: point.x, y: point.y })))
      const firstPoint = topPoints[0]
      const lastPoint = topPoints[topPoints.length - 1]
      pushManualBoundaryHistory(manualBoundaryRows)
      const editableRows = manualBoundaryRows.filter((row) => !isRecognizedCrestEndpoint(row))
      const recognizedRows = normalizeManualBoundaryRows([
        ...editableRows,
        {
          id: 1,
          controlPoint: 1,
          x: String(firstPoint.x),
          y: String(firstPoint.y),
          z: String(firstPoint.z),
          boundaryLine: "坡顶线",
          boundaryType: "VARIABLE",
          source: "recognized_crest_start",
        },
        {
          id: editableRows.length + 2,
          controlPoint: editableRows.length + 2,
          x: String(lastPoint.x),
          y: String(lastPoint.y),
          z: String(lastPoint.z),
          boundaryLine: "坡顶线",
          boundaryType: "VARIABLE",
          source: "recognized_crest_end",
        },
      ])
      setManualBoundaryRows(recognizedRows)
      syncManualBoundarySegmentTypes(recognizedRows)
      setBlastAreaPlaneAvailable(false)
      setShowBlastAreaPlane(false)
      setBlastAreaPlaneData(null)
      setOutlineSourceLabel(`${sourceLabel}: ${outline.filename}`)
      setOutlineRecognitionMessage(`已识别坡顶线 ${topPoints.length} 个点`)
      eventBus.emit("drawSlopeLines", {
        topPoints,
        bottomPoints,
        topLines: outline.upperBoundary.lines,
        bottomLines: outline.lowerBoundary?.lines,
        topColor: outline.upperBoundary.color,
        bottomColor: outline.lowerBoundary?.color,
      })
      showGlobalMessage("success", "坡顶线识别完成，请输入至少两个爆区补充点")
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError" && !timedOut) return
      if (timedOut) {
        const message = "坡顶线识别超时，请缩小模型或稍后重试"
        setOutlineRecognitionMessage(message)
        showGlobalMessage("error", message)
        return
      }
      const message = error instanceof Error ? error.message : "坡顶线识别失败"
      setOutlineRecognitionMessage(message)
      showGlobalMessage("error", message)
    } finally {
      window.clearTimeout(timeoutId)
      setIsRecognizingOutline(false)
      outlineAbortRef.current = null
    }
  }

  /* Legacy supplementary-boundary workflow removed in favor of the existing boundary table.
  const handleDrawSmartBoundary = async () => {
    if (isSavingManualBoundary) return
    const crest = upperBoundaryData.map((point) => ({ x: point.x, y: point.y, z: point.z }))
    const supplements = smartSupplementRows
      .map(getSmartSupplementPoint)
      .filter((point): point is { id: number; x: number; y: number; z: number } => point !== null)

    if (crest.length < 2) {
      showGlobalMessage("error", "请先识别有效坡顶线")
      return
    }
    if (supplements.length < 2) {
      showGlobalMessage("error", "请至少输入两个有效爆区补充点")
      return
    }

    const forwardCost = distance2D(crest[crest.length - 1], supplements[0]) + distance2D(supplements[supplements.length - 1], crest[0])
    const reversedSupplements = [...supplements].reverse()
    const reverseCost = distance2D(crest[crest.length - 1], reversedSupplements[0]) + distance2D(reversedSupplements[reversedSupplements.length - 1], crest[0])
    const orderedSupplements = reverseCost < forwardCost ? reversedSupplements : supplements
    const combined = [
      ...crest.map((point, index) => ({ id: index + 1, ...point, boundaryType: "VARIABLE" as BoundaryType })),
      ...orderedSupplements.map((point, index) => ({
        id: crest.length + index + 1,
        x: point.x,
        y: point.y,
        z: point.z,
        boundaryType: "FREE_FACE" as BoundaryType,
      })),
    ]
    combined[combined.length - 1].boundaryType = "VARIABLE"

    if (polygonArea(combined) <= 1e-6) {
      showGlobalMessage("error", "爆区边界面积无效，请检查补充点位置")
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
    const projectId = /^\d+$/.test(projectIdText) && Number.isSafeInteger(projectIdNumber)
      ? projectIdNumber
      : projectIdText
    const stakeNumber = projectData.pileNumber || ""
    const areaName = projectData.workArea
      ? stakeNumber ? `${projectData.workArea}-${stakeNumber}爆破` : `${projectData.workArea}爆破`
      : projectData.projectName || sessionStorage.getItem("currentProjectTitle") || "爆区"
    const payload: SaveBlastAreaRequest = {
      projectId,
      areaName,
      stakeNumber,
      geometries: combined.map((point, index) => ({
        vertexIndex: point.id,
        coordX: point.x,
        coordY: point.y,
        coordZ: point.z,
        nextVertexIndex: combined[(index + 1) % combined.length].id,
        boundaryType: segmentTypeLabelMap[point.boundaryType],
      })),
    }

    setIsSavingManualBoundary(true)
    try {
      const response = await blastAreaApi.saveBlastArea(payload)
      const result = response.data
      if (typeof result?.code === "number" && result.code !== 0 && result.code !== 200) {
        throw new Error(result.msg || "保存爆区失败")
      }
    } catch (error) {
      const responseData = (error as { response?: { data?: { msg?: string; message?: string } } }).response?.data
      showGlobalMessage("error", responseData?.msg || responseData?.message || (error instanceof Error ? error.message : "保存爆区失败"))
      return
    } finally {
      setIsSavingManualBoundary(false)
    }

    const segmentTypes = combined.map((point) => point.boundaryType)
    const signature = computeBlastBoundaryConfigSignature(combined.map((point) => ({ x: point.x, y: point.y })))
    setCoordTableData(combined.map((point) => ({ id: point.id, x: point.x, y: point.y })))
    setBlastBoundaryLoop({
      signature,
      slopeTopPoints: combined.slice(0, crest.length),
      upperBoundaryPoints: combined.slice(crest.length),
    })
    setBoundaryConfig({ signature, segmentTypes })
    setBlastAreaPlaneData({
      points: combined,
      segmentTypes,
      holes: [],
      highlightedHoleSeq: null,
    })
    setBlastAreaPlaneAvailable(true)
    setShowBlastAreaPlane(true)
    eventBus.emit("createBlastAreaClosedLoop", {
      slopeTopPoints: combined.slice(0, crest.length),
      upperBoundaryPoints: combined.slice(crest.length),
      loopPoints: [...combined, combined[0]],
      segmentTypes,
    })
    eventBus.emit("setBlastAreaClosedLoopVisible", true)
    showGlobalMessage("success", "智能识别爆区保存并绘制成功")
  }

  */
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
  const step1InProgress = (isSelectingPoints || isProcessing) && !step1Done
  const step2InProgress = step1Done && isProcessing && !step2Done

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
    setBlastAreaPlaneData(null)
    setSegmentTypes([])
    setSelectedSegmentIndex(null)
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

        const backendParamValues =
          data.default_params ??
          (data.data && typeof data.data === 'object' && !Array.isArray(data.data) ? data.data : null);

        if (backendParamValues) {
          console.log('[BlastArea] 收到默认参数:', backendParamValues);
          const layoutParamValues = { ...backendParamValues };
          delete layoutParamValues.superDepth;
          delete layoutParamValues.super_depth;
          setParamValues(layoutParamValues);
          if (
            backendParamValues.holeSpacing === undefined &&
            backendParamValues.hole_spacing === undefined
          ) {
            console.warn('[BlastArea] 后端 default_params 未返回孔距字段 holeSpacing/hole_spacing');
          }
          if (
            backendParamValues.rowSpacing === undefined &&
            backendParamValues.row_spacing === undefined
          ) {
            console.warn('[BlastArea] 后端 default_params 未返回排距字段 rowSpacing/row_spacing');
          }
          console.log('[BlastArea] 已设置默认参数到store');
        } else {
          console.warn('[BlastArea] 后端未返回 default_params，孔距/排距无法写入前端展示');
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
    if (!hasValidCoordData) return;
    eventBus.emit('markCoordinatePoints', coordTableData);
    console.log('发送爆区坐标点:', coordTableData);
  };
  const handleConfirmDialogOk = () => {
    setShowConfirmDialog(false);
    setIsSelectingPoints(false);
    eventBus.emit('disableSlopePointSelection');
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
      setShowConfirmDialog(false)
      outlineAbortRef.current?.abort()
      setIsRecognizingOutline(false)
      setOutlineRecognitionMessage("")
      setOutlineSourceLabel("")
      eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetState])
  React.useEffect(() => {
    const clearOutlineDraft = () => {
      outlineAbortRef.current?.abort()
      setIsRecognizingOutline(false)
      setOutlineRecognitionMessage("")
      setOutlineSourceLabel("")
      setUpperBoundaryData([])
      setLowerBoundaryData([])
      setSlopeTopData([])
      setSlopeBottomData([])
      setManualBoundaryRows((rows) => normalizeManualBoundaryRows(
        rows.filter((row) => !isRecognizedCrestEndpoint(row))
      ))
      setBlastAreaPlaneAvailable(false)
      setShowBlastAreaPlane(false)
      setBlastAreaPlaneData(null)
      eventBus.emit("drawSlopeLines", { topPoints: [], bottomPoints: [] })
    }
    const unsubscribe = eventBus.on("clearModel", clearOutlineDraft)
    const unsubscribeSourceChanged = eventBus.on("blastAreaOutlineSourceChanged", clearOutlineDraft)
    return () => {
      unsubscribe()
      unsubscribeSourceChanged()
      outlineAbortRef.current?.abort()
    }
  }, [])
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
    const hasBoundaryPlaneSource = blastBoundarySegments.length > 0
    if (hasBoundaryPlaneSource) return

    setBlastAreaPlaneAvailable(false)
    setBlastAreaPlaneData(null)
    if (showBlastAreaPlane) {
      setShowBlastAreaPlane(false)
    }
  }, [blastBoundarySegments.length, setBlastAreaPlaneAvailable, setBlastAreaPlaneData, setShowBlastAreaPlane, showBlastAreaPlane])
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
            <span style={panelTitleStyle}>爆区规划</span>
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
          {/* Legacy intelligent-recognition panel removed; recognition now uses the existing boundary table. */}
          {/*
          <Block $style={{ marginBottom: "1rem" }} marginTop="0">
            <Block marginBottom="0.75rem">
              <Block $style={{ ...sectionTitleContainerStyle, marginBottom: "8px" } as any}>
                <span style={sectionTitleBarStyle}></span>
                <span style={sectionTitleStyle}>模型智能识别</span>
              </Block>
              <button
                type="button"
                onClick={() => { void handleRecognizeModelOutline() }}
                disabled={!hasOutlineSourceModel || isRecognizingOutline}
                className={css(hasOutlineSourceModel && !isRecognizingOutline ? primaryButtonStyle : primaryDisabledStyle)}
                style={{ width: "100%", cursor: hasOutlineSourceModel && !isRecognizingOutline ? "pointer" : "not-allowed" }}
              >
                <span style={hasOutlineSourceModel && !isRecognizingOutline ? primaryButtonTextStyle : disabledTextStyle}>
                  {isRecognizingOutline ? "正在识别..." : "智能识别坡顶线"}
                </span>
              </button>
              {(outlineRecognitionMessage || upperBoundaryData.length > 0) && (
                <div
                  style={{
                    marginTop: "8px",
                    color: outlineRecognitionMessage.includes("失败") || outlineRecognitionMessage.includes("未识别") ? "#b91c1c" : "#475569",
                    fontSize: "12px",
                    lineHeight: 1.5,
                  }}
                >
                  {outlineRecognitionMessage || `已识别坡顶线 ${upperBoundaryData.length} 个点`}
                  {outlineSourceLabel ? ` (${outlineSourceLabel})` : ""}
                </div>
              )}

              {upperBoundaryData.length >= 2 && (
                <Block marginTop="10px">
                  <Block $style={{ ...sectionTitleContainerStyle, marginBottom: "8px" } as any}>
                    <span style={sectionTitleBarStyle}></span>
                    <span style={sectionTitleStyle}>爆区补充点</span>
                  </Block>
                  <div style={{ ...blastAreaTableContainerStyle, overflow: "hidden" }}>
                    <table style={blastAreaTableStyle}>
                      <thead>
                        <tr>
                          <th style={{ ...manualBoundaryTableHeaderStyle, width: "18%" }}>序号</th>
                          <th style={{ ...manualBoundaryTableHeaderStyle, width: "27%" }}>X</th>
                          <th style={{ ...manualBoundaryTableHeaderStyle, width: "27%" }}>Y</th>
                          <th style={{ ...manualBoundaryTableHeaderStyle, width: "28%" }}>Z</th>
                        </tr>
                      </thead>
                      <tbody>
                        {smartSupplementRows.map((row) => (
                          <tr key={row.id}>
                            <td style={manualBoundaryTableCellStyle}>{row.id}</td>
                            {(["x", "y", "z"] as const).map((field) => (
                              <td key={field} style={manualBoundaryTableCellStyle}>
                                <input
                                  type="text"
                                  aria-label={`爆区补充点${row.id}${field}`}
                                  value={row[field]}
                                  onChange={(event) => updateSmartSupplementRow(row.id, field, event.currentTarget.value)}
                                  style={manualBoundaryTableInputStyle}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={{ ...manualBoundaryControlRowStyle, marginTop: "8px" }}>
                    <button type="button" onClick={addSmartSupplementRow} className={css(auxiliaryButtonStyle)}>
                      <span style={auxiliaryButtonTextStyle}>添加补充点</span>
                    </button>
                  </div>
                  <div style={{ ...manualBoundaryControlRowStyle, marginTop: "8px" }}>
                    <button
                      type="button"
                      onClick={() => { void handleDrawSmartBoundary() }}
                      disabled={!canDrawSmartBoundary}
                      className={css(canDrawSmartBoundary ? primaryButtonStyle : primaryDisabledStyle)}
                      style={{ width: "100%", cursor: canDrawSmartBoundary ? "pointer" : "not-allowed" }}
                    >
                      <span style={canDrawSmartBoundary ? primaryButtonTextStyle : disabledTextStyle}>
                        {isSavingManualBoundary ? "保存中..." : "确认并绘制智能爆区"}
                      </span>
                    </button>
                  </div>
                </Block>
              )}
            </Block>

          */}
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

            <div style={{ ...blastAreaTableContainerStyle, position: "relative", overflow: "visible" }}>
              <table style={blastAreaTableStyle}>
                <thead>
                  <tr>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "14%" }}>控制点</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "11%" }}>x</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "11%" }}>y</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "11%" }}>z</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "16%" }}>边界线</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "27%" }}>边界类型</th>
                    <th style={{ ...manualBoundaryTableHeaderStyle, width: "10%" }}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {manualBoundaryRows.map((row, rowIndex) => {
                    const hasCoordinates = hasManualBoundaryCoordinates(row)
                    const isRecognizedEndpoint = isRecognizedCrestEndpoint(row)
                    const segmentIndex = manualBoundaryRows
                      .slice(0, rowIndex)
                      .filter((item) => hasManualBoundaryCoordinates(item)).length
                    const canSelectSegment =
                      hasCoordinates && !isRecognizedEndpoint && segmentIndex < blastBoundarySegments.length
                    const isRowSelected =
                      canSelectSegment && selectedSegmentIndex === segmentIndex
                    const rowCellStyle = isRecognizedEndpoint
                      ? manualBoundaryRecognizedTableCellStyle
                      : isRowSelected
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
                      style={{
                        cursor: canSelectSegment ? "pointer" : "default",
                      }}
                    >
                      <td style={rowCellStyle}>
                        {row.source === "recognized_crest_start"
                          ? "起点"
                          : row.source === "recognized_crest_end"
                            ? "终点"
                            : row.controlPoint}
                      </td>
                      {(["x", "y", "z", "boundaryLine", "boundaryType"] as ManualBoundaryField[]).map((field) => {
                        return (
                          <td key={field} style={rowCellStyle}>
                            {field === "boundaryLine" ? (
                              isRecognizedEndpoint ? "坡顶线" : row.boundaryLine
                            ) : field === "boundaryType" ? (
                              isRecognizedEndpoint ? (
                                null
                              ) : hasCoordinates ? (
                                <select
                                  aria-label={`手动边界控制点${row.controlPoint}边界类型`}
                                  value={row.boundaryType === "-" ? "VARIABLE" : row.boundaryType}
                                  onChange={(e) => handleManualBoundaryChange(row.id, "boundaryType", normalizeBoundaryType(e.target.value))}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => e.stopPropagation()}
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
                                readOnly={isRecognizedEndpoint}
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                style={isRecognizedEndpoint
                                  ? { ...manualBoundaryTableInputStyle, color: "#1f66ff", fontWeight: 700 }
                                  : manualBoundaryTableInputStyle}
                              />
                            )}
                          </td>
                        )
                      })}
                      <td style={rowCellStyle}>
                        <button
                          type="button"
                          aria-label={`删除手动边界控制点${row.controlPoint}`}
                          title={isRecognizedEndpoint ? "识别坡顶端点不可删除" : "删除边界点/线"}
                          disabled={isRecognizedEndpoint}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleManualBoundaryDelete(row.id)
                          }}
                          className={css(
                            isRecognizedEndpoint
                              ? manualBoundaryDeleteButtonDisabledStyle
                              : manualBoundaryDeleteButtonStyle
                          )}
                        >
                          <DeleteIcon size={13} />
                        </button>
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
              <button
                type="button"
                aria-label="添加边界点/线"
                title="添加边界点/线"
                onClick={handleManualBoundaryAddPointOrLineImplemented}
                className={css(manualBoundaryTableAddButtonStyle)}
              >
                <span style={manualBoundaryTableAddIconLineStyle} />
                <span style={manualBoundaryTableAddIconVerticalLineStyle} />
              </button>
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
              {OUTLINE_RECOGNITION_ENABLED && (
              <div style={manualBoundaryControlRowStyle}>
                <button
                  type="button"
                  onClick={() => { void handleRecognizeModelOutline() }}
                  disabled={!canRecognizeModelOutline}
                  className={css(canRecognizeModelOutline ? auxiliaryButtonStyle : auxiliaryDisabledStyle)}
                  style={{ cursor: canRecognizeModelOutline ? "pointer" : "not-allowed" }}
                >
                  <div style={canRecognizeModelOutline ? auxiliaryButtonTextStyle : disabledTextStyle}>
                    {isRecognizingOutline ? "正在识别..." : "智能识别坡顶坡脚线"}
                  </div>
                </button>
              </div>
              )}
              <div style={manualBoundaryControlRowStyle}>
                <button
                  type="button"
                  onClick={handleManualBoundaryDrawPlaneImplemented}
                  disabled={!canDrawManualBoundaryPlane}
                  className={css(canDrawManualBoundaryPlane ? primaryButtonStyle : primaryDisabledStyle)}
                  style={{ cursor: canDrawManualBoundaryPlane ? "pointer" : "not-allowed" }}
                >
                  <div style={canDrawManualBoundaryPlane ? primaryButtonTextStyle : disabledTextStyle}>
                    {isSavingManualBoundary ? "保存中..." : "确认并绘制爆区平面图"}
                  </div>
                </button>
              </div>
            </div>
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

          </>
          )}

        </Block>
      </ContentWrapper>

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

