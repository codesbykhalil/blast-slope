import { getSlopeLayoutApiUrl } from "~/utils/apiConfig"

export interface ModelCutPoint {
  x: number
  y: number
  z: number
}

export interface ModelCutBounds {
  min: [number, number, number]
  max: [number, number, number]
}

export interface ModelCutProjection {
  enabled: boolean
  mode: string
  units: string
}

export interface ModelCutUploadData {
  cloudId: string
  filename: string
  pointCount: number
  sampleCount: number
  bounds: ModelCutBounds | null
  projection: ModelCutProjection
  sample: ModelCutPoint[]
}

export interface ModelCutResult {
  resultId: string
  modelUrl: string
  downloadUrl: string
  method: string
  vertexCount: number
  faceCount: number
  clippedCount: number
  boundaryCount: number
}

export interface ModelCutUploadOptions {
  projectEnabled: boolean
  sourceEpsg?: number
  axisOrder?: "lonlat" | "latlon"
  targetMode?: "local_aeqd" | "epsg"
  targetEpsg?: number
}

export interface ModelCutRequest {
  cloudId: string
  blastPoints: ModelCutPoint[]
  alphaScale: number
  smoothIterations: number
  maxEdgeFactor: number
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function toFiniteNumber(value: unknown, fallback = 0) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function parsePoint(value: unknown): ModelCutPoint | null {
  if (!Array.isArray(value) || value.length < 3) return null
  const x = Number(value[0])
  const y = Number(value[1])
  const z = Number(value[2])
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) ? { x, y, z } : null
}

function parseBounds(value: unknown): ModelCutBounds | null {
  const record = asRecord(value)
  const min = parsePoint(record.min)
  const max = parsePoint(record.max)
  if (!min || !max) return null
  return {
    min: [min.x, min.y, min.z],
    max: [max.x, max.y, max.z],
  }
}

async function parseResponse(response: Response) {
  const text = await response.text()
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new Error(text || `HTTP ${response.status}`)
  }

  const root = asRecord(body)
  if (!response.ok || root.success !== true) {
    throw new Error(String(root.message ?? root.detail ?? root.error_code ?? `HTTP ${response.status}`))
  }
  return root
}

export function resolveModelCutUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path
  return getSlopeLayoutApiUrl(path)
}

export async function uploadModelForCut(
  file: File,
  options: ModelCutUploadOptions,
  signal?: AbortSignal
): Promise<ModelCutUploadData> {
  const formData = new FormData()
  formData.append("cloud", file)
  formData.append("project_enabled", String(options.projectEnabled))
  formData.append("source_epsg", String(options.sourceEpsg ?? 4490))
  formData.append("axis_order", options.axisOrder ?? "lonlat")
  formData.append("target_mode", options.targetMode ?? "local_aeqd")
  if (options.targetMode === "epsg" && options.targetEpsg) {
    formData.append("target_epsg", String(options.targetEpsg))
  }

  const response = await fetch(getSlopeLayoutApiUrl("/api/v1/model-cut/upload"), {
    method: "POST",
    body: formData,
    signal,
  })
  const root = await parseResponse(response)
  const data = asRecord(root.data)
  const cloudId = String(data.cloud_id ?? "")
  if (!cloudId) throw new Error("模型上传响应缺少 cloud_id")

  const projection = asRecord(data.projection)
  return {
    cloudId,
    filename: String(data.filename ?? file.name),
    pointCount: toFiniteNumber(data.point_count),
    sampleCount: toFiniteNumber(data.sample_count),
    bounds: parseBounds(data.bounds),
    projection: {
      enabled: projection.enabled === true,
      mode: String(projection.mode ?? "none"),
      units: String(projection.units ?? "input"),
    },
    sample: Array.isArray(data.sample)
      ? data.sample.map(parsePoint).filter((point): point is ModelCutPoint => point !== null)
      : [],
  }
}

export async function cutModel(
  request: ModelCutRequest,
  signal?: AbortSignal
): Promise<ModelCutResult> {
  const response = await fetch(getSlopeLayoutApiUrl("/api/v1/model-cut/cut"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cloud_id: request.cloudId,
      blast_points: request.blastPoints.map((point) => [point.x, point.y, point.z]),
      alpha_scale: request.alphaScale,
      smooth_iterations: request.smoothIterations,
      max_edge_factor: request.maxEdgeFactor,
    }),
    signal,
  })
  const root = await parseResponse(response)
  const data = asRecord(root.data)
  const resultId = String(data.result_id ?? "")
  const modelPath = String(data.model_url ?? "")
  const downloadPath = String(data.download_url ?? modelPath)
  if (!resultId || !modelPath) throw new Error("模型刨切响应缺少结果地址")

  return {
    resultId,
    modelUrl: resolveModelCutUrl(modelPath),
    downloadUrl: resolveModelCutUrl(downloadPath),
    method: String(data.method ?? ""),
    vertexCount: toFiniteNumber(data.vertex_count),
    faceCount: toFiniteNumber(data.face_count),
    clippedCount: toFiniteNumber(data.clipped_count),
    boundaryCount: toFiniteNumber(data.boundary_count),
  }
}
