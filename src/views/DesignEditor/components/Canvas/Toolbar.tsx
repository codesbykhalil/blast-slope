import React, { useState } from "react"
import { useStyletron } from "baseui"
import { Slider } from "baseui/slider"
import eventBus from "~/utils/eventBus"

export default function Toolbar() {
  const [css] = useStyletron()
  // 初始值改为1.0（完全不透明），对应100%
  const [modelOpacity, setModelOpacity] = useState([1.0])
  const [isSelectingPoints, setIsSelectingPoints] = useState(false)
  
  // 组件挂载时发送初始透明度值
  React.useEffect(() => {
    const initialOpacityPercent = Math.round(modelOpacity[0] * 100);
    console.log('[Toolbar] 组件挂载，发送初始透明度值:', initialOpacityPercent);
    eventBus.emit('modelOpacityChanged', initialOpacityPercent);
  }, []);

  // 处理透明度变化
  const handleOpacityChange = (value: number[]) => {
    const opacityValue = value[0]; // 0-1之间
    const opacityPercent = Math.round(opacityValue * 100); // 转换为0-100
    setModelOpacity(value)
    
    console.log('[Toolbar] ===== 透明度变化开始 =====');
    console.log('[Toolbar] 滑块值(0-1):', opacityValue);
    console.log('[Toolbar] 转换后百分比(0-100):', opacityPercent);
    
    // 通过eventBus发送透明度变化事件（发送0-100的值）
    eventBus.emit('modelOpacityChanged', opacityPercent)
    
    console.log('[Toolbar] 已发送事件 modelOpacityChanged，值:', opacityPercent);
    console.log('[Toolbar] ===== 透明度变化结束 =====');
  }

  // 处理手动选点按钮点击
  const handleManualPointSelection = () => {
    if (isSelectingPoints) {
      // 禁用选点模式
      setIsSelectingPoints(false);
      eventBus.emit('disableSlopePointSelection');
    } else {
      // 启用选点模式，并设置回调函数
      setIsSelectingPoints(true);
      eventBus.emit('enableSlopePointSelection', (points: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>) => {
        // 选点完成后，发送事件到BlastArea组件
        eventBus.emit('slopePointsSelected', points);
        setIsSelectingPoints(false);
      });
    }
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
        工具栏
      </div>
      
      {/* 手动选点按钮 */}
      <button
        onClick={handleManualPointSelection}
        className={css({
          padding: '8px',
          fontSize: '10px',
          fontWeight: '500',
          color: isSelectingPoints ? '#ffffff' : '#2855fc',
          backgroundColor: isSelectingPoints ? '#2855fc' : 'rgba(40, 85, 252, 0.1)',
          border: '1px solid #2855fc',
          borderRadius: '6px',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          textAlign: 'center',
          ':hover': {
            backgroundColor: isSelectingPoints ? '#3b82f6' : 'rgba(40, 85, 252, 0.2)',
          }
        })}
      >
        {isSelectingPoints ? '选点中...' : '手动选点'}
      </button>
      
      {/* 数值显示 */}
      <div className={css({
        fontSize: "11px",
        color: "#333",
        fontWeight: "500",
        textAlign: "center",
        padding: "2px",
        borderRadius: "4px"
      })}>
        透明度
      </div>
      
      <div className={css({
        fontSize: "11px",
        color: "#333",
        fontWeight: "500",
        textAlign: "center",
        padding: "2px",
        borderRadius: "4px"
      })}>
        {Math.round(modelOpacity[0] * 100)}%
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
              height: `${(1 - modelOpacity[0]) * 100}%`, // 反转显示逻辑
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
                top: `${(1 - modelOpacity[0]) * 100}%`, // 反转显示逻辑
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
                e.stopPropagation();
                // 获取滑块条容器的rect
                const sliderBar = e.currentTarget.parentElement;
                if (!sliderBar) return;
                const rect = sliderBar.getBoundingClientRect();
                const sliderHeight = rect.height;
                
                console.log('[Toolbar] 鼠标按下 - sliderHeight:', sliderHeight);
                
                const handleMouseMove = (moveEvent: MouseEvent) => {
                  const y = moveEvent.clientY - rect.top;
                  // 滑块是从上到下，y越大percentage越大，但需要反转逻辑
                  // 向下滑动（y增大）-> 减小透明度（opacity增大）
                  // 向上滑动（y减小）-> 增大透明度（opacity减小）
                  const percentage = Math.max(0, Math.min(1, y / sliderHeight));
                  const newValue = 1 - percentage; // 反转逻辑
                  
                  console.log('[Toolbar] 鼠标移动 - clientY:', moveEvent.clientY, 'rect.top:', rect.top, 'y:', y, 'percentage:', percentage, 'newValue (反转后):', newValue);
                  handleOpacityChange([newValue]);
                };
                
                const handleMouseUp = () => {
                  document.removeEventListener('mousemove', handleMouseMove);
                  document.removeEventListener('mouseup', handleMouseUp);
                };
                
                // 初始点击时也更新一次
                const initialY = e.clientY - rect.top;
                const initialPercentage = Math.max(0, Math.min(1, initialY / sliderHeight));
                const initialValue = 1 - initialPercentage; // 反转逻辑
                console.log('[Toolbar] 初始点击 - initialY:', initialY, 'initialPercentage:', initialPercentage, 'initialValue (反转后):', initialValue);
                handleOpacityChange([initialValue]);
                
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

