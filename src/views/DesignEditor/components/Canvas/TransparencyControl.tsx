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
      top: 'calc(50% + 90px)', // 下移90px (原来40px + 50px)
      right: '10px',
      transform: 'translateY(-50%)',
      width: '100px',
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      border: '2px solid #e0e0e0',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
      padding: '16px',
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    })}>
      {/* 标题 */}
      <div className={css({
        fontSize: '14px',
        fontWeight: '600',
        color: '#1a1a1a',
        textAlign: 'center',
        marginBottom: '4px'
      })}>
        图形工具
      </div>
      
      {/* 数值显示 */}
      <div className={css({
        fontSize: "14px",
        color: "#333",
        fontWeight: "600",
        textAlign: "center",
        padding: "4px",
        borderRadius: "6px"
      })}>
        {Math.round((1 - modelOpacity[0]) * 100)}%
      </div>
      
      {/* 竖直滑块控制区域 */}
      <div className={css({
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "8px",
        height: "180px"
      })}>
        {/* 竖直滑块容器 */}
        <div className={css({
          flex: 1,
          width: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          position: "relative"
        })}>
          {/* 自定义竖直滑块 */}
          <div className={css({
            position: "relative",
            width: "8px",
            height: "160px",
            backgroundColor: "#a1c6d4", // 底轨改为蓝色
            borderRadius: "4px",
            cursor: "pointer"
          })}>
            {/* 手柄以上部分用灰色覆盖（值越大，灰色越多）*/}
            <div className={css({
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: `${modelOpacity[0] * 100}%`,
              backgroundColor: "#e0e0e0",
              borderTopLeftRadius: "4px",
              borderTopRightRadius: "4px",
              transition: "height 0.1s ease"
            })} />
            
            {/* 滑块手柄 */}
            <div 
              className={css({
                position: "absolute",
                left: "-6px",
                top: `${modelOpacity[0] * 100}%`,
                transform: "translateY(-50%)",
                width: "20px",
                height: "20px",
                backgroundColor: "#a1c6d4",
                border: "2px solid #fff",
                borderRadius: "50%",
                boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                cursor: "grab",
                transition: "top 0.1s ease",
                ":active": {
                  cursor: "grabbing"
                }
              })}
              onMouseDown={(e) => {
                e.preventDefault();
                const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                const handleMouseMove = (moveEvent: MouseEvent) => {
                  const y = moveEvent.clientY - rect.top;
                  const percentage = Math.max(0, Math.min(1, y / rect.height));
                  const newValue = percentage; // 顶部为0%，底部为100%
                  handleOpacityChange([newValue]);
                };
                
                const handleMouseUp = () => {
                  document.removeEventListener('mousemove', handleMouseMove);
                  document.removeEventListener('mouseup', handleMouseUp);
                };
                
                document.addEventListener('mousemove', handleMouseMove);
                document.addEventListener('mouseup', handleMouseUp);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
