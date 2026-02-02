import React , { useState, useEffect } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import { useEditor } from "@layerhub-io/react"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { Modal } from "baseui/modal"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  resultBoxStyle,
  containerSpacingStyle
} from "~/styles/typographyStyles"

import cucao3 from "~/assets/images/cucao3.png"
import cucao4 from "~/assets/images/cucao4.png"
import cucao5 from "~/assets/images/cucao5.png"

import fenghua3 from "~/assets/images/fenghua3.png"
import fenghua4 from "~/assets/images/fenghua4.png"
import fenghua5 from "~/assets/images/fenghua5.png"

import jiaojie3 from "~/assets/images/jiaojie3.png"
import jiaojie4 from "~/assets/images/jiaojie4.png"
import jiaojie5 from "~/assets/images/jiaojie5.png"

import cookie from "js-cookie"
import { useRockStructureFaceStore } from '~/store/rockStructureFaceStore'

interface OptionItem {
  name: string
  value: number
  image: string
  structureType?: string
}

const roughnessOptions: OptionItem[] = [
  { name: "粗糙", value: 3, image: cucao3 },
  { name: "波状", value: 4, image: cucao4 },
  { name: "崎岖", value: 5, image: cucao5 },
]

const weatheringOptions: OptionItem[] = [
  { name: "中风化", value: 3, image: fenghua3 },
  { name: "微风化", value: 4, image: fenghua4 },
  { name: "未风化", value: 5, image: fenghua5 },
]

const cementingOptions: OptionItem[] = [
  { name: "中胶结", value: 3, image: jiaojie3 },
  { name: "强胶结", value: 4, image: jiaojie4 },
  { name: "极强胶结", value: 5, image: jiaojie5 },
]

// 公共样式常量
const commonStyles = {
  // 选项卡片容器样式 - 简洁阴影风格
  optionCard: (isSelected: boolean, isDisabled: boolean) => ({
    borderRadius: "18px", // 外圆角
    overflow: "visible",
    border: "none",
    backgroundColor: "#ffffff",
    transition: "all 0.2s ease",
    position: "relative" as const,
    opacity: isDisabled ? 0.5 : 1,
    cursor: "default",
    display: "flex",
    flexDirection: "column" as const,
    padding: "4px",
    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)", // 去除选中时的蓝色阴影
  }),
  
  // 图片容器样式 - 正方形，无边框
  imageContainer: {
    position: "relative" as const,
    width: "100%",
    paddingBottom: "100%",
    overflow: "hidden",
    borderRadius: "14px", // 内圆角 (外圆角16px - 内边距4px = 12px)
  },
  
  // 图片样式
  optionImage: (isDisabled: boolean, type?: 'roughness' | 'weathering' | 'cementing') => ({
    position: "absolute" as const,
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    objectFit: (type === 'roughness' ? "contain" : "cover") as const,
    borderRadius: "0",
    filter: isDisabled ? "grayscale(100%)" : "none",
  }),
  
  // 按钮容器样式
  buttonContainer: {
    width: "100%",
    padding: "4px 0 0 0",
    borderTop: "none",
  },
  
  // 按钮样式
  buttonStyle: (isDisabled: boolean, isSelected: boolean) => ({
    width: "100%",
    padding: "4px 8px",
    height: "28px",
    fontSize: "12px",
    fontWeight: 500,
    border: "none",
    borderRadius: "14px", // 按钮圆角与图片容器保持一致
    backgroundColor: isSelected ? "#2855fc" : "#f5f5f5",
    color: isSelected ? "#ffffff" : "#666666",
    cursor: isDisabled ? "not-allowed" : "pointer",
    transition: "all 0.2s",
    boxShadow: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    ":hover": {
      backgroundColor: isDisabled 
        ? (isSelected ? "#2855fc" : "#f5f5f5") 
        : (isSelected ? "#1e3fd1" : "#e8e8e8"),
      transform: isDisabled ? "none" : "translateY(-1px)",
      boxShadow: isDisabled 
        ? "none"
        : (isSelected ? "0 2px 4px rgba(40, 85, 252, 0.2)" : "0 2px 4px rgba(0, 0, 0, 0.1)"),
    },
    ":active": {
      transform: isDisabled ? "none" : "translateY(0)",
    },
  }),
}

// 选项卡组件
const OptionCard = ({ 
  option,
  type,
  isSelected,
  isDisabled,
  onClick,
  onZoomClick,
  css
}: {
  option: OptionItem
  type: 'roughness' | 'weathering' | 'cementing'
  isSelected: boolean
  isDisabled: boolean
  onClick: () => void
  onZoomClick: (image: string) => void
  css: (styles: any) => string
}) => {
  return (
    <div className={css(commonStyles.optionCard(isSelected, isDisabled))}>
      {/* 图片容器 - 正方形 */}
      <div className={css(commonStyles.imageContainer)}>
        {/* 缩放按钮 - 仅在粗糙程度显示 */}
        {type === 'roughness' && (
          <div
            onClick={(e) => {
              e.stopPropagation()
              onZoomClick(option.image)
            }}
            className={css({
              position: "absolute",
              top: "4px",
              right: "4px",
              width: "24px",
              height: "24px",
              backgroundColor: "#E9E9EC",
              borderRadius: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              zIndex: 10,
              transition: "all 0.2s",
              ":hover": {
                backgroundColor: "#D0D0D5",
              }
            })}
          >
            {/* 对角直角线条图标 - 左下和右上 */}
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* 左下角直角 */}
              <path d="M1 13V9M1 13H5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              {/* 右上角直角 */}
              <path d="M13 1V5M13 1H9" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        )}
        <img
          src={option.image}
          className={css(commonStyles.optionImage(isDisabled, type))}
        />
      </div>
      {/* 按钮容器 */}
      <div className={css(commonStyles.buttonContainer)}>
        {/* 视觉按钮 - 点击触发选择 */}
        <button
          onClick={onClick}
          disabled={isDisabled}
          className={css(commonStyles.buttonStyle(isDisabled, isSelected))}
        >
          {option.name}
        </button>
      </div>
    </div>
  );
}

export default function RockStructureFace() {
  const editor = useEditor()
  const [css, theme] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  
  const selectedValues = useRockStructureFaceStore(state => state.selectedValues)
  const setSelectedValue = useRockStructureFaceStore(state => state.setSelectedValue)
  const resetValues = useRockStructureFaceStore(state => state.resetValues)
  
  // 图片放大查看状态
  const [zoomedImage, setZoomedImage] = useState<string | null>(null)
  const [isZoomModalOpen, setIsZoomModalOpen] = useState(false)
  
  // 计算总分
  const totalScore = Object.values(selectedValues).reduce((a, b) => a + b, 0)

  const handleSelect = (type: 'roughness' | 'weathering' | 'cementing', option: OptionItem) => {
    setSelectedValue(type, option.value)
      const storeState = useRockStructureFaceStore.getState()
      cookie.set('rock_face_score', JSON.stringify({...storeState.selectedValues, [type]: option.value}), { expires: 7 })
      console.log("全局状态更新:", {...storeState.selectedValues, [type]: option.value})
    }

  const handleZoomClick = (image: string) => {
    setZoomedImage(image)
    setIsZoomModalOpen(true)
  }

  const handleCloseZoomModal = () => {
    setIsZoomModalOpen(false)
    setZoomedImage(null)
  }
  
  const OptionSection = ({ title, type, options }: { 
    title: string; 
    type: 'roughness' | 'weathering' | 'cementing';
    options: OptionItem[] 
  }) => {
    const isSelected = (value: number) => selectedValues[type] === value;
    const isDisabled = () => false;
    
    return (
      <Block $style={containerSpacingStyle} paddingRight="0.2rem">
        {/* 标题与分值部分 */}
        <Block $style={sectionTitleContainerStyle}>
          <span style={sectionTitleBarStyle}></span>
          <span style={sectionTitleStyle}>{title}</span>
        </Block>
        
        {/* 选项列表 */}
        <div className={css({
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: "10px",
        })}>
          {options.map((option, index) => (
            <OptionCard
              key={index}
              option={option}
              type={type}
              isSelected={isSelected(option.value)}
              isDisabled={isDisabled()}
              onClick={() => handleSelect(type, option)}
              onZoomClick={() => handleZoomClick(option.image)}
              css={css}
            />
          ))}
        </div>
      </Block>
    );
  }
  return (
    // 整个侧边栏容器
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* 顶部标题区域容器 */}
      <Block>
        {/* 标题和关闭按钮行 */}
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
            marginBottom: "0px"
          }}>
            <span style={panelTitleNumberStyle}>6</span>
            <span style={panelTitleStyle}>岩石结构面</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      
      {/* 可滚动的内容区域 */}
      <Scrollable>
        {/* 内容区域容器 */}
        <Block padding={"0 1.5rem 0"}>
          <OptionSection title="粗糙程度" type="roughness" options={roughnessOptions} />
          <OptionSection title="风化程度" type="weathering" options={weatheringOptions} />
          <OptionSection title="胶结程度" type="cementing" options={cementingOptions} />
          {/* 底部总分显示区域 */}
          <Block $style={containerSpacingStyle}>
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>判定的岩石结构面分值</span>
            </Block>
            
            {/* 分值显示框*/}
            <Block
              $style={{
                ...resultBoxStyle,
                cursor: "default",
              }}
            >
              <span style={{ color: "#333" }}>
                {totalScore || " "}
              </span>
            </Block>
          </Block>
        </Block>
      </Scrollable>
      
      {/* 图片放大查看模态框 */}
      <Modal
        onClose={handleCloseZoomModal}
        isOpen={isZoomModalOpen}
        closeable
        size="auto"
        overrides={{
          Dialog: {
            style: {
              background: "transparent",
              boxShadow: "none",
            }
          }
        }}
      >
        <div className={css({
          background: "#E5E5E8",
          borderRadius: "8px",
          padding: "12px",
          // boxShadow: "0 4px 24px rgba(0,0,0,0.18)",
          maxWidth: "90vw",
          maxHeight: "90vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        })}>
          {zoomedImage && (
            <img
              src={zoomedImage}
              alt="放大查看"
              className={css({
                maxWidth: "85vw",
                maxHeight: "85vh",
                objectFit: "contain",
              })}
            />
          )}
        </div>
      </Modal>
    </Block>
  )
}
