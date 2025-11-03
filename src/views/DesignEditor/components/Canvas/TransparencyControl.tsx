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
      top: 'calc(50% + 60px)',
      right: '25px',
      transform: 'translateY(-50%)',
      width: '70px',
      backgroundColor: 'rgba(255, 255, 255, 0.8)',
      backdropFilter: 'blur(20px) saturate(150%)',
      WebkitBackdropFilter: 'blur(20px) saturate(150%)',
      borderRadius: '12px',
      border: '1px solid rgba(255, 255, 255, 0.3)',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
      padding: '12px',
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      gap: '10px'
    })}>
      {/* 标题 */}
      <div className={css({
        fontSize: '11px',
        fontWeight: '500',
        color: '#1a1a1a',
        textAlign: 'center',
        marginBottom: '2px'
      })}>
        透明度
      </div>
      
      {/* 数值显示 */}
      <div className={css({
        fontSize: "11px",
        color: "#333",
        fontWeight: "500",
        textAlign: "center",
        padding: "2px",
        borderRadius: "4px"
      })}>
        {Math.round((1 - modelOpacity[0]) * 100)}%
      </div>
      
      {/* 竖直滑块控制区域 */}
      <div className={css({
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "6px",
        height: "150px"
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
            width: "6px",
            height: "140px",
            backgroundColor: "#2855fc",
            borderRadius: "3px",
            cursor: "pointer"
          })}>
            {/* 手柄以上部分用浅蓝覆盖 */}
            <div className={css({
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: `${modelOpacity[0] * 100}%`,
              backgroundColor: "#d0d8ff",
              borderTopLeftRadius: "3px",
              borderTopRightRadius: "3px",
              transition: "height 0.1s ease"
            })} />
            
            {/* 滑块手柄 */}
            <div 
              className={css({
                position: "absolute",
                left: "-5px",
                top: `${modelOpacity[0] * 100}%`,
                transform: "translateY(-50%)",
                width: "16px",
                height: "16px",
                backgroundColor: "#2855fc",
                border: "2px solid #fff",
                borderRadius: "50%",
                boxShadow: "0 2px 4px rgba(0,0,0,0.15)",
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
                  const newValue = percentage;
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
