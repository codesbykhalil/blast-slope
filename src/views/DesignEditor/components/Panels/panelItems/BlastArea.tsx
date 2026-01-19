import React, { useState, useCallback, useRef } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { Input } from "baseui/input"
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
  disabledButtonTextStyle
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
  containerSpacingStyle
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
    paramValues,
    blastAreaDrawEnabled,
    slopeDrawEnabled,
    setCoordTableData,
    setSlopeTopData,
    setSlopeBottomData,
    setUpperBoundaryData,
    setLowerBoundaryData,
    setParamValues,
    setBlastAreaDrawEnabled,
    setSlopeDrawEnabled,
    resetState
  } = useBlastAreaStore()
  
  // 确认弹窗状态
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  
  // 分页状态
  const [coordTablePage, setCoordTablePage] = useState(0)
  const [slopeTopPage, setSlopeTopPage] = useState(0)
  const [slopeBottomPage, setSlopeBottomPage] = useState(0)
  const PAGE_SIZE = 4
  
  // 定义颜色主题
  const colors = {
    primary: '#3b82f6',
    background: '#3b82f6',
    backgroundHover: '#2563eb',
    border: 'transparent',
    text: '#ffffff',
    textSelected: '#ffffff',
    danger: '#ff4d4f',
    dangerHover: '#ff7875',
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

  // 定义 BaseUI overrides
  const buttonOverrides = {
    BaseButton: {
      style: {
        cursor: "pointer",
        padding: "12px",
        border: "none",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.background,
        color: colors.text,
        ":hover": {
          backgroundColor: colors.backgroundHover,
        },
      }
    }
  }

  const selectedButtonOverrides = {
    BaseButton: {
      style: {
        cursor: "pointer",
        padding: "12px",
        border: "none",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.primary,
        color: colors.textSelected,
        ":hover": {
          backgroundColor: colors.backgroundHover,
        },
      }
    }
  }

  const dangerButtonOverrides = {
    BaseButton: {
      style: {
        cursor: "pointer",
        padding: "12px",
        border: "none",
        borderRadius: "8px",
        transition: "all 0.2s",
        textAlign: "center",
        fontSize: "12px",
        fontWeight: "500",
        backgroundColor: colors.background,
        color: colors.text,
        ":hover": {
          backgroundColor: colors.backgroundHover,
        },
      }
    }
  }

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

  const numberInputOverrides = {
    Input: {
      style: {
        flex: 1,
        padding: "8px",
        borderRadius: "1px",
        border: "none",
        fontSize: "12px",
        backgroundColor: "#ffffff",
        boxShadow: "none",
        outline: "none"
      }
    },
    InputContainer: {
      style: {
        border: "none",
        boxShadow: "none"
      }
    }
  }
  
  const [selectedModes, setSelectedModes] = useState<string[]>([])

  // 本地输入状态管理
  const [localInputs, setLocalInputs] = useState<{[key: string]: string}>({})
  const [editedPoints, setEditedPoints] = useState<Set<string>>(new Set())
  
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

  // 处理参数变化
  const handleParamChange = (paramName: string, value: string) => {
    setParamValues({
      ...paramValues,
      [paramName]: value
    });
  };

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
  // 检查是否有有效的参数数据
  const hasValidParamData = paramValues.superDepth !== '' && paramValues.slopeAngle !== '';
  
  // 检查是否有手动选点数据（用于触发后端API）
  const hasManualSelectionPoints = selectionPoints.length > 0;
  
  // 后端API调用状态
  const [isProcessing, setIsProcessing] = useState(false);

  // 调用后端API处理选点数据
  const callBackendAPI = useCallback(async () => {
    const selectionState = useSelectionStore.getState();
    
    if (selectionState.points.length < 3) {
      console.warn('[BlastArea] 选点数量不足');
      alert('请至少选择3个点形成选区');
      return;
    }
    
    setIsProcessing(true);
    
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
            setSlopeTopData(upperData.map(pt => ({ id: pt.id, x: pt.x, y: pt.y })));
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
            setSlopeBottomData(lowerData.map(pt => ({ id: pt.id, x: pt.x, y: pt.y })));
            console.log('[BlastArea] 已存储并填充坡脚边界线数据:', lowerData.length, '个点');
          }
          
          // 使用手动选点 + 上边界线两端点形成爆区，填充框选爆区表格
          const topPoints = selectionState.points.filter(p => p.type === 'top');
          if (topPoints.length > 0 && upperBoundary && upperBoundary.point_info && upperBoundary.point_info.length >= 2) {
            // 获取上边界线的首尾两个点
            const upperBoundaryFirst = upperBoundary.point_info[0];
            const upperBoundaryLast = upperBoundary.point_info[upperBoundary.point_info.length - 1];
            
            // 合并：手动选点 + 上边界线首尾点
            const blastAreaPoints = [
              ...topPoints.map((pt, idx) => ({ id: idx + 1, x: pt.x, y: pt.y })),
              { id: topPoints.length + 1, x: upperBoundaryFirst.x, y: upperBoundaryFirst.y },
              { id: topPoints.length + 2, x: upperBoundaryLast.x, y: upperBoundaryLast.y }
            ];
            setCoordTableData(blastAreaPoints);
            console.log('[BlastArea] 已填充爆区坐标数据（手动选点+边界线两端）:', blastAreaPoints.length, '个点');
            
            // 自动绘制闭环连接（爆区范围）
            // 将坡顶点和上边界线点组合成闭环
            eventBus.emit('createBlastAreaClosedLoop', {
              slopeTopPoints: topPoints.map(pt => ({ id: pt.type === 'top' ? 1 : 2, x: pt.x, y: pt.y, z: pt.z })),
              upperBoundaryPoints: upperBoundary.point_info
            });
            console.log('[BlastArea] 已请求绘制爆区闭环');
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
    
    // 准备坡顶线数据（使用后端返回的上边界线数据）
    const topLinePoints = upperBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    
    // 准备坡脚线数据（使用后端返回的下边界线数据）
    const bottomLinePoints = lowerBoundaryData.map(p => ({ x: p.x, y: p.y, z: p.z }));
    
    console.log('[BlastArea] 绘制坡顶线（上边界线），点数:', topLinePoints.length);
    console.log('[BlastArea] 绘制坡脚线（下边界线），点数:', bottomLinePoints.length);
    
    // 发送事件到Canvas3D绘制坡顶线和坡脚线
    eventBus.emit('drawSlopeLines', {
      topPoints: topLinePoints,
      bottomPoints: bottomLinePoints
    });
  };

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
      // 重置后端数据标记
      hasReceivedBackendDataRef.current = false
      // 重置分页
      setCoordTablePage(0)
      setSlopeTopPage(0)
      setSlopeBottomPage(0)
      // 重置所有表格数据和按钮状态到默认值
      resetState()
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
    if (hasData) {
      setBlastAreaDrawEnabled(true)
    }
  }, [coordTableData, selectionPoints])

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
          <Block $style={{
            fontSize: "18px",
            color: "#1a1a1a", 
            paddingBottom: "7px",
            marginBottom: "0px",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}>
            <span style={{
              background: "rgb(41, 49, 55)",
              color: "white",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "14px",
            }}>2</span>
            <span style={{
              fontSize: "20px",
              fontWeight: "bold",
            }}>爆区规划</span>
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
          <Block $style={containerSpacingStyle} marginTop="0">
            <Block
              $style={{
                fontSize: "14px",
                fontWeight: 600,
                marginBottom: "8px",
                color: "#333",
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span style={{
                width: "4px",
                height: "14px",
                backgroundColor: "rgb(41, 49, 55)",
                borderRadius: "2px",
                display: "inline-block"
              }}></span>
              框选爆区平面范围
            </Block>
            
            {/* 导入坐标按钮 - 主按钮样式 */}
            <div style={{ marginBottom: "8px" }}>
              <div
                className={css({
                  ...primaryButtonStyle,
                  position: "relative",
                  width: "100%",
                  flex: "none"
                })}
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
          <Block $style={containerSpacingStyle}>
            <Block
              $style={{
                fontSize: "14px",
                fontWeight: 600,
                marginBottom: "8px",
                color: "#333",
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span style={{
                width: "4px",
                height: "14px",
                backgroundColor: "rgb(41, 49, 55)",
                borderRadius: "2px",
                display: "inline-block"
              }}></span>
              智能识别坡顶坡脚线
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
                  确定并绘图
                </div>
                </div>
              </div>
              
            {/* 爆区参数 */}
            <Block $style={containerSpacingStyle}>
              <Block
                $style={{
                  fontSize: "14px",
                  fontWeight: 600,
                  marginBottom: "8px",
                  color: "#333",
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span style={{
                  width: "4px",
                  height: "14px",
                  backgroundColor: "rgb(41, 49, 55)",
                  borderRadius: "2px",
                  display: "inline-block"
                }}></span>
                爆区参数
              </Block>
            </Block>

            {/* 三个参数 - 去掉背景框 */}
            <div style={{ marginBottom: "8px" }}>
              {/* 超深 */}
              <Block $style={{ marginBottom: "6px" }}>
                <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <Block $style={{ fontSize: "12px", fontWeight: "400", color: "#666", minWidth: "80px" }}>
                    超深(m)
                </Block>
                <Input
                  type="number"
                  aria-label="超深"
                  value={paramValues.superDepth}
                    onChange={(e) => handleParamChange("superDepth", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          backgroundColor: "#ffffff",
                          borderRadius: "4px",
                          flex: 1,
                          height: "32px",
                          fontSize: "11px"
                        }
                      }
                    }}
                  />
                  <div 
                    style={{ 
                      position: "relative", 
                      display: "inline-block",
                      marginLeft: "4px",
                      cursor: "pointer"
                    }}
                    onMouseEnter={(e) => handleTooltipShow('superDepth', e)}
                    onMouseLeave={handleTooltipHide}
                  >
                    <div style={typeDotHintStyle}>
                      i
                    </div>
                  </div>
                </Block>
              </Block>

              {/* 开挖面倾角 */}
              <Block $style={{ marginBottom: "0px" }}>
                <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <Block $style={{ fontSize: "12px", fontWeight: "400", color: "#666", minWidth: "80px" }}>
                    开挖面倾角(°)
                </Block>
                <Input
                  type="number"
                    aria-label="开挖面倾角"
                  value={paramValues.slopeAngle}
                    onChange={(e) => handleParamChange("slopeAngle", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          backgroundColor: "#ffffff",
                          borderRadius: "4px",
                          flex: 1,
                          height: "32px",
                          fontSize: "11px"
                        }
                      }
                    }}
                  />
                  <div 
                    style={{ 
                      position: "relative", 
                      display: "inline-block",
                      marginLeft: "4px",
                      cursor: "pointer"
                    }}
                    onMouseEnter={(e) => handleTooltipShow('slopeAngle', e)}
                    onMouseLeave={handleTooltipHide}
                  >
                    <div style={typeDotHintStyle}>
                      i
                    </div>
                  </div>
                </Block>
              </Block>
            </div>

            {/* 保存数据按钮 - 辅助按钮样式 */}
            <div style={{ marginTop: "12px" }}>
              <div
                onClick={() => handleSelectionModeChange("saveData", "save")}
                className={css(hasValidParamData ? auxiliaryButtonStyle : auxiliaryDisabledStyle)}
                style={{ cursor: hasValidParamData ? 'pointer' : 'not-allowed' }}
              >
                <div style={hasValidParamData ? auxiliaryButtonTextStyle : disabledTextStyle}>
                保存数据
                </div>
              </div>
            </div>
          </Block>

        </Block>
      </Scrollable>
      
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
          {activeTooltip === 'superDepth' && '超深是指炮孔的实际深度超出边坡台阶高度的部分'}
          {activeTooltip === 'slopeAngle' && '开挖面倾角是指边坡坡面与水平面之间所形成的夹角'}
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
              <button
                onClick={handleConfirmDialogCancel}
                style={{
                  padding: "10px 24px",
                  fontSize: "14px",
                  fontWeight: 500,
                  color: "#666",
                  backgroundColor: "#f5f5f5",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#eee";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "#f5f5f5";
                }}
              >
                取消
              </button>
              <button
                onClick={handleConfirmDialogOk}
                style={{
                  padding: "10px 24px",
                  fontSize: "14px",
                  fontWeight: 500,
                  color: "white",
                  backgroundColor: "#2855fc",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#1e3fd1";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "#2855fc";
                }}
              >
                确定
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </Block>
  )
}