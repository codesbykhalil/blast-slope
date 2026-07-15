import { getSlopeLayoutApiUrl } from "~/utils/apiConfig"

export type DetonationAlgorithm =
  | "INTER_ROW_SEQUENTIAL"
  | "ODD_EVEN_DET"
  | "HOLE_BY_HOLE"
  | "V_SHAPED"
  | "DIAGONAL"
  | "WAVE"

export interface DetonationNetworkHole {
  id: number | string
  x1: number
  y1: number
  z1: number
  display_row?: number
  col_in_row?: number
  row_index?: number
  label?: string
  pattern?: string
}

export interface DetonationNetworkInitiation {
  id: number | string
  sequence: number
  delay_ms: number
  display_row?: number
  hole_index?: number
  col_in_row?: number
  row_index?: number
  label?: string
  x1: number
  y1: number
  z1: number
  [key: string]: unknown
}

export interface DetonationNetworkResponse {
  success: boolean
  algorithm?: DetonationAlgorithm | string
  initiations: DetonationNetworkInitiation[]
  summary?: {
    total_initiations?: number
    total_sequences?: number
    total_rows?: number
  }
  total_sequences: number
  total_holes: number
  detonation_sequence?: unknown[]
  error?: string
  [key: string]: unknown
}

export interface DetonationNetworkRequest {
  algorithm: DetonationAlgorithm
  holes: DetonationNetworkHole[]
  vertices?: number[][]
  free_face_points?: number[][]
  all_full_lines?: number[][][]
  inter_row_delay_ms?: number
  sequence_delay_ms?: number
  hole_delay_ms?: number
  step_delay_ms?: number
  center_col_top?: number | null
  axis_hit_ratio?: number
  delay_a_ms?: number
  delay_b_ms?: number
  center_delay_ms?: number
  pair_base_delay_ms?: number
  merge_same_time?: boolean
  col_stride?: number
  search_radius?: number
  max_span?: number
  max_holes_per_row?: number
}

function toFiniteNumber(value: unknown, fallback = 0) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function readRequiredNumber(source: Record<string, unknown>, key: string, itemIndex: number): number {
  if (source[key] === undefined || source[key] === null || source[key] === "") {
    throw new Error(`起爆响应 initiations[${itemIndex}].${key} 缺失或不是有效数字`)
  }
  const numeric = Number(source[key])
  if (!Number.isFinite(numeric)) {
    throw new Error(`起爆响应 initiations[${itemIndex}].${key} 缺失或不是有效数字`)
  }
  return numeric
}

function readOptionalNumber(source: Record<string, unknown>, key: string, itemIndex: number): number | undefined {
  if (source[key] === undefined || source[key] === null) return undefined
  const numeric = Number(source[key])
  if (!Number.isFinite(numeric)) {
    throw new Error(`起爆响应 initiations[${itemIndex}].${key} 不是有效数字`)
  }
  return numeric
}

function readInitiationId(source: Record<string, unknown>, itemIndex: number): number | string {
  const value = source.id
  if (value === undefined || value === null) return itemIndex + 1
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() !== "") return value
  throw new Error(`起爆响应 initiations[${itemIndex}].id 不是有效编号`)
}

function normalizeInitiations(value: unknown): DetonationNetworkInitiation[] {
  if (!Array.isArray(value)) {
    throw new Error("起爆响应缺少 data.initiations 数组")
  }

  return value
    .map((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`起爆响应 initiations[${index}] 不是有效对象`)
      }
      const source = item as Record<string, unknown>
      const sequence = readRequiredNumber(source, "sequence", index)
      const delayMs = readRequiredNumber(source, "delay_ms", index)
      const x1 = readRequiredNumber(source, "x1", index)
      const y1 = readRequiredNumber(source, "y1", index)
      if (sequence < 1) {
        throw new Error(`起爆响应 initiations[${index}].sequence 必须从 1 开始`)
      }
      return {
        ...source,
        id: readInitiationId(source, index),
        sequence,
        delay_ms: delayMs,
        display_row: readOptionalNumber(source, "display_row", index),
        hole_index: readOptionalNumber(source, "hole_index", index),
        col_in_row: readOptionalNumber(source, "col_in_row", index),
        row_index: readOptionalNumber(source, "row_index", index),
        label: typeof source.label === "string" ? source.label : undefined,
        x1,
        y1,
        z1: readOptionalNumber(source, "z1", index) ?? 0,
      }
    })
}

function normalizeDetonationNetworkResponse(value: unknown): DetonationNetworkResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("起爆服务返回的响应不是有效对象")
  }
  const root = value as Record<string, unknown>
  const nested =
    root.data && typeof root.data === "object" && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root.result && typeof root.result === "object" && !Array.isArray(root.result)
        ? (root.result as Record<string, unknown>)
        : null
  const payload = nested ?? root
  const responseSucceeded = root.success === true || payload.success === true
  const responseFailed = root.success === false || payload.success === false
  const error = String(root.message ?? payload.error ?? root.error ?? "")

  if (responseFailed) {
    return {
      success: false,
      initiations: [],
      total_sequences: 0,
      total_holes: 0,
      error,
    }
  }
  if (!responseSucceeded) {
    throw new Error("起爆响应缺少 success: true 标记")
  }

  const initiations = normalizeInitiations(payload.initiations)
  const summary =
    payload.summary && typeof payload.summary === "object" && !Array.isArray(payload.summary)
      ? (payload.summary as DetonationNetworkResponse["summary"])
      : undefined

  return {
    ...(payload as unknown as Partial<DetonationNetworkResponse>),
    success: true,
    algorithm: (payload.algorithm as DetonationAlgorithm | string | undefined) ?? undefined,
    initiations,
    summary,
    total_sequences: toFiniteNumber(
      summary?.total_sequences ?? payload.total_sequences ?? payload.totalSequences,
      new Set(initiations.map((item) => item.sequence)).size
    ),
    total_holes: toFiniteNumber(
      summary?.total_initiations ?? payload.total_holes ?? payload.totalHoles,
      initiations.length
    ),
    error,
  }
}

export async function postDetonationNetwork(payload: DetonationNetworkRequest): Promise<DetonationNetworkResponse> {
  const response = await fetch(getSlopeLayoutApiUrl("/api/v1/detonation/layout"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })

  const text = await response.text()
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(text || `HTTP ${response.status}`)
  }

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}, body: ${text}`)
  }

  return normalizeDetonationNetworkResponse(data)
}
