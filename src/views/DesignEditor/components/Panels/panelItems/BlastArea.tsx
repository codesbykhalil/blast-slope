import React, { useState, useCallback, useRef, useMemo, useEffect } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { createPortal } from "react-dom"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import eventBus from "~/utils/eventBus"
import { useSelectionStore } from "~/store/selectionStore"
import { useToolbarStore } from "~/store/toolbarStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { getFlaskApiUrl } from "~/utils/apiConfig"
import {
  buttonBaseStyle,
  buttonTextStyle,
  buttonContainerStyle,
  primaryButtonStyle,
  primaryButtonStyleWithPosition,
  primaryButtonTextStyle,
  secondaryButtonStyle,
  secondaryButtonTextStyle,
  auxiliaryButtonStyle,
  auxiliaryButtonTextStyle,
  primaryDisabledStyle,
  auxiliaryDisabledStyle,
  disabledTextStyle,
  deleteButtonStyle,
  deleteButtonHoverHandlers,
  disabledButtonStyle,
  disabledButtonTextStyle,
  baseUIButtonOverrides,
  baseUISelectedButtonOverrides,
  baseUIDangerButtonOverrides
} from "~/styles/buttonStyles"
import {
  tableContainerStyle,
  tableStyle,
  tableHeaderStyle,
  tableCellStyle,
  tableInputStyle,
  deleteButtonStyle as tableDeleteButtonStyle,
  deleteButtonHoverHandlers as tableDeleteButtonHoverHandlers,
  typeCellStyle,
  typeIndicatorStyle,
  typeDotStyle,
  typeDotTopStyle,
  typeDotBottomStyle,
  typeDotHintStyle
} from "~/styles/tableStyles"
import {
  containerSpacingStyle,
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  labelStyle
} from "~/styles/typographyStyles"


export default function BlastArea() {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const selectionPoints = useSelectionStore((state) => state.points)
  const isSelectingPoints = useToolbarStore((state) => state.isSelectingPoints)
  const setIsSelectingPoints = useToolbarStore((state) => state.setIsSelectingPoints)
  
  // 使用持久化的store管理数据
  const {
    coordTableData,
    slopeTopData,
    slopeBottomData,
    upperBoundaryData,
    lowerBoundaryData,
    blastAreaDrawEnabled,
    slopeDrawEnabled,
    blastBoundaryLoopSignature,
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    setCoordTableData,
    setSlopeTopData,
    setSlopeBottomData,
    setUpperBoundaryData,
    setLowerBoundaryData,
    setBlastAreaDrawEnabled,
    setSlopeDrawEnabled,
    setParamValues,
    setBlastBoundaryLoop,
    boundaryConfigSignature,
    boundarySegmentTypes,
    setBoundaryConfig,
    resetState
  } = useBlastAreaStore()
  
  // 确认弹窗状态
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  
  // 分页状态
  const [coordTablePage, setCoordTablePage] = useState(0)
  const [slopeTopPage, setSlopeTopPage] = useState(0)
  const [slopeBottomPage, setSlopeBottomPage] = useState(0)
  const PAGE_SIZE = 4
  
  // 定义颜色主题（仅用于非按钮相关的样式）
  const colors = {
    dangerBackground: '#fff2f0',
    success: '#28a745',
    successBackground: '#f0fff4',
    warning: '#dc3545',
    warningBackground: '#fff5f5',
    tableHeader: '#f8f8fb',
    tableBorder: '#ddd',
    inputText: '#111827',
    inputCaret: '#2D3748'
  }

  // 使用公共样式中的BaseUI overrides
  const buttonOverrides = baseUIButtonOverrides
  const selectedButtonOverrides = baseUISelectedButtonOverrides
  const dangerButtonOverrides = baseUIDangerButtonOverrides

  const inputOverrides = {
    Input: {
      style: {
        width: "100%",
        textAlign: "center",
        border: "none",
        outline: "none",
        padding: "6px 0",
        backgroundColor: "transparent",
        color: colors.inputText,
        caretColor: colors.inputCaret,
        fontSize: "12px"
      }
    }
  }
  
  const [selectedModes, setSelectedModes] = useState<string[]>([])

  // 本地输入状态管理
  const [localInputs, setLocalInputs] = useState<{[key: string]: string}>({})
  const [editedPoints, setEditedPoints] = useState<Set<string>>(new Set())

  // 边界选择模块状态（方案5：弹窗内线段选择 + 下拉菜单设置类型）
  const [showBlastAreaPlane, setShowBlastAreaPlane] = useState(false)
  const [blastAreaPlaneAvailable, setBlastAreaPlaneAvailable] = useState(false)
  const [hasBoundaryLineModified, setHasBoundaryLineModified] = useState(false)
  const [showSlopeLinesInCanvas, setShowSlopeLinesInCanvas] = useState(false)

  // 线段类型配置（方案5：一次只编辑“线段”，不编辑端点）
  type BoundarySegmentType = "FREE" | "VARIABLE" | "PERMANENT"
  const [segmentTypes, setSegmentTypes] = useState<BoundarySegmentType[]>([])
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | null>(null)
  const initialSegmentTypesRef = useRef<BoundarySegmentType[]>([])

  // Popup 布局常量（与 Network 顺序图弹窗一致）
  const SIDEBAR_ICON_WIDTH = 60
  const SIDEBAR_PANEL_WIDTH = 364
  const SIDEBAR_WIDTH = SIDEBAR_ICON_WIDTH + SIDEBAR_PANEL_WIDTH
  const NAVBAR_HEIGHT = 56

  // 2D canvas 弹窗内：绘制/拾取爆区边界线段
  const blastBoundaryCanvasWrapRef = useRef<HTMLDivElement | null>(null)
  const blastBoundaryCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const segmentScreenCacheRef = useRef<Array<{ x1: number; y1: number; x2: number; y2: number }>>([])

  // 线段类型切换弹窗锚点（屏幕坐标）
  const [segmentTypePopoverAnchor, setSegmentTypePopoverAnchor] = useState<{ x: number; y: number } | null>(null)

  // 路径A（用于爆区边界图）：与 createBlastAreaClosedLoop 一致的数据拓扑
  // 坡顶段来自“框选爆区平面范围”表格中的坡顶部分，后半段来自后端上边界线
  const blastBoundarySegments = useMemo(() => {
    // 优先使用“刚刚发给 Canvas 的闭环数据”（持久化）保证同源
    const slopeTopPoints = blastBoundaryLoopSlopeTopPoints?.length
      ? blastBoundaryLoopSlopeTopPoints
      : coordTableData
          .slice(0, Math.max(0, coordTableData.length - 2))
          .map((p, idx) => ({ id: idx + 1, x: p.x, y: p.y, z: 0 }))

    const upperPoints = blastBoundaryLoopUpperBoundaryPoints?.length
      ? blastBoundaryLoopUpperBoundaryPoints
      : upperBoundaryData

    const sortedTopPoints = [...slopeTopPoints].sort((a, b) => (a.id || 0) - (b.id || 0))
    const sortedUpperPoints = [...upperPoints].sort((a, b) => (a.id || 0) - (b.id || 0))

    if (!sortedTopPoints.length || !sortedUpperPoints.length) return []

    const loopPoints: Array<{ x: number; y: number }> = []
    sortedTopPoints.forEach((p) => loopPoints.push({ x: p.x, y: p.y }))
    loopPoints.push({ x: sortedUpperPoints[0].x, y: sortedUpperPoints[0].y })
    for (let i = 1; i < sortedUpperPoints.length; i++) {
      loopPoints.push({ x: sortedUpperPoints[i].x, y: sortedUpperPoints[i].y })
    }
    loopPoints.push({ x: sortedTopPoints[0].x, y: sortedTopPoints[0].y })

    const segments: Array<{ start: { x: number; y: number }; end: { x: number; y: number } }> = []
    for (let i = 0; i < loopPoints.length - 1; i++) {
      segments.push({
        start: loopPoints[i],
        end: loopPoints[i + 1],
      })
    }
    return segments
  }, [
    blastBoundaryLoopSlopeTopPoints,
    blastBoundaryLoopUpperBoundaryPoints,
    coordTableData,
    upperBoundaryData
  ])

  // 与上方拼环逻辑同源：用于定义线段分段范围
  const blastBoundaryTopPointCount = useMemo(() => {
    if (blastBoundaryLoopSlopeTopPoints?.length) return blastBoundaryLoopSlopeTopPoints.length
    return Math.max(0, coordTableData.length - 2)
  }, [blastBoundaryLoopSlopeTopPoints, coordTableData])
  const blastBoundaryUpperPointCount = useMemo(() => {
    if (blastBoundaryLoopUpperBoundaryPoints?.length) return blastBoundaryLoopUpperBoundaryPoints.length
    return upperBoundaryData.length
  }, [blastBoundaryLoopUpperBoundaryPoints, upperBoundaryData.length])

  const buildDefaultSegmentTypes = useCallback((segLen: number): BoundarySegmentType[] => {
    const topSegmentCount = Math.max(0, blastBoundaryTopPointCount - 1)
    const upperSegmentStart = topSegmentCount + 1 // 跳过 topLast -> upperFirst 连接段
    const upperSegmentEnd = upperSegmentStart + Math.max(0, blastBoundaryUpperPointCount - 1) // [start, end)
    return Array.from({ length: segLen }, (_, i) =>
      i >= upperSegmentStart && i < upperSegmentEnd ? "FREE" : "VARIABLE"
    ) as BoundarySegmentType[]
  }, [blastBoundaryTopPointCount, blastBoundaryUpperPointCount])

  const boundarySignature = useMemo(() => {
    if (!blastBoundarySegments.length) return "0"
    const first = blastBoundarySegments[0]
    const last = blastBoundarySegments[blastBoundarySegments.length - 1]
    return `${blastBoundarySegments.length}|${first.start.x},${first.start.y}|${last.end.x},${last.end.y}`
  }, [blastBoundarySegments])

  const lastBoundarySignatureRef = useRef<string>("")

  const SEGMENT_TYPE_OPTIONS: BoundarySegmentType[] = ["FREE", "VARIABLE", "PERMANENT"]
  const segmentTypeLabelMap: Record<BoundarySegmentType, string> = {
    FREE: "自由面边界",
    VARIABLE: "可变边界",
    PERMANENT: "永久边界"
  }
  const segmentTypeColorMap: Record<BoundarySegmentType, string> = {
    FREE: "#16a34a",
    VARIABLE: "#2563eb",
    PERMANENT: "#dc2626"
  }
  
  // Tooltip状态管理
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{x: number, y: number}>({x: 0, y: 0})

  // 通用输入处理函数
  const createInputHandler = (prefix: string, updateFunction: (id: number, field: 'x' | 'y', value: number) => void) => {
    const handleInputChange = (pointId: number, field: 'x' | 'y', value: string, event?: React.ChangeEvent<HTMLInputElement>) => {
      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      
      // 标记该坐标点已被编辑
      setEditedPoints(prev => new Set(prev).add(key))
      
      // 特殊处理负号输入：如果输入的是负号且光标不在开头，清空并设置负号
      if (value.includes('-') && event) {
        const input = event.target
        const cursorPosition = input.selectionStart || 0
        
        // 如果负号不在开头，说明用户是在中间位置输入的负号
        if (cursorPosition > 0 && value.indexOf('-') > 0) {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))
          // 设置光标到负号后面
          setTimeout(() => {
            input.setSelectionRange(1, 1)
          }, 0)
          return
        }
        
        // 如果负号在开头，正常处理
        if (value === '-') {
          setLocalInputs(prev => ({ ...prev, [key]: '-' }))
          return
        }
      }
      
      // 如果输入的是空值，直接设置
      if (value === '') {
        setLocalInputs(prev => ({ ...prev, [key]: '' }))
        return
      }
      
      // 其他情况：验证是否为有效的数字格式
      if (/^-?\d*\.?\d*$/.test(value)) {
        setLocalInputs(prev => ({ ...prev, [key]: value }))
      }
    }

    const handleInputComplete = (pointId: number, field: 'x' | 'y', value: string) => {
      const numValue = parseFloat(value) || 0
      updateFunction(pointId, field, numValue)
      // 清除本地状态
      const key = prefix ? `${prefix}-${pointId}-${field}` : `${pointId}-${field}`
      setLocalInputs(prev => {
        const newState = { ...prev }
        delete newState[key]
        return newState
      })
    }

    return { handleInputChange, handleInputComplete }
  }

  // 更新坐标数据
  const updateCoordData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = coordTableData.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    );
    setCoordTableData(newData);
  };

  // 更新坡顶数据
  const updateSlopeTopData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = slopeTopData.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    );
    setSlopeTopData(newData);
  };

  // 更新坡脚数据
  const updateSlopeBottomData = (id: number, field: 'x' | 'y', value: number) => {
    const newData = slopeBottomData.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    );
    setSlopeBottomData(newData);
  };

  // 创建各种输入处理器
  const coordInputHandler = createInputHandler('', updateCoordData)
  const slopeTopInputHandler = createInputHandler('slopeTop', updateSlopeTopData)
  const slopeBottomInputHandler = createInputHandler('slopeBottom', updateSlopeBottomData)

  // 处理选择模式切换
  const handleSelectionModeChange = (modeId: string, group: string) => {
    setSelectedModes(prev => {
      if (prev.includes(modeId)) {
        return prev.filter(id => id !== modeId);
      } else {
        return [...prev, modeId];
      }
    });
  }



  // Tooltip处理函数
  const handleTooltipShow = (tooltipId: string, event: React.MouseEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltipPosition({
      x: rect.left + rect.width / 2,
      y: rect.top - 10
    });
    setActiveTooltip(tooltipId);
  };

  const handleTooltipHide = () => {
    setActiveTooltip(null);
  };

  // 添加坐标数据
  const addCoordData = () => {
    const newId = coordTableData.length + 1;
    setCoordTableData([...coordTableData, { id: newId, x: 0, y: 0 }]);
  };

  // 添加坡顶数据
  const addSlopeTopData = () => {
    const newId = slopeTopData.length + 1;
    setSlopeTopData([...slopeTopData, { id: newId, x: 0, y: 0 }]);
  };

  // 添加坡脚数据
  const addSlopeBottomData = () => {
    const newId = slopeBottomData.length + 1;
    setSlopeBottomData([...slopeBottomData, { id: newId, x: 0, y: 0 }]);
  };

  // 检查是否有有效数据
  const hasValidCoordData = coordTableData.some(item => item.x !== 0 || item.y !== 0);
  // 检查是否有边界线数据（用于绘制坡顶线和坡脚线）
  const hasBoundaryData = upperBoundaryData.length > 0 || lowerBoundaryData.length > 0;
  // 检查表格中是否有有效的坡顶坡脚数据（用于显示）
  const hasValidSlopeData = slopeTopData.some(item => item.x !== 0 || item.y !== 0) || 
                           slopeBottomData.some(item => item.x !== 0 || item.y !== 0);
  
  // 检查是否有手动选点数据（用于触发后端API）
  const hasManualSelectionPoints = selectionPoints.length > 0;
  // 后端API调用状态
  const [isProcessing, setIsProcessing] = useState(false);
  const step1Done = hasValidCoordData || hasManualSelectionPoints
  const step2Done = hasBoundaryData
  const step3Done =
    blastBoundarySegments.length > 0 &&
    boundaryConfigSignature === boundarySignature &&
    boundarySegmentTypes.length === blastBoundarySegments.length
  const step1InProgress = (isSelectingPoints || isProcessing) && !step1Done
  const step2InProgress = step1Done && isProcessing && !step2Done
  const step3InProgress = step2Done && !step3Done && showBlastAreaPlane

  const stepWaveClass = css({
    backgroundImage: "linear-gradient(180deg, #22c55e 0%, #86efac 50%, #22c55e 100%)",
    backgroundSize: "100% 200%",
    animationName: {
      "0%": { backgroundPosition: "0% 0%" },
      "100%": { backgroundPosition: "0% 200%" }
    },
    animationDuration: "1.1s",
    animationTimingFunction: "linear",
    animationIterationCount: "infinite"
  })
  
  // 调用后端API处理选点数据
  const callBackendAPI = useCallback(async () => {
    const selectionState = useSelectionStore.getState();
    
    if (selectionState.points.length < 3) {
      console.warn('[BlastArea] 选点数量不足');
      alert('请至少选择3个点形成选区');
      return;
    }
    
    setIsProcessing(true);
    // 本次识别将覆盖旧边界：先重置边界修改态与爆区平面显示可用性
    setHasBoundaryLineModified(false)
    setBlastAreaPlaneAvailable(false)
    setShowBlastAreaPlane(false)
    setSegmentTypes([])
    setSelectedSegmentIndex(null)
    eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
    setShowSlopeLinesInCanvas(false)
    eventBus.emit("setBlastAreaClosedLoopVisible", true)
    
    try {
      console.log('[BlastArea] ===== 开始处理选区数据 =====');
      console.log('[BlastArea] 手动选点数:', selectionState.points.length);
      
      // 第一步：请求Canvas3D扩展选区并生成PLY内容
      // 这会将手动选取的点扩展为多边形内的所有模型顶点
      const expandResult = await new Promise<{ success: boolean; plyContent: string; vertexCount: number; error?: string }>((resolve) => {
        eventBus.emit('expandSelectionAndGeneratePLY', (result: { success: boolean; plyContent: string; vertexCount: number; error?: string }) => {
          resolve(result);
        });
        
        // 超时处理
        setTimeout(() => {
          resolve({ success: false, plyContent: '', vertexCount: 0, error: '请求超时' });
        }, 10000);
      });
      
      if (!expandResult.success) {
        throw new Error(expandResult.error || '扩展选区失败');
      }
      
      console.log('[BlastArea] 扩展选区成功，顶点数:', expandResult.vertexCount);
      
      if (expandResult.vertexCount < 10) {
        console.warn('[BlastArea] 警告：顶点数较少，可能影响后端处理质量');
      }
      
      // 第二步：发送PLY数据到后端
      const blob = new Blob([expandResult.plyContent], { type: 'text/plain' });
      const formData = new FormData();
      formData.append('ply_file', blob, 'selected_region.ply');
      formData.append('generate_type', 'boundary');
      
      const apiUrl = getFlaskApiUrl('/process_slope_ply');
      console.log('[BlastArea] 发送请求到:', apiUrl, '数据大小:', blob.size, 'bytes');
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }
      
      const data = await response.json();
      console.log('[BlastArea] 后端返回数据:', data);
      
      if (data.success) {
        // 处理默认参数（如果后端返回了）
        if (data.default_params) {
          console.log('[BlastArea] 收到默认参数:', data.default_params);
          setParamValues(data.default_params);
          console.log('[BlastArea] 已设置默认参数到store');
        }
        
        // 处理返回的边界线数据
        if (data.slope_boundary_lines && data.slope_boundary_lines.length > 0) {
          console.log('[BlastArea] 收到边界线数据:', data.slope_boundary_lines.length, '条');
          
          // 分离坡顶线和坡脚线
          const upperBoundary = data.slope_boundary_lines.find((line: any) => line.type === 'upper_boundary');
          const lowerBoundary = data.slope_boundary_lines.find((line: any) => line.type === 'lower_boundary');
          
          // 存储边界线数据并填充表格
          if (upperBoundary && upperBoundary.point_info) {
            const upperData = upperBoundary.point_info.map((pt: any, idx: number) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0
            }));
            setUpperBoundaryData(upperData);
            // 同时填充坡顶表格（用于显示）
            setSlopeTopData(upperData.map((pt: any) => ({ id: pt.id, x: pt.x, y: pt.y })));
            console.log('[BlastArea] 已存储并填充坡顶边界线数据:', upperData.length, '个点');
          }
          
          if (lowerBoundary && lowerBoundary.point_info) {
            const lowerData = lowerBoundary.point_info.map((pt: any, idx: number) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0
            }));
            setLowerBoundaryData(lowerData);
            // 同时填充坡脚表格（用于显示）
            setSlopeBottomData(lowerData.map((pt: any) => ({ id: pt.id, x: pt.x, y: pt.y })));
            console.log('[BlastArea] 已存储并填充坡脚边界线数据:', lowerData.length, '个点');
          }
          
          // 路径A：手动坡顶点 + 上边界线，保持与 createBlastAreaClosedLoop 一致
          const topPoints = selectionState.points.filter((p) => p.type === 'top')
          if (topPoints.length > 0 && upperBoundary && upperBoundary.point_info && upperBoundary.point_info.length >= 2) {
            const upperBoundaryFirst = upperBoundary.point_info[0]
            const upperBoundaryLast = upperBoundary.point_info[upperBoundary.point_info.length - 1]

            // 框选爆区表格沿用当前业务展示：手动点 + 上边界首尾点
            const blastAreaPoints = [
              ...topPoints.map((pt, idx) => ({ id: idx + 1, x: pt.x, y: pt.y })),
              { id: topPoints.length + 1, x: upperBoundaryFirst.x, y: upperBoundaryFirst.y },
              { id: topPoints.length + 2, x: upperBoundaryLast.x, y: upperBoundaryLast.y }
            ]
            setCoordTableData(blastAreaPoints)
            console.log('[BlastArea] 已填充爆区坐标数据（路径A）:', blastAreaPoints.length, '个点')

            // 持久化：把“发给 Canvas 的闭环数据”写入 store，保证爆区边界弹窗同源
            const slopeTopPointsForLoop = topPoints.map((pt, idx) => ({
              id: idx + 1,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0,
            }))

            const upperBoundaryPointsForLoop = (upperBoundary.point_info || []).map((pt: any, idx: number) => ({
              // 若后端没有提供 id，则用 0（全部相同 id 时 canvas sort 不会打乱原始顺序）
              id: typeof pt?.id === "number" ? pt.id : 0,
              x: pt.x,
              y: pt.y,
              z: pt.z || 0,
            }))

            const loopSignature = `${slopeTopPointsForLoop.length}|${slopeTopPointsForLoop[0]?.x ?? 0},${slopeTopPointsForLoop[0]?.y ?? 0}|${upperBoundaryPointsForLoop.length}|${upperBoundaryPointsForLoop[0]?.x ?? 0},${upperBoundaryPointsForLoop[0]?.y ?? 0}`
            const segLenForLoop = slopeTopPointsForLoop.length + upperBoundaryPointsForLoop.length
            const topSegmentCount = Math.max(0, slopeTopPointsForLoop.length - 1)
            const upperSegmentStart = topSegmentCount + 1
            const upperSegmentEnd = upperSegmentStart + Math.max(0, upperBoundaryPointsForLoop.length - 1)
            const defaultSegmentTypesForLoop = Array.from({ length: segLenForLoop }, (_, i) =>
              i >= upperSegmentStart && i < upperSegmentEnd ? "FREE" : "VARIABLE"
            ) as Array<"FREE" | "VARIABLE" | "PERMANENT">
            const segmentTypesForLoop =
              boundaryConfigSignature === loopSignature && boundarySegmentTypes.length === segLenForLoop
                ? boundarySegmentTypes
                : defaultSegmentTypesForLoop
            setBlastBoundaryLoop({
              signature: loopSignature,
              slopeTopPoints: slopeTopPointsForLoop,
              upperBoundaryPoints: upperBoundaryPointsForLoop,
            })

            eventBus.emit('createBlastAreaClosedLoop', {
              slopeTopPoints: slopeTopPointsForLoop,
              upperBoundaryPoints: upperBoundary.point_info,
              segmentTypes: segmentTypesForLoop
            })
            console.log('[BlastArea] 已请求绘制爆区闭环（路径A）')

            setBlastAreaPlaneAvailable(true)
          } else {
            console.warn('[BlastArea] 路径A数据不足（坡顶点或上边界线不足），无法创建爆区闭环')
            setBlastAreaPlaneAvailable(false)
          }
          
          // 通知Canvas3D显示边界线
          eventBus.emit('displayBoundaryLines', data.slope_boundary_lines);
        } else {
          console.warn('[BlastArea] 后端返回成功但无边界线数据');
          alert('处理成功，但未能生成边界线。可能是选区内的点云数据不足或不符合边坡特征。');
        }
        
        // 处理网格边界线数据（如果有）- 存储数据供工具栏按钮使用，不立即显示
        if (data.mesh_boundary_lines && data.mesh_boundary_lines.length > 0) {
          console.log('[BlastArea] 收到网格边界线数据:', data.mesh_boundary_lines.length, '条');
          // 存储网格边界线数据到eventBus状态，供工具栏"网格边界"按钮使用
          eventBus.setState('meshBoundaryLinesData', data.mesh_boundary_lines);
          console.log('[BlastArea] 网格边界线数据已存储，等待用户点击工具栏"网格边界"按钮显示');
        }
        
        console.log('[BlastArea] 后端处理成功');
        
        // 显示结果信息
        if (data.result_info) {
          console.log('[BlastArea] 处理结果:', data.result_info);
        }
      } else {
        console.error('[BlastArea] 后端处理失败:', data.error);
        alert('处理失败: ' + (data.error || '未知错误'));
      }
    } catch (error) {
      console.error('[BlastArea] 调用后端API出错:', error);
      alert('处理出错: ' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setIsProcessing(false);
    }
  }, []);

  // 处理确定并绘图 - 框选爆区
  const handleDrawBlastArea = () => {
    // 如果正在选点模式，弹出确认弹窗
    if (isSelectingPoints) {
      setShowConfirmDialog(true);
      return;
    }
    
    // 执行实际的绘图逻辑
    executeDrawBlastArea();
  };
  
  // 实际执行绘图的函数
  const executeDrawBlastArea = () => {
    // 如果有手动选点数据，优先调用后端API
    if (hasManualSelectionPoints) {
      // 关闭选点模式
      setIsSelectingPoints(false);
      eventBus.emit('disableSlopePointSelection');
      callBackendAPI();
      return;
    }
    
    // 否则使用表格中的坐标数据
    if (!hasValidCoordData) return;
    
    // 发送坐标点到Canvas进行标记
    eventBus.emit('markCoordinatePoints', coordTableData);
    console.log('发送爆区坐标点:', coordTableData);
  };
  
  // 确认弹窗 - 确定按钮
  const handleConfirmDialogOk = () => {
    setShowConfirmDialog(false);
    // 关闭选点模式
    setIsSelectingPoints(false);
    eventBus.emit('disableSlopePointSelection');
    // 执行绘图
    executeDrawBlastArea();
  };
  
  // 确认弹窗 - 取消按钮
  const handleConfirmDialogCancel = () => {
    setShowConfirmDialog(false);
  };

  // 处理确定并绘图 - 坡顶坡脚线（使用后端返回的边界线数据绘制）
  const handleDrawSlopeLine = () => {
    // 优先使用后端返回的边界线数据
    const hasUpperBoundary = upperBoundaryData.length > 0;
    const hasLowerBoundary = lowerBoundaryData.length > 0;
    
    if (!hasUpperBoundary && !hasLowerBoundary) {
      alert('没有边界线数据，请先完成框选爆区的识别操作');
      return;
    }

    // 再次点击：关闭坡顶坡脚线并恢复闭环线
    if (showSlopeLinesInCanvas) {
      eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
      setShowSlopeLinesInCanvas(false)
      return
    }

    // 首次点击：显示坡顶坡脚线并隐藏闭环线，避免重叠冲突
    const topLinePoints = upperBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    const bottomLinePoints = lowerBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    eventBus.emit('drawSlopeLines', { topPoints: topLinePoints, bottomPoints: bottomLinePoints })
    eventBus.emit("setBlastAreaClosedLoopVisible", false)
    setShowSlopeLinesInCanvas(true)
  };

  // 保存边界修改：保存“线段类型”配置（第3点）
  const handleSaveBoundaryChanges = () => {
    if (!hasBoundaryLineModified) return
    // TODO: 后续可以把 segmentTypes 与每条线段的坐标/序号发送给后端或写入store
    console.log("[BlastArea] 保存边界线段类型配置:", segmentTypes)
    initialSegmentTypesRef.current = [...segmentTypes]
    setHasBoundaryLineModified(false)
  }

  // 处理显示/关闭爆区平面图（复用 Network 顺序图按钮的切换写法）
  const handleToggleBlastAreaPlane = useCallback(() => {
    const nextOpen = !showBlastAreaPlane
    setShowBlastAreaPlane(nextOpen)
    // 打开平面图时恢复闭环显示，并关闭坡顶坡脚线，避免视觉冲突
    if (nextOpen) {
      if (showSlopeLinesInCanvas) {
        eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
        setShowSlopeLinesInCanvas(false)
      }
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
    }
  }, [showBlastAreaPlane, showSlopeLinesInCanvas])

  // 同步手动选点结果到表格
  // 使用 ref 追踪是否已经从后端获取过数据，避免手动选点覆盖后端数据
  const hasReceivedBackendDataRef = useRef(false)
  
  // 当后端返回边界线数据时，标记已获取后端数据
  React.useEffect(() => {
    if (upperBoundaryData.length > 0 || lowerBoundaryData.length > 0) {
      hasReceivedBackendDataRef.current = true
      setSlopeDrawEnabled(true)
    }
  }, [upperBoundaryData, lowerBoundaryData])
  
  React.useEffect(() => {
    // 如果没有选点数据，不做任何操作
    if (!selectionPoints || selectionPoints.length === 0) {
      return
    }
    
    // 如果已经从后端获取过数据，不要用手动选点覆盖
    // 后端数据已经包含了完整的边界线信息
    if (hasReceivedBackendDataRef.current) {
      console.log('[BlastArea] 已有后端数据，跳过手动选点同步')
      return
    }

    const topPoints = selectionPoints.filter((p) => p.type === 'top')
    const bottomPoints = selectionPoints.filter((p) => p.type === 'bottom')

    if (topPoints.length) {
      const newTopData = topPoints.map((point, index) => ({
        id: index + 1,
        x: point.x,
        y: point.y,
      }))
      setSlopeTopData(newTopData)
      console.log('[BlastArea] 已填充坡顶数据:', newTopData)
    }

    if (bottomPoints.length) {
      const newBottomData = bottomPoints.map((point, index) => ({
        id: index + 1,
        x: point.x,
        y: point.y,
      }))
      setSlopeBottomData(newBottomData)
      console.log('[BlastArea] 已填充坡底数据:', newBottomData)
    }
  }, [selectionPoints])

  // 监听一键清除事件，重置所有模块的状态和数据
  React.useEffect(() => {
    const handleClearAll = () => {
      // 与 Canvas 一键清除对齐：先清空选点，避免本组件 selectionPoints effect 把表格再次写满
      useSelectionStore.getState().clearSelection()
      // 重置后端数据标记
      hasReceivedBackendDataRef.current = false
      // 重置分页
      setCoordTablePage(0)
      setSlopeTopPage(0)
      setSlopeBottomPage(0)
      // 清空本地输入缓存，否则表格仍显示旧数字（覆盖在 store 的 0 之上）
      setLocalInputs({})
      setEditedPoints(new Set())
      lastBoundarySignatureRef.current = ""
      // 重置所有表格数据和按钮状态到默认值
      resetState()

      setShowBlastAreaPlane(false)
      setBlastAreaPlaneAvailable(false)
      setShowSlopeLinesInCanvas(false)
      setHasBoundaryLineModified(false)
      setSegmentTypes([])
      setSelectedSegmentIndex(null)
      setSegmentTypePopoverAnchor(null)
      setShowConfirmDialog(false)
      eventBus.emit('drawSlopeLines', { topPoints: [], bottomPoints: [] })
      eventBus.emit("setBlastAreaClosedLoopVisible", true)
    }
    const unsubscribe = eventBus.on('clearAllSceneArtifacts', handleClearAll)
    return () => unsubscribe()
  }, [resetState])

  // 组件挂载时，检查是否已有后端数据（从持久化存储恢复）
  React.useEffect(() => {
    if (upperBoundaryData.length > 0 || lowerBoundaryData.length > 0) {
      hasReceivedBackendDataRef.current = true
      console.log('[BlastArea] 从持久化存储恢复后端数据标记')
    }
  }, []) // 只在组件挂载时执行一次

  // 当有有效坐标数据或手动选点数据时，启用框选爆区绘图按钮
  React.useEffect(() => {
    const hasData = coordTableData.some(item => item.x !== 0 || item.y !== 0) || selectionPoints.length > 0
    setBlastAreaDrawEnabled(hasData)
  }, [coordTableData, selectionPoints, setBlastAreaDrawEnabled])

  // 爆区边界按钮可用态：基于持久化恢复的数据自动判定，避免切页返回后置灰
  React.useEffect(() => {
    const canOpenBoundaryPlane =
      blastBoundarySegments.length > 0
    setBlastAreaPlaneAvailable(canOpenBoundaryPlane)
  }, [blastBoundarySegments.length])

  // 注：本模块的“爆区平面图”改为弹窗内独立绘制，不再控制 Canvas3D 的闭环线显隐

  // 初始化并重绘：爆区边界选择弹窗（方案5：线段点击高亮 + 下拉菜单设置线段类型）
  React.useEffect(() => {
    if (!showBlastAreaPlane) return
    if (blastAreaPlaneAvailable !== true) return

    const segLen = blastBoundarySegments.length
    if (segLen <= 0) return

    // 边界数据发生变化时，重置为“自由面边界”并清除未保存修改态
    const needReset =
      lastBoundarySignatureRef.current !== boundarySignature || segmentTypes.length !== segLen

    if (needReset) {
      lastBoundarySignatureRef.current = boundarySignature
      const hasPersisted =
        boundaryConfigSignature === boundarySignature &&
        Array.isArray(boundarySegmentTypes) &&
        boundarySegmentTypes.length === segLen

      const defaultTypes = buildDefaultSegmentTypes(segLen)
      // 兼容旧持久化：若历史全 FREE（旧逻辑）则迁移到新默认分配
      const shouldMigrateFromLegacyAllFree =
        hasPersisted &&
        boundarySegmentTypes.every((t) => t === "FREE") &&
        defaultTypes.some((t) => t !== "FREE")

      const nextTypes =
        hasPersisted && !shouldMigrateFromLegacyAllFree
          ? ([...boundarySegmentTypes] as BoundarySegmentType[])
          : defaultTypes

      initialSegmentTypesRef.current = [...nextTypes]
      setSegmentTypes(nextTypes)
      setHasBoundaryLineModified(false)
    }

    // 每次打开弹窗先清空选择（避免用户以为之前选择仍然有效）
    setSelectedSegmentIndex(null)
    setSegmentTypePopoverAnchor(null)
  }, [
    showBlastAreaPlane,
    blastAreaPlaneAvailable,
    blastBoundarySegments.length,
    blastBoundaryTopPointCount,
    blastBoundaryUpperPointCount,
    buildDefaultSegmentTypes,
    boundarySignature,
    segmentTypes.length,
    boundaryConfigSignature,
    boundarySegmentTypes
  ])

  // 保存置灰：当 segmentTypes 与“打开弹窗时的初始类型”不一致才算已修改
  React.useEffect(() => {
    if (!showBlastAreaPlane) return
    const init = initialSegmentTypesRef.current
    if (!init.length) return
    const modified = segmentTypes.some((t, i) => (init[i] || "FREE") !== t)
    setHasBoundaryLineModified(modified)
  }, [segmentTypes, showBlastAreaPlane])

  // 边界选择模块持久化（参考 blast-area/network 的 sessionStorage persist 逻辑）
  React.useEffect(() => {
    if (!boundarySignature || boundarySignature === "0") return
    if (!segmentTypes.length) return
    setBoundaryConfig({
      signature: boundarySignature,
      segmentTypes: segmentTypes as Array<"FREE" | "VARIABLE" | "PERMANENT">,
    })
    eventBus.emit("updateBlastAreaClosedLoopSegmentTypes", {
      signature: boundarySignature,
      segmentTypes: segmentTypes as Array<"FREE" | "VARIABLE" | "PERMANENT">,
    })
  }, [boundarySignature, segmentTypes, setBoundaryConfig])

  // 绘制爆区边界线段（2D canvas，复用拾取/高亮逻辑）
  React.useEffect(() => {
    if (!showBlastAreaPlane) return
    if (!blastAreaPlaneAvailable) return
    if (!blastBoundarySegments.length) return

    const canvas = blastBoundaryCanvasRef.current
    const wrap = blastBoundaryCanvasWrapRef.current
    if (!canvas || !wrap) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const width = Math.max(1, wrap.clientWidth)
    const height = Math.max(1, wrap.clientHeight)

    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    // 使用 CSS 像素坐标绘制
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const xs: number[] = []
    const ys: number[] = []
    blastBoundarySegments.forEach((seg) => {
      xs.push(seg.start.x, seg.end.x)
      ys.push(seg.start.y, seg.end.y)
    })

    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)

    const rangeX = maxX - minX || 1
    const rangeY = maxY - minY || 1

    const pad = Math.min(28, Math.max(18, Math.round(width * 0.05)))
    const scale = Math.min((width - pad * 2) / rangeX, (height - pad * 2) / rangeY)

    // 居中显示：避免长宽比不一致时贴左上
    const drawWidth = rangeX * scale
    const drawHeight = rangeY * scale
    const offsetX = (width - drawWidth) / 2
    const offsetY = (height - drawHeight) / 2

    const toScreen = (p: { x: number; y: number }) => ({
      x: (p.x - minX) * scale + offsetX,
      y: (maxY - p.y) * scale + offsetY
    })

    const screenSegments = blastBoundarySegments.map((seg) => {
      const s = toScreen(seg.start)
      const e = toScreen(seg.end)
      return { x1: s.x, y1: s.y, x2: e.x, y2: e.y }
    })
    segmentScreenCacheRef.current = screenSegments

    // 清屏（透明背景，不绘制额外底色/边框）
    ctx.clearRect(0, 0, width, height)

    for (let i = 0; i < screenSegments.length; i++) {
      const s = screenSegments[i]
      const isSelected = selectedSegmentIndex === i
      const type = segmentTypes[i] || "FREE"

      ctx.beginPath()
      ctx.moveTo(s.x1, s.y1)
      ctx.lineTo(s.x2, s.y2)

      if (selectedSegmentIndex === null) {
        // 未选中时直接按线段类型显示颜色（不再全灰）
        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 1
        ctx.lineWidth = 2
      } else if (isSelected) {
        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 1
        ctx.lineWidth = 4
      } else {
        // 其他线段保持类型色，仅降低透明度
        ctx.strokeStyle = segmentTypeColorMap[type] || "#3b82f6"
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 2
      }

      ctx.stroke()
      ctx.globalAlpha = 1
    }

    // 提示（默认无面板时，仍然给一句轻提示）
    if (selectedSegmentIndex === null) {
      ctx.fillStyle = "rgba(100, 116, 139, 0.9)"
      ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
      ctx.textAlign = "center"
      ctx.fillText("点击边界线段选择类型", width / 2, 18)
    }
  }, [
    showBlastAreaPlane,
    blastAreaPlaneAvailable,
    blastBoundarySegments,
    boundarySignature,
    selectedSegmentIndex,
    segmentTypes
  ])

  // 拾取线段：点击线段则选中并弹出类型切换浮层；点击空白则关闭浮层
  React.useEffect(() => {
    if (!showBlastAreaPlane) return

    const canvas = blastBoundaryCanvasRef.current
    if (!canvas) return

    const handlePointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top

      const cache = segmentScreenCacheRef.current
      if (!cache || cache.length === 0) return

      const pointToSegmentDistance = (
        x: number,
        y: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number
      ) => {
        const dx = x2 - x1
        const dy = y2 - y1
        if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1)
        const t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
        const tClamped = Math.max(0, Math.min(1, t))
        const closestX = x1 + tClamped * dx
        const closestY = y1 + tClamped * dy
        return Math.hypot(x - closestX, y - closestY)
      }

      let minDist = Infinity
      let candidate = -1
      for (let i = 0; i < cache.length; i++) {
        const seg = cache[i]
        const dist = pointToSegmentDistance(px, py, seg.x1, seg.y1, seg.x2, seg.y2)
        if (dist < minDist) {
          minDist = dist
          candidate = i
        }
      }

      const threshold = 8 // CSS px
      if (candidate >= 0 && minDist <= threshold) {
        const seg = cache[candidate]
        // 锚点取“点击点在线段上的最近投影点”，避免长线段中点离点击处过远
        const dx = seg.x2 - seg.x1
        const dy = seg.y2 - seg.y1
        const len2 = dx * dx + dy * dy
        let t = 0
        if (len2 > 0) {
          t = ((px - seg.x1) * dx + (py - seg.y1) * dy) / len2
          t = Math.max(0, Math.min(1, t))
        }
        const cx = seg.x1 + t * dx
        const cy = seg.y1 + t * dy
        setSelectedSegmentIndex(candidate)
        setSegmentTypePopoverAnchor({
          x: rect.left + cx,
          y: rect.top + cy,
        })
      } else {
        setSelectedSegmentIndex(null)
        setSegmentTypePopoverAnchor(null)
      }
    }

    canvas.addEventListener("pointerdown", handlePointerDown)
    return () => {
      canvas.removeEventListener("pointerdown", handlePointerDown)
    }
  }, [showBlastAreaPlane])

  // 点击画布外空白处关闭浮层（不影响在弹层内操作）
  const segmentTypePopoverRef = useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    if (!showBlastAreaPlane) return

    const handleDocPointerDown = (e: PointerEvent) => {
      const canvas = blastBoundaryCanvasRef.current
      if (!canvas) return

      const pop = segmentTypePopoverRef.current
      const target = e.target as Node

      // 点在弹层内：不关闭
      if (pop && pop.contains(target)) return
      // 点在画布内：交给画布拾取逻辑
      if (canvas.contains(target)) return

      setSelectedSegmentIndex(null)
      setSegmentTypePopoverAnchor(null)
    }

    document.addEventListener("pointerdown", handleDocPointerDown)
    return () => document.removeEventListener("pointerdown", handleDocPointerDown)
  }, [showBlastAreaPlane])

  // 处理文件导入
  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    
    if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      // 处理Excel文件
      handleExcelImport(file);
    } else if (fileExtension === 'dwg' || fileExtension === 'dxf') {
      // 处理CAD文件
      handleCADImport(file);
    } else {
      alert('不支持的文件格式，请选择Excel文件(.xlsx, .xls)或CAD文件(.dwg, .dxf)');
    }
    
    // 清空input值，允许重复选择同一文件
    event.target.value = '';
  };

  // 处理Excel文件导入
  const handleExcelImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        // 这里可以集成Excel解析库，如xlsx
        // 暂时使用简单的文本解析作为示例
        const text = e.target?.result as string;
        console.log('Excel文件内容:', text);
        
        // 模拟解析Excel数据
        const currentLength = coordTableData.length;
        const mockData = [
          { id: currentLength + 1, x: 100, y: 200 },
          { id: currentLength + 2, x: 150, y: 250 },
          { id: currentLength + 3, x: 200, y: 300 }
        ];
        
        setCoordTableData([...coordTableData, ...mockData]);
        alert('Excel文件导入成功！');
      } catch (error) {
        console.error('Excel文件解析失败:', error);
        alert('Excel文件解析失败，请检查文件格式');
      }
    };
    reader.readAsText(file);
  };

  // 处理CAD文件导入
  const handleCADImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        console.log('CAD文件内容:', text);
        
        // 模拟解析CAD数据
        const currentLength = coordTableData.length;
        const mockData = [
          { id: currentLength + 1, x: 300, y: 400 },
          { id: currentLength + 2, x: 350, y: 450 },
          { id: currentLength + 3, x: 400, y: 500 }
        ];
        
        setCoordTableData([...coordTableData, ...mockData]);
        alert('CAD文件导入成功！');
      } catch (error) {
        console.error('CAD文件解析失败:', error);
        alert('CAD文件解析失败，请检查文件格式');
      }
    };
    reader.readAsText(file);
  };


  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* 顶部标题区域 */}
      <Block>
        <Block
          $style={{
            display: "flex",
            alignItems: "center",
            fontWeight: 500,
            justifyContent: "space-between",
            padding: "1.4rem 1.5rem 0.6rem",
          }}
        >
          <Block
            $style={{
              ...panelTitleContainerStyle,
              paddingBottom: "7px",
              marginBottom: "0px"
            } as any}
          >
            <span style={panelTitleNumberStyle}>2</span>
            <span style={panelTitleStyle}>爆区规划</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      
      {/* 可滚动的内容区域 */}
      <Scrollable>
        <Block padding={"0 1.5rem 0"}>
          
          {/* 框选爆区平面范围 */}
          <Block $style={{ ...(containerSpacingStyle as any), position: "relative", paddingLeft: "24px" }} marginTop="0">
            <Block
              $style={{
                position: "absolute",
                left: 0,
                top: "0px",
                bottom: "0px",
                width: "16px"
              }}
            >
              <Block
                $style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: "2px",
                  height: "calc(50% - 8px)",
                  transform: "translate(-50%, -50%)",
                }}
              >
                <Block
                  className={step1InProgress ? stepWaveClass : undefined}
                  $style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: "2px",
                    height: "calc(100% - 6px)",
                    backgroundColor: step1Done ? "#28a745" : (step1InProgress ? "transparent" : "#e5e7eb"),
                  }}
                />
                <Block
                  $style={{
                    position: "absolute",
                    left: "50%",
                    bottom: 0,
                    transform: "translateX(-50%)",
                    width: 0,
                    height: 0,
                    borderLeft: "4px solid transparent",
                    borderRight: "4px solid transparent",
                    borderTop: `6px solid ${step1Done ? "#28a745" : (step1InProgress ? "#28a745" : "#e5e7eb")}`,
                  }}
                />
              </Block>
              <Block
                className={step1InProgress ? stepWaveClass : undefined}
                $style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: "16px",
                  height: "16px",
                  borderRadius: "50%",
                  backgroundColor: step1Done ? "#28a745" : (step1InProgress ? "transparent" : "#d1d5db"),
                  color: "#fff",
                  fontSize: "10px",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                1
              </Block>
            </Block>
            <Block $style={sectionTitleContainerStyle as any}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>框选爆区平面范围</span>
            </Block>
            
            {/* 导入坐标按钮 - 主按钮样式 */}
            <div style={{ marginBottom: "8px" }}>
              <div
                className={css(primaryButtonStyleWithPosition)}
              >
                <input
                  type="file"
                  accept=".xlsx,.xls,.dwg,.dxf"
                  onChange={handleFileImport}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer',
                    zIndex: 1
                  }}
                />
                <div style={primaryButtonTextStyle}>
                  导入坐标
                </div>
              </div>
            </div>

            {/* 坐标表格 - 带分页 */}
            <div style={{ marginBottom: 8, display: 'flex', alignItems: 'stretch' }}>
              <div style={{ ...tableContainerStyle, flex: 1 }}>
                <table style={tableStyle}>
                    <thead>
                      <tr>
                      <th style={{...tableHeaderStyle, width: "33%"}}>ID</th>
                      <th style={{...tableHeaderStyle, width: "33%"}}>X</th>
                      <th style={{...tableHeaderStyle, width: "34%"}}>Y</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coordTableData
                        .slice(coordTablePage * PAGE_SIZE, (coordTablePage + 1) * PAGE_SIZE)
                        .map((item, idx) => (
                        <tr key={item.id}>
                        <td style={tableCellStyle}>{coordTablePage * PAGE_SIZE + idx + 1}</td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                              aria-label={`坐标点${coordTablePage * PAGE_SIZE + idx + 1}的X值`}
                              value={localInputs[`${item.id}-x`] !== undefined 
                                ? localInputs[`${item.id}-x`] 
                                : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                              }
                              onFocus={(e) => {
                                const pointKey = `${item.id}-x`
                                const isDefaultValue = item.x === 0
                                const isNotEdited = !editedPoints.has(pointKey)
                                
                                if (isDefaultValue && isNotEdited) {
                                  e.target.select();
                                }
                              }}
                              onChange={(e) => {
                                const value = e.target.value;
                              coordInputHandler.handleInputChange(item.id, 'x', value, e);
                              }}
                              onBlur={(e) => {
                                coordInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  coordInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                  e.currentTarget.blur();
                                }
                              }}
                            style={tableInputStyle}
                            />
                          </td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                              aria-label={`坐标点${coordTablePage * PAGE_SIZE + idx + 1}的Y值`}
                              value={localInputs[`${item.id}-y`] !== undefined 
                                ? localInputs[`${item.id}-y`] 
                                : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                              }
                              onFocus={(e) => {
                                const pointKey = `${item.id}-y`
                                const isDefaultValue = item.y === 0
                                const isNotEdited = !editedPoints.has(pointKey)
                                
                                if (isDefaultValue && isNotEdited) {
                                  e.target.select();
                                }
                              }}
                              onChange={(e) => {
                                const value = e.target.value;
                              coordInputHandler.handleInputChange(item.id, 'y', value, e);
                              }}
                              onBlur={(e) => {
                                coordInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  coordInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                  e.currentTarget.blur();
                                }
                              }}
                            style={tableInputStyle}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              {/* 分页控制 - 右侧竖直排列，与表格样式统一 */}
              {coordTableData.length > PAGE_SIZE && (
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  backgroundColor: 'rgba(248, 252, 255, 0.6)',
                  backdropFilter: 'blur(25px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(25px) saturate(200%)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
                  marginLeft: '4px',
                  width: '22px',
                  overflow: 'hidden'
                }}>
                  <div
                    onClick={() => coordTablePage > 0 && setCoordTablePage(p => p - 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                      backgroundColor: 'transparent',
                      color: coordTablePage === 0 ? '#ccc' : '#666',
                      cursor: coordTablePage === 0 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∧
                  </div>
                  <div style={{ 
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px', 
                    color: '#666',
                    borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                    userSelect: 'none'
                  }}>
                    {coordTablePage + 1}/{Math.ceil(coordTableData.length / PAGE_SIZE)}
                  </div>
                  <div
                    onClick={() => coordTablePage < Math.ceil(coordTableData.length / PAGE_SIZE) - 1 && setCoordTablePage(p => p + 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'transparent',
                      color: coordTablePage >= Math.ceil(coordTableData.length / PAGE_SIZE) - 1 ? '#ccc' : '#666',
                      cursor: coordTablePage >= Math.ceil(coordTableData.length / PAGE_SIZE) - 1 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∨
                  </div>
                </div>
              )}
              </div>

            {/* 确定并绘图按钮 - 辅助按钮样式 */}
            <div style={{ marginTop: "16px", marginBottom: "0.5rem" }}>
              <div
                onClick={handleDrawBlastArea}
                className={css(blastAreaDrawEnabled ? auxiliaryButtonStyle : auxiliaryDisabledStyle)}
                style={{ cursor: blastAreaDrawEnabled && !isProcessing ? 'pointer' : 'not-allowed' }}
              >
                <div style={blastAreaDrawEnabled ? auxiliaryButtonTextStyle : disabledTextStyle}>
                  {isProcessing ? '处理中...' : '确定并绘图'}
                </div>
              </div>
            </div>

          </Block>

          {/* 智能识别坡顶坡脚线 */}
          <Block $style={{ ...(containerSpacingStyle as any), position: "relative", paddingLeft: "24px" }}>
            <Block
              $style={{
                position: "absolute",
                left: 0,
                top: "0px",
                bottom: "0px",
                width: "16px"
              }}
            >
              <Block
                $style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: "2px",
                  height: "calc(50% - 8px)",
                  transform: "translate(-50%, -50%)",
                }}
              >
                <Block
                  className={step2InProgress ? stepWaveClass : undefined}
                  $style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: "2px",
                    height: "calc(100% - 6px)",
                    backgroundColor: step2Done ? "#28a745" : (step2InProgress ? "transparent" : "#e5e7eb"),
                  }}
                />
                <Block
                  $style={{
                    position: "absolute",
                    left: "50%",
                    bottom: 0,
                    transform: "translateX(-50%)",
                    width: 0,
                    height: 0,
                    borderLeft: "4px solid transparent",
                    borderRight: "4px solid transparent",
                    borderTop: `6px solid ${step2Done ? "#28a745" : (step2InProgress ? "#28a745" : "#e5e7eb")}`,
                  }}
                />
              </Block>
              <Block
                className={step2InProgress ? stepWaveClass : undefined}
                $style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: "16px",
                  height: "16px",
                  borderRadius: "50%",
                  backgroundColor: step2Done ? "#28a745" : (step2InProgress ? "transparent" : (step1Done ? "#a7e9b8" : "#d1d5db")),
                  color: "#fff",
                  fontSize: "10px",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                2
              </Block>
            </Block>
            <Block $style={sectionTitleContainerStyle as any}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>智能识别坡顶坡脚线</span>
              <div 
                style={typeDotHintStyle} 
                onMouseEnter={(e) => handleTooltipShow('slopeLineHint', e)}
                onMouseLeave={handleTooltipHide}
              >
                i
              </div>
            </Block>
            
            {/* 坡顶点表格 - 带分页 */}
            <div style={{ marginBottom: 6, display: 'flex', alignItems: 'stretch' }}>
              <div style={{ ...tableContainerStyle, flex: 1 }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={{...tableHeaderStyle, width: "33%"}}>坡顶点</th>
                      <th style={{...tableHeaderStyle, width: "33%"}}>X</th>
                      <th style={{...tableHeaderStyle, width: "34%"}}>Y</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slopeTopData
                      .slice(slopeTopPage * PAGE_SIZE, (slopeTopPage + 1) * PAGE_SIZE)
                      .map((item, idx) => (
                      <tr key={`top-${item.id}`}>
                        <td style={tableCellStyle}>{slopeTopPage * PAGE_SIZE + idx + 1}</td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡顶点${slopeTopPage * PAGE_SIZE + idx + 1}的X值`}
                            value={localInputs[`slopeTop-${item.id}-x`] !== undefined 
                              ? localInputs[`slopeTop-${item.id}-x`] 
                              : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeTop-${item.id}-x`
                              const isDefaultValue = item.x === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeTopInputHandler.handleInputChange(item.id, 'x', value, e);
                            }}
                            onBlur={(e) => {
                              slopeTopInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeTopInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡顶点${slopeTopPage * PAGE_SIZE + idx + 1}的Y值`}
                            value={localInputs[`slopeTop-${item.id}-y`] !== undefined 
                              ? localInputs[`slopeTop-${item.id}-y`] 
                              : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeTop-${item.id}-y`
                              const isDefaultValue = item.y === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeTopInputHandler.handleInputChange(item.id, 'y', value, e);
                            }}
                            onBlur={(e) => {
                              slopeTopInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeTopInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 分页控制 - 右侧竖直排列，与表格样式统一 */}
              {slopeTopData.length > PAGE_SIZE && (
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  backgroundColor: 'rgba(248, 252, 255, 0.6)',
                  backdropFilter: 'blur(25px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(25px) saturate(200%)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
                  marginLeft: '4px',
                  width: '22px',
                  overflow: 'hidden'
                }}>
                  <div
                    onClick={() => slopeTopPage > 0 && setSlopeTopPage(p => p - 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                      backgroundColor: 'transparent',
                      color: slopeTopPage === 0 ? '#ccc' : '#666',
                      cursor: slopeTopPage === 0 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∧
                  </div>
                  <div style={{ 
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px', 
                    color: '#666',
                    borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                    userSelect: 'none'
                  }}>
                    {slopeTopPage + 1}/{Math.ceil(slopeTopData.length / PAGE_SIZE)}
                  </div>
                  <div
                    onClick={() => slopeTopPage < Math.ceil(slopeTopData.length / PAGE_SIZE) - 1 && setSlopeTopPage(p => p + 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'transparent',
                      color: slopeTopPage >= Math.ceil(slopeTopData.length / PAGE_SIZE) - 1 ? '#ccc' : '#666',
                      cursor: slopeTopPage >= Math.ceil(slopeTopData.length / PAGE_SIZE) - 1 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∨
                  </div>
                </div>
              )}
            </div>

            {/* 坡脚点表格 - 带分页 */}
            <div style={{ marginBottom: 8, display: 'flex', alignItems: 'stretch' }}>
              <div style={{ ...tableContainerStyle, flex: 1 }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={{...tableHeaderStyle, width: "33%"}}>坡脚点</th>
                      <th style={{...tableHeaderStyle, width: "33%"}}>X</th>
                      <th style={{...tableHeaderStyle, width: "34%"}}>Y</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slopeBottomData
                      .slice(slopeBottomPage * PAGE_SIZE, (slopeBottomPage + 1) * PAGE_SIZE)
                      .map((item, idx) => (
                      <tr key={`bottom-${item.id}`}>
                        <td style={tableCellStyle}>{slopeBottomPage * PAGE_SIZE + idx + 1}</td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡脚点${slopeBottomPage * PAGE_SIZE + idx + 1}的X值`}
                            value={localInputs[`slopeBottom-${item.id}-x`] !== undefined 
                              ? localInputs[`slopeBottom-${item.id}-x`] 
                              : (item.x === Math.floor(item.x) ? item.x.toString() : item.x.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeBottom-${item.id}-x`
                              const isDefaultValue = item.x === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeBottomInputHandler.handleInputChange(item.id, 'x', value, e);
                            }}
                            onBlur={(e) => {
                              slopeBottomInputHandler.handleInputComplete(item.id, 'x', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeBottomInputHandler.handleInputComplete(item.id, 'x', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                        <td style={tableCellStyle}>
                          <input
                            type="text"
                            aria-label={`坡脚点${slopeBottomPage * PAGE_SIZE + idx + 1}的Y值`}
                            value={localInputs[`slopeBottom-${item.id}-y`] !== undefined 
                              ? localInputs[`slopeBottom-${item.id}-y`] 
                              : (item.y === Math.floor(item.y) ? item.y.toString() : item.y.toFixed(2))
                            }
                            onFocus={(e) => {
                              const pointKey = `slopeBottom-${item.id}-y`
                              const isDefaultValue = item.y === 0
                              const isNotEdited = !editedPoints.has(pointKey)
                              
                              if (isDefaultValue && isNotEdited) {
                                e.target.select();
                              }
                            }}
                            onChange={(e) => {
                              const value = e.target.value;
                              slopeBottomInputHandler.handleInputChange(item.id, 'y', value, e);
                            }}
                            onBlur={(e) => {
                              slopeBottomInputHandler.handleInputComplete(item.id, 'y', e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                slopeBottomInputHandler.handleInputComplete(item.id, 'y', e.currentTarget.value);
                                e.currentTarget.blur();
                              }
                            }}
                            style={tableInputStyle}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 分页控制 - 右侧竖直排列，与表格样式统一 */}
              {slopeBottomData.length > PAGE_SIZE && (
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  backgroundColor: 'rgba(248, 252, 255, 0.6)',
                  backdropFilter: 'blur(25px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(25px) saturate(200%)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
                  marginLeft: '4px',
                  width: '22px',
                  overflow: 'hidden'
                }}>
                  <div
                    onClick={() => slopeBottomPage > 0 && setSlopeBottomPage(p => p - 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                      backgroundColor: 'transparent',
                      color: slopeBottomPage === 0 ? '#ccc' : '#666',
                      cursor: slopeBottomPage === 0 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∧
                  </div>
                  <div style={{ 
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px', 
                    color: '#666',
                    borderBottom: '1px solid rgba(0, 0, 0, 0.1)',
                    userSelect: 'none'
                  }}>
                    {slopeBottomPage + 1}/{Math.ceil(slopeBottomData.length / PAGE_SIZE)}
                  </div>
                  <div
                    onClick={() => slopeBottomPage < Math.ceil(slopeBottomData.length / PAGE_SIZE) - 1 && setSlopeBottomPage(p => p + 1)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'transparent',
                      color: slopeBottomPage >= Math.ceil(slopeBottomData.length / PAGE_SIZE) - 1 ? '#ccc' : '#666',
                      cursor: slopeBottomPage >= Math.ceil(slopeBottomData.length / PAGE_SIZE) - 1 ? 'not-allowed' : 'pointer',
                      fontSize: '10px',
                      userSelect: 'none'
                    }}
                  >
                    ∨
                  </div>
                </div>
              )}
            </div>

            {/* 确定并绘图按钮 - 辅助按钮样式 */}
            <div style={{ marginTop: "16px", marginBottom: "0.5rem" }}>
              <div
                onClick={handleDrawSlopeLine}
                className={css(slopeDrawEnabled ? auxiliaryButtonStyle : auxiliaryDisabledStyle)}
                style={{ cursor: slopeDrawEnabled ? 'pointer' : 'not-allowed' }}
              >
                <div style={slopeDrawEnabled ? auxiliaryButtonTextStyle : disabledTextStyle}>
                  {showSlopeLinesInCanvas ? "再次点击关闭坡顶坡脚线" : "确定并绘图"}
                </div>
                </div>
            </div>
          </Block>

          {/* 边界设置 */}
          <Block $style={{ ...(containerSpacingStyle as any), position: "relative", paddingLeft: "24px" }} marginTop="1rem">
              <Block
                $style={{
                  position: "absolute",
                  left: 0,
                  top: "0px",
                  bottom: "0px",
                  width: "16px"
                }}
              >
                <Block
                  className={step3InProgress ? stepWaveClass : undefined}
                  $style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: "16px",
                    height: "16px",
                    borderRadius: "50%",
                    backgroundColor: step3Done ? "#28a745" : (step3InProgress ? "transparent" : (step2Done ? "#a7e9b8" : "#d1d5db")),
                    color: "#fff",
                    fontSize: "10px",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  3
                </Block>
              </Block>

              <Block $style={sectionTitleContainerStyle as any}>
                <span style={sectionTitleBarStyle}></span>
                <span style={sectionTitleStyle}>边界设置</span>
              </Block>

              <div
                className={css(!blastAreaPlaneAvailable ? auxiliaryDisabledStyle : auxiliaryButtonStyle)}
                onClick={blastAreaPlaneAvailable ? handleToggleBlastAreaPlane : undefined}
                style={{ marginTop: "0.5rem", cursor: !blastAreaPlaneAvailable ? "not-allowed" : "pointer" }}
                title={
                  blastAreaPlaneAvailable
                    ? showBlastAreaPlane
                      ? "关闭爆区平面图"
                      : "在平面图中选择线段并配置边界类型"
                    : "请先完成前两步后再设置边界"
                }
              >
                <div style={!blastAreaPlaneAvailable ? disabledTextStyle : auxiliaryButtonTextStyle}>
                  {showBlastAreaPlane ? "关闭爆区平面图" : "打开爆区平面图"}
                </div>
              </div>

              <Block marginTop="0.75rem" $style={{ ...labelStyle, color: "#999", lineHeight: 1.6 } as any}>
                说明：选择爆区边界某一段后修改类型，系统将自动保存。
              </Block>
          </Block>

        </Block>
      </Scrollable>

      {/* 爆区边界选择弹窗（方案5：线段选择 + 下拉菜单设置类型） */}
      <div
        style={{
          position: "fixed",
          top: `${NAVBAR_HEIGHT}px`,
          left: `${SIDEBAR_WIDTH}px`,
          width: `calc(100% - ${SIDEBAR_WIDTH}px)`,
          height: `calc(100vh - ${NAVBAR_HEIGHT}px)`,
          background: "rgba(250,250,250,0.95)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          zIndex: 2000,
          boxShadow: "2px 0 20px rgba(0,0,0,0.1)",
          transition: "all 0.3s cubic-bezier(.4,0,.2,1)",
          display: "flex",
          flexDirection: "column",
          padding: "20px",
          visibility: showBlastAreaPlane ? "visible" : "hidden",
          opacity: showBlastAreaPlane ? 1 : 0,
          clipPath: showBlastAreaPlane ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
          pointerEvents: showBlastAreaPlane ? "auto" : "none",
        }}
      >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 0 12px 0" }}>
            <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 600, color: "#333" }}>爆区边界选择</h2>
            <button
              onClick={() => setShowBlastAreaPlane(false)}
              style={{
                background: "none",
                border: "none",
                fontSize: "20px",
                cursor: "pointer",
                color: "#666",
                padding: "5px",
              }}
            >
              ×
            </button>
          </div>

          {/* 右上角图例 */}
          <div
            style={{
              position: "absolute",
              top: "96px",
              right: "96px",
              zIndex: 2100,
              background: "rgba(255,255,255,0.9)",
              border: "1px solid rgba(229,231,235,1)",
              borderRadius: "8px",
              padding: "8px 10px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              minWidth: "128px",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 2 }}>图例</div>
            {SEGMENT_TYPE_OPTIONS.map((t) => (
              <div key={t} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: 12, color: "#374151" }}>
                <span
                  style={{
                    width: "18px",
                    height: "3px",
                    borderRadius: "2px",
                    background: segmentTypeColorMap[t],
                    display: "inline-block",
                  }}
                />
                <span>{segmentTypeLabelMap[t]}</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flex: 1 }}>
            <div
              ref={blastBoundaryCanvasWrapRef}
              style={{
                flex: 1,
                minWidth: 0,
                borderRadius: "8px",
                background: "transparent",
                border: "none",
                overflow: "hidden",
              }}
            >
              <canvas
                ref={blastBoundaryCanvasRef}
                style={{ width: "100%", height: "100%", display: "block" }}
              />
            </div>
          </div>

          {/* 线段类型浮层：默认不显示，选中线段后在附近出现 */}
          {showBlastAreaPlane &&
            selectedSegmentIndex !== null &&
            segmentTypePopoverAnchor && (
              <div
                ref={segmentTypePopoverRef}
                style={{
                  position: "fixed",
                  left: segmentTypePopoverAnchor.x,
                  top: segmentTypePopoverAnchor.y,
                  transform: "translate(-50%, 6px)",
                  zIndex: 3000,
                  width: "240px",
                  background: "rgba(255,255,255,0.95)",
                  backdropFilter: "blur(10px)",
                  WebkitBackdropFilter: "blur(10px)",
                  border: "1px solid rgba(229,231,235,1)",
                  borderRadius: "10px",
                  padding: "12px",
                  boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
                  pointerEvents: "auto",
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 600, color: "#333" }}>线段类型</div>
                <select
                  value={segmentTypes[selectedSegmentIndex] || "FREE"}
                  onChange={(e) => {
                    const nextType = e.target.value as BoundarySegmentType
                    const curType = segmentTypes[selectedSegmentIndex] || "FREE"
                    if (nextType === curType) return
                    setSegmentTypes((prev) =>
                      prev.map((t, i) => (i === selectedSegmentIndex ? nextType : t))
                    )
                  }}
                  style={{
                    width: "100%",
                    height: "34px",
                    borderRadius: "8px",
                    border: "1px solid rgba(209,213,219,1)",
                    background: "#ffffff",
                    padding: "0 10px",
                    fontSize: 13,
                    color: "#111827",
                    outline: "none",
                    marginTop: 8,
                  }}
                >
                  {SEGMENT_TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {segmentTypeLabelMap[t]}
                    </option>
                  ))}
                </select>
              </div>
            )}
        </div>
      
      {/* Portal Tooltip */}
      {activeTooltip && createPortal(
        <div
          style={{
            position: "fixed",
            left: tooltipPosition.x,
            top: tooltipPosition.y,
            transform: "translateX(-50%)",
            backgroundColor: "#333",
            color: "white",
            padding: "8px 12px",
            borderRadius: "4px",
            fontSize: "11px",
            whiteSpace: "normal",
            maxWidth: "300px",
            wordWrap: "break-word",
            zIndex: 9999,
            pointerEvents: "none",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)"
          }}
        >
          {activeTooltip === 'slopeLineHint' && '可在3D模型上手动选点'}
        </div>,
        document.body
      )}
      
      {/* 确认弹窗 - 选点完成确认 */}
      {showConfirmDialog && createPortal(
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleConfirmDialogCancel();
            }
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "12px",
              padding: "24px",
              minWidth: "320px",
              maxWidth: "400px",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)"
            }}
          >
            <div style={{ 
              fontSize: "16px", 
              fontWeight: 600, 
              color: "#1a1a1a",
              marginBottom: "16px",
              textAlign: "center"
            }}>
              确认选点完成
            </div>
            <div style={{ 
              fontSize: "14px", 
              color: "#666",
              marginBottom: "24px",
              textAlign: "center",
              lineHeight: "1.5"
            }}>
              当前正在选点模式中，是否已完成选点？
              <br />
              点击"确定"将结束选点并开始处理数据。
            </div>
            <div style={{ 
              display: "flex", 
              gap: "12px",
              justifyContent: "center"
            }}>
              <div
                onClick={handleConfirmDialogCancel}
                className={css(secondaryButtonStyle)}
                style={{ width: "auto", minWidth: "80px" }}
              >
                <div style={secondaryButtonTextStyle}>取消</div>
              </div>
              <div
                onClick={handleConfirmDialogOk}
                className={css(primaryButtonStyle)}
                style={{ width: "auto", minWidth: "80px" }}
              >
                <div style={primaryButtonTextStyle}>确定</div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </Block>
  )
}