// 图标基础样式定义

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
  filter: '0 4px 8px rgba(40, 85, 252, 0.3)'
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
 * 激活时的线条颜色（蓝色）
 */
export const activeStrokeColor = "#2855fc"

/**
 * 正常时的线条颜色（继承自父元素）
 */
export const normalStrokeColor = "currentColor"