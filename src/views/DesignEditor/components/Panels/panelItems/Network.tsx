import React, { useRef, useState, useEffect } from "react";
import { useStyletron } from "baseui";
import { Block } from "baseui/block";
import { Modal } from "baseui/modal";
import { Input } from "baseui/input";
import { Button, SIZE } from "baseui/button";
import { StatefulTooltip } from "baseui/tooltip";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useIsSidebarOpen from "~/hooks/useIsSidebarOpen"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { useNetworkStore } from "~/store/networkStore";
import { usePanelStore } from "~/store/panelStore"

import cookie from 'js-cookie'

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
  length: number, // 炮孔长度
  dosage: number, // 装药量
  explosion: number, // 药卷个数
  time: number, // 起爆时间
  order: number // 起爆顺序
) {
  return {
    serialNumber,
    category,
    length,
    dosage,
    explosion,
    time,
    order
  }
}

// 表格参数
const rows = [
  createData(1, '掏槽孔', 12, 10, 1, 50, 1),
  createData(2, '崩落孔', 12, 12, 1, 550, 2),
  createData(3, '辅助孔', 12, 14, 1, 1100, 3),
  createData(4, '底板孔', 12, 16, 1, 1600, 4),
  createData(5, '周边孔', 12, 18, 1, 2000, 5),
]

// 弹窗宽度设置
const SIDEBAR_WIDTH = 560;
const NAVBAR_HEIGHT = 64;

export default function () {
  const [css, theme] = useStyletron()
  const isSidebarOpen = useIsSidebarOpen()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  
  const dosage = useNetworkStore(state => state.dosage)
  const setDosage = useNetworkStore(state => state.setDosage)

  // 使用全局状态替换本地状态
  const showOrderChart = usePanelStore(state => state.networkOrderChart)
  const setNetworkOrderChart = usePanelStore(state => state.setNetworkOrderChart)

  const chartRef = useRef<HTMLDivElement>(null)
  const [chartInstance, setChartInstance] = useState<echarts.ECharts | null>(null)

  const handleDosageChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value
    if (value === '') {
      setDosage(null)
      cookie.remove('max_dosage')
      console.log('清除装药量数据')
    } else if (/^\d*\.?\d{0,1}$/.test(value)) {
      const num = Number(value)
      const storeState = { dosage: num }
      setDosage(num)
      cookie.set('max_dosage', JSON.stringify(storeState), { expires: 365 })
      console.log('全局状态更新:', storeState)
    }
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
          { value: 20, name: '掏槽孔' },
          { value: 24, name: '崩落孔' },
          { value: 16, name: '辅助孔' },
          { value: 48, name: '底板孔' },
          { value: 72, name: '周边孔' }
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
          { value: 10, name: '掏槽孔' },
          { value: 12, name: '崩落孔' },
          { value: 14, name: '辅助孔' },
          { value: 16, name: '底板孔' },
          { value: 18, name: '周边孔' }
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

  // 初始化图表
  useEffect(() => {
      if (chartRef.current) {
        const chart = echarts.init(chartRef.current, theme.name === "dark" ? "dark" : "light")
        setChartInstance(chart)
        
        // 设置初始图表配置
        chart.setOption(option);
      }

    // 清理函数
    return () => {
      if (chartInstance) {
        chartInstance.dispose()
      }
    }
  }, [])

  // 窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      if (chartInstance) {
        chartInstance.resize()
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [chartInstance])

  // 监听侧边栏状态变化
  useEffect(() => {
    if (!isSidebarOpen) {
      setNetworkOrderChart(!showOrderChart)
    }
  }, [isSidebarOpen])

  // 修改按钮点击处理函数
  const handleOrderChartToggle = () => {
    setNetworkOrderChart(!showOrderChart)
  }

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
                    borderRadius: '4px',
                  }
                },
                Input: {
                  style: {
                    backgroundColor: 'white',
                    '::placeholder': {
                      color: '#999999'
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
          {/* 起爆顺序图按钮 */}
          <Block marginBottom="1rem">
            <Button
              onClick={handleOrderChartToggle}
              size={SIZE.compact}
              overrides={{
                Root: {
                  style: {
                    width: "100%",
                    color: '#000000',
                    backgroundColor: "#c1d7b2",
                    border: "none",
                    borderRadius: "4px",
                    ':hover': {
                      backgroundColor: "#a3c287"
                    }
                  }
                }
              }}
            >
              {showOrderChart ? '关闭起爆顺序图' : '显示起爆顺序图'}
            </Button>
          </Block>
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
              炮孔参数表
            </Block>
            {/* 表格组件 */}
            <TableContainer component={Paper} style={{ marginBottom: '20px' }}>
              <Table sx={{ minWidth: 'auto', tableLayout: 'fixed', width: '100%', borderCollapse: 'collapse' }} size="small" aria-label="炮孔参数表">
                <TableHead style={{ backgroundColor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '40px', borderRight: '1px solid #e0e0e0' }}>序号</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px', borderRight: '1px solid #e0e0e0' }}>类型</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '40px', borderRight: '1px solid #e0e0e0' }}>孔长(m)</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '50px', borderRight: '1px solid #e0e0e0' }}>装药量(kg)</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px', borderRight: '1px solid #e0e0e0' }}>药卷个数</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px', borderRight: '1px solid #e0e0e0' }}>起爆时间(ms)</TableCell>
                    <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', width: '60px' }}>起爆顺序</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow
                      key={row.serialNumber}
                    >
                      <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.serialNumber}</TableCell>
                      <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.category}</TableCell>
                      <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.length}</TableCell>
                      <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.dosage}</TableCell>
                      <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.explosion}</TableCell>
                      <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px', borderRight: '1px solid #e0e0e0' }}>{row.time}</TableCell>
                      <TableCell align="center" sx={{ padding: '6px 2px', fontSize: '13px' }}>{row.order}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Block>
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
          background: 'rgba(255,255,255,0.7)',
          zIndex: 2000,
          boxShadow: '2px 0 8px rgba(0,0,0,0.08)',
          borderRight: '1px solid #eee',
          transition: 'all 0.3s cubic-bezier(.4,0,.2,1)',
          display: 'flex',
          flexDirection: 'column',
          visibility: showOrderChart ? 'visible' : 'hidden',
          opacity: showOrderChart ? 1 : 0,
          clipPath: showOrderChart ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)'
        }}
      >
        {/* 起爆顺序图内容 */}
        <div style={{ padding: "20px" }}>
          <h2 style={{ marginBottom: "20px" }}>起爆顺序图</h2>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ fontSize: '16px', color: '#666' }}>起爆顺序图内容</div>
          </div>
        </div>
      </div>
    </Block>  
  )
}