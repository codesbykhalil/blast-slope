import { API_STATUS_CODE, API_STATUS_TEXT } from "~/constants/apiStatusCode"
import { fetchSpringApi, getSpringApiUrl } from "~/utils/apiConfig"
import {
  buildBlastBoundaryLoopPolygon,
  buildBlastBoundaryLogicalGroups,
  buildDefaultLogicalSegmentTypes,
  expandLogicalSegmentTypesToMicro,
  toApiBoundaryType,
  type BlastBoundarySegType,
} from "~/utils/slopeLayoutBoundary"

/** FastAPI 通用响应（成功分支） */
const SLOPE_LAYOUT_DEBUG = false

export interface SlopeLayoutHoleItem {
  seq: number
  id?: number
  x: number
  y: number
  x1?: number
  y1?: number
  z1?: number
  chargeAmount?: number | string
  charge_amount?: number | string
  label?: string
  display_row?: number
  col_in_row?: number
  row_index?: number
  hole_type?: string
  hole_subtype?: string | null
  pattern?: string
}

export interface SlopeLayoutSuccessBody {
  ok?: boolean
  success?: boolean
  algorithm: "variable" | "permanent" | "ROW_LAYOUT" | "PERMANENT_LAYOUT" | string
  holes: SlopeLayoutHoleItem[]
  hole_spacing?: number | string
  row_spacing?: number | string
  holeSpacing?: number | string
  rowSpacing?: number | string
  holes_by_row?: Array<{
    row_index?: number
    display_row?: number
    holes?: Array<SlopeLayoutHoleItem | number[]>
  }>
  total?: number
  summary?: { rows?: number; hole_count?: number }
  geometry?: Record<string, unknown>
}

function parseFastApiError(body: unknown): string {
  if (body && typeof body === "object") {
    const obj = body as Record<string, unknown>
    const message = obj.msg ?? obj.message ?? obj.error
    if (typeof message === "string" && message.trim()) return message
  }

  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail
    if (typeof d === "string") return d
    if (Array.isArray(d)) return JSON.stringify(d)
  }
  return typeof body === "string" ? body : JSON.stringify(body)
}

function hasErrorFlag(value: Record<string, unknown>): boolean {
  return (
    value.code === API_STATUS_CODE.ERROR ||
    value.status === API_STATUS_CODE.ERROR ||
    value.success === false ||
    value.ok === false
  )
}

function normalizeHoleItem(raw: unknown, fallbackSeq: number): SlopeLayoutHoleItem | null {
  if (Array.isArray(raw)) {
    const x = Number(raw[0])
    const y = Number(raw[1])
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null
    return { seq: fallbackSeq, x, y }
  }

  if (raw && typeof raw === "object") {
    const item = raw as Record<string, unknown>
    const coordinates = Array.isArray(item.coordinates)
      ? item.coordinates
      : Array.isArray(item.coordinate)
        ? item.coordinate
        : Array.isArray(item.point)
          ? item.point
          : Array.isArray(item.position)
            ? item.position
            : null
    const collar =
      item.collar && typeof item.collar === "object"
        ? (item.collar as Record<string, unknown>)
        : null

    const x = Number(item.x ?? item.x1 ?? item.X ?? item[0] ?? coordinates?.[0] ?? collar?.x ?? collar?.x1)
    const y = Number(item.y ?? item.y1 ?? item.Y ?? item[1] ?? coordinates?.[1] ?? collar?.y ?? collar?.y1)
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null
    return {
      ...(item as unknown as SlopeLayoutHoleItem),
      seq: Number(item.seq ?? item.index ?? item.hole_index ?? item.holeIndex ?? item.id ?? fallbackSeq),
      x,
      y,
    }
  }

  return null
}

function flattenHolesByRow(rows: unknown): SlopeLayoutHoleItem[] {
  if (!Array.isArray(rows)) return []

  let seq = 1
  const flattened: SlopeLayoutHoleItem[] = []
  rows.forEach((row, rowIdx) => {
    const rowObj = row && typeof row === "object" ? (row as Record<string, unknown>) : {}
    const rawHoles = Array.isArray(rowObj.holes) ? rowObj.holes : Array.isArray(row) ? row : []
    rawHoles.forEach((rawHole) => {
      const normalized = normalizeHoleItem(rawHole, seq)
      if (!normalized) return
      flattened.push({
        ...normalized,
        seq: Number(normalized.seq || seq),
        row_index: Number(rowObj.row_index ?? normalized.row_index ?? rowIdx),
        display_row: Number(rowObj.display_row ?? normalized.display_row ?? rowIdx + 1),
      })
      seq += 1
    })
  })
  return flattened
}

function flattenNestedHoles(rawHoles: unknown): SlopeLayoutHoleItem[] {
  if (!Array.isArray(rawHoles)) return []

  let seq = 1
  const flattened: SlopeLayoutHoleItem[] = []

  const visit = (value: unknown, rowIndex?: number) => {
    const normalized = normalizeHoleItem(value, seq)
    if (normalized) {
      flattened.push({
        ...normalized,
        seq: Number(normalized.seq || seq),
        row_index: normalized.row_index ?? rowIndex,
        display_row: normalized.display_row ?? (rowIndex !== undefined ? rowIndex + 1 : undefined),
      })
      seq += 1
      return
    }

    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, rowIndex))
      return
    }

    if (value && typeof value === "object") {
      const obj = value as Record<string, unknown>
      if (Array.isArray(obj.holes)) {
        const nextRowIndex = Number.isFinite(Number(obj.row_index)) ? Number(obj.row_index) : rowIndex
        obj.holes.forEach((item) => visit(item, nextRowIndex))
      }
    }
  }

  rawHoles.forEach((item, rowIndex) => visit(item, rowIndex))
  return flattened
}

function collectPayloadCandidates(value: unknown, candidates: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return candidates

  const obj = value as Record<string, unknown>
  candidates.push(obj)

  ;["data", "result", "payload", "response"].forEach((key) => {
    const nested = obj[key]
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      collectPayloadCandidates(nested, candidates)
    }
  })

  return candidates
}

function hasSuccessFlag(value: Record<string, unknown>): boolean {
  return (
    value.success === true ||
    value.ok === true ||
    value.code === API_STATUS_CODE.LEGACY_SUCCESS ||
    value.code === API_STATUS_CODE.SUCCESS ||
    value.status === API_STATUS_CODE.SUCCESS ||
    value.status === API_STATUS_TEXT.SUCCESS
  )
}

function flattenPayloadHoles(payload: Record<string, unknown>): SlopeLayoutHoleItem[] {
  const directHoles =
    flattenNestedHoles(payload.holes).length > 0
      ? flattenNestedHoles(payload.holes)
      : flattenNestedHoles(payload.hole_points).length > 0
        ? flattenNestedHoles(payload.hole_points)
        : flattenNestedHoles(payload.holePoints).length > 0
          ? flattenNestedHoles(payload.holePoints)
          : flattenNestedHoles(payload.points).length > 0
            ? flattenNestedHoles(payload.points)
            : flattenNestedHoles(payload.coordinates)

  return directHoles.length > 0 ? directHoles : flattenHolesByRow(payload.holes_by_row)
}

function normalizeSlopeLayoutResponse(json: unknown): SlopeLayoutSuccessBody | null {
  if (!json || typeof json !== "object") return null

  const root = json as Record<string, unknown>
  const candidates = collectPayloadCandidates(root)
  const payload =
    candidates.find((candidate) => flattenPayloadHoles(candidate).length > 0) ??
    candidates.find(hasSuccessFlag) ??
    root

  const holes = flattenPayloadHoles(payload)
  const success = candidates.some(hasSuccessFlag) || holes.length > 0
  if (!success) return null
  const nestedData =
    root.data && typeof root.data === "object" && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : null

  return {
    ...(payload as unknown as SlopeLayoutSuccessBody),
    ok: true,
    success: true,
    algorithm: String(payload.algorithm ?? "variable"),
    hole_spacing:
      (payload.hole_spacing as number | string | undefined) ??
      (nestedData?.hole_spacing as number | string | undefined) ??
      (root.hole_spacing as number | string | undefined),
    row_spacing:
      (payload.row_spacing as number | string | undefined) ??
      (nestedData?.row_spacing as number | string | undefined) ??
      (root.row_spacing as number | string | undefined),
    holeSpacing:
      (payload.holeSpacing as number | string | undefined) ??
      (nestedData?.holeSpacing as number | string | undefined) ??
      (root.holeSpacing as number | string | undefined),
    rowSpacing:
      (payload.rowSpacing as number | string | undefined) ??
      (nestedData?.rowSpacing as number | string | undefined) ??
      (root.rowSpacing as number | string | undefined),
    holes,
  }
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
  /** 永久边自适应孔距（<=0 或 undefined 时按孔距一半发送） */
  permanentBoundarySpacing?: number
  /** Java PolygonOffset 方位角：0° 指向 +Y，90° 指向 +X */
  azimuth?: number
  layoutDesignParams?: {
    mainBlastParams: Record<string, unknown>
    presplitParams: Record<string, unknown>
    bufferParams: Record<string, unknown>
  }
}

const firstFiniteNumber = (...values: unknown[]) => {
  for (const value of values) {
    if (value === undefined || value === null) continue
    if (typeof value === "string" && value.trim() === "") continue
    const numeric = Number(value)
    if (Number.isFinite(numeric)) return numeric
  }
  return null
}

/**
 * 组装 Spring Boot 多边形偏移布孔请求体。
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
      : ctx.holeSpacing / 2

  const mainBlastParams = ctx.layoutDesignParams?.mainBlastParams ?? {}
  const presplitParams = ctx.layoutDesignParams?.presplitParams ?? {}
  const bufferParams = ctx.layoutDesignParams?.bufferParams ?? {}
  const contourSpacing = Math.max(
    1e-6,
    firstFiniteNumber(
      (presplitParams as Record<string, unknown>).holeSpacing,
      (presplitParams as Record<string, unknown>).rowSpacing,
      ctx.holeSpacing
    ) ?? ctx.holeSpacing
  )

  const body = {
    polygon_vertices: polygonVertices,
    boundary_types: boundaryTypes,
    free_offset: ctx.minResistanceLine,
    contour_offset: normalizedPBS,
    contour_spacing: contourSpacing,
    azimuth: firstFiniteNumber(ctx.azimuth) ?? 0,
    hole_spacing: ctx.holeSpacing,
    row_spacing: ctx.rowSpacing,
    stagger: ctx.holePattern === "TRIANGULAR",
    z: 0,
    relax: {
      enabled: true,
      iterations: 80,
      fscale: 0.2,
      edge_factor: 1.5,
      dptol: 0.01,
    },
    mainBlastParams,
    presplitParams,
    bufferParams,
  }

  return {
    url: getSpringApiUrl("/api/hole-arrangement/polygon-offset/layout"),
    body,
  }
}

export async function postSlopeLayout(
  ctx: BuildSlopeLayoutRequestContext
): Promise<{ ok: true; data: SlopeLayoutSuccessBody } | { ok: false; message: string }> {
  const built = buildSlopeLayoutRequestPayload(ctx)
  if ("error" in built) {
    console.warn("[slopeLayoutClient] 构造布孔请求失败", {
      error: built.error,
      ctx,
    })
    return { ok: false, message: built.error }
  }

  if (SLOPE_LAYOUT_DEBUG) {
    console.info("[slopeLayoutClient] send layout request", {
      url: built.url,
      body: built.body,
    })
  }

  const res = await fetchSpringApi(built.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(built.body),
  })

  const text = await res.text()
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    console.warn("[slopeLayoutClient] 布孔服务返回非 JSON", {
      url: built.url,
      status: res.status,
      ok: res.ok,
      text,
    })
    return { ok: false, message: text || `HTTP ${res.status}` }
  }

  if (SLOPE_LAYOUT_DEBUG) {
    console.info("[slopeLayoutClient] receive layout response", {
      url: built.url,
      status: res.status,
      ok: res.ok,
    })
  }

  if (!res.ok) {
    return { ok: false, message: parseFastApiError(json) || `HTTP ${res.status}` }
  }

  if (json && typeof json === "object" && hasErrorFlag(json as Record<string, unknown>)) {
    return { ok: false, message: parseFastApiError(json) || "布孔服务返回失败" }
  }

  const data = normalizeSlopeLayoutResponse(json)
  if (!data) {
    console.warn("[slopeLayoutClient] 布孔响应无法解析为有效炮孔数据", {
      url: built.url,
      json,
    })
    return { ok: false, message: "布孔服务返回失败" }
  }
  if (SLOPE_LAYOUT_DEBUG) {
    console.info("[slopeLayoutClient] normalized layout response", {
      algorithm: data.algorithm,
      holesCount: data.holes.length,
      total: data.total,
      summary: data.summary,
    })
  }
  return { ok: true, data }
}
