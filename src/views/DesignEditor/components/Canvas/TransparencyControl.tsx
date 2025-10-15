import React, { useState } from "react"
import { useStyletron } from "baseui"
import { Slider } from "baseui/slider"
import eventBus from "~/utils/eventBus"

export default function TransparencyControl() {
  const [css] = useStyletron()
  const [modelOpacity, setModelOpacity] = useState([0.8])

  // 处理透明度变化
  const handleOpacityChange = (value: number[]) => {
    console.log('TransparencyControl 透明度滑块变化:', value[0]);
    setModelOpacity(value)
    // 通过eventBus发送透明度变化事件
    eventBus.emit('modelOpacityChanged', value[0])
    console.log('TransparencyControl 已发送透明度变化事件:', value[0]);
  }

  return (
    <div className={css({
      position: 'fixed',
      top: '50%',
      right: '20px',
      transform: 'translateY(-50%)',
      width: '200px',
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      border: '2px solid #e0e0e0',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
      padding: '20px',
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      gap: '16px'
    })}>
      {/* 标题 */}
      <div className={css({
        fontSize: '16px',
        fontWeight: '600',
        color: '#1a1a1a',
        textAlign: 'center',
        marginBottom: '8px'
      })}>
        透明度控制弹窗
      </div>
      
      {/* 滑块控制区域 */}
      <div className={css({
        display: "flex",
        flexDirection: "column",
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
                  height: "8px",
                  borderRadius: "4px"
                }
              },
              Thumb: {
                style: {
                  backgroundColor: "#a1c6d4",
                  border: "2px solid #fff",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  width: "20px",
                  height: "20px"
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
        
        {/* 数值显示 */}
        <div className={css({
          fontSize: "18px",
          color: "#333",
          fontWeight: "600",
          textAlign: "center",
          padding: "8px",
          backgroundColor: "#f8f9fa",
          borderRadius: "8px",
          border: "1px solid #e0e0e0"
        })}>
          {Math.round(modelOpacity[0] * 100)}%
        </div>
      </div>
      
      {/* 说明文字 */}
      <div className={css({
        fontSize: '12px',
        color: '#666',
        textAlign: 'center',
        lineHeight: '1.4'
      })}>
        调整模型透明度，同时作用于3D和2D视图
      </div>
    </div>
  )
}
