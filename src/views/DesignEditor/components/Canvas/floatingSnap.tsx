import { useEffect, useState, type CSSProperties } from "react"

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

export type FloatingSnapEdge = keyof FloatingSnapEdges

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

type FloatingSnapDockLineProps = {
  edge: FloatingSnapEdge
  mode: "absolute" | "fixed"
  onClick: () => void
  anchor?: number | null
  inset?: number
  zIndex?: number
  bounds?: FloatingSnapBounds | null
  title?: string
  label?: string
}

export const emptyFloatingSnapEdges: FloatingSnapEdges = {
  left: false,
  right: false,
  top: false,
  bottom: false,
}

export const hasFloatingSnapEdge = (edges: FloatingSnapEdges) =>
  edges.left || edges.right || edges.top || edges.bottom

export const getPrimaryFloatingSnapEdge = (edges: FloatingSnapEdges): FloatingSnapEdge | null => {
  if (edges.left) return "left"
  if (edges.right) return "right"
  if (edges.top) return "top"
  if (edges.bottom) return "bottom"
  return null
}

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

export const getFloatingSnapCollapseTransform = (edge: FloatingSnapEdge | null) => {
  if (edge === "left") return "translateX(-18px) scaleX(0.04)"
  if (edge === "right") return "translateX(18px) scaleX(0.04)"
  if (edge === "top") return "translateY(-18px) scaleY(0.04)"
  if (edge === "bottom") return "translateY(18px) scaleY(0.04)"
  return "none"
}

export const getFloatingSnapCollapseOrigin = (edge: FloatingSnapEdge | null) => {
  if (edge === "left") return "left center"
  if (edge === "right") return "right center"
  if (edge === "top") return "center top"
  if (edge === "bottom") return "center bottom"
  return "center center"
}

const getFixedAnchorValue = (value: number) => `${value}px`

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))

const getDockLineTransform = (edge: FloatingSnapEdge, entered: boolean) => {
  if (edge === "left") {
    return `translate(${entered ? 0 : -12}px, -50%) scaleX(${entered ? 1 : 0.42})`
  }
  if (edge === "right") {
    return `translate(${entered ? 0 : 12}px, -50%) scaleX(${entered ? 1 : 0.42})`
  }
  if (edge === "top") {
    return `translate(-50%, ${entered ? 0 : -12}px) scaleY(${entered ? 1 : 0.42})`
  }
  return `translate(-50%, ${entered ? 0 : 12}px) scaleY(${entered ? 1 : 0.42})`
}

export function FloatingSnapDockLine({
  edge,
  mode,
  onClick,
  anchor,
  inset = 12,
  zIndex = 3,
  bounds,
  title = "\u70b9\u51fb\u5c55\u5f00",
  label,
}: FloatingSnapDockLineProps) {
  const [entered, setEntered] = useState(false)
  const fixedBounds = mode === "fixed" ? bounds : null
  const dockBounds = bounds
  const isVertical = edge === "left" || edge === "right"
  const length = 62
  const thickness = 8
  const halfLength = length / 2

  useEffect(() => {
    setEntered(false)
    const frame = window.requestAnimationFrame(() => setEntered(true))
    return () => window.cancelAnimationFrame(frame)
  }, [edge, mode, anchor])

  const baseStyle: CSSProperties = {
    position: mode,
    width: isVertical ? thickness : length,
    height: isVertical ? length : thickness,
    padding: 0,
    border: "1px solid rgba(148, 163, 184, 0.42)",
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.96)",
    boxShadow: "0 8px 22px rgba(15, 23, 42, 0.18)",
    cursor: "pointer",
    appearance: "none",
    zIndex,
    opacity: entered ? 1 : 0,
    overflow: "visible",
    transition:
      "transform 240ms cubic-bezier(0.22, 1.32, 0.36, 1), opacity 160ms ease, box-shadow 160ms ease, background-color 160ms ease",
  }

  const harborStyle: CSSProperties = {
    position: "absolute",
    border: "1px solid rgba(148, 163, 184, 0.34)",
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.98)",
    boxShadow: "0 5px 14px rgba(15, 23, 42, 0.14)",
    color: "#475569",
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    textAlign: "center",
    pointerEvents: "auto",
    cursor: "pointer",
    ...(isVertical
      ? {
          width: 16,
          minHeight: 44,
          maxHeight: 68,
          padding: "6px 0",
          lineHeight: "10px",
          writingMode: "vertical-rl",
          textOrientation: "upright",
          whiteSpace: "normal",
        }
      : {
          minWidth: 34,
          maxWidth: 56,
          height: 16,
          padding: "0 6px",
          lineHeight: "14px",
          whiteSpace: "nowrap",
        }),
  }

  const harborPosition: CSSProperties =
    edge === "left"
      ? {
          left: thickness + 2,
          top: "50%",
          transform: "translateY(-50%)",
        }
      : edge === "right"
        ? {
            right: thickness + 2,
            top: "50%",
            transform: "translateY(-50%)",
          }
        : edge === "top"
          ? {
              left: "50%",
              top: thickness + 2,
              transform: "translateX(-50%)",
            }
          : {
              left: "50%",
              bottom: thickness + 2,
              transform: "translateX(-50%)",
            }

  const absoluteAnchor = anchor ?? 0
  const absoluteMinY = (dockBounds?.top ?? 0) + inset + halfLength
  const absoluteMaxY = (dockBounds?.bottom ?? Number.MAX_SAFE_INTEGER) - inset - halfLength
  const absoluteMinX = (dockBounds?.left ?? 0) + inset + halfLength
  const absoluteMaxX = (dockBounds?.right ?? Number.MAX_SAFE_INTEGER) - inset - halfLength
  const absolutePosition: CSSProperties =
    edge === "left"
      ? {
          left: inset,
          top: anchor == null ? "50%" : clamp(absoluteAnchor, absoluteMinY, absoluteMaxY),
          transform: "translateY(-50%)",
        }
      : edge === "right"
        ? {
            right: inset,
            top: anchor == null ? "50%" : clamp(absoluteAnchor, absoluteMinY, absoluteMaxY),
            transform: "translateY(-50%)",
          }
        : edge === "bottom"
          ? {
              left: anchor == null ? "50%" : clamp(absoluteAnchor, absoluteMinX, absoluteMaxX),
              bottom: inset,
              transform: "translateX(-50%)",
            }
          : {
              left: anchor == null ? "50%" : clamp(absoluteAnchor, absoluteMinX, absoluteMaxX),
              top: inset,
              transform: "translateX(-50%)",
            }

  const fixedPosition: CSSProperties | null = fixedBounds
    ? edge === "left"
      ? {
          left: getFixedAnchorValue(fixedBounds.left + inset),
          top: getFixedAnchorValue(clamp(
            anchor ?? fixedBounds.top + fixedBounds.height / 2,
            fixedBounds.top + inset + halfLength,
            fixedBounds.bottom - inset - halfLength
          )),
          transform: "translateY(-50%)",
        }
      : edge === "right"
        ? {
            left: getFixedAnchorValue(fixedBounds.right - inset - thickness),
            top: getFixedAnchorValue(clamp(
              anchor ?? fixedBounds.top + fixedBounds.height / 2,
              fixedBounds.top + inset + halfLength,
              fixedBounds.bottom - inset - halfLength
            )),
            transform: "translateY(-50%)",
          }
        : edge === "bottom"
          ? {
              left: getFixedAnchorValue(clamp(
                anchor ?? fixedBounds.left + fixedBounds.width / 2,
                fixedBounds.left + inset + halfLength,
                fixedBounds.right - inset - halfLength
              )),
              top: getFixedAnchorValue(fixedBounds.bottom - inset - thickness),
              transform: "translateX(-50%)",
            }
          : {
              left: getFixedAnchorValue(clamp(
                anchor ?? fixedBounds.left + fixedBounds.width / 2,
                fixedBounds.left + inset + halfLength,
                fixedBounds.right - inset - halfLength
              )),
              top: getFixedAnchorValue(fixedBounds.top + inset),
              transform: "translateX(-50%)",
            }
    : null

  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
      style={{
        ...baseStyle,
        ...(fixedPosition || absolutePosition),
        transform: getDockLineTransform(edge, entered),
      }}
      onMouseEnter={(event) => {
        event.currentTarget.style.boxShadow = "0 10px 26px rgba(37, 99, 235, 0.24)"
        event.currentTarget.style.backgroundColor = "#ffffff"
      }}
      onMouseLeave={(event) => {
        event.currentTarget.style.boxShadow = "0 8px 22px rgba(15, 23, 42, 0.18)"
        event.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.96)"
      }}
    >
      {label && (
        <span
          title={title}
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
          style={{
            ...harborStyle,
            ...harborPosition,
          }}
        >
          {label}
        </span>
      )}
    </button>
  )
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
          whiteSpace: "nowrap",
          width: "max-content",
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
