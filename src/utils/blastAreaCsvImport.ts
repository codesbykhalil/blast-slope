import { polygon } from "@turf/helpers"
import kinks from "@turf/kinks"
import Papa from "papaparse"

export interface BlastAreaCsvPoint {
  x: number
  y: number
  z: 0
}

type CsvRow = Record<string, unknown>

const NUMBER_PATTERN = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/

function rejectWithMessage(message: string): Promise<never> {
  return Promise.reject(new Error(message))
}

function normalizeCell(value: unknown): string {
  return String(value ?? "").trim()
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
}

function findCoordinateColumn(rows: CsvRow[], axis: "x" | "y"): string {
  const headers = Array.from(
    new Set(rows.flatMap((row) => Object.keys(row)))
  )
  const matchedHeader = headers.find((header) => {
    const normalized = normalizeHeader(header)
    return (
      normalized === axis ||
      normalized === `${axis}(m)` ||
      normalized === `${axis}m`
    )
  })

  if (!matchedHeader) {
    throw new Error(`CSV格式错误：缺少${axis.toUpperCase()}或${axis.toUpperCase()}(m)列。`)
  }

  return matchedHeader
}

function assertNumericCell(value: unknown, columnName: string, rowIndex: number): number {
  const normalized = normalizeCell(value)

  if (!normalized) {
    throw new Error(`CSV格式错误：第${rowIndex}行${columnName}为空。`)
  }

  if (!NUMBER_PATTERN.test(normalized)) {
    throw new Error(`CSV格式错误：第${rowIndex}行${columnName}包含非数字内容。`)
  }

  const numericValue = Number(normalized)
  if (!Number.isFinite(numericValue)) {
    throw new Error(`CSV格式错误：第${rowIndex}行${columnName}不是有效数字。`)
  }

  return numericValue
}

function isClockwise(points: BlastAreaCsvPoint[]): boolean {
  let sum = 0
  for (let i = 0; i < points.length - 1; i += 1) {
    const current = points[i]
    const next = points[i + 1]
    sum += current.x * next.y - next.x * current.y
  }
  return sum < 0
}

function parseCsvFile(file: File): Promise<CsvRow[]> {
  return new Promise((resolve, reject) => {
    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: "greedy",
      dynamicTyping: false,
      complete: (results) => {
        if (results.errors.length > 0) {
          const firstError = results.errors[0]
          reject(new Error(`CSV解析失败：${firstError.message}`))
          return
        }
        resolve(results.data)
      },
      error: (error) => {
        reject(new Error(`CSV读取失败：${error.message}`))
      },
    })
  })
}

function validateAndNormalizeRows(rows: CsvRow[]): BlastAreaCsvPoint[] {
  if (!rows.length) {
    throw new Error("CSV格式错误：文件没有可解析的数据行。")
  }

  const xColumn = findCoordinateColumn(rows, "x")
  const yColumn = findCoordinateColumn(rows, "y")

  const points = rows.map((row, index) => {
    const rowIndex = index + 2
    return {
      x: assertNumericCell(row[xColumn], xColumn, rowIndex),
      y: assertNumericCell(row[yColumn], yColumn, rowIndex),
      z: 0 as const,
    }
  })

  if (points.length < 5) {
    throw new Error("CSV点数错误：解析后的有效点数量必须不少于5个。")
  }

  const firstPoint = points[0]
  const lastPoint = points[points.length - 1]
  if (firstPoint.x !== lastPoint.x || firstPoint.y !== lastPoint.y) {
    throw new Error("CSV闭合错误：首尾点的X、Y坐标必须严格相等。")
  }

  const turfPolygon = polygon([points.map((point) => [point.x, point.y])])
  const kinkPoints = kinks(turfPolygon)
  if (kinkPoints.features.length > 0) {
    throw new Error("CSV拓扑错误：多边形存在自交，请检查点序。")
  }

  if (!isClockwise(points)) {
    throw new Error("CSV方向错误：多边形点序必须为顺时针方向。")
  }

  return points
}

export async function parseValidateAndSubmit(file: File): Promise<BlastAreaCsvPoint[]> {
  if (!file) {
    return rejectWithMessage("CSV导入失败：未选择文件。")
  }

  const rows = await parseCsvFile(file)
  return validateAndNormalizeRows(rows)
}

export function parseValidateBlastAreaCsvRows(rows: CsvRow[]): BlastAreaCsvPoint[] {
  return validateAndNormalizeRows(rows)
}
