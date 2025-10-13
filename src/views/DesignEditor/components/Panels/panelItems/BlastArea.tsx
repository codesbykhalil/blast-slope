import React, { useState } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Slider } from "baseui/slider"
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import eventBus from "~/utils/eventBus"
import useBlastHoleStore from '~/store/blastHoleStore'
import { ApiResponseItem } from '../../../../../interfaces/common'

// 选择模式选项 - 重新组织为四个功能组
const selectionModeOptions = [
  // 绘制模式（互斥）
  { id: "freeDraw", name: "自由绘制模式", icon: "✏️", group: "draw" },
  { id: "pointMark", name: "点标记模式", icon: "📍", group: "draw" },
  { id: "coordinate", name: "坐标模式", icon: "📐", group: "draw" },
  
  // 边界线控制
  { id: "boundary", name: "生成边界线", icon: "📏", group: "boundary" },
  { id: "meshBoundary", name: "生成网格边界线", icon: "🔲", group: "boundary" },
  
  // 显示模式
  { id: "hide", name: "隐藏非选中区域", icon: "👁️", group: "display" },
  { id: "projection", name: "计算点投影", icon: "📊", group: "display" },
  
  // 导出选择
  { id: "export", name: "导出选中区域", icon: "📤", group: "export" }
]

// 绘制模式说明
const drawModeDescriptions = {
  freeDraw: "按住鼠标左键在模型表面拖动以绘制封闭线",
  pointMark: "点击模型表面添加点，至少需要三个点",
  coordinate: "鼠标悬停查看坐标，并输入所需坐标点"
}

// 定义接口返回数据结构
interface ApiResponse {
  status: string;
  holes: ApiResponseItem[];
}

export default function BlastArea() {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  
  const [modelOpacity, setModelOpacity] = useState([0.8])
  const [selectedModes, setSelectedModes] = useState<string[]>([])
  
  // Area.tsx 的状态
  const [responseData, setResponseData] = useState<ApiResponseItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setBlastHoles = useBlastHoleStore(state => state.setBlastHoles);
  const [selectedHoleIndex, setSelectedHoleIndex] = useState(0);
  const [formData, setFormData] = useState({
    width: 80,
    thickness: 40,
    height: 24,
    slope_angle: 30
  });

  // 处理选择模式切换
  const handleSelectionModeChange = (modeId: string, group: string) => {
    setSelectedModes(prev => {
      if (group === "draw") {
        // 绘制模式组：互斥选择
        if (prev.includes(modeId)) {
          // 取消选择时发送 'none' 模式
          eventBus.emit('selectionModeChanged', 'none')
          return prev.filter(id => id !== modeId)
        } else {
          // 移除同组的其他选项
          const otherDrawModes = selectionModeOptions.filter(opt => opt.group === "draw" && opt.id !== modeId)
          const filteredPrev = prev.filter(id => !otherDrawModes.some(opt => opt.id === id))
          
          // 发送对应的绘制模式到 Canvas3D
          const modeMap: { [key: string]: string } = {
            'freeDraw': 'free',
            'pointMark': 'point', 
            'coordinate': 'coord'
          }
          eventBus.emit('selectionModeChanged', modeMap[modeId] || 'none')
          
          return [...filteredPrev, modeId]
        }
      } else {
        // 其他组：多选
        if (prev.includes(modeId)) {
          return prev.filter(id => id !== modeId)
        } else {
          return [...prev, modeId]
        }
      }
    })
  }

  // 处理透明度变化
  const handleOpacityChange = (value: number[]) => {
    console.log('BlastArea 透明度滑块变化:', value[0]);
    setModelOpacity(value)
    // 通过eventBus发送透明度变化事件
    eventBus.emit('modelOpacityChanged', value[0])
    console.log('BlastArea 已发送透明度变化事件:', value[0]);
  }

  // Area.tsx 的处理函数
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: Number(value) }));
  };

  const testAPI = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('http://localhost:7000/compute_blast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          width: Number(formData.width),
          thickness: Number(formData.thickness),
          height: Number(formData.height),
          slope_angle: Number(formData.slope_angle)
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const apiResponse: ApiResponse = await response.json();
      const holes = apiResponse.holes || [];
      setResponseData(holes);
      
      // 将数据转换为 BlastHole 格式并更新 store
      const blastHoles = holes.map((hole, index) => ({
        id: index + 1,
        x1: hole.x,
        y1: hole.y,
        z1: hole.z,
        x2: hole.x,
        y2: hole.y,
        z2: hole.z + formData.height, // 使用输入的高度作为炮孔深度
        holeType: 'blast'
      }));
      setBlastHoles(blastHoles);
      
      console.log('API response data:', apiResponse.holes);
      alert('数据提交成功！');
    } catch (error) {
      console.error('API request failed:', error);
      setError(error instanceof Error ? error.message : '未知错误');
      alert('提交失败，请重试');
    } finally {
      setIsLoading(false);
    }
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
            padding: "1.4rem 1.5rem",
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
          
          {/* 模型透明度控制 */}
          <Block marginBottom="1rem">
            <Block
              $style={{
                fontSize: "16px",
                fontWeight: 500,
                marginBottom: "0.5rem",
                color: "#000",
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span style={{
                backgroundColor: '#d9e6e8',
                borderRadius: '4px',
                padding: '2px 6px'
              }}>
                模型透明度
              </span>
            </Block>
            
            <div className={css({
              display: "flex",
              alignItems: "center",
              padding: "12px",
              backgroundColor: "#f0f8ff",
              borderRadius: "8px",
              border: "1px solid #e0e0e0",
              gap: "12px"
            })}>
              <div className={css({
                flex: 1
              })}>
                <Slider
                  value={modelOpacity}
                  onChange={({ value }) => handleOpacityChange(value)}
                  min={0}
                  max={1}
                  step={0.01}
                  overrides={{
                    InnerTrack: {
                      style: {
                        background: "linear-gradient(90deg, #a1c6d4, #8bb3c1)",
                        height: "6px",
                        borderRadius: "3px"
                      }
                    },
                    Thumb: {
                      style: {
                        backgroundColor: "#a1c6d4",
                        border: "2px solid #fff",
                        boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                        width: "18px",
                        height: "18px"
                      }
                    },
                    TickBar: {
                      style: {
                        display: "none"
                      }
                    },
                    Tick: {
                      style: {
                        display: "none"
                      }
                    },
                    ThumbValue: {
                      style: {
                        display: "none"
                      }
                    }
                  }}
                />
              </div>
              <div style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                minWidth: "60px",
                textAlign: "center"
              }}>
                {Math.round(modelOpacity[0] * 100)}%
              </div>
            </div>
          </Block>

          {/* 选择模式控制 */}
          <Block marginBottom="1rem">
            
            {/* 绘制模式组 */}
            <Block marginBottom="0.5rem">
              <Block
                $style={{
                  fontSize: "16px",
                  fontWeight: 500,
                  marginBottom: "0.5rem",
                  color: "#000",
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span style={{
                  backgroundColor: '#d9e6e8',
                  borderRadius: '4px',
                  padding: '2px 6px'
                }}>
                  绘制模式
                </span>
              </Block>
              <div className={css({
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "8px",
                marginBottom: "8px"
              })}>
                {selectionModeOptions.filter(opt => opt.group === "draw").map((option) => (
                  <div
                    key={option.id}
                    onClick={() => handleSelectionModeChange(option.id, option.group)}
                    className={css({
                      cursor: "pointer",
                      padding: "8px",
                      border: "2px solid",
                      borderColor: selectedModes.includes(option.id) ? "#a1c6d4" : "transparent",
                      backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f0f8ff",
                      boxShadow: selectedModes.includes(option.id) ? "none" : "0 0 0 1px #e0e0e0",
                      borderRadius: "8px",
                      transition: "all 0.2s",
                      textAlign: "center",
                      ":hover": {
                        borderColor: "#a1c6d4",
                        backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f5f5f5",
                      },
                    })}
                  >
                    <div style={{
                      fontSize: "16px",
                      marginBottom: "4px"
                    }}>
                      {option.icon}
                    </div>
                    <div style={{
                      fontSize: "10px",
                      color: selectedModes.includes(option.id) ? "#000" : "#333",
                      fontWeight: "500",
                      lineHeight: "1.2"
                    }}>
                      {option.name}
                    </div>
                  </div>
                ))}
              </div>
              {/* 绘制模式说明 */}
              {selectedModes.some(mode => selectionModeOptions.find(opt => opt.id === mode)?.group === "draw") && (
                <div style={{
                  fontSize: "12px",
                  color: "#666",
                  padding: "8px 0",
                  lineHeight: "1.4"
                }}>
                  <strong>{selectedModes.find(mode => selectionModeOptions.find(opt => opt.id === mode)?.group === "draw") === "freeDraw" ? "自由绘制模式" : 
                    selectedModes.find(mode => selectionModeOptions.find(opt => opt.id === mode)?.group === "draw") === "pointMark" ? "点标记模式" : 
                    "坐标模式"}</strong>：{drawModeDescriptions[selectedModes.find(mode => selectionModeOptions.find(opt => opt.id === mode)?.group === "draw") as keyof typeof drawModeDescriptions]}
                </div>
              )}
            </Block>

            {/* 边界线控制组 */}
            <Block marginBottom="0.5rem">
              <Block
                $style={{
                  fontSize: "16px",
                  fontWeight: 500,
                  marginBottom: "0.5rem",
                  color: "#000",
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span style={{
                  backgroundColor: '#d9e6e8',
                  borderRadius: '4px',
                  padding: '2px 6px'
                }}>
                  边界线控制
                </span>
              </Block>
              <div className={css({
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "8px"
              })}>
                {selectionModeOptions.filter(opt => opt.group === "boundary").map((option) => (
                  <div
                    key={option.id}
                    onClick={() => handleSelectionModeChange(option.id, option.group)}
                    className={css({
                      cursor: "pointer",
                      padding: "8px",
                      border: "2px solid",
                      borderColor: selectedModes.includes(option.id) ? "#a1c6d4" : "transparent",
                      backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f0f8ff",
                      boxShadow: selectedModes.includes(option.id) ? "none" : "0 0 0 1px #e0e0e0",
                      borderRadius: "8px",
                      transition: "all 0.2s",
                      textAlign: "center",
                      ":hover": {
                        borderColor: "#a1c6d4",
                        backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f5f5f5",
                      },
                    })}
                  >
                    <div style={{
                      fontSize: "16px",
                      marginBottom: "4px"
                    }}>
                      {option.icon}
                    </div>
                    <div style={{
                      fontSize: "10px",
                      color: selectedModes.includes(option.id) ? "#000" : "#333",
                      fontWeight: "500",
                      lineHeight: "1.2"
                    }}>
                      {option.name}
                    </div>
                  </div>
                ))}
              </div>
            </Block>

            {/* 显示模式组 */}
            <Block marginBottom="0.5rem">
              <Block
                $style={{
                  fontSize: "16px",
                  fontWeight: 500,
                  marginBottom: "0.5rem",
                  color: "#000",
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span style={{
                  backgroundColor: '#d9e6e8',
                  borderRadius: '4px',
                  padding: '2px 6px'
                }}>
                  显示模式
                </span>
              </Block>
              <div className={css({
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "8px"
              })}>
                {selectionModeOptions.filter(opt => opt.group === "display").map((option) => (
                  <div
                    key={option.id}
                    onClick={() => handleSelectionModeChange(option.id, option.group)}
                    className={css({
                      cursor: "pointer",
                      padding: "8px",
                      border: "2px solid",
                      borderColor: selectedModes.includes(option.id) ? "#a1c6d4" : "transparent",
                      backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f0f8ff",
                      boxShadow: selectedModes.includes(option.id) ? "none" : "0 0 0 1px #e0e0e0",
                      borderRadius: "8px",
                      transition: "all 0.2s",
                      textAlign: "center",
                      ":hover": {
                        borderColor: "#a1c6d4",
                        backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f5f5f5",
                      },
                    })}
                  >
                    <div style={{
                      fontSize: "16px",
                      marginBottom: "4px"
                    }}>
                      {option.icon}
                    </div>
                    <div style={{
                      fontSize: "10px",
                      color: selectedModes.includes(option.id) ? "#000" : "#333",
                      fontWeight: "500",
                      lineHeight: "1.2"
                    }}>
                      {option.name}
                    </div>
                  </div>
                ))}
              </div>
            </Block>

            {/* 导出选择组 */}
            <Block>
              <Block
                $style={{
                  fontSize: "16px",
                  fontWeight: 500,
                  marginBottom: "0.5rem",
                  color: "#000",
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span style={{
                  backgroundColor: '#d9e6e8',
                  borderRadius: '4px',
                  padding: '2px 6px'
                }}>
                  导出选择
                </span>
              </Block>
              <div className={css({
                display: "grid",
                gridTemplateColumns: "1fr",
                gap: "8px"
              })}>
                {selectionModeOptions.filter(opt => opt.group === "export").map((option) => (
                  <div
                    key={option.id}
                    onClick={() => handleSelectionModeChange(option.id, option.group)}
                    className={css({
                      cursor: "pointer",
                      padding: "8px",
                      border: "2px solid",
                      borderColor: selectedModes.includes(option.id) ? "#a1c6d4" : "transparent",
                      backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f0f8ff",
                      boxShadow: selectedModes.includes(option.id) ? "none" : "0 0 0 1px #e0e0e0",
                      borderRadius: "8px",
                      transition: "all 0.2s",
                      textAlign: "center",
                      ":hover": {
                        borderColor: "#a1c6d4",
                        backgroundColor: selectedModes.includes(option.id) ? "#a1c6d4" : "#f5f5f5",
                      },
                    })}
                  >
                    <div style={{
                      fontSize: "16px",
                      marginBottom: "4px"
                    }}>
                      {option.icon}
                    </div>
                    <div style={{
                      fontSize: "10px",
                      color: selectedModes.includes(option.id) ? "#000" : "#333",
                      fontWeight: "500",
                      lineHeight: "1.2"
                    }}>
                      {option.name}
                    </div>
                  </div>
                ))}
              </div>
            </Block>
          </Block>

          {/* 爆区参数设置 */}
          <Block marginBottom="1rem">
            <Block
              $style={{
                fontSize: "16px",
                fontWeight: 500,
                marginBottom: "0.5rem",
                color: "#000",
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span style={{
                backgroundColor: '#d9e6e8',
                borderRadius: '4px',
                padding: '2px 6px'
              }}>
                爆区参数
              </span>
            </Block>
            
            <div className={css({
              padding: "16px",
              backgroundColor: "#f0f8ff",
              borderRadius: "8px",
              border: "1px solid #e0e0e0"
            })}>
              <div className={css({
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "16px",
                marginBottom: "16px"
              })}>
                <div>
                  <label style={{
                    display: "block",
                    marginBottom: "8px",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#1a1a1a"
                  }}>宽度 (m)</label>
                  <input
                    type="number"
                    name="width"
                    value={formData.width}
                    onChange={handleChange}
                    style={{
                      width: "100%",
                      padding: "10px 16px",
                      borderRadius: "8px",
                      border: "2px solid #e2e8f0",
                      fontSize: "14px",
                      transition: "all 0.2s ease",
                      backgroundColor: "#f8fafc"
                    }}
                  />
                </div>
                <div>
                  <label style={{
                    display: "block",
                    marginBottom: "8px",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#1a1a1a"
                  }}>厚度 (m)</label>
                  <input
                    type="number"
                    name="thickness"
                    value={formData.thickness}
                    onChange={handleChange}
                    style={{
                      width: "100%",
                      padding: "10px 16px",
                      borderRadius: "8px",
                      border: "2px solid #e2e8f0",
                      fontSize: "14px",
                      transition: "all 0.2s ease",
                      backgroundColor: "#f8fafc"
                    }}
                  />
                </div>
                <div>
                  <label style={{
                    display: "block",
                    marginBottom: "8px",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#1a1a1a"
                  }}>高度 (m)</label>
                  <input
                    type="number"
                    name="height"
                    value={formData.height}
                    onChange={handleChange}
                    style={{
                      width: "100%",
                      padding: "10px 16px",
                      borderRadius: "8px",
                      border: "2px solid #e2e8f0",
                      fontSize: "14px",
                      transition: "all 0.2s ease",
                      backgroundColor: "#f8fafc"
                    }}
                  />
                </div>
                <div>
                  <label style={{
                    display: "block",
                    marginBottom: "8px",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#1a1a1a"
                  }}>倾斜角度 (°)</label>
                  <input
                    type="number"
                    name="slope_angle"
                    value={formData.slope_angle}
                    onChange={handleChange}
                    style={{
                      width: "100%",
                      padding: "10px 16px",
                      borderRadius: "8px",
                      border: "2px solid #e2e8f0",
                      fontSize: "14px",
                      transition: "all 0.2s ease",
                      backgroundColor: "#f8fafc"
                    }}
                  />
                </div>
              </div>
              <button
                onClick={testAPI}
                disabled={isLoading}
                style={{
                  width: "100%",
                  backgroundColor: isLoading ? "#94a3b8" : "#3b82f6",
                  color: "white",
                  border: "none",
                  padding: "14px 24px",
                  borderRadius: "8px",
                  cursor: isLoading ? "not-allowed" : "pointer",
                  fontSize: "16px",
                  fontWeight: "600",
                  transition: "all 0.2s ease",
                  boxShadow: "0 4px 6px -1px rgba(59, 130, 246, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px"
                }}
              >
                <span>{isLoading ? "处理中..." : "保存数据"}</span>
              </button>
            </div>
          </Block>
        </Block>
      </Scrollable>
    </Block>
  )
}
