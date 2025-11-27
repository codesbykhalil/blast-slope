/**
 * 自定义坐标系辅助器（固定大小，带XYZ标签）
 */

import * as THREE from 'three';

type AxisKey = 'x' | 'y' | 'z';

export interface AxesHelperUserData {
  lines: Record<AxisKey, THREE.Line>;
  points: Record<AxisKey, THREE.Points>;
  labels: Record<AxisKey, THREE.Sprite>;
}

const FIXED_AXES_SIZE = 10;
const AXIS_POINT_SIZE = 6;

const createAxisLine = (end: THREE.Vector3, color: number) => {
  const geometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    end
  ]);
  const material = new THREE.LineBasicMaterial({ color, linewidth: 2 });
  return new THREE.Line(geometry, material);
};

const createAxisPoint = (color: number) => {
  const geometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0)
  ]);
  const material = new THREE.PointsMaterial({
    color,
    size: AXIS_POINT_SIZE,
    sizeAttenuation: false,
    depthTest: false
  });
  const point = new THREE.Points(geometry, material);
  point.visible = false;
  return point;
};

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

export function createAxesHelperWithLabels(size: number = 2): THREE.Group {
  const axesSize = FIXED_AXES_SIZE;
  const group = new THREE.Group();

  const fallbackAxes = new THREE.AxesHelper(axesSize);
  fallbackAxes.renderOrder = -1;
  group.add(fallbackAxes);

  const lines: Record<AxisKey, THREE.Line> = {
    x: createAxisLine(new THREE.Vector3(axesSize, 0, 0), 0xff0000),
    y: createAxisLine(new THREE.Vector3(0, axesSize, 0), 0x00ff00),
    z: createAxisLine(new THREE.Vector3(0, 0, axesSize), 0x0000ff)
  };
  group.add(lines.x, lines.y, lines.z);

  const points: Record<AxisKey, THREE.Points> = {
    x: createAxisPoint(0xff0000),
    y: createAxisPoint(0x00ff00),
    z: createAxisPoint(0x0000ff)
  };
  group.add(points.x, points.y, points.z);

  const labels: Record<AxisKey, THREE.Sprite> = {
    x: createLabel('X', 0xff0000, new THREE.Vector3(axesSize * 1.2, 0, 0))!,
    y: createLabel('Y', 0x00ff00, new THREE.Vector3(0, axesSize * 1.2, 0))!,
    z: createLabel('Z', 0x0000ff, new THREE.Vector3(0, 0, axesSize * 1.2))!
  };
  group.add(labels.x, labels.y, labels.z);

  group.userData = {
    lines,
    points,
    labels
  } as AxesHelperUserData;

  return group;
}

