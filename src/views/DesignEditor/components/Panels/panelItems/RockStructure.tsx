import React, { act, useEffect } from "react";
import { useStyletron } from "baseui";
import { Block } from "baseui/block";
import { Bold } from "lucide-react";
import { Select } from "baseui/select";
import { Button, SIZE } from "baseui/button";
import { StatefulTooltip } from "baseui/tooltip";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { useRockStructureStore } from "~/store/rockStructureStore";

import cookie from "js-cookie";

import imageA from "~/assets/images/structureA.jpg";
import imageB from "~/assets/images/structureB.jpg";
import imageC from "~/assets/images/structureC.jpg";
import imageD from "~/assets/images/structureD.jpg";
import imageE from "~/assets/images/structureE.jpg";
import { color } from "echarts";


const rockStructures = [
  { 
    label: "I-完整：整体状、巨厚层状", 
    value: "15-18", 
    description: "完整的岩石体本或具有少数间距较宽的不连续性的块状原岩",
    image: imageA
  },
  { 
    label: "II-较完整：块状、厚层状", 
    value: "12-15", 
    description: "由节理、裂隙、层面三个相交的不连续集形成的立方体块组成的良好切割的未扰动岩体",
    image: imageB
  },
  { 
    label: "III-较破碎：裂隙块状、薄层状", 
    value: "9-12", 
    description: "由节理、裂隙、层面、劈理或多个节理组形成的具有多棱角块的闭锁、部分扰动岩体",
    image: imageC
  },
  { 
    label: "IV-破碎：裂隙块状、碎裂状", 
    value: "6-9", 
    description: "由许多相交的不连续集合形成的角块状褶皱、连续不断的层理面或片理",
    image: imageD
  },
  { 
    label: "V-极破碎：散体状", 
    value: "3-6", 
    description: "严重破碎的散体结构岩体，含有棱角分明和圆形的岩石碎片",
    image: imageE
  }
]

interface StructureOption {
  label: string
  value: string
  structureType?: string
}

export default function () {
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()

  const activeType = useRockStructureStore(state => state.activeType)
  const selectedScore = useRockStructureStore(state => state.selectedScore)
  const setStructure = useRockStructureStore(state => state.setStructure)
  const resetStructure = useRockStructureStore(state => state.resetStructure)

  // 分值选择
  const handleScoreChange = (params: any, structureType: string) => {
    const selectedValue = params.value[0]?.value
    setStructure({ value: [{ value: selectedValue }] }, structureType)
  }

  const handleReset = () => {
    resetStructure()
  }

  // 文件上传
  // const handlePointCloudUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
  //   const file = event.target.files?.[0]
  //   if (file) {
  //     // 测试xyz文件上传逻辑
  //     console.log('上传点云文件:', file)
  //   }
  // }

  // const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
  //   const file = event.target.files?.[0]
  //   if (file) {
  //     // 测试图片文件上传逻辑
  //     console.log('上传图片:', file)
  //   }
  // }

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
          }}>3</span>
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
      <Block padding={"0 1.5rem 0"}>
        {rockStructures.map((structure, index) => (
            <Block
              key={index}
              $style={{
                marginBottom: "0.6rem",
                padding: "1rem",
                border: `1px solid ${theme.colors.borderOpaque}`,
                borderRadius: "8px",
                display: "flex",
                opacity: 1,
                alignItems: "center",
                position: "relative",
                height: "240px",
                gap: "2rem",
              }}
            >
              {/* 左侧：图片区域和标题 */}
              <Block $style={{
                width: "60%",
                display: "flex",
                flexDirection: "column",
                height: "220px",
                borderRadius: "8px",
                overflow: "hidden"
              }}>
                {/* 图片 */}
                <Block $style={{
                  flex: 1,
                  borderRadius: "8px 8px 0 0",
                  overflow: "hidden",
                  border: `1px solid ${theme.colors.borderOpaque}`
                }}>
                  <img
                    src={structure.image}
                    className={css({ 
                      width: "100%", 
                      height: "100%", 
                      objectFit: "cover" 
                    })}
                    alt={structure.label}
                  />
                </Block>
                {/* 标题 */}
                <Block $style={{
                  padding: "10px",
                  background: "#a1c6d4",
                  fontWeight: 500,
                  fontSize: "0.9rem",
                  borderRadius: "0 0 8px 8px",
                  textAlign: "center",
                  borderLeft: `1px solid ${theme.colors.borderOpaque}`,
                  borderRight: `1px solid ${theme.colors.borderOpaque}`,
                  borderBottom: `1px solid ${theme.colors.borderOpaque}`
                }}>
                  {structure.label}
                </Block>
              </Block>

              {/* 分隔线 */}
              <Block $style={{
                width: "1px",
                height: "220px",
                background: "#d0d0d0",
                margin: "0 0.4rem",
              }}/>

              {/* 右侧：分值按钮区域 */}
              <Block $style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100px",
                borderRadius: "8px",
                padding: "0",
                height: "224px",
                marginRight: "0.1rem"
              }}>
                {Array.from(
                  { length: parseInt(structure.value.split("-")[1]) - parseInt(structure.value.split("-")[0]) + 1 },
                  (_, i) => {
                    const reversedIndex = (parseInt(structure.value.split("-")[1]) - parseInt(structure.value.split("-")[0])) - i;
                    const value = (parseInt(structure.value.split("-")[0]) + reversedIndex).toString();
                    
                    const isFirst = i === 0;
                    const isLast = i === (parseInt(structure.value.split("-")[1]) - parseInt(structure.value.split("-")[0])); // 视觉上的最下面一个
                    
                    return (
                      <Block
                        key={value}
                        $style={{
                          width: "100%",
                          height: "42px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: activeType === `type${index}` && selectedScore === value ? "#a3c287" : "#c1d7b2",
                          color: activeType === `type${index}` && selectedScore === value ? "#222" : "#555",
                          border: "none",
                          borderRadius: "6px",
                          cursor: "pointer",
                          textAlign: "center",
                          fontSize: "1rem",
                          fontWeight: 500,
                          transition: "background-color 0.2s, color 0.2s",
                          margin: "4px 0",
                          outline: "none",
                          boxShadow: activeType === `type${index}` && selectedScore === value ? "0 2px 4px rgba(0,0,0,0.1)" : "none"
                        }}
                        onClick={() => {
                          handleScoreChange({ value: [{ value }] }, `type${index}`)
                        }}
                      >
                        {value}
                      </Block>
                    );
                  }
                )}
              </Block>
            </Block>
          ))}

          {/* 上传按钮显示区域 */}
          {/* <Block marginBottom="2rem">
            <StatefulTooltip content="支持XYZ格式">
              <Button
                size={SIZE.compact}
                onClick={() => {
                  const input = document.createElement('input')
                  input.type = 'file'
                  input.accept = '.xyz'
                  input.onchange = handlePointCloudUpload as any
                  input.click()
                }}
                overrides={{ Root: {
                  style: {
                    width: "100%",
                    color: '#000000',
                    marginBottom: "1rem",
                    backgroundColor: '#c1d7b2',
                    ':hover': {
                      backgroundColor: '#a3c287'
                    }
                  } } }}
              >
                上传激光点云文件
              </Button>
            </StatefulTooltip>
            <StatefulTooltip content="支持JPG, PNG, JPEG格式">
              <Button
                size={SIZE.compact}
                onClick={() => {
                  const input = document.createElement('input')
                  input.type = 'file'
                  input.accept = '.jpg,.jpeg,.png'
                  input.onchange = handlePhotoUpload as any
                  input.click()
                }}
                overrides={{ Root: {
                  style: {
                    width: "100%",
                    color: '#000000',
                    marginBottom: "1rem",
                    backgroundColor: '#c1d7b2',
                    ':hover': {
                      backgroundColor: '#a3c287'
                    }
                  } } }}
              >
                上传数码照片
              </Button>
            </StatefulTooltip>
          </Block> */}
          {/* 底部分值显示区域 */}
          <Block marginBottom="2rem">
            {/* 标题文字 */}
            <Block
              $style={{
                fontSize: "16px",
                fontWeight: "bold",
                marginBottom: "8px",
                color: "#000000",
                display: "flex",
                alignItems: "center",
                gap: "8px"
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
                padding: "1rem",
                backgroundColor: "#ffffff",
                borderRadius: "8px",
                cursor: selectedScore ? "pointer" : "default",
                transition: "all 0.2s",
                position: "relative",
                ':hover': selectedScore ? {
                  backgroundColor: "#a1c6d4"
              } : {}
              }}
            >
              <span style={{ 
                fontSize: '16px', 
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
        </Block>
      </Scrollable>
    </Block>
  )
}
