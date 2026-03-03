import React, { useState, useCallback, useEffect } from "react"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useSelectionStore } from "~/store/selectionStore"
import { useAutoHoleStore } from "~/store/autoHoleStore"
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
  const [holePattern, setHolePattern] = useState<'adaptive' | 'rectangular' | 'plum'>('adaptive')

  // 从 store 获取数据和重置方法
  const upperBoundaryData = useBlastAreaStore((state) => state.upperBoundaryData)
  const resetBlastAreaState = useBlastAreaStore((state) => state.resetState)
  const selectionPoints = useSelectionStore((state) => state.points)
  
  // 使用持久化store管理result状态
  const result = useAutoHoleStore((state) => state.result)
  const setResult = useAutoHoleStore((state) => state.setResult)
  const resetAutoHoleState = useAutoHoleStore((state) => state.resetState)

  // 组件挂载时检查是否有模型，如果没有模型则清除布孔数据
  useEffect(() => {
    // 检查是否有模型文件名（表示已加载模型）
    const hasModel = sessionStorage.getItem('currentModelFileName')
    if (!hasModel) {
      console.log("[AutoHole] 页面加载时未检测到模型，清除布孔数据")
      sessionStorage.removeItem('holes_data')
      resetBlastAreaState()
      resetAutoHoleState()
    }
  }, [resetBlastAreaState, resetAutoHoleState])

  // 检查是否有足够的数据进行布孔
  // upper_slope: 坡顶点（手动选的点，type='top'）
  // upper_boundary: 上边界线（后端识别返回的）
  const slopeTopPoints = selectionPoints.filter((p) => p.type === "top")
  const hasValidData = upperBoundaryData.length >= 2 && slopeTopPoints.length >= 3

  // 监听一键清除事件，重置布孔结果状态和store数据
  useEffect(() => {
    const handleClearAll = () => {
      resetAutoHoleState()
      setIsProcessing(false)
      // 重置 blastAreaStore 中的数据（包括 upperBoundaryData）
      resetBlastAreaState()
      // 注意：不清除 sessionStorage 中的炮孔数据，因为一键清除只清除爆区规划数据
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetBlastAreaState, resetAutoHoleState])

  // 监听模型更新事件，清除布孔数据
  useEffect(() => {
    const handleModelUpdate = () => {
      console.log("[AutoHole] 模型更新，清除布孔数据")
      resetAutoHoleState()
      setIsProcessing(false)
      // 清除 sessionStorage 中的炮孔数据
      sessionStorage.removeItem('holes_data')
      // 重置 blastAreaStore（包括上边界线数据）
      resetBlastAreaState()
    }
    const unsubscribe = eventBus.on('modelLoadComplete', handleModelUpdate)
    return () => unsubscribe()
  }, [resetBlastAreaState, resetAutoHoleState])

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
        const rejectResult = data.result?.reject || {}
        
        // 用于渲染的炮孔：优先使用 holes_3d（真正的3D炮孔）
        const holes = holes3d.length > 0 ? holes3d : holes2d
        const is3D = holes.length > 0 && Array.isArray(holes[0]) && holes[0].length === 3
        
        console.log("[AutoHole] ===== 炮孔数据分析 =====")
        console.log("[AutoHole] holes_3d数量:", holes3d.length)
        console.log("[AutoHole] holes_2d数量:", holes2d.length)
        
        // 分析 holes_by_row 的数据结构
        if (rejectResult.holes_by_row && rejectResult.holes_by_row.length > 0) {
          const totalPointsInRows = rejectResult.holes_by_row.reduce((sum: number, row: any[]) => sum + row.length, 0)
          console.log("[AutoHole] holes_by_row排数:", rejectResult.holes_by_row.length)
          console.log("[AutoHole] holes_by_row总点数:", totalPointsInRows)
          
          // 打印前3排的详细信息
          rejectResult.holes_by_row.slice(0, 3).forEach((row: any[], idx: number) => {
            console.log(`  第${idx + 1}排: ${row.length}个点`)
            if (row.length > 0) {
              const firstPoint = row[0]
              const isArray = Array.isArray(firstPoint)
              const pointDim = isArray ? firstPoint.length : 'unknown'
              console.log(`    第一个点:`, firstPoint, `(${isArray ? pointDim + 'D数组' : '对象'})`)
            }
          })
          
          // 判断数据关系
          if (totalPointsInRows === holes3d.length) {
            console.log("[AutoHole] ✓ holes_by_row总点数 = holes_3d数量，可能是同一批数据")
          } else {
            console.log("[AutoHole] ⚠️ holes_by_row总点数(", totalPointsInRows, ") ≠ holes_3d数量(", holes3d.length, ")")
            console.log("[AutoHole]    holes_by_row可能包含辅助点或投影点")
          }
        }
        
        console.log("[AutoHole] 用于渲染的炮孔数量:", holes.length, is3D ? "(3D)" : "(2D)")
        
        if (holes.length > 0) {
          console.log("[AutoHole] 渲染数据第一个炮孔:", holes[0])
          console.log("[AutoHole] 渲染数据最后一个炮孔:", holes[holes.length - 1])
        }
        console.log("[AutoHole] =========================")
        
        console.log("[AutoHole] 解析到炮孔数量:", holes.length, is3D ? "(3D坐标)" : "(2D坐标)")
        
        // 保存炮孔数据到sessionStorage，供起爆网络组件使用
        try {
          const holesData = {
            timestamp: Date.now(), // 添加时间戳
            holes_3d: holes3d,  // 真正的3D炮孔（用于渲染和起爆网络计算）
            holes_2d: holes2d,  // 2D炮孔坐标
            all_holes: rejectResult.holes_by_row || [],  // 按排分组的所有点（包含辅助点）
            free_face_points: requestData.upper_boundary || [],  // 自由面点（上边界线）
            all_full_lines: rejectResult.all_full_lines || [],  // 布孔线
            vertices: rejectResult.vertices_xy || null  // 爆区轮廓
          }
          
          sessionStorage.setItem('holes_data', JSON.stringify(holesData))
          console.log("[AutoHole] ===== 数据保存到sessionStorage =====")
          console.log("[AutoHole] 时间戳:", new Date(holesData.timestamp).toLocaleString())
          console.log("[AutoHole] holes_3d (真正的炮孔):", holes3d.length, "个")
          console.log("[AutoHole] holes_by_row (所有点):", rejectResult.holes_by_row?.reduce((sum: number, row: any[]) => sum + row.length, 0) || 0, "个")
          console.log("[AutoHole] 说明: holes_by_row包含布孔线上的所有点，holes_3d才是真正的炮孔")
          console.log("[AutoHole] ====================================")
        } catch (saveError) {
          console.error("[AutoHole] 保存炮孔数据失败:", saveError)
        }
        
        // 显示详细结果信息
        const counts = data.counts || {}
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
          {/* 布孔条件标题 */}
          <Block marginBottom="0.5rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>布孔条件</span>
            </Block>
          </Block>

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

          {/* 布孔方式标题 */}
          <Block marginBottom="0.5rem" marginTop="1rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>布孔方式</span>
            </Block>
          </Block>

          {/* 布孔方式选择 - 切换滑块样式 */}
          <Block marginBottom="1rem">
            <Block 
              $style={{ 
                position: "relative",
                display: "flex",
                backgroundColor: "#ffffff",
                borderRadius: "18px",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
                padding: "2px",
                overflow: "hidden"
              }}
            >
              {/* 滑动背景指示器 */}
              <Block 
                $style={{ 
                  position: "absolute",
                  top: "2px",
                  left: holePattern === 'adaptive' ? "2px" : holePattern === 'rectangular' ? "calc(33.333% + 0.67px)" : "calc(66.666% + 1.33px)",
                  width: "calc(33.333% - 1.33px)",
                  height: "calc(100% - 4px)",
                  backgroundColor: "#2855fc",
                  borderRadius: "18px",
                  transition: "left 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  zIndex: 0,
                  pointerEvents: "none"
                }}
              />

              {/* 智能自适应 */}
              <Block 
                $style={{ 
                  flex: 1,
                  padding: "8px 0",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "color 0.2s ease, font-weight 0.2s ease",
                  borderRadius: "18px",
                  color: holePattern === 'adaptive' ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: holePattern === 'adaptive' ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: holePattern === 'adaptive' ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => setHolePattern('adaptive')}
              >
                智能自适应
              </Block>

              {/* 矩形 */}
              <Block 
                $style={{ 
                  flex: 1,
                  padding: "8px 0",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "color 0.2s ease, font-weight 0.2s ease",
                  borderRadius: "18px",
                  color: holePattern === 'rectangular' ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: holePattern === 'rectangular' ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: holePattern === 'rectangular' ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => setHolePattern('rectangular')}
              >
                矩形
              </Block>

              {/* 梅花型 */}
              <Block 
                $style={{ 
                  flex: 1,
                  padding: "8px 0",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "color 0.2s ease, font-weight 0.2s ease",
                  borderRadius: "18px",
                  color: holePattern === 'plum' ? "#ffffff" : "#000000",
                  fontSize: "12px",
                  fontWeight: holePattern === 'plum' ? 600 : 500,
                  position: "relative",
                  zIndex: 1,
                  ":hover": {
                    backgroundColor: holePattern === 'plum' ? "transparent" : "rgba(40, 85, 252, 0.08)"
                  }
                }}
                onClick={() => setHolePattern('plum')}
              >
                梅花型
              </Block>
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
