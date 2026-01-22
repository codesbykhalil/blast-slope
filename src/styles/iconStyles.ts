// 图标基础样式定义

/**
 * 图标尺寸标准
 */
export const iconSizes = {
  small: 16,
  medium: 20,
  large: 24,
  xlarge: 32
}

/**
 * 图标颜色系统
 */
export const iconColors = {
  // 中性色
  default: '#6B7280',      // 默认灰色
  active: '#2563EB',       // 激活蓝色
  hover: '#374151',        // 悬停深灰
  disabled: '#D1D5DB',     // 禁用浅灰
  
  // 功能色
  success: '#10B981',      // 成功绿色
  warning: '#F59E0B',      // 警告橙色
  error: '#EF4444',        // 错误红色
  info: '#3B82F6',         // 信息蓝色
}

/**
 * 图标组件的共享样式（用于图片型图标）
 */
export const iconImageStyle = {
  width: '40px',
  height: '40px',
  filter: "brightness(0.6) contrast(1.4)",
};

/**
 * 激活状态的图标样式（用于图片型图标）
 */
export const activeIconImageStyle = {
  width: '44px',
  height: '44px',
  filter: "invert(41%) sepia(68%) saturate(1503%) hue-rotate(191deg) brightness(95%) contrast(101%)",
};

/**
 * SVG图标的激活状态样式
 * 实现线条颜色变化效果（不填充，只改变stroke颜色）
 */
export const iconActiveStyle = {
  transition: "all 0.3s ease",
  transform: 'scale(1.05) translateY(-2px)',
  filter: 'drop-shadow(0 4px 8px rgba(37, 99, 235, 0.3))'
}

/**
 * SVG图标的正常状态样式
 */
export const iconNormalStyle = {
  transition: "all 0.3s ease",
  transform: 'scale(1)',
  filter: 'none'
}

/**
 * SVG图标的悬停状态样式
 */
export const iconHoverStyle = {
  transition: "all 0.15s ease",
  transform: 'scale(1.05)',
  filter: 'none'
}

/**
 * 激活时的线条颜色（蓝色）
 */
export const activeStrokeColor = "#2563EB"

/**
 * 正常时的线条颜色（继承自父元素）
 */
export const normalStrokeColor = "currentColor"

/**
 * 悬停时的线条颜色（深灰色）
 */
export const hoverStrokeColor = "#374151"

/**
 * 图标容器样式（用于按钮中的图标）
 */
export const iconContainerStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0
}

/**
 * 图标与文字组合时的间距
 */
export const iconTextSpacing = {
  small: '4px',
  medium: '8px',
  large: '12px'
}