/**
 * 自定义坐标系辅助器
 * 支持XYZ标签显示，以及2D视图下的轴隐藏
 * 坐标系大小固定，不随相机缩放变化
 */

import * as THREE from 'three';

// 固定的坐标系大小（世界单位）
const FIXED_AXES_SIZE = 2;

/**
 * 创建带标签的坐标系辅助器
 * @param size 坐标系大小（已废弃，使用固定大小）
 * @param is2D 是否为2D视图
 * @param viewType 2D视图类型（仅is2D为true时有效）
 * @returns 坐标系组
 */
export function createAxesHelperWithLabels(
  size: number = 2,
  is2D: boolean = false,
  viewType?: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom'
): THREE.Group {
  // 使用固定的坐标系大小
  const axesSize = FIXED_AXES_SIZE;
  const group = new THREE.Group();

  // X轴（红色）- 使用固定大小
  const xGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(axesSize, 0, 0)
  ]);
  const xMaterial = new THREE.LineBasicMaterial({ color: 0xff0000, linewidth: 2 });
  const xLine = new THREE.Line(xGeometry, xMaterial);
  group.add(xLine);

  // Y轴（绿色）- 使用固定大小
  const yGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, axesSize, 0)
  ]);
  const yMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 });
  const yLine = new THREE.Line(yGeometry, yMaterial);
  group.add(yLine);

  // Z轴（蓝色）- 使用固定大小
  const zGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, axesSize)
  ]);
  const zMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff, linewidth: 2 });
  const zLine = new THREE.Line(zGeometry, zMaterial);
  group.add(zLine);

  // 在2D视图中，根据视图类型隐藏或显示为点
  if (is2D && viewType) {
    // 在2D视图中，垂直于视图的轴显示为点
    switch (viewType) {
      case 'front': // 前视图：Z轴垂直于视图，显示为点
        zLine.visible = false;
        // 添加一个点表示Z轴
        const zPointGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0)
        ]);
        const zPointMaterial = new THREE.PointsMaterial({ color: 0x0000ff, size: 8 });
        const zPoint = new THREE.Points(zPointGeometry, zPointMaterial);
        group.add(zPoint);
        break;
      case 'back': // 后视图：Z轴垂直于视图，显示为点
        zLine.visible = false;
        const zPointGeometry2 = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0)
        ]);
        const zPointMaterial2 = new THREE.PointsMaterial({ color: 0x0000ff, size: 8 });
        const zPoint2 = new THREE.Points(zPointGeometry2, zPointMaterial2);
        group.add(zPoint2);
        break;
      case 'left': // 左视图：X轴垂直于视图，显示为点
        xLine.visible = false;
        const xPointGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0)
        ]);
        const xPointMaterial = new THREE.PointsMaterial({ color: 0xff0000, size: 8 });
        const xPoint = new THREE.Points(xPointGeometry, xPointMaterial);
        group.add(xPoint);
        break;
      case 'right': // 右视图：X轴垂直于视图，显示为点
        xLine.visible = false;
        const xPointGeometry2 = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0)
        ]);
        const xPointMaterial2 = new THREE.PointsMaterial({ color: 0xff0000, size: 8 });
        const xPoint2 = new THREE.Points(xPointGeometry2, xPointMaterial2);
        group.add(xPoint2);
        break;
      case 'top': // 上视图：Y轴垂直于视图，显示为点
        yLine.visible = false;
        const yPointGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0)
        ]);
        const yPointMaterial = new THREE.PointsMaterial({ color: 0x00ff00, size: 8 });
        const yPoint = new THREE.Points(yPointGeometry, yPointMaterial);
        group.add(yPoint);
        break;
      case 'bottom': // 下视图：Y轴垂直于视图，显示为点
        yLine.visible = false;
        const yPointGeometry2 = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0)
        ]);
        const yPointMaterial2 = new THREE.PointsMaterial({ color: 0x00ff00, size: 8 });
        const yPoint2 = new THREE.Points(yPointGeometry2, yPointMaterial2);
        group.add(yPoint2);
        break;
    }
  }

  // 创建文本标签（使用Canvas纹理）
  const createLabel = (text: string, color: number, position: THREE.Vector3) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    if (!context) return null;

    context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    context.font = 'Bold 48px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 32, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.position.copy(position);
    sprite.scale.set(0.3, 0.3, 1);
    return sprite;
  };

  // 添加XYZ标签 - 使用固定大小
  const xLabel = createLabel('X', 0xff0000, new THREE.Vector3(axesSize * 1.2, 0, 0));
  if (xLabel) group.add(xLabel);

  const yLabel = createLabel('Y', 0x00ff00, new THREE.Vector3(0, axesSize * 1.2, 0));
  if (yLabel) group.add(yLabel);

  const zLabel = createLabel('Z', 0x0000ff, new THREE.Vector3(0, 0, axesSize * 1.2));
  // 在2D视图中，如果Z轴被隐藏（显示为点），也隐藏Z标签
  if (zLabel) {
    if (is2D && (viewType === 'front' || viewType === 'back')) {
      // 前视图和后视图：Z轴显示为点，不显示Z标签
    } else {
      group.add(zLabel);
    }
  }

  return group;
}

