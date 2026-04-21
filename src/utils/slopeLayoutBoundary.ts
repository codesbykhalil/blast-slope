/**
 * 与 BlastArea 中爆区闭环、逻辑段分组一致，供一键布孔调用边坡布孔 FastAPI 时组装 polygon_vertices / boundary_types。
 */

export type BlastBoundarySegType = "FREE" | "VARIABLE" | "PERMANENT"

type BlastBoundaryLogicalGroup = {
  label: "top" | "bridge" | "upper" | "close"
  microIndices: number[]
}

export function buildBlastBoundaryLogicalGroups(
  nTop: number,
  nUpper: number
): BlastBoundaryLogicalGroup[] {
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

export function expandLogicalSegmentTypesToMicro(
  logicalTypes: BlastBoundarySegType[],
  groups: BlastBoundaryLogicalGroup[],
  totalMicro: number
): BlastBoundarySegType[] {
  const out = Array.from({ length: totalMicro }, () => "VARIABLE" as BlastBoundarySegType)
  groups.forEach((g, logicalIdx) => {
    const t = logicalTypes[logicalIdx] || "FREE"
    g.microIndices.forEach((mi) => {
      if (mi >= 0 && mi < totalMicro) out[mi] = t
    })
  })
  return out
}

export function buildDefaultLogicalSegmentTypes(
  groups: BlastBoundaryLogicalGroup[]
): BlastBoundarySegType[] {
  return groups.map((g) => (g.label === "upper" ? "FREE" : "VARIABLE"))
}

/** UI 线段类型 → FastAPI 枚举 */
export function toApiBoundaryType(t: BlastBoundarySegType): "FREE_FACE" | "PERMANENT" | "VARIABLE" {
  if (t === "FREE") return "FREE_FACE"
  return t
}

export interface CoordLike {
  id?: number
  x: number
  y: number
  z?: number
}

/** 与 `buildBlastBoundaryLoopPolygon` 入参一致 */
export interface BlastBoundaryLoopInput {
  blastBoundaryLoopSlopeTopPoints: CoordLike[]
  blastBoundaryLoopUpperBoundaryPoints: CoordLike[]
  /** 无闭环持久化时：框选表坡顶（去掉表尾两点） */
  coordTableData: Array<{ id: number; x: number; y: number }>
  upperBoundaryData: CoordLike[]
}

/**
 * 与 BlastArea `blastBoundarySegments` 同源：得到闭环顶点（末尾不重复首点）及顶/上边界点数。
 */
export function buildBlastBoundaryLoopPolygon(
  input: BlastBoundaryLoopInput
): { polygonVertices: number[][]; nTop: number; nUpper: number } | null {
  const slopeTopPoints = input.blastBoundaryLoopSlopeTopPoints?.length
    ? input.blastBoundaryLoopSlopeTopPoints
    : input.coordTableData
        .slice(0, Math.max(0, input.coordTableData.length - 2))
        .map((p, idx) => ({ id: idx + 1, x: p.x, y: p.y, z: 0 }))

  const upperPoints = input.blastBoundaryLoopUpperBoundaryPoints?.length
    ? input.blastBoundaryLoopUpperBoundaryPoints
    : input.upperBoundaryData

  const sortedTop = [...slopeTopPoints].sort((a, b) => (a.id || 0) - (b.id || 0))
  const sortedUpper = [...upperPoints].sort((a, b) => (a.id || 0) - (b.id || 0))

  if (sortedTop.length < 1 || sortedUpper.length < 1) return null

  const loopPoints: Array<{ x: number; y: number }> = []
  sortedTop.forEach((p) => loopPoints.push({ x: p.x, y: p.y }))
  loopPoints.push({ x: sortedUpper[0].x, y: sortedUpper[0].y })
  for (let i = 1; i < sortedUpper.length; i++) {
    loopPoints.push({ x: sortedUpper[i].x, y: sortedUpper[i].y })
  }
  loopPoints.push({ x: sortedTop[0].x, y: sortedTop[0].y })

  // 闭合环去掉末尾重复首点 → API「不必闭合」
  const ring = loopPoints.slice(0, -1)
  if (ring.length < 3) return null

  return {
    polygonVertices: ring.map((p) => [p.x, p.y]),
    nTop: sortedTop.length,
    nUpper: sortedUpper.length,
  }
}

/** 与 BlastArea `boundarySignature` 一致，用于判断是否沿用持久化的 boundarySegmentTypes */
export function getSortedTopUpperForBoundary(
  input: BlastBoundaryLoopInput
): { sortedTop: CoordLike[]; sortedUpper: CoordLike[] } | null {
  const slopeTopPoints = input.blastBoundaryLoopSlopeTopPoints?.length
    ? input.blastBoundaryLoopSlopeTopPoints
    : input.coordTableData
        .slice(0, Math.max(0, input.coordTableData.length - 2))
        .map((p, idx) => ({ id: idx + 1, x: p.x, y: p.y, z: 0 }))

  const upperPoints = input.blastBoundaryLoopUpperBoundaryPoints?.length
    ? input.blastBoundaryLoopUpperBoundaryPoints
    : input.upperBoundaryData

  const sortedTop = [...slopeTopPoints].sort((a, b) => (a.id || 0) - (b.id || 0))
  const sortedUpper = [...upperPoints].sort((a, b) => (a.id || 0) - (b.id || 0))
  if (sortedTop.length < 1 || sortedUpper.length < 1) return null
  return { sortedTop, sortedUpper }
}

export function computeBlastBoundaryConfigSignature(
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
  const uL = sortedUpper[nUpper - 1]
  return `lg|${groups.length}|${microCount}|${nTop}|${nUpper}|t0:${t0.x},${t0.y}|u0:${u0.x},${u0.y}|uL:${uL.x},${uL.y}`
}
