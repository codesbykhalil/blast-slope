import * as THREE from "three"
import { PLYExporter } from "three/examples/jsm/exporters/PLYExporter"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { fetchSlopeLayoutApi, getSlopeLayoutApiUrl } from "~/utils/apiConfig"

export type OutlinePoint = [number, number, number]
export type OutlineLine = [number, number]

export interface BlastAreaOutlineLine {
  type: "upper_boundary" | "lower_boundary"
  points: OutlinePoint[]
  lines: OutlineLine[]
  color: [number, number, number]
}

export interface BlastAreaOutlineResult {
  filename: string
  upperBoundary: BlastAreaOutlineLine | null
  lowerBoundary: BlastAreaOutlineLine | null
  statistics: {
    pointCount: number
    faceCount: number
    slopeBoundaryCount: number
    boundaryVertexCount: number
  }
}

const asRecord = (value: unknown): Record<string, unknown> => (
  value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
)

const toFiniteNumber = (value: unknown, fallback = 0) => {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

const readPlyHeader = async (file: File) => {
  const text = await file.slice(0, 64 * 1024).text()
  const endHeaderIndex = text.indexOf("end_header")
  return endHeaderIndex >= 0 ? text.slice(0, endHeaderIndex + "end_header".length) : text
}

const validatePlyVertexProperties = (header: string) => {
  const vertexSection = /element\s+vertex\s+\d+([\s\S]*?)(?=element\s+|end_header)/i.exec(header)?.[1] ?? ""
  const hasCoordinates = ["x", "y", "z"].every((name) => (
    new RegExp(`property\\s+\\S+\\s+${name}\\s*$`, "im").test(vertexSection)
  ))
  if (!hasCoordinates) throw new Error("PLY 顶点头信息必须包含 x、y、z 属性")
}

const isAsciiPly = (header: string) => {
  return /^ply\s*[\r\n]+format ascii /i.test(header)
}

const parsePoint = (value: unknown): OutlinePoint | null => {
  if (!Array.isArray(value) || value.length < 3) return null
  const point = value.slice(0, 3).map(Number)
  return point.every(Number.isFinite) ? point as OutlinePoint : null
}

const parseLine = (value: unknown, pointCount: number): OutlineLine | null => {
  if (!Array.isArray(value) || value.length < 2) return null
  const start = Number(value[0])
  const end = Number(value[1])
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null
  if (start < 0 || end < 0 || start >= pointCount || end >= pointCount || start === end) return null
  return [start, end]
}

const parseColor = (value: unknown, fallback: [number, number, number]): [number, number, number] => {
  if (!Array.isArray(value) || value.length < 3) return fallback
  const color = value.slice(0, 3).map(Number)
  if (!color.every(Number.isFinite)) return fallback
  const scale = Math.max(...color) > 1 ? 255 : 1
  return color.map((channel) => Math.max(0, Math.min(1, channel / scale))) as [number, number, number]
}

function parseSlopeBoundary(value: unknown): BlastAreaOutlineLine | null {
  const record = asRecord(value)
  const type = String(record.type ?? "")
  if (type !== "upper_boundary" && type !== "lower_boundary") return null

  const rawPoints = Array.isArray(record.points) ? record.points.map(parsePoint) : []
  if (rawPoints.some((point) => point === null)) return null
  const points = rawPoints as OutlinePoint[]
  const lines = Array.isArray(record.lines)
    ? record.lines
      .map((line) => parseLine(line, points.length))
      .filter((line): line is OutlineLine => line !== null)
    : []
  if (lines.length === 0) return null

  return {
    type,
    points,
    lines,
    color: parseColor(record.color, type === "upper_boundary" ? [1, 0.5, 0] : [0, 0.8, 1]),
  }
}

export async function prepareAsciiPly(file: File): Promise<File> {
  const header = await readPlyHeader(file)
  validatePlyVertexProperties(header)
  if (isAsciiPly(header)) return file

  const geometry = new PLYLoader().parse(await file.arrayBuffer())
  const material = geometry.getIndex()
    ? new THREE.MeshBasicMaterial()
    : new THREE.PointsMaterial({ size: 1 })
  const object = geometry.getIndex()
    ? new THREE.Mesh(geometry, material)
    : new THREE.Points(geometry, material)
  object.updateMatrixWorld(true)

  try {
    const exported = new PLYExporter().parse(object, () => undefined, { binary: false })
    if (typeof exported !== "string") throw new Error("无法转换为 ASCII PLY")
    const filename = file.name.replace(/\.[^.]+$/, "") + ".ply"
    return new File([exported], filename, {
      type: "application/octet-stream",
      lastModified: file.lastModified,
    })
  } finally {
    geometry.dispose()
    material.dispose()
  }
}

export async function fetchOutlineSourceFile(url: string, filename: string, signal?: AbortSignal): Promise<File> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`无法获取剖切模型: HTTP ${response.status}`)
  const blob = await response.blob()
  return new File([blob], filename, {
    type: blob.type || "application/octet-stream",
  })
}

export async function extractBlastAreaOutline(file: File, signal?: AbortSignal): Promise<BlastAreaOutlineResult> {
  const formData = new FormData()
  formData.append("ply_file", file, file.name)
  const response = await fetchSlopeLayoutApi(getSlopeLayoutApiUrl("/api/v1/blast-area-planning/outline"), {
    method: "POST",
    body: formData,
    signal,
  })
  const text = await response.text()
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new Error(text || `HTTP ${response.status}`)
  }
  const root = asRecord(body)
  if (!response.ok || root.success !== true) {
    throw new Error(String(root.message ?? root.error_code ?? `HTTP ${response.status}`))
  }

  const data = asRecord(root.data)
  const outline = asRecord(data.outline)
  const slopeLines = Array.isArray(outline.slope_boundary_lines)
    ? outline.slope_boundary_lines.map(parseSlopeBoundary).filter((line): line is BlastAreaOutlineLine => line !== null)
    : []
  const statistics = asRecord(outline.statistics)
  return {
    filename: String(data.filename ?? file.name),
    upperBoundary: slopeLines.find((line) => line.type === "upper_boundary") ?? null,
    lowerBoundary: slopeLines.find((line) => line.type === "lower_boundary") ?? null,
    statistics: {
      pointCount: toFiniteNumber(statistics.point_count),
      faceCount: toFiniteNumber(statistics.face_count),
      slopeBoundaryCount: toFiniteNumber(statistics.slope_boundary_count),
      boundaryVertexCount: toFiniteNumber(statistics.boundary_vertex_count),
    },
  }
}
