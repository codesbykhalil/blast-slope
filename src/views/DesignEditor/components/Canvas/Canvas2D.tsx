import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import eventBus from "~/utils/eventBus"
import {
  useBlastAreaStore,
  type BlastAreaPlaneHole,
  type BlastAreaPlaneSegmentType,
} from "~/store/blastAreaStore"
import { useAutoHoleStore } from "~/store/autoHoleStore"
import { useNetworkStore } from "~/store/networkStore"
import { usePanelStore } from "~/store/panelStore"
import { Z_INDEX } from "~/constants/zIndex"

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
  freeFace: "自由边界",
  variable: "可变边界",
  permanent: "永久边界",
  line: "边界线",
  type: "类型：",
  lengthPrefix: "长度：约",
  meter: "m",
  holes: "炮孔",
  canvasLabel: "爆区平面图",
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

const initiationSequenceColors = [
  "#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16",
  "#22c55e", "#10b981", "#14b8a6", "#06b6d4", "#0ea5e9",
  "#3b82f6", "#6366f1", "#8b5cf6", "#a855f7", "#d946ef",
]

const getInitiationSequenceColor = (sequence: number) =>
  initiationSequenceColors[(Math.max(1, sequence) - 1) % initiationSequenceColors.length]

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
  const screenSegmentsRef = useRef<ScreenSegment[]>([])
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 })
  const [highlightPulse, setHighlightPulse] = useState<HoleHighlightPulse | null>(null)
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | null>(null)
  const [segmentPopover, setSegmentPopover] = useState<SegmentPopover | null>(null)
  const blastAreaPlaneOpen = useBlastAreaStore((state) => state.blastAreaPlaneOpen)
  const blastAreaPlaneAvailable = useBlastAreaStore((state) => state.blastAreaPlaneAvailable)
  const blastAreaPlaneData = useBlastAreaStore((state) => state.blastAreaPlaneData)
  const setBlastAreaPlaneHoles = useBlastAreaStore((state) => state.setBlastAreaPlaneHoles)
  const setBlastAreaPlaneSegmentType = useBlastAreaStore((state) => state.setBlastAreaPlaneSegmentType)
  const useThrowDirection = useAutoHoleStore((state) => state.useThrowDirection)
  const throwDirection = useAutoHoleStore((state) => state.throwDirection)
  const initiations = useNetworkStore((state) => state.initiations)
  const showOrderChart = usePanelStore((state) => state.networkOrderChart)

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
    const holes = blastAreaPlaneData.holes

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

    const orderInitiationPoints = showOrderChart
      ? initiations
        .map((initiation, index) => ({
          x: Number(initiation.x1),
          y: Number(initiation.y1),
          sequence: Number(initiation.sequence),
          holeIndex: Number(initiation.hole_index ?? initiation.col_in_row ?? initiation.id ?? index + 1),
        }))
        .filter((point) =>
          Number.isFinite(point.x) &&
          Number.isFinite(point.y) &&
          Number.isFinite(point.sequence) &&
          point.sequence > 0
        )
      : []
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
      if (showOrderChart) return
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

    // 起爆顺序图开启时仅保留爆区边界，避免原有内部虚线干扰顺序连线。
    const geometry = showOrderChart ? null : blastAreaPlaneData.geometry
    if (geometry) {
      if (geometry.offsetPolygon && geometry.offsetPolygon.length >= 3) {
        const validOffsetPoints = geometry.offsetPolygon.filter(
          (p) => Number.isFinite(p.x) && Number.isFinite(p.y)
        )
        if (validOffsetPoints.length >= 3) {
          ctx.save()
          ctx.beginPath()
          validOffsetPoints.forEach((point, index) => {
            const screenPoint = toScreen(point)
            if (index === 0) {
              ctx.moveTo(screenPoint.x, screenPoint.y)
            } else {
              ctx.lineTo(screenPoint.x, screenPoint.y)
            }
          })
          ctx.closePath()
          ctx.fillStyle = "rgba(26, 152, 80, 0.08)"
          ctx.fill()
          ctx.strokeStyle = "#1a9850"
          ctx.lineWidth = 2.2
          ctx.stroke()
          ctx.restore()
        }
      }

      if (geometry.cutSegments && geometry.cutSegments.length > 0) {
        ctx.save()
        ctx.strokeStyle = "#dc143c"
        ctx.lineWidth = 1.5
        ctx.setLineDash([6, 4])
        geometry.cutSegments.forEach((seg) => {
          if (!seg || seg.length < 2) return
          const [a, b] = seg
          if (!a || !b) return
          if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return
          const sa = toScreen(a)
          const sb = toScreen(b)
          ctx.beginPath()
          ctx.moveTo(sa.x, sa.y)
          ctx.lineTo(sb.x, sb.y)
          ctx.stroke()
        })
        ctx.restore()
      }

      if (geometry.contourPoints && geometry.contourPoints.length > 0) {
        ctx.save()
        geometry.contourPoints.forEach((point) => {
          if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return
          const sp = toScreen(point)
          ctx.beginPath()
          ctx.arc(sp.x, sp.y, 4.2, 0, Math.PI * 2)
          ctx.fillStyle = "#dc2626"
          ctx.fill()
        })
        ctx.restore()
      }
    }

    if (!showOrderChart) points.forEach((point, index) => {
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

    if (holes.length > 0) {
      const statLabel = UI_TEXT.holes
      const statCount = `${holes.length} 个`
      ctx.save()
      ctx.font = "600 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      const labelWidth = ctx.measureText(statLabel).width
      ctx.font = "750 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      const countWidth = ctx.measureText(statCount).width
      const statWidth = Math.ceil(labelWidth + countWidth + 48)
      const statHeight = 24
      const statX = (width - statWidth) / 2
      const statY = 12
      const statRadius = 12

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
      ctx.shadowColor = "rgba(15, 23, 42, 0.10)"
      ctx.shadowBlur = 12
      ctx.shadowOffsetY = 4
      ctx.fillStyle = "rgba(255, 255, 255, 0.78)"
      ctx.fill()

      ctx.shadowColor = "transparent"
      ctx.strokeStyle = "rgba(191, 219, 254, 0.78)"
      ctx.lineWidth = 1
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(statX + 14, statY + statHeight / 2, 3.5, 0, Math.PI * 2)
      ctx.fillStyle = "#2563eb"
      ctx.fill()

      ctx.textAlign = "left"
      ctx.textBaseline = "middle"
      ctx.font = "600 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      ctx.fillStyle = "#64748b"
      ctx.fillText(statLabel, statX + 24, statY + statHeight / 2)

      ctx.font = "750 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      ctx.fillStyle = "#334155"
      ctx.fillText(statCount, statX + 24 + labelWidth + 6, statY + statHeight / 2)
      ctx.restore()
    }

    const markerRadius = holes.length > 220 ? 4.5 : 5.5
    if (!showOrderChart) holes.forEach((hole) => {
      if (!Number.isFinite(hole.x) || !Number.isFinite(hole.y)) return
      const point = toScreen(hole)
      const isHighlighted = blastAreaPlaneData.highlightedHoleSeq === hole.seq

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

      ctx.restore()
    })

    if (showOrderChart && orderInitiationPoints.length > 0) {
      const initiationPoints = orderInitiationPoints

      const pointsBySequence = new Map<number, typeof initiationPoints>()
      initiationPoints.forEach((point) => {
        const group = pointsBySequence.get(point.sequence) ?? []
        group.push(point)
        pointsBySequence.set(point.sequence, group)
      })

      const sequenceMarkerRadius = holes.length > 220 ? 8 : 10
      const sequenceGroups = new Map<number, {
        screenPoints: Array<{ x: number; y: number }>
        labelPoints: Array<{ x: number; y: number }>
      }>()
      pointsBySequence.forEach((group, sequence) => {
        const screenPoints = group.map(toScreen)
        const groupCenterX = screenPoints.reduce((sum, point) => sum + point.x, 0) / screenPoints.length
        const groupCenterY = screenPoints.reduce((sum, point) => sum + point.y, 0) / screenPoints.length
        const collisionDistance = sequenceMarkerRadius * 2.4
        const collisionNeighbors = screenPoints.map((point, pointIndex) =>
          screenPoints.reduce<number[]>((neighbors, otherPoint, otherIndex) => {
            if (
              pointIndex !== otherIndex &&
              Math.hypot(point.x - otherPoint.x, point.y - otherPoint.y) < collisionDistance
            ) {
              neighbors.push(otherIndex)
            }
            return neighbors
          }, [])
        )
        const visibleLabelIndexes = new Set<number>()
        const visitedCollisionIndexes = new Set<number>()
        collisionNeighbors.forEach((neighbors, pointIndex) => {
          if (neighbors.length === 0) visibleLabelIndexes.add(pointIndex)
        })
        collisionNeighbors.forEach((neighbors, pointIndex) => {
          if (neighbors.length === 0 || visitedCollisionIndexes.has(pointIndex)) return
          const componentIndexes: number[] = []
          const pendingIndexes = [pointIndex]
          visitedCollisionIndexes.add(pointIndex)
          while (pendingIndexes.length > 0) {
            const currentIndex = pendingIndexes.pop()!
            componentIndexes.push(currentIndex)
            collisionNeighbors[currentIndex].forEach((neighborIndex) => {
              if (visitedCollisionIndexes.has(neighborIndex)) return
              visitedCollisionIndexes.add(neighborIndex)
              pendingIndexes.push(neighborIndex)
            })
          }
          const outerIndex = componentIndexes.reduce((candidateIndex, currentIndex) => {
            const candidate = screenPoints[candidateIndex]
            const current = screenPoints[currentIndex]
            const candidateDistance = Math.hypot(candidate.x - groupCenterX, candidate.y - groupCenterY)
            const currentDistance = Math.hypot(current.x - groupCenterX, current.y - groupCenterY)
            if (currentDistance !== candidateDistance) return currentDistance > candidateDistance ? currentIndex : candidateIndex
            return Math.hypot(current.x - width / 2, current.y - height / 2) >
              Math.hypot(candidate.x - width / 2, candidate.y - height / 2)
              ? currentIndex
              : candidateIndex
          })
          visibleLabelIndexes.add(outerIndex)
        })
        const sorted = [...group].sort((a, b) => a.holeIndex - b.holeIndex)
        const lineClearance = sequenceMarkerRadius + 2
        const labelPointsAtBreak = new Map<string, { x: number; y: number }>()
        for (let index = 0; index < sorted.length - 1; index += 1) {
          const start = toScreen(sorted[index])
          const end = toScreen(sorted[index + 1])
          const distance = Math.hypot(end.x - start.x, end.y - start.y)
          if (distance <= lineClearance * 2) continue
          const crossesOtherSequence = initiationPoints.some((otherPoint) => {
            if (otherPoint.sequence === sequence) return false
            const otherScreenPoint = toScreen(otherPoint)
            return pointToSegmentDistance(
              otherScreenPoint.x,
              otherScreenPoint.y,
              start.x,
              start.y,
              end.x,
              end.y
            ) <= lineClearance
          })
          if (crossesOtherSequence) {
            labelPointsAtBreak.set(`${start.x},${start.y}`, start)
            labelPointsAtBreak.set(`${end.x},${end.y}`, end)
          }
        }
        sequenceGroups.set(sequence, {
          screenPoints,
          labelPoints: [
            ...Array.from(visibleLabelIndexes).map((index) => screenPoints[index]),
            ...Array.from(labelPointsAtBreak.values()),
          ],
        })
      })

      ctx.save()
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      initiationPoints.forEach((point) => {
        const screenPoint = toScreen(point)
        const color = getInitiationSequenceColor(point.sequence)

        ctx.beginPath()
        ctx.arc(screenPoint.x, screenPoint.y, sequenceMarkerRadius, 0, Math.PI * 2)
        ctx.strokeStyle = color
        ctx.lineWidth = 2
        ctx.stroke()

        const group = sequenceGroups.get(point.sequence)
        const isCollisionLabelPoint = group?.labelPoints.some((labelPoint) =>
          labelPoint.x === screenPoint.x && labelPoint.y === screenPoint.y
        ) ?? false
        if (isCollisionLabelPoint) {
          ctx.fillStyle = color
          ctx.font = `${holes.length > 220 ? "700 9px" : "700 10px"} system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial`
          ctx.textAlign = "center"
          ctx.textBaseline = "middle"
          ctx.fillText(String(point.sequence), screenPoint.x, screenPoint.y + 0.5)
        }
      })

      ctx.restore()
    }

    if (useThrowDirection && Number.isFinite(throwDirection)) {
      const normalizedDirection = ((throwDirection % 360) + 360) % 360
      const radians = (normalizedDirection * Math.PI) / 180
      const vectorX = Math.sin(radians)
      const vectorY = -Math.cos(radians)
      const center = toScreen({
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
      })
      const arrowLength = Math.max(56, Math.min(drawWidth, drawHeight) * 0.28)
      const startX = center.x
      const startY = center.y
      const endX = center.x + vectorX * arrowLength
      const endY = center.y + vectorY * arrowLength
      const headLength = Math.max(14, Math.min(22, arrowLength * 0.24))
      const headHalfWidth = Math.max(7, Math.min(12, arrowLength * 0.12))
      const normalX = -vectorY
      const normalY = vectorX
      const headBaseX = endX - vectorX * headLength
      const headBaseY = endY - vectorY * headLength
      const headLeftX = headBaseX + normalX * headHalfWidth
      const headLeftY = headBaseY + normalY * headHalfWidth
      const headRightX = headBaseX - normalX * headHalfWidth
      const headRightY = headBaseY - normalY * headHalfWidth

      ctx.save()
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.shadowColor = "rgba(15, 23, 42, 0.16)"
      ctx.shadowBlur = 8
      ctx.shadowOffsetY = 2
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)"
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.moveTo(startX, startY)
      ctx.lineTo(headBaseX, headBaseY)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(endX, endY)
      ctx.lineTo(headLeftX, headLeftY)
      ctx.lineTo(headRightX, headRightY)
      ctx.closePath()
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)"
      ctx.fill()

      ctx.strokeStyle = "#f97316"
      ctx.fillStyle = "#f97316"
      ctx.lineWidth = 3.5
      ctx.beginPath()
      ctx.moveTo(startX, startY)
      ctx.lineTo(headBaseX, headBaseY)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(endX, endY)
      ctx.lineTo(headLeftX, headLeftY)
      ctx.lineTo(headRightX, headRightY)
      ctx.closePath()
      ctx.fill()

      ctx.beginPath()
      ctx.arc(startX, startY, 4.5, 0, Math.PI * 2)
      ctx.fillStyle = "#fff7ed"
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = "#f97316"
      ctx.stroke()

      const label = `${formatNumber(normalizedDirection, 1)}°`
      const labelGapX = vectorX >= 0 ? 10 : -10
      const labelX = Math.min(width - 12, Math.max(12, endX + labelGapX))
      const labelY = Math.min(height - 14, Math.max(14, endY - 10))
      ctx.shadowColor = "transparent"
      ctx.font = "750 12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      ctx.textAlign = vectorX >= 0 ? "left" : "right"
      ctx.textBaseline = "middle"
      ctx.lineWidth = 4
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)"
      ctx.strokeText(label, labelX, labelY)
      ctx.fillStyle = "#c2410c"
      ctx.fillText(label, labelX, labelY)
      ctx.restore()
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
  }, [
    viewportSize,
    blastAreaPlaneOpen,
    blastAreaPlaneAvailable,
    blastAreaPlaneData,
    selectedSegmentIndex,
    throwDirection,
    useThrowDirection,
    initiations,
    showOrderChart,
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
