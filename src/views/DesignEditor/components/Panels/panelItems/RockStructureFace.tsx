import React , { useState, useEffect } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Expand from "~/components/Icons/toolbar/Expand"
import Scrollable from "~/components/Scrollable"
import { useEditor } from "@layerhub-io/react"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { StatefulTooltip } from "baseui/tooltip"
import { Modal } from "baseui/modal"

import cucao1 from "~/assets/images/cucao1.png"
import cucao2 from "~/assets/images/cucao2.png"
import cucao3 from "~/assets/images/cucao3.png"
import cucao4 from "~/assets/images/cucao4.png"
import cucao5 from "~/assets/images/cucao5.png"

import fenghua1 from "~/assets/images/fenghua1.png"
import fenghua2 from "~/assets/images/fenghua2.png"
import fenghua3 from "~/assets/images/fenghua3.png"
import fenghua4 from "~/assets/images/fenghua4.png"
import fenghua5 from "~/assets/images/fenghua5.png"

import jiaojie1 from "~/assets/images/jiaojie1.png"
import jiaojie2 from "~/assets/images/jiaojie2.png"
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
  // { name: "平直", value: 1, image: cucao1 },
  // { name: "稍凹凸", value: 2, image: cucao2 },
  { name: "粗糙", value: 3, image: cucao3 },
  { name: "波状", value: 4, image: cucao4 },
  { name: "崎岖", value: 5, image: cucao5 },
]

const weatheringOptions: OptionItem[] = [
  // { name: "全风化", value: 1, image: fenghua1 },
  // { name: "强风化", value: 2, image: fenghua2 },
  { name: "中风化", value: 3, image: fenghua3 },
  { name: "微风化", value: 4, image: fenghua4 },
  { name: "未风化", value: 5, image: fenghua5 },
]

const cementingOptions: OptionItem[] = [
  // { name: "无胶结", value: 1, image: jiaojie1 },
  // { name: "弱胶结", value: 2, image: jiaojie2 },
  { name: "中胶结", value: 3, image: jiaojie3 },
  { name: "强胶结", value: 4, image: jiaojie4 },
  { name: "极强胶结", value: 5, image: jiaojie5 },
]

// 公共样式
const commonStyles = {
  optionCard: (isSelected: boolean, isDisabled: boolean) => ({
    cursor: isDisabled ? "not-allowed" : "pointer",
    overflow: "hidden",
    transition: "all 0.2s",
    position: "relative",
    border: "2px solid",
    borderColor: isSelected ? "#90caf9" : "transparent",
    boxShadow: isSelected ? "none" : "0 0 0 1px #e0e0e0",
    borderRadius: "8px",
    opacity: isDisabled ? 0.5 : 1,
    backgroundColor: isSelected ? "#90caf9" : "transparent",
    ":hover": {
      borderColor: isDisabled ? "transparent" : "#90caf9",
      backgroundColor: isDisabled ? "transparent" : "#f5f5f5",
    },
  }),
  optionImage: (isDisabled: boolean, type?: 'roughness' | 'weathering' | 'cementing') => ({
    width: "100%",
    height: "80px",
    objectFit: type === 'roughness' ? "contain" : "cover",
    marginBottom: "4px",
    filter: isDisabled ? "#a6d8e2" : "none",
  }),
  optionText: (isDisabled: boolean) => ({
    fontSize: "12px",
    textAlign: "center",
    color: isDisabled ? "#999" : "black",
    padding: "0 4px 8px",
  })
}

// 选项卡组件
const OptionCard = ({ 
  option,
  type,
  isSelected,
  isDisabled,
  onClick,
  onZoomClick,
  showTooltip,
  css
}: {
  option: OptionItem
  type: 'roughness' | 'weathering' | 'cementing'
  isSelected: boolean
  isDisabled: boolean
  onClick: () => void
  onZoomClick: (image: string) => void
  showTooltip: boolean
  css: (styles: any) => string
}) => {
  const card = (
    <div
      onClick={onClick}
      className={css(commonStyles.optionCard(isSelected, isDisabled))}
    >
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
              backgroundColor: "#E9E9EC",
            }
          })}
        >
          <div style={{ color: "white" }}>
            <Expand size={14} />
          </div>
        </div>
      )}
      <img
        src={option.image}
        className={css(commonStyles.optionImage(isDisabled, type))}
      />
      <div className={css(commonStyles.optionText(isDisabled))}>
        {option.name}
      </div>
    </div>
  );

  // 仅在粗糙程度部分显示提示
  return showTooltip ? (
    <StatefulTooltip content="判定范围:10cm" showArrow placement="top">
      {card}
    </StatefulTooltip>
  ) : card;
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

  const handleReset = () => {
    resetValues()
    cookie.remove('rock_face_score')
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
      <Block marginBottom="1.5rem" paddingRight="0.2rem">
        {/* 标题与分值部分 */}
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
            backgroundColor: '#e3f2fd',
            borderRadius: '4px',
            padding: '2px 6px'
          }}>
            {title}
          </span>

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
              showTooltip={type === 'roughness'}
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
            padding: "1.4rem 1.5rem",
          }}
        >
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
            }}>6</span>
            <span style={{
              fontSize: "20px",
              fontWeight: "bold",
            }}>岩石结构面</span>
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
          <Block marginBottom="1.5rem">
            {/* 标题文字 */}
            <Block
              $style={{
                fontSize: "16px",
                fontWeight: 500,
                marginBottom: "8px",
                color: "black",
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
              判定的岩体结构面分值：
            </Block>
            {/* 分值显示框 */}
            <Block
              onClick={totalScore ? handleReset : undefined}
              $style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
                backgroundColor: '#E9E9EC',
                borderRadius: '999px',
                border: 'none',
                cursor: totalScore ? 'pointer' : 'default',
                transition: 'all 0.2s'
              }}
            >
              <span style={{ 
                fontSize: '12px', 
                fontWeight: 500,
                width: '60px',
                textAlign: 'center',
                margin: 'auto',
                color: '#000000'
              }}>
                {totalScore || "0"}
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
