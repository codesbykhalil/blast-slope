import { useNetworkStore } from "~/store/networkStore"
import { usePanelStore } from "~/store/panelStore"
import eventBus from "~/utils/eventBus"

interface Point3D {
  x: number
  y: number
  z: number
}

interface ExportHole {
  index: number
  collar: Point3D
  bottom: Point3D
  depth: number
  chargeAmount?: number
  rowIndex?: number
  displayRow?: number
  colInRow?: number
  sequence?: number
  delayMs?: number
}

interface InitiationInfo {
  sequence: number
  delayMs: number
}

const numberOr = (value: unknown, fallback = 0) => {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

const coordinateKey = (x: number, y: number) => `${x.toFixed(2)},${y.toFixed(2)}`
const formatNumber = (value: number | undefined, digits = 3) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : ""

function getExportHoles(): ExportHole[] {
  const saved = localStorage.getItem("slope-auto-holes")
  if (!saved) throw new Error("未找到一键布孔数据，请先完成布孔")

  let parsed: unknown
  try {
    parsed = JSON.parse(saved)
  } catch {
    throw new Error("炮孔数据格式无效，请重新执行一键布孔")
  }

  const rawHoles = (parsed as { holes?: unknown })?.holes
  if (!Array.isArray(rawHoles) || rawHoles.length === 0) {
    throw new Error("炮孔数据为空，请先完成一键布孔")
  }

  const initiationByCoordinate = new Map<string, InitiationInfo>()
  useNetworkStore.getState().initiations.forEach((initiation) => {
    const sequence = numberOr(initiation.sequence, 0)
    if (sequence < 1) return
    initiationByCoordinate.set(coordinateKey(numberOr(initiation.x1), numberOr(initiation.y1)), {
      sequence,
      delayMs: numberOr(initiation.delay_ms),
    })
  })

  return rawHoles.map((raw, position) => {
    const hole = raw as Record<string, unknown>
    const rawCollar = (hole.collar ?? {}) as Record<string, unknown>
    const rawBottom = (hole.bottom ?? {}) as Record<string, unknown>
    const collar = {
      x: numberOr(rawCollar.x ?? hole.x1 ?? hole.x),
      y: numberOr(rawCollar.y ?? hole.y1 ?? hole.y),
      z: numberOr(rawCollar.z ?? hole.z1 ?? hole.z),
    }
    const bottom = {
      x: numberOr(rawBottom.x ?? hole.x2, collar.x),
      y: numberOr(rawBottom.y ?? hole.y2, collar.y),
      z: numberOr(rawBottom.z ?? hole.z2, collar.z),
    }
    const dx = bottom.x - collar.x
    const dy = bottom.y - collar.y
    const dz = bottom.z - collar.z
    const computedDepth = Math.sqrt(dx * dx + dy * dy + dz * dz)
    const matchedInitiation = initiationByCoordinate.get(coordinateKey(collar.x, collar.y))

    return {
      index: numberOr(hole.index, position + 1),
      collar,
      bottom,
      depth: numberOr(hole.height, computedDepth),
      chargeAmount: Number.isFinite(Number(hole.chargeAmount)) ? Number(hole.chargeAmount) : undefined,
      rowIndex: Number.isFinite(Number(hole.rowIndex)) ? Number(hole.rowIndex) : undefined,
      displayRow: Number.isFinite(Number(hole.displayRow)) ? Number(hole.displayRow) : undefined,
      colInRow: Number.isFinite(Number(hole.colInRow)) ? Number(hole.colInRow) : undefined,
      sequence: matchedInitiation?.sequence,
      delayMs: matchedInitiation?.delayMs,
    }
  }).sort((a, b) => a.index - b.index)
}

function makeFileDate() {
  const now = new Date()
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** 导出与一键布孔表一致的炮孔坐标、孔深和装药量，并附带起爆顺序。 */
export async function exportHoleInfoToExcel(): Promise<void> {
  const holes = getExportHoles()
  const XLSX = await import("xlsx")
  const holeRows = holes.map((hole) => ({
    "序号": hole.index,
    "排号": hole.displayRow ?? hole.rowIndex ?? "",
    "排内孔号": hole.colInRow ?? "",
    "孔口 X/m": formatNumber(hole.collar.x),
    "孔口 Y/m": formatNumber(hole.collar.y),
    "孔口 Z/m": formatNumber(hole.collar.z),
    "孔底 X/m": formatNumber(hole.bottom.x),
    "孔底 Y/m": formatNumber(hole.bottom.y),
    "孔底 Z/m": formatNumber(hole.bottom.z),
    "孔深/m": formatNumber(hole.depth),
    "装药量/kg": hole.chargeAmount === undefined ? "" : formatNumber(hole.chargeAmount / 1000),
    "起爆段": hole.sequence ?? "",
    "延期时间/ms": hole.delayMs ?? "",
  }))
  const sequenceRows = Array.from(
    holes.reduce((groups, hole) => {
      if (!hole.sequence) return groups
      const group = groups.get(hole.sequence) ?? { sequence: hole.sequence, delayMs: hole.delayMs, holeIndexes: [] as number[] }
      group.holeIndexes.push(hole.index)
      groups.set(hole.sequence, group)
      return groups
    }, new Map<number, { sequence: number; delayMs?: number; holeIndexes: number[] }>()).values()
  )
    .sort((a, b) => a.sequence - b.sequence)
    .map((group) => ({
      "起爆段": group.sequence,
      "延期时间/ms": group.delayMs ?? "",
      "炮孔数": group.holeIndexes.length,
      "炮孔序号": group.holeIndexes.join("、"),
    }))

  const workbook = XLSX.utils.book_new()
  const holeSheet = XLSX.utils.json_to_sheet(holeRows)
  holeSheet["!cols"] = [
    { wch: 8 }, { wch: 8 }, { wch: 10 },
    { wch: 14 }, { wch: 14 }, { wch: 14 },
    { wch: 14 }, { wch: 14 }, { wch: 14 },
    { wch: 12 }, { wch: 13 }, { wch: 10 }, { wch: 14 },
  ]
  XLSX.utils.book_append_sheet(workbook, holeSheet, "炮孔信息")
  if (sequenceRows.length > 0) {
    const sequenceSheet = XLSX.utils.json_to_sheet(sequenceRows)
    sequenceSheet["!cols"] = [{ wch: 10 }, { wch: 14 }, { wch: 10 }, { wch: 36 }]
    XLSX.utils.book_append_sheet(workbook, sequenceSheet, "起爆顺序")
  }
  XLSX.writeFile(workbook, `炮孔信息与起爆顺序-${makeFileDate()}.xlsx`)
}

const waitForPaint = () => new Promise<void>((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve))
})

function capture2DCanvas() {
  const canvas = document.querySelector("canvas[aria-label]") as HTMLCanvasElement | null
  if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
    throw new Error("未找到可导出的二维布孔画布，请先完成布孔")
  }
  return canvas.toDataURL("image/png")
}

/** 导出 Word 图文文档：仅保留原始布孔画布和起爆顺序画布两张截图。 */
export async function exportHoleLayoutAndSequenceToWord(): Promise<void> {
  getExportHoles()
  const panelStore = usePanelStore.getState()
  const previousOrderChartVisible = panelStore.networkOrderChart
  eventBus.emit("switchTo2DView")

  try {
    panelStore.setNetworkOrderChart(false)
    await waitForPaint()
    const holeLayoutImage = capture2DCanvas()

    panelStore.setNetworkOrderChart(true)
    await waitForPaint()
    const orderImage = capture2DCanvas()

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      @page{size:A4;margin:1.5cm}body{margin:0;padding:0}
      img{display:block;width:14cm;height:12.27cm;margin:0 auto 12pt auto}
      </style></head><body><img src="${holeLayoutImage}" width="529" height="464" style="width:14cm;height:12.27cm;mso-width-source:userset;mso-height-source:userset" /><img src="${orderImage}" width="529" height="464" style="width:14cm;height:12.27cm;mso-width-source:userset;mso-height-source:userset" /></body></html>`
    triggerDownload(
      new Blob(["\ufeff", html], { type: "application/msword" }),
      `炮孔布置与起爆顺序图-${makeFileDate()}.doc`
    )
  } finally {
    usePanelStore.getState().setNetworkOrderChart(previousOrderChartVisible)
  }
}
