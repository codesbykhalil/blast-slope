import React, { useState, useCallback, useEffect } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import { useBlastAreaStore } from "~/store/blastAreaStore"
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

const DATA_INSUFFICIENT_MSG =
  "数据不足：无法构成有效爆区闭环。闭环由「坡顶折线 + 上边界折线」拼接（与爆区面板一致）；多边形至少需 3 个顶点，例如坡顶 2 点 + 上边 1 点，或坡顶 1 点 + 上边 2 点。"

const AUTO_HOLE_DEBUG = false

interface NormalizedPoint {
  x: number
  y: number
  z: number
}

interface NormalizedHole {
  index: number
  collar: NormalizedPoint   // 孔口
  bottom: NormalizedPoint   // 孔底
  height: number            // 炮孔高度（长度）
}

interface LayoutSpacingSnapshot {
  holeSpacing: number
  rowSpacing: number
  source: "response" | "row-default" | "store" | "fallback"
}

// 安全格式化数字，默认保留1位小数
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

// 将后端返回的各种格式统一转换为标准的 NormalizedHole
const normalizeHoleData = (hole: any, index: number): NormalizedHole => {
  let collar: NormalizedPoint = { x: 0, y: 0, z: 0 }
  let bottom: NormalizedPoint = { x: 0, y: 0, z: 0 }

  // 对象格式优先：可能包含 x1,y1,z1,x2,y2,z2 或 collar/bottom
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
      // 退化为单点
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

  return {
    index,
    collar,
    bottom,
    height
  }
}

export default function AutoHole() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [holeTableData, setHoleTableData] = useState<NormalizedHole[]>([])
  const [hasRestoredHoleData, setHasRestoredHoleData] = useState(false)
  const [selectedHoleIndex, setSelectedHoleIndex] = useState<number | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const pageSize = 10
  
  // 布孔方式状态
  const [holeMethod, setHoleMethod] = useState<'row' | 'adaptive' | null>('row')
  const [rowCount, setRowCount] = useState(0)
  const [toleranceThreshold, setToleranceThreshold] = useState(0.1)
  const [adjustmentThreshold, setAdjustmentThreshold] = useState(0)
  const [adaptiveType, setAdaptiveType] = useState<'rectangular' | 'plum' | null>(null)
  
  // 本地输入状态 - 用于显示用户输入的原始值
  const [localInputs, setLocalInputs] = useState<Record<string, string>>({})
  const [lastLayoutSpacing, setLastLayoutSpacing] = useState<LayoutSpacingSnapshot | null>(null)

  // 从 store 获取数据和重置方法
  const upperBoundaryData = useBlastAreaStore((state) => state.upperBoundaryData)
  const coordTableData = useBlastAreaStore((state) => state.coordTableData)
  const blastBoundaryLoopSlopeTopPoints = useBlastAreaStore((state) => state.blastBoundaryLoopSlopeTopPoints)
  const blastBoundaryLoopUpperBoundaryPoints = useBlastAreaStore(
    (state) => state.blastBoundaryLoopUpperBoundaryPoints
  )
  const boundaryConfigSignature = useBlastAreaStore((state) => state.boundaryConfigSignature)
  const boundarySegmentTypes = useBlastAreaStore((state) => state.boundarySegmentTypes)
  const paramValues = useBlastAreaStore((state) => state.paramValues)
  const setParamValues = useBlastAreaStore((state) => state.setParamValues)
  const resetBlastAreaState = useBlastAreaStore((state) => state.resetState)
  const rawHoleSpacing = String(paramValues.holeSpacing || "").trim()
  const rawRowSpacing = String(paramValues.rowSpacing || "").trim()
  const displayHoleSpacing =
    rawHoleSpacing || (lastLayoutSpacing ? formatSpacingForDisplay(lastLayoutSpacing.holeSpacing) : "-")
  const displayRowSpacing =
    rawRowSpacing || (lastLayoutSpacing ? formatSpacingForDisplay(lastLayoutSpacing.rowSpacing) : "-")

  // 与 buildBlastBoundaryLoopPolygon / BlastArea 同源：优先持久化闭环点，否则表格坡顶 + 上边界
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
  /** 几何上只需闭环顶点数 ≥3（见 slopeLayoutBoundary 拼环逻辑），不要求「上坡面标记 ≥3」 */
  const hasValidData =
    loopPreview !== null && (loopPreview.polygonVertices?.length ?? 0) >= 3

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
    console.info("[AutoHole] 当前爆破参数", {
      paramValues,
      displayHoleSpacing,
      displayRowSpacing,
      lastLayoutSpacing,
      hasBackendHoleSpacing: rawHoleSpacing !== "",
      hasBackendRowSpacing: rawRowSpacing !== "",
    })
  }, [
    paramValues,
    displayHoleSpacing,
    displayRowSpacing,
    lastLayoutSpacing,
    rawHoleSpacing,
    rawRowSpacing,
  ])

  // 监听一键清除事件，重置布孔结果状态和store数据
  useEffect(() => {
    try {
      const savedHoles = localStorage.getItem("slope-auto-holes")
      const currentSignature = getCurrentBoundarySignature()
      if (!currentSignature) {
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
        setHoleTableData([])
        setSelectedHoleIndex(null)
        setHasRestoredHoleData(true)
        return
      }

      const normalized = parsed.holes.map((h: any) => ({
        index: h.index ?? 0,
        collar: h.collar ?? { x: 0, y: 0, z: 0 },
        bottom: h.bottom ?? { x: 0, y: 0, z: 0 },
        height: h.height ?? 0
      }))
      setHoleTableData(normalized)
      setSelectedHoleIndex(null)
      setHasRestoredHoleData(true)
    } catch (err) {
      console.warn("[AutoHole] 从 localStorage 恢复布孔数据失败:", err)
      setHoleTableData([])
      setSelectedHoleIndex(null)
      setHasRestoredHoleData(true)
    }
  }, [getCurrentBoundarySignature])

  useEffect(() => {
    const handleClearAll = () => {
      setResult(null)
      setIsProcessing(false)
      setHoleTableData([])
      setHasRestoredHoleData(true)
      setSelectedHoleIndex(null)
      setHasUnsavedChanges(false)
      setLastLayoutSpacing(null)
      // 重置 blastAreaStore 中的数据（包括 upperBoundaryData）
      resetBlastAreaState()
      // 清除布孔参数持久化数据
      try {
        localStorage.removeItem("slope-auto-params")
        localStorage.removeItem("slope-auto-holes")
      } catch (err) {
        console.warn("[AutoHole] 清除参数缓存失败:", err)
      }
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetBlastAreaState])

  // 页面初始化时从 localStorage 恢复持久化的布孔数据和参数
  useEffect(() => {
    try {
      // 恢复炮孔表格数据
      // 恢复布孔参数（模式和参数值）
      const savedParams = localStorage.getItem("slope-auto-params")
      if (savedParams) {
        const params = JSON.parse(savedParams)
        if (params.rowCount !== undefined) {
          setRowCount(params.rowCount)
        }
        if (params.toleranceThreshold !== undefined) {
          setToleranceThreshold(params.toleranceThreshold)
        }
        if (params.adjustmentThreshold !== undefined) {
          setAdjustmentThreshold(params.adjustmentThreshold)
        }
      }
    } catch (err) {
      console.warn("[AutoHole] 从 localStorage 恢复布孔数据失败:", err)
    }
  }, [])  // 仅在初始化时运行一次

  // 根据当前表格数据刷新 Canvas 中的炮孔显示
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
        })),
        color: [0.376, 0.647, 0.98],
        is3D: true,
        highlightIndex: highlightIndex ?? null,
      })
    },
    []
  )

  // 编辑表格单元格
  useEffect(() => {
    if (!hasRestoredHoleData) return
    updateCanvasHoles(holeTableData, selectedHoleIndex)
  }, [hasRestoredHoleData, holeTableData, selectedHoleIndex, updateCanvasHoles])

  const handleHoleFieldChange = useCallback(
    (rowIndex: number, field: "collar" | "bottom" | "height", axis?: "x" | "y" | "z", value?: string) => {
      setHoleTableData((prev) => {
        const next = prev.map((h) => ({ ...h, collar: { ...h.collar }, bottom: { ...h.bottom } }))
        const target = next[rowIndex]
        if (!target) return prev

        if (field === "height") {
          const newHeight = Number(value)
          if (!Number.isFinite(newHeight) || newHeight <= 0) {
            target.height = 0
          } else {
            // 按原有方向缩放到底点
            const dx = target.bottom.x - target.collar.x
            const dy = target.bottom.y - target.collar.y
            const dz = target.bottom.z - target.collar.z
            const oldLen = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
            const scale = newHeight / oldLen
            target.bottom = {
              x: target.collar.x + dx * scale,
              y: target.collar.y + dy * scale,
              z: target.collar.z + dz * scale
            }
            target.height = newHeight
          }
        } else if (axis) {
          const num = Number(value)
          if (!Number.isFinite(num)) return prev
          target[field][axis] = num

          // 重新计算高度
          const dx = target.bottom.x - target.collar.x
          const dy = target.bottom.y - target.collar.y
          const dz = target.bottom.z - target.collar.z
          target.height = Math.sqrt(dx * dx + dy * dy + dz * dz)
        }

        // 标记有未保存修改
        setHasUnsavedChanges(true)
        
        // 同步更新 Canvas - 立即调用以确保Canvas显示最新数据
        return next
      })
    },
    []
  )

  // 点击行，高亮对应炮孔
  const handleRowClick = useCallback(
    (index: number) => {
      eventBus.emit("pulseBlastBoundaryHole", { index })
      setSelectedHoleIndex(index)
    },
    []
  )

  // 分页数据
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

  // 自动保存布孔参数到 localStorage
  useEffect(() => {
    try {
      // 只有当设置了布孔方式时才保存
      if (holeMethod) {
        const params = {
          rowCount,
          toleranceThreshold,
          adjustmentThreshold,
        }
        localStorage.setItem("slope-auto-params", JSON.stringify(params))
      }
    } catch (err) {
      console.warn("[AutoHole] 保存布孔参数到 localStorage 失败:", err)
    }
  }, [rowCount, toleranceThreshold, adjustmentThreshold])

  const handlePageChange = (page: number) => {
    if (page < 1) page = 1
    if (page > totalPages) page = totalPages
    setCurrentPage(page)
  }

  // 创建数字输入处理器 - 参考BlastArea的逻辑
  const createNumberInputHandler = (updateFunction: (value: number) => void) => {
    return {
      handleInputChange: (value: string) => {
        // 标记已编辑
        // 只允许数字、负号、小数点
        if (value === '') {
          setLocalInputs(prev => ({ ...prev, temp: '' }))
          return
        }

        // 特殊处理负号
        if (value.includes('-')) {
          if (value === '-') {
            setLocalInputs(prev => ({ ...prev, temp: '-' }))
            return
          }
          if (value.indexOf('-') > 0) {
            // 负号不在开头，重置为负号
            setLocalInputs(prev => ({ ...prev, temp: '-' }))
            return
          }
        }

        // 验证数字格式
        if (/^-?\d*\.?\d*$/.test(value)) {
          setLocalInputs(prev => ({ ...prev, temp: value }))
        }
      },
      handleInputComplete: (value: string) => {
        // 转换为数字并更新
        const numValue = parseFloat(value) || 0
        updateFunction(numValue)
        // 清除本地输入状态
        setLocalInputs(prev => {
          const newState = { ...prev }
          delete newState['temp']
          return newState
        })
      }
    }
  }

  // 创建表格坐标输入处理器
  const createCoordInputHandler = (holeIndex: number, field: 'collar' | 'bottom', axis: 'x' | 'y' | 'z') => {
    const key = `hole-${holeIndex}-${field}-${axis}`
    const rowIndex = holeTableData.findIndex(h => h.index === holeIndex)
    
    return {
      handleInputChange: (value: string) => {
        if (value === '') {
          setLocalInputs(prev => ({ ...prev, [key]: '' }))
          return
        }

        // 特殊处理负号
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

        // 验证数字格式
        if (/^-?\d*\.?\d*$/.test(value)) {
          setLocalInputs(prev => ({ ...prev, [key]: value }))
        }
      },
      handleInputComplete: (value: string) => {
        const numValue = parseFloat(value)
        if (!isFinite(numValue)) return
        
        // 更新表格数据
        handleHoleFieldChange(rowIndex, field, axis, value)
        
        // 清除本地输入状态
        setLocalInputs(prev => {
          const newState = { ...prev }
          delete newState[key]
          return newState
        })
      }
    }
  }

  // 手动修改后保存到 localStorage
  const handleSaveToLocalStorage = useCallback(() => {
    if (!hasUnsavedChanges || holeTableData.length === 0) return

    try {
      const currentSignature = getCurrentBoundarySignature()
      if (!currentSignature) return
      const payload = holeTableData.map((h) => ({
        index: h.index,
        collar: h.collar,
        bottom: h.bottom,
        height: h.height
      }))
      localStorage.setItem("slope-auto-holes", JSON.stringify({
        boundarySignature: currentSignature,
        holes: payload,
      }))
      setHasUnsavedChanges(false)
    } catch (err) {
      console.warn("[AutoHole] 保存炮孔信息到 localStorage 失败:", err)
    }
  }, [getCurrentBoundarySignature, hasUnsavedChanges, holeTableData])

  // 一键布孔处理函数
  const handleAutoHole = useCallback(async (adaptiveTypeOverride?: 'rectangular' | 'plum') => {
    const selectedAdaptiveType = adaptiveTypeOverride ?? adaptiveType

    if (!hasValidData) {
      setResult(DATA_INSUFFICIENT_MSG)
      return
    }
    
    if (!holeMethod) {
      setResult("请先选择布孔方式")
      return
    }

    if (holeMethod === 'adaptive' && !selectedAdaptiveType) {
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

      const holeSpacing =
        holeMethod === "row" ? 2.5 : Math.max(1e-6, parseFloat(paramValues.holeSpacing) || 5)
      const rowSpacing =
        holeMethod === "row" ? 3.0 : Math.max(1e-6, parseFloat(paramValues.rowSpacing) || 4)
      const minResistanceLine =
        holeMethod === "row" ? 3.0 : Math.max(1e-6, parseFloat(paramValues.minResistanceLine) || 3)
      const maxRows =
        holeMethod === "row" && rowCount > 0 ? Math.min(500, Math.floor(rowCount)) : 200
      const spacingSource: LayoutSpacingSnapshot["source"] =
        holeMethod === "row"
          ? "row-default"
          : rawHoleSpacing && rawRowSpacing
            ? "store"
            : "fallback"

      const holePattern = selectedAdaptiveType === "plum" ? "TRIANGULAR" : "RECTANGULAR"
      const permanentBoundarySpacing =
        holeMethod === "adaptive" ? Math.max(0, adjustmentThreshold) : undefined

      setLastLayoutSpacing({ holeSpacing, rowSpacing, source: spacingSource })
      if (AUTO_HOLE_DEBUG) {
        console.info("[AutoHole] layout request", {
          spacingSource,
          holeMethod,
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
      if (holeMethod === "adaptive" && spacingSource === "fallback") {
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
        holeMethod,
        permanentBoundarySpacing,
      })

      if (!layoutResult.ok) {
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
      const displaySpacing: LayoutSpacingSnapshot = {
        holeSpacing: responseHoleSpacing ?? holeSpacing,
        rowSpacing: responseRowSpacing ?? rowSpacing,
        source: responseHoleSpacing !== null && responseRowSpacing !== null
          ? "response"
          : spacingSource,
      }
      setLastLayoutSpacing(displaySpacing)
      setParamValues({
        holeSpacing: formatSpacingForDisplay(displaySpacing.holeSpacing),
        rowSpacing: formatSpacingForDisplay(displaySpacing.rowSpacing),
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
          displaySpacing,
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
      const depth = 5

      const normalized = holesFlat.map((h, idx) =>
        normalizeHoleData(
          {
            x1: h.x,
            y1: h.y,
            z1: zCollar,
            x2: h.x,
            y2: h.y,
            z2: zCollar - depth,
          },
          h.seq ?? idx + 1
        )
      )

      const methodLabel =
        holeMethod === "adaptive"
          ? `自适应布孔（${selectedAdaptiveType === "plum" ? "梅花形" : "矩形"}）`
          : "按排布孔（可变边）"
      let resultMsg = `布孔成功（${methodLabel}）！共 ${holesFlat.length} 个炮孔`
      setResult(resultMsg)

      setHoleTableData(normalized)
      setHasRestoredHoleData(true)
      setCurrentPage(1)
      setSelectedHoleIndex(null)
      setHasUnsavedChanges(false)

      try {
        const persistedData = normalized.map((h) => ({
          index: h.index,
          collar: h.collar,
          bottom: h.bottom,
          height: h.height,
        }))
        localStorage.setItem("slope-auto-holes", JSON.stringify({
          boundarySignature: currentBoundarySignature,
          holes: persistedData,
        }))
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
    rowCount,
    toleranceThreshold,
    adjustmentThreshold,
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    coordTableData,
    boundaryConfigSignature,
    boundarySegmentTypes,
    paramValues,
    setParamValues,
    rawHoleSpacing,
    rawRowSpacing,
    displayHoleSpacing,
    displayRowSpacing,
    loopPreview,
    nTopBoundary,
    nUpperBoundary,
    adaptiveType,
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
          <Block
            marginBottom="1rem"
            $style={{
              display: "flex",
              alignItems: "stretch",
              border: "1px solid #e5e7eb",
              borderRadius: "8px",
              backgroundColor: "#ffffff",
              boxShadow: "0 1px 3px rgba(15, 23, 42, 0.06)",
              overflow: "hidden",
            }}
          >
            {[
              { label: "孔距", value: displayHoleSpacing },
              { label: "排距", value: displayRowSpacing },
            ].map((item, index) => (
              <Block
                key={item.label}
                $style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "9px 10px",
                  borderLeft: index === 0 ? "none" : "1px solid #eef2f7",
                }}
              >
                <Block $style={{ fontSize: "11px", color: "#64748b", marginBottom: "3px", lineHeight: 1.1 }}>
                  {item.label}
                </Block>
                <Block
                  $style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: "3px",
                    color: item.value === "-" ? "#94a3b8" : "#111827",
                  }}
                >
                  <span style={{ fontSize: "18px", fontWeight: 700, lineHeight: 1 }}>
                    {item.value}
                  </span>
                  {item.value !== "-" && (
                    <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>m</span>
                  )}
                </Block>
              </Block>
            ))}
          </Block>

          {/* 布孔方式选择 */}
          <Block marginBottom="1.5rem">
            <Block
              $style={{
                ...sectionTitleContainerStyle,
                marginBottom: "12px",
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
                  color: holeMethod !== "adaptive" ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: holeMethod !== "adaptive" ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: holeMethod !== "adaptive" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => {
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
                  setHoleMethod('adaptive')
                  setAdaptiveType('rectangular')
                }}
              >
                自适应布孔
              </Block>
            </Block>
          </Block>

          {/* 按排布孔参数 */}
          {holeMethod === 'row' && (
            <Block marginBottom="1rem">
              <Block marginBottom="8px">
                <Block $style={{ fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#333333" }}>
                  布孔排数
                </Block>
                <input
                  type="text"
                  value={localInputs['rowCount'] !== undefined ? localInputs['rowCount'] : rowCount.toString()}
                  onChange={(e) => {
                    const handler = createNumberInputHandler((val) => setRowCount(val))
                    handler.handleInputChange(e.target.value)
                    setLocalInputs(prev => ({ ...prev, rowCount: e.target.value }))
                  }}
                  onBlur={(e) => {
                    const handler = createNumberInputHandler((val) => setRowCount(val))
                    handler.handleInputComplete(e.target.value)
                    setLocalInputs(prev => {
                      const newState = { ...prev }
                      delete newState['rowCount']
                      return newState
                    })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const handler = createNumberInputHandler((val) => setRowCount(val))
                      handler.handleInputComplete(e.currentTarget.value)
                      setLocalInputs(prev => {
                        const newState = { ...prev }
                        delete newState['rowCount']
                        return newState
                      })
                      e.currentTarget.blur()
                    }
                  }}
                  placeholder="默认为0"
                  style={{
                    width: "100%",
                    padding: "8px",
                    border: "1px solid #d9d9d9",
                    borderRadius: "4px",
                    fontSize: "12px",
                    boxSizing: "border-box"
                  }}
                />
              </Block>
              <Block>
                <Block $style={{ fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#333333" }}>
                  容差阈值
                </Block>
                <input
                  type="text"
                  value={localInputs['toleranceThreshold'] !== undefined ? localInputs['toleranceThreshold'] : toleranceThreshold.toString()}
                  onChange={(e) => {
                    const handler = createNumberInputHandler((val) => setToleranceThreshold(val))
                    handler.handleInputChange(e.target.value)
                    setLocalInputs(prev => ({ ...prev, toleranceThreshold: e.target.value }))
                  }}
                  onBlur={(e) => {
                    const handler = createNumberInputHandler((val) => setToleranceThreshold(val))
                    handler.handleInputComplete(e.target.value)
                    setLocalInputs(prev => {
                      const newState = { ...prev }
                      delete newState['toleranceThreshold']
                      return newState
                    })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const handler = createNumberInputHandler((val) => setToleranceThreshold(val))
                      handler.handleInputComplete(e.currentTarget.value)
                      setLocalInputs(prev => {
                        const newState = { ...prev }
                        delete newState['toleranceThreshold']
                        return newState
                      })
                      e.currentTarget.blur()
                    }
                  }}
                  placeholder="默认为0.1"
                  style={{
                    width: "100%",
                    padding: "8px",
                    border: "1px solid #d9d9d9",
                    borderRadius: "4px",
                    fontSize: "12px",
                    boxSizing: "border-box"
                  }}
                />
              </Block>
            </Block>
          )}

          {/* 自适应布孔参数 */}
          {holeMethod === 'adaptive' && (
            <Block marginBottom="1rem">
              <Block
                $style={{
                  ...sectionTitleContainerStyle,
                  marginBottom: "12px",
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
                  marginBottom: "12px"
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
                    transition: "color 0.2s ease, font-weight 0.2s ease",
                    borderRadius: "18px",
                    color: adaptiveType !== "plum" ? "#ffffff" : "#000000",
                    fontSize: "12px",
                    fontWeight: adaptiveType !== "plum" ? 600 : 500,
                    position: "relative",
                    zIndex: 1,
                    ":hover": {
                      backgroundColor: adaptiveType !== "plum" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                    }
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
                    transition: "color 0.2s ease, font-weight 0.2s ease",
                    borderRadius: "18px",
                    color: adaptiveType === "plum" ? "#ffffff" : "#000000",
                    fontSize: "12px",
                    fontWeight: adaptiveType === "plum" ? 600 : 500,
                    position: "relative",
                    zIndex: 1,
                    ":hover": {
                      backgroundColor: adaptiveType === "plum" ? "transparent" : "rgba(40, 85, 252, 0.08)"
                    }
                  }}
                  onClick={() => {
                    if (isProcessing) return
                    setAdaptiveType('plum')
                  }}
                >
                  梅花形布孔
                </Block>
              </Block>
              <Block>
                <Block $style={{ fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#333333" }}>
                  永久边自适应孔距
                </Block>
                <input
                  type="text"
                  value={localInputs['adjustmentThreshold'] !== undefined ? localInputs['adjustmentThreshold'] : adjustmentThreshold.toString()}
                  onChange={(e) => {
                    const handler = createNumberInputHandler((val) => setAdjustmentThreshold(val))
                    handler.handleInputChange(e.target.value)
                    setLocalInputs(prev => ({ ...prev, adjustmentThreshold: e.target.value }))
                  }}
                  onBlur={(e) => {
                    const handler = createNumberInputHandler((val) => setAdjustmentThreshold(val))
                    handler.handleInputComplete(e.target.value)
                    setLocalInputs(prev => {
                      const newState = { ...prev }
                      delete newState['adjustmentThreshold']
                      return newState
                    })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const handler = createNumberInputHandler((val) => setAdjustmentThreshold(val))
                      handler.handleInputComplete(e.currentTarget.value)
                      setLocalInputs(prev => {
                        const newState = { ...prev }
                        delete newState['adjustmentThreshold']
                        return newState
                      })
                      e.currentTarget.blur()
                    }
                  }}
                  placeholder="0 表示自动使用孔距一半"
                  style={{
                    width: "100%",
                    padding: "8px",
                    border: "1px solid #d9d9d9",
                    borderRadius: "4px",
                    fontSize: "12px",
                    boxSizing: "border-box"
                  }}
                />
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

          {/* 结果显示 */}
          {result && (
            <Block
              marginTop="1rem"
              $style={result.includes("成功") ? successBoxStyle : errorBoxStyle}
            >
              {result}
            </Block>
          )}

          {/* 炮孔结果表格 */}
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
                <span style={sectionTitleStyle}>炮孔坐标</span>
              </Block>
              <div style={{ ...tableContainerStyle, maxHeight: "260px", overflowY: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={{ ...tableHeaderStyle, width: '45px' }} rowSpan={2}>序号</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }} colSpan={3}>孔口坐标(m)</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }} colSpan={3}>孔底坐标(m)</th>
                    </tr>
                    <tr>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>x1</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>y1</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>z1</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>x2</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>y2</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>z2</th>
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
                          {/* 删除炮孔高度列 */}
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

              {/* 手动保存按钮 */}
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
