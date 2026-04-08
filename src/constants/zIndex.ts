/**
 * 设计器内浮层 / 模态层级约定（数值越大越靠上）。
 * 新增全屏浮层时请在此登记并选用合适档位，避免各文件硬编码冲突。
 */
export const Z_INDEX = {
  /** 画布内小部件、工具条等 */
  canvasWidget: 1000,
  /** 爆区平面图全屏层 */
  blastAreaPlane: 2000,
  /** 爆区平面图内绝对定位子元素（如图例） */
  blastAreaPlaneChild: 2100,
  /** 轻提示，不参与点击 */
  tooltip: 9999,
  /** 全屏遮罩类（确认框、导入遮罩等） */
  modalBackdrop: 10400,
  /** 模态内容卡片（略高于 backdrop） */
  modalContent: 10401,
  /**
   * 挂在 document.body 的 Popover（须高于所属全屏层，且低于阻塞式确认框时可被确认框盖住）
   */
  floatingPopover: 10300,
} as const
