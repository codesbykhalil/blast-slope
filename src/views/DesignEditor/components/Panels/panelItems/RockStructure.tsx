import React from "react";
import { useStyletron } from "baseui";
import { Block } from "baseui/block";
import { StatefulTooltip } from "baseui/tooltip";
import { Select } from "baseui/select";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { useRockStructureStore } from "~/store/rockStructureStore";

import imageA from "~/assets/images/structureA.jpg";
import imageB from "~/assets/images/structureB.jpg";
import imageC from "~/assets/images/structureC.jpg";
import imageD from "~/assets/images/structureD.jpg";
import imageE from "~/assets/images/structureE.jpg";



const rockStructures = [
  { 
    label: "完整或巨厚层状结构(18-15)", 
    value: "15-18", 
    description: "完整的岩石体本或具有少数间距较宽的不连续性的块状原岩",
    image: imageA
  },
  { 
    label: "块状结构(15-12)", 
    value: "12-14", 
    description: "由三组不连续面交割形成立方体状岩块，岩块间啮合良好，岩体未受扰动，结构完整",
    image: imageB
  },
  { 
    label: "较破碎结构(12-9)", 
    value: "9-11", 
    description: "由四组或更多组节理系形成多面棱角状岩块，岩块间仍具有一定啮合关系，岩体已受扰动",
    image: imageC
  },
  { 
    label: "破碎/层状结构(9-6)", 
    value: "6-8", 
    description: "发育有大量相互交割的不连续面，岩体经历褶皱扰动",
    image: imageD
  },
  { 
    label: "极破碎结构（6-3）", 
    value: "3-5", 
    description: "由棱角状及次圆状岩屑混杂组成，碎屑间几乎无啮合作用",
    image: imageE
  }
]

// 颜色工具函数
const hexToRgb = (hex: string) => {
  const normalized = hex.replace("#", "")
  const bigint = parseInt(normalized, 16)
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  }
}

const rgbToHex = ({ r, g, b }: { r: number; g: number; b: number }) => {
  const toHex = (value: number) => value.toString(16).padStart(2, "0")
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

const interpolateColor = (start: string, end: string, factor: number) => {
  const startRgb = hexToRgb(start)
  const endRgb = hexToRgb(end)
  const r = Math.round(startRgb.r + (endRgb.r - startRgb.r) * factor)
  const g = Math.round(startRgb.g + (endRgb.g - startRgb.g) * factor)
  const b = Math.round(startRgb.b + (endRgb.b - startRgb.b) * factor)
  return rgbToHex({ r, g, b })
}

const lightenColor = (hex: string, amount: number) => {
  const { r, g, b } = hexToRgb(hex)
  const mix = (channel: number) => Math.round(channel + (255 - channel) * amount)
  return rgbToHex({ r: mix(r), g: mix(g), b: mix(b) })
}

const generateScoreColorMap = () => {
  const startColor = "#00c4cc"
  const endColor = "#7a2de7"
  const steps = 16 // scores 18 -> 3
  const palette = Array.from({ length: steps }, (_, idx) =>
    interpolateColor(startColor, endColor, idx / (steps - 1))
  )
  const scoreMap: Record<number, string> = {}
  palette.forEach((color, idx) => {
    const score = 18 - idx
    scoreMap[score] = color
  })
  return scoreMap
}

const scoreColorMap = generateScoreColorMap()


// 辅助函数：计算分值范围
const calculateScoreRange = (valueRange: string) => {
  const [min, max] = valueRange.split("-").map(Number)
  return { min, max, count: max - min + 1 }
}

// 辅助函数：计算按钮高度（统一高度）
//const calculateButtonHeight = (count: number) => {
// //return 45 // 统一高度为45px
//}

// 辅助函数：生成分值按钮数据
const generateScoreButtons = (valueRange: string) => {
  const { min, max } = calculateScoreRange(valueRange)
  return Array.from({ length: max - min + 1 }, (_, i) => max - i)
}

export default function () {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()

  const activeType = useRockStructureStore(state => state.activeType)
  const selectedScore = useRockStructureStore(state => state.selectedScore)
  const rockClassification = useRockStructureStore(state => state.rockClassification)
  const setStructure = useRockStructureStore(state => state.setStructure)
  const setRockClassification = useRockStructureStore(state => state.setRockClassification)
  const resetStructure = useRockStructureStore(state => state.resetStructure)

  // 分值选择
  const handleScoreChange = (params: any, structureType: string) => {
    const selectedValue = params.value[0]?.value
    setStructure({ value: [{ value: selectedValue }] }, structureType)
  }

  const handleReset = () => {
    resetStructure()
  }


  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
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
          }}>5</span>
          <span style={{
            fontSize: "20px",
            fontWeight: "bold",
          }}>岩体结构</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
      <Block padding={"0 1rem 0"}>
          {/* 左右分栏布局 */}
          <Block $style={{
            display: "flex",
            gap: "0.8rem",
            alignItems: "flex-start",
            paddingLeft: "1rem",  // 额外的左间距，只影响图片和按钮区域
          }}>
            
            {/* 左侧：所有图片 */}
            <Block $style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "0.4rem",
            }}>
              {rockStructures.map((structure, index) => (
                <Block
                  key={`image-${index}`}
                  $style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.2rem"
                  }}
                >
                  <Block
                    $style={{
                      padding: "5px",
                      borderRadius: "6px",
                      border: `1px solid ${theme.colors.borderOpaque}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <StatefulTooltip
                      content={structure.description}
                      placement="right"
                      overrides={{
                        Body: {
                          style: {
                            backgroundColor: "rgba(120, 120, 120, 0.85)",
                            color: "#ffffff",
                            padding: "4px 8px",
                            borderRadius: "8px",
                            maxWidth: "140px",
                            fontSize: "15px",
                            lineHeight: "1.5",
                            whiteSpace: "normal",
                            wordBreak: "break-word",
                            textAlign: "left",
                            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
                            zIndex: 1000,
                            border: "none",
                          }
                        },
                        Inner: {
                          style: {
                            backgroundColor: "transparent",
                            color: "#ffffff",
                            padding: "0",
                          }
                        },
                        Arrow: {
                          style: {
                            fill: "rgba(120, 120, 120, 0.85)",
                          }
                        }
                      }}
                    >
                      <img
                        src={structure.image}
                        className={css({
                          width: "100%",
                          height: "110px",
                          objectFit: "contain",
                          cursor: "pointer",
                          borderRadius: "4px"
                        })}
                        alt={structure.label}
                      />
                    </StatefulTooltip>
                  </Block>

                  <Block $style={{
                    background: "transparent",
                    color: "#000000",
                    padding: "0.1rem 0",
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    fontWeight: 600,
                    fontSize: "0.7rem",
                  }}>
                    {(() => {
                      // 分离文字和数字部分（支持中文括号和英文括号）
                      const match = structure.label.match(/^(.+?)[(（]([^)）]+)[)）]$/);
                      if (match) {
                        const [, text, numbers] = match;
                        // 获取原始括号（中文或英文）
                        const originalLabel = structure.label;
                        const isChineseBracket = originalLabel.includes('（');
                        const bracketOpen = isChineseBracket ? '（' : '(';
                        const bracketClose = isChineseBracket ? '）' : ')';
                        return (
                          <span>{text}{bracketOpen}{numbers}{bracketClose}</span>
                        );
                      }
                      // 如果没有匹配到括号格式，直接显示原文本
                      return <span>{structure.label}</span>;
                    })()}
                  </Block>
                </Block>
              ))}
            </Block>

            {/* 右侧：所有分值按钮 */}
            <Block $style={{
              marginTop: "0",
              flex: "0 0 90px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "7px",
            }}>
              {rockStructures.map((structure, index) => {
                const scoreButtons = generateScoreButtons(structure.value)
                return scoreButtons.map((value) => {
                  const isSelected = activeType === `type${index}` && selectedScore === value.toString()
                  const baseColor = scoreColorMap[value] ?? "#7bbded"
                  const inactiveColor = lightenColor(baseColor, 0.35)
                  return (
                  <Block
                    key={value}
                    $style={{
                      width: "62px",
                      height: "40px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: isSelected ? baseColor : inactiveColor,
                      color: isSelected ? "#fff" : "#1f2933",
                      border: isSelected
                        ? "1px solid rgba(255,255,255,0.85)"
                        : "1px solid rgba(255,255,255,0.55)",
                      borderRadius: "9px",
                      cursor: "pointer",
                      textAlign: "center",
                      fontSize: "0.82rem",
                      fontWeight: isSelected ? 600 : 500,
                      transition: "all 0.3s ease",
                      margin: "0",
                      outline: "none",
                      boxShadow: isSelected
                        ? "0 4px 11px rgba(0,0,0,0.14), 0 0 0 2px rgba(255,255,255,0.3)"
                        : "0 2px 6px rgba(0,0,0,0.08)"
                    }}
                    onClick={() => {
                      handleScoreChange({ value: [{ value: value.toString() }] }, `type${index}`)
                    }}
                  >
                    {value}
                  </Block>
                  )
                })
              })}
            </Block>

          </Block>

          {/* 底部分值显示区域 */}
          <Block marginBottom="1rem">
            {/* 标题文字 */}
            <Block
              $style={{
                fontSize: "14px",
                fontWeight: "bold",
                marginTop: "0.5rem",
                marginBottom: "6px",
                color: "#000000",
                display: "flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              <span style={{
                width: "6px",
                height: "16px",
                backgroundColor: "rgb(41, 49, 55)",
                borderRadius: "3px",
                display: "inline-block"
              }}></span>
              判定的岩体结构分值：
            </Block>
            
            {/* 分值显示框 */}
            <Block
              onClick={selectedScore ? handleReset : undefined}
              $style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: "0.6rem",
                backgroundColor: "#E9E9EC",
                borderRadius: "999px",
                border: "none",
                cursor: selectedScore ? "pointer" : "default",
                transition: "all 0.2s",
                position: "relative"
              }}
            >
              <span style={{
                fontSize: "14px",
                fontWeight: 'bold',
                width: '60px',
                textAlign: 'center',
                margin: 'auto',
                color: '#000000'
              }}>
                {selectedScore || "0"}
              </span>
            </Block>
          </Block>

          {/* 围岩等级选择区域 */}
          <Block marginBottom="1rem">
            {/* 标题文字 */}
            <Block
              $style={{
                fontSize: "14px",
                fontWeight: "bold",
                marginTop: "0.5rem",
                marginBottom: "6px",
                color: "#000000",
                display: "flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              <span style={{
                width: "6px",
                height: "16px",
                backgroundColor: "rgb(41, 49, 55)",
                borderRadius: "3px",
                display: "inline-block"
              }}></span>
              围岩等级：
            </Block>
            
            {/* 下拉菜单 */}
            <Select
              options={[
                { id: "1", label: "1级" },
                { id: "2", label: "2级" },
                { id: "3", label: "3级" },
                { id: "4", label: "4级" },
                { id: "5", label: "5级" }
              ]}
              value={rockClassification ? [{ id: rockClassification, label: `${rockClassification}级` }] : []}
              placeholder="请选择围岩等级"
              onChange={({ value }) => {
                if (value.length > 0) {
                  setRockClassification(value[0].id as string)
                } else {
                  setRockClassification("")
                }
              }}
              overrides={{
                ControlContainer: {
                  style: {
                    backgroundColor: "#E9E9EC",
                    borderRadius: "999px",
                    border: "none",
                    padding: "0.6rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.2s",
                  },
                },
                ValueContainer: {
                  style: {
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0",
                  },
                },
                SingleValue: {
                  style: {
                    fontSize: "14px",
                    fontWeight: "bold",
                    color: "#000000",
                    textAlign: "center",
                    width: "60px",
                    margin: "auto",
                  },
                },
                Placeholder: {
                  style: {
                    fontSize: "14px",
                    fontWeight: "bold",
                    color: "#000000",
                    textAlign: "center",
                    width: "60px",
                    margin: "auto",
                  },
                },
                InputContainer: {
                  style: {
                    margin: "0",
                    padding: "0",
                  },
                },
                Input: {
                  style: {
                    fontSize: "14px",
                    fontWeight: "bold",
                    color: "#000000",
                    textAlign: "center",
                  },
                },
                DropdownListItem: {
                  style: {
                    ':hover': {
                      backgroundColor: '#1976d2'
                    }
                  }
                },
                OptionContent: {
                  style: {
                    ':hover': {
                      color: '#ffffff'
                    }
                  }
                }
              }}
            />
          </Block>
        </Block>
      </Scrollable>
    </Block>
  )
}
