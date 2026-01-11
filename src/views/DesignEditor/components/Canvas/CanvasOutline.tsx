import * as THREE from "three";

// 计算圆弧参数的辅助函数
// ✅ 改进版：弦长超过直径时，自动切换为负半径避免 NaN
export const calculateArcParams = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  radius: number
) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.sqrt(dx * dx + dy * dy);
  let r = Math.abs(radius);
  let sign = Math.sign(radius) || 1;

  // ✅ 如果弦长 > 2r，自动反转半径方向并修正 r
  if (distance > 2 * r) {
    console.warn(
      `⚠️ 弦长(${distance.toFixed(3)}) > 直径(${(2 * r).toFixed(3)}), 自动切换负半径模式`
    );
    // 改变半径方向：正变负，负变正
    sign = -sign;
    // 也可以考虑放大半径以容纳弦长，但这里我们只反向方向
    // r = distance / 2; // 如果想"硬塞下"这条弦，可以取消注释这一行
  }

  // 重新计算参数
  const angle = Math.atan2(dy, dx);
  const centerDistance = Math.sqrt(Math.max(0, r * r - (distance / 2) * (distance / 2)));
  const midX = x1 + dx / 2;
  const midY = y1 + dy / 2;

  // ✅ 计算圆心坐标
  const centerX = midX + sign * centerDistance * Math.sin(angle);
  const centerY = midY - sign * centerDistance * Math.cos(angle);

  // ✅ 计算起止角度
  const startAngle = Math.atan2(y1 - centerY, x1 - centerX);
  const endAngle = Math.atan2(y2 - centerY, x2 - centerX);

  return { centerX, centerY, startAngle, endAngle };
};

// Segment类型定义
export type Segment = {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  radius: number;
  contourType?: "拱墙" | "底板" | "临空";
};

// 根据segment生成点序列（用于创建THREE.Line）
const generateSegmentPoints = (segment: Segment): THREE.Vector3[] => {
  const { x1, y1, x2, y2, radius } = segment;
  const points: THREE.Vector3[] = [];

  if (radius === 0) {
    // 直线段：直接连接起点和终点
    points.push(new THREE.Vector3(x1, y1, 0));
    points.push(new THREE.Vector3(x2, y2, 0));
  } else {
    // 圆弧段：计算弧上的点序列
    const arcParams = calculateArcParams(x1, y1, x2, y2, radius);
    if (arcParams) {
      const { centerX, centerY, startAngle, endAngle } = arcParams;
      const r = Math.abs(radius);
      const segments = 50; // 圆弧分段数
      let angleDiff = endAngle - startAngle;

      // 处理角度跨越0度的情况
      if (angleDiff > Math.PI) {
        angleDiff -= 2 * Math.PI;
      } else if (angleDiff < -Math.PI) {
        angleDiff += 2 * Math.PI;
      }

      // 生成圆弧上的点
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const angle = startAngle + angleDiff * t;
        const px = centerX + r * Math.cos(angle);
        const py = centerY + r * Math.sin(angle);
        points.push(new THREE.Vector3(px, py, 0));
      }
    } else {
      // 如果计算失败，回退到直线
      points.push(new THREE.Vector3(x1, y1, 0));
      points.push(new THREE.Vector3(x2, y2, 0));
    }
  }

  return points;
};

// 颜色映射函数：根据contourType返回颜色
const getSegmentColor = (segment: Segment, isSelected: boolean): number => {
  if (isSelected) {
    return 0xff0000; // 选中时：红色
  }
  const contourType = segment.contourType || "拱墙";
  switch (contourType) {
    case "拱墙":
      return 0x52c41a; // 绿色
    case "临空":
      return 0x1890ff; // 蓝色
    case "底板":
      return 0xff9800; // 橙色
    default:
      return 0x52c41a; // 默认绿色
  }
};

/**
 * 绘制轮廓线到场景中
 * @param scene THREE.Scene 场景对象
 * @param tableData 轮廓线数据数组
 * @param selectedSegmentId 选中的segment ID（可选）
 * @param center 中心偏移向量
 */
export const renderOutline = (
  scene: THREE.Scene,
  tableData: Segment[],
  selectedSegmentId: number | null,
  center: THREE.Vector3
) => {
  if (!tableData || tableData.length === 0) {
    return;
  }

  // 为每个segment创建独立的Line
  tableData.forEach((segment) => {
    const points = generateSegmentPoints(segment);
    if (points.length < 2) return;

    const isSelected =
      selectedSegmentId !== null &&
      (String(segment.id) === String(selectedSegmentId) || segment.id === selectedSegmentId);
    const color = getSegmentColor(segment, isSelected);

    const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
    const lineMaterial = new THREE.LineBasicMaterial({
      color: color,
      linewidth: isSelected ? 3 : 2, // 选中时线宽更粗
    });
    const segmentLine = new THREE.Line(lineGeometry, lineMaterial);
    segmentLine.position.sub(center); // 应用相同的中心偏移
    if (isSelected) {
      segmentLine.position.z = 0.01; // 选中时稍微抬高，确保显示在最上层
    }
    scene.add(segmentLine);
  });
};

