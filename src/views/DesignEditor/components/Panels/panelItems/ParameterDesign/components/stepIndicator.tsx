import React from "react";
import { useStyletron } from "styletron-react";

// 定义步骤组件接口
export interface StepIndicatorProps {
  number: number;
  isActive: boolean;
  isCompleted: boolean;
  isHovered: boolean;
  isLast: boolean;
}

// 垂直步骤指示器组件 - 用于CollapsibleSection
export const VerticalStepIndicator: React.FC<{
  number: number;
  isActive: boolean;
  isCompleted: boolean;
  isHovered: boolean;
  isLastStep: boolean;
}> = ({
  number,
  isActive,
  isCompleted,
  isHovered,
  isLastStep
}) => {
  const [css] = useStyletron();

  const getBackgroundColor = () => {
    if (isHovered) return '#2D3748'; // 深灰色
    if (isActive) return '#1A202C'; // 更深的灰色
    if (isCompleted) return '#4A5568'; // 中灰色
    return '#E2E8F0'; // 浅灰色
  };

  const getConnectorColor = () => {
    if (isCompleted) return '#4A5568'; // 中灰色
    return '#E2E8F0'; // 浅灰色
  };

  return (
    <div className={css({
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      minHeight: '100px', // 确保最小高度
    })}>
      {/* 圆形数字标志 */}
      <div className={css({
        width: '30px',
        height: '30px',
        borderRadius: '50%',
        backgroundColor: getBackgroundColor(),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: isActive || isCompleted || isHovered ? 'white' : '#4A5568',
        fontWeight: 'bold',
        zIndex: 2,
        boxShadow: isActive || isHovered ? '0 0 0 4px rgba(45, 55, 72, 0.2)' : 'none',
        transform: isActive || isHovered ? 'scale(1.1)' : 'scale(1)',
        transition: 'all 0.3s ease',
        marginBottom: '5px',
      })}>
        {number}
      </div>
      
      {/* 垂直连接线 */}
      <div className={css({
        width: '2px',
        backgroundColor: getConnectorColor(),
        marginTop: '-5px', // 与数字圆形重叠一点
        marginBottom: '3px', // 为底部横线留出空间
        flexGrow: 1, // 自动延伸到底部
        minHeight: isLastStep ? '80px' : '60px', // 最后一步有更长的连接线
        transition: 'background-color 0.3s ease',
      })}></div>
      
      {/* 底部横线 */}
      <div className={css({
        width: '12px',
        height: '2px',
        backgroundColor: getConnectorColor(),
        transition: 'background-color 0.3s ease',
        // display: isLastStep ? 'none' : 'block', // 最后一步不显示横线
      })}></div>
    </div>
  );
};

// 水平步骤指示器组件
export const StepIndicator: React.FC<StepIndicatorProps> = ({ 
  number, 
  isActive, 
  isCompleted,
  isHovered,
  isLast 
}) => {
  const [css] = useStyletron();

  const getBackgroundColor = () => {
    if (isHovered) return '#2D3748'; // 深灰色
    if (isActive) return '#1A202C'; // 更深的灰色
    if (isCompleted) return '#4A5568'; // 中灰色
    return '#E2E8F0'; // 浅灰色
  };

  const getConnectorColor = () => {
    if (isCompleted) return '#4A5568'; // 中灰色
    return '#E2E8F0'; // 浅灰色
  };

  return (
    <div className={css({
      display: 'flex',
      alignItems: 'center',
      position: 'relative',
    })}>
      {/* 步骤标识 */}
      <div className={css({
        width: '32px',
        height: '32px',
        borderRadius: '50%',
        backgroundColor: getBackgroundColor(),
        color: isActive || isCompleted || isHovered ? '#ffffff' : '#4A5568',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: '14px',
        transition: 'all 0.3s ease',
        boxShadow: isHovered || isActive ? '0 0 0 4px rgba(66, 153, 225, 0.2)' : 'none',
        transform: isActive || isHovered ? 'scale(1.05)' : 'scale(1)',
      })}>
        {number}
      </div>

      {/* 连接线 */}
      {!isLast && (
        <div className={css({
          height: '2px',
          backgroundColor: getConnectorColor(),
          width: '32px',
          margin: '0 4px',
          transition: 'background-color 0.3s ease',
        })}></div>
      )}
    </div>
  );
};
