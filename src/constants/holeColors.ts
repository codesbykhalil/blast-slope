// 炮孔颜色常量定义
export const HOLE_COLORS = {
  DEFAULT: 0x6dd3e2,  // 默认蓝色
  TAO_KONG: 0xFFC700,  // 掏槽孔 - #FFC700
  FU_ZHU: 0x90BB16,    // 辅助孔 - #90BB16
  JIE_PAO: 0xE062AE,   // 解炮孔 - #E062AE
  XIAO_TAO: 0xFF9980,  // 小掏 - #FF9980
  ZHOU_BIAN: 0x5470D9, // 周边孔 - #5470D9
  NEI_QUAN: 0x2DC798,  // 内圈孔 - #2DC798
  DI_BAN: 0xff0000,    // 底板孔 - 红色（周边孔中isBottom=1的情况）
}

// 根据炮孔类型获取颜色（Three.js格式）
export const getHoleColorByType = (holeType: string): number => {
  switch (holeType) {
    case '掏槽孔':
      return HOLE_COLORS.TAO_KONG
    case '辅助孔':
      return HOLE_COLORS.FU_ZHU
    case '解炮孔':
      return HOLE_COLORS.JIE_PAO
    case '小掏':
      return HOLE_COLORS.XIAO_TAO
    case '周边孔':
      return HOLE_COLORS.ZHOU_BIAN
    case '内圈孔':
      return HOLE_COLORS.NEI_QUAN
    default:
      return HOLE_COLORS.DEFAULT
  }
}

// 将Three.js颜色格式（0xRRGGBB）转换为CSS格式（#RRGGBB）
export const colorToCSS = (color: number): string => {
  return '#' + color.toString(16).padStart(6, '0')
}

// 根据炮孔类型获取CSS颜色
export const getHoleColorCSSByType = (holeType: string): string => {
  const color = getHoleColorByType(holeType)
  return colorToCSS(color)
}