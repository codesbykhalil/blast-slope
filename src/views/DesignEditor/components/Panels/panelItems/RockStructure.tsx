import React from "react";
import { useStyletron } from "baseui";
import { Block } from "baseui/block";
import { StatefulTooltip } from "baseui/tooltip";
import Scrollbars from "@layerhub-io/react-custom-scrollbar";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { useRockStructureStore } from "~/store/rockStructureStore";
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  resultBoxStyle,
  containerSpacingStyle
} from "~/styles/typographyStyles";


import imageA from "~/assets/images/jiegou1.png";
import imageB from "~/assets/images/jiegou2.png";
import imageC from "~/assets/images/jiegou3.png";
import imageD from "~/assets/images/jiegou4.png";
import imageE from "~/assets/images/jiegou5.png";



const rockStructures = [
  { 
    label: "完整或巨厚层状结构", 
    value: "15-18", 
    description: "完整的岩石体本或具有少数间距较宽的不连续性的块状原岩",
    image: imageA
  },
  { 
    label: "块状结构", 
    value: "12-14", 
    description: "由三组不连续面交割形成立方体状岩块，岩块间啮合良好，岩体未受扰动，结构完整",
    image: imageB
  },
  { 
    label: "较破碎结构", 
    value: "9-11", 
    description: "由四组或更多组节理系形成多面棱角状岩块，岩块间仍具有一定啮合关系，岩体已受扰动",
    image: imageC
  },
  { 
    label: "破碎/层状结构", 
    value: "6-8", 
    description: "发育有大量相互交割的不连续面，岩体经历褶皱扰动",
    image: imageD,
    cropRightWhitespace: true
  },
  { 
    label: "极破碎结构", 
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
  const setStructure = useRockStructureStore(state => state.setStructure)

  // 分值选择
  const handleScoreChange = (value: string, structureType: string) => {
    setStructure({ value: [{ value }] }, structureType)
  }


  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block
        $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.4rem 1.5rem 0.6rem",
          position: "relative",
          zIndex: 0,
        }}
      >
        <Block $style={{
          ...panelTitleContainerStyle,
          paddingBottom: "7px",
          marginBottom: "0px"
        }}>
          <span style={panelTitleNumberStyle}>5</span>
          <span style={panelTitleStyle}>岩体结构</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollbars autoHide>
        <Block padding={"0 1.2rem 0 1.5rem"}>
          {/* 子标题 */}
          <Block $style={{
            ...sectionTitleContainerStyle,
            marginTop: "0",
          }}>
            <span style={sectionTitleBarStyle}></span>
            <span style={sectionTitleStyle}>根据岩体结构选择合适分值</span>
          </Block>

          {/* 左右分栏布局 */}
          <Block $style={{
            display: "flex",
            gap: "1.5rem",
            alignItems: "stretch",
            marginBottom: "8px",
          }}>
            
            {/* 左侧：所有图片 */}
            <Block $style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}>
              {rockStructures.map((structure, index) => (
                <Block
                  key={`image-${index}`}
                  $style={{
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  {/* 图片容器 */}
                  <Block
                    $style={{
                      borderRadius: "16px",
                      overflow: "visible",
                      border: "none",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
                      padding: "4px",
                    }}
                  >
                    <Block
                      $style={{
                        position: "relative",
                        width: "100%",
                        paddingBottom: "45%",
                        overflow: "hidden",
                        borderRadius: "12px",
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
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: structure.cropRightWhitespace
                              ? "135.6%"
                              : "100%",
                            maxWidth: structure.cropRightWhitespace ? "none" : "100%",
                            height: "100%",
                            objectFit: "cover",
                            objectPosition: "left center",
                            borderRadius: "12px",
                            cursor: "pointer",
                          })}
                          alt={structure.label}
                        />
                      </StatefulTooltip>
                    </Block>
                    
                    {/* 标题 */}
                    <Block $style={{
                      padding: "2px",
                      textAlign: "center",
                      fontSize: "12px",
                      fontWeight: 500,
                      color: "#666666",
                    }}>
                      {structure.label}
                    </Block>
                  </Block>
                </Block>
              ))}
            </Block>

            {/* 右侧：独立按钮区域 */}
            <Block $style={{
              flex: "0 0 80px",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}>
              {/* 生成所有分值（18到3） */}
              {Array.from({ length: 16 }, (_, i) => 18 - i).map((value, index) => {
                // 找到当前分值对应的结构类型
                let structureIndex = -1
                rockStructures.forEach((structure, idx) => {
                  const { min, max } = calculateScoreRange(structure.value)
                  if (value >= min && value <= max) {
                    structureIndex = idx
                  }
                })
                
                const isSelected = selectedScore === value.toString()
                const baseColor = scoreColorMap[value] ?? "#7bbded"
                const inactiveColor = lightenColor(baseColor, 0.5)
                
                return (
                  <Block
                    key={value}
                    $style={{
                      width: "68px",
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: isSelected ? baseColor : inactiveColor,
                      color: isSelected ? "#fff" : "#666",
                      cursor: "pointer",
                      textAlign: "center",
                      fontSize: "0.82rem",
                      fontWeight: isSelected ? 600 : 500,
                      transition: "all 0.2s ease",
                      outline: "none",
                      borderRadius: "6px",
                      ...(isSelected && {
                        boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                        transform: "scale(1.05)",
                        zIndex: 1,
                      }),
                      ":hover": {
                        background: isSelected ? baseColor : lightenColor(baseColor, 0.35),
                        transform: isSelected ? "scale(1.05)" : "scale(1.02)",
                        zIndex: 1,
                      },
                    }}
                    onClick={() => {
                      if (structureIndex >= 0) {
                        handleScoreChange(value.toString(), `type${structureIndex}`)
                      }
                    }}
                  >
                    {value}
                  </Block>
                )
              })}
            </Block>

          </Block>

          {/* 底部分值显示区域 */}
          <Block $style={containerSpacingStyle}>
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>判定的岩体结构分值</span>
            </Block>
            
            <Block
              $style={{
                ...resultBoxStyle,
                cursor: "default",
              }}
            >
              <span style={{ color: "#333" }}>
                {selectedScore || " "}
              </span>
            </Block>
          </Block>
        </Block>
      </Scrollbars>
    </Block>
  )
}
