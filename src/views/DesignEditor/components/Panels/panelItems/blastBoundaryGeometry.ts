export type ScreenSeg = { x1: number; y1: number; x2: number; y2: number }

/**
 * 在折线链上取弧长中点及该点单位法向（画布 CSS 像素，Y 向下）。
 */
export function midpointOnPolylineChain(
  cache: ScreenSeg[],
  microsOrdered: number[]
): { mx: number; my: number; nx: number; ny: number } {
  const lens: number[] = []
  let total = 0
  for (const mi of microsOrdered) {
    const s = cache[mi]
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
    lens.push(len)
    total += len
  }
  if (total < 1e-6) {
    const s = cache[microsOrdered[0]]
    return { mx: s.x1, my: s.y1, nx: 0, ny: -1 }
  }
  const half = total / 2
  let acc = 0
  for (let i = 0; i < microsOrdered.length; i++) {
    const len = lens[i]
    const s = cache[microsOrdered[i]]
    const dx = s.x2 - s.x1
    const dy = s.y2 - s.y1
    if (acc + len >= half) {
      const t = len > 1e-6 ? (half - acc) / len : 0
      const mx = s.x1 + t * dx
      const my = s.y1 + t * dy
      const vlen = Math.hypot(dx, dy) || 1
      const tx = dx / vlen
      const ty = dy / vlen
      return { mx, my, nx: -ty, ny: tx }
    }
    acc += len
  }
  const s = cache[microsOrdered[microsOrdered.length - 1]]
  return { mx: s.x2, my: s.y2, nx: 0, ny: -1 }
}

/** 由切向法向（画布坐标）推导 Floating UI placement，使 offset 沿「离开折线」一侧 */
export function placementFromCanvasNormal(
  nx: number,
  ny: number
): "top" | "bottom" | "left" | "right" {
  const absX = Math.abs(nx)
  const absY = Math.abs(ny)
  if (absY >= absX) {
    return ny < 0 ? "top" : "bottom"
  }
  return nx < 0 ? "left" : "right"
}
