import { getSlopeLayoutApiUrl } from "~/utils/apiConfig"
import {
  buildBlastBoundaryLoopPolygon,
  buildBlastBoundaryLogicalGroups,
  buildDefaultLogicalSegmentTypes,
  expandLogicalSegmentTypesToMicro,
  toApiBoundaryType,
  type BlastBoundarySegType,
} from "~/utils/slopeLayoutBoundary"

/** FastAPI 通用响应（成功分支） */
export interface SlopeLayoutHoleItem {
  seq: number
  x: number
  y: number
  label?: string
  display_row?: number
  col_in_row?: number
  row_index?: number
  pattern?: string
}

export interface SlopeLayoutSuccessBody {
  ok: boolean
  algorithm: "variable" | "permanent"
  holes: SlopeLayoutHoleItem[]
  total?: number
  summary?: { rows?: number; hole_count?: number }
  geometry?: Record<string, unknown>
}

function parseFastApiError(body: unknown): string {
  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail
    if (typeof d === "string") return d
    if (Array.isArray(d)) return JSON.stringify(d)
  }
  return typeof body === "string" ? body : JSON.stringify(body)
}

export interface BuildSlopeLayoutRequestContext {
  blastBoundaryLoopSlopeTopPoints: Array<{ id?: number; x: number; y: number; z?: number }>
  blastBoundaryLoopUpperBoundaryPoints: Array<{ id?: number; x: number; y: number; z?: number }>
  coordTableData: Array<{ id: number; x: number; y: number }>
  upperBoundaryData: Array<{ id: number; x: number; y: number; z: number }>
  boundaryConfigSignature: string
  boundarySegmentTypes: BlastBoundarySegType[]
  /** 由 build 侧传入，与 boundaryConfigSignature 比较以决定是否沿用持久化线段类型 */
  currentBoundarySignature: string
  holeSpacing: number
  rowSpacing: number
  minResistanceLine: number
  toleranceRatio: number
  /** 按排布孔时限制最大排数；否则用较大默认 */
  maxRows: number
  /** 自适应布孔（永久边）时用矩形或梅花 */
  holePattern: "RECTANGULAR" | "TRIANGULAR"
  /** 前端布孔方式：按排(variable) / 自适应(permanent) */
  holeMethod: "row" | "adaptive"
  /** 永久边自适应孔距（<=0 或 undefined 将按后端默认行为处理） */
  permanentBoundarySpacing?: number
}

/**
 * 组装请求体并选择端点：
 * - 按排布孔 -> /api/variable/layout
 * - 自适应布孔 -> /api/permanent/layout
 */
export function buildSlopeLayoutRequestPayload(ctx: BuildSlopeLayoutRequestContext): {
  url: string
  body: Record<string, unknown>
} | { error: string } {
  const loop = buildBlastBoundaryLoopPolygon({
    blastBoundaryLoopSlopeTopPoints: ctx.blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints: ctx.blastBoundaryLoopUpperBoundaryPoints,
    coordTableData: ctx.coordTableData,
    upperBoundaryData: ctx.upperBoundaryData,
  })
  if (!loop) {
    return { error: "无法构造爆区闭环多边形，请确认框选爆区与上边界数据完整" }
  }

  const { polygonVertices, nTop, nUpper } = loop
  const edgeCount = polygonVertices.length
  const groups = buildBlastBoundaryLogicalGroups(nTop, nUpper)
  const totalMicro = edgeCount

  let logicalTypes: BlastBoundarySegType[]
  if (
    ctx.boundaryConfigSignature === ctx.currentBoundarySignature &&
    ctx.boundarySegmentTypes.length === groups.length
  ) {
    logicalTypes = [...ctx.boundarySegmentTypes]
  } else {
    logicalTypes = buildDefaultLogicalSegmentTypes(groups)
  }

  const microTypes = expandLogicalSegmentTypesToMicro(logicalTypes, groups, totalMicro)
  const boundaryTypes = microTypes.map((t) => toApiBoundaryType(t))

  const normalizedPBS =
    typeof ctx.permanentBoundarySpacing === "number" && ctx.permanentBoundarySpacing > 0
      ? ctx.permanentBoundarySpacing
      : null

  const base = {
    polygon_vertices: polygonVertices,
    boundary_types: boundaryTypes,
    minimum_resistance_line: ctx.minResistanceLine,
    row_spacing: ctx.rowSpacing,
    hole_spacing: ctx.holeSpacing,
    target_zone_index: 0,
    permanent_boundary_spacing: normalizedPBS,
    tolerance_ratio: ctx.toleranceRatio,
  }

  if (ctx.holeMethod === "adaptive") {
    return {
      url: getSlopeLayoutApiUrl("/api/permanent/layout"),
      body: {
        ...base,
        hole_pattern: ctx.holePattern,
      },
    }
  }

  return {
    url: getSlopeLayoutApiUrl("/api/variable/layout"),
    body: {
      ...base,
      max_rows: ctx.maxRows,
    },
  }
}

export async function postSlopeLayout(
  ctx: BuildSlopeLayoutRequestContext
): Promise<{ ok: true; data: SlopeLayoutSuccessBody } | { ok: false; message: string }> {
  const built = buildSlopeLayoutRequestPayload(ctx)
  if ("error" in built) {
    return { ok: false, message: built.error }
  }

  const res = await fetch(built.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(built.body),
  })

  const text = await res.text()
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, message: text || `HTTP ${res.status}` }
  }

  if (!res.ok) {
    return { ok: false, message: parseFastApiError(json) || `HTTP ${res.status}` }
  }

  const data = json as SlopeLayoutSuccessBody
  if (!data.ok) {
    return { ok: false, message: "布孔服务返回失败" }
  }
  return { ok: true, data }
}
