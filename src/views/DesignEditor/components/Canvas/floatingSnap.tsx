import type { CSSProperties } from "react"

export type FloatingSnapPosition = {
  x: number
  y: number
}

export type FloatingSnapDragState = {
  pointerId: number
  startClientX: number
  startClientY: number
  startX: number
  startY: number
}

export type FloatingSnapEdges = {
  left: boolean
  right: boolean
  top: boolean
  bottom: boolean
}

export type FloatingSnapBehaviorOptions = {
  snapToEdge?: boolean
  magnetize?: boolean
}

export type FloatingSnapBounds = {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

type FloatingSnapPositionStateOptions = FloatingSnapBehaviorOptions & {
  containerWidth: number
  containerHeight: number
  itemWidth: number
  itemHeight: number
  margin?: number
  snapDistance?: number
  magnetStrength?: number
}

type FloatingSnapOverlayProps = {
  edges: FloatingSnapEdges
  mode: "absolute" | "fixed"
  inset?: number
  edgeZIndex?: number
  promptZIndex?: number
  bounds?: FloatingSnapBounds | null
}

export const emptyFloatingSnapEdges: FloatingSnapEdges = {
  left: false,
  right: false,
  top: false,
  bottom: false,
}

export const hasFloatingSnapEdge = (edges: FloatingSnapEdges) =>
  edges.left || edges.right || edges.top || edges.bottom

export const getFloatingSnapPositionState = (
  x: number,
  y: number,
  {
    containerWidth,
    containerHeight,
    itemWidth,
    itemHeight,
    margin = 12,
    snapDistance = 44,
    magnetStrength = 0.26,
    snapToEdge,
    magnetize,
  }: FloatingSnapPositionStateOptions
) => {
  const maxX = Math.max(margin, containerWidth - itemWidth - margin)
  const maxY = Math.max(margin, containerHeight - itemHeight - margin)
  let nextX = Math.min(Math.max(margin, x), maxX)
  let nextY = Math.min(Math.max(margin, y), maxY)
  const snapEdges = {
    left: nextX - margin <= snapDistance,
    right: maxX - nextX <= snapDistance,
    top: nextY - margin <= snapDistance,
    bottom: maxY - nextY <= snapDistance,
  }

  if (snapToEdge) {
    if (snapEdges.left) nextX = margin
    if (snapEdges.right) nextX = maxX
    if (snapEdges.top) nextY = margin
    if (snapEdges.bottom) nextY = maxY
  } else if (magnetize) {
    if (snapEdges.left) nextX += (margin - nextX) * magnetStrength
    if (snapEdges.right) nextX += (maxX - nextX) * magnetStrength
    if (snapEdges.top) nextY += (margin - nextY) * magnetStrength
    if (snapEdges.bottom) nextY += (maxY - nextY) * magnetStrength
  }

  return {
    position: { x: nextX, y: nextY },
    snapEdges,
  }
}

export const getFloatingSnapTransition = (isDragging: boolean, hasSnapEdge: boolean) => {
  if (isDragging && !hasSnapEdge) return "none"
  if (isDragging) {
    return "left 180ms cubic-bezier(0.22, 1.12, 0.34, 1), top 180ms cubic-bezier(0.22, 1.12, 0.34, 1)"
  }
  return "left 280ms cubic-bezier(0.22, 1.32, 0.36, 1), top 280ms cubic-bezier(0.22, 1.32, 0.36, 1)"
}

export const getFloatingSnapTransitionWithShadow = (isDragging: boolean, hasSnapEdge: boolean) => {
  const shadowTransition = isDragging ? "box-shadow 120ms ease" : "box-shadow 180ms ease"
  const positionTransition = getFloatingSnapTransition(isDragging, hasSnapEdge)
  return positionTransition === "none"
    ? shadowTransition
    : `${positionTransition}, ${shadowTransition}`
}

export function FloatingSnapOverlay({
  edges,
  mode,
  inset = 12,
  edgeZIndex = 1,
  promptZIndex = 3,
  bounds,
}: FloatingSnapOverlayProps) {
  const baseEdgeStyle: CSSProperties = {
    position: mode,
    borderRadius: 3,
    background: "rgba(37, 99, 235, 0.82)",
    boxShadow: "0 0 16px rgba(37, 99, 235, 0.42)",
    pointerEvents: "none",
    zIndex: edgeZIndex,
  }
  const promptOffset = inset + 12
  const fixedBounds = mode === "fixed" ? bounds : null

  const getTopEdgeStyle = (): CSSProperties =>
    fixedBounds
      ? {
          top: fixedBounds.top + inset,
          left: fixedBounds.left + inset,
          width: Math.max(0, fixedBounds.width - inset * 2),
          height: 3,
        }
      : {
          top: inset,
          left: inset,
          right: inset,
          height: 3,
        }

  const getBottomEdgeStyle = (): CSSProperties =>
    fixedBounds
      ? {
          top: fixedBounds.bottom - inset,
          left: fixedBounds.left + inset,
          width: Math.max(0, fixedBounds.width - inset * 2),
          height: 3,
        }
      : {
          bottom: inset,
          left: inset,
          right: inset,
          height: 3,
        }

  const getLeftEdgeStyle = (): CSSProperties =>
    fixedBounds
      ? {
          top: fixedBounds.top + inset,
          left: fixedBounds.left + inset,
          height: Math.max(0, fixedBounds.height - inset * 2),
          width: 3,
        }
      : {
          top: inset,
          bottom: inset,
          left: inset,
          width: 3,
        }

  const getRightEdgeStyle = (): CSSProperties =>
    fixedBounds
      ? {
          top: fixedBounds.top + inset,
          left: fixedBounds.right - inset,
          height: Math.max(0, fixedBounds.height - inset * 2),
          width: 3,
        }
      : {
          top: inset,
          bottom: inset,
          right: inset,
          width: 3,
        }

  const getPromptStyle = (): CSSProperties => {
    if (!fixedBounds) {
      return {
        left: edges.left ? promptOffset : edges.right ? "auto" : "50%",
        right: edges.right ? promptOffset : "auto",
        top: edges.left || edges.right ? "50%" : edges.bottom ? "auto" : promptOffset,
        bottom: edges.bottom && !edges.left && !edges.right ? promptOffset : "auto",
        transform: edges.left || edges.right ? "translateY(-50%)" : "translateX(-50%)",
      }
    }

    if (edges.left) {
      return {
        left: fixedBounds.left + promptOffset,
        top: fixedBounds.top + fixedBounds.height / 2,
        transform: "translateY(-50%)",
      }
    }
    if (edges.right) {
      return {
        left: fixedBounds.right - promptOffset,
        top: fixedBounds.top + fixedBounds.height / 2,
        transform: "translate(-100%, -50%)",
      }
    }
    if (edges.bottom) {
      return {
        left: fixedBounds.left + fixedBounds.width / 2,
        top: fixedBounds.bottom - promptOffset,
        transform: "translate(-50%, -100%)",
      }
    }
    return {
      left: fixedBounds.left + fixedBounds.width / 2,
      top: fixedBounds.top + promptOffset,
      transform: "translateX(-50%)",
    }
  }

  return (
    <>
      {edges.top && (
        <div
          style={{
            ...baseEdgeStyle,
            ...getTopEdgeStyle(),
          }}
        />
      )}
      {edges.bottom && (
        <div
          style={{
            ...baseEdgeStyle,
            ...getBottomEdgeStyle(),
          }}
        />
      )}
      {edges.left && (
        <div
          style={{
            ...baseEdgeStyle,
            ...getLeftEdgeStyle(),
          }}
        />
      )}
      {edges.right && (
        <div
          style={{
            ...baseEdgeStyle,
            ...getRightEdgeStyle(),
          }}
        />
      )}
      <div
        style={{
          position: mode,
          ...getPromptStyle(),
          padding: "6px 10px",
          borderRadius: 999,
          background: "rgba(15, 23, 42, 0.82)",
          color: "#ffffff",
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: 0,
          pointerEvents: "none",
          zIndex: promptZIndex,
          boxShadow: "0 10px 24px rgba(15, 23, 42, 0.18)",
        }}
      >
        {"\u677e\u624b\u5c06\u5438\u9644"}
      </div>
    </>
  )
}
