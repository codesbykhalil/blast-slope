import React, { useEffect, useState } from "react"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { Button } from "baseui/button"
import Canvas2D from "./Canvas2D"
import Canvas3D from "./Canvas3D"
import Toolbar from "./Toolbar"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { Z_INDEX } from "~/constants/zIndex"
import eventBus from "~/utils/eventBus"

/**
 * 设计编辑器的主画布组件
 * 负责渲染编辑器的主要工作区域，包含2D/3D切换功能
 */
export default function () {
  const [is3D, setIs3D] = useState(true)  // 默认显示3D视图
  const [is2D, setIs2D] = useState(false)
  const blastAreaPlaneOpen = useBlastAreaStore((state) => state.blastAreaPlaneOpen)
  const blastAreaPlaneAvailable = useBlastAreaStore((state) => state.blastAreaPlaneAvailable)
  const blastAreaPlaneData = useBlastAreaStore((state) => state.blastAreaPlaneData)
  const setBlastAreaPlaneOpen = useBlastAreaStore((state) => state.setBlastAreaPlaneOpen)

  // 处理视图切换
  const handleViewChange = (viewType: '3D' | '2D') => {
    if (viewType === '3D') {
      setIs3D(true)
      setIs2D(false)
    } else if (viewType === '2D') {
      setIs3D(false)
      setIs2D(true)
      if (blastAreaPlaneAvailable && blastAreaPlaneData && !blastAreaPlaneOpen) {
        setBlastAreaPlaneOpen(true)
      }
    }
  }

  useEffect(() => {
    if (!blastAreaPlaneOpen) return
    setIs3D(false)
    setIs2D(true)
  }, [blastAreaPlaneOpen])

  useEffect(() => {
    const show3DView = () => {
      setBlastAreaPlaneOpen(false)
      setIs3D(true)
      setIs2D(false)
    }
    const modelLoadSub = eventBus.on("modelLoadComplete", show3DView)
    const explicitSwitchSub = eventBus.on("switchTo3DView", show3DView)
    return () => {
      modelLoadSub()
      explicitSwitchSub()
    }
  }, [setBlastAreaPlaneOpen])

  return (
    <div style={{ flex: "1 1 auto", minWidth: 0, minHeight: 0, display: "flex", position: "relative", overflow: "hidden" }}>
      {/* 3D/2D 切换按钮组 */}
      <div style={{
        position: "absolute",
        top: "10px",
        right: "10px",
        zIndex: Z_INDEX.blastAreaPlaneChild + 100,
        display: "flex",
        gap: "4px",
        background: "rgba(255, 255, 255, 0.9)",
        padding: "4px",
        borderRadius: "8px",
        boxShadow: "0 2px 6px rgba(0,0,0,0.1)"
      }}>
        <Button
          onClick={() => handleViewChange('3D')}
          size="compact"
          overrides={{
            Root: {
              style: {
                backgroundColor: is3D ? "#2855fc" : "#ffffff",
                color: is3D ? "#ffffff" : "#2855fc",
                borderRadius: "6px",
                marginLeft: "2px",
                transition: "all 0.3s ease",
                fontSize: "12px",
                fontWeight: "600",
                ':hover': {
                  backgroundColor: is3D ? "#3b82f6" : "rgba(96, 165, 250, 0.1)"
                }
              }
            }
          }}
        >
          3D
        </Button>        
        <Button
          onClick={() => handleViewChange('2D')}
          size="compact"
          overrides={{
            Root: {
              style: {
                backgroundColor: is2D ? "#2855fc" : "#ffffff",
                color: is2D ? "#ffffff" : "#2855fc",
                borderRadius: "6px",
                marginRight: "2px",
                transition: "all 0.3s ease",
                fontSize: "12px",
                fontWeight: "600",
                ':hover': {
                  backgroundColor: is2D ? "#3b82f6" : "rgba(96, 165, 250, 0.1)"
                }
              }
            }
          }}
        >
          2D
        </Button>
      </div>

                  {/* 渲染区域 */}
                  <div style={{ 
                    position: 'relative',
                    flex: 1,
                    width: '100%',
                    height: '100%',
                    minWidth: 0,
                    minHeight: 0,
                    overflow: 'hidden'
                  }}>
                    {/* 画布区域 - 同时渲染两个组件，但只显示一个 */}
                    <div style={{ 
                      width: '100%',
                      height: '100%',
                      minWidth: 0,
                      minHeight: 0,
                      position: 'relative',
                      overflow: 'hidden'
                    }}>
                      {/* 3D画布 - 始终渲染但控制显示 */}
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        display: is3D ? 'block' : 'none'
                      }}>
                        <Canvas3D isActive={is3D} />
                      </div>
                      
                      {/* 2D画布 - 始终渲染但控制显示 */}
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        display: is2D ? 'block' : 'none'
                      }}>
                        <Canvas2D />
                      </div>
                    </div>
                    
                    {/* 3D 视图的模型控制已迁移至导入地形面板 */}
                    {!is3D && <Toolbar is3D={false} />}
                  </div>
    </div>
  )
}
