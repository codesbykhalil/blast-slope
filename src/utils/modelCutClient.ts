import { fetchSlopeLayoutApi, getSlopeLayoutApiUrl } from "~/utils/apiConfig"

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

export type ModelCutCoordinate = [number, number, number]
export type ModelCutLineIndex = [number, number]
export type ModelCutColor = [number, number, number]

export interface ModelCutLineGroup {
  type: string
  points: ModelCutCoordinate[]
  lines: ModelCutLineIndex[]
  color: ModelCutColor
}

export interface ModelCutOutlineStatistics {
  pointCount: number
  faceCount: number
  meshBoundaryCount: number
  slopeBoundaryCount: number
  boundaryVertexCount: number
}

export interface ModelCutOutline {
  meshBoundaryLines: ModelCutLineGroup[]
  slopeBoundaryLines: ModelCutLineGroup[]
  statistics: ModelCutOutlineStatistics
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
  outline: ModelCutOutline | null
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

function parseCoordinate(value: unknown): ModelCutCoordinate | null {
  const point = parsePoint(value)
  return point ? [point.x, point.y, point.z] : null
}

function parseLineIndex(value: unknown, pointCount: number): ModelCutLineIndex | null {
  if (!Array.isArray(value) || value.length < 2) return null
  const start = Number(value[0])
  const end = Number(value[1])
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null
  if (start < 0 || end < 0 || start >= pointCount || end >= pointCount || start === end) return null
  return [start, end]
}

function parseColor(value: unknown, fallback: ModelCutColor): ModelCutColor {
  if (!Array.isArray(value) || value.length < 3) return fallback
  const color = value.slice(0, 3).map((channel) => Number(channel))
  if (!color.every(Number.isFinite)) return fallback
  const scale = Math.max(...color) > 1 ? 255 : 1
  return [
    Math.max(0, Math.min(1, color[0] / scale)),
    Math.max(0, Math.min(1, color[1] / scale)),
    Math.max(0, Math.min(1, color[2] / scale)),
  ]
}

function parseLineGroup(value: unknown): ModelCutLineGroup | null {
  const record = asRecord(value)
  const parsedPoints = Array.isArray(record.points) ? record.points.map(parseCoordinate) : []
  if (parsedPoints.some((point) => point === null)) return null
  const points = parsedPoints as ModelCutCoordinate[]
  if (points.length < 2) return null

  const lines = Array.isArray(record.lines)
    ? record.lines
        .map((line) => parseLineIndex(line, points.length))
        .filter((line): line is ModelCutLineIndex => line !== null)
    : []
  if (lines.length === 0) return null

  const type = String(record.type ?? "")
  const fallbackColor: ModelCutColor =
    type === "upper_boundary" ? [1, 0.5, 0] :
    type === "lower_boundary" ? [0, 0.8, 1] :
    [1, 0, 0]
  return {
    type,
    points,
    lines,
    color: parseColor(record.color, fallbackColor),
  }
}

function parseOutline(value: unknown): ModelCutOutline | null {
  const record = asRecord(value)
  const meshBoundaryLines = Array.isArray(record.mesh_boundary_lines)
    ? record.mesh_boundary_lines
        .map(parseLineGroup)
        .filter((group): group is ModelCutLineGroup => group !== null)
    : []
  const slopeBoundaryLines = Array.isArray(record.slope_boundary_lines)
    ? record.slope_boundary_lines
        .map(parseLineGroup)
        .filter((group): group is ModelCutLineGroup => group !== null)
    : []
  if (meshBoundaryLines.length === 0 && slopeBoundaryLines.length === 0) return null

  const statistics = asRecord(record.statistics)
  return {
    meshBoundaryLines,
    slopeBoundaryLines,
    statistics: {
      pointCount: toFiniteNumber(statistics.point_count),
      faceCount: toFiniteNumber(statistics.face_count),
      meshBoundaryCount: toFiniteNumber(statistics.mesh_boundary_count),
      slopeBoundaryCount: toFiniteNumber(statistics.slope_boundary_count),
      boundaryVertexCount: toFiniteNumber(statistics.boundary_vertex_count),
    },
  }
}

function colorToHex(color: ModelCutColor) {
  return `#${color
    .map((channel) => Math.round(channel * 255).toString(16).padStart(2, "0"))
    .join("")}`
}

function getCoordinateBounds(points: ModelCutCoordinate[]) {
  const min: ModelCutCoordinate = [Infinity, Infinity, Infinity]
  const max: ModelCutCoordinate = [-Infinity, -Infinity, -Infinity]
  points.forEach((point) => {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], point[axis])
      max[axis] = Math.max(max[axis], point[axis])
    }
  })
  return {
    min,
    max,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as ModelCutCoordinate,
  }
}

function haveSamePointSet(first: ModelCutCoordinate[], second: ModelCutCoordinate[]) {
  if (first.length !== second.length) return false
  const key = (point: ModelCutCoordinate) => point.map((value) => value.toFixed(6)).join(",")
  const firstKeys = new Set(first.map(key))
  return firstKeys.size === new Set(second.map(key)).size && second.every((point) => firstKeys.has(key(point)))
}

function debugModelCutOutline(
  resultId: string,
  rawOutline: unknown,
  outline: ModelCutOutline | null
) {
  const raw = asRecord(rawOutline)
  const rawMeshGroups = Array.isArray(raw.mesh_boundary_lines) ? raw.mesh_boundary_lines : []
  const rawSlopeGroups = Array.isArray(raw.slope_boundary_lines) ? raw.slope_boundary_lines : []
  const groups = outline
    ? [...outline.meshBoundaryLines, ...outline.slopeBoundaryLines]
    : []

  console.groupCollapsed(`[ModelCutOutline] ${resultId || "unknown result"}`)
  console.info("Raw outline response", {
    returned: Object.keys(raw).length > 0,
    keys: Object.keys(raw),
    meshBoundaryGroupCount: rawMeshGroups.length,
    slopeBoundaryGroupCount: rawSlopeGroups.length,
  })

  if (!outline) {
    console.warn("No valid outline groups were parsed from the response")
    console.groupEnd()
    return
  }

  console.info("Outline statistics", outline.statistics)
  console.table(groups.map((group) => {
    const bounds = getCoordinateBounds(group.points)
    return {
      type: group.type || "mesh_boundary",
      color: colorToHex(group.color),
      pointCount: group.points.length,
      segmentCount: group.lines.length,
      min: bounds.min.join(", "),
      max: bounds.max.join(", "),
      size: bounds.size.join(", "),
    }
  }))

  groups.forEach((group) => {
    console.groupCollapsed(`Line group: ${group.type || "mesh_boundary"}`)
    console.info("Color", { rgb: group.color, hex: colorToHex(group.color) })
    console.info("Bounds", getCoordinateBounds(group.points))
    console.info("First 5 points", group.points.slice(0, 5))
    console.info("First 5 line indices", group.lines.slice(0, 5))
    console.groupEnd()
  })

  const upperGroups = outline.slopeBoundaryLines.filter((group) => group.type === "upper_boundary")
  const lowerGroups = outline.slopeBoundaryLines.filter((group) => group.type === "lower_boundary")
  if (upperGroups.length === 0) console.warn("upper_boundary (slope crest) was not returned or was invalid")
  if (lowerGroups.length === 0) console.warn("lower_boundary (slope toe) was not returned or was invalid")

  upperGroups.concat(lowerGroups).forEach((slopeGroup) => {
    if (outline.meshBoundaryLines.some((meshGroup) => haveSamePointSet(slopeGroup.points, meshGroup.points))) {
      console.warn(`${slopeGroup.type} has the same coordinate set as a mesh boundary group`)
    }
  })
  upperGroups.forEach((upperGroup) => {
    if (lowerGroups.some((lowerGroup) => haveSamePointSet(upperGroup.points, lowerGroup.points))) {
      console.warn("upper_boundary and lower_boundary have the same coordinate set")
    }
  })
  console.groupEnd()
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

export function resolveModelCutUrl(path: string, responseUrl?: string) {
  if (/^https?:\/\//i.test(path)) return path
  if (responseUrl) {
    const origin = new URL(responseUrl).origin
    const cleanPath = path.startsWith("/") ? path : `/${path}`
    return `${origin}${cleanPath}`
  }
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

  const response = await fetchSlopeLayoutApi(getSlopeLayoutApiUrl("/api/v1/model-cut/upload"), {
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
  const response = await fetchSlopeLayoutApi(getSlopeLayoutApiUrl("/api/v1/model-cut/cut"), {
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
  const outline = parseOutline(data.outline)
  debugModelCutOutline(resultId, data.outline, outline)

  return {
    resultId,
    modelUrl: resolveModelCutUrl(modelPath, response.url),
    downloadUrl: resolveModelCutUrl(downloadPath, response.url),
    method: String(data.method ?? ""),
    vertexCount: toFiniteNumber(data.vertex_count),
    faceCount: toFiniteNumber(data.face_count),
    clippedCount: toFiniteNumber(data.clipped_count),
    boundaryCount: toFiniteNumber(data.boundary_count),
    outline,
  }
}
