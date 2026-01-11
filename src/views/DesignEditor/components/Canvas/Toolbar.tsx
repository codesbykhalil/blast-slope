import React, { useState, useRef } from "react"
import { useStyletron } from "baseui"
import eventBus from "~/utils/eventBus"
import { useSelectionStore } from "~/store/selectionStore"
import { useToolbarStore } from "~/store/toolbarStore"

// 当前选点类型：坡顶或坡脚
type PointSelectionType = 'top' | 'bottom'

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

export default function Toolbar() {
  const [css] = useStyletron()
  const [modelOpacity, setModelOpacity] = useState([1.0])
  const { isSelectingPoints, setIsSelectingPoints } = useToolbarStore()
  const [pointSelectionType, setPointSelectionType] = useState<PointSelectionType>('top')
  const [isOpacityExpanded, setIsOpacityExpanded] = useState(false)
  const toolbarRef = useRef<HTMLDivElement | null>(null)
  const dragOffsetRef = useRef({ x: 0, y: 0 })
  const [position, setPosition] = useState(() => ({
    x: typeof window === 'undefined' ? 16 : window.innerWidth - 150,
    y: typeof window === 'undefined' ? 180 : window.innerHeight / 2 - 120
  }))
  const [isDragging, setIsDragging] = useState(false)
  const [isPinned, setIsPinned] = useState(false)
  const [isHovering, setIsHovering] = useState(false)

  const clampPosition = React.useCallback((x: number, y: number) => {
    if (typeof window === 'undefined') return { x, y }
    const minMargin = 16
    const toolbarWidth = toolbarRef.current?.offsetWidth || 0
    const toolbarHeight = toolbarRef.current?.offsetHeight || 0
    const maxX = window.innerWidth - toolbarWidth - minMargin
    const maxY = window.innerHeight - toolbarHeight - minMargin
    return {
      x: Math.min(Math.max(minMargin, x), Math.max(minMargin, maxX)),
      y: Math.min(Math.max(minMargin, y), Math.max(minMargin, maxY))
    }
  }, [])

  React.useEffect(() => {
    setPosition((prev) => clampPosition(prev.x, prev.y))
  }, [clampPosition])

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev.x, prev.y))
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [clampPosition])

  React.useEffect(() => {
    if (!isDragging) return
    const handleMouseMove = (event: MouseEvent) => {
      setPosition(clampPosition(event.clientX - dragOffsetRef.current.x, event.clientY - dragOffsetRef.current.y))
    }
    const handleTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!touch) return
      setPosition(clampPosition(touch.clientX - dragOffsetRef.current.x, touch.clientY - dragOffsetRef.current.y))
    }
    const stopDragging = () => setIsDragging(false)
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', stopDragging)
    window.addEventListener('touchmove', handleTouchMove)
    window.addEventListener('touchend', stopDragging)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', stopDragging)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', stopDragging)
    }
  }, [clampPosition, isDragging])

  const startDragging = (clientX: number, clientY: number) => {
    if (isPinned) return
    setIsDragging(true)
    dragOffsetRef.current = {
      x: clientX - position.x,
      y: clientY - position.y
    }
  }

  const handleDragHandleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isPinned) return
    event.preventDefault()
    startDragging(event.clientX, event.clientY)
  }

  const handleDragHandleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (isPinned) return
    const touch = event.touches[0]
    if (!touch) return
    event.preventDefault()
    startDragging(touch.clientX, touch.clientY)
  }

  const shouldShowPinButton = isPinned || isHovering || isDragging

  const handleTogglePin = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    setIsPinned((prev) => !prev)
  }

  const handleClearAll = () => {
    eventBus.emit('clearAllSceneArtifacts')
  }
  const basePointCount = useSelectionStore((state) => state.points.length)
  const vertexCount = useSelectionStore((state) => state.vertexIndices.length)
  const selectionReady = basePointCount >= 4 && vertexCount >= 4

  React.useEffect(() => {
    const initialOpacityPercent = Math.round(modelOpacity[0] * 100)
    eventBus.emit('modelOpacityChanged', initialOpacityPercent)
  }, [])

  const handleOpacityChange = (value: number[]) => {
    const opacityValue = value[0]
    const opacityPercent = Math.round(opacityValue * 100)
    setModelOpacity(value)
    eventBus.emit('modelOpacityChanged', opacityPercent)
  }

  const handleManualPointSelection = () => {
    if (isSelectingPoints) {
      setIsSelectingPoints(false)
      eventBus.emit('disableSlopePointSelection')
    } else {
      setIsSelectingPoints(true)
      // 传递当前选点类型给Canvas3D
      eventBus.emit('enableSlopePointSelection', pointSelectionType, () => {
        setIsSelectingPoints(false)
      })
    }
  }

  // 切换选点类型
  const handlePointTypeChange = (type: PointSelectionType) => {
    setPointSelectionType(type)
    // 如果正在选点中，通知Canvas3D更新选点类型
    if (isSelectingPoints) {
      eventBus.emit('updateSlopePointSelectionType', type)
    }
  }

  const selectionActionsDisabled = !selectionReady || isSelectingPoints

  return (
    <div
      ref={toolbarRef}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className={css({
        position: 'fixed',
        top: `${position.y}px`,
        left: `${position.x}px`,
        width: '92px',
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        backdropFilter: 'blur(20px) saturate(150%)',
        WebkitBackdropFilter: 'blur(20px) saturate(150%)',
        borderRadius: '12px',
        border: '1px solid rgba(255, 255, 255, 0.3)',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        padding: '14px 10px 12px',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        userSelect: 'none'
      })}
    >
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
          backgroundColor: isPinned ? 'rgba(40, 85, 252, 0.95)' : 'rgba(243, 244, 246, 0.95)',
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
        onMouseDown={handleDragHandleMouseDown}
        onTouchStart={handleDragHandleTouchStart}
        className={css({
          fontSize: '11px',
          fontWeight: '600',
          color: '#1a1a1a',
          textAlign: 'center',
          marginBottom: '2px',
          cursor: isPinned ? 'default' : isDragging ? 'grabbing' : 'grab',
          paddingBottom: '4px',
          borderBottom: '1px solid rgba(0,0,0,0.05)'
        })}
      >
        工具栏
      </div>
      
      <button
        onClick={handleManualPointSelection}
        className={css({
          cursor: 'pointer',
          padding: '8px',
          border: '1px solid #2855fc',
          backgroundColor: isSelectingPoints ? '#2855fc' : 'transparent',
          borderRadius: '8px',
          transition: 'all 0.2s ease',
          textAlign: 'center',
          fontSize: '10px',
          fontWeight: 600,
          color: isSelectingPoints ? '#ffffff' : '#2855fc',
          ':hover': {
            backgroundColor: isSelectingPoints ? '#1e3fd1' : 'rgba(40, 85, 252, 0.05)',
            borderColor: '#1e3fd1'
          },
          ':active': {
            backgroundColor: '#2855fc',
            color: '#ffffff'
          }
        })}
      >
        {isSelectingPoints ? '正在选点' : '手动选点'}
      </button>

      {/* 坡顶/坡脚切换区 - 仅在选点模式下显示 */}
      {isSelectingPoints && (
        <div className={css({
          display: 'flex',
          gap: '4px',
          padding: '4px',
          backgroundColor: 'rgba(0, 0, 0, 0.03)',
          borderRadius: '6px'
        })}>
          <button
            onClick={() => handlePointTypeChange('top')}
            className={css({
              flex: 1,
              padding: '6px 4px',
              fontSize: '9px',
              fontWeight: 600,
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              backgroundColor: pointSelectionType === 'top' ? '#2855fc' : 'transparent',
              color: pointSelectionType === 'top' ? '#ffffff' : '#666',
              ':hover': {
                backgroundColor: pointSelectionType === 'top' ? '#1e3fd1' : 'rgba(40, 85, 252, 0.1)'
              }
            })}
          >
            坡顶
          </button>
          <button
            onClick={() => handlePointTypeChange('bottom')}
            className={css({
              flex: 1,
              padding: '6px 4px',
              fontSize: '9px',
              fontWeight: 600,
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              backgroundColor: pointSelectionType === 'bottom' ? '#2855fc' : 'transparent',
              color: pointSelectionType === 'bottom' ? '#ffffff' : '#666',
              ':hover': {
                backgroundColor: pointSelectionType === 'bottom' ? '#1e3fd1' : 'rgba(40, 85, 252, 0.1)'
              }
            })}
          >
            坡脚
          </button>
        </div>
      )}

      <button
        disabled={selectionActionsDisabled}
        onClick={() => {
          // 优先使用后端返回的网格边界线数据
          const storedMeshData = eventBus.getState('meshBoundaryLinesData');
          if (storedMeshData && storedMeshData.length > 0) {
            console.log('[Toolbar] 使用存储的网格边界线数据显示:', storedMeshData.length, '条');
            eventBus.emit('displayMeshBoundaryLines', storedMeshData);
          } else {
            // 如果没有存储的数据，则调用原有的生成逻辑
            console.log('[Toolbar] 没有存储的网格边界线数据，调用生成逻辑');
            eventBus.emit('generateMeshBoundaryLines');
          }
        }}
        className={css({
          padding: '6px',
          fontSize: '10px',
          fontWeight: '500',
          color: selectionActionsDisabled ? '#9ca3af' : '#6d28d9',
          backgroundColor: 'transparent',
          border: `1px solid ${selectionActionsDisabled ? '#d1d5db' : '#6d28d9'}`,
          borderRadius: '6px',
          cursor: selectionActionsDisabled ? 'not-allowed' : 'pointer',
          transition: 'all 0.2s ease',
          textAlign: 'center',
          ':hover': selectionActionsDisabled ? {} : { backgroundColor: 'rgba(109, 40, 217, 0.08)' },
          ':active': selectionActionsDisabled ? {} : {
            backgroundColor: '#6d28d9',
            color: '#ffffff'
          }
        })}
      >
        网格边界
      </button>

      <button
        onClick={handleClearAll}
        className={css({
          padding: '6px',
          fontSize: '10px',
          fontWeight: '500',
          color: '#b91c1c',
          backgroundColor: 'transparent',
          border: '1px solid #b91c1c',
          borderRadius: '6px',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          textAlign: 'center',
          ':hover': {
            backgroundColor: 'rgba(185, 28, 28, 0.08)'
          },
          ':active': {
            backgroundColor: '#b91c1c',
            color: '#ffffff'
          }
        })}
      >
        一键清除
      </button>
      
      <div 
        onClick={() => setIsOpacityExpanded(!isOpacityExpanded)}
        className={css({
          fontSize: "11px",
          color: "#333",
          fontWeight: "500",
          textAlign: "center",
          padding: "2px",
          borderRadius: "4px",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "4px",
          ':hover': {
            backgroundColor: 'rgba(0, 0, 0, 0.03)'
          }
        })}
      >
        <span>透明度</span>
        <svg 
          width="10" 
          height="10" 
          viewBox="0 0 10 10" 
          style={{
            transform: isOpacityExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease'
          }}
        >
          <path 
            d="M2 3.5L5 6.5L8 3.5" 
            stroke="#666" 
            strokeWidth="1.5" 
            fill="none" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          />
        </svg>
      </div>
      
      {/* 透明度数值和滑块 - 可展开/收起 */}
      {isOpacityExpanded && (
        <>
          <div className={css({
            fontSize: "11px",
            color: "#333",
            fontWeight: "500",
            textAlign: "center",
            padding: "2px",
            borderRadius: "4px"
          })}>
            {Math.round(modelOpacity[0] * 100)}%
          </div>
          
          {/* 竖直滑块控制区域 */}
          <div className={css({
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "6px",
            height: "150px"
          })}>
            {/* 竖直滑块容器 */}
            <div className={css({
              flex: 1,
              width: "100%",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              position: "relative"
            })}>
              {/* 自定义竖直滑块 */}
              <div className={css({
                position: "relative",
                width: "6px",
                height: "140px",
                backgroundColor: "#2855fc",
                borderRadius: "3px",
                cursor: "pointer"
              })}>
                {/* 手柄以上部分用浅蓝覆盖 */}
                <div className={css({
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: `${(1 - modelOpacity[0]) * 100}%`,
                  backgroundColor: "#d0d8ff",
                  borderTopLeftRadius: "3px",
                  borderTopRightRadius: "3px",
                  transition: "height 0.1s ease"
                })} />
                
                {/* 滑块手柄 */}
                <div 
                  className={css({
                    position: "absolute",
                    left: "-5px",
                    top: `${(1 - modelOpacity[0]) * 100}%`,
                    transform: "translateY(-50%)",
                    width: "16px",
                    height: "16px",
                    backgroundColor: "#2855fc",
                    border: "2px solid #fff",
                    borderRadius: "50%",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.15)",
                    cursor: "grab",
                    transition: "top 0.1s ease",
                    ":active": {
                      cursor: "grabbing"
                    }
                  })}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const sliderBar = e.currentTarget.parentElement;
                    if (!sliderBar) return;
                    const rect = sliderBar.getBoundingClientRect();
                    const sliderHeight = rect.height;
                    
                    const handleMouseMove = (moveEvent: MouseEvent) => {
                      const y = moveEvent.clientY - rect.top;
                      const percentage = Math.max(0, Math.min(1, y / sliderHeight));
                      const newValue = 1 - percentage;
                      handleOpacityChange([newValue]);
                    };
                    
                    const handleMouseUp = () => {
                      document.removeEventListener('mousemove', handleMouseMove);
                      document.removeEventListener('mouseup', handleMouseUp);
                    };
                    
                    const initialY = e.clientY - rect.top;
                    const initialPercentage = Math.max(0, Math.min(1, initialY / sliderHeight));
                    const initialValue = 1 - initialPercentage;
                    handleOpacityChange([initialValue]);
                    
                    document.addEventListener('mousemove', handleMouseMove);
                    document.addEventListener('mouseup', handleMouseUp);
                  }}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

