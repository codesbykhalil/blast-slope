import React, { useState, useCallback, useEffect, useRef } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import { Input, SIZE } from "baseui/input"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import { DEFAULT_BENCH_HEIGHT_METERS, useBlastAreaStore } from "~/store/blastAreaStore"
import {
  type BlastDesignParamGroupKey,
  type BlastDesignParamKey,
  pickDesignBlastParams,
  useAutoHoleStore,
} from "~/store/autoHoleStore"
import {
  buildBlastBoundaryLoopPolygon,
  computeBlastBoundaryConfigSignature,
  getSortedTopUpperForBoundary,
} from "~/utils/slopeLayoutBoundary"
import { postSlopeLayout } from "~/utils/slopeLayoutClient"
import eventBus from "~/utils/eventBus"
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle
} from "~/styles/buttonStyles"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  successBoxStyle,
  errorBoxStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle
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
  tablePaginationInputStyle
} from "~/styles/tableStyles"
import {
  propertyInputOverrides,
  propertyLabelStyle,
  propertyPanelStyle,
  propertyRowStyle,
  propertyToggleStyle,
} from "~/styles/paramInputStyles"

const DATA_INSUFFICIENT_MSG =
  "数据不足：无法构成有效爆区闭环。闭环由「坡顶折线 + 上边界折线」拼接（与爆区面板一致）；多边形至少需 3 个顶点，例如坡顶 2 点 + 上边 1 点，或坡顶 1 点 + 上边 2 点。"

const AUTO_HOLE_DEBUG = false
const BLAST_HOLE_COLOR_RGB: [number, number, number] = [37 / 255, 99 / 255, 235 / 255]
const RECOMMENDED_HOLE_SPACING = 2.5 //推荐孔距值
const RECOMMENDED_ROW_SPACING = 3.0  //推荐排距值
let hasActivatedAutoHoleCanvasPreview = false

const DESIGN_PARAM_GROUPS: Array<{
  key: BlastDesignParamGroupKey
  title: string
  fields: Array<{ key: BlastDesignParamKey; label: string }>
}> = [
  {
    key: "mainBlastParams",
    title: "主爆孔设计参数",
    fields: [
      { key: "holeSpacing", label: "孔距" },
      { key: "rowSpacing", label: "排距" },
      { key: "holeDepth", label: "孔深" },
      { key: "extraDepth", label: "超深" },
      { key: "chargingFactor", label: "装药系数" },
      { key: "stemmingLength", label: "堵塞长度" },
    ],
  },
  {
    key: "presplitParams",
    title: "预裂孔（光爆孔）设计参数",
    fields: [
      { key: "holeSpacing", label: "孔距" },
      { key: "rowSpacing", label: "排距" },
      { key: "holeDepth", label: "孔深" },
      { key: "extraDepth", label: "超深" },
      { key: "stemmingLength", label: "堵塞长度" },
      { key: "linearChargeDensity", label: "线装药密度" },
    ],
  },
  {
    key: "bufferParams",
    title: "缓冲孔设计参数",
    fields: [
      { key: "holeSpacing", label: "孔距" },
      { key: "rowSpacing", label: "排距" },
      { key: "holeDepth", label: "孔深" },
      { key: "extraDepth", label: "超深" },
      { key: "stemmingLength", label: "堵塞长度" },
      { key: "chargingFactor", label: "装药系数" },
      { key: "linearChargeDensity", label: "线装药密度" },
    ],
  },
]

const PARAM_KEYS_WITHOUT_UNIT = new Set<BlastDesignParamKey>(["chargingFactor"])

const formatParamLabel = (field: { key: BlastDesignParamKey; label: string }) =>
  PARAM_KEYS_WITHOUT_UNIT.has(field.key) ? field.label : `${field.label}（m）`

interface NormalizedPoint {
  x: number
  y: number
  z: number
}

interface NormalizedHole {
  index: number
  collar: NormalizedPoint
  bottom: NormalizedPoint
  height: number
  chargeAmount?: number
  rowIndex?: number
  displayRow?: number
  colInRow?: number
}

const formatNumber = (value: number, digits: number = 1) =>
  Number.isFinite(value) ? Number(value).toFixed(digits) : ""

const formatSpacingForDisplay = (value: number) =>
  Number.isFinite(value) ? Number(value.toFixed(3)).toString() : ""

const firstFiniteNumber = (...values: unknown[]) => {
  for (const value of values) {
    if (value === undefined || value === null) continue
    if (typeof value === "string" && value.trim() === "") continue
    const numeric = Number(value)
    if (Number.isFinite(numeric)) return numeric
  }
  return null
}

const preventWheelChange = (event: React.WheelEvent<HTMLInputElement>) => {
  event.currentTarget.blur()
}

const normalizeHoleData = (hole: any, index: number): NormalizedHole => {
  let collar: NormalizedPoint = { x: 0, y: 0, z: 0 }
  let bottom: NormalizedPoint = { x: 0, y: 0, z: 0 }
  if (typeof hole === "object" && hole !== null && !Array.isArray(hole)) {
    if ("x1" in hole || "y1" in hole || "z1" in hole || "x2" in hole || "y2" in hole || "z2" in hole) {
      collar = {
        x: Number(hole.x1 ?? 0),
        y: Number(hole.y1 ?? 0),
        z: Number(hole.z1 ?? 0)
      }
      bottom = {
        x: Number(hole.x2 ?? collar.x),
        y: Number(hole.y2 ?? collar.y),
        z: Number(hole.z2 ?? collar.z)
      }
    } else if ("collar" in hole || "bottom" in hole) {
      const c = (hole as any).collar ?? {}
      const b = (hole as any).bottom ?? {}
      collar = {
        x: Number(c.x ?? 0),
        y: Number(c.y ?? 0),
        z: Number(c.z ?? 0)
      }
      bottom = {
        x: Number(b.x ?? collar.x),
        y: Number(b.y ?? collar.y),
        z: Number(b.z ?? collar.z)
      }
    } else {

      const x = Number((hole as any).x ?? (hole as any)[0] ?? 0)
      const y = Number((hole as any).y ?? (hole as any)[1] ?? 0)
      const z = Number((hole as any).z ?? (hole as any)[2] ?? 0)
      collar = { x, y, z }
      bottom = { x, y, z }
    }
  } else if (Array.isArray(hole)) {
    const x = Number(hole[0] ?? 0)
    const y = Number(hole[1] ?? 0)
    const z = Number(hole[2] ?? 0)
    collar = { x, y, z }
    bottom = { x, y, z }
  }

  const dx = bottom.x - collar.x
  const dy = bottom.y - collar.y
  const dz = bottom.z - collar.z
  const height = Math.sqrt(dx * dx + dy * dy + dz * dz)
  const chargeAmount =
    typeof hole === "object" && hole !== null
      ? firstFiniteNumber(
          hole.chargeAmount,
          hole.charge_amount,
          hole.explosiveAmount,
          hole.explosive_amount,
          hole.amount
        ) ?? undefined
      : undefined

  return {
    index,
    collar,
    bottom,
    height,
    chargeAmount,
    rowIndex: firstFiniteNumber(hole?.row_index, hole?.rowIndex, hole?.display_row, hole?.displayRow) ?? undefined,
    displayRow: firstFiniteNumber(hole?.display_row, hole?.displayRow, hole?.row_index, hole?.rowIndex) ?? undefined,
    colInRow: firstFiniteNumber(hole?.col_in_row, hole?.colInRow) ?? undefined,
  }
}

export default function AutoHole() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isProcessing, setIsProcessing] = useState(false)
  const [holeTableData, setHoleTableData] = useState<NormalizedHole[]>([])
  const [hasRestoredHoleData, setHasRestoredHoleData] = useState(false)
  const [isCanvasHolePreviewActive, setIsCanvasHolePreviewActive] = useState(
    () => hasActivatedAutoHoleCanvasPreview
  )
  const [selectedHoleIndex, setSelectedHoleIndex] = useState<number | null>(null)
  const holeTableRef = useRef<HTMLDivElement>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const pageSize = 10
  const [localInputs, setLocalInputs] = useState<Record<string, string>>({})
  const [useThrowDirection, setUseThrowDirection] = useState(false)
  const [throwDirection, setThrowDirection] = useState(0)
  const upperBoundaryData = useBlastAreaStore((state) => state.upperBoundaryData)
  const coordTableData = useBlastAreaStore((state) => state.coordTableData)
  const blastBoundaryLoopSlopeTopPoints = useBlastAreaStore((state) => state.blastBoundaryLoopSlopeTopPoints)
  const blastBoundaryLoopUpperBoundaryPoints = useBlastAreaStore(
    (state) => state.blastBoundaryLoopUpperBoundaryPoints
  )
  const boundaryConfigSignature = useBlastAreaStore((state) => state.boundaryConfigSignature)
  const boundarySegmentTypes = useBlastAreaStore((state) => state.boundarySegmentTypes)
  const blastAreaPlaneAvailable = useBlastAreaStore((state) => state.blastAreaPlaneAvailable)
  const blastAreaPlaneData = useBlastAreaStore((state) => state.blastAreaPlaneData)
  const paramValues = useBlastAreaStore((state) => state.paramValues)
  const setParamValues = useBlastAreaStore((state) => state.setParamValues)
  const resetBlastAreaState = useBlastAreaStore((state) => state.resetState)
  const designParams = useAutoHoleStore((state) => state.designParams)
  const result = useAutoHoleStore((state) => state.result)
  const setResult = useAutoHoleStore((state) => state.setResult)
  const holeMethod = useAutoHoleStore((state) => state.holeMethod)
  const setHoleMethod = useAutoHoleStore((state) => state.setHoleMethod)
  const adaptiveType = useAutoHoleStore((state) => state.adaptiveType)
  const setAdaptiveType = useAutoHoleStore((state) => state.setAdaptiveType)
  const rowCount = useAutoHoleStore((state) => state.rowCount)
  const setRowCount = useAutoHoleStore((state) => state.setRowCount)
  const toleranceThreshold = useAutoHoleStore((state) => state.toleranceThreshold)
  const setToleranceThreshold = useAutoHoleStore((state) => state.setToleranceThreshold)
  const adjustmentThreshold = useAutoHoleStore((state) => state.adjustmentThreshold)
  const setAdjustmentThreshold = useAutoHoleStore((state) => state.setAdjustmentThreshold)
  const updateDesignParam = useAutoHoleStore((state) => state.updateDesignParam)
  const resetAutoHoleState = useAutoHoleStore((state) => state.resetState)
  const rawHoleSpacing = String(paramValues.holeSpacing || "").trim()
  const rawRowSpacing = String(paramValues.rowSpacing || "").trim()
  const configuredHoleDepth = firstFiniteNumber(designParams.mainBlastParams.holeDepth?.design)
  const benchHeight = firstFiniteNumber(paramValues.benchHeight) ?? DEFAULT_BENCH_HEIGHT_METERS
  const overDepthCoefficient = firstFiniteNumber(paramValues.superDepth)
  const designHoleDepth =
    configuredHoleDepth !== null && configuredHoleDepth > 0
      ? configuredHoleDepth
      : overDepthCoefficient !== null && overDepthCoefficient >= 0
        ? benchHeight * (1 + overDepthCoefficient)
        : null
  const recommendedHoleSpacing = formatSpacingForDisplay(RECOMMENDED_HOLE_SPACING)
  const recommendedRowSpacing = formatSpacingForDisplay(RECOMMENDED_ROW_SPACING)
  const nTopBoundary =
    blastBoundaryLoopSlopeTopPoints?.length > 0
      ? blastBoundaryLoopSlopeTopPoints.length
      : Math.max(0, coordTableData.length - 2)
  const nUpperBoundary =
    blastBoundaryLoopUpperBoundaryPoints?.length > 0
      ? blastBoundaryLoopUpperBoundaryPoints.length
      : upperBoundaryData.length

  const loopPreview = buildBlastBoundaryLoopPolygon({
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    coordTableData,
    upperBoundaryData,
  })

  const hasDrawableBlastAreaPlane =
    blastAreaPlaneAvailable === true && (blastAreaPlaneData?.points.length ?? 0) >= 3
  const hasValidData =
    hasDrawableBlastAreaPlane && loopPreview !== null && (loopPreview.polygonVertices?.length ?? 0) >= 3

  const getCurrentBoundarySignature = useCallback(() => {
    const sorted = getSortedTopUpperForBoundary({
      blastBoundaryLoopSlopeTopPoints,
      blastBoundaryLoopUpperBoundaryPoints,
      coordTableData,
      upperBoundaryData,
    })
    if (sorted === null) return null
    return computeBlastBoundaryConfigSignature(
      sorted.sortedTop.map((p) => ({ x: p.x, y: p.y })),
      sorted.sortedUpper.map((p) => ({ x: p.x, y: p.y }))
    )
  }, [
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    coordTableData,
    upperBoundaryData,
  ])

  useEffect(() => {
    if (!AUTO_HOLE_DEBUG) return
    //打印台打印出当前爆破参数，便于调试
    console.info("[AutoHole] 当前爆破参数", {
      paramValues,
      recommendedHoleSpacing,
      recommendedRowSpacing,
      // 后端算法返回
      hasBackendHoleSpacing: rawHoleSpacing !== "",
      hasBackendRowSpacing: rawRowSpacing !== "",
    })
  }, [
    paramValues,
    recommendedHoleSpacing,
    recommendedRowSpacing,
    rawHoleSpacing,
    rawRowSpacing,
  ])
  useEffect(() => {
    try {
      const savedHoles = localStorage.getItem("slope-auto-holes")
      const currentSignature = getCurrentBoundarySignature()
      if (!currentSignature) {
        localStorage.removeItem("slope-auto-holes")
        eventBus.emit("autoHoleDataUpdated")
        setHoleTableData([])
        setSelectedHoleIndex(null)
        setHasRestoredHoleData(true)
        return
      }
      if (!savedHoles) {
        setHoleTableData([])
        setSelectedHoleIndex(null)
        setHasRestoredHoleData(true)
        return
      }

      const parsed = JSON.parse(savedHoles)
      if (Array.isArray(parsed)) {
        localStorage.removeItem("slope-auto-holes")
        eventBus.emit("autoHoleDataUpdated")
        setHoleTableData([])
        setSelectedHoleIndex(null)
        setHasRestoredHoleData(true)
        return
      }

      if (
        parsed?.boundarySignature !== currentSignature ||
        !Array.isArray(parsed?.holes) ||
        parsed.holes.length === 0
      ) {
        localStorage.removeItem("slope-auto-holes")
        eventBus.emit("autoHoleDataUpdated")
        setHoleTableData([])
        setSelectedHoleIndex(null)
        setHasRestoredHoleData(true)
        return
      }

      const normalized = parsed.holes.map((h: any) => ({
        index: h.index ?? 0,
        collar: h.collar ?? { x: 0, y: 0, z: 0 },
        bottom: h.bottom ?? { x: 0, y: 0, z: 0 },
        height: h.height ?? 0,
        chargeAmount: firstFiniteNumber(h.chargeAmount, h.charge_amount) ?? undefined,
        rowIndex: h.rowIndex,
        displayRow: h.displayRow,
        colInRow: h.colInRow,
      }))
      setHoleTableData(normalized)
      setSelectedHoleIndex(null)
      setHasRestoredHoleData(true)
    } catch (err) {
      console.warn("[AutoHole] 从 localStorage 恢复布孔数据失败:", err)
      try {
        localStorage.removeItem("slope-auto-holes")
      } catch (storageError) {
        console.warn("[AutoHole] 删除无效布孔缓存失败:", storageError)
      }
      eventBus.emit("autoHoleDataUpdated")
      setHoleTableData([])
      setSelectedHoleIndex(null)
      setHasRestoredHoleData(true)
    }
  }, [getCurrentBoundarySignature])

  useEffect(() => {
    const handleClearAll = () => {
      resetAutoHoleState()
      setIsProcessing(false)
      setHoleTableData([])
      setHasRestoredHoleData(true)
      hasActivatedAutoHoleCanvasPreview = false
      setIsCanvasHolePreviewActive(false)
      setSelectedHoleIndex(null)
      setHasUnsavedChanges(false)

      resetBlastAreaState()

      try {
        localStorage.removeItem("slope-auto-holes")
      } catch (err) {
        console.warn("[AutoHole] 清除参数缓存失败:", err)
      }
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetAutoHoleState, resetBlastAreaState])
  const updateCanvasHoles = useCallback(
    (holes: NormalizedHole[], highlightIndex?: number | null) => {
      if (!holes || holes.length === 0) {
        eventBus.emit("displayBlastBoundaryHoles", { holes: [] })
        eventBus.emit("displayHoles", { holes: [] })
        return
      }

      const payload = holes.map((h) => ({
        seq: h.index,
        x: h.collar.x,
        y: h.collar.y,
        z: h.collar.z,
      }))
      eventBus.emit("displayBlastBoundaryHoles", {
        holes: payload,
        highlightIndex: highlightIndex ?? null,
      })

      eventBus.emit("displayHoles", {
        holes: holes.map((h) => ({
          seq: h.index,
          index: h.index,
          x: h.collar.x,
          y: h.collar.y,
          z: h.collar.z,
          collar: { ...h.collar },
          bottom: { ...h.bottom },
          height: h.height,
          chargeAmount: h.chargeAmount,
          rowIndex: h.rowIndex,
          displayRow: h.displayRow,
          colInRow: h.colInRow,
        })),
        color: BLAST_HOLE_COLOR_RGB,
        is3D: true,
        highlightIndex: highlightIndex ?? null,
      })
    },
    [designHoleDepth]
  )
  useEffect(() => {
    if (designHoleDepth === null) return
    setHoleTableData((current) => {
      let changed = false
      const next = current.map((hole) => {
        const dx = hole.bottom.x - hole.collar.x
        const dy = hole.bottom.y - hole.collar.y
        const dz = hole.bottom.z - hole.collar.z
        const sourceLength = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (Math.abs(sourceLength - designHoleDepth) < 1e-6 && Math.abs(hole.height - designHoleDepth) < 1e-6) {
          return hole
        }
        changed = true
        const direction = sourceLength > 1e-6
          ? { x: dx / sourceLength, y: dy / sourceLength, z: dz / sourceLength }
          : { x: 0, y: 0, z: -1 }
        return {
          ...hole,
          bottom: {
            x: hole.collar.x + direction.x * designHoleDepth,
            y: hole.collar.y + direction.y * designHoleDepth,
            z: hole.collar.z + direction.z * designHoleDepth,
          },
          height: designHoleDepth,
        }
      })
      return changed ? next : current
    })
  }, [designHoleDepth])
  useEffect(() => {
    if (!hasRestoredHoleData || !isCanvasHolePreviewActive) return
    updateCanvasHoles(holeTableData, selectedHoleIndex)
  }, [hasRestoredHoleData, holeTableData, isCanvasHolePreviewActive, selectedHoleIndex, updateCanvasHoles])

  const handleHoleFieldChange = useCallback(
    (rowIndex: number, field: "collar" | "bottom" | "height", axis?: "x" | "y" | "z", value?: string) => {
      setHoleTableData((prev) => {
        const next = prev.map((h) => ({ ...h, collar: { ...h.collar }, bottom: { ...h.bottom } }))
        const target = next[rowIndex]
        if (!target) return prev

        if (field === "height") {
          const newHeight = designHoleDepth ?? Number(value)
          if (!Number.isFinite(newHeight) || newHeight <= 0) {
            target.height = 0
          } else {

            const dx = target.bottom.x - target.collar.x
            const dy = target.bottom.y - target.collar.y
            const dz = target.bottom.z - target.collar.z
            const oldLen = Math.sqrt(dx * dx + dy * dy + dz * dz)
            target.bottom = oldLen > 1e-6
              ? {
                  x: target.collar.x + dx * newHeight / oldLen,
                  y: target.collar.y + dy * newHeight / oldLen,
                  z: target.collar.z + dz * newHeight / oldLen,
                }
              : {
                  x: target.collar.x,
                  y: target.collar.y,
                  z: target.collar.z - newHeight,
                }
            target.height = newHeight
          }
        } else if (axis) {
          const num = Number(value)
          if (!Number.isFinite(num)) return prev
          target[field][axis] = num
          const dx = target.bottom.x - target.collar.x
          const dy = target.bottom.y - target.collar.y
          const dz = target.bottom.z - target.collar.z
          const currentLength = Math.sqrt(dx * dx + dy * dy + dz * dz)
          if (designHoleDepth !== null) {
            target.bottom = currentLength > 1e-6
              ? {
                  x: target.collar.x + dx * designHoleDepth / currentLength,
                  y: target.collar.y + dy * designHoleDepth / currentLength,
                  z: target.collar.z + dz * designHoleDepth / currentLength,
                }
              : {
                  x: target.collar.x,
                  y: target.collar.y,
                  z: target.collar.z - designHoleDepth,
                }
            target.height = designHoleDepth
          } else {
            target.height = currentLength
          }
        }
        setHasUnsavedChanges(true)
        return next
      })
    },
    [designHoleDepth]
  )
  const handleRowClick = useCallback(
    (index: number) => {
      eventBus.emit("pulseBlastBoundaryHole", { index })
      setSelectedHoleIndex(index)
    },
    []
  )
  useEffect(() => {
    if (selectedHoleIndex === null) return

    const handleDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (holeTableRef.current?.contains(target)) return
      setSelectedHoleIndex(null)
    }

    document.addEventListener("pointerdown", handleDocumentPointerDown, true)
    return () => document.removeEventListener("pointerdown", handleDocumentPointerDown, true)
  }, [selectedHoleIndex])
  useEffect(() => {
    const unsubscribe = eventBus.on("selectBlastBoundaryHole", (data?: { index?: number }) => {
      const index = Number(data?.index)
      if (!Number.isFinite(index)) return

      setSelectedHoleIndex(index)
      const rowIndex = holeTableData.findIndex((hole) => hole.index === index)
      if (rowIndex >= 0) {
        setCurrentPage(Math.floor(rowIndex / pageSize) + 1)
      }
    })

    return () => unsubscribe()
  }, [holeTableData, pageSize])

  const totalPages = Math.max(1, Math.ceil(holeTableData.length / pageSize))
  const currentData = holeTableData.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(1)
  }, [currentPage, totalPages])
  const handlePageChange = (page: number) => {
    if (page < 1) page = 1
    if (page > totalPages) page = totalPages
    setCurrentPage(page)
  }
  const isValidSpacingText = (value: string) => value === "" || /^\d*\.?\d*$/.test(value)

  const handleDesignParamChange = (
    groupKey: BlastDesignParamGroupKey,
    paramKey: BlastDesignParamKey,
    value: string
  ) => {
    if (!isValidSpacingText(value)) return
    updateDesignParam(groupKey, paramKey, value)
    if (groupKey === "mainBlastParams" && (paramKey === "holeSpacing" || paramKey === "rowSpacing")) {
      setParamValues({ [paramKey]: value })
    }
  }

  const formatRecommendedParamValue = (value: number | string | null | undefined) => {
    if (value === null || value === undefined || value === "") return "--"
    if (typeof value === "number") return formatSpacingForDisplay(value)
    return String(value)
  }

  const formatDesignParamValue = (value: number | string | null | undefined) => {
    if (value === null || value === undefined) return ""
    if (typeof value === "number") return formatSpacingForDisplay(value)
    return String(value)
  }

  const renderDesignParamsSection = (
    groupKey: BlastDesignParamGroupKey,
    title: string,
    fields: Array<{ key: BlastDesignParamKey; label: string }>
  ) => (
    <Block marginBottom="0.55rem">
      <Block
        $style={{
          ...sectionTitleContainerStyle,
          marginBottom: "6px",
          display: "flex",
          alignItems: "center",
          gap: "6px"
        }}
      >
        <div style={sectionTitleBarStyle} />
        <span style={sectionTitleStyle}>{title}</span>
      </Block>
      <Block
        $style={{
          display: "grid",
          gridTemplateColumns: "96px minmax(0, 1fr) minmax(0, 1fr)",
          columnGap: "6px",
          rowGap: "4px",
          alignItems: "center",
          fontSize: "12px",
          color: "#596579",
        }}
      >
        <span style={{ fontWeight: 600, color: "#2f3b4c" }}>参数</span>
        <span style={{ fontWeight: 600, color: "#2f3b4c", textAlign: "center" }}>推荐值</span>
        <span style={{ fontWeight: 600, color: "#2f3b4c", textAlign: "center" }}>设计值</span>
        {fields.map((field) => {
          const param = designParams[groupKey][field.key]
          const recommendedValue = formatRecommendedParamValue(param?.recommended)
          const designValue = formatDesignParamValue(param?.design)

          return (
            <React.Fragment key={`${groupKey}-${field.key}`}>
              <span style={{ color: "#2f3b4c" }}>{formatParamLabel(field)}</span>
              <input
                type="text"
                readOnly
                disabled
                value={recommendedValue}
                style={{
                  width: "100%",
                  height: "28px",
                  padding: "0 8px",
                  border: "1px solid #edf0f5",
                  borderRadius: "4px",
                  backgroundColor: "#f6f8fb",
                  color: "#6b7280",
                  fontSize: "12px",
                  fontWeight: 600,
                  textAlign: "center",
                  boxSizing: "border-box"
                }}
              />
              <input
                type="text"
                value={designValue}
                onChange={(event) => handleDesignParamChange(groupKey, field.key, event.currentTarget.value)}
                placeholder="--"
                style={{
                  width: "100%",
                  height: "28px",
                  padding: "0 8px",
                  border: "1px solid #d9dfe8",
                  borderRadius: "4px",
                  backgroundColor: "#ffffff",
                  color: "#1f2937",
                  fontSize: "12px",
                  fontWeight: 600,
                  textAlign: "center",
                  boxSizing: "border-box"
                }}
              />
            </React.Fragment>
          )
        })}
      </Block>
    </Block>
  )

  const createNumberInputHandler = (updateFunction: (value: number) => void) => {
    return {
      handleInputChange: (value: string) => {
        if (value === '') {
          setLocalInputs(prev => ({ ...prev, temp: '' }))
          return
        }
        if (value.includes('-')) {
          if (value === '-') {
            setLocalInputs(prev => ({ ...prev, temp: '-' }))
            return
          }
          if (value.indexOf('-') > 0) {

            setLocalInputs(prev => ({ ...prev, temp: '-' }))
            return
          }
        }
        if (/^-?\d*\.?\d*$/.test(value)) {
          setLocalInputs(prev => ({ ...prev, temp: value }))
        }
      },
      handleInputComplete: (value: string) => {

        const numValue = parseFloat(value) || 0
        updateFunction(numValue)

        setLocalInputs(prev => {
          const newState = { ...prev }
          delete newState['temp']
          return newState
        })
      }
    }
  }
  const createCoordInputHandler = (holeIndex: number, field: 'collar' | 'bottom', axis: 'x' | 'y' | 'z') => {
    const key = `hole-${holeIndex}-${field}-${axis}`
    const rowIndex = holeTableData.findIndex(h => h.index === holeIndex)

    return {
      handleInputChange: (value: string) => {
        if (value === '') {
          setLocalInputs(prev => ({ ...prev, [key]: '' }))
          return
        }
        if (value.includes('-')) {
          if (value === '-') {
            setLocalInputs(prev => ({ ...prev, [key]: '-' }))
            return
          }
          if (value.indexOf('-') > 0) {
            setLocalInputs(prev => ({ ...prev, [key]: '-' }))
            return
          }
        }
        if (/^-?\d*\.?\d*$/.test(value)) {
          setLocalInputs(prev => ({ ...prev, [key]: value }))
        }
      },
      handleInputComplete: (value: string) => {
        const numValue = parseFloat(value)
        if (!isFinite(numValue)) return
        handleHoleFieldChange(rowIndex, field, axis, value)
        setLocalInputs(prev => {
          const newState = { ...prev }
          delete newState[key]
          return newState
        })
      }
    }
  }
  const renderHoleParamInput = (
    label: string,
    key: "toleranceThreshold" | "adjustmentThreshold" | "throwDirection",
    value: number,
    updateFunction: (value: number) => void,
    placeholder: string,
    unit: string,
    displayMultiplier = 1
  ) => {
    const displayValue = Number((value * displayMultiplier).toFixed(10))
    const inputValue = localInputs[key] !== undefined ? localInputs[key] : displayValue.toString()
    const handler = createNumberInputHandler((nextDisplayValue) => {
      updateFunction(nextDisplayValue / displayMultiplier)
    })

    return (
      <Block $style={propertyRowStyle}>
        <span style={propertyLabelStyle}>{label}</span>
        <Input
          value={inputValue}
          placeholder={placeholder}
          onChange={(event) => {
            const nextValue = event.currentTarget.value
            handler.handleInputChange(nextValue)
            setLocalInputs(prev => ({ ...prev, [key]: nextValue }))
          }}
          onBlur={(event) => {
            handler.handleInputComplete(event.currentTarget.value)
            setLocalInputs(prev => {
              const newState = { ...prev }
              delete newState[key]
              return newState
            })
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              handler.handleInputComplete(event.currentTarget.value)
              setLocalInputs(prev => {
                const newState = { ...prev }
                delete newState[key]
                return newState
              })
              event.currentTarget.blur()
            }
          }}
          onWheel={preventWheelChange}
          size={SIZE.compact}
          type="number"
          endEnhancer={unit}
          overrides={propertyInputOverrides}
        />
      </Block>
    )
  }
  const handleSaveToLocalStorage = useCallback(() => {
    if (!hasUnsavedChanges || holeTableData.length === 0) return

    try {
      const currentSignature = getCurrentBoundarySignature()
      if (!currentSignature) return
      const payload = holeTableData.map((h) => ({
        index: h.index,
        collar: h.collar,
        bottom: h.bottom,
        height: h.height,
        chargeAmount: h.chargeAmount,
        rowIndex: h.rowIndex,
        displayRow: h.displayRow,
        colInRow: h.colInRow,
      }))
      localStorage.setItem("slope-auto-holes", JSON.stringify({
        boundarySignature: currentSignature,
        holes: payload,
      }))
      eventBus.emit("autoHoleDataUpdated")
      setHasUnsavedChanges(false)
    } catch (err) {
      console.warn("[AutoHole] 保存炮孔信息到 localStorage 失败:", err)
    }
  }, [getCurrentBoundarySignature, hasUnsavedChanges, holeTableData])
  const handleAutoHole = useCallback(async (
    holeMethodOverride?: 'row' | 'adaptive',
    adaptiveTypeOverride?: 'rectangular' | 'plum' | null
  ) => {
    const selectedHoleMethod = holeMethodOverride ?? holeMethod
    const selectedAdaptiveType = adaptiveTypeOverride ?? adaptiveType

    if (!hasValidData) {
      setResult(DATA_INSUFFICIENT_MSG)
      return
    }

    if (!selectedHoleMethod) {
      setResult("请先选择布孔方式")
      return
    }

    if (selectedHoleMethod === 'adaptive' && !selectedAdaptiveType) {
      setResult("请先选择自适应布孔方式（矩形或梅花形）")
      return
    }

    setIsProcessing(true)
    setResult(null)

    try {
      const sorted = getSortedTopUpperForBoundary({
        blastBoundaryLoopSlopeTopPoints,
        blastBoundaryLoopUpperBoundaryPoints,
        coordTableData,
        upperBoundaryData,
      })
      const currentBoundarySignature =
        sorted !== null
          ? computeBlastBoundaryConfigSignature(
              sorted.sortedTop.map((p) => ({ x: p.x, y: p.y })),
              sorted.sortedUpper.map((p) => ({ x: p.x, y: p.y }))
            )
          : "0"

      const layoutDesignParams = pickDesignBlastParams(designParams)
      const mainDesignParams = layoutDesignParams.mainBlastParams
      const holeSpacing = Math.max(
        1e-6,
        parseFloat(String(mainDesignParams.holeSpacing ?? paramValues.holeSpacing)) || RECOMMENDED_HOLE_SPACING
      )
      const rowSpacing = Math.max(
        1e-6,
        parseFloat(String(mainDesignParams.rowSpacing ?? paramValues.rowSpacing)) || RECOMMENDED_ROW_SPACING
      )
      const minResistanceLine =
        selectedHoleMethod === "row" ? 3.0 : Math.max(1e-6, parseFloat(paramValues.minResistanceLine) || 3)
      const maxRows =
        selectedHoleMethod === "row" && rowCount > 0 ? Math.min(500, Math.floor(rowCount)) : 200
      const spacingSource =
        selectedHoleMethod === "row"
          ? rawHoleSpacing && rawRowSpacing
            ? "store"
            : "row-default"
          : rawHoleSpacing && rawRowSpacing
            ? "store"
            : "fallback"

      const holePattern = selectedAdaptiveType === "plum" ? "TRIANGULAR" : "RECTANGULAR"
      const permanentBoundarySpacing =
        selectedHoleMethod === "adaptive" ? Math.max(0, adjustmentThreshold) : undefined

      if (AUTO_HOLE_DEBUG) {
        console.info("[AutoHole] layout request", {
          spacingSource,
          holeMethod: selectedHoleMethod,
          adaptiveType: selectedAdaptiveType,
          holePattern,
          holeSpacing,
          rowSpacing,
          minResistanceLine,
          toleranceRatio: Math.max(0, toleranceThreshold),
          maxRows,
          permanentBoundarySpacing,
          polygonVertices: loopPreview?.polygonVertices.length ?? 0,
          nTopBoundary,
          nUpperBoundary,
          currentBoundarySignature,
          boundaryConfigSignature,
          boundarySegmentTypes,
        })
      }
      if (selectedHoleMethod === "adaptive" && spacingSource === "fallback") {
        console.warn("[AutoHole] paramValues 中缺少孔距/排距，已使用前端兜底值", {
          fallbackHoleSpacing: holeSpacing,
          fallbackRowSpacing: rowSpacing,
          expectedFields: ["holeSpacing", "rowSpacing", "hole_spacing", "row_spacing"],
        })
      }

      const layoutResult = await postSlopeLayout({
        blastBoundaryLoopSlopeTopPoints,
        blastBoundaryLoopUpperBoundaryPoints,
        coordTableData,
        upperBoundaryData,
        boundaryConfigSignature,
        boundarySegmentTypes,
        currentBoundarySignature,
        holeSpacing,
        rowSpacing,
        minResistanceLine,
        toleranceRatio: Math.max(0, toleranceThreshold),
        maxRows,
        holePattern,
        holeMethod: selectedHoleMethod,
        permanentBoundarySpacing,
        layoutDesignParams,
      })

      if (layoutResult.ok === false) {
        console.warn("[AutoHole] 布孔服务返回失败", {
          message: layoutResult.message,
          holeSpacing,
          rowSpacing,
          spacingSource,
        })
        setResult(`布孔失败: ${layoutResult.message}`)
        return
      }

      const data = layoutResult.data
      const holesFlat = data.holes || []
      const responseHoleSpacing = firstFiniteNumber(data.hole_spacing, data.holeSpacing)
      const responseRowSpacing = firstFiniteNumber(data.row_spacing, data.rowSpacing)
      const displayHoleSpacing = responseHoleSpacing ?? holeSpacing
      const displayRowSpacing = responseRowSpacing ?? rowSpacing
      setParamValues({
        holeSpacing: formatSpacingForDisplay(displayHoleSpacing),
        rowSpacing: formatSpacingForDisplay(displayRowSpacing),
      })
      if (AUTO_HOLE_DEBUG) {
        console.info("[AutoHole] layout response parsed", {
          algorithm: data.algorithm,
          holesCount: holesFlat.length,
          total: data.total,
          summary: data.summary,
          responseSpacing: {
            hole_spacing: data.hole_spacing,
            row_spacing: data.row_spacing,
            holeSpacing: data.holeSpacing,
            rowSpacing: data.rowSpacing,
          },
          displaySpacing: {
            holeSpacing: displayHoleSpacing,
            rowSpacing: displayRowSpacing,
          },
        })
      }
      const sortedLoop = getSortedTopUpperForBoundary({
        blastBoundaryLoopSlopeTopPoints,
        blastBoundaryLoopUpperBoundaryPoints,
        coordTableData,
        upperBoundaryData,
      })
      const zsLoop =
        sortedLoop !== null
          ? [...sortedLoop.sortedTop, ...sortedLoop.sortedUpper].map((p) => p.z ?? 0)
          : []
      const zCollar =
        zsLoop.length > 0 ? zsLoop.reduce((a, b) => a + b, 0) / zsLoop.length : 0
      const depth = designHoleDepth ?? 0

      const normalized = holesFlat.map((h, idx) =>
        normalizeHoleData(
          {
            x1: h.x,
            y1: h.y,
            z1: zCollar,
            x2: h.x,
            y2: h.y,
            z2: zCollar - depth,
            row_index: h.row_index,
            display_row: h.display_row,
            col_in_row: h.col_in_row,
            chargeAmount: h.chargeAmount ?? h.charge_amount,
          },
          h.seq ?? idx + 1
        )
      )

      const methodLabel =
        selectedHoleMethod === "adaptive"
          ? `自适应布孔（${selectedAdaptiveType === "plum" ? "梅花形" : "矩形"}）`
          : "按排布孔（可变边）"
      let resultMsg = `布孔成功（${methodLabel}）！共 ${holesFlat.length} 个炮孔`
      setResult(resultMsg)

      setHoleTableData(normalized)
      setHasRestoredHoleData(true)
      hasActivatedAutoHoleCanvasPreview = true
      setIsCanvasHolePreviewActive(true)
      setCurrentPage(1)
      setSelectedHoleIndex(null)
      setHasUnsavedChanges(false)

      try {
        const persistedData = normalized.map((h) => ({
          index: h.index,
          collar: h.collar,
          bottom: h.bottom,
          height: h.height,
          chargeAmount: h.chargeAmount,
          rowIndex: h.rowIndex,
          displayRow: h.displayRow,
          colInRow: h.colInRow,
        }))
        localStorage.setItem("slope-auto-holes", JSON.stringify({
          boundarySignature: currentBoundarySignature,
          holes: persistedData,
        }))
        eventBus.emit("autoHoleDataUpdated")
      } catch (err) {
        console.warn("[AutoHole] 持久化布孔数据失败:", err)
      }
    } catch (error) {
      console.error("[AutoHole] 布孔请求出错:", error)
      setResult(`布孔出错: ${error instanceof Error ? error.message : "未知错误"}`)
    } finally {
      setIsProcessing(false)
    }
  }, [
    hasValidData,
    upperBoundaryData,
    holeMethod,
    toleranceThreshold,
    adjustmentThreshold,
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    coordTableData,
    boundaryConfigSignature,
    boundarySegmentTypes,
    designParams,
    paramValues,
    setParamValues,
    rawHoleSpacing,
    rawRowSpacing,
    recommendedHoleSpacing,
    recommendedRowSpacing,
    loopPreview,
    nTopBoundary,
    nUpperBoundary,
    adaptiveType,
    rowCount,
    designHoleDepth,
    updateCanvasHoles,
  ])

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
        <Block $style={{
          ...panelTitleContainerStyle,
          paddingBottom: "7px",
        }}>
          <span style={panelTitleNumberStyle}>9</span>
          <span style={panelTitleStyle}>一键布孔</span>
        </Block>
        <Block
          onClick={() => setIsSidebarOpen(false)}
          $style={{ cursor: "pointer", display: "flex" }}
        >
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <Block padding="0 1.5rem">
          <Block marginBottom="0.75rem">
            {DESIGN_PARAM_GROUPS.map((group) =>
              renderDesignParamsSection(group.key, group.title, group.fields)
            )}
          </Block>

          {}
          <Block marginBottom="0.75rem">
            <Block
              $style={{
                ...sectionTitleContainerStyle,
                marginBottom: "8px",
                display: "flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              <div style={sectionTitleBarStyle} />
              <span style={sectionTitleStyle}>布孔方式</span>
            </Block>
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
                  left: holeMethod === "adaptive" ? "calc(50% + 1px)" : "2px",
                  width: "calc(50% - 3px)",
                  height: "calc(100% - 4px)",
                  backgroundColor: "#2855fc",
                  borderRadius: "18px",
                  transition: "left 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  zIndex: 0,
                  pointerEvents: "none",
                  opacity: holeMethod ? 1 : 0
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
                  color: holeMethod === "row" ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: holeMethod === "row" ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: holeMethod === "row" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => {
                  if (isProcessing) return
                  setHoleMethod('row')
                  setAdaptiveType(null)
                }}
              >
                按排布孔
              </Block>
              <Block
                $style={{
                  flex: 1,
                  padding: "8px 0",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "color 0.2s ease, font-weight 0.2s ease",
                  borderRadius: "18px",
                  color: holeMethod === "adaptive" ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: holeMethod === "adaptive" ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: holeMethod === "adaptive" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => {
                  if (isProcessing) return
                  setHoleMethod('adaptive')
                  setAdaptiveType('rectangular')
                }}
              >
                自适应布孔
              </Block>
            </Block>
          </Block>

          {holeMethod === 'adaptive' && (
            <Block marginBottom="0.75rem">
              <Block
                $style={{
                  ...sectionTitleContainerStyle,
                  marginBottom: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <div style={sectionTitleBarStyle} />
                <span style={sectionTitleStyle}>布孔规则</span>
              </Block>
              <Block
                $style={{
                  position: "relative",
                  display: "flex",
                  backgroundColor: "#ffffff",
                  borderRadius: "18px",
                  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
                  padding: "2px",
                  overflow: "hidden",
                }}
              >
                <Block
                  $style={{
                    position: "absolute",
                    top: "2px",
                    left: adaptiveType === "plum" ? "calc(50% + 1px)" : "2px",
                    width: "calc(50% - 3px)",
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
                    borderRadius: "18px",
                    color: adaptiveType !== "plum" ? "#ffffff" : "#000000",
                    fontSize: "12px",
                    fontWeight: adaptiveType !== "plum" ? 600 : 500,
                    position: "relative",
                    zIndex: 1,
                  }}
                  onClick={() => {
                    if (isProcessing) return
                    setAdaptiveType('rectangular')
                  }}
                >
                  矩形布孔
                </Block>
                <Block
                  $style={{
                    flex: 1,
                    padding: "8px 0",
                    textAlign: "center",
                    cursor: "pointer",
                    borderRadius: "18px",
                    color: adaptiveType === "plum" ? "#ffffff" : "#000000",
                    fontSize: "12px",
                    fontWeight: adaptiveType === "plum" ? 600 : 500,
                    position: "relative",
                    zIndex: 1,
                  }}
                  onClick={() => {
                    if (isProcessing) return
                    setAdaptiveType('plum')
                  }}
                >
                  梅花形布孔
                </Block>
              </Block>
            </Block>
          )}

              <Block
                $style={{
                  ...sectionTitleContainerStyle,
                  marginBottom: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <div style={sectionTitleBarStyle} />
                <span style={sectionTitleStyle}>布孔参数</span>
              </Block>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              minHeight: "32px",
              marginBottom: "8px",
              color: "#475569",
              fontSize: "12px",
              fontWeight: 500,
              cursor: isProcessing ? "not-allowed" : "pointer",
            }}
          >
            <span style={{ flex: 1 }}>是否设置抛掷方向</span>
            <input
              type="checkbox"
              checked={useThrowDirection}
              disabled={isProcessing}
              className={css(propertyToggleStyle)}
              onChange={(event) => setUseThrowDirection(event.currentTarget.checked)}
            />
          </label>

          {useThrowDirection && (
            <Block $style={{ ...propertyPanelStyle, marginBottom: "8px" }}>
              {renderHoleParamInput("抛掷方向", "throwDirection", throwDirection, setThrowDirection, "0", "°")}
            </Block>
          )}

          <div style={{ height: "1px", margin: "0 0 8px", backgroundColor: "#eef2f7" }} />

          {holeMethod === 'adaptive' && (
            <Block $style={{ ...propertyPanelStyle, marginBottom: "8px" }}>
              {renderHoleParamInput("永久边自适应孔距", "adjustmentThreshold", adjustmentThreshold, setAdjustmentThreshold, "0", "m")}
            </Block>
          )}

          {}
          {holeMethod === 'row' && (
            <Block marginBottom="0.75rem">
              <Block $style={propertyPanelStyle}>
                {renderHoleParamInput("容差阈值", "toleranceThreshold", toleranceThreshold, setToleranceThreshold, "10", "%", 100)}
              </Block>
            </Block>
          )}

          <div
            className={css((hasValidData && holeMethod && (holeMethod === 'row' || (holeMethod === 'adaptive' && adaptiveType))) ? primaryButtonStyle : primaryDisabledStyle)}
            onClick={(hasValidData && holeMethod && (holeMethod === 'row' || (holeMethod === 'adaptive' && adaptiveType)) && !isProcessing) ? () => { void handleAutoHole() } : undefined}
            style={isProcessing ? { cursor: "wait" } : undefined}
          >
            <div style={(hasValidData && holeMethod && (holeMethod === 'row' || (holeMethod === 'adaptive' && adaptiveType))) ? primaryButtonTextStyle : disabledTextStyle}>
              {isProcessing ? "布孔中..." : "一键布孔"}
            </div>
          </div>

          {}
          {result && (
            <Block
              marginTop="1rem"
              $style={result.includes("成功") ? successBoxStyle : errorBoxStyle}
            >
              {result}
            </Block>
          )}

          {holeTableData.length > 0 && (
            <Block marginTop="1rem" marginBottom="0.75rem">
              <Block
                $style={{
                  ...sectionTitleContainerStyle,
                  marginBottom: "6px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <div style={sectionTitleBarStyle} />
                <span style={sectionTitleStyle}>炮孔坐标及药量</span>
              </Block>
              <div ref={holeTableRef} style={{ ...tableContainerStyle, maxHeight: "260px", overflowY: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={{ ...tableHeaderStyle, width: '45px' }} rowSpan={2}>序号</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }} colSpan={3}>孔口坐标/m</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }} colSpan={3}>孔底坐标/m</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }} rowSpan={2}>孔深</th>
                      <th style={{ ...tableHeaderStyle, width: '70px' }} rowSpan={2}>装药量(g)</th>
                    </tr>
                    <tr>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>x</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>y</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>z</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>x</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>y</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>z</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentData.map((hole, localIdx) => {
                      const globalIdx = (currentPage - 1) * pageSize + localIdx
                      const isActive = selectedHoleIndex === hole.index
                      const activeCellStyle = isActive
                        ? {
                            ...tableCellStyle,
                            backgroundColor: "#e8f0ff",
                            color: "#1f66ff",
                            fontWeight: 700,
                          }
                        : tableCellStyle
                      const activeInputStyle = isActive
                        ? {
                            ...tableInputStyle,
                            color: "#1f66ff",
                            fontWeight: 700,
                          }
                        : tableInputStyle

                      return (
                        <tr
                          key={hole.index}
                          onClick={() => handleRowClick(hole.index)}
                        >
                          <td style={activeCellStyle}>{hole.index}</td>
                          <td style={activeCellStyle}>
                            <input
                              type="text"
                              style={activeInputStyle}
                              value={localInputs[`hole-${hole.index}-collar-x`] !== undefined ? localInputs[`hole-${hole.index}-collar-x`] : formatNumber(hole.collar.x)}
                              onChange={(e) => {
                                const handler = createCoordInputHandler(hole.index, "collar", "x")
                                handler.handleInputChange(e.target.value)
                              }}
                              onBlur={(e) => {
                                const handler = createCoordInputHandler(hole.index, "collar", "x")
                                handler.handleInputComplete(e.target.value)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const handler = createCoordInputHandler(hole.index, "collar", "x")
                                  handler.handleInputComplete(e.currentTarget.value)
                                  e.currentTarget.blur()
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={() => handleRowClick(hole.index)}
                            />
                          </td>
                          <td style={activeCellStyle}>
                            <input
                              type="text"
                              style={activeInputStyle}
                              value={localInputs[`hole-${hole.index}-collar-y`] !== undefined ? localInputs[`hole-${hole.index}-collar-y`] : formatNumber(hole.collar.y)}
                              onChange={(e) => {
                                const handler = createCoordInputHandler(hole.index, "collar", "y")
                                handler.handleInputChange(e.target.value)
                              }}
                              onBlur={(e) => {
                                const handler = createCoordInputHandler(hole.index, "collar", "y")
                                handler.handleInputComplete(e.target.value)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const handler = createCoordInputHandler(hole.index, "collar", "y")
                                  handler.handleInputComplete(e.currentTarget.value)
                                  e.currentTarget.blur()
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={() => handleRowClick(hole.index)}
                            />
                          </td>
                          <td style={activeCellStyle}>
                            <input
                              type="text"
                              style={activeInputStyle}
                              value={localInputs[`hole-${hole.index}-collar-z`] !== undefined ? localInputs[`hole-${hole.index}-collar-z`] : formatNumber(hole.collar.z)}
                              onChange={(e) => {
                                const handler = createCoordInputHandler(hole.index, "collar", "z")
                                handler.handleInputChange(e.target.value)
                              }}
                              onBlur={(e) => {
                                const handler = createCoordInputHandler(hole.index, "collar", "z")
                                handler.handleInputComplete(e.target.value)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const handler = createCoordInputHandler(hole.index, "collar", "z")
                                  handler.handleInputComplete(e.currentTarget.value)
                                  e.currentTarget.blur()
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={() => handleRowClick(hole.index)}
                            />
                          </td>
                          <td style={activeCellStyle}>
                            <input
                              type="text"
                              style={activeInputStyle}
                              value={localInputs[`hole-${hole.index}-bottom-x`] !== undefined ? localInputs[`hole-${hole.index}-bottom-x`] : formatNumber(hole.bottom.x)}
                              onChange={(e) => {
                                const handler = createCoordInputHandler(hole.index, "bottom", "x")
                                handler.handleInputChange(e.target.value)
                              }}
                              onBlur={(e) => {
                                const handler = createCoordInputHandler(hole.index, "bottom", "x")
                                handler.handleInputComplete(e.target.value)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const handler = createCoordInputHandler(hole.index, "bottom", "x")
                                  handler.handleInputComplete(e.currentTarget.value)
                                  e.currentTarget.blur()
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={() => handleRowClick(hole.index)}
                            />
                          </td>
                          <td style={activeCellStyle}>
                            <input
                              type="text"
                              style={activeInputStyle}
                              value={localInputs[`hole-${hole.index}-bottom-y`] !== undefined ? localInputs[`hole-${hole.index}-bottom-y`] : formatNumber(hole.bottom.y)}
                              onChange={(e) => {
                                const handler = createCoordInputHandler(hole.index, "bottom", "y")
                                handler.handleInputChange(e.target.value)
                              }}
                              onBlur={(e) => {
                                const handler = createCoordInputHandler(hole.index, "bottom", "y")
                                handler.handleInputComplete(e.target.value)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const handler = createCoordInputHandler(hole.index, "bottom", "y")
                                  handler.handleInputComplete(e.currentTarget.value)
                                  e.currentTarget.blur()
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={() => handleRowClick(hole.index)}
                            />
                          </td>
                          <td style={activeCellStyle}>
                            <input
                              type="text"
                              style={activeInputStyle}
                              value={localInputs[`hole-${hole.index}-bottom-z`] !== undefined ? localInputs[`hole-${hole.index}-bottom-z`] : formatNumber(hole.bottom.z)}
                              onChange={(e) => {
                                const handler = createCoordInputHandler(hole.index, "bottom", "z")
                                handler.handleInputChange(e.target.value)
                              }}
                              onBlur={(e) => {
                                const handler = createCoordInputHandler(hole.index, "bottom", "z")
                                handler.handleInputComplete(e.target.value)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const handler = createCoordInputHandler(hole.index, "bottom", "z")
                                  handler.handleInputComplete(e.currentTarget.value)
                                  e.currentTarget.blur()
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={() => handleRowClick(hole.index)}
                            />
                          </td>
                          <td style={activeCellStyle}>{formatNumber(hole.height)}</td>
                          <td style={activeCellStyle}>
                            {hole.chargeAmount === undefined ? "" : formatNumber(hole.chargeAmount)}
                          </td>
                          {}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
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
                        const page = parseInt(e.target.value)
                        if (page >= 1 && page <= totalPages) {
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
              )}

              {}
              <Block marginTop="0.75rem">
                <div
                  className={css(hasUnsavedChanges ? primaryButtonStyle : primaryDisabledStyle)}
                  onClick={hasUnsavedChanges ? handleSaveToLocalStorage : undefined}
                >
                  <div style={hasUnsavedChanges ? primaryButtonTextStyle : disabledTextStyle}>
                    手动修改后请点击保存
                  </div>
                </div>
              </Block>
            </Block>
          )}
        </Block>
      </Scrollable>
    </Block>
  )
}
