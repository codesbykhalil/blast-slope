import React, { useRef, useState, useEffect, useCallback } from "react";
import { useStyletron } from "baseui";
import { Block } from "baseui/block";
import { Modal } from "baseui/modal";
import { Input } from "baseui/input";
import { Button, SIZE } from "baseui/button";
import { StatefulTooltip } from "baseui/tooltip";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useIsSidebarOpen from "~/hooks/useIsSidebarOpen"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { useNetworkStore } from "~/store/networkStore";
import { usePanelStore } from "~/store/panelStore";
import { networkApi } from "~/api/network";
import useBlastHoleStore from "~/store/blastHoleStore";
import { useRockStrengthStore } from "~/store/rockStrengthStore";
import { useDosageStore } from "~/store/dosageStore";
import { cloudFileApi } from "~/api/cloudFile";
import holesApi from "~/api/holes";
import useTableDataStore from "~/store/tableDataStore";
import type { 
  NetworkCalculationResponse, 
  BlastHoleParams
} from "~/types/network";
import { NetworkCalculationStatus } from "~/types/network";

import cookie from 'js-cookie'
import eventBus from "~/utils/eventBus";
import { getHoleColorCSSByType, getHoleColorByType, HOLE_COLORS, colorToCSS } from "~/constants/holeColors";

// Three.js 相关 import（用于起爆顺序图 canvas）
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { renderOutline, calculateArcParams } from "../../Canvas/CanvasOutline";

// 导入按钮样式
import "~/styles/easyButton.css";

// echarts库
import * as echarts from 'echarts/core';
import {
  TooltipComponent,
  TooltipComponentOption,
  GridComponent,
  GridComponentOption,
  LegendComponent,
  LegendComponentOption
} from 'echarts/components';
import { BarChart, BarSeriesOption } from "echarts/charts";
import { CanvasRenderer } from "echarts/renderers";
import { ScatterChart, ScatterSeriesOption } from 'echarts/charts';

// material-ui库
import { styled } from '@mui/material/styles';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';

// echarts按需引入
echarts.use([
  TooltipComponent,
  GridComponent,
  LegendComponent,
  BarChart,
  ScatterChart,
  CanvasRenderer
])

// echarts类型定义
type EChartsOption = echarts.ComposeOption<
  | TooltipComponentOption
  | GridComponentOption
  | LegendComponentOption
  | BarSeriesOption
>

// 确定表格数据类型并返回定义变量
function createData(
  serialNumber: number, // 序号
  category: string, // 炮孔类型
  count: number, // 孔数
  holeLength: number | null | undefined, // 孔深(m)
  dosage: number, // 装药量
  cartridgeCount: number, // 药卷个数
  time: number, // 起爆时间
  order: number, // 起爆顺序
  cuttingNum?: number | null, // 掏槽孔级数（掏槽孔专用）
  shrinkNum?: number | null,  // 辅助孔内缩层数（辅助孔专用）
  isBottom?: number | null    // 周边孔是否底板（周边孔专用）
): BlastHoleParams {
  return {
    serialNumber,
    category,
    count,
    holeLength: holeLength ?? null,
    dosage,
    cartridgeCount,
    time,
    order,
    cuttingNum: cuttingNum ?? null,
    shrinkNum: shrinkNum ?? null,
    isBottom: isBottom ?? null
  }
}

// 弹窗宽度设置
const SIDEBAR_WIDTH = 560;
const NAVBAR_HEIGHT = 64;

export default function () {
  const [css, theme] = useStyletron()
  const isSidebarOpen = useIsSidebarOpen()
  const setIsSidebarOpen = useSetIsSidebarOpen()

  // 添加加载动画样式
  React.useEffect(() => {
    const style = document.createElement('style')
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `
    document.head.appendChild(style)
    return () => {
      document.head.removeChild(style)
    }
  }, [])
  
  // 全局状态管理
  const dosage = useNetworkStore(state => state.dosage)
  const setDosage = useNetworkStore(state => state.setDosage)
  const networkData = useNetworkStore(state => state.networkData)
  const setNetworkData = useNetworkStore(state => state.setNetworkData)
  const calculationStatus = useNetworkStore(state => state.calculationStatus)
  const setCalculationStatus = useNetworkStore(state => state.setCalculationStatus)
  const errorMessage = useNetworkStore(state => state.errorMessage)
  const setErrorMessage = useNetworkStore(state => state.setErrorMessage)
  const rows = useNetworkStore(state => state.rows)
  const setRows = useNetworkStore(state => state.setRows)
  const networkImageUrl = useNetworkStore(state => state.networkImageUrl)
  const setNetworkImageUrl = useNetworkStore(state => state.setNetworkImageUrl)
  const hasValidNetworkData = useNetworkStore(state => state.hasValidNetworkData)
  const chargingDiagramImages = useNetworkStore(state => state.chargingDiagramImages)
  const setChargingDiagramImages = useNetworkStore(state => state.setChargingDiagramImages)

  // 使用全局状态替换本地状态
  const showOrderChart = usePanelStore(state => state.networkOrderChart)
  const setNetworkOrderChart = usePanelStore(state => state.setNetworkOrderChart)

  const chartRef = useRef<HTMLDivElement>(null)
  const orderChartRef = useRef<HTMLDivElement>(null)
  // 🔧 修复：使用 ref 存储图表实例，避免闭包问题
  const chartInstanceRef = useRef<echarts.ECharts | null>(null)
  const orderChartInstanceRef = useRef<echarts.ECharts | null>(null)
  const [chartInstance, setChartInstance] = useState<echarts.ECharts | null>(null)
  const [orderChartInstance, setOrderChartInstance] = useState<echarts.ECharts | null>(null)
  
  // 本地UI状态（不需要持久化的状态）
  const [imageLoading, setImageLoading] = useState<boolean>(false)
  const [editableRows, setEditableRows] = useState<BlastHoleParams[]>([])
  const [isSaving, setIsSaving] = useState<boolean>(false)
  
  // 图片缩放和拖拽状态
  const [imageScale, setImageScale] = useState<number>(1)
  const [imagePosition, setImagePosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const imagePositionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const imageContainerRef = useRef<HTMLDivElement>(null)
  
  // 同步ref和state
  useEffect(() => {
    imagePositionRef.current = imagePosition
  }, [imagePosition])

  // ===== 装药结构示意图相关状态和函数 =====
  // 装药结构示意图相关状态 - 支持两个装药结构（周边孔一和周边孔2）
  const [chargingDiagramData, setChargingDiagramData] = useState<{
    holeLength: number;
    positions: Array<{ start: number; end: number }>;
    spacing: number;
    leftover: number;
    level: string;
    n: number;
    sigma: number;
    dosage: number | null; // 装药量(kg)
    isBottom: number; // 0=拱墙孔（周边孔一），1=底板孔（周边孔2）
  }[] | null>(null);
  
  // 孔底装药量设置（周边孔1和周边孔2分别设置）
  const [bottomDosage1, setBottomDosage1] = useState<number | null>(null); // 周边孔1的孔底装药量
  const [bottomDosage2, setBottomDosage2] = useState<number | null>(null); // 周边孔2的孔底装药量
  const [bottomDosage1Input, setBottomDosage1Input] = useState<string>(''); // 周边孔1的输入值（用于支持输入过程中的中间状态）
  const [bottomDosage2Input, setBottomDosage2Input] = useState<string>(''); // 周边孔2的输入值（用于支持输入过程中的中间状态）
  
  // 装药间隔设置（周边孔1和周边孔2分别设置，单位：米）
  const [chargingSpacing1, setChargingSpacing1] = useState<number | null>(null); // 周边孔1的装药间隔
  const [chargingSpacing2, setChargingSpacing2] = useState<number | null>(null); // 周边孔2的装药间隔
  const [chargingSpacing1Input, setChargingSpacing1Input] = useState<string>(''); // 周边孔1的输入值（用于支持输入过程中的中间状态）
  const [chargingSpacing2Input, setChargingSpacing2Input] = useState<string>(''); // 周边孔2的输入值（用于支持输入过程中的中间状态）

  // 🔧 修复：在组件顶层创建通用的图片保存回调函数（不能在 map 内使用 hooks）
  const handleImageReady = useCallback((label: string) => {
    return (dataUrl: string, width: number, height: number) => {
      // 从 store 获取当前图片列表
      const prevImages = useNetworkStore.getState().chargingDiagramImages;
      // 移除同标签的旧图片（如果有）
      const filtered = prevImages.filter((img: { label: string }) => img.label !== label);
      // 添加新图片
      const newImage = {
        label,
        dataUrl,
        width,
        height,
      };
      const updated = [...filtered, newImage];
      setChargingDiagramImages(updated);
      console.log(`[Network] 装药结构图已保存到 store: ${label}，当前共 ${updated.length} 张图片`);
    };
  }, [setChargingDiagramImages]);
  
  // 获取岩体强度值
  const rockStrength = useRockStrengthStore(state => state.ucs);
  
  // 直接从store获取装药量数据
  const dosageData = useDosageStore(state => state.dosageData)
  const getDosage1 = useDosageStore(state => state.getDosage1)
  const getDosage2 = useDosageStore(state => state.getDosage2)
  
  // 获取炮孔数据
  const blastHoles = useBlastHoleStore(state => state.blastHoles)
  
  // 获取轮廓线数据（用于起爆顺序图 canvas）
  const tableData = useTableDataStore(state => state.tableData)
  
  // 装药结构计算表
  const CHARGING_TABLE = [
    { level: "非常易爆破", lo: 0.0, hi: 0.3, spacing: 0.30 },
    { level: "易爆破", lo: 0.3, hi: 0.6, spacing: 0.25 },
    { level: "较易爆破", lo: 0.6, hi: 1.2, spacing: 0.20 },
    { level: "一般", lo: 1.2, hi: 1.8, spacing: 0.15 },
    { level: "较难爆破", lo: 1.8, hi: 3.0, spacing: 0.10 },
    { level: "难爆破", lo: 3.0, hi: 5.4, spacing: 0.10 },
    { level: "非常难爆破", lo: 5.4, hi: Infinity, spacing: 0.10 },
  ];
  
  // 如果 useRockStrengthStore 存的是 UCS(MPa)，先把 UCS 转成 σ_t(MPa)
  const ROCK_STRENGTH_IS_UCS = true;
  const UCS_TO_T_RATIO = 0.10; // 经验系数，0.08~0.12 可调

  const toSigmaT = (valueFromStore: number | null | undefined): number => {
    const v = Number.isFinite(valueFromStore as number) ? Math.max(0, Number(valueFromStore)) : NaN;
    if (!Number.isFinite(v)) return 1.5; // 兜底 1.5 MPa
    const sigmaT = ROCK_STRENGTH_IS_UCS ? v * UCS_TO_T_RATIO : v;
    return Math.max(0.01, sigmaT); // 避免 0 触发"假值"判断
  };

  // 根据岩体抗拉强度查找间距
  const spacingFromSigma = (sigma_t: number): { level: string; spacing: number } => {
    for (const item of CHARGING_TABLE) {
      if (sigma_t >= item.lo && sigma_t < item.hi) {
        return { level: item.level, spacing: item.spacing };
      }
    }
    // 默认返回最后一个
    const last = CHARGING_TABLE[CHARGING_TABLE.length - 1];
    return { level: last.level, spacing: last.spacing };
  };
  
  // 根据炸药类型获取单截药卷重量（kg）
  // 32mm/300mm → 0.3kg；40mm/300mm → 0.5kg；默认为0.5kg
  const getCartridgeWeight = (): number => {
    // 1) 优先从项目保存数据中读取（SavedProjectMessage / DrillingData）
    try {
      const savedProject = sessionStorage.getItem('SavedProjectMessage');
      if (savedProject) {
        const parsed = JSON.parse(savedProject);
        // 优先读取 DrillingData.radio，如果没有则读取 DrillingData.chargeType
        let radio = parsed?.DrillingData?.radio;
        if (radio == null && parsed?.DrillingData?.chargeType != null) {
          radio = String(parsed.DrillingData.chargeType);
        }
        // 也尝试从顶层读取 chargeType（向后兼容）
        if (radio == null && parsed?.chargeType != null) {
          radio = String(parsed.chargeType);
        }
        
        if (radio === '2' || radio === 2) {
          console.log('[装药结构] 检测到32mm炸药，单截装药量: 0.3kg');
          return 0.3;
        }
        if (radio === '1' || radio === 1) {
          console.log('[装药结构] 检测到40mm炸药，单截装药量: 0.5kg');
          return 0.5;
        }
        
        console.log('[装药结构] SavedProjectMessage 中的 radio 值:', radio, '完整数据:', parsed?.DrillingData);
      }
    } catch (e) {
      console.warn('[装药结构] 读取 SavedProjectMessage 失败:', e);
    }

    // 2) 尝试从钻孔参数的持久化数据中读取（sessionStorage: parameter-drilling）
    try {
      const persisted = sessionStorage.getItem('parameter-drilling');
      if (persisted) {
        const parsed = JSON.parse(persisted);
        const radio = parsed?.state?.radio ?? parsed?.radio;
        if (radio === '2' || radio === 2) {
          console.log('[装药结构] 从 parameter-drilling 检测到32mm炸药，单截装药量: 0.3kg');
          return 0.3;
        }
        if (radio === '1' || radio === 1) {
          console.log('[装药结构] 从 parameter-drilling 检测到40mm炸药，单截装药量: 0.5kg');
          return 0.5;
        }
      }
    } catch (e) {
      console.warn('[装药结构] 读取 parameter-drilling 失败:', e);
    }

    // 兜底：默认0.5kg
    console.warn('[装药结构] 未找到炸药类型数据，使用默认值: 0.5kg');
    return 0.5;
  };

  // 计算装药布局（新算法：根据装药量判断药卷数量）
  const computeLayout = (
    holeLength: number,
    cartridgeLen: number,
    spacing: number,
    dosage: number | null,
    isBottom: number = 0, // 0=周边孔1，1=周边孔2
    spacing2?: number, // 可选：第三段及以后的间距（用于周边孔1的特殊情况）
    bottomDosage?: number | null, // 可选：孔底装药量（kg），如果设置则优先使用此值计算孔底药卷数量
    customSpacing?: number | null // 可选：自定义装药间隔（m），如果设置则使用此值，忽略原来的复杂规则
  ): { positions: Array<{ start: number; end: number }>; n: number; leftover: number } => {
    if (holeLength <= 0 || cartridgeLen <= 0 || spacing < 0) {
      throw new Error("孔深和药卷长度必须 > 0，间距 ≥ 0");
    }
    
    const positions: Array<{ start: number; end: number }> = [];
    const cartridgeWeight = getCartridgeWeight(); // 单截药卷装药量（kg），随炸药类型变动
    
    // 调试日志：检查获取到的单截装药量
    if (dosage != null && dosage > 0) {
      console.log('[装药结构计算] 参数:', {
        dosage,
        cartridgeWeight,
        isBottom: isBottom === 0 ? '上周边孔' : '下周边孔',
        expectedCartridges: Math.ceil(dosage / cartridgeWeight)
      });
    }
    
    // 如果没有装药量，使用旧算法
    if (dosage === null || dosage === undefined || isNaN(dosage) || dosage <= 0) {
      const n = Math.floor((holeLength + spacing) / (cartridgeLen + spacing));
      let x = 0.0;
      
      for (let i = 0; i < n; i++) {
        const start = x;
        const end = x + cartridgeLen;
        
        if (end > holeLength) {
          break;
        }
        
        positions.push({ start, end });
        x = end + spacing;
      }
      
      const used = n * cartridgeLen + Math.max(n - 1, 0) * spacing;
      const leftover = Math.max(holeLength - used, 0.0);
      
      return { positions, n, leftover };
    }
    
    // 新算法：根据装药量判断（基于动态的cartridgeWeight）
    let numCartridges = 0;
    let bottomCount = 0; // 孔底药卷数量
    let remainingDosage = dosage; // 剩余装药量
    
    // 如果设置了孔底装药量，优先使用孔底装药量计算孔底药卷数量
    if (bottomDosage != null && bottomDosage > 0 && dosage != null && dosage > 0) {
      // 确保孔底装药量不超过总装药量
      const normalizedBottomDosage = Math.min(bottomDosage, dosage);
      // 根据孔底装药量计算孔底药卷数量（向上取整）
      bottomCount = Math.ceil(normalizedBottomDosage / cartridgeWeight);
      // 剩余装药量 = 总装药量 - 孔底装药量
      remainingDosage = Math.max(0, dosage - normalizedBottomDosage);
      // 计算剩余装药量需要的药卷数量
      const remainingCartridges = remainingDosage > 0 ? Math.ceil(remainingDosage / cartridgeWeight) : 0;
      // 总药卷数量 = 孔底药卷数量 + 剩余药卷数量
      numCartridges = bottomCount + remainingCartridges;
    } else {
      // 如果没有设置孔底装药量，使用原逻辑
      // 基于单截药卷重量动态计算阈值（使用 Math.round 避免浮点数精度问题）
      const threshold1 = Math.round(1 * cartridgeWeight * 100) / 100; // 1截药卷的重量
      const threshold2 = Math.round(2 * cartridgeWeight * 100) / 100; // 2截药卷的重量
      const threshold3 = Math.round(3 * cartridgeWeight * 100) / 100; // 3截药卷的重量
      const threshold4 = Math.round(4 * cartridgeWeight * 100) / 100; // 4截药卷的重量
      
      // 对装药量也进行精度处理
      const normalizedDosage = Math.round(dosage * 100) / 100;
      
      if (normalizedDosage <= threshold1) {
        // 装药量 <= 1截药卷重量：只在孔底放一截药卷
        numCartridges = 1;
        bottomCount = 1;
      } else if (normalizedDosage <= threshold2) {
        // 1截 < 装药量 <= 2截：在孔底放两截药卷
        numCartridges = 2;
        bottomCount = 2;
      } else if (normalizedDosage <= threshold3) {
        // 2截 < 装药量 <= 3截：在孔底放三截药卷
        numCartridges = 3;
        bottomCount = 3;
      } else if (normalizedDosage <= threshold4) {
        // 3截 < 装药量 <= 4截：在孔底放四截药卷
        numCartridges = 4;
        bottomCount = 4;
      } else {
        // 装药量 > 4截：在孔底放四截药卷，然后按间距继续放置
        // 计算总共需要多少截药卷
        numCartridges = Math.ceil(dosage / cartridgeWeight);
        // 至少要有四截（孔底的四截）
        numCartridges = Math.max(numCartridges, 4);
        bottomCount = 4;
      }
      remainingDosage = dosage - (bottomCount * cartridgeWeight);
    }
    
    // 从孔底开始放置（孔底在左边，从左边开始）
    let x = 0.0; // 从孔底开始
    
    // 调试日志：输出计算结果
    if (dosage != null && dosage > 0) {
      console.log('[装药结构计算] 结果:', {
        dosage,
        cartridgeWeight,
        bottomDosage: bottomDosage ?? null,
        remainingDosage,
        numCartridges,
        bottomCount,
        isBottom: isBottom === 0 ? '上周边孔' : '下周边孔'
      });
    }
    
    for (let i = 0; i < bottomCount && i < numCartridges; i++) {
      const start = x;
      const end = x + cartridgeLen;
      
      if (end > holeLength) {
        break;
      }
      
      positions.push({ start, end });
      // 孔底的药卷挨在一起，没有间隔
      x = end; // 直接接上，不加间距
    }
    
    // 如果总药卷数大于孔底药卷数，继续按间距放置剩余的药卷
    // 判断条件：如果有剩余装药量（remainingDosage > 0），或者总药卷数大于孔底药卷数
    const hasRemainingCartridges = numCartridges > bottomCount && remainingDosage > 0;
    if (hasRemainingCartridges) {
      // 🔧 如果设置了自定义装药间隔，使用自定义值，忽略原来的复杂规则
      if (customSpacing != null && customSpacing > 0) {
        // 使用自定义装药间隔：从孔底药卷之后开始，所有剩余药卷都使用这个间距
        x = x + customSpacing; // 孔底最后一段与下一段之间的间距
        
        // 从孔底药卷之后开始按自定义间距放置
        for (let i = bottomCount; i < numCartridges; i++) {
          const start = x;
          const end = x + cartridgeLen;
          
          if (end > holeLength) {
            break;
          }
          
          positions.push({ start, end });
          // 后续段的间距都使用自定义间距
          x = end + customSpacing;
        }
      } else {
        // 使用原来的复杂规则
        // 🔧 如果设置了孔底装药量，使用通用逻辑；否则使用特殊逻辑
        const useCustomBottomDosage = bottomDosage != null && bottomDosage > 0;
        
        if (isBottom === 1 && !useCustomBottomDosage && bottomCount === 4) {
          // 下周边眼（周边孔2）的特殊逻辑（仅适用于默认情况：bottomCount = 4）：
          // 前四段挨在一起，第四段与第五段之间是0.45米
          // 第五段和第六段挨在一起（如果有第六段）
          // 第六段与第七段之间有间距，第七段及以后按间距放置
          const spacingAfterFourth = 0.45; // 第四段与第五段之间的间距
          
          // 第五截开始，先加上间距（第四段与第五段之间的间距）
          x = x + spacingAfterFourth;
          
          // 放置第五截
          if (numCartridges >= 5) {
            const start5 = x;
            const end5 = x + cartridgeLen;
            if (end5 <= holeLength) {
              positions.push({ start: start5, end: end5 });
              x = end5;
              
              // 如果有第六截，紧挨第五截放置（第5和第6截挨在一起）
              if (numCartridges >= 6) {
                const start6 = x;
                const end6 = x + cartridgeLen;
                if (end6 <= holeLength) {
                  positions.push({ start: start6, end: end6 });
                  x = end6;
                  
                  // 从第七截开始，按间距放置
                  if (numCartridges > 6) {
                    for (let i = 6; i < numCartridges; i++) {
                      x = x + spacing;
                      const start = x;
                      const end = x + cartridgeLen;
                      
                      if (end > holeLength) {
                        break;
                      }
                      
                      positions.push({ start, end });
                      x = end;
                    }
                  }
                }
              }
            }
          }
        } else {
          // 上周边眼（周边孔1）或其他情况（包括设置了孔底装药量的下周边眼）：孔底药卷挨在一起，剩余药卷按间距放置
          let spacingAfterBottom: number;
          let spacingAfterNext: number;
          
          if (isBottom === 0 && spacing2 !== undefined) {
            // 上周边眼（周边孔1）：孔底最后一段与下一段之间的间距是0.5米，其余是spacing2
            spacingAfterBottom = 0.5;
            spacingAfterNext = spacing2;
          } else if (isBottom === 1) {
            // 下周边眼（周边孔2）：使用传入的 spacing 参数（通常是0.475）
            spacingAfterBottom = spacing;
            spacingAfterNext = spacing;
          } else {
            // 其他情况：使用传入的 spacing 参数
            spacingAfterBottom = spacing;
            spacingAfterNext = spacing;
          }
          
          // 从孔底药卷之后开始，先加上间距（孔底最后一段与下一段之间的间距）
          x = x + spacingAfterBottom;
          
          // 从孔底药卷之后开始按间距放置
          for (let i = bottomCount; i < numCartridges; i++) {
            const start = x;
            const end = x + cartridgeLen;
            
            if (end > holeLength) {
              break;
            }
            
            positions.push({ start, end });
            // 后续段的间距使用spacingAfterNext
            x = end + spacingAfterNext;
          }
        }
      }
    }
    
    const n = positions.length;
    // 重新计算已使用的长度
    let used = 0;
    if (n <= bottomCount) {
      // 孔底药卷数量及以下：全部挨在一起
      used = n * cartridgeLen;
    } else {
      // 超过孔底药卷数量：孔底药卷挨在一起 + 后续按间距的
      // 🔧 如果使用了自定义装药间隔，使用自定义值计算
      if (customSpacing != null && customSpacing > 0) {
        // 使用自定义装药间隔：孔底药卷 + 自定义间距 + 后续段的药卷 + 后续段的间距
        used = bottomCount * cartridgeLen + customSpacing + (n - bottomCount) * cartridgeLen + Math.max(0, n - bottomCount - 1) * customSpacing;
      } else if (isBottom === 0 && spacing2 !== undefined) {
        // 周边孔1：孔底药卷挨在一起，孔底最后一段与下一段之间是0.5米，后续段是spacing2
        const spacingAfterBottom = 0.5;
        const spacingAfterNext = spacing2;
        // 孔底药卷 + 孔底最后一段与下一段之间的间距 + 后续段的药卷 + 后续段的间距
        used = bottomCount * cartridgeLen + spacingAfterBottom + (n - bottomCount) * cartridgeLen + Math.max(0, n - bottomCount - 1) * spacingAfterNext;
      } else if (isBottom === 1) {
        // 下周边眼（周边孔2）：孔底药卷挨在一起，孔底最后一段与下一段之间是0.45米
        // 第五段和第六段挨在一起（如果有第六段），第六段与第七段之间有间距，第七段及以后按间距
        // 注意：此逻辑假设孔底是4截，如果孔底是3截，此逻辑需要调整
        const spacingAfterBottom = 0.45;
        if (bottomCount === 4) {
          // 孔底是4截的情况
          if (n === 5) {
            // 只有5段：前四段 + 间距 + 第五段
            used = 4 * cartridgeLen + spacingAfterBottom + cartridgeLen;
          } else if (n === 6) {
            // 只有6段：前四段 + 间距 + 第五、第六段
            used = 4 * cartridgeLen + spacingAfterBottom + 2 * cartridgeLen;
          } else {
            // 7段及以上：前四段 + 间距 + 第五、第六段 + 间距 + 第七段及以后
            used = 4 * cartridgeLen + spacingAfterBottom + 2 * cartridgeLen + spacing + (n - 6) * cartridgeLen + Math.max(0, n - 7) * spacing;
          }
        } else {
          // 孔底不是4截的情况（如3截），使用通用逻辑
          used = bottomCount * cartridgeLen + spacingAfterBottom + (n - bottomCount) * cartridgeLen + Math.max(0, n - bottomCount - 1) * spacing;
        }
      } else {
        // 其他情况：孔底药卷挨在一起 + 后续按间距
        used = bottomCount * cartridgeLen + (n - bottomCount) * (cartridgeLen + spacing);
      }
    }
    const leftover = Math.max(holeLength - used, 0.0);
    
    return { positions, n, leftover };
  };
  
  // 计算装药结构的通用函数 - 支持分别计算周边孔一和周边孔2
  // 从表格数据（优先使用 editableRows，如果没有则使用 rows）中获取装药量
  const updateChargingDiagram = useCallback(() => {
    // 只有当计算状态为 SUCCESS 时，才计算装药结构图
    // 这样可以避免在点击"一键布置炮孔"时自动显示装药结构图
    if (calculationStatus !== NetworkCalculationStatus.SUCCESS) {
      setChargingDiagramData(null);
      return;
    }
    
    // 🔧 修复：优先使用 editableRows（用户正在编辑的数据），如果没有则使用 rows（已保存的数据）
    // 这样用户修改表格数据后，装药结构图能立即更新
    const currentRows = editableRows.length > 0 ? editableRows : rows;
    
    // 如果没有表格数据，不计算
    if (!currentRows || currentRows.length === 0) {
      setChargingDiagramData(null);
      return;
    }

    // 只看周边孔
    const surroundingHoles = blastHoles.filter(h => h.holeType === '周边孔');
  
    // 无数据时，不计算
    if (surroundingHoles.length === 0) {
      setChargingDiagramData(null);
      return;
    }
  
    // 从表格数据中查找周边孔1和周边孔2的装药量
    // 通过 isBottom 字段匹配：isBottom === 0 或 null/undefined 对应周边孔1（上周边眼）
    // isBottom === 1 对应周边孔2（下周边眼）
    // 注意：category 可能是"周边孔-1"、"周边孔-2"等格式
    // 注意：isBottom 可能是数字或字符串，需要兼容处理
    const normalizeIsBottom = (value: number | null | undefined): number | null => {
      if (value === null || value === undefined) return null;
      if (typeof value === 'number') return value;
      const num = Number(value);
      return isNaN(num) ? null : num;
    };
    
    // 查找所有周边孔行（从 editableRows 或 rows 中查找）
    const allSurroundingRows = currentRows.filter(r => {
      const isSurrounding = r.category && (r.category.includes('周边孔') || r.category.startsWith('周边孔'));
      return isSurrounding;
    });
    
    // 优先通过 isBottom 字段匹配
    let row1 = allSurroundingRows.find(r => {
      const isBottomValue = normalizeIsBottom(r.isBottom);
      return isBottomValue === 0 || isBottomValue === null;
    });
    let row2 = allSurroundingRows.find(r => {
      const isBottomValue = normalizeIsBottom(r.isBottom);
      return isBottomValue === 1;
    });
    
    // 如果通过 isBottom 找不到，尝试通过 category 名称匹配
    // "周边孔-1" 对应上周边眼，"周边孔-2" 对应下周边眼
    if (!row1 || !row2) {
      const row1ByName = allSurroundingRows.find(r => {
        // 匹配"周边孔-1"或第一个周边孔行
        return r.category === '周边孔-1' || r.category === '周边孔' || 
               (r.category && r.category.match(/^周边孔-1$/));
      });
      const row2ByName = allSurroundingRows.find(r => {
        // 匹配"周边孔-2"或第二个周边孔行
        return r.category === '周边孔-2' || 
               (r.category && r.category.match(/^周边孔-2$/));
      });
      
      // 如果通过名称找到了，且之前没找到，则使用名称匹配的结果
      if (!row1 && row1ByName) {
        row1 = row1ByName;
        console.log('[装药结构] 通过名称匹配找到上周边眼:', row1);
      }
      if (!row2 && row2ByName) {
        row2 = row2ByName;
        console.log('[装药结构] 通过名称匹配找到下周边眼:', row2);
      }
      
      // 如果还是找不到，尝试使用顺序：第一个周边孔行是上周边眼，第二个是下周边眼
      if (!row1 && allSurroundingRows.length > 0) {
        row1 = allSurroundingRows[0];
        console.log('[装药结构] 使用第一个周边孔行作为上周边眼:', row1);
      }
      if (!row2 && allSurroundingRows.length > 1) {
        row2 = allSurroundingRows[1];
        console.log('[装药结构] 使用第二个周边孔行作为下周边眼:', row2);
      }
    }
    
    console.log('[装药结构] 查找表格数据:', {
      dataSource: editableRows.length > 0 ? 'editableRows' : 'rows',
      allRows: currentRows.map(r => ({ category: r.category, isBottom: r.isBottom, dosage: r.dosage })),
      allSurroundingRows: allSurroundingRows.map(r => ({ category: r.category, isBottom: r.isBottom, dosage: r.dosage, isBottomType: typeof r.isBottom })),
      row1: row1 ? { category: row1.category, isBottom: row1.isBottom, dosage: row1.dosage } : null,
      row2: row2 ? { category: row2.category, isBottom: row2.isBottom, dosage: row2.dosage } : null
    });
    
    // 使用找到的 row1 和 row2
    const finalRow1 = row1;
    const finalRow2 = row2;
    
    // 如果没有找到周边孔1和周边孔2的数据，不计算
    if (!finalRow1 && !finalRow2) {
      console.log('[装药结构] 未找到周边孔数据，不计算装药结构图');
      setChargingDiagramData(null);
      return;
    }
  
    // 按isBottom分组：0=拱墙孔（周边孔一），1=底板孔（周边孔2）
    const archWallHoles = surroundingHoles.filter(h => 
      h.isBottom === 0 || h.isBottom === '0' || h.isBottom === undefined || h.isBottom === null
    );
    const bottomHoles = surroundingHoles.filter(h => 
      h.isBottom === 1 || h.isBottom === '1'
    );
    
    console.log('[装药结构] 炮孔分组:', {
      surroundingHolesCount: surroundingHoles.length,
      archWallHolesCount: archWallHoles.length,
      bottomHolesCount: bottomHoles.length,
      archWallHoles: archWallHoles.map(h => ({ id: h.id, isBottom: h.isBottom })),
      bottomHoles: bottomHoles.map(h => ({ id: h.id, isBottom: h.isBottom }))
    });
  
    const diagramDataList: Array<{
      holeLength: number;
      positions: Array<{ start: number; end: number }>;
      spacing: number;
      leftover: number;
      level: string;
      n: number;
      sigma: number;
      dosage: number | null;
      isBottom: number;
    }> = [];
  
    // ✅ 用 toSigmaT 把 UCS 转成 σ_t，再按表查间隔
    const sigma = toSigmaT(rockStrength);
    const cartridgeLen = 0.15; // 药卷长度（m）
    const { level, spacing } = spacingFromSigma(sigma);
  
    // 计算拱墙孔（周边孔一）的装药结构
    let archWallN = 0; // 保存上周边眼的药卷数量，用于下周边眼的特殊判断
    if (archWallHoles.length > 0 && finalRow1) {
      const target = archWallHoles[0];
      
      const holeLength = Math.abs(target.z2 - target.z1);
      if (holeLength > 0) {
        try {
          // 从表格数据中获取周边孔1的装药量
          const dosage = finalRow1.dosage;
          console.log('[装药结构] 周边孔1装药量（来自表格）:', dosage);
          
          if (dosage != null && dosage > 0) {
            // 周边孔1的装药间隔：第一、第二段与第三段之间是50cm（0.5m），其余是52.5cm（0.525m）
            const spacingForArchWall = 0.525; // 第三段及以后的间距
            const { positions, n, leftover } = computeLayout(holeLength, cartridgeLen, 0.5, dosage, 0, spacingForArchWall, bottomDosage1, chargingSpacing1);
            archWallN = n; // 保存上周边眼的药卷数量
            if (positions.length > 0) {
              diagramDataList.push({
                holeLength,
                positions,
                spacing: spacingForArchWall,
                leftover,
                level,
                n,
                sigma,
                dosage,
                isBottom: 0
              });
            }
          }
        } catch (error) {
          console.error('计算拱墙孔装药结构失败:', error);
        }
      }
    }
  
    // 计算底板孔（周边孔2）的装药结构
    console.log('[装药结构] 检查下周边眼条件:', {
      bottomHolesLength: bottomHoles.length,
      hasRow2: !!finalRow2,
      row2Data: finalRow2 ? { category: finalRow2.category, isBottom: finalRow2.isBottom, dosage: finalRow2.dosage } : null
    });
    
    if (bottomHoles.length > 0 && finalRow2) {
      const target = bottomHoles[0];
      
      const holeLength = Math.abs(target.z2 - target.z1);
      console.log('[装药结构] 下周边眼孔深:', holeLength);
      
      if (holeLength > 0) {
        try {
          // 从表格数据中获取周边孔2的装药量
          const dosage = finalRow2.dosage;
          console.log('[装药结构] 周边孔2装药量（来自表格）:', dosage);
          
          if (dosage != null && dosage > 0) {
            // 周边孔2的装药间隔固定为47.5cm（0.475m）
            const spacingForBottom = 0.475;
            let { positions, n, leftover } = computeLayout(holeLength, cartridgeLen, spacingForBottom, dosage, 1, undefined, bottomDosage2, chargingSpacing2);
            
            // 特殊情况：如果上周边眼算出来只需要五截药，那么对应的下周边眼就是六截
            // 六截放置的方式是：前面四截无间隔放置，然后间距0.45之后，第五和第六截无间隔放置
            if (archWallN === 5) {
              console.log('[装药结构] 检测到上周边眼为5截，下周边眼强制为6截');
              // 重新计算：强制为6截
              positions = [];
              let x = 0.0; // 从孔底开始
              
              // 前四截无间隔放置
              for (let i = 0; i < 4; i++) {
                const start = x;
                const end = x + cartridgeLen;
                if (end <= holeLength) {
                  positions.push({ start, end });
                  x = end; // 直接接上，不加间距
                } else {
                  break;
                }
              }
              
              // 间距0.45米
              x = x + 0.45;
              
              // 第五和第六截无间隔放置
              for (let i = 4; i < 6; i++) {
                const start = x;
                const end = x + cartridgeLen;
                if (end <= holeLength) {
                  positions.push({ start, end });
                  x = end; // 直接接上，不加间距
                } else {
                  break;
                }
              }
              
              n = positions.length;
              // 重新计算leftover：前4截 + 0.45米间距 + 第5和第6截
              const used = 4 * cartridgeLen + 0.45 + 2 * cartridgeLen;
              leftover = Math.max(holeLength - used, 0.0);
            }
            // 🔧 修改：取消周边孔2增加一个药卷的算法，直接使用计算得来的装药量
            // 不再额外增加药卷，直接使用 computeLayout 的计算结果
            
            if (positions.length > 0) {
              console.log('[装药结构] 下周边眼计算成功，添加到列表:', {
                holeLength,
                positionsCount: positions.length,
                n,
                leftover,
                dosage
              });
              diagramDataList.push({
                holeLength,
                positions,
                spacing: spacingForBottom,
                leftover,
                level,
                n,
                sigma,
                dosage,
                isBottom: 1
              });
            } else {
              console.log('[装药结构] 下周边眼计算失败：positions为空');
            }
          } else {
            console.log('[装药结构] 下周边眼装药量无效:', dosage);
          }
        } catch (error) {
          console.error('计算底板孔装药结构失败:', error);
        }
      } else {
        console.log('[装药结构] 下周边眼孔深无效:', holeLength);
      }
    } else {
      console.log('[装药结构] 下周边眼条件不满足:', {
        bottomHolesLength: bottomHoles.length,
        hasRow2: !!row2
      });
    }
  
    console.log('[装药结构] 最终结果:', {
      diagramDataListLength: diagramDataList.length,
      diagramDataList: diagramDataList.map(d => ({ isBottom: d.isBottom, dosage: d.dosage, positionsCount: d.positions.length }))
    });
  
    if (diagramDataList.length > 0) {
      setChargingDiagramData(diagramDataList);
    } else {
      setChargingDiagramData(null);
    }
  }, [blastHoles, rockStrength, editableRows, rows, calculationStatus, bottomDosage1, bottomDosage2, chargingSpacing1, chargingSpacing2]); // 🔧 修复：添加 editableRows、bottomDosage1、bottomDosage2、chargingSpacing1、chargingSpacing2 依赖
  
  // 监听表格数据变化，当表格更新后重新计算装药结构图
  // 注意：只有在点击"计算起爆网络设计"按钮后（calculationStatus === SUCCESS）才计算装药结构图
  useEffect(() => {
    // 只有当计算状态为 SUCCESS 时，才计算装药结构图
    // 这样可以避免在点击"一键布置炮孔"时自动显示装药结构图
    if (calculationStatus !== NetworkCalculationStatus.SUCCESS) {
      // 如果计算状态不是 SUCCESS，清空装药结构图
      setChargingDiagramData(null);
      return;
    }
    
    // 🔧 修复：优先使用 editableRows（用户正在编辑的数据），如果没有则使用 rows（已保存的数据）
    // 这样用户修改表格数据后，装药结构图能立即更新
    const currentRows = editableRows.length > 0 ? editableRows : rows;
    
    // 只有当表格数据存在且包含周边孔1或周边孔2时，才计算装药结构图
    if (currentRows && currentRows.length > 0) {
      // 通过 isBottom 字段检查是否有周边孔数据
      const hasSurroundingHole1 = currentRows.some(r => {
        const isSurrounding = r.category && (r.category.includes('周边孔') || r.category.startsWith('周边孔'));
        return isSurrounding && (r.isBottom === 0 || r.isBottom === null || r.isBottom === undefined);
      });
      const hasSurroundingHole2 = currentRows.some(r => {
        const isSurrounding = r.category && (r.category.includes('周边孔') || r.category.startsWith('周边孔'));
        return isSurrounding && r.isBottom === 1;
      });
      
      console.log('[装药结构] useEffect 检查:', {
        calculationStatus,
        dataSource: editableRows.length > 0 ? 'editableRows' : 'rows',
        rowsCount: currentRows.length,
        hasSurroundingHole1,
        hasSurroundingHole2,
        rows: currentRows.map(r => ({ category: r.category, isBottom: r.isBottom, dosage: r.dosage }))
      });
      
      if (hasSurroundingHole1 || hasSurroundingHole2) {
        // 延迟一下，确保表格数据已完全更新
        const timer = setTimeout(() => {
          updateChargingDiagram();
        }, 300);
        return () => clearTimeout(timer);
      }
    } else {
      // 如果没有表格数据，清空装药结构图
      setChargingDiagramData(null);
    }
  }, [editableRows, rows, updateChargingDiagram, calculationStatus]); // 🔧 修复：添加 editableRows 依赖，使装药结构图能响应表格数据修改
  
  // 监听"一键布置炮孔"完成事件，清空装药结构图并重置计算状态
  useEffect(() => {
    const subscription = eventBus.on('arrangeHolesCompleted', () => {
      console.log('[装药结构] 检测到一键布置炮孔完成，清空装药结构图并重置计算状态');
      setChargingDiagramData(null);
      // 重置计算状态，确保不会自动显示装药结构图
      // 只有在点击"计算起爆网络设计"按钮后才会重新设置为 SUCCESS
      setCalculationStatus(NetworkCalculationStatus.IDLE);
    });
    
    return () => {
      subscription();
    };
  }, [setCalculationStatus]);
  // ===== 装药结构示意图相关状态和函数结束 =====

  // 🔧 修复：组件初始化时清理无效历史数据（不设置默认数据，防止用户看着假数据忘记点击计算）
  useEffect(() => {
    // 等待 store 恢复完成后再执行检查和初始化
    // 使用 setTimeout 确保在 persist 恢复后执行
    const timer = setTimeout(() => {
      // 检查并清理可能存在的无效历史数据
      if (networkData.length > 0 && !hasValidNetworkData()) {
        console.log('检测到无效的历史网络数据，正在清理...')
        setNetworkData([])
        setRows([])
        setNetworkImageUrl('')
      }
      
      // 🔧 移除默认数据设置，确保未计算前表格为空，防止用户看着假数据忘记点击"计算起爆网络设计"
      // 表格数据只应在点击"计算起爆网络设计"按钮后通过API返回的数据填充
    }, 0)
    
    return () => clearTimeout(timer)
  }, [networkData.length, rows.length, hasValidNetworkData]) // 🔧 修复：添加依赖，确保状态变化时重新检查

  // 🔧 新增：同步 rows 到 editableRows（当 rows 变化时）
  useEffect(() => {
    if (rows.length > 0) {
      setEditableRows([...rows])
    }
  }, [rows])
  
  // 🔧 新增：同步孔底装药量数值状态与输入状态
  useEffect(() => {
    if (bottomDosage1 === null && bottomDosage1Input !== '') {
      setBottomDosage1Input('');
    }
  }, [bottomDosage1])
  
  useEffect(() => {
    if (bottomDosage2 === null && bottomDosage2Input !== '') {
      setBottomDosage2Input('');
    }
  }, [bottomDosage2])
  
  // 🔧 新增：同步装药间隔数值状态与输入状态
  useEffect(() => {
    if (chargingSpacing1 === null && chargingSpacing1Input !== '') {
      setChargingSpacing1Input('');
    }
  }, [chargingSpacing1])
  
  useEffect(() => {
    if (chargingSpacing2 === null && chargingSpacing2Input !== '') {
      setChargingSpacing2Input('');
    }
  }, [chargingSpacing2])

  const handleDosageChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value
    if (value === '') {
      setDosage(null)
      cookie.remove('max_dosage')
    } else if (/^\d*\.?\d{0,1}$/.test(value)) {
      const num = Number(value)
      const storeState = { dosage: num }
      setDosage(num)
      cookie.set('max_dosage', JSON.stringify(storeState), { expires: 365 })
    }
  }

  // 🔧 新增：更新可编辑表格数据
  const handleEditableRowChange = (index: number, field: keyof BlastHoleParams, value: any) => {
    const newRows = [...editableRows]
    if (field === 'holeLength' || field === 'dosage' || field === 'cartridgeCount' || field === 'time' || field === 'order') {
      // 数字字段：转换为数字或 null
      const numValue = value === '' || value === null || value === undefined ? null : Number(value)
      newRows[index] = { ...newRows[index], [field]: numValue }
    } else {
      newRows[index] = { ...newRows[index], [field]: value }
    }
    setEditableRows(newRows)
  }

  // 🔧 新增：将中文类型转换为英文类型
  const convertHoleTypeToEnglish = (category: string): 'cutting' | 'auxiliary' | 'surrounding' | null => {
    const baseType = category.split('-')[0] // 提取基础类型，去除编号
    // 🔧 修复：解炮孔和小掏也是掏槽孔类型，需要识别为 'cutting'
    if (baseType === '掏槽孔' || baseType === '解炮孔' || baseType === '小掏') {
      return 'cutting'
    } else if (baseType === '辅助孔') {
      return 'auxiliary'
    } else if (baseType === '周边孔') {
      return 'surrounding'
    }
    return null
  }

  // 🔧 新增：从类型字符串中提取 groupNo
  const extractGroupNo = (category: string): number => {
    // 格式：如"掏槽孔-1" → groupNo = 1
    const parts = category.split('-')
    if (parts.length > 1) {
      const groupNo = parseInt(parts[1], 10)
      if (!isNaN(groupNo)) {
        return groupNo
      }
    }
    // 如果没有编号，默认为 1
    return 1
  }

  // 🔧 新增：保存修改后的数据
  const handleSaveEditableRows = async () => {
    if (isSaving) return
    
    console.log('🔵 ========== 开始保存起爆顺序参数表 ==========')
    console.log('🔵 [保存前检查] isSaving状态:', isSaving)
    
    const projectIdStr = sessionStorage.getItem('projectId')
    console.log('🔵 [保存前检查] projectId:', projectIdStr)
    
    if (!projectIdStr || projectIdStr === 'undefined' || projectIdStr === 'null') {
      console.error('❌ [保存前检查] projectId无效:', projectIdStr)
      setErrorMessage('请先进行炮孔布置')
      return
    }

    console.log('🔵 [保存前检查] editableRows数量:', editableRows.length)
    console.log('🔵 [保存前检查] editableRows原始数据:', JSON.parse(JSON.stringify(editableRows)))

    if (editableRows.length === 0) {
      console.error('❌ [保存前检查] editableRows为空')
      setErrorMessage('没有可保存的数据，请先计算起爆网络设计')
      return
    }

    try {
      setIsSaving(true)
      setErrorMessage('')
      
      console.log('🔵 [数据转换] 开始转换editableRows为后端格式...')
      
      // 将 editableRows 转换为后端需要的格式
      const sequenceRows: Array<{
        type: 'cutting' | 'auxiliary' | 'surrounding'
        groupNo: number
        firingSeq: number
        blastTimeMs: number
        explosiveAmountKg: number
        cartridgeCount: number
        holeLength: number
      }> = []

      let skippedCount = 0
      for (const row of editableRows) {
        console.log('🔵 [数据转换] 处理行:', {
          serialNumber: row.serialNumber,
          category: row.category,
          order: row.order,
          time: row.time,
          dosage: row.dosage,
          cartridgeCount: row.cartridgeCount,
          holeLength: row.holeLength,
          cuttingNum: row.cuttingNum,
          shrinkNum: row.shrinkNum,
          isBottom: row.isBottom
        })
        
        // 转换类型
        const type = convertHoleTypeToEnglish(row.category)
        if (!type) {
          console.warn(`⚠️ [数据转换] 跳过不支持的类型: ${row.category}`)
          skippedCount++
          continue
        }

        // 🔧 修复：直接从数据字段获取真实的 groupNo，而不是从 category 字符串解析
        // cutting 的 groupNo = cuttingNum（掏槽孔的groupNo必须按照cuttingNum的值来）
        //   - 小掏：cuttingNum=-2，groupNo=-2
        //   - 解炮孔：cuttingNum=-1，groupNo=-1
        //   - 正常掏槽孔：cuttingNum=0,1,2,3,4...，groupNo=0,1,2,3,4...
        // auxiliary 的 groupNo = shrinkNum  
        // surrounding 的 groupNo = isBottom
        let groupNo: number | null = null
        if (type === 'cutting') {
          // 🔧 修复：掏槽孔的groupNo必须按照cuttingNum的值来，不能使用其他逻辑
          // 包括小掏(cuttingNum=-2, groupNo=-2)和解炮孔(cuttingNum=-1, groupNo=-1)
          groupNo = row.cuttingNum !== null && row.cuttingNum !== undefined ? row.cuttingNum : null
        } else if (type === 'auxiliary') {
          groupNo = row.shrinkNum !== null && row.shrinkNum !== undefined ? row.shrinkNum : null
        } else if (type === 'surrounding') {
          groupNo = row.isBottom !== null && row.isBottom !== undefined ? row.isBottom : 0
        }

        // 验证 groupNo（周边孔默认为 0，其他类型不能为 null）
        if (groupNo === null && type !== 'surrounding') {
          console.warn(`⚠️ [数据转换] 跳过缺失 groupNo 的行: ${row.category} (序号: ${row.serialNumber})`)
          console.warn(`⚠️ [数据转换] 该行的完整数据:`, {
            category: row.category,
            type,
            cuttingNum: row.cuttingNum,
            shrinkNum: row.shrinkNum,
            isBottom: row.isBottom
          })
          skippedCount++
          continue
        }

        // 周边孔的 groupNo 默认设为 0（如果为 null）
        if (type === 'surrounding' && groupNo === null) {
          groupNo = 0
        }

        console.log('🔵 [数据转换] 类型转换结果:', { 
          category: row.category, 
          type, 
          groupNo,
          cuttingNum: row.cuttingNum,
          shrinkNum: row.shrinkNum,
          isBottom: row.isBottom,
          source: '从数据字段直接获取'
        })

        // 验证必需字段
        if (row.order === null || row.order === undefined) {
          console.warn(`⚠️ [数据转换] 跳过缺失起爆顺序的行: ${row.category} (序号: ${row.serialNumber})`)
          skippedCount++
          continue
        }
        if (row.time === null || row.time === undefined) {
          console.warn(`⚠️ [数据转换] 跳过缺失起爆时间的行: ${row.category} (序号: ${row.serialNumber})`)
          skippedCount++
          continue
        }
        if (row.dosage === null || row.dosage === undefined) {
          console.warn(`⚠️ [数据转换] 跳过缺失装药量的行: ${row.category} (序号: ${row.serialNumber})`)
          skippedCount++
          continue
        }
        if (row.cartridgeCount === null || row.cartridgeCount === undefined) {
          console.warn(`⚠️ [数据转换] 跳过缺失药卷个数的行: ${row.category} (序号: ${row.serialNumber})`)
          skippedCount++
          continue
        }
        if (row.holeLength === null || row.holeLength === undefined) {
          console.warn(`⚠️ [数据转换] 跳过缺失孔深的行: ${row.category} (序号: ${row.serialNumber})`)
          skippedCount++
          continue
        }

        // 🔧 重要：使用用户修改后的起爆顺序，但使用从数据字段获取的真实 groupNo
        // 所有类型都正常发送holeLength字段，后端根据type类型映射到对应表的字段：
        // - cutting → cutting_holes.cut_hole_length
        // - auxiliary → auxiliary_holes.aux_hole_length
        // - surrounding → surrounding_holes.sur_hole_length
        const convertedRow = {
          type: type,
          groupNo: groupNo!, // 此时 groupNo 一定不是 null（已经验证过，周边孔默认是 0）
          firingSeq: row.order, // 使用编辑后的起爆顺序
          blastTimeMs: row.time,
          explosiveAmountKg: row.dosage,
          cartridgeCount: row.cartridgeCount,
          holeLength: row.holeLength // 所有类型都发送，后端负责映射到正确的数据库字段名
        }
        sequenceRows.push(convertedRow)
        console.log('✅ [数据转换] 成功转换行:', convertedRow)
      }

      console.log('🔵 [数据转换] 转换完成:', {
        总行数: editableRows.length,
        成功转换: sequenceRows.length,
        跳过的行数: skippedCount,
        转换后的数据: JSON.parse(JSON.stringify(sequenceRows))
      })

      if (sequenceRows.length === 0) {
        console.error('❌ [数据转换] 没有有效的可保存数据')
        setErrorMessage('没有有效的可保存数据')
        return
      }

      // 直接使用字符串类型的 projectId，避免精度丢失
      const projectId = projectIdStr

      const requestData = {
        projectId: projectId,
        rows: sequenceRows
      }
      
      console.log('🔵 ========== API请求信息 ==========')
      console.log('🔵 [API请求] 接口: networkApi.saveSequenceTable')
      console.log('🔵 [API请求] 请求参数:', JSON.parse(JSON.stringify(requestData)))
      console.log('🔵 [API请求] 请求时间:', new Date().toISOString())
      
      // 调用保存接口
      const response = await networkApi.saveSequenceTable(requestData)
      
      console.log('🔵 ========== API响应信息 ==========')
      // 注意：response 的类型是 { data: SaveSequenceTableResponse }，但实际可能是完整的 axios 响应
      const fullResponse = response as any
      if (fullResponse.status !== undefined) {
        console.log('🔵 [API响应] 响应状态:', fullResponse.status)
        console.log('🔵 [API响应] 响应状态文本:', fullResponse.statusText)
        console.log('🔵 [API响应] 响应头:', fullResponse.headers)
      }
      const responseData = response.data as any
      console.log('🔵 [API响应] 响应数据:', JSON.parse(JSON.stringify(responseData)))
      console.log('🔵 [API响应] 响应时间:', new Date().toISOString())
      
      // 🔧 修复：兼容两种响应格式
      // 格式1: {success: boolean, message: string} (类型定义)
      // 格式2: {code: number, msg: string | null, data: string} (实际后端返回)
      const isSuccess = responseData.success === true || responseData.code === 1
      const successMessage = responseData.message || responseData.msg || responseData.data || '保存成功'
      const errorMessage = responseData.message || responseData.msg || responseData.data || '保存失败'
      
      console.log('🔵 [API响应] 成功判断结果:', {
        hasSuccessField: responseData.success !== undefined,
        successValue: responseData.success,
        hasCodeField: responseData.code !== undefined,
        codeValue: responseData.code,
        isSuccess: isSuccess,
        message: successMessage
      })
      
      if (isSuccess) {
        console.log('✅ [API响应] 保存成功')
        // 保存成功，更新 rows（保持可编辑状态）
        setRows(editableRows)
        
        // 🔧 修复：保存成功后，更新 sessionStorage 中的原始数据，添加 blastTime 和 firingSequence
        try {
          console.log('🔵 [后续操作] 开始更新 sessionStorage 中的 blastTime 和 firingSequence...')
          
          // 创建映射表：通过 editableRows 和 networkData 建立 (holeId, firingSeq, blastTime) 的映射
          // editableRows 包含用户修改后的最新 order 和 time，需要通过 networkData 匹配到具体的炮孔 ID
          const networkDataMap = new Map<string | number, { blastTime: number; firingSequence: number }>()
          
          // 从 editableRows 和 networkData 构建映射
          // 对于每个 editableRow，找到 networkData 中所有匹配的炮孔（通过类型、cuttingNum/shrinkNum/isBottom 匹配）
          if (networkData && networkData.length > 0 && editableRows.length > 0) {
            editableRows.forEach((row) => {
              // 根据 row 的类型和分组信息，找到所有匹配的炮孔
              const matchingHoles = networkData.filter((hole) => {
                // 匹配炮孔类型
                const typeMatch = 
                  (row.category.includes('掏槽孔') && hole.Hole_type === '掏槽孔') ||
                  (row.category.includes('辅助孔') && hole.Hole_type === '辅助孔') ||
                  (row.category.includes('周边孔') && hole.Hole_type === '周边孔')
                
                if (!typeMatch) return false
                
                // 匹配分组信息
                if (row.category.includes('掏槽孔')) {
                  // 掏槽孔：匹配 cuttingNum
                  const holeCuttingNum = (hole as any).cuttingNum !== undefined ? (hole as any).cuttingNum : null
                  return holeCuttingNum === row.cuttingNum
                } else if (row.category.includes('辅助孔')) {
                  // 辅助孔：匹配 shrinkNum
                  const holeShrinkNum = (hole as any).shrinkNum !== undefined ? (hole as any).shrinkNum : null
                  return holeShrinkNum === row.shrinkNum
                } else if (row.category.includes('周边孔')) {
                  // 周边孔：匹配 isBottom
                  const holeIsBottom = (hole as any).isBottom !== undefined ? (hole as any).isBottom : 0
                  return holeIsBottom === (row.isBottom ?? 0)
                }
                
                return false
              })
              
              // 为所有匹配的炮孔设置新的 blastTime 和 firingSequence（使用 editableRows 中的最新值）
              matchingHoles.forEach((hole) => {
                const holeId = hole.Serial_num
                if (holeId !== null && holeId !== undefined) {
                  const idStr = String(holeId)
                  const idNum = Number(holeId)
                  const networkDataValue = {
                    blastTime: row.time || 0,
                    firingSequence: row.order || 0
                  }
                  networkDataMap.set(idStr, networkDataValue)
                  if (!isNaN(idNum)) {
                    networkDataMap.set(idNum, networkDataValue)
                  }
                }
              })
            })
          }
          
          // 辅助函数：匹配 holeId（支持字符串和数字类型）
          const findNetworkData = (holeId: any): { blastTime: number; firingSequence: number } | null => {
            if (holeId === null || holeId === undefined) return null
            const idStr = String(holeId)
            if (networkDataMap.has(idStr)) {
              return networkDataMap.get(idStr)!
            }
            const idNum = Number(holeId)
            if (!isNaN(idNum) && networkDataMap.has(idNum)) {
              return networkDataMap.get(idNum)!
            }
            return null
          }
          
          // 更新掏槽孔原始数据
          try {
            const cuttingHolesRawStr = sessionStorage.getItem('BlastHole_CuttingHolesRaw')
            if (cuttingHolesRawStr) {
              const cuttingHolesRaw = JSON.parse(cuttingHolesRawStr) || []
              let updateCount = 0
              const updatedCuttingHolesRaw = cuttingHolesRaw.map((hole: any) => {
                const networkData = findNetworkData(hole.id)
                if (networkData) {
                  updateCount++
                  return {
                    ...hole,
                    blastTime: networkData.blastTime,
                    firingSequence: networkData.firingSequence
                  }
                }
                return hole
              })
              sessionStorage.setItem('BlastHole_CuttingHolesRaw', JSON.stringify(updatedCuttingHolesRaw))
              console.log(`✅ 已更新 sessionStorage 中 ${updateCount} 个掏槽孔的 blastTime 和 firingSequence`)
            }
          } catch (e) {
            console.warn('更新掏槽孔 sessionStorage 失败:', e)
          }
          
          // 更新辅助孔原始数据
          try {
            const auxiliaryHolesRawStr = sessionStorage.getItem('BlastHole_AuxiliaryHolesRaw')
            if (auxiliaryHolesRawStr) {
              const auxiliaryHolesRaw = JSON.parse(auxiliaryHolesRawStr) || []
              let updateCount = 0
              const updatedAuxiliaryHolesRaw = auxiliaryHolesRaw.map((hole: any) => {
                const networkData = findNetworkData(hole.id)
                if (networkData) {
                  updateCount++
                  return {
                    ...hole,
                    blastTime: networkData.blastTime,
                    firingSequence: networkData.firingSequence
                  }
                }
                return hole
              })
              sessionStorage.setItem('BlastHole_AuxiliaryHolesRaw', JSON.stringify(updatedAuxiliaryHolesRaw))
              console.log(`✅ 已更新 sessionStorage 中 ${updateCount} 个辅助孔的 blastTime 和 firingSequence`)
            }
          } catch (e) {
            console.warn('更新辅助孔 sessionStorage 失败:', e)
          }
          
          // 更新周边孔原始数据
          try {
            const surroundingHolesRawStr = sessionStorage.getItem('BlastHole_SurroundingHolesRaw')
            if (surroundingHolesRawStr) {
              const surroundingHolesRaw = JSON.parse(surroundingHolesRawStr) || []
              let updateCount = 0
              const updatedSurroundingHolesRaw = surroundingHolesRaw.map((hole: any) => {
                const networkData = findNetworkData(hole.id)
                if (networkData) {
                  updateCount++
                  return {
                    ...hole,
                    blastTime: networkData.blastTime,
                    firingSequence: networkData.firingSequence
                  }
                }
                return hole
              })
              sessionStorage.setItem('BlastHole_SurroundingHolesRaw', JSON.stringify(updatedSurroundingHolesRaw))
              console.log(`✅ 已更新 sessionStorage 中 ${updateCount} 个周边孔的 blastTime 和 firingSequence`)
            }
          } catch (e) {
            console.warn('更新周边孔 sessionStorage 失败:', e)
          }
          
          console.log('✅ [后续操作] sessionStorage 更新完成')
        } catch (e) {
          console.warn('更新 sessionStorage 失败:', e)
        }
        
        // 🔧 修复：保存成功后，同步更新 networkData 以刷新画布显示
        try {
          console.log('🔵 [后续操作] 开始更新 networkData 以同步画布显示...')
          
          if (networkData && networkData.length > 0 && editableRows.length > 0) {
            // 创建更新后的 networkData
            const updatedNetworkData = networkData.map((hole) => {
              // 找到匹配的 editableRow（通过类型和分组信息）
              const matchingRow = editableRows.find((row) => {
                // 匹配炮孔类型
                const typeMatch = 
                  (row.category.includes('掏槽孔') && hole.Hole_type === '掏槽孔') ||
                  (row.category.includes('辅助孔') && hole.Hole_type === '辅助孔') ||
                  (row.category.includes('周边孔') && hole.Hole_type === '周边孔')
                
                if (!typeMatch) return false
                
                // 匹配分组信息
                if (row.category.includes('掏槽孔')) {
                  // 掏槽孔：匹配 cuttingNum
                  const holeCuttingNum = (hole as any).cuttingNum !== undefined ? (hole as any).cuttingNum : null
                  return holeCuttingNum === row.cuttingNum
                } else if (row.category.includes('辅助孔')) {
                  // 辅助孔：匹配 shrinkNum
                  const holeShrinkNum = (hole as any).shrinkNum !== undefined ? (hole as any).shrinkNum : null
                  return holeShrinkNum === row.shrinkNum
                } else if (row.category.includes('周边孔')) {
                  // 周边孔：匹配 isBottom
                  const holeIsBottom = (hole as any).isBottom !== undefined ? (hole as any).isBottom : 0
                  return holeIsBottom === (row.isBottom ?? 0)
                }
                
                return false
              })
              
              // 如果找到匹配的 row，更新 Firing_sequence 和 Time
              if (matchingRow) {
                return {
                  ...hole,
                  Firing_sequence: matchingRow.order || hole.Firing_sequence,
                  Time: matchingRow.time || hole.Time
                }
              }
              
              // 如果没有匹配的 row，保持原值
              return hole
            })
            
            // 更新 networkData
            setNetworkData(updatedNetworkData)
            console.log(`✅ 已更新 networkData，共 ${updatedNetworkData.length} 个炮孔，画布将自动刷新`)
          } else {
            console.warn('⚠️ networkData 或 editableRows 为空，跳过更新')
          }
        } catch (e) {
          console.warn('更新 networkData 失败:', e)
        }
        
        alert(typeof successMessage === 'string' ? successMessage : '保存成功！')
        
        // 🔧 新增：保存成功后，重新加载起爆时序图（调用保存后的接口）
        try {
          console.log('🔵 [后续操作] 开始重新加载起爆时序图（保存后）...')
          await loadNetworkImage2(projectIdStr)
          console.log('✅ [后续操作] 起爆时序图（保存后）重新加载成功')
        } catch (imageError: any) {
          console.error('❌ [后续操作] 重新加载起爆时序图（保存后）失败:', imageError)
          console.error('❌ [后续操作] 错误详情:', {
            message: imageError.message,
            response: imageError.response?.data,
            status: imageError.response?.status,
            statusText: imageError.response?.statusText
          })
          // 图片加载失败不影响保存成功的提示，只记录错误
          // 如果图片正在显示，用户可能会注意到图片未更新，但不会中断保存流程
        }
        console.log('✅ ========== 保存流程完成 ==========')
      } else {
        console.error('❌ [API响应] 保存失败')
        console.error('❌ [API响应] 错误消息:', errorMessage)
        console.error('❌ [API响应] 完整响应数据:', JSON.parse(JSON.stringify(responseData)))
        setErrorMessage(typeof errorMessage === 'string' ? errorMessage : '保存失败')
        alert(`保存失败: ${typeof errorMessage === 'string' ? errorMessage : '保存失败'}`)
      }
    } catch (error: any) {
      console.error('❌ ========== 保存失败 - 异常信息 ==========')
      console.error('❌ [异常] 错误对象:', error)
      console.error('❌ [异常] 错误消息:', error.message)
      console.error('❌ [异常] 错误堆栈:', error.stack)
      
      if (error.response) {
        console.error('❌ [异常] 响应状态:', error.response.status)
        console.error('❌ [异常] 响应状态文本:', error.response.statusText)
        console.error('❌ [异常] 响应头:', error.response.headers)
        console.error('❌ [异常] 响应数据:', JSON.parse(JSON.stringify(error.response.data)))
      } else if (error.request) {
        console.error('❌ [异常] 请求对象:', error.request)
        console.error('❌ [异常] 未收到响应，可能是网络问题')
      }
      
      console.error('❌ [异常] 错误配置:', error.config)
      console.error('❌ [异常] 发生时间:', new Date().toISOString())
      
      const errorMsg = error.response?.data?.msg || error.response?.data?.message || error.message || '保存失败，请重试'
      console.error('❌ [异常] 提取的错误消息:', errorMsg)
      setErrorMessage(errorMsg)
      alert(`保存失败: ${errorMsg}`)
    } finally {
      setIsSaving(false)
      console.log('🔵 [最终] isSaving状态已重置为false')
    }
  }

  // 🔧 修改：按起爆顺序分组处理数据
  // 从 sessionStorage 获取 cuttingNum、shrinkNum、isBottom（与 rollingCount 一致的方式）
  const groupDataByType = (data: NetworkCalculationResponse[]) => {
    // 🔧 第一步：从 sessionStorage 获取原始炮孔数据，用于匹配 cuttingNum、shrinkNum、isBottom
    let originalCuttingHoles: any[] = []
    let originalAuxiliaryHoles: any[] = []
    let originalSurroundingHoles: any[] = []
    
    try {
      const cuttingHolesRawStr = sessionStorage.getItem('BlastHole_CuttingHolesRaw')
      if (cuttingHolesRawStr) {
        originalCuttingHoles = JSON.parse(cuttingHolesRawStr) || []
        console.log('🔍 从 sessionStorage 获取原始掏槽孔数据用于匹配 cuttingNum:', originalCuttingHoles.length, '个')
      }
    } catch (e) {
      console.warn('读取 sessionStorage 中的原始掏槽孔数据失败:', e)
    }
    
    try {
      const auxiliaryHolesRawStr = sessionStorage.getItem('BlastHole_AuxiliaryHolesRaw')
      if (auxiliaryHolesRawStr) {
        originalAuxiliaryHoles = JSON.parse(auxiliaryHolesRawStr) || []
        console.log('🔍 从 sessionStorage 获取原始辅助孔数据用于匹配 shrinkNum:', originalAuxiliaryHoles.length, '个')
      }
    } catch (e) {
      console.warn('读取 sessionStorage 中的原始辅助孔数据失败:', e)
    }
    
    try {
      const savedProjectData = sessionStorage.getItem('SavedProjectMessage')
      if (savedProjectData) {
        const parsed = JSON.parse(savedProjectData)
        if (parsed.SurroundingHoles?.surroundingHoles) {
          originalSurroundingHoles = Array.isArray(parsed.SurroundingHoles.surroundingHoles) 
            ? parsed.SurroundingHoles.surroundingHoles 
            : []
        } else if (parsed.surroundingHoles) {
          originalSurroundingHoles = Array.isArray(parsed.surroundingHoles) 
            ? parsed.surroundingHoles 
            : []
        }
        console.log('🔍 从 sessionStorage 获取原始周边孔数据用于匹配 isBottom:', originalSurroundingHoles.length, '个')
      }
    } catch (e) {
      console.warn('读取 sessionStorage 中的原始周边孔数据失败:', e)
    }

    try {
      const surroundingHolesRawStr = sessionStorage.getItem('BlastHole_SurroundingHolesRaw')
      if (surroundingHolesRawStr) {
        const parsed = JSON.parse(surroundingHolesRawStr)
        if (Array.isArray(parsed) && parsed.length > 0) {
          originalSurroundingHoles = parsed
          console.log('🔍 使用 BlastHole_SurroundingHolesRaw 中的周边孔数据用于匹配 isBottom:', originalSurroundingHoles.length, '个')
        }
      }
    } catch (e) {
      console.warn('读取 BlastHole_SurroundingHolesRaw 失败:', e)
    }

    // 🔧 第二步：为每个数据项匹配 groupNo 相关字段（cuttingNum、shrinkNum、isBottom）
    const dataWithGroupNo = data.map(item => {
      const holeId = item.Serial_num
      const holeType = item.Hole_type

      if (holeType === '掏槽孔') {
        // 如果已经有 cuttingNum，直接使用
        if (item.cuttingNum !== undefined && item.cuttingNum !== null) {
          return item
        }
        
        // 从 sessionStorage 中的原始数据匹配 cuttingNum
        const matchedHole = originalCuttingHoles.find((orig: any) => 
          orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
        )
        
        if (matchedHole) {
          const cuttingNum = matchedHole.cuttingNum !== undefined && matchedHole.cuttingNum !== null
            ? matchedHole.cuttingNum
            : (matchedHole.cutting_num !== undefined && matchedHole.cutting_num !== null ? matchedHole.cutting_num : null)
          console.log('🔍 为掏槽孔匹配 cuttingNum:', cuttingNum, 'for hole id:', holeId)
          return { ...item, cuttingNum }
        }
      } else if (holeType === '辅助孔') {
        // 从 sessionStorage 中的原始数据匹配 shrinkNum
        const matchedHole = originalAuxiliaryHoles.find((orig: any) => 
          orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
        )
        
        if (matchedHole) {
          const shrinkNum = matchedHole.shrinkNum !== undefined && matchedHole.shrinkNum !== null
            ? matchedHole.shrinkNum
            : (matchedHole.shrink_num !== undefined && matchedHole.shrink_num !== null ? matchedHole.shrink_num : null)
          console.log('🔍 为辅助孔匹配 shrinkNum:', shrinkNum, 'for hole id:', holeId)
          return { ...item, shrinkNum }
        }
      } else if (holeType === '周边孔') {
        // 从 sessionStorage 中的原始数据匹配 isBottom
        const matchedHole = originalSurroundingHoles.find((orig: any) => 
          orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
        )
        
        if (matchedHole) {
          const isBottom = matchedHole.isBottom !== undefined && matchedHole.isBottom !== null
            ? Number(matchedHole.isBottom)
            : (matchedHole.is_bottom !== undefined && matchedHole.is_bottom !== null ? Number(matchedHole.is_bottom) : 0)
          console.log('🔍 为周边孔匹配 isBottom:', isBottom, 'for hole id:', holeId)
          return { ...item, isBottom }
        }
        // 周边孔默认 isBottom 为 0（拱墙孔）
        if (item.isBottom === undefined || item.isBottom === null) {
          return { ...item, isBottom: 0 }
        }
      }

      return item
    })
    
    // 🔧 第三步：先按起爆顺序分组
    const groupedByFiringSeq = dataWithGroupNo.reduce((acc, item) => {
      const firingSeq = item.Firing_sequence
      if (!acc[firingSeq]) {
        acc[firingSeq] = []
      }
      acc[firingSeq].push(item)
      return acc
    }, {} as Record<number, NetworkCalculationResponse[]>)

    // 第二步：对于掏槽孔，在相同起爆顺序内，再按 cuttingNum 分组
    // 对于辅助孔，在相同起爆顺序内，再按 shrinkNum 分组
    // 对于周边孔，在相同起爆顺序内，再按 isBottom 分组
    const finalGrouped: Array<{ 
      firingSeq: number; 
      items: NetworkCalculationResponse[]; 
      holeType: string; 
      cuttingNum?: number | null;
      shrinkNum?: number | null;
      isBottom?: number | null;
      cuttingHoleTypeIndex?: number; // 🔧 新增：记录掏槽孔类型的全局编号
    }> = []
    
    // 按起爆顺序排序
    const sortedFiringSeqs = Object.keys(groupedByFiringSeq)
      .map(Number)
      .sort((a, b) => a - b)
    
    // 🔧 新增：跟踪掏槽孔类型的全局编号（跨起爆顺序递增）
    let cuttingHoleTypeCounter = 0
    
    sortedFiringSeqs.forEach(firingSeq => {
      const items = groupedByFiringSeq[firingSeq]
      
      // 判断是否为掏槽孔
      const isCuttingHoles = items.some(item => item.Hole_type === '掏槽孔')
      
      if (isCuttingHoles) {
        // 掏槽孔：按 cuttingNum 进一步分组
        const groupedByCuttingNum = items.reduce((acc, item) => {
          if (item.Hole_type === '掏槽孔') {
            // 使用 cuttingNum 作为分组键，null/undefined 视为同一组
            const cuttingNumKey = item.cuttingNum !== null && item.cuttingNum !== undefined 
              ? item.cuttingNum 
              : 'null'
            if (!acc[cuttingNumKey]) {
              acc[cuttingNumKey] = []
            }
            acc[cuttingNumKey].push(item)
          } else {
            // 非掏槽孔，放入 'other' 组
            if (!acc['other']) {
              acc['other'] = []
            }
            acc['other'].push(item)
          }
          return acc
        }, {} as Record<string | number, NetworkCalculationResponse[]>)
        
        // 处理每个 cuttingNum 组
        const cuttingNumKeys = Object.keys(groupedByCuttingNum).sort((a, b) => {
          if (a === 'other') return 1
          if (b === 'other') return -1
          if (a === 'null') return 1
          if (b === 'null') return -1
          return Number(a) - Number(b)
        })
        
        cuttingNumKeys.forEach(key => {
          const groupItems = groupedByCuttingNum[key]
          if (key === 'other') {
            // 非掏槽孔（在掏槽孔的起爆顺序中）：需要按类型进一步分组
            const otherHoleType = groupItems[0].Hole_type
            if (otherHoleType === '辅助孔') {
              // 辅助孔：按 shrinkNum 分组
              const groupedByShrinkNum = groupItems.reduce((acc, item) => {
                const shrinkNumKey = (item as any).shrinkNum !== null && (item as any).shrinkNum !== undefined 
                  ? (item as any).shrinkNum 
                  : 'null'
                if (!acc[shrinkNumKey]) {
                  acc[shrinkNumKey] = []
                }
                acc[shrinkNumKey].push(item)
                return acc
              }, {} as Record<string | number, NetworkCalculationResponse[]>)
              
              Object.keys(groupedByShrinkNum).forEach(shrinkNumKey => {
                const shrinkItems = groupedByShrinkNum[shrinkNumKey]
                const shrinkNum = shrinkNumKey === 'null' ? null : Number(shrinkNumKey)
                finalGrouped.push({
                  firingSeq,
                  items: shrinkItems,
                  holeType: '辅助孔',
                  shrinkNum
                })
              })
            } else if (otherHoleType === '周边孔') {
              // 周边孔：按 isBottom 分组
              const groupedByIsBottom = groupItems.reduce((acc, item) => {
                const isBottomKey = (item as any).isBottom !== null && (item as any).isBottom !== undefined 
                  ? (item as any).isBottom 
                  : 0
                if (!acc[isBottomKey]) {
                  acc[isBottomKey] = []
                }
                acc[isBottomKey].push(item)
                return acc
              }, {} as Record<string | number, NetworkCalculationResponse[]>)
              
              Object.keys(groupedByIsBottom).forEach(isBottomKey => {
                const bottomItems = groupedByIsBottom[isBottomKey]
                const isBottom = Number(isBottomKey)
                finalGrouped.push({
                  firingSeq,
                  items: bottomItems,
                  holeType: '周边孔',
                  isBottom
                })
              })
            } else {
              // 其他类型，保持原有逻辑
              finalGrouped.push({
                firingSeq,
                items: groupItems,
                holeType: otherHoleType
              })
            }
          } else {
            // 掏槽孔，按 cuttingNum 分组
            const cuttingNum = key === 'null' ? null : Number(key)
            // 🔧 修复：cuttingNum=-1（解炮孔）和 cuttingNum=-2（小掏）不参与编号计数
            if (cuttingNum !== -1 && cuttingNum !== -2) {
              cuttingHoleTypeCounter++
              finalGrouped.push({
                firingSeq,
                items: groupItems,
                holeType: '掏槽孔',
                cuttingNum,
                cuttingHoleTypeIndex: cuttingHoleTypeCounter // 🔧 记录全局编号
              })
            } else {
              // cuttingNum=-1 的掏槽孔（解炮孔）和 cuttingNum=-2 的掏槽孔（小掏），不设置 cuttingHoleTypeIndex
              finalGrouped.push({
                firingSeq,
                items: groupItems,
                holeType: '掏槽孔',
                cuttingNum,
                cuttingHoleTypeIndex: undefined // 🔧 解炮孔和小掏不参与编号
              })
            }
          }
        })
      } else {
        // 非掏槽孔：辅助孔按 shrinkNum 分组，周边孔按 isBottom 分组
        const holeType = items[0].Hole_type
        if (holeType === '辅助孔') {
          // 辅助孔：按 shrinkNum 分组
          const groupedByShrinkNum = items.reduce((acc, item) => {
            const shrinkNumKey = (item as any).shrinkNum !== null && (item as any).shrinkNum !== undefined 
              ? (item as any).shrinkNum 
              : 'null'
            if (!acc[shrinkNumKey]) {
              acc[shrinkNumKey] = []
            }
            acc[shrinkNumKey].push(item)
            return acc
          }, {} as Record<string | number, NetworkCalculationResponse[]>)
          
          Object.keys(groupedByShrinkNum).forEach(shrinkNumKey => {
            const shrinkItems = groupedByShrinkNum[shrinkNumKey]
            const shrinkNum = shrinkNumKey === 'null' ? null : Number(shrinkNumKey)
            finalGrouped.push({
              firingSeq,
              items: shrinkItems,
              holeType: '辅助孔',
              shrinkNum
            })
          })
        } else if (holeType === '周边孔') {
          // 周边孔：按 isBottom 分组
          const groupedByIsBottom = items.reduce((acc, item) => {
            const isBottomKey = (item as any).isBottom !== null && (item as any).isBottom !== undefined 
              ? (item as any).isBottom 
              : 0
            if (!acc[isBottomKey]) {
              acc[isBottomKey] = []
            }
            acc[isBottomKey].push(item)
            return acc
          }, {} as Record<string | number, NetworkCalculationResponse[]>)
          
          Object.keys(groupedByIsBottom).forEach(isBottomKey => {
            const bottomItems = groupedByIsBottom[isBottomKey]
            const isBottom = Number(isBottomKey)
            finalGrouped.push({
              firingSeq,
              items: bottomItems,
              holeType: '周边孔',
              isBottom
            })
          })
        } else {
          // 其他类型，保持原有逻辑
          finalGrouped.push({
            firingSeq,
            items: items,
            holeType: holeType
          })
        }
      }
    })
    
    // 将分组数据转换为表格行数据
    const groupedRows: BlastHoleParams[] = []
    let rowIndex = 1

    // 🔧 新增：跟踪每种炮孔类型的编号（用于非掏槽孔的编号）
    const typeCounters: Record<string, number> = {}
    
    finalGrouped.forEach(({ firingSeq, items, holeType, cuttingNum, shrinkNum, isBottom, cuttingHoleTypeIndex }) => {
      // 计算该组的汇总数据
      const totalExplosive = items.reduce((sum, item) => sum + item.Explosive_amount, 0)
      const avgExplosive = totalExplosive / items.length
      const count = items.length
      const minTime = Math.min(...items.map(item => item.Time))
      const maxTime = Math.max(...items.map(item => item.Time))
      
      // 🔧 新增：计算平均孔深（过滤掉null值）
      const validHoleLengths = items
        .map(item => item.holeLength)
        .filter((length): length is number => length !== null && length !== undefined)
      const avgHoleLength = validHoleLengths.length > 0
        ? validHoleLengths.reduce((sum, length) => sum + length, 0) / validHoleLengths.length
        : null
      
      // 🔧 修改：炮孔类型显示逻辑
      let holeTypeDisplay = ''
      if (holeType === '掏槽孔') {
        // 🔧 新增：cuttingNum=-1 的掏槽孔显示为"解炮孔"，cuttingNum=-2 的掏槽孔显示为"小掏"
        const groupCuttingNum = cuttingNum !== undefined ? cuttingNum : (items[0] as any)?.cuttingNum
        if (groupCuttingNum === -1) {
          holeTypeDisplay = '解炮孔'
        } else if (groupCuttingNum === -2) {
          holeTypeDisplay = '小掏'
        } else if (cuttingHoleTypeIndex !== undefined) {
          // 掏槽孔：使用全局递增的编号
          holeTypeDisplay = `掏槽孔-${cuttingHoleTypeIndex}`
        } else {
          // 兜底：如果既不是-1/-2也没有编号，显示为"掏槽孔"
          holeTypeDisplay = '掏槽孔'
        }
      } else {
        // 非掏槽孔：保持原有逻辑
        const uniqueTypes = [...new Set(items.map(item => item.Hole_type))]
        if (uniqueTypes.length === 1) {
          const type = uniqueTypes[0]
          typeCounters[type] = (typeCounters[type] || 0) + 1
          holeTypeDisplay = `${type}-${typeCounters[type]}`
        } else {
          const mixedTypeKey = '混合类型'
          typeCounters[mixedTypeKey] = (typeCounters[mixedTypeKey] || 0) + 1
          holeTypeDisplay = `${mixedTypeKey}-${typeCounters[mixedTypeKey]}(${uniqueTypes.join(',')})`
        }
      }
      
      // 🔧 修改：使用后端返回的 rollingCount 作为药卷个数
      // 同一类型的炮孔 rollingCount 应该一致，取第一个非空值
      // 如果该组内所有炮孔的 rollingCount 都一致，直接使用；否则使用第一个值
      const firstRollingCount = items.find(item => item.rollingCount !== undefined && item.rollingCount !== null)?.rollingCount ?? 0
      // 验证该组内所有炮孔的 rollingCount 是否一致（如果存在）
      const allRollingCounts = items
        .map(item => item.rollingCount)
        .filter((count): count is number => count !== undefined && count !== null)
      const singleHoleCartridgeCount = allRollingCounts.length > 0 
        ? (allRollingCounts.every(count => count === allRollingCounts[0]) ? allRollingCounts[0] : firstRollingCount)
        : 0

      // 🔧 新增：从 items 中提取 groupNo 相关字段（取第一个 item 的值，因为同一组内的值应该相同）
      const firstItem = items[0] as any
      const groupCuttingNum = cuttingNum !== undefined ? cuttingNum : (firstItem.cuttingNum !== undefined ? firstItem.cuttingNum : null)
      const groupShrinkNum = shrinkNum !== undefined ? shrinkNum : (firstItem.shrinkNum !== undefined ? firstItem.shrinkNum : null)
      // 🔧 修复：对于周边孔，优先使用分组时的 isBottom 值，如果没有则从第一个 item 获取，确保正确设置
      let groupIsBottom: number | null = null;
      if (holeType === '周边孔') {
        // 优先使用分组时的 isBottom 值
        if (isBottom !== undefined && isBottom !== null) {
          groupIsBottom = Number(isBottom);
        } else if (firstItem.isBottom !== undefined && firstItem.isBottom !== null) {
          groupIsBottom = Number(firstItem.isBottom);
        } else {
          // 默认值：如果都没有，默认为 0（上周边眼）
          groupIsBottom = 0;
        }
      } else {
        groupIsBottom = null;
      }

      groupedRows.push(
        createData(
          rowIndex++,
          holeTypeDisplay, // 炮孔类型（单一类型或混合类型，掏槽孔带编号）
          count, // 孔数
          avgHoleLength !== null ? parseFloat(avgHoleLength.toFixed(2)) : null, // 平均孔深
          parseFloat(avgExplosive.toFixed(2)), // 平均装药量（单个炮孔）
          singleHoleCartridgeCount, // 单个炮孔的药卷个数（同一类型应该一致）
          minTime, // 最小起爆时间
          Number(firingSeq), // 起爆顺序
          groupCuttingNum, // 掏槽孔级数
          groupShrinkNum,  // 辅助孔内缩层数
          groupIsBottom    // 周边孔是否底板
        )
      )
    })

    return groupedRows
  }

  // 起爆网络计算函数
  const calculateNetworkDesign = async () => {
    if (!dosage) {
      setErrorMessage('请先输入单响药量限制')
      return
    }

    const projectId = sessionStorage.getItem('projectId')
    if (!projectId || projectId === 'undefined' || projectId === 'null') {
      setErrorMessage('请先进行炮孔布置')
      return
    }

    // 检查是否已有有效的计算结果
    if (hasValidNetworkData()) {
      const userConfirm = window.confirm(
        '检测到已有起爆网络设计计算结果，是否要重新计算？\n\n点击"确定"重新计算\n点击"取消"保留现有结果'
      )
      if (!userConfirm) {
        return // 用户选择保留现有结果
      }
    }

    // 🔧 修复：检查前置数据完整性（在所有验证通过后再清空状态）
    const savedProjectData = sessionStorage.getItem('SavedProjectMessage')
    
    if (!savedProjectData) {
      setErrorMessage('⚠️ 缺少项目数据：请先完成参数设计并保存工程信息')
      return
    }

    let projectData
    try {
      projectData = JSON.parse(savedProjectData)
    } catch (error) {
      console.error('解析项目数据失败:', error)
      setErrorMessage('❌ 项目数据格式错误：请重新保存工程信息')
      return
    }

    // 详细检查各种孔数据
    const hasCuttingData = projectData.CuttingHoles && Object.keys(projectData.CuttingHoles).length > 0
    const hasAuxiliaryData = projectData.AuxiliaryHoles && Object.keys(projectData.AuxiliaryHoles).length > 0
    const hasSurroundingData = projectData.SurroundingHoles && Object.keys(projectData.SurroundingHoles).length > 0
    
    // 数据检查
    if (!hasCuttingData) {
      setErrorMessage('⚠️ 缺少掏槽孔数据：请先在炮孔布置模块完成掏槽孔设计')
      return
    }
    
    if (!hasAuxiliaryData) {
      setErrorMessage('⚠️ 缺少辅助孔数据：请先在炮孔布置模块完成辅助孔设计')
      return
    }

    if (!hasSurroundingData) {
      setErrorMessage('⚠️ 缺少周边孔数据：请先在炮孔布置模块完成周边孔设计')
      return
    }
    
    // 检查数据保存状态（警告但不阻止）
    const lastSaveTime = localStorage.getItem('lastProjectSaveTime')
    if (!lastSaveTime) {
      console.warn('缺少保存时间戳，但继续尝试API调用')
      // 不再阻止调用，让后端来验证数据是否存在
    }

    // 🔧 修复：所有验证通过后再清空状态（延迟清理）
    console.log('开始计算，清空历史网络数据...')
    setNetworkData([])
    setRows([])
    setNetworkImageUrl('')
    setChargingDiagramImages([]) // 🔧 清空旧的装药结构图
    setCalculationStatus(NetworkCalculationStatus.CALCULATING)
    setErrorMessage('')
    
    // 强制清空图表数据，确保图表重新渲染
    if (chartInstanceRef.current) {
      chartInstanceRef.current.clear()
    }
    if (orderChartInstanceRef.current) {
      orderChartInstanceRef.current.clear()
    }

    try {
      // 🔧 修复：从 sessionStorage 获取原始炮孔数据（用于匹配 rollingCount）
      // 这些数据和炮孔信息表格来自同一个API响应，所以应该包含 rollingCount 字段
      let originalCuttingHoles: any[] = []
      let originalAuxiliaryHoles: any[] = []
      let originalSurroundingHoles: any[] = []
      
      try {
        // 从 sessionStorage 读取原始炮孔数据（与炮孔信息表格数据来源相同）
        const cuttingHolesRawStr = sessionStorage.getItem('BlastHole_CuttingHolesRaw')
        if (cuttingHolesRawStr) {
          originalCuttingHoles = JSON.parse(cuttingHolesRawStr) || []
        }
        const auxiliaryHolesRawStr = sessionStorage.getItem('BlastHole_AuxiliaryHolesRaw')
        if (auxiliaryHolesRawStr) {
          originalAuxiliaryHoles = JSON.parse(auxiliaryHolesRawStr) || []
        }
        // 周边孔数据：从 SavedProjectMessage 或其他路径获取
        const savedProjectData = sessionStorage.getItem('SavedProjectMessage')
        if (savedProjectData) {
          try {
            const parsed = JSON.parse(savedProjectData)
            // 尝试从多个路径获取周边孔数据
            if (parsed.SurroundingHoles?.surroundingHoles) {
              originalSurroundingHoles = Array.isArray(parsed.SurroundingHoles.surroundingHoles) 
                ? parsed.SurroundingHoles.surroundingHoles 
                : []
            } else if (parsed.surroundingHoles) {
              originalSurroundingHoles = Array.isArray(parsed.surroundingHoles) 
                ? parsed.surroundingHoles 
                : []
            }
          } catch (e) {
            console.warn('从 SavedProjectMessage 解析周边孔数据失败:', e)
          }
        }
        // 如果炮孔布置模块缓存了最新的周边孔数据，则优先使用
        const surroundingHolesRawStr = sessionStorage.getItem('BlastHole_SurroundingHolesRaw')
        if (surroundingHolesRawStr) {
          try {
            const parsed = JSON.parse(surroundingHolesRawStr)
            if (Array.isArray(parsed) && parsed.length > 0) {
              originalSurroundingHoles = parsed
              console.log('🔍 使用 BlastHole_SurroundingHolesRaw 覆盖周边孔数据:', originalSurroundingHoles.length)
            }
          } catch (e) {
            console.warn('解析 BlastHole_SurroundingHolesRaw 失败:', e)
          }
        }
        console.log('🔍 从 sessionStorage 获取的原始炮孔数据:', {
          cutting: originalCuttingHoles.length,
          auxiliary: originalAuxiliaryHoles.length,
          surrounding: originalSurroundingHoles.length
        })
        // 🔍 调试：打印原始数据中的 rollingCount 字段
        if (originalCuttingHoles.length > 0) {
          console.log('🔍 原始掏槽孔数据样例字段:', Object.keys(originalCuttingHoles[0]))
          console.log('🔍 原始掏槽孔 rollingCount:', originalCuttingHoles[0].rollingCount, originalCuttingHoles[0].rolling_count)
        }
        if (originalAuxiliaryHoles.length > 0) {
          console.log('🔍 原始辅助孔数据样例字段:', Object.keys(originalAuxiliaryHoles[0]))
          console.log('🔍 原始辅助孔 rollingCount:', originalAuxiliaryHoles[0].rollingCount, originalAuxiliaryHoles[0].rolling_count)
        }
        if (originalSurroundingHoles.length > 0) {
          console.log('🔍 原始周边孔数据样例字段:', Object.keys(originalSurroundingHoles[0]))
          console.log('🔍 原始周边孔 rollingCount:', originalSurroundingHoles[0].rollingCount, originalSurroundingHoles[0].rolling_count)
        }
      } catch (e) {
        console.warn('读取 sessionStorage 中的原始炮孔数据失败:', e)
      }
      
      // 🔧 修复：在调用起爆网络设计计算接口之前，先修复数据库中 shrinkNum 为 null 的辅助孔记录
      try {
        console.log('🔧 开始检查并修复数据库中 shrinkNum 为 null 的辅助孔记录...')
        const allHoleResponse = await cloudFileApi.getAllHole(projectId)
        
        if (allHoleResponse?.data?.code === 1 && allHoleResponse?.data?.data) {
          const holeData = allHoleResponse.data.data
          const auxiliaryHoles = holeData.auxiliaryHoles || []
          
          // 找出 shrinkNum 为 null 或 undefined 的辅助孔
          const holesToFix = auxiliaryHoles.filter((hole: any) => {
            const shrinkNum = hole.shrinkNum !== undefined ? hole.shrinkNum : hole.shrink_num
            return shrinkNum === null || shrinkNum === undefined
          })
          
          if (holesToFix.length > 0) {
            console.warn(`⚠️ 发现 ${holesToFix.length} 个辅助孔的 shrinkNum 为 null，开始修复...`)
            console.warn('⚠️ 需要修复的辅助孔ID列表:', holesToFix.map((h: any) => h.id))
            
            // 构建修复请求：为这些辅助孔设置默认的 shrinkNum 值（默认为 1，表示辅助孔）
            const upserts = holesToFix.map((hole: any) => {
              // 尝试从 sessionStorage 中的原始数据判断是内圈孔还是辅助孔
              let shrinkNum = 1; // 默认设置为 1（辅助孔）
              
              // 从 sessionStorage 中查找匹配的原始数据
              try {
                const savedData = sessionStorage.getItem('SavedProjectMessage');
                if (savedData) {
                  const parsedData = JSON.parse(savedData);
                  const originalAuxiliaryHoles = parsedData.HoleData?.filter((h: any) => 
                    h.type === 'auxiliary' && (h.id === hole.id || h.id === Number(hole.id) || String(h.id) === String(hole.id))
                  ) || [];
                  
                  if (originalAuxiliaryHoles.length > 0) {
                    const originalHole = originalAuxiliaryHoles[0];
                    // 如果原始数据中有 shrinkNum，使用原始值
                    if (originalHole.shrinkNum !== undefined && originalHole.shrinkNum !== null) {
                      shrinkNum = Number(originalHole.shrinkNum);
                    } else if (originalHole.holeType === '内圈孔') {
                      shrinkNum = 0; // 内圈孔
                    }
                  }
                }
              } catch (e) {
                console.warn('⚠️ 从 sessionStorage 读取原始数据失败，使用默认值:', e);
              }
              
              return {
                type: 'auxiliary' as const,
                id: hole.id,
                projectId: projectId,
                x1: hole.x1 || 0,
                y1: hole.y1 || 0,
                z1: hole.z1 || 0,
                x2: hole.x2 || 0,
                y2: hole.y2 || 0,
                z2: hole.z2 || 0,
                shrinkNum: shrinkNum, // 🔧 根据原始数据判断，默认为 1（辅助孔）
                isBottom: 0
              };
            })
            
            // 批量更新这些辅助孔
            const fixResponse = await holesApi.updateCoordinates({
              projectId: projectId,
              upserts: upserts,
              deletes: []
            })
            
            if (fixResponse?.data?.code === 1) {
              console.log(`✅ 成功修复 ${holesToFix.length} 个辅助孔的 shrinkNum 字段`)
              // 修复后，等待一小段时间确保数据库更新完成
              await new Promise(resolve => setTimeout(resolve, 500));
            } else {
              console.error('❌ 修复辅助孔 shrinkNum 字段失败:', fixResponse?.data?.msg || '未知错误')
              throw new Error(`修复辅助孔 shrinkNum 字段失败: ${fixResponse?.data?.msg || '未知错误'}`)
            }
          } else {
            console.log('✅ 所有辅助孔的 shrinkNum 字段都正常，无需修复')
          }
        } else {
          console.warn('⚠️ 无法获取炮孔数据，跳过 shrinkNum 修复检查')
        }
      } catch (fixError) {
        console.error('❌ 修复辅助孔 shrinkNum 字段时出错:', fixError)
        // 🔧 修复失败时，抛出错误阻止后续流程，避免后端报错
        throw new Error(`修复辅助孔 shrinkNum 字段失败，无法继续计算起爆网络设计: ${fixError instanceof Error ? fixError.message : String(fixError)}`)
      }
      
      // 调用API计算起爆网络
      // 注意：如果后端图片接口读取的是数据库中该projectId的所有炮孔数据，
      // 而mainCal接口在保存时没有覆盖旧数据而是新增，则会导致图片重叠显示。
      // 解决方案：需要后端在mainCal保存时自动覆盖同一projectId的旧数据，
      // 或者让图片接口只读取最新一次计算的结果。
      const response = await networkApi.calculateWedgeSequence({
        I: dosage,
        project_id: projectId
      })

      // 检查响应数据格式
      let networkResults = null
      
      // 🔍 调试：打印完整的API响应数据
      console.log('🔍 起爆网络设计API完整响应:', response)
      console.log('🔍 起爆网络设计API响应data:', response.data)
      if (response.data?.data) {
        console.log('🔍 起爆网络设计API响应data.data:', response.data.data)
        console.log('🔍 起爆网络设计API响应data.data字段:', Object.keys(response.data.data || {}))
      }
      
      if (response.data) {
        // 如果响应包含code字段 (后端成功返回 code: 1)
        if (response.data.code === 1 && response.data.data) {
          const backendData = response.data.data as any // 使用any类型处理动态数据结构
          
          // 🔍 调试：打印后端数据结构
          console.log('🔍 后端数据结构 backendData:', backendData)
          console.log('🔍 backendData字段:', Object.keys(backendData || {}))
          
          // 处理后端返回的分组数据格式: {cutting: [...], auxiliary: [...], surrounding: [...]}
          if (backendData.cutting || backendData.auxiliary || backendData.surrounding) {
            networkResults = []
            
            // 处理掏槽孔数据
            if (backendData.cutting && Array.isArray(backendData.cutting)) {
              // 🔍 调试：打印第一个掏槽孔的完整数据结构
              if (backendData.cutting.length > 0) {
                console.log('🔍 掏槽孔数据样例:', backendData.cutting[0])
                console.log('🔍 掏槽孔字段列表:', Object.keys(backendData.cutting[0]))
                console.log('🔍 掏槽孔 rollingCount 值:', backendData.cutting[0].rollingCount, backendData.cutting[0].rolling_count, backendData.cutting[0].rollingCounts)
              }
              const cuttingHoles = backendData.cutting.map((hole: any) => {
                const holeId = hole.id || hole.serialNum || hole.Serial_num || hole.holeId || 0
                // 🔧 修复：如果后端返回的数据中没有 rollingCount，尝试从原始数据中匹配
                let rollingCount = hole.rollingCount !== undefined ? hole.rollingCount : 
                                 (hole.rolling_count !== undefined ? hole.rolling_count : 
                                 (hole.rollingCounts !== undefined ? hole.rollingCounts : undefined))
                
                // 🔧 新增：获取 cuttingNum（掏槽孔级数），用于分类
                let cuttingNum = hole.cuttingNum !== undefined ? hole.cuttingNum : 
                               (hole.cutting_num !== undefined ? hole.cutting_num : undefined)
                
                // 如果从后端数据中找不到，从 sessionStorage 中的原始数据匹配
                let matchedHole: any = null
                if (originalCuttingHoles.length > 0) {
                  matchedHole = originalCuttingHoles.find((orig: any) => 
                    orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
                  )
                }
                
                if (matchedHole) {
                  // 匹配 rollingCount
                  if (rollingCount === undefined) {
                    rollingCount = matchedHole.rollingCount !== undefined ? matchedHole.rollingCount :
                                  (matchedHole.rolling_count !== undefined ? matchedHole.rolling_count : 0)
                    console.log('🔍 从原始掏槽孔数据匹配到 rollingCount:', rollingCount, 'for hole id:', holeId)
                  }
                  // 匹配 cuttingNum
                  if (cuttingNum === undefined) {
                    cuttingNum = matchedHole.cuttingNum !== undefined ? matchedHole.cuttingNum :
                                (matchedHole.cutting_num !== undefined ? matchedHole.cutting_num : null)
                    console.log('🔍 从原始掏槽孔数据匹配到 cuttingNum:', cuttingNum, 'for hole id:', holeId)
                  }
                }
                
                return {
                  Serial_num: holeId, // 保留后端原始序号
                  Hole_type: '掏槽孔',
                  Explosive_amount: hole.explosiveAmount || hole.Explosive_amount || 0,
                  // 🔧 修复：添加 firingSeq 字段支持（后端实际返回的字段名）
                  Firing_sequence: hole.firingSeq || hole.firingSequence || hole.Firing_sequence || 0,
                  Time: hole.time || hole.Time || 0,
                  X1: hole.x1 || hole.X1 || hole.x || 0,
                  Y1: hole.y1 || hole.Y1 || hole.y || 0,
                  Z1: hole.z1 || hole.Z1 || hole.z || hole.level || 0,
                  X2: hole.x2 || hole.X2 || hole.x || 0,
                  Y2: hole.y2 || hole.Y2 || hole.y || 0,
                  Z2: hole.z2 || hole.Z2 || hole.z || hole.level || 0,
                  cuttingId: hole.cuttingId !== undefined ? hole.cuttingId : null, // 掏槽孔ID
                  holeLength: hole.holeLength !== undefined ? hole.holeLength : null, // 孔深（单位：m）
                  rollingCount: rollingCount !== undefined ? rollingCount : 0, // 药卷个数（优先从后端数据读取，否则从原始数据匹配）
                  cuttingNum: cuttingNum !== undefined ? cuttingNum : null // 掏槽孔级数（用于分类）
                }
              })
              networkResults.push(...cuttingHoles)
            }
            
            // 处理辅助孔数据
            if (backendData.auxiliary && Array.isArray(backendData.auxiliary)) {
              // 🔍 调试：打印第一个辅助孔的完整数据结构
              if (backendData.auxiliary.length > 0) {
                console.log('🔍 辅助孔数据样例:', backendData.auxiliary[0])
                console.log('🔍 辅助孔字段列表:', Object.keys(backendData.auxiliary[0]))
                console.log('🔍 辅助孔 rollingCount 值:', backendData.auxiliary[0].rollingCount, backendData.auxiliary[0].rolling_count, backendData.auxiliary[0].rollingCounts)
              }
              const auxiliaryHoles = backendData.auxiliary.map((hole: any) => {
                const holeId = hole.id || hole.serialNum || hole.Serial_num || hole.holeId || 0
                // 🔧 修复：如果后端返回的数据中没有 rollingCount，尝试从原始数据中匹配
                let rollingCount = hole.rollingCount !== undefined ? hole.rollingCount : 
                                 (hole.rolling_count !== undefined ? hole.rolling_count : 
                                 (hole.rollingCounts !== undefined ? hole.rollingCounts : undefined))
                
                // 如果从后端数据中找不到，从 sessionStorage 中的原始数据匹配
                if (rollingCount === undefined && originalAuxiliaryHoles.length > 0) {
                  const matchedHole = originalAuxiliaryHoles.find((orig: any) => 
                    orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
                  )
                  if (matchedHole) {
                    rollingCount = matchedHole.rollingCount !== undefined ? matchedHole.rollingCount :
                                  (matchedHole.rolling_count !== undefined ? matchedHole.rolling_count : 0)
                    console.log('🔍 从原始辅助孔数据匹配到 rollingCount:', rollingCount, 'for hole id:', holeId)
                  }
                }
                
                return {
                  Serial_num: holeId, // 保留后端原始序号
                  Hole_type: '辅助孔',
                  Explosive_amount: hole.explosiveAmount || hole.Explosive_amount || 0,
                  // 🔧 修复：添加 firingSeq 字段支持（后端实际返回的字段名）
                  Firing_sequence: hole.firingSeq || hole.firingSequence || hole.Firing_sequence || 0,
                  Time: hole.time || hole.Time || 0,
                  X1: hole.x1 || hole.X1 || hole.x || 0,
                  Y1: hole.y1 || hole.Y1 || hole.y || 0,
                  Z1: hole.z1 || hole.Z1 || hole.z || hole.level || 0,
                  X2: hole.x2 || hole.X2 || hole.x || 0,
                  Y2: hole.y2 || hole.Y2 || hole.y || 0,
                  Z2: hole.z2 || hole.Z2 || hole.z || hole.level || 0,
                  cuttingId: hole.cuttingId !== undefined ? hole.cuttingId : null, // 掏槽孔ID
                  holeLength: hole.holeLength !== undefined ? hole.holeLength : null, // 孔深（单位：m）
                  rollingCount: rollingCount !== undefined ? rollingCount : 0 // 药卷个数（优先从后端数据读取，否则从原始数据匹配）
                }
              })
              networkResults.push(...auxiliaryHoles)
            }
            
            // 处理周边孔数据
            if (backendData.surrounding && Array.isArray(backendData.surrounding)) {
              // 🔍 调试：打印第一个周边孔的完整数据结构
              if (backendData.surrounding.length > 0) {
                console.log('🔍 周边孔数据样例:', backendData.surrounding[0])
                console.log('🔍 周边孔字段列表:', Object.keys(backendData.surrounding[0]))
                console.log('🔍 周边孔 rollingCount 值:', backendData.surrounding[0].rollingCount, backendData.surrounding[0].rolling_count, backendData.surrounding[0].rollingCounts)
              }
              const surroundingHoles = backendData.surrounding.map((hole: any) => {
                const holeId = hole.id || hole.serialNum || hole.Serial_num || hole.holeId || 0
                // 🔧 修复：如果后端返回的数据中没有 rollingCount，尝试从原始数据中匹配
                // 周边孔的 rollingCount 通常是 0，但也要从数据中读取
                let rollingCount = hole.rollingCount !== undefined ? hole.rollingCount : 
                                 (hole.rolling_count !== undefined ? hole.rolling_count : 
                                 (hole.rollingCounts !== undefined ? hole.rollingCounts : undefined))
                
                // 如果从后端数据中找不到，从 sessionStorage 中的原始数据匹配
                if (rollingCount === undefined && originalSurroundingHoles.length > 0) {
                  const matchedHole = originalSurroundingHoles.find((orig: any) => 
                    orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
                  )
                  if (matchedHole) {
                    rollingCount = matchedHole.rollingCount !== undefined ? matchedHole.rollingCount :
                                  (matchedHole.rolling_count !== undefined ? matchedHole.rolling_count : 0)
                    console.log('🔍 从原始周边孔数据匹配到 rollingCount:', rollingCount, 'for hole id:', holeId)
                  }
                }
                
                // 如果还是找不到，默认设置为 0（周边孔通常是0）
                if (rollingCount === undefined) {
                  rollingCount = 0
                }
                
                return {
                  Serial_num: holeId, // 保留后端原始序号
                  Hole_type: '周边孔',
                  Explosive_amount: hole.explosiveAmount || hole.Explosive_amount || 0,
                  // 🔧 修复：添加 firingSeq 字段支持（后端实际返回的字段名）
                  Firing_sequence: hole.firingSeq || hole.firingSequence || hole.Firing_sequence || 0,
                  Time: hole.time || hole.Time || 0,
                  // 🔧 修复：周边孔可能只有 x, y 坐标，需要兼容处理
                  X1: hole.x1 || hole.X1 || hole.x || 0,
                  Y1: hole.y1 || hole.Y1 || hole.y || 0,
                  Z1: hole.z1 || hole.Z1 || hole.z || hole.level || 0,
                  X2: hole.x2 || hole.X2 || hole.x || 0,
                  Y2: hole.y2 || hole.Y2 || hole.y || 0,
                  Z2: hole.z2 || hole.Z2 || hole.z || hole.level || 0,
                  cuttingId: hole.cuttingId !== undefined ? hole.cuttingId : null, // 掏槽孔ID
                  holeLength: hole.holeLength !== undefined ? hole.holeLength : null, // 孔深（单位：m）
                  rollingCount: rollingCount // 药卷个数（优先从后端数据读取，否则从原始数据匹配，周边孔默认为0）
                }
              })
              networkResults.push(...surroundingHoles)
            }
          }
          // 如果响应数据是数组格式（向后兼容）
          else if (Array.isArray(response.data.data)) {
          networkResults = response.data.data
          }
        }
        // 如果响应直接是数组格式（向后兼容）
        else if (Array.isArray(response.data)) {
          networkResults = response.data
        }
        // 如果响应直接包含分组数据（没有code字段）
        else if ((response.data as any).cutting || (response.data as any).auxiliary || (response.data as any).surrounding) {
          networkResults = []
          const responseData = response.data as any // 类型转换以处理动态数据结构
          
          // 处理掏槽孔数据
          if (responseData.cutting && Array.isArray(responseData.cutting)) {
            const cuttingHoles = responseData.cutting.map((hole: any) => {
              const holeId = hole.id || hole.serialNum || hole.Serial_num || hole.holeId || 0
              // 🔧 修复：如果后端返回的数据中没有 rollingCount，尝试从原始数据中匹配
              let rollingCount = hole.rollingCount !== undefined ? hole.rollingCount : 
                               (hole.rolling_count !== undefined ? hole.rolling_count : 
                               (hole.rollingCounts !== undefined ? hole.rollingCounts : undefined))
              
              // 🔧 新增：获取 cuttingNum（掏槽孔级数），用于分类
              let cuttingNum = hole.cuttingNum !== undefined ? hole.cuttingNum : 
                             (hole.cutting_num !== undefined ? hole.cutting_num : undefined)
              
              // 如果从后端数据中找不到，从 sessionStorage 中的原始数据匹配
              if ((rollingCount === undefined || cuttingNum === undefined) && originalCuttingHoles.length > 0) {
                const matchedHole = originalCuttingHoles.find((orig: any) => 
                  orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
                )
                if (matchedHole) {
                  if (rollingCount === undefined) {
                    rollingCount = matchedHole.rollingCount !== undefined ? matchedHole.rollingCount :
                                  (matchedHole.rolling_count !== undefined ? matchedHole.rolling_count : 0)
                  }
                  if (cuttingNum === undefined) {
                    cuttingNum = matchedHole.cuttingNum !== undefined ? matchedHole.cuttingNum :
                                (matchedHole.cutting_num !== undefined ? matchedHole.cutting_num : null)
                    console.log('🔍 从原始掏槽孔数据匹配到 cuttingNum:', cuttingNum, 'for hole id:', holeId)
                  }
                }
              }
              
              return {
                Serial_num: holeId, // 保留后端原始序号
                Hole_type: '掏槽孔',
                Explosive_amount: hole.explosiveAmount || hole.Explosive_amount || 0,
                // 🔧 修复：添加 firingSeq 字段支持（后端实际返回的字段名）
                Firing_sequence: hole.firingSeq || hole.firingSequence || hole.Firing_sequence || 0,
                Time: hole.time || hole.Time || 0,
                X1: hole.x1 || hole.X1 || hole.x || 0,
                Y1: hole.y1 || hole.Y1 || hole.y || 0,
                Z1: hole.z1 || hole.Z1 || hole.z || hole.level || 0,
                X2: hole.x2 || hole.X2 || hole.x || 0,
                Y2: hole.y2 || hole.Y2 || hole.y || 0,
                Z2: hole.z2 || hole.Z2 || hole.z || hole.level || 0,
                cuttingId: hole.cuttingId !== undefined ? hole.cuttingId : null, // 掏槽孔ID
                holeLength: hole.holeLength !== undefined ? hole.holeLength : null, // 孔深（单位：m）
                rollingCount: rollingCount !== undefined ? rollingCount : 0, // 药卷个数（优先从后端数据读取，否则从原始数据匹配）
                cuttingNum: cuttingNum !== undefined ? cuttingNum : null // 掏槽孔级数（用于分类）
              }
            })
            networkResults.push(...cuttingHoles)
          }
          
          // 处理辅助孔数据
          if (responseData.auxiliary && Array.isArray(responseData.auxiliary)) {
            const auxiliaryHoles = responseData.auxiliary.map((hole: any) => {
              const holeId = hole.id || hole.serialNum || hole.Serial_num || hole.holeId || 0
              // 🔧 修复：如果后端返回的数据中没有 rollingCount，尝试从原始数据中匹配
              let rollingCount = hole.rollingCount !== undefined ? hole.rollingCount : 
                               (hole.rolling_count !== undefined ? hole.rolling_count : 
                               (hole.rollingCounts !== undefined ? hole.rollingCounts : undefined))
              
              // 如果从后端数据中找不到，从 sessionStorage 中的原始数据匹配
              if (rollingCount === undefined && originalAuxiliaryHoles.length > 0) {
                const matchedHole = originalAuxiliaryHoles.find((orig: any) => 
                  orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
                )
                if (matchedHole) {
                  rollingCount = matchedHole.rollingCount !== undefined ? matchedHole.rollingCount :
                                (matchedHole.rolling_count !== undefined ? matchedHole.rolling_count : 0)
                }
              }
              
              return {
                Serial_num: holeId, // 保留后端原始序号
                Hole_type: '辅助孔',
                Explosive_amount: hole.explosiveAmount || hole.Explosive_amount || 0,
                // 🔧 修复：添加 firingSeq 字段支持（后端实际返回的字段名）
                Firing_sequence: hole.firingSeq || hole.firingSequence || hole.Firing_sequence || 0,
                Time: hole.time || hole.Time || 0,
                X1: hole.x1 || hole.X1 || hole.x || 0,
                Y1: hole.y1 || hole.Y1 || hole.y || 0,
                Z1: hole.z1 || hole.Z1 || hole.z || hole.level || 0,
                X2: hole.x2 || hole.X2 || hole.x || 0,
                Y2: hole.y2 || hole.Y2 || hole.y || 0,
                Z2: hole.z2 || hole.Z2 || hole.z || hole.level || 0,
                cuttingId: hole.cuttingId !== undefined ? hole.cuttingId : null, // 掏槽孔ID
                holeLength: hole.holeLength !== undefined ? hole.holeLength : null, // 孔深（单位：m）
                rollingCount: rollingCount !== undefined ? rollingCount : 0 // 药卷个数（优先从后端数据读取，否则从原始数据匹配）
              }
            })
            networkResults.push(...auxiliaryHoles)
          }
          
          // 处理周边孔数据
          if (responseData.surrounding && Array.isArray(responseData.surrounding)) {
            const surroundingHoles = responseData.surrounding.map((hole: any) => {
              const holeId = hole.id || hole.serialNum || hole.Serial_num || hole.holeId || 0
              // 🔧 修复：如果后端返回的数据中没有 rollingCount，尝试从原始数据中匹配
              let rollingCount = hole.rollingCount !== undefined ? hole.rollingCount : 
                               (hole.rolling_count !== undefined ? hole.rolling_count : 
                               (hole.rollingCounts !== undefined ? hole.rollingCounts : undefined))
              
              // 如果从后端数据中找不到，从 sessionStorage 中的原始数据匹配
              if (rollingCount === undefined && originalSurroundingHoles.length > 0) {
                const matchedHole = originalSurroundingHoles.find((orig: any) => 
                  orig.id === holeId || orig.id === Number(holeId) || String(orig.id) === String(holeId)
                )
                if (matchedHole) {
                  rollingCount = matchedHole.rollingCount !== undefined ? matchedHole.rollingCount :
                                (matchedHole.rolling_count !== undefined ? matchedHole.rolling_count : 0)
                }
              }
              
              // 如果还是找不到，默认设置为 0（周边孔通常是0）
              if (rollingCount === undefined) {
                rollingCount = 0
              }
              
              return {
                Serial_num: holeId, // 保留后端原始序号
                Hole_type: '周边孔',
                Explosive_amount: hole.explosiveAmount || hole.Explosive_amount || 0,
                // 🔧 修复：添加 firingSeq 字段支持（后端实际返回的字段名）
                Firing_sequence: hole.firingSeq || hole.firingSequence || hole.Firing_sequence || 0,
                Time: hole.time || hole.Time || 0,
                // 🔧 修复：周边孔可能只有 x, y 坐标，需要兼容处理
                X1: hole.x1 || hole.X1 || hole.x || 0,
                Y1: hole.y1 || hole.Y1 || hole.y || 0,
                Z1: hole.z1 || hole.Z1 || hole.z || hole.level || 0,
                X2: hole.x2 || hole.X2 || hole.x || 0,
                Y2: hole.y2 || hole.Y2 || hole.y || 0,
                Z2: hole.z2 || hole.Z2 || hole.z || hole.level || 0,
                cuttingId: hole.cuttingId !== undefined ? hole.cuttingId : null, // 掏槽孔ID
                holeLength: hole.holeLength !== undefined ? hole.holeLength : null, // 孔深（单位：m）
                rollingCount: rollingCount // 药卷个数（优先从后端数据读取，否则从原始数据匹配，周边孔默认为0）
              }
            })
            networkResults.push(...surroundingHoles)
          }
        }
        // 其他格式，尝试直接使用
        else {
          networkResults = response.data
        }
      }

      if (networkResults && Array.isArray(networkResults) && networkResults.length > 0) {
        // 去重：过滤掉与旧轮廓线重合的历史孔位（按类型+坐标近似去重）
        const filteredResults = deduplicateHolesByPosition(networkResults)
        // 🔧 修复：确保数据完全替换，不累积
        console.log('保存新的网络计算结果，原始数量:', networkResults.length, ' 去重后数量:', filteredResults.length)
        
        // 🔧 修复：更新 sessionStorage 中的原始数据，添加 blastTime 和 firingSequence
        try {
          // 创建映射表：holeId (支持字符串和数字) -> { blastTime, firingSequence }
          const networkDataMap = new Map<string | number, { blastTime: number; firingSequence: number }>()
          filteredResults.forEach((hole) => {
            const holeId = hole.Serial_num
            if (holeId !== null && holeId !== undefined) {
              // 同时存储字符串和数字格式的 key，确保匹配成功
              const idStr = String(holeId)
              const idNum = Number(holeId)
              const networkData = {
                blastTime: hole.Time || 0,
                firingSequence: hole.Firing_sequence || 0
              }
              networkDataMap.set(idStr, networkData)
              if (!isNaN(idNum)) {
                networkDataMap.set(idNum, networkData)
              }
            }
          })
          
          // 辅助函数：匹配 holeId（支持字符串和数字类型）
          const findNetworkData = (holeId: any): { blastTime: number; firingSequence: number } | null => {
            if (holeId === null || holeId === undefined) return null
            // 尝试字符串匹配
            const idStr = String(holeId)
            if (networkDataMap.has(idStr)) {
              return networkDataMap.get(idStr)!
            }
            // 尝试数字匹配
            const idNum = Number(holeId)
            if (!isNaN(idNum) && networkDataMap.has(idNum)) {
              return networkDataMap.get(idNum)!
            }
            return null
          }
          
          // 更新掏槽孔原始数据
          try {
            const cuttingHolesRawStr = sessionStorage.getItem('BlastHole_CuttingHolesRaw')
            if (cuttingHolesRawStr) {
              const cuttingHolesRaw = JSON.parse(cuttingHolesRawStr) || []
              let updateCount = 0
              const updatedCuttingHolesRaw = cuttingHolesRaw.map((hole: any) => {
                const networkData = findNetworkData(hole.id)
                if (networkData) {
                  updateCount++
                  return {
                    ...hole,
                    blastTime: networkData.blastTime,
                    firingSequence: networkData.firingSequence
                  }
                }
                return hole
              })
              sessionStorage.setItem('BlastHole_CuttingHolesRaw', JSON.stringify(updatedCuttingHolesRaw))
              console.log(`✅ 已更新 sessionStorage 中 ${updateCount} 个掏槽孔的 blastTime 和 firingSequence`)
            }
          } catch (e) {
            console.warn('更新掏槽孔 sessionStorage 失败:', e)
          }
          
          // 更新辅助孔原始数据
          try {
            const auxiliaryHolesRawStr = sessionStorage.getItem('BlastHole_AuxiliaryHolesRaw')
            if (auxiliaryHolesRawStr) {
              const auxiliaryHolesRaw = JSON.parse(auxiliaryHolesRawStr) || []
              let updateCount = 0
              const updatedAuxiliaryHolesRaw = auxiliaryHolesRaw.map((hole: any) => {
                const networkData = findNetworkData(hole.id)
                if (networkData) {
                  updateCount++
                  return {
                    ...hole,
                    blastTime: networkData.blastTime,
                    firingSequence: networkData.firingSequence
                  }
                }
                return hole
              })
              sessionStorage.setItem('BlastHole_AuxiliaryHolesRaw', JSON.stringify(updatedAuxiliaryHolesRaw))
              console.log(`✅ 已更新 sessionStorage 中 ${updateCount} 个辅助孔的 blastTime 和 firingSequence`)
            }
          } catch (e) {
            console.warn('更新辅助孔 sessionStorage 失败:', e)
          }
          
          // 更新周边孔原始数据
          try {
            const surroundingHolesRawStr = sessionStorage.getItem('BlastHole_SurroundingHolesRaw')
            if (surroundingHolesRawStr) {
              const surroundingHolesRaw = JSON.parse(surroundingHolesRawStr) || []
              let updateCount = 0
              const updatedSurroundingHolesRaw = surroundingHolesRaw.map((hole: any) => {
                const networkData = findNetworkData(hole.id)
                if (networkData) {
                  updateCount++
                  return {
                    ...hole,
                    blastTime: networkData.blastTime,
                    firingSequence: networkData.firingSequence
                  }
                }
                return hole
              })
              sessionStorage.setItem('BlastHole_SurroundingHolesRaw', JSON.stringify(updatedSurroundingHolesRaw))
              console.log(`✅ 已更新 sessionStorage 中 ${updateCount} 个周边孔的 blastTime 和 firingSequence`)
            }
          } catch (e) {
            console.warn('更新周边孔 sessionStorage 失败:', e)
          }
        } catch (e) {
          console.warn('更新 sessionStorage 失败:', e)
        }
        
        // 更新表格数据 - 按类型分组
        const groupedRows = groupDataByType(filteredResults)
        
        // 🔧 修复：原子化更新状态（先更新数据，再更新图表）
        setNetworkData(filteredResults)
        setRows(groupedRows)
        
        // 更新图表数据（使用 setTimeout 确保状态更新后再更新图表）
        setTimeout(() => {
          updateChartData(filteredResults)
        }, 0)
        
        // 获取起爆网络设计图片（异步加载，失败不影响主数据）
        loadNetworkImage(projectId).catch(err => {
          console.error('图片加载失败，但不影响计算结果:', err)
        })
      } else {
        console.error('数据验证失败: API返回数据格式不正确或为空')
        throw new Error('API返回数据格式不正确或为空')
      }
    } catch (error) {
      console.error('起爆网络设计计算失败:', error)
      
      // 如果API调用失败，使用模拟数据进行演示
      
      // 模拟后端返回的分组数据格式（带有唯一孔序号）
      const mockBackendResponse = {
        cutting: [
          { id: 101, explosiveAmount: 15.5, firingSequence: 1, time: 0, x1: 0.5, y1: 0.3, z1: 0, x2: 0.5, y2: 0.3, z2: 4.0 },
          { id: 102, explosiveAmount: 12.8, firingSequence: 2, time: 25, x1: 1.2, y1: 0.8, z1: 0, x2: 1.2, y2: 0.8, z2: 4.0 }
        ],
        auxiliary: [
          { id: 201, explosiveAmount: 14.6, firingSequence: 4, time: 75, x1: 3.0, y1: 2.2, z1: 0, x2: 3.0, y2: 2.2, z2: 4.0 },
          { id: 202, explosiveAmount: 16.8, firingSequence: 5, time: 100, x1: 3.8, y1: 2.9, z1: 0, x2: 3.8, y2: 2.9, z2: 4.0 }
        ],
        surrounding: [
          { id: 301, explosiveAmount: 13.4, firingSequence: 6, time: 125, x1: 4.5, y1: 3.6, z1: 0, x2: 4.5, y2: 3.6, z2: 4.0 },
          { id: 302, explosiveAmount: 18.2, firingSequence: 3, time: 50, x1: 2.1, y1: 1.5, z1: 0, x2: 2.1, y2: 1.5, z2: 4.0 }
        ]
      }
      
      // 转换为统一格式（保留原始序号）
      const mockData: NetworkCalculationResponse[] = []
      
      // 处理掏槽孔
      if (mockBackendResponse.cutting) {
        mockBackendResponse.cutting.forEach(hole => {
          mockData.push({
            Serial_num: hole.id, // 使用后端原始ID
            Hole_type: '掏槽孔',
            Explosive_amount: hole.explosiveAmount,
            Firing_sequence: hole.firingSequence,
            Time: hole.time,
            X1: hole.x1, Y1: hole.y1, Z1: hole.z1,
            X2: hole.x2, Y2: hole.y2, Z2: hole.z2,
            cuttingId: (hole as any).cuttingId !== undefined ? (hole as any).cuttingId : null, // 掏槽孔ID
            holeLength: (hole as any).holeLength !== undefined ? (hole as any).holeLength : null, // 孔深（单位：m）
            rollingCount: (hole as any).rollingCount !== undefined ? (hole as any).rollingCount : 0 // 药卷个数
          })
        })
      }
      
      // 处理辅助孔
      if (mockBackendResponse.auxiliary) {
        mockBackendResponse.auxiliary.forEach(hole => {
          mockData.push({
            Serial_num: hole.id, // 使用后端原始ID
            Hole_type: '辅助孔',
            Explosive_amount: hole.explosiveAmount,
            Firing_sequence: hole.firingSequence,
            Time: hole.time,
            X1: hole.x1, Y1: hole.y1, Z1: hole.z1,
            X2: hole.x2, Y2: hole.y2, Z2: hole.z2,
            cuttingId: (hole as any).cuttingId !== undefined ? (hole as any).cuttingId : null, // 掏槽孔ID
            holeLength: (hole as any).holeLength !== undefined ? (hole as any).holeLength : null, // 孔深（单位：m）
            rollingCount: (hole as any).rollingCount !== undefined ? (hole as any).rollingCount : 0 // 药卷个数
          })
        })
      }
      
      // 处理周边孔
      if (mockBackendResponse.surrounding) {
        mockBackendResponse.surrounding.forEach(hole => {
          mockData.push({
            Serial_num: hole.id, // 使用后端原始ID
            Hole_type: '周边孔',
            Explosive_amount: hole.explosiveAmount,
            Firing_sequence: hole.firingSequence,
            Time: hole.time,
            X1: hole.x1, Y1: hole.y1, Z1: hole.z1,
            X2: hole.x2, Y2: hole.y2, Z2: hole.z2,
            cuttingId: (hole as any).cuttingId !== undefined ? (hole as any).cuttingId : null, // 掏槽孔ID
            holeLength: (hole as any).holeLength !== undefined ? (hole as any).holeLength : null, // 孔深（单位：m）
            rollingCount: (hole as any).rollingCount !== undefined ? (hole as any).rollingCount : 0 // 药卷个数（从surroundingHoles中读取，虽然通常是0）
          })
        })
      }
      
      // 🔧 修复：使用模拟数据，状态设置为 SUCCESS（因为有可用数据）
      console.log('保存模拟网络数据，数据量:', mockData.length)
      
      // 保存模拟数据到全局状态（同样进行去重处理）
      const filteredMock = deduplicateHolesByPosition(mockData)
      
      // 更新表格数据 - 按类型分组
      const groupedRows = groupDataByType(filteredMock)
      
      // 设置数据和状态
      setNetworkData(filteredMock)
      setRows(groupedRows)
      setErrorMessage(`API调用失败: ${error instanceof Error ? error.message : '未知错误'}，使用模拟数据演示功能`)
      // 注意：setNetworkData 会自动设置状态为 SUCCESS
      
      // 更新图表数据（使用 setTimeout 确保状态更新后再更新图表）
      setTimeout(() => {
        updateChartData(filteredMock)
      }, 0)
    }
  }

  // 基于位置近似的孔位去重，避免旧轮廓线与新轮廓线重合孔重复显示
  const deduplicateHolesByPosition = (data: NetworkCalculationResponse[]) => {
    // 使用按类型分桶 + 坐标量化（四舍五入到3位小数）的方法做去重
    const bucket = new Map<string, NetworkCalculationResponse>()
    const quantize = (v: number) => Math.round(v * 1000) / 1000
    for (const item of data) {
      const key = [
        item.Hole_type,
        quantize(item.X1), quantize(item.Y1), quantize(item.Z1),
        quantize(item.X2), quantize(item.Y2), quantize(item.Z2)
      ].join('|')
      const existed = bucket.get(key)
      // 保留"较新"的记录：这里用 Serial_num 较大的作为新（若后端用其他版本字段，可替换）
      if (!existed || item.Serial_num > existed.Serial_num) {
        bucket.set(key, item)
      }
    }
    return Array.from(bucket.values())
  }

  // 🔧 修复：更新图表数据 - 使用 ref 获取最新实例，避免闭包问题
  const updateChartData = (data: NetworkCalculationResponse[]) => {
    const currentChartInstance = chartInstanceRef.current
    if (!currentChartInstance) return

    // 按炮孔类型分组统计
    const typeStats = data.reduce((acc, item) => {
      if (!acc[item.Hole_type]) {
        acc[item.Hole_type] = { count: 0, charge: 0 }
      }
      acc[item.Hole_type].count += 1
      acc[item.Hole_type].charge += item.Explosive_amount
      return acc
    }, {} as Record<string, { count: number; charge: number }>)

    // 获取所有出现的炮孔类型，用于动态生成图例
    const holeTypes = Object.keys(typeStats)

    // 更新图表配置
    const newOption = {
      ...option,
      legend: {
        ...option.legend,
        data: holeTypes // 🔧 动态生成图例，根据实际数据中的炮孔类型
      },
      series: [
        {
          ...option.series[0],
          data: Object.entries(typeStats).map(([type, stats]) => ({
            value: stats.count,
            name: type,
            itemStyle: {
              color: getHoleTypeColor(type) // 🔧 使用与画布一致的颜色
            }
          }))
        },
        {
          ...option.series[1],
          data: Object.entries(typeStats).map(([type, stats]) => ({
            value: stats.charge,
            name: type,
            itemStyle: {
              color: getHoleTypeColor(type) // 🔧 使用与画布一致的颜色
            }
          }))
        }
      ]
    }

    currentChartInstance.setOption(newOption)
  }

  // 获取起爆顺序图配置
  const getOrderChartOption = (data: NetworkCalculationResponse[]) => {
    // 按起爆顺序排序
    const sortedData = [...data].sort((a, b) => a.Firing_sequence - b.Firing_sequence)
    
    // 准备散点图数据
    const scatterData = sortedData.map(item => ({
      value: [item.Time, item.Firing_sequence],
      name: `${item.Hole_type}-${item.Serial_num}`,
      itemStyle: {
        color: getHoleTypeColor(item.Hole_type)
      },
      label: {
        show: true,
        formatter: item.Serial_num.toString(),
        position: 'top',
        fontSize: 10
      }
    }))

    // 准备柱状图数据（按起爆顺序）
    const barData = sortedData.map(item => ({
      value: item.Explosive_amount,
      name: `${item.Serial_num}`,
      itemStyle: {
        color: getHoleTypeColor(item.Hole_type)
      }
    }))

    return {
      title: {
        text: '起爆时序图',
        left: 'center',
        textStyle: {
          fontSize: 16,
          fontWeight: 'bold'
        }
      },
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          if (params.seriesName === '起爆时序散点图') {
            const item = sortedData[params.dataIndex]
            return `
              <div>
                <strong>炮孔${item.Serial_num}</strong><br/>
                类型: ${item.Hole_type}<br/>
                起爆顺序: ${item.Firing_sequence}<br/>
                起爆时间: ${item.Time}ms<br/>
                装药量: ${item.Explosive_amount.toFixed(2)}kg<br/>
                坐标: (${item.X1.toFixed(2)}, ${item.Y1.toFixed(2)})
              </div>
            `
          } else {
            const item = sortedData[params.dataIndex]
            return `
              <div>
                <strong>炮孔${item.Serial_num}</strong><br/>
                装药量: ${item.Explosive_amount.toFixed(2)}kg<br/>
                起爆顺序: ${item.Firing_sequence}
              </div>
            `
          }
        }
      },
      legend: {
        data: ['起爆时序散点图', '装药量柱状图'],
        top: 30
      },
      grid: [
        {
          left: '10%',
          right: '55%',
          top: '15%',
          bottom: '60%'
        },
        {
          left: '10%',
          right: '55%',
          top: '70%',
          bottom: '10%'
        }
      ],
      xAxis: [
        {
          type: 'value',
          name: '起爆时间(ms)',
          position: 'bottom',
          gridIndex: 0,
          axisLabel: {
            formatter: '{value}ms'
          }
        },
        {
          type: 'category',
          data: sortedData.map(item => item.Serial_num.toString()),
          position: 'bottom',
          gridIndex: 1,
          axisLabel: {
            rotate: 45
          }
        }
      ],
      yAxis: [
        {
          type: 'value',
          name: '起爆顺序',
          position: 'left',
          gridIndex: 0,
          inverse: true
        },
        {
          type: 'value',
          name: '装药量(kg)',
          position: 'left',
          gridIndex: 1,
          axisLabel: {
            formatter: '{value}kg'
          }
        }
      ],
      series: [
        {
          name: '起爆时序散点图',
          type: 'scatter',
          data: scatterData,
          xAxisIndex: 0,
          yAxisIndex: 0,
          symbolSize: 8,
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        },
        {
          name: '装药量柱状图',
          type: 'bar',
          data: barData,
          xAxisIndex: 1,
          yAxisIndex: 1,
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        }
      ]
    }
  }

  // 获取炮孔类型颜色（与画布颜色保持一致）
  const getHoleTypeColor = (holeType: string) => {
    // 🔧 使用与画布相同的颜色定义
    // 处理带编号的类型（如"掏槽孔-1"、"辅助孔-2"等）
    const baseType = holeType.split('-')[0] // 提取基础类型，去除编号
    
    // 特殊处理：解炮孔、小掏
    if (baseType === '解炮孔') {
      return colorToCSS(HOLE_COLORS.JIE_PAO) // #E062AE
    }
    if (baseType === '小掏') {
      return colorToCSS(HOLE_COLORS.XIAO_TAO) // #FF9980
    }
    
    // 使用颜色工具函数获取颜色
    const color = getHoleColorCSSByType(baseType)
    if (color) {
      return color
    }
    
    // 兜底：如果找不到对应颜色，返回默认颜色
    return colorToCSS(HOLE_COLORS.DEFAULT) // #6dd3e2
  }

  // 炮孔类型与装药量和炮孔数量的数据
  const option = {
    tooltip: {
      trigger: 'item',
    },
    title: [
      {
        text: '炮孔量',
        left: '19%',
        bottom: 'bottom',
        textStyle: {
          fontSize: 14
        }
      },
      {
        text: '装药量',
        left: '69%',
        bottom: 'bottom',
        textStyle: {
          fontSize: 14
        }
      }
    ],
    legend: {
      show: true,
      left: 'center',
      data: ['掏槽孔', '崩落孔', '辅助孔', '底板孔', '周边孔'],
      textStyle: {
        color: '#333',
        fontSize: 14,
        fontWeight: 'bold'
      }
    },
    grid: {
      left: 10,
      right: 10,
      top: 10,
      bottom: 10
    },
    series: [
      {
        name: '炮孔量',
        type: 'pie',
        radius: '65%',
        center: ['25%', '50%'],
        data: [
          { value: 20, name: '掏槽孔', itemStyle: { color: getHoleTypeColor('掏槽孔') } },
          { value: 24, name: '崩落孔', itemStyle: { color: colorToCSS(HOLE_COLORS.DEFAULT) } }, // 崩落孔使用默认颜色
          { value: 16, name: '辅助孔', itemStyle: { color: getHoleTypeColor('辅助孔') } },
          { value: 48, name: '底板孔', itemStyle: { color: colorToCSS(HOLE_COLORS.DI_BAN) } }, // 底板孔使用红色
          { value: 72, name: '周边孔', itemStyle: { color: getHoleTypeColor('周边孔') } }
        ],
        label: {
          show: true,
          position: 'inside',
          formatter: '{d}%',
          fontSize: 12,
          color: '#fff',
          fontWeight: 'bold'
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        }
      },
      {
        name: '装药量',
        type: 'pie',
        radius: '65%',
        center: ['75%', '50%'],
        data: [
          { value: 10, name: '掏槽孔', itemStyle: { color: getHoleTypeColor('掏槽孔') } },
          { value: 12, name: '崩落孔', itemStyle: { color: colorToCSS(HOLE_COLORS.DEFAULT) } }, // 崩落孔使用默认颜色
          { value: 14, name: '辅助孔', itemStyle: { color: getHoleTypeColor('辅助孔') } },
          { value: 16, name: '底板孔', itemStyle: { color: colorToCSS(HOLE_COLORS.DI_BAN) } }, // 底板孔使用红色
          { value: 18, name: '周边孔', itemStyle: { color: getHoleTypeColor('周边孔') } }
        ],
        label: {
          show: true,
          position: 'inside',
          formatter: '{d}%',
          fontSize: 12,
          color: '#fff',
          fontWeight: 'bold'
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        }
      }
    ]
  }

  // 🔧 修复：初始化图表 - 同步更新 ref 和 state，修复闭包问题
  useEffect(() => {
    if (chartRef.current) {
      const chart = echarts.init(chartRef.current, theme.name === "dark" ? "dark" : "light")
      chartInstanceRef.current = chart // 同步更新 ref
      setChartInstance(chart)
      
      // 🔧 修复：如果 store 中有真实数据，使用真实数据更新图表；否则使用默认数据
      if (networkData.length > 0) {
        updateChartData(networkData)
      } else {
        // 设置初始图表配置（默认数据）
        chart.setOption(option);
      }
    }

    // 🔧 修复：清理函数使用 ref，避免闭包问题
    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.dispose()
        chartInstanceRef.current = null
      }
    }
  }, [theme.name]) // 🔧 修复：添加 theme.name 依赖

  // 🔧 修复：监听 networkData 变化，当组件重新挂载或数据恢复时自动更新图表
  useEffect(() => {
    if (chartInstanceRef.current && networkData.length > 0) {
      updateChartData(networkData)
    }
  }, [networkData])

  // 🔧 修复：初始化起爆顺序图 - 同步更新 ref 和 state，修复闭包问题
  useEffect(() => {
    if (orderChartRef.current && showOrderChart) {
      const chart = echarts.init(orderChartRef.current, theme.name === "dark" ? "dark" : "light")
      orderChartInstanceRef.current = chart // 同步更新 ref
      setOrderChartInstance(chart)
      
      // 设置起爆顺序图配置
      if (networkData.length > 0) {
        const orderOption = getOrderChartOption(networkData)
        chart.setOption(orderOption)
      }
    }

    // 🔧 修复：清理函数使用 ref，避免闭包问题
    return () => {
      if (orderChartInstanceRef.current) {
        orderChartInstanceRef.current.dispose()
        orderChartInstanceRef.current = null
      }
    }
  }, [showOrderChart, networkData, theme.name]) // 🔧 修复：添加 theme.name 依赖

  // 🔧 修复：窗口大小变化 - 使用 ref 获取最新实例
  useEffect(() => {
    const handleResize = () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.resize()
      }
      if (orderChartInstanceRef.current) {
        orderChartInstanceRef.current.resize()
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, []) // 🔧 修复：不需要依赖，ref 始终是最新的

  // 监听侧边栏状态变化
  useEffect(() => {
    if (!isSidebarOpen) {
      setNetworkOrderChart(!showOrderChart)
    }
  }, [isSidebarOpen])

  // 监听弹窗显示状态，重置缩放和位置
  useEffect(() => {
    if (showOrderChart) {
      setImageScale(1)
      setImagePosition({ x: 0, y: 0 })
      setIsDragging(false)
    }
  }, [showOrderChart])

  // 加载起爆网络设计图片
  const loadNetworkImage = async (projectId: string) => {
    try {
      setImageLoading(true)
      
      // 调用新的起爆时序图片接口
      const response = await networkApi.getNetworkImage(projectId)
      const imageBlob = response.data
      
      // 🔧 修复：清理旧的blob URL（如果存在）
      const oldImageUrl = useNetworkStore.getState().networkImageUrl
      if (oldImageUrl && oldImageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(oldImageUrl)
      }
      
      // 🔧 修复：将blob转换为base64字符串，避免临时URL过期问题
      // 与BlastLevel.tsx保持一致，使用base64字符串存储图片
      const reader = new FileReader()
      reader.onloadend = () => {
        const base64String = reader.result as string
        setNetworkImageUrl(base64String)
        setImageLoading(false)
      }
      reader.onerror = () => {
        console.error('图片转换失败')
        setErrorMessage('图片转换失败，请重试')
        setImageLoading(false)
      }
      reader.readAsDataURL(imageBlob)
    } catch (error) {
      console.error('起爆时序图片加载失败:', error)
      setErrorMessage('图片加载失败，请重试')
      setImageLoading(false)
    }
  }

  // 加载起爆网络设计图片（保存后调用）
  const loadNetworkImage2 = async (projectId: string) => {
    try {
      setImageLoading(true)
      
      // 调用保存后的起爆时序图片接口
      const response = await networkApi.getNetworkImage2(projectId)
      const imageBlob = response.data
      
      // 🔧 修复：清理旧的blob URL（如果存在）
      const oldImageUrl = useNetworkStore.getState().networkImageUrl
      if (oldImageUrl && oldImageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(oldImageUrl)
      }
      
      // 🔧 修复：将blob转换为base64字符串，避免临时URL过期问题
      // 与BlastLevel.tsx保持一致，使用base64字符串存储图片
      const reader = new FileReader()
      reader.onloadend = () => {
        const base64String = reader.result as string
        setNetworkImageUrl(base64String)
        setImageLoading(false)
      }
      reader.onerror = () => {
        console.error('图片转换失败')
        setErrorMessage('图片转换失败，请重试')
        setImageLoading(false)
      }
      reader.readAsDataURL(imageBlob)
    } catch (error) {
      console.error('起爆时序图片（保存后）加载失败:', error)
      setErrorMessage('图片加载失败，请重试')
      setImageLoading(false)
    }
  }

  // 修改按钮点击处理函数
  const handleOrderChartToggle = () => {
    setNetworkOrderChart(!showOrderChart)
  }

  // 图片缩放处理函数
  const handleZoomIn = () => {
    setImageScale(prev => Math.min(prev + 0.25, 5)) // 最大5倍
  }

  const handleZoomOut = () => {
    setImageScale(prev => Math.max(prev - 0.25, 0.25)) // 最小0.25倍
  }

  const handleZoomReset = () => {
    setImageScale(1)
    setImagePosition({ x: 0, y: 0 })
  }

  // 鼠标滚轮缩放
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!networkImageUrl) return
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    setImageScale(prev => Math.max(0.25, Math.min(5, prev + delta)))
  }

  // 拖拽处理
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (imageScale <= 1) return // 只在放大时允许拖拽
    e.preventDefault()
    dragStartRef.current = {
      x: e.clientX - imagePositionRef.current.x,
      y: e.clientY - imagePositionRef.current.y
    }
    setIsDragging(true)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || imageScale <= 1) return
    e.preventDefault()
    setImagePosition({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y
    })
  }

  const handleMouseUp = (e?: React.MouseEvent<HTMLDivElement>) => {
    if (e) e.preventDefault()
    setIsDragging(false)
  }

  // 全局鼠标事件处理（用于处理鼠标移出容器的情况）
  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseMove = (e: MouseEvent) => {
        if (imageScale <= 1) return
        setImagePosition({
          x: e.clientX - dragStartRef.current.x,
          y: e.clientY - dragStartRef.current.y
        })
      }

      const handleGlobalMouseUp = () => {
        setIsDragging(false)
      }

      window.addEventListener('mousemove', handleGlobalMouseMove)
      window.addEventListener('mouseup', handleGlobalMouseUp)

      return () => {
        window.removeEventListener('mousemove', handleGlobalMouseMove)
        window.removeEventListener('mouseup', handleGlobalMouseUp)
      }
    }
  }, [isDragging, imageScale])

  // 双击重置
  const handleDoubleClick = () => {
    handleZoomReset()
  }

  // 🔧 修复：base64字符串不需要清理，移除URL.revokeObjectURL调用
  // base64字符串是持久化的，不会过期，不需要像blob URL那样手动清理

  // 🔧 修复：组件卸载时清理图表实例，防止内存泄漏
  React.useEffect(() => {
    return () => {
      // 使用 ref 清理图表实例，避免闭包问题
      if (chartInstanceRef.current) {
        chartInstanceRef.current.dispose()
        chartInstanceRef.current = null
      }
      if (orderChartInstanceRef.current) {
        orderChartInstanceRef.current.dispose()
        orderChartInstanceRef.current = null
      }
    }
  }, []) // 🔧 修复：不需要依赖，ref 始终是最新的

  return (
    <Block $style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {/* 侧边栏标题 */}
      <Block $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.4rem 1.5rem",
        }}>
        <Block
          $style={{
            fontSize: "18px",
            color: "#1a1a1a",
            // borderBottom: "2px solid rgb(41, 49, 55)", // 移除横线，风格统一
            paddingBottom: "7px",
            marginBottom: "0px",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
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
          }}>11</span>
          <span style={{
                fontSize: "20px",
                fontWeight: "bold",
          }}>装药量与起爆网络设计</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>      
      </Block>
      {/* 内容滚动区 */}
      <Scrollable>
        <Block padding={"0 1.5rem 0"}>
          {/* 单响输入框 */}
          <Block marginBottom="1rem">
            <Block
              $style={{
                fontSize: '16px',
                fontWeight: 'bold',
                marginBottom: '8px',
                color: '#000000',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span style={{
                width: '6px',
                height: '16px',
                backgroundColor: 'rgb(41, 49, 55)',
                borderRadius: '3px',
                display: 'inline-block'
              }}></span>
              最大单响药量:
            </Block>
            <Input
              value={dosage?.toString() || ''}
              onChange={handleDosageChange}
              placeholder="请输入 (单位:kg)"
              type="text"
              overrides={{
                Root: {
                  style: {
                    borderRadius: '999px',
                    border: 'none',
                    backgroundColor: '#E9E9EC',
                    width: '100%'
                  }
                },
                Input: {
                  style: {
                    backgroundColor: '#E9E9EC',
                    borderRadius: '999px',
                    border: 'none',
                    textAlign: 'center',
                    color: '#000000',
                    fontSize: '15px',
                    height: '44px',
                    '::placeholder': {
                      color: '#666666'
                    }
                  }
                }
              }}
            />
          </Block>
          {/* 起爆顺序图按钮上方标题 */}
          <Block
            $style={{
              fontSize: '16px',
              fontWeight: 'bold',
              marginBottom: '8px',
              color: '#000000',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <span style={{
              width: '6px',
              height: '16px',
              backgroundColor: 'rgb(41, 49, 55)',
              borderRadius: '3px',
              display: 'inline-block'
            }}></span>
            起爆顺序图
          </Block>
          {/* 起爆网络计算按钮和起爆顺序图按钮 - 并排显示 */}
          <Block marginBottom="1rem">
            <div style={{ 
              display: 'flex', 
              gap: '10px', 
              width: '100%' 
            }}>
              {/* 计算起爆网络设计按钮 */}
              <button
                onClick={calculateNetworkDesign}
                disabled={calculationStatus === NetworkCalculationStatus.CALCULATING}
                className={`btn btn-primary${calculationStatus === NetworkCalculationStatus.CALCULATING ? ' btn-loading' : ''}`}
                style={{
                  flex: 1,
                  fontSize: '14px',
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.15em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  minWidth: 0,
                }}
              >
                {calculationStatus === NetworkCalculationStatus.CALCULATING 
                  ? '计算中...' 
                  : '计算起爆网络设计'
                }
              </button>
              {/* 显示/关闭起爆顺序图按钮 */}
              <button
                onClick={handleOrderChartToggle}
                disabled={networkData.length === 0}
                className="btn btn-outline btn-outline-primary"
                style={{
                  flex: 1,
                  fontSize: '14px',
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.15em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  minWidth: 0,
                }}
              >
                {showOrderChart ? '关闭起爆顺序图' : '显示起爆顺序图'}
              </button>
            </div>
          </Block>
          
          {/* 错误提示 */}
          {errorMessage && (
            <Block 
              marginBottom="1rem"
              $style={{
                padding: '12px 16px',
                backgroundColor: '#ffebee',
                border: '1px solid #f44336',
                borderRadius: '8px',
                color: '#d32f2f',
                fontSize: '14px',
                lineHeight: '1.5'
              }}
            >
              <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>❌ 无法开始起爆网络设计</div>
              <div style={{ marginBottom: '8px' }}>{errorMessage}</div>
              {errorMessage.includes('掏槽孔') || errorMessage.includes('辅助孔') || errorMessage.includes('周边孔') ? (
                <div style={{ 
                  marginTop: '12px',
                  padding: '8px',
                  backgroundColor: '#fff3e0',
                  border: '1px solid #ff9800',
                  borderRadius: '4px',
                  color: '#e65100',
                  fontSize: '13px'
                }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>📝 操作指南：</div>
                  <div>1. 先进入【参数设计】模块，完成基础参数配置</div>
                  <div>2. 再进入【炮孔布置】模块，依次完成：</div>
                  <div style={{ paddingLeft: '16px' }}>• 掏槽孔设计与生成</div>
                  <div style={{ paddingLeft: '16px' }}>• 辅助孔设计与生成</div>
                  <div style={{ paddingLeft: '16px' }}>• 周边孔设计与生成</div>
                  <div>3. 点击【保存】按钮将数据保存到数据库</div>
                  <div>4. 返回本模块完成起爆网络设计</div>
                </div>
              ) : null}
            </Block>
          )}
          {/* 炮孔参数表常驻显示 */}
          <Block marginBottom="2rem">
            <Block
              $style={{
                fontSize: '16px',
                fontWeight: 'bold',
                marginBottom: '8px',
                color: '#000000',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span style={{
                width: '6px',
                height: '16px',
                backgroundColor: 'rgb(41, 49, 55)',
                borderRadius: '3px',
                display: 'inline-block'
              }}></span>
              起爆顺序参数表
            </Block>
            {/* 表格组件 */}
            <TableContainer component={Paper} style={{ marginBottom: '20px' }}>
              <Table sx={{ minWidth: 'auto', tableLayout: 'fixed', width: '100%', borderCollapse: 'collapse' }} size="small" aria-label="炮孔参数表">
                <TableHead style={{ backgroundColor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '40px', borderRight: '1px solid #e0e0e0' }}>序号</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px', borderRight: '1px solid #e0e0e0' }}>类型</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '40px', borderRight: '1px solid #e0e0e0' }}>孔数</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '50px', borderRight: '1px solid #e0e0e0' }}>孔深(m)</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '50px', borderRight: '1px solid #e0e0e0' }}>装药量(kg)</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px', borderRight: '1px solid #e0e0e0' }}>药卷个数</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px', borderRight: '1px solid #e0e0e0' }}>起爆时间(ms)</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px' }}>起爆顺序</TableCell>
                  </TableRow>
                  
                </TableHead>
                <TableBody>
                  {editableRows.length === 0 ? (
                    <TableRow>
                      <TableCell 
                        colSpan={8} 
                        align="center" 
                        sx={{ 
                          padding: '40px 20px', 
                          fontSize: '14px', 
                          color: '#999',
                          fontStyle: 'italic'
                        }}
                      >
                        请进行"起爆网络计算"
                      </TableCell>
                    </TableRow>
                  ) : (
                    editableRows.map((row, index) => (
                      <TableRow
                        key={row.serialNumber}
                      >
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.serialNumber}</TableCell>
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.category}</TableCell>
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.count}</TableCell>
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>
                          <input
                            type="number"
                            step="0.01"
                            value={row.holeLength ?? ''}
                            onChange={(e) => handleEditableRowChange(index, 'holeLength', e.target.value)}
                            style={{
                              width: '100%',
                              border: 'none',
                              textAlign: 'center',
                              fontSize: '13px',
                              padding: '2px',
                              outline: 'none',
                              backgroundColor: 'transparent'
                            }}
                          />
                        </TableCell>
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>
                          <input
                            type="number"
                            step="0.01"
                            value={row.dosage ?? ''}
                            onChange={(e) => handleEditableRowChange(index, 'dosage', e.target.value)}
                            style={{
                              width: '100%',
                              border: 'none',
                              textAlign: 'center',
                              fontSize: '13px',
                              padding: '2px',
                              outline: 'none',
                              backgroundColor: 'transparent'
                            }}
                          />
                        </TableCell>
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>
                          <input
                            type="number"
                            step="1"
                            value={row.cartridgeCount ?? ''}
                            onChange={(e) => handleEditableRowChange(index, 'cartridgeCount', e.target.value)}
                            style={{
                              width: '100%',
                              border: 'none',
                              textAlign: 'center',
                              fontSize: '13px',
                              padding: '2px',
                              outline: 'none',
                              backgroundColor: 'transparent'
                            }}
                          />
                        </TableCell>
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>
                          <input
                            type="number"
                            step="1"
                            value={row.time ?? ''}
                            onChange={(e) => handleEditableRowChange(index, 'time', e.target.value)}
                            style={{
                              width: '100%',
                              border: 'none',
                              textAlign: 'center',
                              fontSize: '13px',
                              padding: '2px',
                              outline: 'none',
                              backgroundColor: 'transparent'
                            }}
                          />
                        </TableCell>
                        <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px' }}>
                          <input
                            type="number"
                            step="1"
                            value={row.order ?? ''}
                            onChange={(e) => handleEditableRowChange(index, 'order', e.target.value)}
                            style={{
                              width: '100%',
                              border: 'none',
                              textAlign: 'center',
                              fontSize: '13px',
                              padding: '2px',
                              outline: 'none',
                              backgroundColor: 'transparent'
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            {/* 保存按钮 */}
            <div style={{ margin: '30px 0' }}>
              <button
                onClick={handleSaveEditableRows}
                disabled={isSaving || editableRows.length === 0}
                className={`btn btn-primary btn-3d btn-full-width${isSaving ? ' btn-loading' : ''}`}
                style={{
                  letterSpacing: '0.2em',
                  fontWeight: 900,
                  textTransform: 'uppercase',
                }}
              >
                {isSaving ? '保存中...' : '手动调整后请点击保存'}
              </button>
            </div>
          </Block>

{/* 装药结构图 */}
{chargingDiagramData && chargingDiagramData.length > 0 && (
  <Block marginBottom="0.75rem">
      <Block
        $style={{
          fontSize: "16px",
          fontWeight: "bold",
          marginBottom: "6px",
          color: "#000000",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <span
          style={{
            width: "6px",
            height: "16px",
            backgroundColor: "rgb(41, 49, 55)",
            borderRadius: "3px",
            display: "inline-block",
          }}
        ></span>
        装药结构图
      </Block>
      
      {/* 孔底装药量设置 */}
      <Block marginBottom="12px" $style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        {/* 周边孔1（上周边眼）的孔底装药量设置 */}
        {chargingDiagramData.some(d => d.isBottom === 0) && (
          <Block $style={{ flex: '1', minWidth: '200px' }}>
            <Block $style={{ fontSize: '13px', color: '#666', marginBottom: '4px' }}>
              上周边眼孔底装药量(kg):
            </Block>
            <Input
              value={bottomDosage1Input || (bottomDosage1?.toString() || '')}
              onChange={(e) => {
                const value = e.target.value;
                setBottomDosage1Input(value); // 更新输入值，允许输入过程中的中间状态
                
                if (value === '') {
                  setBottomDosage1(null);
                } else if (/^\d*\.?\d*$/.test(value)) {
                  // 允许输入数字和小数点（包括输入过程中的中间状态，如 "0."、"1." 等）
                  if (value !== '.' && !value.endsWith('.')) {
                    // 如果输入不是只有小数点或不是以小数点结尾，则更新数值状态
                    const num = Number(value);
                    if (!isNaN(num) && num >= 0) {
                      setBottomDosage1(num);
                    }
                  } else if (value.endsWith('.')) {
                    // 如果以小数点结尾（如 "0."），保留输入值，但使用去掉小数点后的数字
                    const numWithoutDot = Number(value.replace(/\.$/, ''));
                    if (!isNaN(numWithoutDot) && numWithoutDot >= 0) {
                      setBottomDosage1(numWithoutDot);
                    }
                  }
                }
              }}
              onBlur={() => {
                // 失去焦点时，清理无效的输入值
                if (bottomDosage1Input === '.' || bottomDosage1Input === '') {
                  setBottomDosage1Input('');
                } else if (bottomDosage1Input.endsWith('.')) {
                  // 如果以小数点结尾，保留去掉小数点后的值
                  setBottomDosage1Input(bottomDosage1Input.replace(/\.$/, ''));
                }
              }}
              // placeholder="留空使用默认规则"
              type="text"
              overrides={{
                Root: {
                  style: {
                    borderRadius: '4px',
                    border: '1px solid #ddd',
                    backgroundColor: '#fff',
                  }
                },
                Input: {
                  style: {
                    backgroundColor: '#fff',
                    borderRadius: '4px',
                    border: 'none',
                    fontSize: '13px',
                    padding: '6px 12px',
                    color: '#000000',
                    '::placeholder': {
                      color: '#999'
                    }
                  }
                }
              }}
            />
          </Block>
        )}
        
        {/* 周边孔2（下周边眼）的孔底装药量设置 */}
        {chargingDiagramData.some(d => d.isBottom === 1) && (
          <Block $style={{ flex: '1', minWidth: '200px' }}>
            <Block $style={{ fontSize: '13px', color: '#666', marginBottom: '4px' }}>
              下周边眼孔底装药量(kg):
            </Block>
            <Input
              value={bottomDosage2Input || (bottomDosage2?.toString() || '')}
              onChange={(e) => {
                const value = e.target.value;
                setBottomDosage2Input(value); // 更新输入值，允许输入过程中的中间状态
                
                if (value === '') {
                  setBottomDosage2(null);
                } else if (/^\d*\.?\d*$/.test(value)) {
                  // 允许输入数字和小数点（包括输入过程中的中间状态，如 "0."、"1." 等）
                  if (value !== '.' && !value.endsWith('.')) {
                    // 如果输入不是只有小数点或不是以小数点结尾，则更新数值状态
                    const num = Number(value);
                    if (!isNaN(num) && num >= 0) {
                      setBottomDosage2(num);
                    }
                  } else if (value.endsWith('.')) {
                    // 如果以小数点结尾（如 "0."），保留输入值，但使用去掉小数点后的数字
                    const numWithoutDot = Number(value.replace(/\.$/, ''));
                    if (!isNaN(numWithoutDot) && numWithoutDot >= 0) {
                      setBottomDosage2(numWithoutDot);
                    }
                  }
                }
              }}
              onBlur={() => {
                // 失去焦点时，清理无效的输入值
                if (bottomDosage2Input === '.' || bottomDosage2Input === '') {
                  setBottomDosage2Input('');
                } else if (bottomDosage2Input.endsWith('.')) {
                  // 如果以小数点结尾，保留去掉小数点后的值
                  setBottomDosage2Input(bottomDosage2Input.replace(/\.$/, ''));
                }
              }}
              // placeholder="留空使用默认规则"
              type="text"
              overrides={{
                Root: {
                  style: {
                    borderRadius: '4px',
                    border: '1px solid #ddd',
                    backgroundColor: '#fff',
                  }
                },
                Input: {
                  style: {
                    backgroundColor: '#fff',
                    borderRadius: '4px',
                    border: 'none',
                    fontSize: '13px',
                    padding: '6px 12px',
                    color: '#000000',
                    '::placeholder': {
                      color: '#999'
                    }
                  }
                }
              }}
            />
          </Block>
        )}
      </Block>
      
      {/* 装药间隔设置 */}
      <Block marginBottom="12px" $style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        {/* 周边孔1（上周边眼）的装药间隔设置 */}
        {chargingDiagramData.some(d => d.isBottom === 0) && (
          <Block $style={{ flex: '1', minWidth: '200px' }}>
            <Block $style={{ fontSize: '13px', color: '#666', marginBottom: '4px' }}>
              上周边眼装药间隔(cm):
            </Block>
            <Input
              value={chargingSpacing1Input || (chargingSpacing1 !== null ? (chargingSpacing1 * 100).toString() : '')}
              onChange={(e) => {
                const value = e.target.value;
                setChargingSpacing1Input(value); // 更新输入值，允许输入过程中的中间状态
                
                if (value === '') {
                  setChargingSpacing1(null);
                } else if (/^\d*\.?\d*$/.test(value)) {
                  // 允许输入数字和小数点（包括输入过程中的中间状态，如 "0."、"1." 等）
                  if (value !== '.' && !value.endsWith('.')) {
                    // 如果输入不是只有小数点或不是以小数点结尾，则更新数值状态
                    // 输入的是厘米值，需要转换为米（除以100）存储
                    const num = Number(value);
                    if (!isNaN(num) && num >= 0) {
                      setChargingSpacing1(num / 100);
                    }
                  } else if (value.endsWith('.')) {
                    // 如果以小数点结尾（如 "0."），保留输入值，但使用去掉小数点后的数字
                    const numWithoutDot = Number(value.replace(/\.$/, ''));
                    if (!isNaN(numWithoutDot) && numWithoutDot >= 0) {
                      setChargingSpacing1(numWithoutDot / 100);
                    }
                  }
                }
              }}
              onBlur={() => {
                // 失去焦点时，清理无效的输入值
                if (chargingSpacing1Input === '.' || chargingSpacing1Input === '') {
                  setChargingSpacing1Input('');
                } else if (chargingSpacing1Input.endsWith('.')) {
                  // 如果以小数点结尾，保留去掉小数点后的值
                  setChargingSpacing1Input(chargingSpacing1Input.replace(/\.$/, ''));
                }
              }}
              // placeholder="留空使用默认规则"
              type="text"
              overrides={{
                Root: {
                  style: {
                    borderRadius: '4px',
                    border: '1px solid #ddd',
                    backgroundColor: '#fff',
                  }
                },
                Input: {
                  style: {
                    backgroundColor: '#fff',
                    borderRadius: '4px',
                    border: 'none',
                    fontSize: '13px',
                    padding: '6px 12px',
                    color: '#000000',
                    '::placeholder': {
                      color: '#999'
                    }
                  }
                }
              }}
            />
          </Block>
        )}
        
        {/* 周边孔2（下周边眼）的装药间隔设置 */}
        {chargingDiagramData.some(d => d.isBottom === 1) && (
          <Block $style={{ flex: '1', minWidth: '200px' }}>
            <Block $style={{ fontSize: '13px', color: '#666', marginBottom: '4px' }}>
              下周边眼装药间隔(cm):
            </Block>
            <Input
              value={chargingSpacing2Input || (chargingSpacing2 !== null ? (chargingSpacing2 * 100).toString() : '')}
              onChange={(e) => {
                const value = e.target.value;
                setChargingSpacing2Input(value); // 更新输入值，允许输入过程中的中间状态
                
                if (value === '') {
                  setChargingSpacing2(null);
                } else if (/^\d*\.?\d*$/.test(value)) {
                  // 允许输入数字和小数点（包括输入过程中的中间状态，如 "0."、"1." 等）
                  if (value !== '.' && !value.endsWith('.')) {
                    // 如果输入不是只有小数点或不是以小数点结尾，则更新数值状态
                    // 输入的是厘米值，需要转换为米（除以100）存储
                    const num = Number(value);
                    if (!isNaN(num) && num >= 0) {
                      setChargingSpacing2(num / 100);
                    }
                  } else if (value.endsWith('.')) {
                    // 如果以小数点结尾（如 "0."），保留输入值，但使用去掉小数点后的数字
                    const numWithoutDot = Number(value.replace(/\.$/, ''));
                    if (!isNaN(numWithoutDot) && numWithoutDot >= 0) {
                      setChargingSpacing2(numWithoutDot / 100);
                    }
                  }
                }
              }}
              onBlur={() => {
                // 失去焦点时，清理无效的输入值
                if (chargingSpacing2Input === '.' || chargingSpacing2Input === '') {
                  setChargingSpacing2Input('');
                } else if (chargingSpacing2Input.endsWith('.')) {
                  // 如果以小数点结尾，保留去掉小数点后的值
                  setChargingSpacing2Input(chargingSpacing2Input.replace(/\.$/, ''));
                }
              }}
              // placeholder="留空使用默认规则"
              type="text"
              overrides={{
                Root: {
                  style: {
                    borderRadius: '4px',
                    border: '1px solid #ddd',
                    backgroundColor: '#fff',
                  }
                },
                Input: {
                  style: {
                    backgroundColor: '#fff',
                    borderRadius: '4px',
                    border: 'none',
                    fontSize: '13px',
                    padding: '6px 12px',
                    color: '#000000',
                    '::placeholder': {
                      color: '#999'
                    }
                  }
                }
              }}
            />
          </Block>
        )}
      </Block>

      <div
        data-charging-diagram-root="true"
        style={{
          backgroundColor: "transparent",
          borderRadius: "8px",
          padding: 0,
          width: "100%",
          minWidth: "500px",   // 设置最小宽度，确保有足够空间
          maxWidth: "600px",  // 增加最大宽度，让炮孔显示更长
          pointerEvents: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0px",
            alignItems: "stretch",
          }}
        >
          {chargingDiagramData.map((data, index) => {
            const diagramLabel = data.isBottom === 0 ? "上周边眼" : "下周边眼";

          return (
            <div
              key={index}
              data-charging-diagram-item="true"
              data-diagram-label={diagramLabel}
              style={{
                width: "100%",
                padding: "2px 4px 6px 4px",
                borderRadius: "6px",
              }}
            >
              {/* 示意图容器 */}
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  borderRadius: "4px",
                }}
              >
                <ChargingDiagram
                  holeLength={data.holeLength}
                  positions={data.positions}
                  spacing={data.spacing}
                  leftover={data.leftover}
                  dosage={data.dosage}
                  label={diagramLabel}
                  onImageReady={handleImageReady(diagramLabel)}
                />
              </div>

              {/* 标题 */}
              <div
                style={{
                  marginTop: "2px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: "50px",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 500,
                    color: "#374151",
                  }}
                >
                  {diagramLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </Block>
)}



          {/* 饼图 */}
          <Block marginBottom="1rem">
            <Block
              $style={{
                fontSize: '16px',
                fontWeight: 'bold',
                marginBottom: '8px',
                color: '#000000',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span style={{
                width: '6px',
                height: '16px',
                backgroundColor: 'rgb(41, 49, 55)',
                borderRadius: '3px',
                display: 'inline-block'
              }}></span>
              不同炮孔类型的装药量及炮孔数量
            </Block>
            <div ref={chartRef} style={{ width: '100%', height: '280px'}}></div>
          </Block>          
        </Block>
      </Scrollable>

      {/* 右侧弹出起爆顺序图 */}
      <div
        style={{
          position: 'fixed',
          top: `${NAVBAR_HEIGHT}px`,
          left: `${SIDEBAR_WIDTH}px`,
          width: `calc(100% - ${SIDEBAR_WIDTH}px)`,
          height: `calc(100vh - ${NAVBAR_HEIGHT}px)`,
          background: 'rgba(255,255,255,0.15)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)', // Safari兼容性
          zIndex: 2000,
          boxShadow: '2px 0 20px rgba(0,0,0,0.1)',
          borderRight: '1px solid rgba(255,255,255,0.2)',
          borderLeft: '1px solid rgba(255,255,255,0.2)',
          transition: 'all 0.3s cubic-bezier(.4,0,.2,1)',
          display: 'flex',
          flexDirection: 'column',
          visibility: showOrderChart ? 'visible' : 'hidden',
          opacity: showOrderChart ? 1 : 0,
          clipPath: showOrderChart ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)'
        }}
      >
        {/* 起爆时序图内容 */}
        <div style={{ padding: "20px", height: "100%", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <h2 style={{ margin: 0 }}>起爆顺序图</h2>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <button 
                onClick={() => setNetworkOrderChart(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "20px",
                  cursor: "pointer",
                  color: "#666",
                  padding: "5px"
                }}
              >
                ×
              </button>
            </div>
          </div>
          {/* 起爆顺序图内容 - 使用 Three.js Canvas 渲染 */}
          <div 
            style={{ 
              flex: 1, 
              display: 'flex', 
              justifyContent: 'center', 
              alignItems: 'center', 
              overflow: 'hidden',
              background: 'rgba(255,255,255,0.3)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.4)',
              boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
              position: 'relative'
            }}
          >
            {networkData && networkData.length > 0 ? (
              <BlastSequenceCanvas 
                networkData={networkData} 
                tableData={tableData as any}
                rows={rows}
              />
            ) : (
              <div style={{ 
                color: '#666', 
                fontSize: '16px',
                textAlign: 'center'
              }}>
                <div style={{ marginBottom: '8px' }}>暂无起爆顺序数据</div>
                <div style={{ fontSize: '14px', color: '#999' }}>
                  请先完成起爆网络设计计算
                </div>
              </div>
            )}
          </div>

        </div>
      </div>
    </Block>  
  )
}

// ===== 装药结构示意图组件 =====
interface ChargingDiagramProps {
  holeLength: number;
  positions: Array<{ start: number; end: number }>;
  spacing: number;
  leftover: number;
  dosage?: number | null; // 装药量(kg)
  label?: string; // 装药结构图标签（如"上周边眼"、"下周边眼"）
  onImageReady?: (dataUrl: string, width: number, height: number) => void; // 图片准备好时的回调
}

const ChargingDiagram: React.FC<ChargingDiagramProps> = ({
  holeLength,
  positions,
  spacing,
  leftover,
  dosage,
  label,
  onImageReady,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const hasSavedRef = React.useRef<boolean>(false); // 🔧 修复：跟踪是否已保存，避免重复保存
  const lastDataUrlRef = React.useRef<string>(''); // 🔧 修复：保存上次的 dataUrl，用于比较是否真的变化了
  
  // 🔧 修复：使用 useRef 存储最新的 onImageReady 回调，避免依赖项变化导致重复执行
  const onImageReadyRef = React.useRef(onImageReady);
  React.useEffect(() => {
    onImageReadyRef.current = onImageReady;
  }, [onImageReady]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    // 🔧 修复：重置保存状态，当数据变化时重新保存
    hasSavedRef.current = false;
    lastDataUrlRef.current = '';

    canvas.setAttribute('data-charging-diagram-canvas', 'true');

    // ===== 全局样式参数 =====
    const CSS_HEIGHT = 90;          // 总高度（放大2.1倍）
    const PADDING_LEFT = 2;         // 左侧留出空间用于标注文字（"乳化炸药"、"堵塞段"）
    const PADDING_RIGHT = 74;        // 放大2.1倍
    const PADDING_TOP = 51;          // 放大2.1倍
    const PADDING_BOTTOM = 64;       // 放大2.1倍

    const SLOT_HEIGHT = 26;          // 灰槽高度
    const EXTRA_LENGTH = 0.05; // 大幅减少额外长度，让炮孔显示更长（字体大小不变）

    const ARROW_HEAD = 7;            // 箭头尺寸（放大1.5倍）
    const LABEL_GAP = 12;            // 文字与箭头之间距离（放大1.5倍）
    const GAP_ARROW_OFFSET = 36;     // "装药间隔 s"箭头距孔道下边距离（放大1.5倍）
    const CARTRIDGE_ARROW_OFFSET = 21; // "药卷长度 l"箭头距孔道上边距离（放大1.5倍）
    // =========================

    // HiDPI 设置 - 为导出使用更高分辨率（3倍，确保文档中清晰）
    const displayDpr = window.devicePixelRatio || 1; // 显示用的分辨率
    const exportDpr = 3; // 导出用的高分辨率（3倍，确保文档中清晰）
    const cssWidth = container.clientWidth;
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${CSS_HEIGHT}px`;
    // 使用更高的分辨率进行绘制，确保清晰度
    canvas.width = Math.floor(cssWidth * exportDpr);
    canvas.height = Math.floor(CSS_HEIGHT * exportDpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // 启用图片平滑，提高文字和线条的渲染质量
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.setTransform(exportDpr, 0, 0, exportDpr, 0, 0);

    const width = cssWidth;
    const height = CSS_HEIGHT;
    const availableWidth = width - PADDING_LEFT - PADDING_RIGHT;
    const scale = availableWidth / (holeLength + EXTRA_LENGTH);

    const slotY = Math.round(height / 2);
    // 反转：孔口在右边，孔底在左边
    const slotX = width - PADDING_RIGHT - holeLength * scale;
    const slotW = holeLength * scale;
    const slotH = SLOT_HEIGHT;

    // 格式化数字：如果是整数就不显示小数点
    const formatNumber = (num: number, decimals: number = 1): string => {
      const rounded = Number(num.toFixed(decimals));
      if (rounded % 1 === 0) {
        return rounded.toString();
      }
      return rounded.toFixed(decimals);
    };

    // 绘制函数
    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    };

    // 绘制带箭头的标注线（上方标注）
    const drawDimensionLine = (x1: number, x2: number, y: number, value: string, color: string = '#333') => {
      const ARROW_SIZE = 4;
      const LINE_OFFSET = 8; // 标注线距离元素的距离
      const midX = (x1 + x2) / 2;
      
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1;
      
      // 绘制水平线
      ctx.beginPath();
      ctx.moveTo(x1, y - LINE_OFFSET);
      ctx.lineTo(x2, y - LINE_OFFSET);
      ctx.stroke();
      
      // 绘制左箭头（向内）
      ctx.beginPath();
      ctx.moveTo(x1, y - LINE_OFFSET);
      ctx.lineTo(x1 + ARROW_SIZE, y - LINE_OFFSET - ARROW_SIZE * 0.6);
      ctx.lineTo(x1 + ARROW_SIZE, y - LINE_OFFSET + ARROW_SIZE * 0.6);
      ctx.closePath();
      ctx.fill();
      
      // 绘制右箭头（向内）
      ctx.beginPath();
      ctx.moveTo(x2, y - LINE_OFFSET);
      ctx.lineTo(x2 - ARROW_SIZE, y - LINE_OFFSET - ARROW_SIZE * 0.6);
      ctx.lineTo(x2 - ARROW_SIZE, y - LINE_OFFSET + ARROW_SIZE * 0.6);
      ctx.closePath();
      ctx.fill();
      
      // 绘制数值
      ctx.font = '9px system-ui, Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(value, midX, y - LINE_OFFSET - 2);
    };

    // 绘制带箭头的标注线（下方标注）
    const drawDimensionLineBottom = (x1: number, x2: number, y: number, value: string, offset: number = 5, color: string = '#333') => {
      const ARROW_SIZE = 3.5; // 增大箭头尺寸
      const LINE_OFFSET = offset; // 使用传入的偏移量，让不同标注分层显示
      const midX = (x1 + x2) / 2;
      
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1.2; // 增大线宽
      
      // 绘制水平线
      ctx.beginPath();
      ctx.moveTo(x1, y + LINE_OFFSET);
      ctx.lineTo(x2, y + LINE_OFFSET);
      ctx.stroke();
      
      // 绘制左箭头（向内）
      ctx.beginPath();
      ctx.moveTo(x1, y + LINE_OFFSET);
      ctx.lineTo(x1 + ARROW_SIZE, y + LINE_OFFSET - ARROW_SIZE * 0.6);
      ctx.lineTo(x1 + ARROW_SIZE, y + LINE_OFFSET + ARROW_SIZE * 0.6);
      ctx.closePath();
      ctx.fill();
      
      // 绘制右箭头（向内）
      ctx.beginPath();
      ctx.moveTo(x2, y + LINE_OFFSET);
      ctx.lineTo(x2 - ARROW_SIZE, y + LINE_OFFSET - ARROW_SIZE * 0.6);
      ctx.lineTo(x2 - ARROW_SIZE, y + LINE_OFFSET + ARROW_SIZE * 0.6);
      ctx.closePath();
      ctx.fill();
      
      // 绘制数值
      ctx.font = '9px system-ui, Arial'; // 增大字体
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(value, midX, y + LINE_OFFSET + 2); // 增大文字与线的距离
    };

    // 绘制带箭头的标注线（下方标注，箭头朝外）
    const drawDimensionLineBottomOutward = (x1: number, x2: number, y: number, value: string, offset: number = 5, color: string = '#333') => {
      const ARROW_SIZE = 3.5; // 箭头尺寸
      const LINE_OFFSET = offset; // 使用传入的偏移量
      const midX = (x1 + x2) / 2;
      
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1.2; // 线宽
      
      // 绘制水平线
      ctx.beginPath();
      ctx.moveTo(x1, y + LINE_OFFSET);
      ctx.lineTo(x2, y + LINE_OFFSET);
      ctx.stroke();
      
      // 绘制左箭头（朝外，指向左边）
      ctx.beginPath();
      ctx.moveTo(x1, y + LINE_OFFSET);
      ctx.lineTo(x1 - ARROW_SIZE, y + LINE_OFFSET - ARROW_SIZE * 0.6);
      ctx.lineTo(x1 - ARROW_SIZE, y + LINE_OFFSET + ARROW_SIZE * 0.6);
      ctx.closePath();
      ctx.fill();
      
      // 绘制右箭头（朝外，指向右边）
      ctx.beginPath();
      ctx.moveTo(x2, y + LINE_OFFSET);
      ctx.lineTo(x2 + ARROW_SIZE, y + LINE_OFFSET - ARROW_SIZE * 0.6);
      ctx.lineTo(x2 + ARROW_SIZE, y + LINE_OFFSET + ARROW_SIZE * 0.6);
      ctx.closePath();
      ctx.fill();
      
      // 绘制数值
      ctx.font = '9px system-ui, Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(value, midX, y + LINE_OFFSET + 2);
    };

    const drawDoubleArrow = (x1: number, x2: number, y: number, color = '#666') => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      // 线
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      // 左箭头
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x1 + ARROW_HEAD, y - ARROW_HEAD * 0.8);
      ctx.lineTo(x1 + ARROW_HEAD, y + ARROW_HEAD * 0.8);
      ctx.closePath();
      ctx.fill();
      // 右箭头
      ctx.beginPath();
      ctx.moveTo(x2, y);
      ctx.lineTo(x2 - ARROW_HEAD, y - ARROW_HEAD * 0.8);
      ctx.lineTo(x2 - ARROW_HEAD, y + ARROW_HEAD * 0.8);
      ctx.closePath();
      ctx.fill();
    };

    // 背景
    ctx.clearRect(0, 0, width, height);

    // 1) 灰槽孔道
    ctx.fillStyle = '#E8E8E8';
    ctx.strokeStyle = '#B8B8B8';
    ctx.lineWidth = 1.2;
    drawRoundedRect(slotX, slotY - slotH / 2, slotW, slotH, 3);
    ctx.fill();
    ctx.stroke();

    // 2) 蓝色药卷
    ctx.lineWidth = 1.0;
    const cartridgeHeight = slotH * 0.5; // 药卷高度
    const cartridgeLen = 0.10; // 药卷长度（m）
    
    // 🔧 修改：将挨在一起的药卷合并成组
    // 对 positions 进行分组，找出连续的药卷组（间隔 < 0.001 视为挨在一起）
    const cartridgeGroups: Array<{ start: number; end: number; indices: number[] }> = [];
    
    if (positions.length > 0) {
      let currentGroup = {
        start: positions[0].start,
        end: positions[0].end,
        indices: [0]
      };
      
      for (let i = 1; i < positions.length; i++) {
        const prevEnd = positions[i - 1].end;
        const currStart = positions[i].start;
        
        // 如果间隔很小（小于0.001），说明是挨在一起的，合并到当前组
        if (currStart - prevEnd < 0.001) {
          currentGroup.end = positions[i].end;
          currentGroup.indices.push(i);
        } else {
          // 遇到间隔，保存当前组，开始新组
          cartridgeGroups.push(currentGroup);
          currentGroup = {
            start: positions[i].start,
            end: positions[i].end,
            indices: [i]
          };
        }
      }
      
      // 保存最后一组
      cartridgeGroups.push(currentGroup);
    }
    
    // 找出孔底连续装药段的最后一组的索引（用于"乳化炸药"标注）
    // 孔底的药卷是挨在一起的，第一组就是孔底装药段
    const lastBottomCartridgeGroupIndex = 0; // 第一组就是孔底装药段
    
    // 🔧 修改：按组合并后的药卷绘制
    cartridgeGroups.forEach((group, groupIndex) => {
      // 反转坐标：从右边开始计算（孔口在右边，孔底在左边）
      const x = width - PADDING_RIGHT - group.end * scale;
      const w = Math.max(0, (group.end - group.start) * scale);
      const y = slotY + slotH / 2 - cartridgeHeight;
      ctx.fillStyle = '#4A90E2';
      ctx.strokeStyle = '#2E5C8A';
      // 贴着炮孔底部：slotY + slotH / 2 是炮孔底部，减去cartridgeHeight就是药卷的顶部
      // 使用普通矩形，不做圆角处理
      ctx.fillRect(x, y, w, cartridgeHeight);
      ctx.strokeRect(x, y, w, cartridgeHeight);
      
      // 在第一组（孔底的第一组）的中间添加电子雷管标注
      if (groupIndex === 0) {
        // 绘制一个小正方形作为电子雷管的视觉标识
        const detonatorSize = 4; // 正方形边长
        const detonatorX = x + w / 2 - detonatorSize / 2; // 药卷水平中心
        const detonatorY = y + cartridgeHeight / 2 - detonatorSize / 2; // 药卷垂直中心
        ctx.fillStyle = '#FF6B6B'; // 红色，用于区分
        ctx.strokeStyle = '#CC0000'; // 深红色边框
        ctx.lineWidth = 0.8;
        ctx.fillRect(detonatorX, detonatorY, detonatorSize, detonatorSize);
        ctx.strokeRect(detonatorX, detonatorY, detonatorSize, detonatorSize);
        
        // 添加"电子雷管"文字标注，放在炮孔上方
        ctx.fillStyle = '#333';
        ctx.font = '9px system-ui, Arial';
        ctx.textAlign = 'center'; // 居中对齐
        ctx.textBaseline = 'bottom'; // 底部对齐，文字在炮孔上方
        const textX = x + w / 2; // 药卷水平中心
        const slotTop = slotY - slotH / 2; // 炮孔顶部位置
        const textY = slotTop - 3; // 炮孔顶部上方3px
        ctx.fillText('电子雷管', textX, textY);
        
        // 绘制从电子雷管到孔口外的连线
        // 电子雷管的中心点
        const detonatorCenterX = x + w / 2;
        const detonatorCenterY = y + cartridgeHeight / 2;
        
        // 先垂直向上走一段距离
        const verticalOffset = 13; // 向上10px
        const verticalEndY = detonatorCenterY - verticalOffset;
        
        // 然后水平向左走到孔口外面
        // 孔口位置：slotX（左边），孔底在右边（slotX + slotW）
        // 电子雷管在孔底（右边），所以向左走到孔口外
        const holeMouthX = slotX; // 孔口x坐标（左边）
        const horizontalOffset = 10; // 孔口外10px
        const horizontalEndX = holeMouthX - horizontalOffset; // 孔口外一点（向左，因为孔口在左边）
        
        // 绘制连线
        ctx.strokeStyle = '#FF6B6B'; // 红色线条，与电子雷管颜色一致
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        // 从电子雷管中心开始
        ctx.moveTo(detonatorCenterX, detonatorCenterY);
        // 垂直向上
        ctx.lineTo(detonatorCenterX, verticalEndY);
        // 水平向左到孔口外
        ctx.lineTo(horizontalEndX, verticalEndY);
        ctx.stroke();
      }
      
      // 在孔底连续装药段的最后一组的左边添加"乳化炸药"文字标注
      if (groupIndex === lastBottomCartridgeGroupIndex) {
        ctx.fillStyle = '#333';
        ctx.font = '9px system-ui, Arial';
        ctx.textAlign = 'right'; // 右对齐，文字在药卷左侧
        ctx.textBaseline = 'middle'; // 垂直居中
        const textX = x - 5; // 与堵塞段标注相同的样式：左侧5px
        const textY = y + cartridgeHeight / 2; // 药卷垂直中心
        ctx.fillText('乳化炸药', textX, textY);
      }
      
      // 🔧 修改：标注合并后的整体长度（带箭头的标注线）- 显示为厘米，放在示意图下方（与其他标注同一行）
      const x1 = x;
      const x2 = x + w;
      const cartridgeLenCm = (group.end - group.start) * 100; // 转换为厘米，使用合并后的整体长度
      const cartridgeLenText = formatNumber(cartridgeLenCm, 1);
      drawDimensionLineBottom(x1, x2, slotY + slotH / 2, cartridgeLenText, 8);
    });

    // 🔧 修改：标注装药间距（带箭头的标注线）- 显示为厘米，放在示意图下方
    // 间距是组与组之间的间隔，不是单个药卷之间的间隔
    for (let i = 1; i < cartridgeGroups.length; i++) {
      const prevGroupEnd = cartridgeGroups[i - 1].end;
      const currGroupStart = cartridgeGroups[i].start;
      // 如果当前组的start大于前一组的end，说明有间隔
      if (currGroupStart > prevGroupEnd + 0.001) { // 0.001是浮点误差容限
        const spacingLen = currGroupStart - prevGroupEnd;
        const spacingLenCm = spacingLen * 100; // 转换为厘米
        // 计算间距在canvas上的位置
        const spacingStartX = width - PADDING_RIGHT - currGroupStart * scale;
        const spacingEndX = width - PADDING_RIGHT - prevGroupEnd * scale;
        const spacingText = formatNumber(spacingLenCm, 1);
        drawDimensionLineBottom(spacingEndX, spacingStartX, slotY + slotH / 2, spacingText, 8); // 与其他标注同一行
      }
    }

    // 3) 堵塞段（0.3m，从最左边一组药卷的最左边开始，使用不同颜色）
    // 坐标系统：右边是孔底，左边是孔口
    let totalCartridgeLength = 0;
    let totalSpacingLength = 0;
    let blockageLength = 0.3; // 固定30cm
    
    if (cartridgeGroups.length > 0) {
      // 1. 计算所有组合并后的总长度
      totalCartridgeLength = cartridgeGroups.reduce((sum, group) => {
        return sum + (group.end - group.start);
      }, 0);
      
      // 2. 计算所有组之间间隔的总长度
      // 遍历cartridgeGroups数组，找出有多少个间隔
      for (let i = 1; i < cartridgeGroups.length; i++) {
        const prevGroupEnd = cartridgeGroups[i - 1].end;
        const currGroupStart = cartridgeGroups[i].start;
        // 如果当前组的start大于前一组的end，说明有间隔
        if (currGroupStart > prevGroupEnd + 0.001) { // 0.001是浮点误差容限
          totalSpacingLength += (currGroupStart - prevGroupEnd);
        }
      }
      
      // 3. 找到最左边一组药卷的end位置（从孔底的距离）
      // end值最大的就是最左边的组（因为end是从孔底开始的距离，end越大距离孔底越远，越靠左）
      const leftmostEnd = Math.max(...cartridgeGroups.map(group => group.end));
      
      // 4. 计算堵塞段位置
      // 堵塞段的左端距离孔底 = leftmostEnd + 0.3
      let blockageLeftEnd = leftmostEnd + blockageLength;
      
      // 如果堵塞段计算出来的位置小于炮孔长度的一半，则将堵塞段放置于离孔底四分之三的长度
      if (blockageLeftEnd < holeLength / 2) {
        // 将堵塞段的左端设置为离孔底四分之三的长度
        blockageLeftEnd = holeLength * 0.75;
      }
      
      // 堵塞段的右端距离孔底 = blockageLeftEnd - blockageLength
      const blockageRightEnd = blockageLeftEnd - blockageLength;
      
      // 5. 在canvas上绘制：和药卷一样，从右边（孔底）开始计算
      // 药卷绘制：x = width - PADDING_RIGHT - end * scale（end是从孔底开始的距离）
      // 堵塞段的左端距离孔底 = blockageLeftEnd
      // 所以堵塞段的x坐标 = width - PADDING_RIGHT - blockageLeftEnd * scale
      const blockageX = width - PADDING_RIGHT - blockageLeftEnd * scale;
      const blockageW = blockageLength * scale;
      const blockageHeight = slotH * 0.5; // 堵塞段高度
      
      ctx.fillStyle = '#A67C52'; // 棕色
      ctx.strokeStyle = '#8B5A3C'; // 深棕色边框
      ctx.lineWidth = 1.0;
      // 贴着炮孔底部：slotY + slotH / 2 是炮孔底部，减去blockageHeight就是堵塞段的顶部
      // 使用普通矩形，不做圆角处理
      const blockageY = slotY + slotH / 2 - blockageHeight;
      ctx.fillRect(blockageX, blockageY, blockageW, blockageHeight);
      ctx.strokeRect(blockageX, blockageY, blockageW, blockageHeight);
      
      // 在堵塞段左侧添加"堵塞段"文字标注
      ctx.fillStyle = '#333';
      ctx.font = '10px system-ui, Arial';
      ctx.textAlign = 'right'; // 右对齐，文字在堵塞段左侧
      ctx.textBaseline = 'middle'; // 垂直居中
      const blockageTextX = blockageX - 5; // 堵塞段左侧5px
      const blockageTextY = blockageY + blockageHeight / 2; // 堵塞段垂直中心
      ctx.fillText('堵塞段', blockageTextX, blockageTextY);
      
      // 标注堵塞长度（带箭头的标注线）- 显示为厘米，放在示意图下方（与其他标注同一行）
      const blockageX1 = blockageX;
      const blockageX2 = blockageX + blockageW;
      const blockageLenCm = blockageLength * 100; // 转换为厘米
      const blockageText = formatNumber(blockageLenCm, 1);
      drawDimensionLineBottom(blockageX1, blockageX2, slotY + slotH / 2, blockageText, 8);
    }

    // 4) 底部总长度标注（带箭头）
    if (cartridgeGroups.length > 0) {
      // 找到最左边的位置（孔口）和最右边的位置（孔底）
      const leftmostX = width - PADDING_RIGHT - (totalCartridgeLength + totalSpacingLength + blockageLength) * scale; // 孔口位置
      const rightmostX = width - PADDING_RIGHT; // 孔底位置
      const totalLength = totalCartridgeLength + totalSpacingLength + blockageLength;
      const totalLengthText = totalLength.toFixed(2);
      
      // 底部标注线在炮孔下方（单独一行，最外层）
      // drawDimensionLineBottom(leftmostX, rightmostX, slotY + slotH / 2, totalLengthText, 24);
    }

    // 5) 底部：孔深 L（箭头方向：从孔口到孔底，箭头朝外）
    const Lx1 = slotX + slotW; // 孔口（右边）
    const Lx2 = slotX; // 孔底（左边）
    const holeLengthCm = holeLength * 100; // 转换为厘米
    const holeLengthText = `${formatNumber(holeLengthCm, 1)} `;
    // 单独放在下面一行，箭头朝外
    drawDimensionLineBottomOutward(Lx1, Lx2, slotY + slotH / 2, holeLengthText, 20);

    // 装药量已在上方显示，canvas中不再显示
    // 药卷长度、装药间隔、堵塞长度已移到下方显示，不再在canvas上标注

    // 🔧 新增：绘制完成后，将 canvas 转换为 base64 并保存到 store
    // 使用 setTimeout 确保绘制完全完成
    // 🔧 修复：只在图片真正变化时才保存，避免重复保存
    // 🔧 修复：裁剪右侧空白区域，只保存有效内容
    if (onImageReadyRef.current && label && !hasSavedRef.current) {
      setTimeout(() => {
        try {
          // 🔧 修复：裁剪右侧空白区域，只保存有效内容
          // 计算实际内容区域：从左侧到孔底位置（包含标注）
          // 孔底在右边：width - PADDING_RIGHT
          // 左侧从0开始（包含所有左侧标注）
          // 右侧边界：孔底位置 + 一些边距（确保标注完整）
          const leftmostContentX = 0; // 从最左边开始，包含左侧标注
          const rightmostContentX = width - PADDING_RIGHT + 15; // 孔底位置 + 15px边距，确保孔底标注完整
          const contentWidth = Math.min(rightmostContentX, width); // 不超过canvas宽度
          const contentHeight = height;
          
          // 创建临时 canvas 用于裁剪
          const tempCanvas = document.createElement('canvas');
          const tempCtx = tempCanvas.getContext('2d');
          if (!tempCtx) {
            throw new Error('无法创建临时 canvas context');
          }
          
          // 设置裁剪后的尺寸（使用高分辨率，确保文档中清晰）
          const exportDpr = 3; // 与绘制时使用的分辨率一致
          tempCanvas.width = Math.floor(contentWidth * exportDpr);
          tempCanvas.height = Math.floor(contentHeight * exportDpr);
          // 启用图片平滑，提高渲染质量
          tempCtx.imageSmoothingEnabled = true;
          tempCtx.imageSmoothingQuality = 'high';
          tempCtx.setTransform(1, 0, 0, 1, 0, 0); // 临时canvas不需要缩放，直接使用高分辨率
          
          // 从原 canvas 复制有效内容区域（原canvas已经是高分辨率）
          tempCtx.drawImage(
            canvas,
            Math.floor(leftmostContentX * exportDpr), 0, // 源 x, y（原canvas使用exportDpr）
            Math.floor(contentWidth * exportDpr), Math.floor(contentHeight * exportDpr), // 源宽高
            0, 0, // 目标 x, y
            tempCanvas.width, tempCanvas.height // 目标宽高（使用完整高分辨率）
          );
          
          // 导出为高质量 PNG（PNG 格式无损，适合文档使用）
          const dataUrl = tempCanvas.toDataURL('image/png');
          if (dataUrl && dataUrl !== 'data:,' && dataUrl !== lastDataUrlRef.current) {
            // 只有当图片内容真正变化时才保存
            lastDataUrlRef.current = dataUrl;
            if (onImageReadyRef.current) {
              // 使用裁剪后的高分辨率尺寸
              onImageReadyRef.current(dataUrl, tempCanvas.width, tempCanvas.height);
              console.log(`[ChargingDiagram] ✅ 装药结构图已保存（高分辨率，已裁剪）: ${label} (${tempCanvas.width}x${tempCanvas.height}, ${exportDpr}x)`);
              hasSavedRef.current = true;
            }
          }
        } catch (error) {
          console.error(`[ChargingDiagram] ❌ 保存装药结构图失败 (${label}):`, error);
        }
      }, 100); // 延迟100ms确保绘制完成
    }
  }, [holeLength, positions, spacing, leftover, dosage, label]); // 🔧 修复：移除 onImageReady 依赖，使用 useRef 存储

  return (
    <div ref={containerRef} style={{ width: '100%' }}>
      <canvas ref={canvasRef} />
    </div>
  );
};

// ===== 起爆顺序图 Canvas 组件 =====
interface BlastSequenceCanvasProps {
  networkData: NetworkCalculationResponse[];
  tableData: Array<{
    id: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    radius: number;
    contourType?: "拱墙" | "底板" | "临空";
  }>;
  rows: BlastHoleParams[]; // 🔧 添加rows参数
}

const BlastSequenceCanvas: React.FC<BlastSequenceCanvasProps> = ({ networkData, tableData, rows }) => {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const [selectedHoleId, setSelectedHoleId] = useState<number | null>(null);

  useEffect(() => {
    if (!canvasContainerRef.current) return;

    // 清理旧的渲染器
    if (rendererRef.current) {
      try {
        if (sceneRef.current) {
          sceneRef.current.traverse((object) => {
            if (object instanceof THREE.Mesh) {
              if (object.geometry) object.geometry.dispose();
              if (object.material) {
                if (Array.isArray(object.material)) {
                  object.material.forEach(mat => mat.dispose());
                } else {
                  object.material.dispose();
                }
              }
            }
          });
          sceneRef.current.clear();
        }
        if (controlsRef.current) {
          controlsRef.current.dispose();
        }
        rendererRef.current.dispose();
        if (rendererRef.current.domElement && canvasContainerRef.current?.contains(rendererRef.current.domElement)) {
          canvasContainerRef.current.removeChild(rendererRef.current.domElement);
        }
      } catch (error) {
        console.warn('清理旧渲染器时出错:', error);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    }

    // 创建场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f2f6);
    sceneRef.current = scene;

    // 创建相机
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 0, 20);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // 创建渲染器
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: false,
        powerPreference: "high-performance",
        failIfMajorPerformanceCaveat: false
      });
      renderer.setPixelRatio(window.devicePixelRatio);
      rendererRef.current = renderer;
    } catch (error) {
      console.error('创建 WebGL 渲染器失败:', error);
      return;
    }

    // 添加光源
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);
    const mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
    mainLight.position.set(3, 8, 5);
    scene.add(mainLight);

    // 创建轨道控制器
    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableRotate = false; // 禁用旋转以保持2D视角
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.minDistance = 5;
    controls.maxDistance = 50;
    controls.mouseButtons = {
      LEFT: null as any,
      MIDDLE: 2,
      RIGHT: 1
    };

    // 计算轮廓线中心偏移
    let outlineCenter = new THREE.Vector3(0, 0, 0);
    let outlineSize = new THREE.Vector3(0, 0, 0);

    // 绘制轮廓线
    if (tableData && tableData.length > 0) {
      const shape = new THREE.Shape();
      shape.moveTo(tableData[0].x1, tableData[0].y1);

      tableData.forEach((segment) => {
        const { x1, y1, x2, y2, radius } = segment;
        if (radius === 0) {
          shape.lineTo(x2, y2);
        } else {
          const arcParams = calculateArcParams(x1, y1, x2, y2, radius);
          if (!arcParams) {
            shape.lineTo(x2, y2);
            return;
          }
          shape.absarc(
            arcParams.centerX,
            arcParams.centerY,
            Math.abs(radius),
            arcParams.startAngle,
            arcParams.endAngle,
            radius >= 0
          );
        }
      });

      const extrudeSettings = {
        steps: 2,
        depth: 0.001,
        bevelEnabled: false
      };

      const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      const material = new THREE.MeshPhongMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geometry, material);

      const box = new THREE.Box3().setFromObject(mesh);
      outlineCenter = box.getCenter(new THREE.Vector3());
      outlineSize = box.getSize(new THREE.Vector3());

      mesh.position.sub(outlineCenter);
      scene.add(mesh);

      // 🔧 隐藏轮廓线（不绘制轮廓线到场景中）
      // renderOutline(scene, tableData as any, null, outlineCenter);

      // 调整相机位置以适应轮廓线
      const maxDim = Math.max(outlineSize.x, outlineSize.y);
      const fov = camera.fov * (Math.PI / 180);
      const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2);
      camera.position.set(0, 0, cameraDistance * 1.2);
      camera.lookAt(0, 0, 0);
      controls.target.set(0, 0, 0);
    }

    // 🎯 生成起爆顺序的颜色映射（使用HSL色相环，确保颜色区分度）
    const uniqueSequences = Array.from(new Set(networkData.map(h => h.Firing_sequence))).sort((a, b) => a - b);
    const sequenceColorMap = new Map<number, number>();
    uniqueSequences.forEach((seq, index) => {
      // 使用HSL色相环生成不同颜色，色相间隔360度除以序号数量
      const hue = (index * 360) / uniqueSequences.length;
      const saturation = 70; // 饱和度70%
      const lightness = 50; // 亮度50%
      // HSL转RGB
      const rgb = hslToRgb(hue / 360, saturation / 100, lightness / 100);
      const color = (rgb.r << 16) | (rgb.g << 8) | rgb.b;
      sequenceColorMap.set(seq, color);
    });

    // HSL转RGB函数
    function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
      let r, g, b;
      if (s === 0) {
        r = g = b = l;
      } else {
        const hue2rgb = (p: number, q: number, t: number) => {
          if (t < 0) t += 1;
          if (t > 1) t -= 1;
          if (t < 1 / 6) return p + (q - p) * 6 * t;
          if (t < 1 / 2) return q;
          if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
          return p;
        };
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
      }
      return {
        r: Math.round(r * 255),
        g: Math.round(g * 255),
        b: Math.round(b * 255)
      };
    }

    // 🎯 绘制同一时序炮孔的连线之前，先绘制y轴虚线
    // 计算隧道中心y坐标（使用轮廓线中心）
    const tunnelCenterY = outlineCenter.y;
    
    // 🎯 绘制y轴虚线（隧道中心线）
    if (tableData && tableData.length > 0) {
      // 计算y轴虚线的长度（根据轮廓线范围）
      const yAxisLength = outlineSize.y * 1.2; // 稍微超出轮廓线范围
      const yAxisGeometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -yAxisLength / 2, 0.02),
        new THREE.Vector3(0, yAxisLength / 2, 0.02)
      ]);
      const yAxisMaterial = new THREE.LineDashedMaterial({
        color: 0x000000,
        linewidth: 1,
        dashSize: 0.3,
        gapSize: 0.2
      });
      const yAxisLine = new THREE.Line(yAxisGeometry, yAxisMaterial);
      yAxisLine.computeLineDistances(); // 必须调用以显示虚线效果
      scene.add(yAxisLine);
    }

    // 存储炮孔引用
    const holeMap = new Map<number, THREE.Mesh>();

    // 🎯 按起爆时间分组炮孔（用于连线）
    const timeGroupMap = new Map<number, NetworkCalculationResponse[]>();
    networkData.forEach((hole) => {
      if (!timeGroupMap.has(hole.Time)) {
        timeGroupMap.set(hole.Time, []);
      }
      timeGroupMap.get(hole.Time)!.push(hole);
    });

    // 🎯 绘制同一时序炮孔的连线
    // 判断炮孔是否在周边（距离轮廓线边缘较近）
    const isPeripheralHole = (hole: NetworkCalculationResponse) => {
      // 计算炮孔到轮廓中心的距离
      const dx = hole.X1 - outlineCenter.x;
      const dy = hole.Y1 - outlineCenter.y;
      const distanceFromCenter = Math.sqrt(dx * dx + dy * dy);
      // 如果距离中心较远，认为是周边炮孔
      const threshold = Math.min(outlineSize.x, outlineSize.y) * 0.35; // 阈值
      return distanceFromCenter > threshold;
    };

    // 🔧 检测两条线段是否相交
    const doSegmentsIntersect = (
      seg1: { p1: { x: number; y: number }; p2: { x: number; y: number } },
      seg2: { p1: { x: number; y: number }; p2: { x: number; y: number } }
    ): boolean => {
      const { p1: a, p2: b } = seg1;
      const { p1: c, p2: d } = seg2;
      
      // 计算向量叉积
      const ccw = (p1: { x: number; y: number }, p2: { x: number; y: number }, p3: { x: number; y: number }) => {
        return (p3.y - p1.y) * (p2.x - p1.x) - (p2.y - p1.y) * (p3.x - p1.x);
      };
      
      const ccw1 = ccw(a, b, c);
      const ccw2 = ccw(a, b, d);
      const ccw3 = ccw(c, d, a);
      const ccw4 = ccw(c, d, b);
      
      // 如果两条线段相交，则c和d应在ab两侧，同时a和b应在cd两侧
      return ccw1 * ccw2 < 0 && ccw3 * ccw4 < 0;
    };
    
    // 🔧 检测某条连线是否穿过竖直型封闭区域
    const doesLineCrossVerticalBoundary = (
      h1: NetworkCalculationResponse,
      h2: NetworkCalculationResponse,
      debugInfo?: { time: number; index: number; total: number }
    ): boolean => {
      if (verticalBoundarySegments.length === 0) {
        return false; // 没有竖直型区域，不需要检测
      }
      
      const line = {
        p1: { x: h1.X1, y: h1.Y1 },
        p2: { x: h2.X1, y: h2.Y1 }
      };
      
      // 检测是否与任何一条边界线段相交
      for (let i = 0; i < verticalBoundarySegments.length; i++) {
        const boundary = verticalBoundarySegments[i];
        if (doSegmentsIntersect(line, boundary)) {
          return true;
        }
      }
      
      return false;
    };
    
    // 计算极角（用于顺时针排序）
    const getPolarAngle = (hole: NetworkCalculationResponse) => {
      const dx = hole.X1 - outlineCenter.x;
      const dy = hole.Y1 - outlineCenter.y;
      let angle = -Math.atan2(dy, dx);
      // 调整起点为左下角（-135度）
      angle = angle - (-3 * Math.PI / 4);
      if (angle < 0) angle += 2 * Math.PI;
      return angle;
    };
    
    // 🔧 检测线段是否穿过y轴（tunnelCenterY）
    const crossesYAxis = (h1: NetworkCalculationResponse, h2: NetworkCalculationResponse) => {
      // 如果两个炮孔在y轴两侧，则连线穿过y轴
      return (h1.Y1 < tunnelCenterY && h2.Y1 >= tunnelCenterY) || (h1.Y1 >= tunnelCenterY && h2.Y1 < tunnelCenterY);
    };
    
    // 🎯 用于存储每个连接段的第一个炮孔（用于高亮显示）
    const firstHolesSet = new Set<number>();
    
    // 🎯 用于收集所有竖直型段的边界点（全局级别）
    // 结构：{ hole: 炮孔对象, firingTime: 起爆时间, isFirst: 是否为首点 }
    const allVerticalBoundaryPoints: Array<{
      hole: NetworkCalculationResponse;
      firingTime: number;
      isFirst: boolean;
    }> = [];
    
    // 🎯 用于存储竖直型封闭区域的边界线段（用于后续交叉检测）
    const verticalBoundarySegments: Array<{
      p1: { x: number; y: number };
      p2: { x: number; y: number };
    }> = [];
    
    // 🔧 判断是否为竖直线连接型
    const isVerticalLineType = (holeList: NetworkCalculationResponse[]) => {
      if (holeList.length < 2) {
        return false;
      }
      
      // 🎯 步骤1：对整个起爆段按极角顺时针排序
      const sortedHoles = [...holeList].sort((a, b) => getPolarAngle(a) - getPolarAngle(b));
      
      // 🎯 步骤2：特殊情况 - 只有2个点
      if (sortedHoles.length === 2) {
        return Math.abs(sortedHoles[0].X1 - sortedHoles[1].X1) < 0.1;
      }
      
      // 🎯 步骤3：统计不同x值组的数量（而不是跳变次数）
      // 收集所有不同的x值组（容差0.1）
      const xGroups = new Set<number>();
      sortedHoles.forEach(h => {
        // 查找是否已存在相近的x值
        let found = false;
        for (const existingX of xGroups) {
          if (Math.abs(h.X1 - existingX) < 0.1) {
            found = true;
            break;
          }
        }
        if (!found) {
          xGroups.add(h.X1);
        }
      });
      
      const xGroupCount = xGroups.size;
    
      // 🎯 判定规则：
      // xGroupCount = 1: 单侧竖直线 → 竖直型
      // xGroupCount = 2: 左右两侧竖直线 → 竖直型
      // xGroupCount > 2: 环绕型 → 正常型
      return xGroupCount <= 2;
    };
    
    // 🎯 第一次遍历：收集所有竖直型段的边界点并绘制竖直线
    timeGroupMap.forEach((holes, time) => {
      if (holes.length < 2) {
        return;
      }

      // 🎯 先获取该起爆段的炮孔类型，判断是否为辅助孔
      const firingSeq = holes[0].Firing_sequence;
      const holeTypeFromTable = rows.find(r => r.order === firingSeq)?.category || '';
      const isAuxiliaryHoleSegment = holeTypeFromTable.includes('辅助孔');
      
      // 🎯 辅助孔不进入竖直型判断，直接视为正常型
      const isVertical = isAuxiliaryHoleSegment ? false : isVerticalLineType(holes);

      if (isVertical) {
        // ========== 竖直线连接型 ==========
        const leftHoles = holes.filter(h => h.X1 < 0);
        const rightHoles = holes.filter(h => h.X1 >= 0);
        
        const groupByAbsX = (holeList: NetworkCalculationResponse[]) => {
          const groups = new Map<number, NetworkCalculationResponse[]>();
          holeList.forEach(h => {
            const absX = Math.abs(h.X1);
            let found = false;
            for (const [x, group] of groups.entries()) {
              if (Math.abs(absX - x) < 0.1) {
                group.push(h);
                found = true;
                break;
              }
            }
            if (!found) {
              groups.set(absX, [h]);
            }
          });
          return groups;
        };
        
        const minY = Math.min(...holes.map(h => h.Y1));
        const minYHoles = holes.filter(h => Math.abs(h.Y1 - minY) < 0.01);
        minYHoles.forEach(h => {
          firstHolesSet.add(h.Serial_num);
        });
        
        // 左侧炮孔分组并连接
        const leftGroups = groupByAbsX(leftHoles);
        leftGroups.forEach((group) => {
          if (group.length >= 2) {
            const sorted = group.sort((a, b) => a.Y1 - b.Y1);
            
            allVerticalBoundaryPoints.push({
              hole: sorted[0],
              firingTime: time,
              isFirst: true
            });
            allVerticalBoundaryPoints.push({
              hole: sorted[sorted.length - 1],
              firingTime: time,
              isFirst: false
            });
            
            for (let i = 0; i < sorted.length - 1; i++) {
              const h1 = sorted[i];
              const h2 = sorted[i + 1];
              
              // 🔧 计算连线的起点和终点，确保不穿过炮孔圆环
              const RING_OUTER_RADIUS = 0.13;
              const EXTRA_GAP = 0.02;
              const totalGap = RING_OUTER_RADIUS + EXTRA_GAP;
              
              const dx = h2.X1 - h1.X1;
              const dy = h2.Y1 - h1.Y1;
              const distance = Math.sqrt(dx * dx + dy * dy);
              const unitX = dx / distance;
              const unitY = dy / distance;
              
              const lineStart = new THREE.Vector3(
                h1.X1 - outlineCenter.x + unitX * totalGap,
                h1.Y1 - outlineCenter.y + unitY * totalGap,
                0.05
              );
              const lineEnd = new THREE.Vector3(
                h2.X1 - outlineCenter.x - unitX * totalGap,
                h2.Y1 - outlineCenter.y - unitY * totalGap,
                0.05
              );
              
              const lineGeometry = new THREE.BufferGeometry().setFromPoints([lineStart, lineEnd]);
              const lineMaterial = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 1 });
              const line = new THREE.Line(lineGeometry, lineMaterial);
              scene.add(line);
            }
          }
        });
        
        // 右侧炮孔分组并连接
        const rightGroups = groupByAbsX(rightHoles);
        rightGroups.forEach((group) => {
          if (group.length >= 2) {
            const sorted = group.sort((a, b) => a.Y1 - b.Y1);
            
            allVerticalBoundaryPoints.push({
              hole: sorted[0],
              firingTime: time,
              isFirst: true
            });
            allVerticalBoundaryPoints.push({
              hole: sorted[sorted.length - 1],
              firingTime: time,
              isFirst: false
            });
            
            for (let i = 0; i < sorted.length - 1; i++) {
              const h1 = sorted[i];
              const h2 = sorted[i + 1];
              
              // 🔧 计算连线的起点和终点，确保不穿过炮孔圆环
              const RING_OUTER_RADIUS = 0.13;
              const EXTRA_GAP = 0.02;
              const totalGap = RING_OUTER_RADIUS + EXTRA_GAP;
              
              const dx = h2.X1 - h1.X1;
              const dy = h2.Y1 - h1.Y1;
              const distance = Math.sqrt(dx * dx + dy * dy);
              const unitX = dx / distance;
              const unitY = dy / distance;
              
              const lineStart = new THREE.Vector3(
                h1.X1 - outlineCenter.x + unitX * totalGap,
                h1.Y1 - outlineCenter.y + unitY * totalGap,
                0.05
              );
              const lineEnd = new THREE.Vector3(
                h2.X1 - outlineCenter.x - unitX * totalGap,
                h2.Y1 - outlineCenter.y - unitY * totalGap,
                0.05
              );
              
              const lineGeometry = new THREE.BufferGeometry().setFromPoints([lineStart, lineEnd]);
              const lineMaterial = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 1 });
              const line = new THREE.Line(lineGeometry, lineMaterial);
              scene.add(line);
            }
          }
        });
      }
    });
    
    // 🎯 绘制所有竖直型段的整体封闭区域（黑色虚线）
    if (allVerticalBoundaryPoints.length >= 3) {
      
      const leftFirstPoints = allVerticalBoundaryPoints
        .filter(p => p.hole.X1 < 0 && p.isFirst)
        .sort((a, b) => b.firingTime - a.firingTime);
      
      const leftLastPoints = allVerticalBoundaryPoints
        .filter(p => p.hole.X1 < 0 && !p.isFirst)
        .sort((a, b) => b.firingTime - a.firingTime);
      
      const rightFirstPoints = allVerticalBoundaryPoints
        .filter(p => p.hole.X1 >= 0 && p.isFirst)
        .sort((a, b) => a.firingTime - b.firingTime);
      
      const rightLastPoints = allVerticalBoundaryPoints
        .filter(p => p.hole.X1 >= 0 && !p.isFirst)
        .sort((a, b) => a.firingTime - b.firingTime);
      
      const sortedBoundary = [
        ...leftFirstPoints,
        ...rightFirstPoints,
        ...rightLastPoints.reverse(),
        ...leftLastPoints.reverse()
      ];
      
      for (let i = 0; i < sortedBoundary.length; i++) {
        const p1 = sortedBoundary[i];
        const p2 = sortedBoundary[(i + 1) % sortedBoundary.length];
        
        // 🔧 保存边界线段（用于交叉检测）
        verticalBoundarySegments.push({
          p1: { x: p1.hole.X1, y: p1.hole.Y1 },
          p2: { x: p2.hole.X1, y: p2.hole.Y1 }
        });
      }
    } else {
    }
    
    // 🎯 第二次遍历：处理正常型段的连线（带交叉检测）
    const maxFiringTime = Math.max(...Array.from(timeGroupMap.keys()));
    
    timeGroupMap.forEach((holes, time) => {
      if (holes.length < 2) return;
      
      // 🎯 先获取该起爆段的炮孔类型，判断是否为辅助孔
      const firingSeq2 = holes[0].Firing_sequence;
      const holeTypeFromTable2 = rows.find(r => r.order === firingSeq2)?.category || '';
      const isAuxiliaryHoleSegment2 = holeTypeFromTable2.includes('辅助孔');
      
      // 🎯 辅助孔不进入竖直型判断，直接视为正常型
      const isVertical = isAuxiliaryHoleSegment2 ? false : isVerticalLineType(holes);
      
      // 只处理正常型段
      if (!isVertical) {
        // ========== 正常连接型（闭合连接）==========
        // 🎯 找到 y + x 值最小的点作为起点
        let minSumHole = holes[0];
        let minSum = holes[0].Y1 + holes[0].X1;
        holes.forEach(h => {
          const sum = h.Y1 + h.X1;
          if (sum < minSum) {
            minSum = sum;
            minSumHole = h;
          }
        });
        firstHolesSet.add(minSumHole.Serial_num);
        
        // 🔧 判断是否为最后一个起爆段（下半弧，需要逆时针排序）
        const isLastSegment = time === maxFiringTime;
        
        // 🎯 按极角排序：最后一个起爆段逆时针，其他顺时针
        const sortedHoles = isLastSegment 
          ? [...holes].sort((a, b) => getPolarAngle(b) - getPolarAngle(a))  // 逆时针
          : [...holes].sort((a, b) => getPolarAngle(a) - getPolarAngle(b)); // 顺时针
        
        // 🔧 找到起点在排序后数组中的位置
        const startIndex = sortedHoles.findIndex(h => h.Serial_num === minSumHole.Serial_num);
        
        // 🎯 从起爆顺序参数表中获取该起爆段的炮孔类型
        const firingSeq = holes[0].Firing_sequence; // 获取该段的起爆顺序
        const holeTypeFromTable = rows.find(r => r.order === firingSeq)?.category || '';
        
        // 🎯 判断该起爆段是否为辅助孔（检查炮孔类型中是否包含“辅助孔”）
        const isAuxiliaryHoleSegment = holeTypeFromTable.includes('辅助孔');
                
        // 🎯 判断所有炮孔的y值是否同号（全为正或全为负，忽略y=0）
        const nonZeroYHoles = sortedHoles.filter(h => h.Y1 !== 0);
        const allPositiveY = nonZeroYHoles.length > 0 && nonZeroYHoles.every(h => h.Y1 > 0);
        const allNegativeY = nonZeroYHoles.length > 0 && nonZeroYHoles.every(h => h.Y1 < 0);
        const allSameSignY = allPositiveY || allNegativeY;
                
        // 🔧 新逻辑：辅助孔 + 总孔数≥5 + y值不同号 → 闭合；否则不闭合
        const shouldClose = isAuxiliaryHoleSegment && sortedHoles.length >= 5 && !allSameSignY;
        
        // 🔧 计算循环次数
        const loopCount = shouldClose ? sortedHoles.length : sortedHoles.length - 1;
        
        // 🔧 从起点开始循环连接（使用startIndex作为起始索引）
        for (let i = 0; i < loopCount; i++) {
          const currentIndex = (startIndex + i) % sortedHoles.length;
          const nextIndex = (startIndex + i + 1) % sortedHoles.length;
          const h1 = sortedHoles[currentIndex];
          const h2 = sortedHoles[nextIndex];
          
          // 🔧 检测是否穿过竖直型封闭区域
          const crossesBoundary = doesLineCrossVerticalBoundary(h1, h2, {
            time,
            index: i,
            total: sortedHoles.length
          });
          
          if (crossesBoundary) {
            // 🔧 如果是首尾连线被取消，记录警告
            if (i === loopCount - 1 && shouldClose) {
              console.warn(`   ⚠️ 起爆时间 ${time}ms: 辅助孔首尾连线 ${h1.Serial_num} → ${h2.Serial_num} 穿过竖直型区域，已取消`);
            }
            continue;
          }
          
          // 🔧 计算连线的起点和终点，确保不穿过炮孔圆环（外圈半径0.13）
          const RING_OUTER_RADIUS = 0.13; // 与炮孔圆环外圈半径一致
          const EXTRA_GAP = 0.02; // 额外间隙，确保连线不接触圆环
          const totalGap = RING_OUTER_RADIUS + EXTRA_GAP;
          
          // 计算从h1指向h2的方向向量
          const dx = h2.X1 - h1.X1;
          const dy = h2.Y1 - h1.Y1;
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          // 单位方向向量
          const unitX = dx / distance;
          const unitY = dy / distance;
          
          // 计算连线的实际起点和终点（从h1圆环边缘到h2圆环边缘）
          const lineStart = new THREE.Vector3(
            h1.X1 - outlineCenter.x + unitX * totalGap,
            h1.Y1 - outlineCenter.y + unitY * totalGap,
            0.05
          );
          const lineEnd = new THREE.Vector3(
            h2.X1 - outlineCenter.x - unitX * totalGap,
            h2.Y1 - outlineCenter.y - unitY * totalGap,
            0.05
          );
          
          const lineGeometry = new THREE.BufferGeometry().setFromPoints([lineStart, lineEnd]);
          const lineMaterial = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 1 });
          const line = new THREE.Line(lineGeometry, lineMaterial);
          scene.add(line);
        }
      }
    });

    // 用于存储每个起爆段与y轴/x轴的交点（用于标注）
    const normalSegmentIntersections: Array<{time: number, y: number}> = [];
    const verticalSegmentIntersections: Array<{time: number, x: number}> = [];
    
    // 🎯 用于存储每个起爆段最靠近斜线的炮孔对（用于橙色圆环标注）
    const closestHolePairs: Array<{hole1: NetworkCalculationResponse, hole2: NetworkCalculationResponse}> = [];
    
    // 🎯 用于存储竖直型起爆段的起点和第二个点
    const verticalHolePairs: Array<{hole1: NetworkCalculationResponse, hole2: NetworkCalculationResponse, time: number}> = [];
    
    // 🎯 用于存储橙色圆环标注的检测区域
    const orangeRingAnnotationRegions: Array<{
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    }> = [];
    
    // 🎯 用于存储被标注的炮孔序列号（正常型 + 竖直型）
    const annotatedHoleSerials = new Set<number>();
    
    // 🎯 用于存储"双炮孔起爆段的起点炮孔"序列号（这些炮孔需要显示序号和正常透明度）
    const twoHoleSegmentFirstHoles = new Set<number>();
    
    // 计算点到直线 y = -√3 * x 的距离
    const distanceToSlopeLine = (x: number, y: number): number => {
      // 直线方程：√3 * x + y = 0
      // 点到直线距离公式：d = |ax + by + c| / √(a² + b²)
      const a = Math.sqrt(3);
      const b = 1;
      const c = 0;
      return Math.abs(a * x + b * y + c) / Math.sqrt(a * a + b * b);
    };
    
    timeGroupMap.forEach((holes, time) => {
      // 🎯 特殊处理：单炮孔起爆段
      if (holes.length === 1) {
        const singleHole = holes[0];
        // 如果单炮孔在y轴正半轴区域（y > 0），使用其y坐标作为虚拟交点
        if (singleHole.Y1 > 0) {
          normalSegmentIntersections.push({ time, y: singleHole.Y1 });
        }
        return; // 单炮孔无需后续处理
      }
      
      if (holes.length < 2) return;
      
      // 🎯 先获取该起爆段的炮孔类型，判断是否为辅助孔
      const firingSeq = holes[0].Firing_sequence;
      const holeTypeFromTable = rows.find(r => r.order === firingSeq)?.category || '';
      const isAuxiliaryHoleSegment = holeTypeFromTable.includes('辅助孔');
      
      // 🎯 辅助孔不进入竖直型判断，直接视为正常型
      const isVertical = isAuxiliaryHoleSegment ? false : isVerticalLineType(holes);
      
      // 只处理正常型段
      if (!isVertical) {
        let intersectionY: number | null = null; // 记录该段与y轴的交点
        
        // 找到与y轴相交的炮孔（x坐标精确等于0，y > 0）
        holes.forEach(hole => {
          if (hole.X1 === 0 && hole.Y1 > 0) {
            // 记录交点
            if (!intersectionY) {
              intersectionY = hole.Y1;
            }
          }
        });
        
        // 检查连线是否与y轴相交
        // 重新获取排序后的炮孔顺序
        let minSumHole = holes[0];
        let minSum = holes[0].Y1 + holes[0].X1;
        holes.forEach(h => {
          const sum = h.Y1 + h.X1;
          if (sum < minSum) {
            minSum = sum;
            minSumHole = h;
          }
        });
        
        const isLastSegment = time === maxFiringTime;
        const sortedHoles = isLastSegment 
          ? [...holes].sort((a, b) => getPolarAngle(b) - getPolarAngle(a))
          : [...holes].sort((a, b) => getPolarAngle(a) - getPolarAngle(b));
        
        const startIndex = sortedHoles.findIndex(h => h.Serial_num === minSumHole.Serial_num);
        
        // 🎯 使用前面已声明的 isAuxiliaryHoleSegment
        const shouldClose = isAuxiliaryHoleSegment && sortedHoles.length >= 5;
        const loopCount = shouldClose ? sortedHoles.length : sortedHoles.length - 1;
        
        for (let i = 0; i < loopCount; i++) {
          const currentIndex = (startIndex + i) % sortedHoles.length;
          const nextIndex = (startIndex + i + 1) % sortedHoles.length;
          const h1 = sortedHoles[currentIndex];
          const h2 = sortedHoles[nextIndex];
                
          // 🔴 判断：如果h1或h2已经在y轴上，则不绘制连线交点（交点就是炮孔本身）
          const h1OnYAxis = h1.X1 === 0;
          const h2OnYAxis = h2.X1 === 0;
                
          // 如果任意一个炮孔在y轴上，跳过连线交点检测
          if (h1OnYAxis || h2OnYAxis) {
            continue;
          }
                
          // 检查连线是否跨越y轴（一个x > 0，一个x < 0）
          if ((h1.X1 < 0 && h2.X1 > 0) || (h1.X1 > 0 && h2.X1 < 0)) {
            // 计算交点：y = y1 + (0 - x1) * (y2 - y1) / (x2 - x1)
            const calcIntersectionY = h1.Y1 + (0 - h1.X1) * (h2.Y1 - h1.Y1) / (h2.X1 - h1.X1);
                  
            // 只显示y轴正半轴的交点
            if (calcIntersectionY > 0) {
              // 记录交点
              if (!intersectionY) {
                intersectionY = calcIntersectionY;
              }
            }
          }
        }
        
        // 🎯 如果仍未找到交点，尝试使用最靠近y轴的炮孔的y坐标（仅限y > 0的炮孔）
        if (intersectionY === null) {
          const positiveYHoles = holes.filter(h => h.Y1 > 0);
          if (positiveYHoles.length > 0) {
            // 找到x坐标绝对值最小的炮孔（最靠近y轴）
            const closestToYAxis = positiveYHoles.reduce((closest, h) => 
              Math.abs(h.X1) < Math.abs(closest.X1) ? h : closest
            );
            intersectionY = closestToYAxis.Y1;
          }
        }
              
        // 将该段的交点加入列表
        if (intersectionY !== null) {
          normalSegmentIntersections.push({ time, y: intersectionY });
        }
        
        // 🎯 查找该正常型起爆段最靠近斜线的炮孔对
        if (holes.length >= 2) {
          // 🎯 判断y值是否有正有负
          const hasPositiveY = holes.some(h => h.Y1 > 0);
          const hasNegativeY = holes.some(h => h.Y1 < 0);
          
          // 🎯 根据y值正负情况筛选炮孔
          let candidateHoles = holes;
          if (hasPositiveY && hasNegativeY) {
            // y值有正有负，只在y值为正的炮孔中寻找
            candidateHoles = holes.filter(h => h.Y1 > 0);
          } else if (hasNegativeY) {
            // 全部为负，在y值为负的炮孔中寻找
            candidateHoles = holes.filter(h => h.Y1 < 0);
          }
          // 否则全部为正，使用所有炮孔
          
          // 🎯 计算每个炮孔到斜线的距离，找出距离最小的两个炮孔
          if (candidateHoles.length >= 2) {
            const holesWithDistance = candidateHoles.map(h => ({
              hole: h,
              distance: distanceToSlopeLine(h.X1, h.Y1)
            }));
            
            // 按距离排序
            holesWithDistance.sort((a, b) => a.distance - b.distance);
            
            // 取距离最小的两个炮孔
            const hole1 = holesWithDistance[0].hole;
            const hole2 = holesWithDistance[1].hole;
            
            closestHolePairs.push({
              hole1: hole1,
              hole2: hole2
            });
            
            // 🎯 将被标注的炮孔序列号添加到Set中
            annotatedHoleSerials.add(hole1.Serial_num);
            annotatedHoleSerials.add(hole2.Serial_num);
            
            // 🎯 如果该起爆段只有2个炮孔，记录起点炮孔（hole1）
            if (holes.length === 2) {
              twoHoleSegmentFirstHoles.add(hole1.Serial_num);
            }
          }
        }
      }
      
      // 处理竖直型段
      if (isVertical) {
        let intersectionX: number | null = null; // 记录该段与x轴的交点
        
        holes.forEach(hole => {
          if (hole.Y1 === 0 && hole.X1 > 0) {
            // 记录交点
            if (!intersectionX) {
              intersectionX = hole.X1;
            }
          }
        });
        
        // 检查竖直线连线是否与x轴正半轴相交
        const rightHoles = holes.filter(h => h.X1 >= 0);
        const groupByAbsX = (holeList: NetworkCalculationResponse[]) => {
          const groups = new Map<number, NetworkCalculationResponse[]>();
          holeList.forEach(h => {
            const absX = Math.abs(h.X1);
            let found = false;
            for (const [x, group] of groups.entries()) {
              if (Math.abs(absX - x) < 0.1) {
                group.push(h);
                found = true;
                break;
              }
            }
            if (!found) {
              groups.set(absX, [h]);
            }
          });
          return groups;
        };
        
        const rightGroups = groupByAbsX(rightHoles);
        rightGroups.forEach((group) => {
          if (group.length >= 2) {
            const sorted = group.sort((a, b) => a.Y1 - b.Y1);
            for (let i = 0; i < sorted.length - 1; i++) {
              const h1 = sorted[i];
              const h2 = sorted[i + 1];
              const h1OnXAxis = h1.Y1 === 0;
              const h2OnXAxis = h2.Y1 === 0;
              if (h1OnXAxis || h2OnXAxis) {
                continue;
              }
              if ((h1.Y1 < 0 && h2.Y1 > 0) || (h1.Y1 > 0 && h2.Y1 < 0)) {
                const calcIntersectionX = h1.X1;
                if (calcIntersectionX > 0) {
                  // 记录交点
                  if (!intersectionX) {
                    intersectionX = calcIntersectionX;
                  }
                }
              }
            }
          }
        });
        
        // 将该段的交点加入列表
        if (intersectionX !== null) {
          verticalSegmentIntersections.push({ time, x: intersectionX });
        }
        
        // 🎯 查找该竖直型起爆段的起点和第二个点（只处理右侧x>0）
        if (holes.length >= 2) {
          // 只处理右侧炮孔（x > 0）
          const rightHoles = holes.filter(h => h.X1 > 0);
          
          if (rightHoles.length >= 2) {
            // 按y坐标排序（从下到上）
            const sortedByY = [...rightHoles].sort((a, b) => a.Y1 - b.Y1);
            
            const hole1 = sortedByY[0]; // 起点（最下方）
            const hole2 = sortedByY[1]; // 第二个点
            
            verticalHolePairs.push({
              hole1: hole1,
              hole2: hole2,
              time: time // 记录起爆时间，用于后续判断
            });
            
            // 🎯 将被标注的炮孔序列号添加到Set中
            annotatedHoleSerials.add(hole1.Serial_num);
            annotatedHoleSerials.add(hole2.Serial_num);
            
            // 🎯 如果该起爆段右侧只有2个炮孔，记录起点炮孔（hole1）
            if (rightHoles.length === 2) {
              twoHoleSegmentFirstHoles.add(hole1.Serial_num);
            }
          }
        }
      }
    });

    // 🎯 处理竖直型炮孔对：检测相邻起爆段间距，调整标注点
    // 按时间排序
    verticalHolePairs.sort((a, b) => a.time - b.time);
    
    for (let i = 0; i < verticalHolePairs.length; i++) {
      const currentPair = verticalHolePairs[i];
      
      if (i > 0) {
        const prevPair = verticalHolePairs[i - 1];
        
        // 计算当前起爆段与前一个起爆段的距离（使用起点的x坐标）
        const distance = Math.abs(currentPair.hole1.X1 - prevPair.hole1.X1);
        
        // 如果距离小于0.5，则改为尾点和尾点的前一个点
        if (distance < 0.5) {
          // 获取该起爆段的所有右侧炮孔
          const currentSegmentHoles = timeGroupMap.get(currentPair.time) || [];
          const rightHoles = currentSegmentHoles.filter(h => h.X1 > 0);
          
          if (rightHoles.length >= 2) {
            const sortedByY = [...rightHoles].sort((a, b) => a.Y1 - b.Y1);
            
            // 🎯 先移除旧的炮孔序列号
            annotatedHoleSerials.delete(currentPair.hole1.Serial_num);
            annotatedHoleSerials.delete(currentPair.hole2.Serial_num);
            
            // 改为尾点（最上方）和尾点的前一个点
            currentPair.hole1 = sortedByY[sortedByY.length - 1]; // 尾点
            currentPair.hole2 = sortedByY[sortedByY.length - 2]; // 尾点的前一个点
            
            // 🎯 添加新的炮孔序列号
            annotatedHoleSerials.add(currentPair.hole1.Serial_num);
            annotatedHoleSerials.add(currentPair.hole2.Serial_num);
          }
        }
      }
    }

    // 🎯 存储标注区域（用于检测炮孔是否在标注区域内）
    const annotationRegions: Array<{
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    }> = [];
    
    // 🎯 绘制距离标注的通用函数
    const drawDimensionAnnotation = (
      scene: THREE.Scene,
      point1: number,
      point2: number,
      center: THREE.Vector3,
      distance: number,
      isHorizontal: boolean, // true:水平标注(x轴), false:垂直标注(y轴)
      customLabelOffset?: number // 自定义标注线位置，如果未提供则使用默认值
    ) => {
      const ARROW_SIZE = 0.12;
      const ARROW_WIDTH = 0.06;
      const DEFAULT_LABEL_OFFSET = -0.2; // 默认标注线位置
      const TEXT_DISTANCE = 0.12; // 文字与标注线的距离（缩小）
      const color = 0x000000;
      
      // 使用自定义位置或默认位置
      const LABEL_OFFSET = customLabelOffset !== undefined ? customLabelOffset : DEFAULT_LABEL_OFFSET;
      
      if (isHorizontal) {
        // 水平标注（x轴下方）
        const x1 = point1;
        const x2 = point2;
        const labelY = LABEL_OFFSET;
        
        // 绘制标注线
        const dimLine = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(x1 - center.x, labelY - center.y, 0.06),
          new THREE.Vector3(x2 - center.x, labelY - center.y, 0.06)
        ]);
        const lineMaterial = new THREE.LineBasicMaterial({ color, linewidth: 1 });
        scene.add(new THREE.Line(dimLine, lineMaterial));
        
        // 绘制左箭头
        const arrowGeometry1 = new THREE.BufferGeometry();
        const vertices1 = new Float32Array([
          x1 - center.x, labelY - center.y, 0.06,
          x1 - center.x + ARROW_SIZE, labelY - center.y - ARROW_WIDTH * 0.5, 0.06,
          x1 - center.x + ARROW_SIZE, labelY - center.y + ARROW_WIDTH * 0.5, 0.06
        ]);
        arrowGeometry1.setAttribute('position', new THREE.BufferAttribute(vertices1, 3));
        const arrowMaterial = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
        scene.add(new THREE.Mesh(arrowGeometry1, arrowMaterial));
        
        // 绘制右箭头
        const arrowGeometry2 = new THREE.BufferGeometry();
        const vertices2 = new Float32Array([
          x2 - center.x, labelY - center.y, 0.06,
          x2 - center.x - ARROW_SIZE, labelY - center.y - ARROW_WIDTH * 0.5, 0.06,
          x2 - center.x - ARROW_SIZE, labelY - center.y + ARROW_WIDTH * 0.5, 0.06
        ]);
        arrowGeometry2.setAttribute('position', new THREE.BufferAttribute(vertices2, 3));
        scene.add(new THREE.Mesh(arrowGeometry2, arrowMaterial));
        
        // 绘制文字标签（水平显示）
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        canvas.width = 128;
        canvas.height = 128;
        
        context.fillStyle = '#000000';
        context.font = '300 42px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(distance.toFixed(2), 64, 64);
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 1.0 });
        const sprite = new THREE.Sprite(spriteMaterial);
        const midX = (x1 + x2) / 2;
        sprite.position.set(midX - center.x, labelY - TEXT_DISTANCE - center.y, 0.06);
        sprite.scale.set(0.6, 0.6, 1);
        scene.add(sprite);
        
        // 🎯 记录竖直型标注区域（水平标注线，上下扩展0.3）
        const REGION_EXPAND = 0.3;
        const region = {
          minX: Math.min(x1, x2),
          maxX: Math.max(x1, x2),
          minY: labelY - REGION_EXPAND,
          maxY: labelY + REGION_EXPAND
        };
        annotationRegions.push(region);
        
      } else {
        // 垂直标注（y轴左侧）
        const y1 = point1;
        const y2 = point2;
        const labelX = LABEL_OFFSET;
        
        // 绘制标注线
        const dimLine = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(labelX - center.x, y1 - center.y, 0.06),
          new THREE.Vector3(labelX - center.x, y2 - center.y, 0.06)
        ]);
        const lineMaterial = new THREE.LineBasicMaterial({ color, linewidth: 1 });
        scene.add(new THREE.Line(dimLine, lineMaterial));
        
        // 绘制上箭头
        const arrowGeometry1 = new THREE.BufferGeometry();
        const vertices1 = new Float32Array([
          labelX - center.x, y1 - center.y, 0.06,
          labelX - center.x - ARROW_WIDTH * 0.5, y1 - center.y + ARROW_SIZE, 0.06,
          labelX - center.x + ARROW_WIDTH * 0.5, y1 - center.y + ARROW_SIZE, 0.06
        ]);
        arrowGeometry1.setAttribute('position', new THREE.BufferAttribute(vertices1, 3));
        const arrowMaterial = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
        scene.add(new THREE.Mesh(arrowGeometry1, arrowMaterial));
        
        // 绘制下箭头
        const arrowGeometry2 = new THREE.BufferGeometry();
        const vertices2 = new Float32Array([
          labelX - center.x, y2 - center.y, 0.06,
          labelX - center.x - ARROW_WIDTH * 0.5, y2 - center.y - ARROW_SIZE, 0.06,
          labelX - center.x + ARROW_WIDTH * 0.5, y2 - center.y - ARROW_SIZE, 0.06
        ]);
        arrowGeometry2.setAttribute('position', new THREE.BufferAttribute(vertices2, 3));
        scene.add(new THREE.Mesh(arrowGeometry2, arrowMaterial));
        
        // 绘制文字标签（垂直显示）
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        canvas.width = 128;
        canvas.height = 128;
        
        context.save();
        context.translate(64, 64);
        context.rotate(-Math.PI / 2);
        context.fillStyle = '#000000';
        context.font = '300 42px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(distance.toFixed(2), 0, 0);
        context.restore();
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 1.0 });
        const sprite = new THREE.Sprite(spriteMaterial);
        const midY = (y1 + y2) / 2;
        sprite.position.set(labelX - TEXT_DISTANCE - center.x, midY - center.y, 0.06);
        sprite.scale.set(0.6, 0.6, 1);
        scene.add(sprite);
        
        // 🎯 记录正常型标注区域（垂直标注线，左右扩展0.3）
        const REGION_EXPAND = 0.3;
        const region = {
          minX: labelX - REGION_EXPAND,
          maxX: labelX + REGION_EXPAND,
          minY: Math.min(y1, y2),
          maxY: Math.max(y1, y2)
        };
        annotationRegions.push(region);
        
        // 🎯 绘制正常型标注两端的水平指示线（与标注线垂直）
        // 从标注点（y轴上，x=0）延伸到箭头顶点（标注线位置）
        const indicatorStartX = 0; // 从y轴（x=0）开始
        const indicatorEndX = labelX; // 到箭头顶点（标注线位置 x=-0.2）
        
        // 绘制上端指示线（水平）
        const topIndicatorGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(indicatorStartX - center.x, y1 - center.y, 0.06),
          new THREE.Vector3(indicatorEndX - center.x, y1 - center.y, 0.06)
        ]);
        const indicatorMaterial = new THREE.LineBasicMaterial({ color, linewidth: 1 });
        scene.add(new THREE.Line(topIndicatorGeometry, indicatorMaterial));
        
        // 绘制下端指示线（水平）
        const bottomIndicatorGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(indicatorStartX - center.x, y2 - center.y, 0.06),
          new THREE.Vector3(indicatorEndX - center.x, y2 - center.y, 0.06)
        ]);
        scene.add(new THREE.Line(bottomIndicatorGeometry, indicatorMaterial));
      }
    };

    // 🎯 绘制正常型相邻起爆段之间的距离标注（y轴左侧）
    normalSegmentIntersections.sort((a, b) => a.time - b.time);
    for (let i = 0; i < normalSegmentIntersections.length - 1; i++) {
      const seg1 = normalSegmentIntersections[i];
      const seg2 = normalSegmentIntersections[i + 1];
      const distance = Math.abs(seg2.y - seg1.y);
      drawDimensionAnnotation(scene, seg1.y, seg2.y, outlineCenter, distance, false);
    }
    
    // 🎯 绘制竖直型相邻起爆段之间的距离标注（x轴下方）
    verticalSegmentIntersections.sort((a, b) => a.time - b.time);
    
    // 🎯 新增：如果存在竖直型起爆段，标注第一个起爆段与y轴（x=0）的间距
    if (verticalSegmentIntersections.length > 0) {
      const firstSeg = verticalSegmentIntersections[0];
      const distanceToYAxis = Math.abs(firstSeg.x - 0); // 与y轴的距离
      // 第一个标注放置在x轴上（不偏移，y=0）
      drawDimensionAnnotation(scene, 0, firstSeg.x, outlineCenter, distanceToYAxis, true, 0);
    }
    
    // 绘制相邻起爆段之间的距离（交替放置）
    for (let i = 0; i < verticalSegmentIntersections.length - 1; i++) {
      const seg1 = verticalSegmentIntersections[i];
      const seg2 = verticalSegmentIntersections[i + 1];
      const distance = Math.abs(seg2.x - seg1.x);
      
      // 交替放置：偶数索引在x轴下方（-0.2），奇数索引在x轴上方（0.2）
      const labelOffset = i % 2 === 0 ? -0.2 : 0.2;
      drawDimensionAnnotation(scene, seg1.x, seg2.x, outlineCenter, distance, true, labelOffset);
    }

    // 绘制炮孔和起爆顺序
    networkData.forEach((hole) => {
      // 🎯 根据起爆顺序获取颜色
      const holeColor = sequenceColorMap.get(hole.Firing_sequence) || 0x808080;
      
      // 🎯 检测炮孔是否在标注区域内（包括普通标注和橙色圆环标注）
      const isInAnnotationRegion = annotationRegions.some(region => {
        return hole.X1 >= region.minX && hole.X1 <= region.maxX &&
               hole.Y1 >= region.minY && hole.Y1 <= region.maxY;
      });
      
      const isInOrangeRingRegion = orangeRingAnnotationRegions.some(region => {
        return hole.X1 >= region.minX && hole.X1 <= region.maxX &&
               hole.Y1 >= region.minY && hole.Y1 <= region.maxY;
      });
      
      // 🎯 检测是否为被标注的炮孔（正常型 + 竖直型）
      const isAnnotatedHole = annotatedHoleSerials.has(hole.Serial_num);
      
      // 🎯 检测是否为"双炮孔起爆段的起点炮孔"（需要显示序号和正常透明度）
      const isTwoHoleSegmentFirst = twoHoleSegmentFirstHoles.has(hole.Serial_num);
      
      const isInAnyRegion = isInAnnotationRegion || isInOrangeRingRegion;
      
      // 🎯 判断是否需要降低透明度：被标注的炮孔需要降低透明度，但双炮孔起爆段的起点炮孔除外
      const shouldReduceOpacity = (isInAnyRegion || isAnnotatedHole) && !isTwoHoleSegmentFirst;

      // 🔧 创建炮孔圆环（描边，不填充）
      const ringGeometry = new THREE.RingGeometry(0.14, 0.20, 32); // 外圈半径0.26，内圈半径0.20
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: holeColor,
        transparent: true,
        opacity: shouldReduceOpacity ? 0.5 : 0.9, // 标注区域内的炮孔或被标注的炮孔透明度降低至0.5（双炮孔起爆段起点除外）
        side: THREE.DoubleSide
      });

      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.position.set(
        hole.X1 - outlineCenter.x,
        hole.Y1 - outlineCenter.y,
        0.02
      );
      ring.userData.holeId = hole.Serial_num;
      ring.userData.holeData = hole;
      holeMap.set(hole.Serial_num, ring);
      scene.add(ring);
      
      // 🎯 判断是否需要显示起爆顺序编号：不在标注区域内，或者是双炮孔起爆段的起点炮孔
      const shouldShowSequenceNumber = (!isInAnyRegion && !isAnnotatedHole) || isTwoHoleSegmentFirst;
      
      if (shouldShowSequenceNumber) {
        // 添加起爆顺序编号
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        canvas.width = 128; // 🔧 增大canvas尺寸，提高清晰度
        canvas.height = 128;

        // 绘制起爆顺序
        context.fillStyle = '#000000';
        context.font = '500 48px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(hole.Firing_sequence.toString(), 64, 64); // 🔧 使用canvas中心点

        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          opacity: 0.9
        });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.position.set(
          hole.X1 - outlineCenter.x,
          hole.Y1 - outlineCenter.y,
          0.1 // 🔧 确保文字在炮孔上方
        );
        sprite.scale.set(0.6, 0.6, 1); // 🔧 略微放大显示尺寸
        sprite.userData.holeId = hole.Serial_num;
        sprite.userData.isSequenceNumber = true;
        scene.add(sprite);
      }
    });

    // 🎯 绘制橙色圆环标注（正常型最靠近斜线的炮孔对）
    const ORANGE_COLOR = 0xff8c00;
    closestHolePairs.forEach(pair => {
      // 🎯 绘制炮孔对的距离标注（标注线与炮孔对连线平行）
      const distance = Math.sqrt(
        Math.pow(pair.hole2.X1 - pair.hole1.X1, 2) + 
        Math.pow(pair.hole2.Y1 - pair.hole1.Y1, 2)
      );
          
      const ARROW_SIZE = 0.12;
      const ARROW_WIDTH = 0.06;
      const TEXT_DISTANCE = 0.12;
      const color = 0x000000;
          
      // 计算炮孔连线的方向向量
      const dx = pair.hole2.X1 - pair.hole1.X1;
      const dy = pair.hole2.Y1 - pair.hole1.Y1;
      const length = Math.sqrt(dx * dx + dy * dy);
          
      // 单位方向向量
      const unitDx = dx / length;
      const unitDy = dy / length;
          
      // 计算垂直方向的单位向量（用于标注线偏移）
      // 有两个垂直方向可选：左垂直和右垂直
      const leftPerpDx = -unitDy;
      const leftPerpDy = unitDx;
      const rightPerpDx = unitDy;
      const rightPerpDy = -unitDx;
          
      // 标注线偏移距离
      const offsetDistance = 0.2; // 从0.3改为0.2
          
      // 计算两个方向的标注线端点
      const leftLabel1Y = pair.hole1.Y1 + leftPerpDy * offsetDistance;
      const leftLabel2Y = pair.hole2.Y1 + leftPerpDy * offsetDistance;
      const rightLabel1Y = pair.hole1.Y1 + rightPerpDy * offsetDistance;
      const rightLabel2Y = pair.hole2.Y1 + rightPerpDy * offsetDistance;
          
      // 计算两个方向的平均y值，选择平均y值更大的一侧
      const leftAvgY = (leftLabel1Y + leftLabel2Y) / 2;
      const rightAvgY = (rightLabel1Y + rightLabel2Y) / 2;
          
      // 🎯 检测是否与正常型不同起爆段间距标注线相交
      // 正常型间距标注线在 x = -0.2 位置（垂直线）
      const normalAnnotationX = -0.2;
          
      // 检测函数：判断标注线是否与 x = -0.2 的垂直线相交
      const checkIntersectionWithNormalAnnotation = (lbl1X: number, lbl1Y: number, lbl2X: number, lbl2Y: number): boolean => {
        // 标注线从 (lbl1X, lbl1Y) 到 (lbl2X, lbl2Y)
        // 垂直线 x = normalAnnotationX
            
        // 检查标注线是否跨越 x = normalAnnotationX
        const minX = Math.min(lbl1X, lbl2X);
        const maxX = Math.max(lbl1X, lbl2X);
            
        // 如果标注线的x范围包含 normalAnnotationX，则可能相交
        if (minX <= normalAnnotationX && normalAnnotationX <= maxX) {
          // 计算交点的y坐标
          const t = (normalAnnotationX - lbl1X) / (lbl2X - lbl1X);
          const intersectY = lbl1Y + t * (lbl2Y - lbl1Y);
              
          // 检查这个y坐标是否在任何正常型间距标注线范围内
          for (let i = 0; i < normalSegmentIntersections.length - 1; i++) {
            const seg1 = normalSegmentIntersections[i];
            const seg2 = normalSegmentIntersections[i + 1];
            const minY = Math.min(seg1.y, seg2.y);
            const maxY = Math.max(seg1.y, seg2.y);
                
            if (intersectY >= minY && intersectY <= maxY) {
              return true; // 相交
            }
          }
        }
            
        return false; // 不相交
      };
          
      // 检查左垂直方向的标注线是否相交
      const leftLabel1X = pair.hole1.X1 + leftPerpDx * offsetDistance;
      const leftLabel2X = pair.hole2.X1 + leftPerpDx * offsetDistance;
      const leftIntersects = checkIntersectionWithNormalAnnotation(leftLabel1X, leftLabel1Y, leftLabel2X, leftLabel2Y);
          
      // 检查右垂直方向的标注线是否相交
      const rightLabel1X = pair.hole1.X1 + rightPerpDx * offsetDistance;
      const rightLabel2X = pair.hole2.X1 + rightPerpDx * offsetDistance;
      const rightIntersects = checkIntersectionWithNormalAnnotation(rightLabel1X, rightLabel1Y, rightLabel2X, rightLabel2Y);
          
      // 选择perpDx/perpDy：
      // 1. 如枟两者都相交或都不相交，按照平均y值选择
      // 2. 如果只有一个相交，选择不相交的那个
      let perpDx: number;
      let perpDy: number;
          
      if (leftIntersects && !rightIntersects) {
        // 左侧相交，选择右侧
        perpDx = rightPerpDx;
        perpDy = rightPerpDy;
      } else if (!leftIntersects && rightIntersects) {
        // 右侧相交，选择左侧
        perpDx = leftPerpDx;
        perpDy = leftPerpDy;
      } else {
        // 两者都相交或都不相交，按照平均y值选择
        perpDx = leftAvgY > rightAvgY ? leftPerpDx : rightPerpDx;
        perpDy = leftAvgY > rightAvgY ? leftPerpDy : rightPerpDy;
      }
          
      // 标注线的两个端点（平行于炮孔连线）
      const label1X = pair.hole1.X1 + perpDx * offsetDistance;
      const label1Y = pair.hole1.Y1 + perpDy * offsetDistance;
      const label2X = pair.hole2.X1 + perpDx * offsetDistance;
      const label2Y = pair.hole2.Y1 + perpDy * offsetDistance;
          
      // 绘制标注线（平行于炮孔连线）
      const dimLine = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(label1X - outlineCenter.x, label1Y - outlineCenter.y, 0.06),
        new THREE.Vector3(label2X - outlineCenter.x, label2Y - outlineCenter.y, 0.06)
      ]);
      const lineMaterial = new THREE.LineBasicMaterial({ color, linewidth: 1 });
      scene.add(new THREE.Line(dimLine, lineMaterial));
      
      // 绘制箭头1（指向hole1方向）
      const arrowGeometry1 = new THREE.BufferGeometry();
      const vertices1 = new Float32Array([
        label1X - outlineCenter.x, label1Y - outlineCenter.y, 0.06,
        label1X - outlineCenter.x + unitDx * ARROW_SIZE - perpDx * ARROW_WIDTH * 0.5, 
        label1Y - outlineCenter.y + unitDy * ARROW_SIZE - perpDy * ARROW_WIDTH * 0.5, 0.06,
        label1X - outlineCenter.x + unitDx * ARROW_SIZE + perpDx * ARROW_WIDTH * 0.5, 
        label1Y - outlineCenter.y + unitDy * ARROW_SIZE + perpDy * ARROW_WIDTH * 0.5, 0.06
      ]);
      arrowGeometry1.setAttribute('position', new THREE.BufferAttribute(vertices1, 3));
      const arrowMaterial = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      scene.add(new THREE.Mesh(arrowGeometry1, arrowMaterial));
      
      // 绘制箭头2（指向hole2方向）
      const arrowGeometry2 = new THREE.BufferGeometry();
      const vertices2 = new Float32Array([
        label2X - outlineCenter.x, label2Y - outlineCenter.y, 0.06,
        label2X - outlineCenter.x - unitDx * ARROW_SIZE - perpDx * ARROW_WIDTH * 0.5, 
        label2Y - outlineCenter.y - unitDy * ARROW_SIZE - perpDy * ARROW_WIDTH * 0.5, 0.06,
        label2X - outlineCenter.x - unitDx * ARROW_SIZE + perpDx * ARROW_WIDTH * 0.5, 
        label2Y - outlineCenter.y - unitDy * ARROW_SIZE + perpDy * ARROW_WIDTH * 0.5, 0.06
      ]);
      arrowGeometry2.setAttribute('position', new THREE.BufferAttribute(vertices2, 3));
      scene.add(new THREE.Mesh(arrowGeometry2, arrowMaterial));
      
      // 绘制两端的指示线（从炮孔到标注线）
      const indicator1Geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(pair.hole1.X1 - outlineCenter.x, pair.hole1.Y1 - outlineCenter.y, 0.06),
        new THREE.Vector3(label1X - outlineCenter.x, label1Y - outlineCenter.y, 0.06)
      ]);
      scene.add(new THREE.Line(indicator1Geometry, lineMaterial));
      
      const indicator2Geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(pair.hole2.X1 - outlineCenter.x, pair.hole2.Y1 - outlineCenter.y, 0.06),
        new THREE.Vector3(label2X - outlineCenter.x, label2Y - outlineCenter.y, 0.06)
      ]);
      scene.add(new THREE.Line(indicator2Geometry, lineMaterial));
      
      // 绘制文字标签（旋转与标注线平行）
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d')!;
      canvas.width = 128;
      canvas.height = 128;
      
      context.fillStyle = '#000000';
      context.font = '300 42px Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(distance.toFixed(2), 64, 64);
      
      const texture = new THREE.CanvasTexture(canvas);
      
      // 使用PlaneGeometry代替Sprite，以支持旋转
      const textGeometry = new THREE.PlaneGeometry(0.6, 0.6);
      const textMaterial = new THREE.MeshBasicMaterial({ 
        map: texture, 
        transparent: true, 
        opacity: 1.0,
        side: THREE.DoubleSide
      });
      const textMesh = new THREE.Mesh(textGeometry, textMaterial);
      
      // 标注文字位置（标注线中点，再沿垂直方向偏移）
      const midLabelX = (label1X + label2X) / 2;
      const midLabelY = (label1Y + label2Y) / 2;
      textMesh.position.set(
        midLabelX + perpDx * TEXT_DISTANCE - outlineCenter.x, 
        midLabelY + perpDy * TEXT_DISTANCE - outlineCenter.y, 
        0.06
      );
      
      // 计算旋转角度（与标注线平行）
      let angle = Math.atan2(unitDy, unitDx);
      // 如果选择了右垂直向量（平均y值更小），需要旋转180度
      if (leftAvgY <= rightAvgY) {
        angle += Math.PI;
      }
      textMesh.rotation.z = angle;
      
      scene.add(textMesh);
    });
    
    // 🎯 绘制橙色圆环标注（竖直型起点和第二个点）
    verticalHolePairs.forEach(pair => {
      // 🎯 绘制炮孔对的距离标注（标注线在炮孔对连线的左侧）
      const distance = Math.sqrt(
        Math.pow(pair.hole2.X1 - pair.hole1.X1, 2) + 
        Math.pow(pair.hole2.Y1 - pair.hole1.Y1, 2)
      );
      
      const ARROW_SIZE = 0.12;
      const ARROW_WIDTH = 0.06;
      const TEXT_DISTANCE = 0.12;
      const color = 0x000000;
      
      // 计算炮孔连线的方向向量
      const dx = pair.hole2.X1 - pair.hole1.X1;
      const dy = pair.hole2.Y1 - pair.hole1.Y1;
      const length = Math.sqrt(dx * dx + dy * dy);
      
      // 单位方向向量
      const unitDx = dx / length;
      const unitDy = dy / length;
      
      // 计算垂直方向的单位向量（用于标注线偏移）
      // 对于竖直型，需要在连线的左侧
      // 有两个垂直方向可选：左垂直和右垂直
      const leftPerpDx = -unitDy;
      const leftPerpDy = unitDx;
      const rightPerpDx = unitDy;
      const rightPerpDy = -unitDx;
      
      // 标注线偏离距离
      const offsetDistance = 0.2; // 从0.3改为0.2
      
      // 计算两个方向的标注线端点
      const leftLabel1X = pair.hole1.X1 + leftPerpDx * offsetDistance;
      const leftLabel2X = pair.hole2.X1 + leftPerpDx * offsetDistance;
      const rightLabel1X = pair.hole1.X1 + rightPerpDx * offsetDistance;
      const rightLabel2X = pair.hole2.X1 + rightPerpDx * offsetDistance;
      
      // 计算两个方向的平均x值，选择平均x值更小的一侧（左侧）
      const leftAvgX = (leftLabel1X + leftLabel2X) / 2;
      const rightAvgX = (rightLabel1X + rightLabel2X) / 2;
      
      // 选择平均x值更小的一侧（即左侧）
      const perpDx = leftAvgX < rightAvgX ? leftPerpDx : rightPerpDx;
      const perpDy = leftAvgX < rightAvgX ? leftPerpDy : rightPerpDy;
      
      // 标注线的两个端点（平行于炮孔连线）
      const label1X = pair.hole1.X1 + perpDx * offsetDistance;
      const label1Y = pair.hole1.Y1 + perpDy * offsetDistance;
      const label2X = pair.hole2.X1 + perpDx * offsetDistance;
      const label2Y = pair.hole2.Y1 + perpDy * offsetDistance;
      
      // 🎯 记录橙色圆环标注的检测区域（沿着指示线方向扩展0.3）
      const REGION_EXPAND = 0.3;
      
      // 指示线方向：从炮孔到标注线
      // 指示线1：从 (pair.hole1.X1, pair.hole1.Y1) 到 (label1X, label1Y)
      const indicator1Dx = label1X - pair.hole1.X1;
      const indicator1Dy = label1Y - pair.hole1.Y1;
      const indicator1Length = Math.sqrt(indicator1Dx * indicator1Dx + indicator1Dy * indicator1Dy);
      const indicator1UnitDx = indicator1Dx / indicator1Length;
      const indicator1UnitDy = indicator1Dy / indicator1Length;
      
      // 指示线2：从 (pair.hole2.X1, pair.hole2.Y1) 到 (label2X, label2Y)
      const indicator2Dx = label2X - pair.hole2.X1;
      const indicator2Dy = label2Y - pair.hole2.Y1;
      const indicator2Length = Math.sqrt(indicator2Dx * indicator2Dx + indicator2Dy * indicator2Dy);
      const indicator2UnitDx = indicator2Dx / indicator2Length;
      const indicator2UnitDy = indicator2Dy / indicator2Length;
      
      // 四个顶点：标注线的两端 + 沿指示线方向扩展的两端
      const corner1X = label1X;
      const corner1Y = label1Y;
      const corner2X = label2X;
      const corner2Y = label2Y;
      const corner3X = label2X + indicator2UnitDx * REGION_EXPAND;
      const corner3Y = label2Y + indicator2UnitDy * REGION_EXPAND;
      const corner4X = label1X + indicator1UnitDx * REGION_EXPAND;
      const corner4Y = label1Y + indicator1UnitDy * REGION_EXPAND;
      
      // 计算包围盒
      const region = {
        minX: Math.min(corner1X, corner2X, corner3X, corner4X),
        maxX: Math.max(corner1X, corner2X, corner3X, corner4X),
        minY: Math.min(corner1Y, corner2Y, corner3Y, corner4Y),
        maxY: Math.max(corner1Y, corner2Y, corner3Y, corner4Y)
      };
      orangeRingAnnotationRegions.push(region);
      
      // 绘制标注线（平行于炮孔连线）
      const dimLine = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(label1X - outlineCenter.x, label1Y - outlineCenter.y, 0.06),
        new THREE.Vector3(label2X - outlineCenter.x, label2Y - outlineCenter.y, 0.06)
      ]);
      const lineMaterial = new THREE.LineBasicMaterial({ color, linewidth: 1 });
      scene.add(new THREE.Line(dimLine, lineMaterial));
      
      // 绘制箭头1（指向hole1方向）
      const arrowGeometry1 = new THREE.BufferGeometry();
      const vertices1 = new Float32Array([
        label1X - outlineCenter.x, label1Y - outlineCenter.y, 0.06,
        label1X - outlineCenter.x + unitDx * ARROW_SIZE - perpDx * ARROW_WIDTH * 0.5, 
        label1Y - outlineCenter.y + unitDy * ARROW_SIZE - perpDy * ARROW_WIDTH * 0.5, 0.06,
        label1X - outlineCenter.x + unitDx * ARROW_SIZE + perpDx * ARROW_WIDTH * 0.5, 
        label1Y - outlineCenter.y + unitDy * ARROW_SIZE + perpDy * ARROW_WIDTH * 0.5, 0.06
      ]);
      arrowGeometry1.setAttribute('position', new THREE.BufferAttribute(vertices1, 3));
      const arrowMaterial = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      scene.add(new THREE.Mesh(arrowGeometry1, arrowMaterial));
      
      // 绘制箭头2（指向hole2方向）
      const arrowGeometry2 = new THREE.BufferGeometry();
      const vertices2 = new Float32Array([
        label2X - outlineCenter.x, label2Y - outlineCenter.y, 0.06,
        label2X - outlineCenter.x - unitDx * ARROW_SIZE - perpDx * ARROW_WIDTH * 0.5, 
        label2Y - outlineCenter.y - unitDy * ARROW_SIZE - perpDy * ARROW_WIDTH * 0.5, 0.06,
        label2X - outlineCenter.x - unitDx * ARROW_SIZE + perpDx * ARROW_WIDTH * 0.5, 
        label2Y - outlineCenter.y - unitDy * ARROW_SIZE + perpDy * ARROW_WIDTH * 0.5, 0.06
      ]);
      arrowGeometry2.setAttribute('position', new THREE.BufferAttribute(vertices2, 3));
      scene.add(new THREE.Mesh(arrowGeometry2, arrowMaterial));
      
      // 绘制两端的指示线（从炮孔到标注线）
      const indicator1Geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(pair.hole1.X1 - outlineCenter.x, pair.hole1.Y1 - outlineCenter.y, 0.06),
        new THREE.Vector3(label1X - outlineCenter.x, label1Y - outlineCenter.y, 0.06)
      ]);
      scene.add(new THREE.Line(indicator1Geometry, lineMaterial));
      
      const indicator2Geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(pair.hole2.X1 - outlineCenter.x, pair.hole2.Y1 - outlineCenter.y, 0.06),
        new THREE.Vector3(label2X - outlineCenter.x, label2Y - outlineCenter.y, 0.06)
      ]);
      scene.add(new THREE.Line(indicator2Geometry, lineMaterial));
      
      // 绘制文字标签（旋转与标注线平行）
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d')!;
      canvas.width = 128;
      canvas.height = 128;
      
      context.fillStyle = '#000000';
      context.font = '300 42px Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(distance.toFixed(2), 64, 64);
      
      const texture = new THREE.CanvasTexture(canvas);
      
      // 使用PlaneGeometry代替Sprite，以支持旋转
      const textGeometry = new THREE.PlaneGeometry(0.6, 0.6);
      const textMaterial = new THREE.MeshBasicMaterial({ 
        map: texture, 
        transparent: true, 
        opacity: 1.0,
        side: THREE.DoubleSide
      });
      const textMesh = new THREE.Mesh(textGeometry, textMaterial);
      
      // 标注文字位置（标注线中点，再沿垂直方向偏移）
      const midLabelX = (label1X + label2X) / 2;
      const midLabelY = (label1Y + label2Y) / 2;
      textMesh.position.set(
        midLabelX + perpDx * TEXT_DISTANCE - outlineCenter.x, 
        midLabelY + perpDy * TEXT_DISTANCE - outlineCenter.y, 
        0.06
      );
      
      // 计算旋转角度（与标注线平行）
      let angle = Math.atan2(unitDy, unitDx);
      // 如果选择了右垂直向量（平均x值更大），需要旋转180度
      if (leftAvgX >= rightAvgX) {
        angle += Math.PI;
      }
      textMesh.rotation.z = angle;
      
      scene.add(textMesh);
    });

    // 🎯 橙色圆环标注区域保留用于检测，但不绘制橙色虚线边界


    // 鼠标事件处理
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onMouseClick = (event: MouseEvent) => {
      const rect = renderer!.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const allClickableObjects = [...holeMap.values()];
      const intersects = raycaster.intersectObjects(allClickableObjects);

      // 重置所有炮孔的边框
      holeMap.forEach((circle) => {
        const existingBorder = circle.children.find(child => child.userData.isBorder);
        if (existingBorder) {
          circle.remove(existingBorder);
        }
      });

      if (intersects.length > 0) {
        const clickedObject = intersects[0].object as THREE.Mesh;
        const holeId = clickedObject.userData.holeId;
        setSelectedHoleId(holeId);

        // 添加选中边框
        const borderGeometry = new THREE.RingGeometry(0.09, 0.12, 32);
        const borderMaterial = new THREE.MeshBasicMaterial({
          color: 0x8A2BE2,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide
        });
        const border = new THREE.Mesh(borderGeometry, borderMaterial);
        border.userData.isBorder = true;
        clickedObject.add(border);
      } else {
        setSelectedHoleId(null);
      }
    };

    renderer.domElement.addEventListener('click', onMouseClick);

    // 更新渲染器尺寸
    const updateRendererSize = () => {
      if (!canvasContainerRef.current || !renderer) return;
      const width = canvasContainerRef.current.clientWidth;
      const height = canvasContainerRef.current.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    updateRendererSize();
    canvasContainerRef.current.appendChild(renderer.domElement);
    window.addEventListener('resize', updateRendererSize);

    // 动画循环
    let animationId: number;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      controls.update();
      renderer!.render(scene, camera);
    };
    animate();

    // 清理函数
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', updateRendererSize);
      if (renderer && renderer.domElement) {
        renderer.domElement.removeEventListener('click', onMouseClick);
      }
      
      if (scene) {
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            if (object.geometry) object.geometry.dispose();
            if (object.material) {
              if (Array.isArray(object.material)) {
                object.material.forEach(mat => mat.dispose());
              } else {
                object.material.dispose();
              }
            }
          }
        });
        scene.clear();
      }
      
      if (controls) controls.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && canvasContainerRef.current?.contains(renderer.domElement)) {
          canvasContainerRef.current.removeChild(renderer.domElement);
        }
      }

      rendererRef.current = null;
      sceneRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
  }, [networkData, tableData]);

  // 🎯 生成图例数据
  const uniqueSequences = Array.from(new Set(networkData.map(h => h.Firing_sequence))).sort((a, b) => a - b);
  const legendItems = uniqueSequences.map((seq) => {
    // 与上面相同的颜色生成逻辑
    const index = uniqueSequences.indexOf(seq);
    const hue = (index * 360) / uniqueSequences.length;
    const saturation = 70;
    const lightness = 50;
    const hslToRgb = (h: number, s: number, l: number) => {
      let r, g, b;
      if (s === 0) {
        r = g = b = l;
      } else {
        const hue2rgb = (p: number, q: number, t: number) => {
          if (t < 0) t += 1;
          if (t > 1) t -= 1;
          if (t < 1 / 6) return p + (q - p) * 6 * t;
          if (t < 1 / 2) return q;
          if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
          return p;
        };
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
      }
      return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
    };
    const color = hslToRgb(hue / 360, saturation / 100, lightness / 100);
    
    // 统计该顺序的炮孔数量
    const count = networkData.filter(h => h.Firing_sequence === seq).length;
    
    // 🎯 获取该起爆顺序对应的起爆时间
    const time = networkData.find(h => h.Firing_sequence === seq)?.Time || 0;
    
    // 🔧 从起爆顺序参数表中获取炮孔类型
    const holeType = rows.find(r => r.order === seq)?.category || `段${seq}`;
    
    return { sequence: seq, color, count, time, holeType };
  });

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', position: 'relative' }}>
      {/* Canvas 区域 */}
      <div
        ref={canvasContainerRef}
        style={{
          flex: 1,
          borderRadius: '8px',
          background: '#f1f2f6'
        }}
      />
      
      {/* 图例区域 */}
      <div
        style={{
          width: '200px',
          height: '100%',
          padding: '20px 15px',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          borderLeft: '1px solid #ddd',
          overflowY: 'auto',
          fontSize: '14px'
        }}
      >
        {/* 🔧 去掉标题和统计文本，直接显示起爆段卡片 */}
        {legendItems.map((item, index) => (
          <div
            key={item.sequence}
            style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '14px',
              padding: '8px',
              borderRadius: '6px',
              backgroundColor: '#f9f9f9'
            }}
          >
            {/* 🔧 序号替换颜色圆点，序号颜色与原先的颜色圆点一致 */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                backgroundColor: item.color,
                marginRight: '10px',
                fontSize: '15px', // 🔧 略微放大序号数字尺寸（从13px改为15px）
                fontWeight: 'bold',
                color: '#fff',
                flexShrink: 0
              }}
            >{index + 1}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: '600', fontSize: '13px', color: '#000', marginBottom: '2px' }}>{item.holeType}</div>
              {/* 🔧 起爆时间 */}
              <div style={{ fontSize: '12px', color: '#000', fontWeight: '600' }}>{item.time}ms</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};