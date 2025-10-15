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

// 选择模式选项 - 根据图片重新组织
const selectionModeOptions = [
  // 导入和框选功能
  { id: "importContour", name: "导入轮廓线", icon: "📥", group: "import" },
  { id: "frameSelect", name: "框选按钮", icon: "🖱️", group: "select" },
  
  // 生成功能
  { id: "generateStep", name: "生成台阶面轮廓线", icon: "📐", group: "generate" },
  
  // 参数设置
  { id: "param1", name: "参数1: 坡底高程", icon: "📊", group: "params" },
  { id: "param2", name: "参数2: 超深", icon: "📊", group: "params" },
  { id: "param3", name: "参数3: 坡面倾角", icon: "📊", group: "params" }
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
  const [showSubInputs, setShowSubInputs] = useState(false) // 控制子级输入框显示
  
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
  
  // 新增参数状态
  const [paramValues, setParamValues] = useState({
    slopeBottomElevation: 0,
    superDepth: 0,
    slopeAngle: 30
  });

  // 处理选择模式切换
  const handleSelectionModeChange = (modeId: string, group: string) => {
    if (modeId === "frameSelect") {
      // 框选按钮特殊处理
      setShowSubInputs(!showSubInputs);
      setSelectedModes(prev => 
        prev.includes(modeId) 
          ? prev.filter(id => id !== modeId)
          : [...prev, modeId]
      );
    } else {
      setSelectedModes(prev => {
        if (prev.includes(modeId)) {
          return prev.filter(id => id !== modeId);
        } else {
          return [...prev, modeId];
        }
      });
    }
  }

  // 处理参数变化
  const handleParamChange = (paramName: string, value: number) => {
    setParamValues(prev => ({
      ...prev,
      [paramName]: value
    }));
  };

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
          
          {/* 主要功能区域 */}
          <Block marginBottom="1rem">
            <div className={css({
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: "8px",
              marginBottom: "16px"
            })}>
              {/* 导入轮廓线 */}
              <div
                onClick={() => handleSelectionModeChange("importContour", "import")}
                className={css({
                  cursor: "pointer",
                  padding: "12px",
                  border: "2px solid",
                  borderColor: selectedModes.includes("importContour") ? "#a1c6d4" : "transparent",
                  backgroundColor: selectedModes.includes("importContour") ? "#a1c6d4" : "#f0f8ff",
                  boxShadow: selectedModes.includes("importContour") ? "none" : "0 0 0 1px #e0e0e0",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  ":hover": {
                    borderColor: "#a1c6d4",
                    backgroundColor: selectedModes.includes("importContour") ? "#a1c6d4" : "#f5f5f5",
                  },
                })}
              >
                <div style={{ fontSize: "16px", marginBottom: "4px" }}>📥</div>
                <div style={{ fontSize: "12px", fontWeight: "500", color: selectedModes.includes("importContour") ? "#000" : "#333" }}>
                  导入轮廓线
                </div>
              </div>

              {/* 框选按钮 */}
              <div
                onClick={() => handleSelectionModeChange("frameSelect", "select")}
                className={css({
                  cursor: "pointer",
                  padding: "12px",
                  border: "2px solid",
                  borderColor: selectedModes.includes("frameSelect") ? "#a1c6d4" : "transparent",
                  backgroundColor: selectedModes.includes("frameSelect") ? "#a1c6d4" : "#f0f8ff",
                  boxShadow: selectedModes.includes("frameSelect") ? "none" : "0 0 0 1px #e0e0e0",
                  borderRadius: "8px",
                  transition: "all 0.2s",
                  textAlign: "center",
                  ":hover": {
                    borderColor: "#a1c6d4",
                    backgroundColor: selectedModes.includes("frameSelect") ? "#a1c6d4" : "#f5f5f5",
                  },
                })}
              >
                <div style={{ fontSize: "16px", marginBottom: "4px" }}>🖱️</div>
                <div style={{ fontSize: "12px", fontWeight: "500", color: selectedModes.includes("frameSelect") ? "#000" : "#333" }}>
                  框选按钮
                </div>
              </div>
            </div>

            {/* 生成台阶面轮廓线 */}
            <div
              onClick={() => handleSelectionModeChange("generateStep", "generate")}
              className={css({
                cursor: "pointer",
                padding: "12px",
                border: "2px solid",
                borderColor: selectedModes.includes("generateStep") ? "#a1c6d4" : "transparent",
                backgroundColor: selectedModes.includes("generateStep") ? "#a1c6d4" : "#f0f8ff",
                boxShadow: selectedModes.includes("generateStep") ? "none" : "0 0 0 1px #e0e0e0",
                borderRadius: "8px",
                transition: "all 0.2s",
                textAlign: "center",
                marginBottom: "16px",
                ":hover": {
                  borderColor: "#a1c6d4",
                  backgroundColor: selectedModes.includes("generateStep") ? "#a1c6d4" : "#f5f5f5",
                },
              })}
            >
              <div style={{ fontSize: "16px", marginBottom: "4px" }}>📐</div>
              <div style={{ fontSize: "12px", fontWeight: "500", color: selectedModes.includes("generateStep") ? "#000" : "#333" }}>
                生成台阶面轮廓线
              </div>
            </div>

            {/* 参数设置区域 */}
            <div className={css({
              display: "grid",
              gridTemplateColumns: "1fr",
              gap: "8px"
            })}>
              {/* 参数1: 坡底高程 */}
              <div className={css({
                padding: "12px",
                backgroundColor: "#f0f8ff",
                borderRadius: "8px",
                border: "1px solid #e0e0e0"
              })}>
                <div style={{ fontSize: "12px", fontWeight: "500", marginBottom: "8px", color: "#333" }}>
                  参数1: 坡底高程
                </div>
                <input
                  type="number"
                  value={paramValues.slopeBottomElevation}
                  onChange={(e) => handleParamChange("slopeBottomElevation", Number(e.target.value))}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "4px",
                    border: "1px solid #ddd",
                    fontSize: "12px"
                  }}
                />
              </div>

              {/* 参数2: 超深 */}
              <div className={css({
                padding: "12px",
                backgroundColor: "#f0f8ff",
                borderRadius: "8px",
                border: "1px solid #e0e0e0"
              })}>
                <div style={{ fontSize: "12px", fontWeight: "500", marginBottom: "8px", color: "#333" }}>
                  参数2: 超深
                </div>
                <input
                  type="number"
                  value={paramValues.superDepth}
                  onChange={(e) => handleParamChange("superDepth", Number(e.target.value))}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "4px",
                    border: "1px solid #ddd",
                    fontSize: "12px"
                  }}
                />
              </div>

              {/* 参数3: 坡面倾角 */}
              <div className={css({
                padding: "12px",
                backgroundColor: "#f0f8ff",
                borderRadius: "8px",
                border: "1px solid #e0e0e0"
              })}>
                <div style={{ fontSize: "12px", fontWeight: "500", marginBottom: "8px", color: "#333" }}>
                  参数3: 坡面倾角
                </div>
                <input
                  type="number"
                  value={paramValues.slopeAngle}
                  onChange={(e) => handleParamChange("slopeAngle", Number(e.target.value))}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "4px",
                    border: "1px solid #ddd",
                    fontSize: "12px"
                  }}
                />
              </div>
            </div>

            {/* 框选按钮的子级输入框 */}
            {showSubInputs && (
              <div className={css({
                marginTop: "16px",
                padding: "12px",
                backgroundColor: "#f8f9fa",
                borderRadius: "8px",
                border: "1px solid #e0e0e0"
              })}>
                <div style={{ fontSize: "12px", fontWeight: "500", marginBottom: "12px", color: "#333" }}>
                  框选按钮子级输入
                </div>
                <div className={css({
                  display: "grid",
                  gridTemplateColumns: "repeat(2, 1fr)",
                  gap: "12px"
                })}>
                  <div>
                    <label style={{ fontSize: "11px", color: "#666", marginBottom: "4px", display: "block" }}>
                      上台阶点输入
                    </label>
                    <input
                      type="text"
                      placeholder="输入上台阶点"
                      style={{
                        width: "100%",
                        padding: "6px",
                        borderRadius: "4px",
                        border: "1px solid #ddd",
                        fontSize: "11px"
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "11px", color: "#666", marginBottom: "4px", display: "block" }}>
                      下台阶点输入
                    </label>
                    <input
                      type="text"
                      placeholder="输入下台阶点"
                      style={{
                        width: "100%",
                        padding: "6px",
                        borderRadius: "4px",
                        border: "1px solid #ddd",
                        fontSize: "11px"
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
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
