import React, { useState, useCallback, useEffect } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useSelectionStore } from "~/store/selectionStore"
import { getFlaskApiUrl } from "~/utils/apiConfig"
import eventBus from "~/utils/eventBus"
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle
} from "~/styles/buttonStyles"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  successTextStyle,
  errorTextStyle,
  successBoxStyle,
  errorBoxStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle
} from "~/styles/typographyStyles"

export default function AutoHole() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  // 从 store 获取数据和重置方法
  const upperBoundaryData = useBlastAreaStore((state) => state.upperBoundaryData)
  const resetBlastAreaState = useBlastAreaStore((state) => state.resetState)
  const selectionPoints = useSelectionStore((state) => state.points)

  // 检查是否有足够的数据进行布孔
  // upper_slope: 坡顶点（手动选的点，type='top'）
  // upper_boundary: 上边界线（后端识别返回的）
  const slopeTopPoints = selectionPoints.filter((p) => p.type === "top")
  const hasValidData = upperBoundaryData.length >= 2 && slopeTopPoints.length >= 3

  // 监听一键清除事件，重置布孔结果状态和store数据
  useEffect(() => {
    const handleClearAll = () => {
      setResult(null)
      setIsProcessing(false)
      // 重置 blastAreaStore 中的数据（包括 upperBoundaryData）
      resetBlastAreaState()
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetBlastAreaState])

  // 一键布孔处理函数
  const handleAutoHole = useCallback(async () => {
    if (!hasValidData) {
      setResult("数据不足：需要至少2个上边界点和3个坡顶标记点")
      return
    }

    setIsProcessing(true)
    setResult(null)

    try {
      // 准备数据：按后端期望的格式
      // upper_boundary: 上边界线点（后端识别的）
      // upper_slope: 坡顶标记点（手动选的）
      const requestData = {
        upper_boundary: upperBoundaryData.map((pt) => ({
          x: pt.x,
          y: pt.y,
          z: pt.z || 0
        })),
        upper_slope: slopeTopPoints.map((pt) => ({
          x: pt.x,
          y: pt.y,
          z: pt.z || 0
        })),
        hole_spacing: 1.0  // 孔间距，后续可以做成可配置
      }

      console.log("[AutoHole] 发送布孔请求，数据:", requestData)

      // 调用正确的后端接口
      const apiUrl = getFlaskApiUrl("/receive_upper_points")
      console.log("[AutoHole] 请求URL:", apiUrl)
      
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestData)
      })

      console.log("[AutoHole] 响应状态:", response.status, response.statusText)

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`)
      }

      const data = await response.json()
      console.log("[AutoHole] 后端返回数据:", data)

      if (data.success) {
        // 优先使用3D炮孔坐标，如果没有则使用2D坐标
        const holes3d = data.result?.holes_3d || []
        const holes2d = data.result?.holes || []
        const holes = holes3d.length > 0 ? holes3d : holes2d
        const is3D = holes3d.length > 0
        
        console.log("[AutoHole] 解析到炮孔数量:", holes.length, is3D ? "(3D坐标)" : "(2D坐标)")
        
        // 显示详细结果信息
        const counts = data.counts || {}
        const rejectResult = data.result?.reject || {}
        let resultMsg = `布孔成功！共生成 ${holes.length} 个炮孔`
        if (rejectResult.holes_csv_path) {
          resultMsg += `\n炮孔数据已导出`
        }
        setResult(resultMsg)
        
        // 通知 Canvas3D 显示炮孔
        if (holes.length > 0) {
          console.log("[AutoHole] 发送 displayHoles 事件，数据格式:", is3D ? "3D" : "2D")
          eventBus.emit('displayHoles', {
            holes: holes,
            color: [0, 1, 0],  // 绿色
            is3D: is3D
          })
        }
      } else {
        console.error("[AutoHole] 后端返回失败:", data.error)
        setResult(`布孔失败: ${data.error || "未知错误"}`)
      }
    } catch (error) {
      console.error("[AutoHole] 布孔请求出错:", error)
      setResult(`布孔出错: ${error instanceof Error ? error.message : "未知错误"}`)
    } finally {
      console.log("[AutoHole] 请求完成，重置 isProcessing")
      setIsProcessing(false)
    }
  }, [hasValidData, slopeTopPoints, upperBoundaryData])

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block
        $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.4rem 1.5rem 0.6rem",
        }}
      >
        <Block $style={{
          ...panelTitleContainerStyle,
          paddingBottom: "7px",
        }}>
          <span style={panelTitleNumberStyle}>9</span>
          <span style={panelTitleStyle}>一键布孔</span>
        </Block>
        <Block
          onClick={() => setIsSidebarOpen(false)}
          $style={{ cursor: "pointer", display: "flex" }}
        >
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <Block padding="0 1.5rem">
          {/* 数据状态提示 - 简化显示 */}
          <Block marginBottom="1rem">
            <Block $style={{ 
              ...slopeTopPoints.length >= 3 ? successTextStyle : errorTextStyle,
              marginBottom: "4px" 
            }}>
              坡顶标记点: {slopeTopPoints.length} 个 {slopeTopPoints.length >= 3 ? "✓" : "(需≥3个)"}
            </Block>
            <Block $style={{ 
              ...upperBoundaryData.length >= 2 ? successTextStyle : errorTextStyle,
              marginBottom: "8px"
            }}>
              上边界线点: {upperBoundaryData.length} 个 {upperBoundaryData.length >= 2 ? "✓" : "(需≥2个)"}
            </Block>
          </Block>

          {/* 一键布孔按钮 - 布孔中状态也使用主按钮样式 */}
          <div
            className={css(hasValidData ? primaryButtonStyle : primaryDisabledStyle)}
            onClick={hasValidData && !isProcessing ? handleAutoHole : undefined}
            style={isProcessing ? { cursor: "wait" } : undefined}
          >
            <div style={hasValidData ? primaryButtonTextStyle : disabledTextStyle}>
              {isProcessing ? "布孔中..." : "一键布孔"}
            </div>
          </div>

          {/* 结果显示 */}
          {result && (
            <Block
              marginTop="1rem"
              $style={result.includes("成功") ? successBoxStyle : errorBoxStyle}
            >
              {result}
            </Block>
          )}
        </Block>
      </Scrollable>
    </Block>
  )
}
