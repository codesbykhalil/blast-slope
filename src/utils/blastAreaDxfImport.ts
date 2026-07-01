import { polygon } from "@turf/helpers"
import kinks from "@turf/kinks"
import type { ManualBoundaryPoint } from "~/api/blastArea"

type DxfPair = {
  code: string
  value: string
}

type DxfPoint = {
  x: number
  y: number
  z: number
}

const EPS = 1e-6

function rejectWithMessage(message: string): Promise<never> {
  return Promise.reject(new Error(message))
}

function isClosePoint(a: DxfPoint, b: DxfPoint): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= EPS
}

function assertClosed(points: DxfPoint[]): DxfPoint[] {
  if (points.length < 3) {
    throw new Error("DXF点数错误：有效边界点数量必须不少于3个。")
  }

  const first = points[0]
  const last = points[points.length - 1]
  return isClosePoint(first, last) ? points : [...points, { ...first }]
}

function isClockwise(points: DxfPoint[]): boolean {
  let sum = 0
  for (let i = 0; i < points.length - 1; i += 1) {
    const current = points[i]
    const next = points[i + 1]
    sum += current.x * next.y - next.x * current.y
  }
  return sum < 0
}

function validatePolygon(points: DxfPoint[]): DxfPoint[] {
  const closed = assertClosed(points)
  const turfPolygon = polygon([closed.map((point) => [point.x, point.y])])
  const kinkPoints = kinks(turfPolygon)

  if (kinkPoints.features.length > 0) {
    throw new Error("DXF拓扑错误：多边形存在自交，请检查CAD轮廓。")
  }

  return isClockwise(closed) ? closed : [...closed].reverse()
}

function parseDxfPairs(text: string): DxfPair[] {
  const lines = text.replace(/\r/g, "").split("\n")
  const pairs: DxfPair[] = []

  for (let i = 0; i < lines.length - 1; i += 2) {
    pairs.push({
      code: lines[i].trim(),
      value: lines[i + 1].trim(),
    })
  }

  return pairs
}

function findEntitiesSection(pairs: DxfPair[]): DxfPair[] {
  let start = -1

  for (let i = 0; i < pairs.length - 1; i += 1) {
    if (pairs[i].code === "0" && pairs[i].value === "SECTION") {
      const next = pairs[i + 1]
      if (next?.code === "2" && next.value === "ENTITIES") {
        start = i + 2
        break
      }
    }
  }

  if (start === -1) {
    throw new Error("DXF格式错误：未找到ENTITIES段。")
  }

  for (let i = start; i < pairs.length; i += 1) {
    if (pairs[i].code === "0" && pairs[i].value === "ENDSEC") {
      return pairs.slice(start, i)
    }
  }

  return pairs.slice(start)
}

function splitEntities(entityPairs: DxfPair[]): Array<{ type: string; pairs: DxfPair[] }> {
  const entities: Array<{ type: string; pairs: DxfPair[] }> = []
  let current: { type: string; pairs: DxfPair[] } | null = null

  entityPairs.forEach((pair) => {
    if (pair.code === "0") {
      if (current) entities.push(current)
      current = { type: pair.value, pairs: [] }
      return
    }

    current?.pairs.push(pair)
  })

  if (current) entities.push(current)
  return entities
}

function readNumber(value: string): number {
  const num = Number(value)
  return Number.isFinite(num) ? num : 0
}

function parseLwPolyline(pairs: DxfPair[]): { points: DxfPoint[]; closed: boolean } {
  const points: DxfPoint[] = []
  let pendingX: number | null = null
  let closed = false

  pairs.forEach((pair) => {
    if (pair.code === "70") {
      closed = (readNumber(pair.value) & 1) === 1
      return
    }

    if (pair.code === "10") {
      pendingX = readNumber(pair.value)
      return
    }

    if (pair.code === "20" && pendingX !== null) {
      points.push({
        x: pendingX,
        y: readNumber(pair.value),
        z: 0,
      })
      pendingX = null
    }
  })

  return { points, closed }
}

function parsePolylineEntities(entities: Array<{ type: string; pairs: DxfPair[] }>): DxfPoint[][] {
  const results: DxfPoint[][] = []

  for (let i = 0; i < entities.length; i += 1) {
    const entity = entities[i]
    if (entity.type !== "POLYLINE") continue

    const points: DxfPoint[] = []
    let closed = false
    const flagPair = entity.pairs.find((pair) => pair.code === "70")
    if (flagPair) {
      closed = (readNumber(flagPair.value) & 1) === 1
    }

    for (let j = i + 1; j < entities.length; j += 1) {
      const child = entities[j]
      if (child.type === "SEQEND") {
        i = j
        break
      }
      if (child.type !== "VERTEX") continue

      const x = readNumber(child.pairs.find((pair) => pair.code === "10")?.value || "0")
      const y = readNumber(child.pairs.find((pair) => pair.code === "20")?.value || "0")
      const z = readNumber(child.pairs.find((pair) => pair.code === "30")?.value || "0")
      points.push({ x, y, z })
    }

    if (closed || (points.length > 2 && isClosePoint(points[0], points[points.length - 1]))) {
      results.push(points)
    }
  }

  return results
}

function polygonArea(points: DxfPoint[]): number {
  const closed = assertClosed(points)
  let area = 0
  for (let i = 0; i < closed.length - 1; i += 1) {
    area += closed[i].x * closed[i + 1].y - closed[i + 1].x * closed[i].y
  }
  return Math.abs(area / 2)
}

function toManualBoundaryPoints(points: DxfPoint[]): ManualBoundaryPoint[] {
  const uniquePoints = isClosePoint(points[0], points[points.length - 1])
    ? points.slice(0, -1)
    : points

  return uniquePoints.map((point, index) => ({
    id: index + 1,
    x: point.x,
    y: point.y,
    z: point.z,
    boundaryType: "VARIABLE",
  }))
}

async function readDxfText(file: File): Promise<string> {
  return file.text()
}

export async function parseDxfBoundaryFile(file: File): Promise<ManualBoundaryPoint[]> {
  if (!file) {
    return rejectWithMessage("DXF导入失败：未选择文件。")
  }

  const extension = file.name.split(".").pop()?.toLowerCase()
  if (extension === "dwg") {
    throw new Error("当前前端仅支持ASCII DXF解析，DWG为二进制格式，请先另存为DXF后导入。")
  }
  if (extension !== "dxf") {
    throw new Error("CAD导入失败：请选择DXF文件。")
  }

  const text = await readDxfText(file)
  if (!text.includes("ENTITIES")) {
    throw new Error("DXF格式错误：当前仅支持ASCII DXF文件，请检查文件格式。")
  }

  const pairs = parseDxfPairs(text)
  const entities = splitEntities(findEntitiesSection(pairs))
  const candidates: DxfPoint[][] = []

  entities.forEach((entity) => {
    if (entity.type !== "LWPOLYLINE") return
    const parsed = parseLwPolyline(entity.pairs)
    if (parsed.closed || (parsed.points.length > 2 && isClosePoint(parsed.points[0], parsed.points[parsed.points.length - 1]))) {
      candidates.push(parsed.points)
    }
  })

  candidates.push(...parsePolylineEntities(entities))

  if (!candidates.length) {
    throw new Error("DXF解析失败：未找到闭合多段线，请确认CAD中存在闭合LWPOLYLINE或POLYLINE。")
  }

  const largest = [...candidates].sort((a, b) => polygonArea(b) - polygonArea(a))[0]
  return toManualBoundaryPoints(validatePolygon(largest))
}
