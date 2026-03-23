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
import {
  tableContainerStyle,
  tableStyle,
  tableHeaderStyle,
  tableCellStyle,
  tableInputStyle
} from "~/styles/tableStyles"

interface NormalizedPoint {
  x: number
  y: number
  z: number
}

interface NormalizedHole {
  index: number
  collar: NormalizedPoint   // 孔口
  bottom: NormalizedPoint   // 孔底
  height: number            // 炮孔高度（长度）
}

// 安全格式化数字，默认保留1位小数
const formatNumber = (value: number, digits: number = 1) =>
  Number.isFinite(value) ? Number(value).toFixed(digits) : ""

// 将后端返回的各种格式统一转换为标准的 NormalizedHole
const normalizeHoleData = (hole: any, index: number): NormalizedHole => {
  let collar: NormalizedPoint = { x: 0, y: 0, z: 0 }
  let bottom: NormalizedPoint = { x: 0, y: 0, z: 0 }

  // 对象格式优先：可能包含 x1,y1,z1,x2,y2,z2 或 collar/bottom
  if (typeof hole === "object" && hole !== null && !Array.isArray(hole)) {
    if ("x1" in hole || "y1" in hole || "z1" in hole || "x2" in hole || "y2" in hole || "z2" in hole) {
      collar = {
        x: Number(hole.x1 ?? 0),
        y: Number(hole.y1 ?? 0),
        z: Number(hole.z1 ?? 0)
      }
      bottom = {
        x: Number(hole.x2 ?? collar.x),
        y: Number(hole.y2 ?? collar.y),
        z: Number(hole.z2 ?? collar.z)
      }
    } else if ("collar" in hole || "bottom" in hole) {
      const c = (hole as any).collar ?? {}
      const b = (hole as any).bottom ?? {}
      collar = {
        x: Number(c.x ?? 0),
        y: Number(c.y ?? 0),
        z: Number(c.z ?? 0)
      }
      bottom = {
        x: Number(b.x ?? collar.x),
        y: Number(b.y ?? collar.y),
        z: Number(b.z ?? collar.z)
      }
    } else {
      // 退化为单点
      const x = Number((hole as any).x ?? (hole as any)[0] ?? 0)
      const y = Number((hole as any).y ?? (hole as any)[1] ?? 0)
      const z = Number((hole as any).z ?? (hole as any)[2] ?? 0)
      collar = { x, y, z }
      bottom = { x, y, z }
    }
  } else if (Array.isArray(hole)) {
    const x = Number(hole[0] ?? 0)
    const y = Number(hole[1] ?? 0)
    const z = Number(hole[2] ?? 0)
    collar = { x, y, z }
    bottom = { x, y, z }
  }

  const dx = bottom.x - collar.x
  const dy = bottom.y - collar.y
  const dz = bottom.z - collar.z
  const height = Math.sqrt(dx * dx + dy * dy + dz * dz)

  return {
    index,
    collar,
    bottom,
    height
  }
}

export default function AutoHole() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [holeTableData, setHoleTableData] = useState<NormalizedHole[]>([])
  const [selectedHoleIndex, setSelectedHoleIndex] = useState<number | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const pageSize = 10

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
      setHoleTableData([])
      setSelectedHoleIndex(null)
      setHasUnsavedChanges(false)
      // 重置 blastAreaStore 中的数据（包括 upperBoundaryData）
      resetBlastAreaState()
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetBlastAreaState])

  // 根据当前表格数据刷新 Canvas 中的炮孔显示
  const updateCanvasHoles = useCallback(
    (holes: NormalizedHole[], highlightIndex?: number | null) => {
      if (!holes || holes.length === 0) {
        eventBus.emit("displayHoles", { holes: [], color: [0, 1, 0], is3D: true })
        return
      }

      const payload = holes.map((h) => ({
        collar: { ...h.collar },
        bottom: { ...h.bottom }
      }))

      eventBus.emit("displayHoles", {
        holes: payload,
        color: [0, 1, 0], // 绿色
        is3D: true,
        highlightIndex: highlightIndex ?? undefined // 使用 1-based 序号
      })
    },
    []
  )

  // 编辑表格单元格
  const handleHoleFieldChange = useCallback(
    (rowIndex: number, field: "collar" | "bottom" | "height", axis?: "x" | "y" | "z", value?: string) => {
      setHoleTableData((prev) => {
        const next = prev.map((h) => ({ ...h, collar: { ...h.collar }, bottom: { ...h.bottom } }))
        const target = next[rowIndex]
        if (!target) return prev

        if (field === "height") {
          const newHeight = Number(value)
          if (!Number.isFinite(newHeight) || newHeight <= 0) {
            target.height = 0
          } else {
            // 按原有方向缩放到底点
            const dx = target.bottom.x - target.collar.x
            const dy = target.bottom.y - target.collar.y
            const dz = target.bottom.z - target.collar.z
            const oldLen = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
            const scale = newHeight / oldLen
            target.bottom = {
              x: target.collar.x + dx * scale,
              y: target.collar.y + dy * scale,
              z: target.collar.z + dz * scale
            }
            target.height = newHeight
          }
        } else if (axis) {
          const num = Number(value)
          if (!Number.isFinite(num)) return prev
          target[field][axis] = num

          // 重新计算高度
          const dx = target.bottom.x - target.collar.x
          const dy = target.bottom.y - target.collar.y
          const dz = target.bottom.z - target.collar.z
          target.height = Math.sqrt(dx * dx + dy * dy + dz * dz)
        }

        // 标记有未保存修改
        setHasUnsavedChanges(true)
        // 同步更新 Canvas
        updateCanvasHoles(next, selectedHoleIndex)
        return next
      })
    },
    [selectedHoleIndex, updateCanvasHoles]
  )

  // 点击行，高亮对应炮孔
  const handleRowClick = useCallback(
    (index: number) => {
      setSelectedHoleIndex(index)
      updateCanvasHoles(holeTableData, index)
    },
    [holeTableData, updateCanvasHoles]
  )

  // 分页数据
  const totalPages = Math.max(1, Math.ceil(holeTableData.length / pageSize))
  const currentData = holeTableData.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(1)
  }, [currentPage, totalPages])

  const handlePageChange = (page: number) => {
    if (page < 1) page = 1
    if (page > totalPages) page = totalPages
    setCurrentPage(page)
  }

  // 手动修改后保存到 localStorage
  const handleSaveToLocalStorage = useCallback(() => {
    if (!hasUnsavedChanges || holeTableData.length === 0) return

    try {
      const payload = holeTableData.map((h) => ({
        index: h.index,
        collar: h.collar,
        bottom: h.bottom,
        height: h.height
      }))
      localStorage.setItem("slope-auto-holes", JSON.stringify(payload))
      setHasUnsavedChanges(false)
      console.log("[AutoHole] 已将手动修改后的炮孔信息保存到 localStorage")
    } catch (err) {
      console.warn("[AutoHole] 保存炮孔信息到 localStorage 失败:", err)
    }
  }, [hasUnsavedChanges, holeTableData])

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
        const rejectResult = data.result?.reject || {}
        let resultMsg = `布孔成功！共生成 ${holes.length} 个炮孔`
        if (rejectResult.holes_csv_path) {
          resultMsg += `\n炮孔数据已导出`
        }
        setResult(resultMsg)

        // 规范化炮孔数据，用于在面板中表格展示 & Canvas 渲染
        const normalized = holes.map((hole: any, idx: number) =>
          normalizeHoleData(hole, idx + 1)
        )
        setHoleTableData(normalized)
        setCurrentPage(1)
        setSelectedHoleIndex(null)
        setHasUnsavedChanges(false)
        
        // 通知 Canvas3D 显示炮孔（使用规范化后的 collar / bottom 数据）
        if (normalized.length > 0) {
          console.log("[AutoHole] 发送 displayHoles 事件，数据格式:", is3D ? "3D" : "2D")
          updateCanvasHoles(normalized, null)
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

          {/* 炮孔结果表格 */}
          {holeTableData.length > 0 && (
            <Block marginTop="1rem" marginBottom="0.75rem">
              <Block
                $style={{
                  ...sectionTitleContainerStyle,
                  marginBottom: "6px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <div style={sectionTitleBarStyle} />
                <span style={sectionTitleStyle}>炮孔坐标</span>
              </Block>
              <div style={{ ...tableContainerStyle, maxHeight: "260px", overflowY: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={{ ...tableHeaderStyle, width: '45px' }} rowSpan={2}>序号</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }} colSpan={3}>孔口坐标(m)</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }} colSpan={3}>孔底坐标(m)</th>
                    </tr>
                    <tr>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>x1</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>y1</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>z1</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>x2</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>y2</th>
                      <th style={{ ...tableHeaderStyle, width: '55px' }}>z2</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentData.map((hole, localIdx) => {
                      const globalIdx = (currentPage - 1) * pageSize + localIdx
                      const isActive = selectedHoleIndex === hole.index
                      const rowStyle = isActive
                        ? { backgroundColor: "rgba(66, 153, 225, 0.08)" }
                        : undefined

                      return (
                        <tr
                          key={hole.index}
                          style={rowStyle}
                          onClick={() => handleRowClick(hole.index)}
                        >
                          <td style={tableCellStyle}>{hole.index}</td>
                          <td style={tableCellStyle}>
                            <input
                              style={tableInputStyle}
                              value={formatNumber(hole.collar.x)}
                              onChange={(e) =>
                                handleHoleFieldChange(globalIdx, "collar", "x", e.target.value)
                              }
                            />
                          </td>
                          <td style={tableCellStyle}>
                            <input
                              style={tableInputStyle}
                              value={formatNumber(hole.collar.y)}
                              onChange={(e) =>
                                handleHoleFieldChange(globalIdx, "collar", "y", e.target.value)
                              }
                            />
                          </td>
                          <td style={tableCellStyle}>
                            <input
                              style={tableInputStyle}
                              value={formatNumber(hole.collar.z)}
                              onChange={(e) =>
                                handleHoleFieldChange(globalIdx, "collar", "z", e.target.value)
                              }
                            />
                          </td>
                          <td style={tableCellStyle}>
                            <input
                              style={tableInputStyle}
                              value={formatNumber(hole.bottom.x)}
                              onChange={(e) =>
                                handleHoleFieldChange(globalIdx, "bottom", "x", e.target.value)
                              }
                            />
                          </td>
                          <td style={tableCellStyle}>
                            <input
                              style={tableInputStyle}
                              value={formatNumber(hole.bottom.y)}
                              onChange={(e) =>
                                handleHoleFieldChange(globalIdx, "bottom", "y", e.target.value)
                              }
                            />
                          </td>
                          <td style={tableCellStyle}>
                            <input
                              style={tableInputStyle}
                              value={formatNumber(hole.bottom.z)}
                              onChange={(e) =>
                                handleHoleFieldChange(globalIdx, "bottom", "z", e.target.value)
                              }
                            />
                          </td>
                          {/* 删除炮孔高度列 */}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: "0.75rem", gap: "0.25rem", alignItems: "center" }}>
                  <button
                    onClick={() => handlePageChange(1)}
                    disabled={currentPage === 1}
                    style={{
                      padding: "2px 6px",
                      backgroundColor: currentPage === 1 ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === 1 ? "not-allowed" : "pointer",
                      fontSize: "10px"
                    }}
                  >
                    首页
                  </button>
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    style={{
                      padding: "2px 6px",
                      backgroundColor: currentPage === 1 ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === 1 ? "not-allowed" : "pointer",
                      fontSize: "10px"
                    }}
                  >
                    上一页
                  </button>
                  <span style={{ padding: "2px 6px", color: "#666", fontSize: "10px" }}>
                    <input
                      type="number"
                      min="1"
                      max={totalPages}
                      value={currentPage}
                      onChange={(e) => {
                        const page = parseInt(e.target.value)
                        if (page >= 1 && page <= totalPages) {
                          handlePageChange(page)
                        }
                      }}
                      style={{
                        width: "35px",
                        textAlign: "center",
                        marginRight: "4px",
                        padding: "2px",
                        border: "1px solid #d9d9d9",
                        borderRadius: "4px",
                        fontSize: "10px"
                      }}
                    />
                    / {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    style={{
                      padding: "2px 6px",
                      backgroundColor: currentPage === totalPages ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                      fontSize: "10px"
                    }}
                  >
                    下一页
                  </button>
                  <button
                    onClick={() => handlePageChange(totalPages)}
                    disabled={currentPage === totalPages}
                    style={{
                      padding: "2px 6px",
                      backgroundColor: currentPage === totalPages ? "#d9d9d9" : "#1890ff",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                      fontSize: "10px"
                    }}
                  >
                    尾页
                  </button>
                </div>
              )}

              {/* 手动保存按钮 */}
              <Block marginTop="0.75rem">
                <div
                  className={css(hasUnsavedChanges ? primaryButtonStyle : primaryDisabledStyle)}
                  onClick={hasUnsavedChanges ? handleSaveToLocalStorage : undefined}
                >
                  <div style={hasUnsavedChanges ? primaryButtonTextStyle : disabledTextStyle}>
                    手动修改后请点击保存
                  </div>
                </div>
              </Block>
            </Block>
          )}
        </Block>
      </Scrollable>
    </Block>
  )
}
