import React, { useState, useRef } from "react"
import { createPortal } from "react-dom"
import { useStyletron } from "baseui"
import { Download, Eye, EyeOff, Trash2 } from "lucide-react"
import eventBus from "~/utils/eventBus"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useModelCutStore } from "~/store/modelCutStore"
import ConfirmDialog from "~/views/DesignEditor/components/ConfirmDialog"
import {
  FloatingSnapDockLine,
  FloatingSnapOverlay,
  emptyFloatingSnapEdges,
  getFloatingSnapCollapseOrigin,
  getFloatingSnapCollapseTransform,
  getFloatingSnapPositionState,
  getFloatingSnapTransition,
  hasFloatingSnapEdge,
  getPrimaryFloatingSnapEdge,
  type FloatingSnapBehaviorOptions,
  type FloatingSnapBounds,
  type FloatingSnapDragState,
  type FloatingSnapEdge,
  type FloatingSnapEdges,
} from "./floatingSnap"

interface ToolbarProps {
  is3D: boolean
}

const PinIcon = ({ active }: { active: boolean }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    style={{ display: 'block' }}
  >
    <g transform="rotate(-45 12 12)">
      <path
        d="M10 3h4l1 6 3 3v2h-6v7h-2v-7H6v-2l3-3z"
        fill={active ? '#ffffff' : '#4b5563'}
        stroke="none"
      />
    </g>
    <line
      x1="4"
      y1="20"
      x2="20"
      y2="4"
      stroke={active ? '#ffffff' : '#4b5563'}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
)

export default function Toolbar({ is3D }: ToolbarProps) {
  const [css] = useStyletron()
  const [showHoleLabels, setShowHoleLabels] = useState(true)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const toolbarRef = useRef<HTMLDivElement | null>(null)
  const toolbarDragRef = useRef<FloatingSnapDragState | null>(null)
  const [position, setPosition] = useState(() => ({
    x: typeof window === 'undefined' ? 16 : window.innerWidth - 150,
    y: typeof window === 'undefined' ? 180 : window.innerHeight / 2 - 120
  }))
  const [isDragging, setIsDragging] = useState(false)
  const [isPinned, setIsPinned] = useState(false)
  const [isHovering, setIsHovering] = useState(false)
  const [toolbarSnapEdges, setToolbarSnapEdges] = useState<FloatingSnapEdges>(emptyFloatingSnapEdges)
  const [toolbarSnapBounds, setToolbarSnapBounds] = useState<FloatingSnapBounds | null>(null)
  const [toolbarDockedEdge, setToolbarDockedEdge] = useState<FloatingSnapEdge | null>(null)
  const [toolbarDockAnchor, setToolbarDockAnchor] = useState<number | null>(null)
  const [toolbarCollapsingEdge, setToolbarCollapsingEdge] = useState<FloatingSnapEdge | null>(null)
  const toolbarDockTimerRef = useRef<number | null>(null)
  const blastAreaPlaneOpen = useBlastAreaStore((state) => state.blastAreaPlaneOpen)
  const blastAreaPlaneAvailable = useBlastAreaStore((state) => state.blastAreaPlaneAvailable)
  const blastAreaPlaneData = useBlastAreaStore((state) => state.blastAreaPlaneData)
  const resetBlastAreaState = useBlastAreaStore((state) => state.resetState)
  const canUseBlastAreaPlaneTools =
    !is3D && blastAreaPlaneOpen && blastAreaPlaneAvailable && Boolean(blastAreaPlaneData)

  const getToolbarBounds = React.useCallback((): FloatingSnapBounds | null => {
    if (typeof window === 'undefined') return null

    const rect = toolbarRef.current?.parentElement?.getBoundingClientRect()
    if (rect && rect.width > 0 && rect.height > 0) {
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      }
    }

    return {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
      width: window.innerWidth,
      height: window.innerHeight,
    }
  }, [])

  const getToolbarPositionState = React.useCallback((x: number, y: number, options?: FloatingSnapBehaviorOptions) => {
    const bounds = getToolbarBounds()
    if (!bounds) {
      return { position: { x, y }, snapEdges: emptyFloatingSnapEdges }
    }

    const nextState = getFloatingSnapPositionState(x - bounds.left, y - bounds.top, {
      containerWidth: bounds.width,
      containerHeight: bounds.height,
      itemWidth: toolbarRef.current?.offsetWidth || 0,
      itemHeight: toolbarRef.current?.offsetHeight || 0,
      ...options,
    })

    return {
      position: {
        x: nextState.position.x + bounds.left,
        y: nextState.position.y + bounds.top,
      },
      snapEdges: nextState.snapEdges,
    }
  }, [getToolbarBounds])

  const clampPosition = React.useCallback((x: number, y: number) => {
    return getToolbarPositionState(x, y).position
  }, [getToolbarPositionState])

  const hasToolbarSnapEdge = hasFloatingSnapEdge(toolbarSnapEdges)
  const shouldHideToolbarContent = Boolean(toolbarCollapsingEdge || toolbarDockedEdge)

  React.useEffect(() => {
    setPosition((prev) => clampPosition(prev.x, prev.y))
  }, [clampPosition])

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev.x, prev.y))
      setToolbarSnapBounds(getToolbarBounds())
    }
    const toolbarParent = toolbarRef.current?.parentElement
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && toolbarParent ? new ResizeObserver(handleResize) : null
    resizeObserver?.observe(toolbarParent)
    window.addEventListener('resize', handleResize)
    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener('resize', handleResize)
    }
  }, [clampPosition, getToolbarBounds])

  React.useEffect(() => {
    return () => {
      if (toolbarDockTimerRef.current !== null) {
        window.clearTimeout(toolbarDockTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    setPosition((prev) => clampPosition(prev.x, prev.y))
  }, [clampPosition, is3D])

  const handleDragHandlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isPinned || (event.pointerType === "mouse" && event.button !== 0)) return

    event.preventDefault()
    event.stopPropagation()
    toolbarDragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: position.x,
      startY: position.y,
    }
    setIsDragging(true)
    setToolbarSnapEdges(emptyFloatingSnapEdges)
    setToolbarDockedEdge(null)
    setToolbarDockAnchor(null)
    setToolbarCollapsingEdge(null)
    if (toolbarDockTimerRef.current !== null) {
      window.clearTimeout(toolbarDockTimerRef.current)
      toolbarDockTimerRef.current = null
    }
    setToolbarSnapBounds(getToolbarBounds())
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handleDragHandlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragState = toolbarDragRef.current
    if (!dragState || dragState.pointerId !== event.pointerId) return

    event.preventDefault()
    event.stopPropagation()
    const nextState = getToolbarPositionState(
      dragState.startX + event.clientX - dragState.startClientX,
      dragState.startY + event.clientY - dragState.startClientY,
      { magnetize: true }
    )
    setPosition(nextState.position)
    setToolbarSnapEdges(nextState.snapEdges)
    setToolbarSnapBounds(getToolbarBounds())
  }

  const handleDragHandlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragState = toolbarDragRef.current
    if (!dragState || dragState.pointerId !== event.pointerId) return

    event.preventDefault()
    event.stopPropagation()
    toolbarDragRef.current = null
    setIsDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const nextState = getToolbarPositionState(
      dragState.startX + event.clientX - dragState.startClientX,
      dragState.startY + event.clientY - dragState.startClientY,
      { snapToEdge: true }
    )
    const nextDockedEdge = getPrimaryFloatingSnapEdge(nextState.snapEdges)
    const toolbarWidth = toolbarRef.current?.offsetWidth || 0
    const toolbarHeight = toolbarRef.current?.offsetHeight || 0
    const nextDockAnchor =
      nextDockedEdge === "left" || nextDockedEdge === "right"
        ? nextState.position.y + toolbarHeight / 2
        : nextState.position.x + toolbarWidth / 2

    setPosition(nextState.position)
    setToolbarDockAnchor(nextDockedEdge ? nextDockAnchor : null)
    setToolbarCollapsingEdge(nextDockedEdge)
    setToolbarSnapEdges(emptyFloatingSnapEdges)
    setToolbarSnapBounds(nextDockedEdge ? getToolbarBounds() : null)
    if (toolbarDockTimerRef.current !== null) {
      window.clearTimeout(toolbarDockTimerRef.current)
    }
    toolbarDockTimerRef.current = window.setTimeout(() => {
      setToolbarDockedEdge(nextDockedEdge)
      setToolbarCollapsingEdge(null)
      toolbarDockTimerRef.current = null
    }, 260)
  }

  const shouldShowPinButton = isPinned || isHovering || isDragging

  const handleTogglePin = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    setIsPinned((prev) => !prev)
  }

  const handleClearAll = () => {
    setShowClearConfirm(true)
  }

  const handleCancelClear = () => {
    setShowClearConfirm(false)
  }

  const handleConfirmClear = () => {
    setShowClearConfirm(false)
    try {
      localStorage.removeItem("slope-auto-params")
      localStorage.removeItem("slope-auto-holes")
      sessionStorage.removeItem("blast-area-store-v2")
      sessionStorage.removeItem("holes_data")
    } catch (error) {
      console.warn("[Toolbar] 清除持久化布孔/爆区数据失败:", error)
    }
    resetBlastAreaState()
    useModelCutStore.getState().setSelecting(false)
    useModelCutStore.getState().clearPoints()
    eventBus.emit('clearAllSceneArtifacts')
  }

  const handleToggleHoleLabels = () => {
    if (!canUseBlastAreaPlaneTools) return

    const nextVisible = !showHoleLabels
    setShowHoleLabels(nextVisible)
    eventBus.emit('setBlastAreaPlaneHoleLabelsVisible', nextVisible)
  }

  const handleDownloadPlane = () => {
    if (!canUseBlastAreaPlaneTools) return

    eventBus.emit('downloadBlastAreaPlaneImage')
  }

  const toolbarButtonStyle = (disabled = false) =>
    css({
      padding: '6px 4px',
      fontSize: '10px',
      fontWeight: '500',
      color: disabled ? '#9ca3af' : '#4b5563',
      backgroundColor: 'transparent',
      border: `1px solid ${disabled ? '#d1d5db' : '#d1d5db'}`,
      borderRadius: '6px',
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'all 0.2s ease',
      textAlign: 'center',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '4px',
      whiteSpace: 'nowrap',
      ':hover': disabled
        ? {}
        : {
            backgroundColor: 'rgba(75, 85, 99, 0.06)',
            borderColor: '#9ca3af',
            color: '#374151',
          },
      ':active': disabled
        ? {}
        : {
            backgroundColor: 'rgba(75, 85, 99, 0.10)',
            borderColor: '#6b7280',
            color: '#374151',
          },
    })

  return (
    <>
      <div
        ref={toolbarRef}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        className={css({
        position: 'fixed',
        top: `${position.y}px`,
        left: `${position.x}px`,
        width: '100px',
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        backdropFilter: 'blur(20px) saturate(150%)',
        WebkitBackdropFilter: 'blur(20px) saturate(150%)',
        borderRadius: '12px',
        border: '1px solid rgba(255, 255, 255, 0.3)',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        padding: '14px 8px 12px',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        userSelect: 'none',
        overflow: shouldHideToolbarContent ? 'hidden' : 'visible',
        visibility: toolbarDockedEdge ? 'hidden' : 'visible',
        pointerEvents: toolbarDockedEdge ? 'none' : 'auto',
        opacity: toolbarCollapsingEdge ? 0 : 1,
        transform: getFloatingSnapCollapseTransform(toolbarCollapsingEdge),
        transformOrigin: getFloatingSnapCollapseOrigin(toolbarCollapsingEdge),
        transition: `${getFloatingSnapTransition(isDragging, hasToolbarSnapEdge)}, transform 260ms cubic-bezier(0.22, 1.12, 0.34, 1), opacity 220ms ease`
      })}
      >
      <div style={{ display: 'contents', visibility: shouldHideToolbarContent ? 'hidden' : 'visible' }}>
      <button
        onClick={handleTogglePin}
        onMouseDown={(e) => e.stopPropagation()}
        className={css({
          position: 'absolute',
          top: '-10px',
          right: '-10px',
          width: '26px',
          height: '26px',
          borderRadius: '50%',
          border: 'none',
          backgroundColor: isPinned ? 'rgba(75, 85, 99, 0.95)' : 'rgba(243, 244, 246, 0.95)',
          display: shouldShowPinButton ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
          transition: 'background-color 0.2s ease, opacity 0.2s ease'
        })}
        title={isPinned ? '取消固定' : '固定工具栏'}
      >
        <PinIcon active={isPinned} />
      </button>
      {/* 标题 / 拖拽手柄 */}
      <div 
        onPointerDown={handleDragHandlePointerDown}
        onPointerMove={handleDragHandlePointerMove}
        onPointerUp={handleDragHandlePointerUp}
        onPointerCancel={handleDragHandlePointerUp}
        className={css({
          fontSize: '11px',
          fontWeight: '600',
          color: '#1a1a1a',
          textAlign: 'center',
          marginBottom: '2px',
          cursor: isPinned ? 'default' : isDragging ? 'grabbing' : 'grab',
          paddingBottom: '4px',
          borderBottom: '1px solid rgba(0,0,0,0.05)',
          touchAction: 'none'
        })}
      >
        工具栏
      </div>

      {!is3D && (
        <>
          <button
            type="button"
            disabled={!canUseBlastAreaPlaneTools}
            onClick={handleToggleHoleLabels}
            className={toolbarButtonStyle(!canUseBlastAreaPlaneTools)}
            title={showHoleLabels ? '隐藏序号' : '显示序号'}
          >
            {showHoleLabels ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>{showHoleLabels ? '隐藏序号' : '显示序号'}</span>
          </button>

          <button
            type="button"
            disabled={!canUseBlastAreaPlaneTools}
            onClick={handleDownloadPlane}
            className={toolbarButtonStyle(!canUseBlastAreaPlaneTools)}
            title="下载"
          >
            <Download size={13} />
            <span>下载</span>
          </button>
        </>
      )}

      {!is3D && (
        <button
          onClick={handleClearAll}
          className={toolbarButtonStyle()}
        >
          <Trash2 size={13} />
          <span>一键清除</span>
        </button>
      )}
      </div>

      {isDragging && hasToolbarSnapEdge &&
        createPortal(
          <FloatingSnapOverlay
            edges={toolbarSnapEdges}
            mode="fixed"
            inset={12}
            edgeZIndex={999}
            promptZIndex={1001}
            bounds={toolbarSnapBounds}
          />,
          document.body
        )}

      <ConfirmDialog
        open={showClearConfirm}
        title="确认清除所有数据？"
        description="清除后将移除爆区边界、炮孔等数据，此操作不可撤销。"
        confirmLabel="确认清除"
        onCancel={handleCancelClear}
        onConfirm={handleConfirmClear}
      />
      </div>

      {toolbarDockedEdge &&
        createPortal(
          <FloatingSnapDockLine
            edge={toolbarDockedEdge}
            mode="fixed"
            anchor={toolbarDockAnchor}
            inset={12}
            zIndex={1000}
            bounds={toolbarSnapBounds}
            label={"\u5de5\u5177\u680f"}
            onClick={() => {
              setToolbarDockedEdge(null)
              setToolbarDockAnchor(null)
              setToolbarCollapsingEdge(null)
              setToolbarSnapBounds(null)
            }}
          />,
          document.body
        )}
    </>
  )
}

