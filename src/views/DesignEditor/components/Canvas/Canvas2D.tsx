import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import eventBus from "~/utils/eventBus"
import {
  useBlastAreaStore,
  type BlastAreaPlaneHole,
  type BlastAreaPlaneSegmentType,
} from "~/store/blastAreaStore"
import { Z_INDEX } from "~/constants/zIndex"
import {
  FloatingSnapDockLine,
  FloatingSnapOverlay,
  emptyFloatingSnapEdges,
  getFloatingSnapCollapseOrigin,
  getFloatingSnapCollapseTransform,
  getFloatingSnapPositionState,
  getFloatingSnapTransitionWithShadow,
  hasFloatingSnapEdge,
  getPrimaryFloatingSnapEdge,
  type FloatingSnapBehaviorOptions,
  type FloatingSnapBounds,
  type FloatingSnapDragState,
  type FloatingSnapEdge,
  type FloatingSnapEdges,
  type FloatingSnapPosition,
} from "./floatingSnap"

type SegmentType = BlastAreaPlaneSegmentType

type ScreenSegment = {
  index: number
  x1: number
  y1: number
  x2: number
  y2: number
  type: SegmentType
  length: number
}

type SegmentPopover = {
  index: number
  clientX: number
  clientY: number
  type: SegmentType
  length: number
}

type HoleHighlightPulse = {
  seq: number
  key: number
}

const UI_TEXT = {
  legend: "\u56fe\u4f8b",
  freeFace: "\u81ea\u7531\u8fb9\u754c",
  variable: "\u53ef\u53d8\u8fb9\u754c",
  permanent: "\u6c38\u4e45\u8fb9\u754c",
  line: "\u8fb9\u754c\u7ebf",
  type: "\u7c7b\u578b\uff1a",
  lengthPrefix: "\u957f\u5ea6\uff1a\u7ea6",
  meter: "m",
  holes: "\u70ae\u5b54",
  holeNumberEvery: "\u7f16\u53f7\u6bcf",
  holeNumberVisible: "\u4e2a\u663e\u793a",
  canvasLabel: "\u7206\u533a\u5e73\u9762\u56fe",
}

const segmentTypeLabelMap: Record<SegmentType, string> = {
  FREE_FACE: UI_TEXT.freeFace,
  VARIABLE: UI_TEXT.variable,
  PERMANENT: UI_TEXT.permanent,
}

const segmentTypeColorMap: Record<SegmentType, string> = {
  FREE_FACE: "#16a34a",
  VARIABLE: "#2563eb",
  PERMANENT: "#dc2626",
}

const segmentTypeOptions: SegmentType[] = ["FREE_FACE", "VARIABLE", "PERMANENT"]

const normalizeSegmentType = (value: unknown): SegmentType => {
  if (value === "FREE_FACE" || value === "VARIABLE" || value === "PERMANENT") return value
  return "VARIABLE"
}

const formatScaleLabel = (value: number) => {
  if (value >= 1000) return `${Number((value / 1000).toFixed(value >= 10000 ? 0 : 1))} km`
  if (value >= 1) return `${Number(value.toFixed(value >= 10 ? 0 : 1))} m`
  return `${Number((value * 100).toFixed(0))} cm`
}

const formatNumber = (value: number, digits = 1) =>
  Number.isFinite(value) ? Number(value.toFixed(digits)).toString() : "-"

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

export default function Canvas2D() {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const highlightPulseRef = useRef<HTMLSpanElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const legendRef = useRef<HTMLDivElement | null>(null)
  const legendDragRef = useRef<FloatingSnapDragState | null>(null)
  const screenSegmentsRef = useRef<ScreenSegment[]>([])
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 })
  const [highlightPulse, setHighlightPulse] = useState<HoleHighlightPulse | null>(null)
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | null>(null)
  const [segmentPopover, setSegmentPopover] = useState<SegmentPopover | null>(null)
  const [showHoleLabels, setShowHoleLabels] = useState(true)
  const [legendPosition, setLegendPosition] = useState<FloatingSnapPosition>({ x: 0, y: 92 })
  const [legendPositionReady, setLegendPositionReady] = useState(false)
  const [legendSnapEdges, setLegendSnapEdges] = useState<FloatingSnapEdges>(emptyFloatingSnapEdges)
  const [isLegendDragging, setIsLegendDragging] = useState(false)
  const [legendDockedEdge, setLegendDockedEdge] = useState<FloatingSnapEdge | null>(null)
  const [legendDockAnchor, setLegendDockAnchor] = useState<number | null>(null)
  const [legendCollapsingEdge, setLegendCollapsingEdge] = useState<FloatingSnapEdge | null>(null)
  const legendDockTimerRef = useRef<number | null>(null)

  const blastAreaPlaneOpen = useBlastAreaStore((state) => state.blastAreaPlaneOpen)
  const blastAreaPlaneAvailable = useBlastAreaStore((state) => state.blastAreaPlaneAvailable)
  const blastAreaPlaneData = useBlastAreaStore((state) => state.blastAreaPlaneData)
  const setBlastAreaPlaneHoles = useBlastAreaStore((state) => state.setBlastAreaPlaneHoles)
  const setBlastAreaPlaneSegmentType = useBlastAreaStore((state) => state.setBlastAreaPlaneSegmentType)

  const holeLabelStep = useMemo(() => {
    const count = blastAreaPlaneData?.holes.length ?? 0
    if (count <= 80) return 1
    if (count <= 180) return 5
    if (count <= 420) return 10
    return 20
  }, [blastAreaPlaneData?.holes.length])

  const syncSelectedSegmentPopover = useCallback((index: number) => {
    const canvas = canvasRef.current
    const segment = screenSegmentsRef.current[index]
    if (!canvas || !segment) return

    const rect = canvas.getBoundingClientRect()
    setSegmentPopover({
      index,
      clientX: rect.left + (segment.x1 + segment.x2) / 2,
      clientY: rect.top + (segment.y1 + segment.y2) / 2,
      type: segment.type,
      length: segment.length,
    })
  }, [])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return

    const updateSize = () => {
      const rect = wrap.getBoundingClientRect()
      setViewportSize({
        width: Math.max(1, Math.floor(rect.width)),
        height: Math.max(1, Math.floor(rect.height)),
      })
    }

    updateSize()
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateSize) : null
    resizeObserver?.observe(wrap)
    window.addEventListener("resize", updateSize)

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener("resize", updateSize)
    }
  }, [])

  useEffect(() => {
    const unsubscribe = eventBus.on("displayBlastBoundaryHoles", (data?: {
      holes?: Array<{ seq?: number; x: number; y: number; z?: number }>
      highlightIndex?: number | null
    }) => {
      const nextHoles: BlastAreaPlaneHole[] = (data?.holes || [])
        .map((hole, index) => ({
          seq: Number(hole.seq ?? index + 1),
          x: Number(hole.x),
          y: Number(hole.y),
          z: hole.z === undefined ? undefined : Number(hole.z),
        }))
        .filter((hole) => Number.isFinite(hole.x) && Number.isFinite(hole.y))

      setBlastAreaPlaneHoles(nextHoles, data?.highlightIndex ?? null)
    })

    return () => unsubscribe()
  }, [setBlastAreaPlaneHoles])

  useEffect(() => {
    const unsubscribe = eventBus.on("setBlastAreaPlaneHoleLabelsVisible", (visible: boolean) => {
      setShowHoleLabels(visible)
    })

    return () => unsubscribe()
  }, [])

  useEffect(() => {
    const unsubscribe = eventBus.on("pulseBlastBoundaryHole", (data?: { index?: number }) => {
      const seq = Number(data?.index)
      if (!Number.isFinite(seq)) return

      setHighlightPulse((current) => ({
        seq,
        key: (current?.key ?? 0) + 1,
      }))
    })

    return () => unsubscribe()
  }, [])

  const highlightPulsePosition = useMemo(() => {
    if (
      !highlightPulse ||
      !blastAreaPlaneOpen ||
      !blastAreaPlaneAvailable ||
      !blastAreaPlaneData ||
      viewportSize.width <= 0 ||
      viewportSize.height <= 0
    ) {
      return null
    }

    const points = blastAreaPlaneData.points.filter(
      (point) => Number.isFinite(point.x) && Number.isFinite(point.y)
    )
    const hole = blastAreaPlaneData.holes.find((item) => item.seq === highlightPulse.seq)
    if (points.length < 3 || !hole) return null

    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const rangeX = maxX - minX || 1
    const rangeY = maxY - minY || 1
    const padX = Math.min(44, Math.max(24, Math.round(viewportSize.width * 0.04)))
    const padTop = Math.min(64, Math.max(34, Math.round(viewportSize.height * 0.08)))
    const padBottom = Math.min(70, Math.max(42, Math.round(viewportSize.height * 0.1)))
    const drawableWidth = Math.max(1, viewportSize.width - padX * 2)
    const drawableHeight = Math.max(1, viewportSize.height - padTop - padBottom)
    const scale = Math.min(drawableWidth / rangeX, drawableHeight / rangeY)
    const drawWidth = rangeX * scale
    const drawHeight = rangeY * scale
    const offsetX = padX + (drawableWidth - drawWidth) / 2
    const offsetY = padTop + (drawableHeight - drawHeight) / 2

    return {
      x: (hole.x - minX) * scale + offsetX,
      y: (maxY - hole.y) * scale + offsetY,
    }
  }, [
    blastAreaPlaneAvailable,
    blastAreaPlaneData,
    blastAreaPlaneOpen,
    highlightPulse,
    viewportSize.height,
    viewportSize.width,
  ])

  useEffect(() => {
    const marker = highlightPulseRef.current
    if (!marker || !highlightPulsePosition || !highlightPulse) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const animation = marker.animate(
      [
        { opacity: 0, transform: "translate(-50%, -50%) scale(0.55)" },
        { opacity: 0.9, offset: 0.16, transform: "translate(-50%, -50%) scale(0.72)" },
        { opacity: 0.45, offset: 0.68, transform: "translate(-50%, -50%) scale(1.55)" },
        { opacity: 0, transform: "translate(-50%, -50%) scale(2.05)" },
      ],
      {
        duration: 760,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      }
    )

    return () => animation.cancel()
  }, [highlightPulse?.key, highlightPulsePosition?.x, highlightPulsePosition?.y])

  const getLegendPositionState = useCallback((x: number, y: number, options?: FloatingSnapBehaviorOptions) => {
    const wrap = wrapRef.current
    const legend = legendRef.current
    const width = viewportSize.width || wrap?.clientWidth || 1
    const height = viewportSize.height || wrap?.clientHeight || 1
    const legendWidth = legend?.offsetWidth || 132
    const legendHeight = legend?.offsetHeight || 112

    return getFloatingSnapPositionState(x, y, {
      containerWidth: width,
      containerHeight: height,
      itemWidth: legendWidth,
      itemHeight: legendHeight,
      ...options,
    })
  }, [viewportSize.height, viewportSize.width])

  const getConstrainedLegendPosition = useCallback(
    (x: number, y: number, snapToEdge = false) =>
      getLegendPositionState(x, y, { snapToEdge }).position,
    [getLegendPositionState]
  )

  const getLegendDockBounds = useCallback((): FloatingSnapBounds => {
    const width = viewportSize.width || wrapRef.current?.clientWidth || 1
    const height = viewportSize.height || wrapRef.current?.clientHeight || 1
    return {
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
    }
  }, [viewportSize.height, viewportSize.width])

  useEffect(() => {
    return () => {
      if (legendDockTimerRef.current !== null) {
        window.clearTimeout(legendDockTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const unsubscribe = eventBus.on("downloadBlastAreaPlaneImage", () => {
      const canvas = canvasRef.current
      if (!canvas || !blastAreaPlaneOpen || !blastAreaPlaneAvailable || !blastAreaPlaneData) return

      canvas.toBlob((blob) => {
        if (!blob) return

        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")
        link.href = url
        link.download = `blast-area-plane-${timestamp}.png`
        document.body.appendChild(link)
        link.click()
        link.remove()
        URL.revokeObjectURL(url)
      }, "image/png")
    })

    return () => unsubscribe()
  }, [blastAreaPlaneAvailable, blastAreaPlaneData, blastAreaPlaneOpen])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const width = viewportSize.width || Math.max(1, wrap.clientWidth)
    const height = viewportSize.height || Math.max(1, wrap.clientHeight)
    const dpr = window.devicePixelRatio || 1

    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = "#f5f7fa"
    ctx.fillRect(0, 0, width, height)
    screenSegmentsRef.current = []

    if (!blastAreaPlaneOpen || !blastAreaPlaneAvailable || !blastAreaPlaneData?.points.length) {
      return
    }

    const points = blastAreaPlaneData.points.filter((point) =>
      Number.isFinite(point.x) && Number.isFinite(point.y)
    )
    if (points.length < 3) return

    const xs: number[] = []
    const ys: number[] = []
    points.forEach((point) => {
      xs.push(point.x)
      ys.push(point.y)
    })

    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const rangeX = maxX - minX || 1
    const rangeY = maxY - minY || 1

    const padX = Math.min(44, Math.max(24, Math.round(width * 0.04)))
    const padTop = Math.min(64, Math.max(34, Math.round(height * 0.08)))
    const padBottom = Math.min(70, Math.max(42, Math.round(height * 0.1)))
    const drawableWidth = Math.max(1, width - padX * 2)
    const drawableHeight = Math.max(1, height - padTop - padBottom)
    const scale = Math.min(drawableWidth / rangeX, drawableHeight / rangeY)
    const drawWidth = rangeX * scale
    const drawHeight = rangeY * scale
    const offsetX = padX + (drawableWidth - drawWidth) / 2
    const offsetY = padTop + (drawableHeight - drawHeight) / 2
    const drawingLeftX = offsetX
    const drawingBottomY = offsetY + drawHeight

    const toScreen = (point: { x: number; y: number }) => ({
      x: (point.x - minX) * scale + offsetX,
      y: (maxY - point.y) * scale + offsetY,
    })

    const segments = points.map((start, index) => {
      const end = points[(index + 1) % points.length]
      const s = toScreen(start)
      const e = toScreen(end)
      return {
        index,
        x1: s.x,
        y1: s.y,
        x2: e.x,
        y2: e.y,
        type: normalizeSegmentType(blastAreaPlaneData.segmentTypes[index] || start.boundaryType),
        length: Math.hypot(end.x - start.x, end.y - start.y),
      }
    })
    screenSegmentsRef.current = segments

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

    segments.forEach((segment) => {
      const isSelected = selectedSegmentIndex === segment.index
      ctx.beginPath()
      ctx.moveTo(segment.x1, segment.y1)
      ctx.lineTo(segment.x2, segment.y2)
      ctx.strokeStyle = segmentTypeColorMap[segment.type]
      ctx.globalAlpha = selectedSegmentIndex === null || isSelected ? 1 : 0.28
      ctx.lineWidth = isSelected ? 4 : 2.2
      ctx.stroke()
      ctx.globalAlpha = 1
    })

    points.forEach((point, index) => {
      const screenPoint = toScreen(point)
      ctx.save()
      ctx.beginPath()
      ctx.arc(screenPoint.x, screenPoint.y, 3.5, 0, Math.PI * 2)
      ctx.fillStyle = "#0f172a"
      ctx.fill()
      ctx.font = "600 11px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)"
      ctx.textAlign = "left"
      ctx.textBaseline = "middle"
      ctx.fillText(String(point.id || index + 1), screenPoint.x + 7, screenPoint.y - 7)
      ctx.restore()
    })

    const holes = blastAreaPlaneData.holes
    if (holes.length > 0) {
      const statText = `${UI_TEXT.holes} ${holes.length} ${UI_TEXT.holeNumberEvery} ${holeLabelStep} ${UI_TEXT.holeNumberVisible}`
      ctx.save()
      ctx.font = "600 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      const statWidth = Math.max(208, ctx.measureText(statText).width + 28)
      const statHeight = 30
      const statX = Math.max(12, drawingLeftX - 48)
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

    const markerRadius = holes.length > 220 ? 4.5 : 5.5
    holes.forEach((hole) => {
      if (!Number.isFinite(hole.x) || !Number.isFinite(hole.y)) return
      const point = toScreen(hole)
      const isHighlighted = blastAreaPlaneData.highlightedHoleSeq === hole.seq
      const shouldShowLabel =
        showHoleLabels &&
        !isHighlighted &&
        (hole.seq === 1 || hole.seq === holes.length || hole.seq % holeLabelStep === 0)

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

      if (shouldShowLabel) {
        const label = String(hole.seq)
        ctx.font = "650 11px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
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
        ctx.fillStyle = "rgba(30, 64, 175, 0.88)"
        ctx.fill()

        ctx.fillStyle = "#ffffff"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(label, labelX + textWidth / 2, labelY + labelHeight / 2 + 0.5)
      }
      ctx.restore()
    })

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
  }, [
    viewportSize,
    blastAreaPlaneOpen,
    blastAreaPlaneAvailable,
    blastAreaPlaneData,
    holeLabelStep,
    selectedSegmentIndex,
    showHoleLabels,
  ])

  useEffect(() => {
    if (selectedSegmentIndex === null) return
    syncSelectedSegmentPopover(selectedSegmentIndex)
  }, [selectedSegmentIndex, viewportSize, blastAreaPlaneData, syncSelectedSegmentPopover])

  useEffect(() => {
    if (!blastAreaPlaneOpen || !blastAreaPlaneAvailable) {
      setSelectedSegmentIndex(null)
      setSegmentPopover(null)
    }
  }, [blastAreaPlaneOpen, blastAreaPlaneAvailable])

  useEffect(() => {
    if (!blastAreaPlaneOpen || !blastAreaPlaneAvailable || !blastAreaPlaneData) {
      setLegendPositionReady(false)
      setLegendSnapEdges(emptyFloatingSnapEdges)
      setLegendDockedEdge(null)
      setLegendDockAnchor(null)
      setLegendCollapsingEdge(null)
      return
    }

    const wrap = wrapRef.current
    const legend = legendRef.current
    if (!wrap || !legend) return

    if (!legendPositionReady) {
      const width = viewportSize.width || wrap.clientWidth || 1
      setLegendPosition(getConstrainedLegendPosition(width - legend.offsetWidth - 48, 92))
      setLegendPositionReady(true)
      return
    }

    setLegendPosition((prev) => getConstrainedLegendPosition(prev.x, prev.y))
  }, [
    blastAreaPlaneAvailable,
    blastAreaPlaneData,
    blastAreaPlaneOpen,
    getConstrainedLegendPosition,
    legendPositionReady,
    viewportSize.width,
  ])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!blastAreaPlaneOpen || !blastAreaPlaneAvailable || !blastAreaPlaneData) return

      const rect = canvas.getBoundingClientRect()
      const px = event.clientX - rect.left
      const py = event.clientY - rect.top
      const cache = screenSegmentsRef.current
      if (!cache.length) return

      let candidate: ScreenSegment | null = null
      let minDist = Infinity
      for (const segment of cache) {
        const dist = pointToSegmentDistance(px, py, segment.x1, segment.y1, segment.x2, segment.y2)
        if (dist < minDist) {
          minDist = dist
          candidate = segment
        }
      }

      if (candidate && minDist <= 8) {
        setSelectedSegmentIndex(candidate.index)
        setSegmentPopover({
          index: candidate.index,
          clientX: rect.left + (candidate.x1 + candidate.x2) / 2,
          clientY: rect.top + (candidate.y1 + candidate.y2) / 2,
          type: candidate.type,
          length: candidate.length,
        })
        return
      }

      setSelectedSegmentIndex(null)
      setSegmentPopover(null)
    }

    canvas.addEventListener("pointerdown", handlePointerDown)
    return () => canvas.removeEventListener("pointerdown", handlePointerDown)
  }, [blastAreaPlaneOpen, blastAreaPlaneAvailable, blastAreaPlaneData])

  useEffect(() => {
    const handleDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (popoverRef.current?.contains(target)) return
      if (canvasRef.current?.contains(target)) return
      setSelectedSegmentIndex(null)
      setSegmentPopover(null)
    }

    document.addEventListener("pointerdown", handleDocumentPointerDown)
    return () => document.removeEventListener("pointerdown", handleDocumentPointerDown)
  }, [])

  const handleSegmentTypeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    if (!segmentPopover) return

    const nextType = normalizeSegmentType(event.target.value)
    setBlastAreaPlaneSegmentType(segmentPopover.index, nextType)

    const nextState = useBlastAreaStore.getState()
    const signature = nextState.blastBoundaryLoopSignature
    const segmentTypes = nextState.blastAreaPlaneData?.segmentTypes
    if (signature && segmentTypes?.length) {
      eventBus.emit("updateBlastAreaClosedLoopSegmentTypes", {
        signature,
        segmentTypes,
      })
    }

    setSegmentPopover((prev) => (prev ? { ...prev, type: nextType } : prev))
  }

  const handleLegendPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return

    event.preventDefault()
    event.stopPropagation()
    const currentPosition = legendPositionReady
      ? legendPosition
      : getConstrainedLegendPosition(legendPosition.x, legendPosition.y)

    legendDragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: currentPosition.x,
      startY: currentPosition.y,
    }
    setLegendPositionReady(true)
    setIsLegendDragging(true)
    setLegendSnapEdges(emptyFloatingSnapEdges)
    setLegendDockedEdge(null)
    setLegendDockAnchor(null)
    setLegendCollapsingEdge(null)
    if (legendDockTimerRef.current !== null) {
      window.clearTimeout(legendDockTimerRef.current)
      legendDockTimerRef.current = null
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handleLegendPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragState = legendDragRef.current
    if (!dragState || dragState.pointerId !== event.pointerId) return

    event.preventDefault()
    event.stopPropagation()
    const nextState = getLegendPositionState(
        dragState.startX + event.clientX - dragState.startClientX,
        dragState.startY + event.clientY - dragState.startClientY,
        { magnetize: true }
    )
    setLegendPosition(nextState.position)
    setLegendSnapEdges(nextState.snapEdges)
  }

  const handleLegendPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragState = legendDragRef.current
    if (!dragState || dragState.pointerId !== event.pointerId) return

    event.preventDefault()
    event.stopPropagation()
    legendDragRef.current = null
    setIsLegendDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const nextState = getLegendPositionState(
      dragState.startX + event.clientX - dragState.startClientX,
      dragState.startY + event.clientY - dragState.startClientY,
      { snapToEdge: true }
    )
    const nextDockedEdge = getPrimaryFloatingSnapEdge(nextState.snapEdges)
    const legendWidth = legendRef.current?.offsetWidth || 132
    const legendHeight = legendRef.current?.offsetHeight || 112
    const nextDockAnchor =
      nextDockedEdge === "left" || nextDockedEdge === "right"
        ? nextState.position.y + legendHeight / 2
        : nextState.position.x + legendWidth / 2

    setLegendPosition(nextState.position)
    setLegendDockAnchor(nextDockedEdge ? nextDockAnchor : null)
    setLegendCollapsingEdge(nextDockedEdge)
    setLegendSnapEdges(emptyFloatingSnapEdges)
    if (legendDockTimerRef.current !== null) {
      window.clearTimeout(legendDockTimerRef.current)
    }
    legendDockTimerRef.current = window.setTimeout(() => {
      setLegendDockedEdge(nextDockedEdge)
      setLegendCollapsingEdge(null)
      legendDockTimerRef.current = null
    }, 260)
  }

  const hasLegendSnapEdge = hasFloatingSnapEdge(legendSnapEdges)

  return (
    <div
      ref={wrapRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
        background: "#f5f7fa",
      }}
    >
      <canvas
        ref={canvasRef}
        aria-label={UI_TEXT.canvasLabel}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
        }}
      />

      {highlightPulsePosition && (
        <span
          ref={highlightPulseRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: highlightPulsePosition.x,
            top: highlightPulsePosition.y,
            width: 22,
            height: 22,
            border: "2px solid rgba(239, 68, 68, 0.9)",
            borderRadius: "50%",
            boxShadow: "0 0 0 5px rgba(239, 68, 68, 0.16)",
            opacity: 0,
            pointerEvents: "none",
            transform: "translate(-50%, -50%)",
            zIndex: 1,
          }}
        />
      )}

      {isLegendDragging && hasLegendSnapEdge && (
        <FloatingSnapOverlay
          edges={legendSnapEdges}
          mode="absolute"
          inset={12}
          edgeZIndex={1}
          promptZIndex={3}
        />
      )}

      {legendDockedEdge && blastAreaPlaneOpen && blastAreaPlaneAvailable && blastAreaPlaneData && (
        <FloatingSnapDockLine
          edge={legendDockedEdge}
          mode="absolute"
          anchor={legendDockAnchor}
          inset={12}
          zIndex={2}
          bounds={getLegendDockBounds()}
          label={UI_TEXT.legend}
          onClick={() => {
            setLegendPosition((prev) => getConstrainedLegendPosition(prev.x, prev.y, true))
            setLegendDockedEdge(null)
            setLegendDockAnchor(null)
            setLegendCollapsingEdge(null)
          }}
        />
      )}

      {blastAreaPlaneOpen && blastAreaPlaneAvailable && blastAreaPlaneData && !legendDockedEdge && (
        <div
          ref={legendRef}
          onPointerDown={handleLegendPointerDown}
          onPointerMove={handleLegendPointerMove}
          onPointerUp={handleLegendPointerUp}
          onPointerCancel={handleLegendPointerUp}
          style={{
            position: "absolute",
            top: `${legendPosition.y}px`,
            left: `${legendPosition.x}px`,
            zIndex: 2,
            visibility: legendPositionReady ? "visible" : "hidden",
            background: "rgba(255,255,255,0.86)",
            border: "1px solid rgba(148, 163, 184, 0.26)",
            borderRadius: "10px",
            padding: "10px",
            display: "flex",
            flexDirection: "column",
            gap: "7px",
            width: "max-content",
            boxShadow:
              isLegendDragging && hasLegendSnapEdge
                ? "0 16px 38px rgba(37, 99, 235, 0.20)"
                : "0 14px 36px rgba(15, 23, 42, 0.10)",
            pointerEvents: "auto",
            cursor: isLegendDragging ? "grabbing" : "grab",
            touchAction: "none",
            userSelect: "none",
            opacity: legendCollapsingEdge ? 0 : 1,
            transform: getFloatingSnapCollapseTransform(legendCollapsingEdge),
            transformOrigin: getFloatingSnapCollapseOrigin(legendCollapsingEdge),
            transition: `${getFloatingSnapTransitionWithShadow(isLegendDragging, hasLegendSnapEdge)}, transform 260ms cubic-bezier(0.22, 1.12, 0.34, 1), opacity 220ms ease`,
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "#374151",
              marginBottom: 2,
              paddingBottom: 4,
              borderBottom: "1px solid rgba(0,0,0,0.05)",
            }}
          >
            {UI_TEXT.legend}
          </div>
          {segmentTypeOptions.map((type) => (
            <div key={type} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: 12, color: "#374151" }}>
              <span
                style={{
                  width: "18px",
                  height: "3px",
                  borderRadius: "2px",
                  background: segmentTypeColorMap[type],
                  display: "inline-block",
                }}
              />
              <span>{segmentTypeLabelMap[type]}</span>
            </div>
          ))}
        </div>
      )}

      {segmentPopover && (
        <div
          ref={popoverRef}
          style={{
            position: "fixed",
            left: segmentPopover.clientX,
            top: segmentPopover.clientY,
            transform: "translate(-50%, -112%)",
            minWidth: "160px",
            padding: "12px 14px",
            borderRadius: "10px",
            background: "rgba(239, 246, 255, 0.94)",
            border: "1px solid rgba(191, 219, 254, 0.92)",
            boxShadow: "0 12px 30px rgba(37, 99, 235, 0.18)",
            color: "#1e40af",
            zIndex: Z_INDEX.floatingPopover + 1,
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
            fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial",
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.18 }}>
            {UI_TEXT.line} {segmentPopover.index + 1}
          </div>
          <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", flex: "0 0 auto" }}>
              {UI_TEXT.type}
            </span>
            <select
              aria-label={`${UI_TEXT.line}${segmentPopover.index + 1}${UI_TEXT.type}`}
              value={segmentPopover.type}
              onChange={handleSegmentTypeChange}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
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
              {segmentTypeOptions.map((type) => (
                <option key={type} value={type}>
                  {segmentTypeLabelMap[type]}
                </option>
              ))}
            </select>
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", lineHeight: 1.55 }}>
            {UI_TEXT.lengthPrefix} {formatNumber(segmentPopover.length)} {UI_TEXT.meter}
          </div>
        </div>
      )}
    </div>
  )
}
