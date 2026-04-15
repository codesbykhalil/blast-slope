import React, { useEffect, useRef, useState, useCallback } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { Line2 } from "three/examples/jsm/lines/Line2"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial"
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry"
import { useModelStore, FileType } from "../../../../store/modelStore"
import eventBus from "../../../../utils/eventBus"
import * as XLSX from "xlsx"
import { createAxesHelperWithLabels } from "~/utils/axesHelper"
import { useSelectionStore } from "~/store/selectionStore"

interface Canvas3DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

const isPointInPolygon2D = (point: { x: number; y: number }, polygon: Array<{ x: number; y: number }>) => {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x
    const yi = polygon[i].y
    const xj = polygon[j].x
    const yj = polygon[j].y
    const denominator = (yj - yi) || Number.EPSILON
    const offset = ((xj - xi) * (point.y - yi)) / denominator + xi
    const intersect = ((yi > point.y) !== (yj > point.y)) && point.x < offset
    if (intersect) {
      inside = !inside
    }
  }
  return inside
}

const AXES_OVERLAY_SIZE = 128
const AXES_OVERLAY_MARGIN = 16

// 选择模式类型
type SelectionMode = 'rectangle' | 'circle';

// 边界线数据类型
interface BoundaryLineData {
  type: string;
  points: number[][];
  color: number[];
  point_info?: Array<{
    id: number;
    x: number;
    y: number;
    z: number;
    boundary_type: string;
  }>;
}

interface MeshBoundaryLineData {
  points: number[][];
  lines: number[][];
  color: number[];
}

// 后端响应类型
interface BackendResponse {
  success: boolean;
  error?: string;
  result_info?: {
    total_points: number;
    slope_points: number;
    slope_clusters: number;
    boundary_lines_count: number;
  };
  slope_boundary_lines?: BoundaryLineData[];
  mesh_boundary_lines?: BoundaryLineData[];
}

export default function Canvas3D({ canvasRef = useRef<HTMLDivElement>(null) }: Canvas3DProps) {
  // 从 modelStore 获取 PLY 文件 URL 和文件类型
  const { plyFileUrl, fileType } = useModelStore();
  const setSelectionData = useSelectionStore((state) => state.setSelectionData)
  const clearSelectionData = useSelectionStore((state) => state.clearSelection)

  // 渲染状态控制
  const [shouldRender, setShouldRender] = useState(() => {
    return eventBus.getState('shouldRender') || false;
  });

  // 顶点选择状态
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('rectangle');

  // Three.js 对象引用
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  // 修改为支持 Mesh 和 Points 的联合类型
  const plyMeshRef = useRef<THREE.Mesh | THREE.Points | null>(null);
  const needsUpdateRef = useRef<boolean>(false);
  
  // 材质引用（用于直接访问材质，避免通过mesh访问）- 移到组件顶层，确保在loadPLYModel中可访问
  const materialRef = useRef<THREE.Material | null>(null);
  
  // 边界线和标记点存储
  const boundaryLinesRef = useRef<THREE.Line[]>([]);
  const meshBoundaryLinesRef = useRef<THREE.LineSegments[]>([]);
  const closedLoopRefs = useRef<Line2[]>([]); // 闭环按线段绘制，支持每段独立颜色
  const closedLoopPointsRef = useRef<THREE.Vector3[]>([]);
  const slopeLinesRef = useRef<Line2[]>([]); // 坡顶线和坡脚线，使用Line2
  const coordMarkersRef = useRef<THREE.Mesh[]>([]);
  const holeMarkersRef = useRef<THREE.Mesh[]>([]); // 炮孔标记点
  const lastSelectedIndicesRef = useRef<number[]>([]);
  const modelReadyRef = useRef<boolean>(false);
  
  // 坐标系辅助器引用（用于左下角显示，原点固定，显示XYZ）
  const axesHelperRef = useRef<THREE.Group | null>(null);
  const axesSceneRef = useRef<THREE.Scene | null>(null);
  const axesCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const axesRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const axesContainerRef = useRef<HTMLDivElement | null>(null);
  const axesCameraDistance = 20;
  const axesTempVec = useRef(new THREE.Vector3(0, 0, 1));
  const axesOrigin = useRef(new THREE.Vector3(0, 0, 0));
  const createLabelSprite = useCallback((text: string, color: string, scale = 2) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const sprite = new THREE.Sprite();
      sprite.scale.set(scale, scale, scale);
      return sprite;
    }
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = color;
    ctx.font = '600 180px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 140);
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(scale, scale, scale);
    return sprite;
  }, []);

  const appendCustomAxes = useCallback((helper: THREE.Group) => {
    helper.traverse(obj => {
      if ((obj as THREE.Line).material) {
        const mat = (obj as THREE.Line).material as THREE.Material;
        mat.visible = false;
      }
      if ((obj as THREE.Points).material) {
        const mat = (obj as THREE.Points).material as THREE.Material;
        mat.visible = false;
      }
      if ((obj as THREE.Sprite).material) {
        const mat = (obj as THREE.Sprite).material as THREE.Material;
        mat.visible = false;
      }
    });

    const axisLength = 6;
    const radius = 0.16;
    const segments = 24;
    const axisMaterial = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false });
    const createAxis = (orient: (mesh: THREE.Mesh) => void, position: THREE.Vector3) => {
      const geometry = new THREE.CylinderGeometry(radius, radius, axisLength, segments);
      const mesh = new THREE.Mesh(geometry, axisMaterial.clone());
      orient(mesh);
      mesh.position.copy(position);
      return mesh;
    };

    const axesGroup = new THREE.Group();
    const xAxis = createAxis(mesh => { mesh.rotation.z = -Math.PI / 2; }, new THREE.Vector3(axisLength / 2, 0, 0));
    const yAxis = createAxis(() => undefined, new THREE.Vector3(0, axisLength / 2, 0));
    const zAxis = createAxis(mesh => { mesh.rotation.x = Math.PI / 2; }, new THREE.Vector3(0, 0, axisLength / 2));
    axesGroup.add(xAxis, yAxis, zAxis);

    const labelX = createLabelSprite('X', '#111111', 2);
    labelX.position.set(axisLength + 1.5, 0, 0);
    const labelY = createLabelSprite('Y', '#111111', 2);
    labelY.position.set(0, axisLength + 1.5, 0);
    const labelZ = createLabelSprite('Z', '#111111', 2);
    labelZ.position.set(0, 0, axisLength + 1.5);

    helper.add(axesGroup, labelX, labelY, labelZ);
  }, [createLabelSprite]);
  
  // 坡顶坡底选点模式
  const slopePointSelectionModeRef = useRef<{
    enabled: boolean;
    currentPointType: 'top' | 'bottom';
    currentPoints: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>;
    callback?: (points: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>) => void;
  }>({
    enabled: false,
    currentPointType: 'top',
    currentPoints: []
  });
  
  // 坡顶坡底选点标记
  const slopePointMarkersRef = useRef<THREE.Mesh[]>([]);
  const slopePointLabelsRef = useRef<THREE.Sprite[]>([]);

  // 选择状态
  const isSelectingRef = useRef<boolean>(false);
  const selectionStartRef = useRef<THREE.Vector2>(new THREE.Vector2());
  const selectionEndRef = useRef<THREE.Vector2>(new THREE.Vector2());

  // 定时器引用
  const mouseDownTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mouseMoveDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const restoreOriginalVertexColors = useCallback(() => {
    if (!plyMeshRef.current) return
    const colors = plyMeshRef.current.geometry.getAttribute('color')
    const originalColors = plyMeshRef.current.geometry.userData.originalColors
    if (colors && originalColors) {
      colors.copy(originalColors)
      colors.needsUpdate = true
      console.log('[Canvas3D] 已恢复模型顶点的原始颜色')
    }
  }, [])

  const clearSlopeBoundaryLines = useCallback(() => {
    if (!sceneRef.current) return
    boundaryLinesRef.current.forEach((line) => {
      sceneRef.current?.remove(line)
      line.geometry.dispose()
      if (line.material instanceof THREE.Material) {
        line.material.dispose()
      }
    })
    boundaryLinesRef.current = []
    needsUpdateRef.current = true
  }, [])

  // 监听渲染事件
  useEffect(() => {
    const renderSubscription = eventBus.on('startCanvasRendering', () => {
      setShouldRender(true);
      eventBus.setState('shouldRender', true);
    });

    const stateSubscription = eventBus.on('shouldRenderChanged', (value) => {
      setShouldRender(value);
    });
    
    // 监听侧边栏动画结束事件，更新渲染器尺寸
    const sidebarAnimationEndSub = eventBus.on('sidebarAnimationEnd', () => {
      console.log('[Canvas3D] 侧边栏动画结束，更新渲染器尺寸');
      // 直接在这里更新尺寸，避免依赖 updateRendererSize
      if (canvasRef.current && rendererRef.current && cameraRef.current) {
        const width = Math.max(1, canvasRef.current.clientWidth);
        const height = Math.max(1, canvasRef.current.clientHeight);
        rendererRef.current.setSize(width, height);
        cameraRef.current.aspect = width / height;
        cameraRef.current.updateProjectionMatrix();
        needsUpdateRef.current = true;
      }
    });

    return () => {
      renderSubscription();
      stateSubscription();
      sidebarAnimationEndSub();
    }
  }, []);

  const disposeAxesOverlay = useCallback(() => {
    if (axesSceneRef.current && axesHelperRef.current) {
      axesSceneRef.current.remove(axesHelperRef.current);
      axesHelperRef.current.traverse((child) => {
        if (child instanceof THREE.Line || child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.Sprite) {
          if ((child as any).geometry) {
            (child as any).geometry.dispose?.();
          }
          const material = (child as any).material as THREE.Material | THREE.Material[] | undefined;
          if (material) {
            if (Array.isArray(material)) {
              material.forEach(m => m.dispose());
            } else {
              material.dispose();
            }
          }
        }
      });
      axesHelperRef.current = null;
    }

    axesSceneRef.current = null;
    axesCameraRef.current = null;

    if (axesRendererRef.current) {
      const dom = axesRendererRef.current.domElement;
      dom.parentNode?.removeChild(dom);
      axesRendererRef.current.dispose();
      axesRendererRef.current = null;
    }
  }, []);

  const initializeAxesOverlay = useCallback(() => {
    if (!axesContainerRef.current) {
      console.warn('[Canvas3D] Axes container not ready, defer overlay initialization');
      return;
    }
    if (axesRendererRef.current) {
      console.log('[Canvas3D] Axes overlay already initialized');
      return;
    }

    const axesScene = new THREE.Scene();
    axesSceneRef.current = axesScene;

    const axesCamera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 50);
    axesCamera.position.set(0, 0, 20);
    axesCamera.lookAt(0, 0, 0);
    axesCameraRef.current = axesCamera;

    const helper = createAxesHelperWithLabels(10);
    appendCustomAxes(helper);
    axesHelperRef.current = helper;
    axesScene.add(helper);

    const axesRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true
    });
    axesRenderer.setPixelRatio(window.devicePixelRatio);
    axesRenderer.setSize(AXES_OVERLAY_SIZE, AXES_OVERLAY_SIZE);
    axesRenderer.setClearColor(0x000000, 0);
    const overlayCanvas = axesRenderer.domElement;
    overlayCanvas.style.position = 'absolute';
    overlayCanvas.style.top = '0';
    overlayCanvas.style.left = '0';
    overlayCanvas.style.width = '100%';
    overlayCanvas.style.height = '100%';
    overlayCanvas.style.pointerEvents = 'none';
    overlayCanvas.style.zIndex = '400';
    axesContainerRef.current.appendChild(overlayCanvas);
    axesRendererRef.current = axesRenderer;
    axesRenderer.render(axesScene, axesCamera);
  }, [appendCustomAxes]);

  const handleAxesContainerRef = useCallback((node: HTMLDivElement | null) => {
    axesContainerRef.current = node;
    if (!node) return;
    
    // 检查是否需要重新初始化坐标系
    // 如果 renderer 存在但其 DOM 不在当前容器中，说明需要重新初始化
    if (axesRendererRef.current) {
      const existingCanvas = axesRendererRef.current.domElement;
      if (existingCanvas.parentNode !== node) {
        // DOM 已经变化，需要重新初始化
        disposeAxesOverlay();
        initializeAxesOverlay();
      }
      return;
    }
    initializeAxesOverlay();
  }, [initializeAxesOverlay, disposeAxesOverlay]);

  useEffect(() => {
    if (axesContainerRef.current && !axesRendererRef.current) {
      initializeAxesOverlay();
    }
  }, [initializeAxesOverlay, shouldRender]);

  // 初始化 Three.js 场景
  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return;

    // 创建场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);
    sceneRef.current = scene;

    // 创建相机
    const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 2000);
    camera.position.set(5, 5, 2);
    camera.up.set(0, 0, 1); // Z轴向上
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // 创建渲染器
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true, // 启用alpha通道，支持透明度
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // 确保渲染器支持透明度渲染
    renderer.setClearColor(0xf5f7fa, 1);
    rendererRef.current = renderer;

    // 添加到 DOM
    // 让渲染画布绝对填充容器，避免出现画布尺寸与容器不一致导致的“模型渲染在可视区之外”现象
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.right = '0';
    renderer.domElement.style.bottom = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    updateRendererSize();
    canvasRef.current.appendChild(renderer.domElement);

    // 创建光源
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
    mainLight.position.set(3, 8, 5);
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
    fillLight.position.set(-3, 2, 3);
    scene.add(fillLight);

    // 创建控制器
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableRotate = true;
    controls.rotateSpeed = 1.0;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.screenSpacePanning = true;
    controlsRef.current = controls;

    // 监听控制器变化
    controls.addEventListener('change', () => {
      needsUpdateRef.current = true;
    });

    // 添加事件监听器
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('click', onMouseClick);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    // 移除键盘事件监听器的添加
    // document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updateRendererSize);

    // 监听容器尺寸变化（首次挂载和布局变化时也能正确更新尺寸）
    const resizeObserver = new ResizeObserver(() => updateRendererSize());
    resizeObserver.observe(canvasRef.current);

    // 开始动画循环
    startAnimationLoop();

    // 清理函数
    return () => {
      resizeObserver.disconnect();
    };
  }, []);
  //点云方法
  const load3DModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;

    // 清理之前的模型
    if (plyMeshRef.current) {
      sceneRef.current.remove(plyMeshRef.current);

      // 正确处理 Points 和 Mesh 类型
      if (plyMeshRef.current instanceof THREE.Points || plyMeshRef.current instanceof THREE.Mesh) {
        if (plyMeshRef.current.geometry) {
          plyMeshRef.current.geometry.dispose();
        }

        if (plyMeshRef.current.material) {
          if (Array.isArray(plyMeshRef.current.material)) {
            plyMeshRef.current.material.forEach(material => material.dispose());
          } else if (plyMeshRef.current.material instanceof THREE.Material) {
            plyMeshRef.current.material.dispose();
          }
        }
      }

      plyMeshRef.current = null;
    }

    const loader = new PLYLoader();
    const plyFilePath = plyFileUrl || 'LC_2_35wan_Poisson.ply';

    console.log('正在加载点云模型，路径:', plyFilePath);

    loader.load(plyFilePath, geometry => {
      // 初始化颜色属性
      const vertexCount = geometry.attributes.position.count;
      const colors = new Float32Array(vertexCount * 3);

      // 获取几何体的边界框，用于计算相对高度
      const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
      const minY = box.min.y;
      const maxY = box.max.y;
      const heightRange = maxY - minY;

      // 为每个顶点设置颜色
      for (let i = 0; i < vertexCount; i++) {
        const y = geometry.attributes.position.getY(i);
        const normalizedHeight = (y - minY) / heightRange; // 0到1之间的值

        colors[i * 3 + 0] = 0.4 - normalizedHeight * 0.2; // R：从 0.4 → 0.2
        colors[i * 3 + 1] = 0.6 - normalizedHeight * 0.2; // G：从 0.6 → 0.4
        colors[i * 3 + 2] = 0.9 - normalizedHeight * 0.1; // B：从 0.9 → 0.8
        
      }

      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      // 创建材质和网格 - 使用 PointsMaterial（参考three3.html）
      const material = new THREE.PointsMaterial({
        size: 0.05,
        vertexColors: true,
        transparent: true,
        opacity: 1.0 // 默认不透明，由透明度控件控制
        // 注意：three3.html中没有设置depthWrite和alphaTest，保持默认值即可
      });
      
      // 保存材质引用 - 确保在points创建之前保存
      materialRef.current = material;
      console.log('[Canvas3D] 点云材质创建完成，已保存到materialRef，opacity:', material.opacity, 'transparent:', material.transparent);

      // 创建 Points 对象而不是 Mesh
      const points = new THREE.Points(geometry, material);
      // 确保材质引用正确（points.material可能是数组，需要处理）
      if (points.material instanceof Array) {
        materialRef.current = points.material[0];
      } else {
        materialRef.current = points.material as THREE.PointsMaterial;
      }
      // 3D视图也禁用阴影，保持与2D一致
      points.castShadow = false;
      points.receiveShadow = false;

      // 不进行旋转，保持原始方向
      // points.rotation.x = Math.PI / 2;
      
      sceneRef.current?.add(points);
      plyMeshRef.current = points;
      
      // 自动调整相机位置 - 参考three2.html的逻辑
      const boundingBox = new THREE.Box3().setFromObject(points);
      const center = boundingBox.getCenter(new THREE.Vector3());
      const size = boundingBox.getSize(new THREE.Vector3());

      const maxDim = Math.max(size.x, size.y, size.z);
      const fov = cameraRef.current!.fov * (Math.PI / 180);
      const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2);

      // 相机位置调整 - 更合理的视角
      cameraRef.current!.position.set(
        center.x + cameraDistance, 
        center.y + cameraDistance * 0.5,
        center.z + cameraDistance * 0.3
      );
      cameraRef.current!.lookAt(center);
      controlsRef.current!.target.copy(center);

      // 触发一次渲染
      needsUpdateRef.current = true;
      modelReadyRef.current = true;
    }, undefined, err => console.error('加载失败', err));
  }, [plyFileUrl]);
  
  //模型方法
  const loadPLYModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;

    // 清除模型标记（加载新模型时）
    sessionStorage.removeItem('currentModelFileName')
    console.log('[Canvas3D] 开始加载新模型，已清除旧模型标记')

    // 清理之前的模型
    if (plyMeshRef.current) {
      sceneRef.current.remove(plyMeshRef.current);

      // 正确处理 Points 和 Mesh 类型
      if (plyMeshRef.current instanceof THREE.Points || plyMeshRef.current instanceof THREE.Mesh) {
        if (plyMeshRef.current.geometry) {
          plyMeshRef.current.geometry.dispose();
        }

        if (plyMeshRef.current.material) {
          if (Array.isArray(plyMeshRef.current.material)) {
            plyMeshRef.current.material.forEach(material => material.dispose());
          } else if (plyMeshRef.current.material instanceof THREE.Material) {
            plyMeshRef.current.material.dispose();
          }
        }
      }

      plyMeshRef.current = null;
    }
    const loader = new PLYLoader();
    const modelFilePath = plyFileUrl || 'default_model.ply';

    console.log('正在加载3D模型，路径:', modelFilePath);

    loader.load(modelFilePath, geometry => {
      // 检查几何体是否有索引（面片数据）
      const hasIndices = geometry.index !== null && geometry.index.count > 0;
      // 检查顶点数量，如果超过一定阈值可能是点云
      const vertexCount = geometry.attributes.position.count;
      
      console.log('[Canvas3D] PLY文件分析:', {
        hasIndices,
        indexCount: hasIndices ? geometry.index!.count : 0,
        vertexCount,
        hasNormals: geometry.attributes.normal !== undefined,
        hasColors: geometry.attributes.color !== undefined
      });
      
      // 如果没有索引数据，作为点云处理
      const shouldLoadAsPoints = !hasIndices || vertexCount > 1000000;
      
      if (shouldLoadAsPoints) {
        console.log('[Canvas3D] 检测到点云数据，使用Points模式加载');
        
        // 对于超大型点云进行抽稀（降采样）
        let processedGeometry = geometry;
        const maxVertices = 500000; // 最大渲染顶点数
        
        if (vertexCount > maxVertices) {
          console.log(`[Canvas3D] 点云顶点数(${vertexCount})超过阈值(${maxVertices})，进行抽稀处理`);
          const step = Math.ceil(vertexCount / maxVertices);
          console.log(`[Canvas3D] 抽稀步长: ${step}`);
          
          const positions = geometry.attributes.position;
          const colors = geometry.attributes.color;
          const hasColor = colors !== undefined;
          
          const newVertexCount = Math.floor(vertexCount / step);
          const newPositions = new Float32Array(newVertexCount * 3);
          const newColors = hasColor ? new Float32Array(newVertexCount * 3) : null;
          
          // 抽稀采样
          for (let i = 0, j = 0; i < vertexCount; i += step, j++) {
            newPositions[j * 3] = positions.getX(i);
            newPositions[j * 3 + 1] = positions.getY(i);
            newPositions[j * 3 + 2] = positions.getZ(i);
            
            if (hasColor && newColors) {
              newColors[j * 3] = colors.getX(i);
              newColors[j * 3 + 1] = colors.getY(i);
              newColors[j * 3 + 2] = colors.getZ(i);
            }
          }
          
          // 创建新的几何体
          processedGeometry = new THREE.BufferGeometry();
          processedGeometry.setAttribute('position', new THREE.BufferAttribute(newPositions, 3));
          if (newColors) {
            processedGeometry.setAttribute('color', new THREE.BufferAttribute(newColors, 3));
          }
          
          console.log(`[Canvas3D] 抽稀完成，新顶点数: ${newVertexCount}`);
        }
        
        const finalVertexCount = processedGeometry.attributes.position.count;
        
        // 初始化颜色属性（如果没有）
        if (!processedGeometry.attributes.color) {
          const colors = new Float32Array(finalVertexCount * 3);
          const box = new THREE.Box3().setFromBufferAttribute(processedGeometry.attributes.position as THREE.BufferAttribute);
          const minY = box.min.y;
          const maxY = box.max.y;
          const heightRange = maxY - minY || 1;

          for (let i = 0; i < finalVertexCount; i++) {
            const y = processedGeometry.attributes.position.getY(i);
            const normalizedHeight = (y - minY) / heightRange;
            colors[i * 3 + 0] = 0.4 - normalizedHeight * 0.2;
            colors[i * 3 + 1] = 0.6 - normalizedHeight * 0.2;
            colors[i * 3 + 2] = 0.9 - normalizedHeight * 0.1;
          }
          processedGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        }

        // 创建点云材质 - 根据点云规模调整点大小
        const pointSize = finalVertexCount > 100000 ? 0.02 : 0.05;
        const material = new THREE.PointsMaterial({
          size: pointSize,
          vertexColors: true,
          transparent: true,
          opacity: 1.0,
          sizeAttenuation: true // 根据距离调整点大小
        });
        
        materialRef.current = material;
        
        const points = new THREE.Points(processedGeometry, material);
        points.castShadow = false;
        points.receiveShadow = false;
        
        // 保存原始几何体引用（用于精确选点）
        (points as any).originalGeometry = geometry;
        (points as any).decimationStep = vertexCount > maxVertices ? Math.ceil(vertexCount / maxVertices) : 1;
        
        sceneRef.current?.add(points);
        plyMeshRef.current = points;
        
        console.log('[Canvas3D] 点云加载完成，渲染顶点数:', finalVertexCount, '原始顶点数:', vertexCount);
      } else {
        // 有索引数据，作为Mesh加载
        console.log('[Canvas3D] 检测到网格数据，使用Mesh模式加载');
        
        geometry.computeVertexNormals();
        
        // 为3D模型创建材质
        const material = new THREE.MeshStandardMaterial({
          vertexColors: geometry.attributes.color ? true : false,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 1.0,
          roughness: 0.7,
          metalness: 0.2,
          flatShading: false,
          color: 0xffffff
        });
        
        materialRef.current = material;
        console.log('[Canvas3D] 3D模型材质创建完成，已保存到materialRef，opacity:', material.opacity, 'transparent:', material.transparent);

        const mesh = new THREE.Mesh(geometry, material);
        if (mesh.material instanceof Array) {
          materialRef.current = mesh.material[0];
        } else {
          materialRef.current = mesh.material as THREE.MeshStandardMaterial;
        }
        sceneRef.current?.add(mesh);
        plyMeshRef.current = mesh;
      }
      
      // 自动调整相机位置
      const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current!);
      const center = boundingBox.getCenter(new THREE.Vector3());
      const size = boundingBox.getSize(new THREE.Vector3());

      const maxDim = Math.max(size.x, size.y, size.z);
      const fov = cameraRef.current!.fov * (Math.PI / 180);
      const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2);

      // 相机位置调整
      cameraRef.current!.position.set(
        center.x + cameraDistance, 
        center.y + cameraDistance * 0.5,
        center.z + cameraDistance * 0.3
      );
      cameraRef.current!.lookAt(center);

      // 控制器中心对准模型中心
      controlsRef.current!.target.copy(center);

      // 触发一次渲染
      needsUpdateRef.current = true;
      modelReadyRef.current = true;
      
      // 设置模型加载标记
      sessionStorage.setItem('currentModelFileName', modelFilePath)
      console.log('[Canvas3D] 3D模型加载完成，已设置模型标记')
    }, undefined, err => console.error('加载失败', err));
  }, [plyFileUrl]);

  // 加载图像
  const loadImage = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current) return;

    // 清理之前的模型
    if (plyMeshRef.current) {
      sceneRef.current.remove(plyMeshRef.current);

      // 正确处理 Points 和 Mesh 类型
      if (plyMeshRef.current instanceof THREE.Points || plyMeshRef.current instanceof THREE.Mesh) {
        if (plyMeshRef.current.geometry) {
          plyMeshRef.current.geometry.dispose();
        }

        if (plyMeshRef.current.material) {
          if (Array.isArray(plyMeshRef.current.material)) {
            plyMeshRef.current.material.forEach(material => material.dispose());
          } else if (plyMeshRef.current.material instanceof THREE.Material) {
            plyMeshRef.current.material.dispose();
          }
        }
      }

      plyMeshRef.current = null;
    }

    if (!plyFileUrl) return;

    console.log('正在加载图像，路径:', plyFileUrl);

    // 创建纹理加载器
    const textureLoader = new THREE.TextureLoader();

    textureLoader.load(plyFileUrl, (texture) => {
      // 获取图像宽高比
      const imageAspect = texture.image.width / texture.image.height;

      // 创建平面几何体
      let planeWidth = 10;
      let planeHeight = planeWidth / imageAspect;

      const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        side: THREE.DoubleSide
      });

      const mesh = new THREE.Mesh(geometry, material);
      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;

      // 调整相机位置
      cameraRef.current!.position.set(0, 0, 15);
      cameraRef.current!.lookAt(0, 0, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
      }

      // 触发一次渲染
      needsUpdateRef.current = true;
    }, undefined, (err) => {
      console.error('图像加载失败', err);
    });
  }, [plyFileUrl]);

  // 根据文件类型加载不同的内容
  const loadContent = useCallback(() => {
    console.log('加载内容，文件类型:', fileType);

    switch (fileType) {
      case FileType.MODEL:
        // 原来是load3DModel()，现在改为loadPLYModel()
        loadPLYModel();
        break;
      case FileType.POINT_CLOUD:
        // 原来是loadPLYModel()，现在改为load3DModel()
        load3DModel();
        break;
      case FileType.IMAGE:
        loadImage();
        break;
      default:
        // 默认加载点云模型（兼容旧代码）
        loadPLYModel();
    }
  }, [fileType, load3DModel, loadPLYModel, loadImage]);

  // 更新渲染器尺寸
  const updateRendererSize = useCallback(() => {
    if (!canvasRef.current || !rendererRef.current || !cameraRef.current) return;

    const width = Math.max(1, canvasRef.current.clientWidth);
    const height = Math.max(1, canvasRef.current.clientHeight);

    rendererRef.current.setSize(width, height);
    cameraRef.current.aspect = width / height;
    cameraRef.current.updateProjectionMatrix();

    // 如果模型已被清除，清空渲染器
    if (!modelReadyRef.current && sceneRef.current) {
      rendererRef.current.clear(true, true, true);
      rendererRef.current.render(sceneRef.current, cameraRef.current);
    } else {
      needsUpdateRef.current = true;
    }
  }, []);

  // 清空模型事件（删除文件/重置）
  useEffect(() => {
    const clear = () => {
      if (plyMeshRef.current && sceneRef.current) {
        sceneRef.current.remove(plyMeshRef.current);
        if (plyMeshRef.current.geometry) plyMeshRef.current.geometry.dispose();
        if ((plyMeshRef.current as any).material) {
          const mat = (plyMeshRef.current as any).material as THREE.Material | THREE.Material[];
          if (Array.isArray(mat)) mat.forEach(m => m.dispose()); else mat.dispose();
        }
        plyMeshRef.current = null;
      }
      boundaryLinesRef.current.forEach(line => { sceneRef.current?.remove(line); line.geometry.dispose(); (line.material as THREE.Material)?.dispose?.(); });
      boundaryLinesRef.current = [];
      coordMarkersRef.current.forEach(m => { sceneRef.current?.remove(m); m.geometry.dispose(); (m.material as THREE.Material)?.dispose?.(); });
      coordMarkersRef.current = [];
      lastSelectedIndicesRef.current = [];
      clearSelectionData();
      
      // 清除模型标记
      sessionStorage.removeItem('currentModelFileName');
      console.log('[Canvas3D] 模型已清除，已移除模型标记');
      
      modelReadyRef.current = false;
      needsUpdateRef.current = true;
      materialRef.current = null;
      
      // 完全清空渲染器并重新渲染空场景
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        // 清空颜色缓冲和深度缓冲
        rendererRef.current.clear(true, true, true);
        // 渲染空场景
        rendererRef.current.render(sceneRef.current, cameraRef.current);
        // 再次清空确保没有残留
        rendererRef.current.clear(true, true, true);
      }
    };
    const off = eventBus.on('clearModel', clear);
    return () => { off(); };
  }, [clearSelectionData]);

  // 开始动画循环
  const startAnimationLoop = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;

    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);

      // 更新控制器（阻尼效果需要持续更新）
      let controlsNeedUpdate = false;
      if (controlsRef.current) {
        controlsNeedUpdate = controlsRef.current.update();
      }

      // 只在需要更新时才渲染坐标轴和主场景
      const shouldRender = needsUpdateRef.current || controlsNeedUpdate;
      
      if (shouldRender) {
        // 更新坐标轴渲染器（只在需要渲染时更新）
        if (axesRendererRef.current && axesSceneRef.current && axesCameraRef.current && cameraRef.current) {
          const mainCamera = cameraRef.current;
          const axesCamera = axesCameraRef.current;
          const target = controlsRef.current ? controlsRef.current.target : axesOrigin.current;
          const tempVec = axesTempVec.current;
          tempVec.copy(mainCamera.position).sub(target);
          if (tempVec.lengthSq() === 0) {
            tempVec.set(0, 0, 1);
          }
          tempVec.normalize().multiplyScalar(axesCameraDistance);
          axesCamera.position.copy(tempVec);
          axesCamera.up.copy(mainCamera.up);
          axesCamera.lookAt(0, 0, 0);
          axesCamera.updateProjectionMatrix();
          axesRendererRef.current.render(axesSceneRef.current, axesCamera);
        }

        // 渲染主场景
        if (rendererRef.current && sceneRef.current && cameraRef.current) {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
          needsUpdateRef.current = false; // 渲染后重置标记
        }
      }
    };

    animate();
  }, []);

  // 监听透明度变化事件
  useEffect(() => {
    console.log('[Canvas3D] 注册透明度变化事件监听器');
    
    const unsub = eventBus.on('modelOpacityChanged', (value: number) => {
      console.log('[Canvas3D] ===== 收到透明度变化事件 =====');
      console.log('[Canvas3D] 接收到的事件值(0-100):', value);
      
      // 转换为0-1范围
      const opacity = Math.max(0, Math.min(1, value / 100));
      console.log('[Canvas3D] 转换后的opacity值(0-1):', opacity);
      
      // 完全参考three3.html的实现：直接修改material.opacity
      // three3.html中：modelMaterial.opacity = this.value / 100;
      // 注意：three3.html中直接访问全局变量modelMaterial，我们通过materialRef访问
      
      // 参考Canvas2D的实现，确保透明度更新
      if (materialRef.current) {
        console.log('[Canvas3D] 使用materialRef直接设置透明度（参考three3.html）');
        // three3.html中只修改opacity，不修改transparent（因为创建时已经设置了）
        materialRef.current.opacity = opacity;
        // 确保材质需要更新
        materialRef.current.needsUpdate = true;
        console.log('[Canvas3D] materialRef设置完成，当前opacity:', materialRef.current.opacity);
      } else if (plyMeshRef.current) {
        // 备用方案：通过mesh访问材质（与Canvas2D保持一致）
        const object = plyMeshRef.current;
        if (object instanceof THREE.Points) {
          const mat = object.material as THREE.PointsMaterial;
          mat.opacity = opacity;
          mat.needsUpdate = true;
          materialRef.current = mat;
          console.log('[Canvas3D] 通过Points设置opacity:', opacity);
        } else if (object instanceof THREE.Mesh) {
          const mat = object.material as THREE.MeshStandardMaterial;
          mat.opacity = opacity;
          mat.needsUpdate = true;
          materialRef.current = mat;
          console.log('[Canvas3D] 通过Mesh设置opacity:', opacity);
        }
      } else {
        console.warn('[Canvas3D] materialRef和plyMeshRef都为空，无法设置透明度');
      }
      
      // 确保立即渲染（参考Canvas2D的实现，确保透明度变化立即可见）
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
      
      console.log('[Canvas3D] ===== 透明度变化事件处理完成 =====');
    });
    
    return () => {
      console.log('[Canvas3D] 卸载透明度变化事件监听器');
      unsub();
    };
  }, []);

  // 生成PLY内容(参考three3.html的generatePLYContent)
  const generatePLYContent = useCallback((selectedIndices: number[]): string => {
    if (!plyMeshRef.current) return '';

    // 获取原始几何体（如果有抽稀的话）
    const originalGeometry = (plyMeshRef.current as any).originalGeometry;
    const geometry = originalGeometry || plyMeshRef.current.geometry;
    
    const positions = geometry.getAttribute('position');
    const colors = geometry.getAttribute('color');
    const normals = geometry.getAttribute('normal');
    const worldMatrix = plyMeshRef.current.matrixWorld;

    // 验证索引范围
    const maxIndex = positions.count - 1;
    const validIndices = selectedIndices.filter(idx => idx >= 0 && idx <= maxIndex);
    
    if (validIndices.length !== selectedIndices.length) {
      console.warn(`[Canvas3D] 过滤无效索引: ${selectedIndices.length - validIndices.length} 个索引超出范围 [0, ${maxIndex}]`);
    }

    let header = 'ply\nformat ascii 1.0\n';
    header += `element vertex ${validIndices.length}\n`;
    header += 'property float x\nproperty float y\nproperty float z\n';
    if (normals) header += 'property float nx\nproperty float ny\nproperty float nz\n';
    if (colors) header += 'property uchar red\nproperty uchar green\nproperty uchar blue\n';
    header += 'end_header\n';

    let content = '';
    const worldPos = new THREE.Vector3();

    validIndices.forEach((index, idx) => {
      // 安全检查索引
      if (index < 0 || index >= positions.count) {
        console.warn(`[Canvas3D] 跳过无效索引: ${index}`);
        return;
      }
      
      worldPos.fromBufferAttribute(positions, index);
      worldPos.applyMatrix4(worldMatrix);

      if (idx < 4) {
        const localX = positions.getX(index);
        const localY = positions.getY(index);
        const localZ = positions.getZ(index);
        console.log(
          `[Canvas3D] PLY内容生成 - 顶点${idx + 1}: 索引=${index}, 局部坐标=(${localX?.toFixed?.(3) ?? 'N/A'}, ${localY?.toFixed?.(3) ?? 'N/A'}, ${localZ?.toFixed?.(3) ?? 'N/A'}), 世界坐标=(${worldPos.x.toFixed(3)}, ${worldPos.y.toFixed(3)}, ${worldPos.z.toFixed(3)})`
        );
      }

      content += `${worldPos.x} ${worldPos.y} ${worldPos.z}`;

      if (normals) {
        const nx = normals.getX(index);
        const ny = normals.getY(index);
        const nz = normals.getZ(index);
        content += ` ${nx} ${ny} ${nz}`;
      }

      if (colors) {
        const r = Math.floor(colors.getX(index) * 255);
        const g = Math.floor(colors.getY(index) * 255);
        const b = Math.floor(colors.getZ(index) * 255);
        content += ` ${r} ${g} ${b}`;
      }

      content += '\n';
    });

    const ply = header + content
    console.log('[Canvas3D] 生成PLY内容', {
      originalIndexCount: selectedIndices.length,
      validIndexCount: validIndices.length,
      vertexCount: validIndices.length,
      preview: ply.split('\n').slice(0, 10),
    })
    return ply;
  }, []);

  const expandSelectionRegion = useCallback((selectedPoints: Array<{ x: number; y: number; z: number }>) => {
    if (!plyMeshRef.current || selectedPoints.length < 4) {
      console.warn('[Canvas3D] expandSelectionRegion 输入不足，跳过', { selectedPoints })
      return 0
    }

    // 使用原始几何体进行扩展（如果有的话）
    const originalGeometry = (plyMeshRef.current as any).originalGeometry;
    const geometry = originalGeometry || plyMeshRef.current.geometry;
    const positions = geometry.getAttribute('position') as THREE.BufferAttribute | null
    if (!positions) {
      return 0
    }

    const basePoint = new THREE.Vector3(selectedPoints[0].x, selectedPoints[0].y, selectedPoints[0].z)
    const p1 = new THREE.Vector3(selectedPoints[1].x, selectedPoints[1].y, selectedPoints[1].z)
    const p2 = new THREE.Vector3(selectedPoints[2].x, selectedPoints[2].y, selectedPoints[2].z)

    const v1 = new THREE.Vector3().subVectors(p1, basePoint)
    const v2 = new THREE.Vector3().subVectors(p2, basePoint)
    const normal = new THREE.Vector3().crossVectors(v1, v2)
    if (normal.lengthSq() === 0) {
      return 0
    }
    normal.normalize()

    const xAxis = v1.clone().normalize()
    if (xAxis.lengthSq() === 0) {
      return 0
    }

    const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize()
    if (yAxis.lengthSq() === 0) {
      return 0
    }

    console.log('[Canvas3D] expandSelectionRegion 输入点:', selectedPoints)
    const polygon2D = selectedPoints.map((pt) => {
      const vec = new THREE.Vector3(pt.x, pt.y, pt.z).sub(basePoint)
      return { x: vec.dot(xAxis), y: vec.dot(yAxis) }
    })
    console.log('[Canvas3D] expandSelectionRegion 多边形投影点:', polygon2D)

    const matrixWorld = plyMeshRef.current.matrixWorld
    const worldVertex = new THREE.Vector3()
    const relative = new THREE.Vector3()

    const selectedSet = new Set<number>(lastSelectedIndicesRef.current)
    let added = 0

    for (let i = 0; i < positions.count; i++) {
      if (selectedSet.has(i)) continue
      worldVertex.fromBufferAttribute(positions, i)
      worldVertex.applyMatrix4(matrixWorld)
      relative.copy(worldVertex).sub(basePoint)
      const point2D = {
        x: relative.dot(xAxis),
        y: relative.dot(yAxis),
      }

      if (isPointInPolygon2D(point2D, polygon2D)) {
        selectedSet.add(i)
        lastSelectedIndicesRef.current.push(i)
        added++
      }
    }

    console.log('[Canvas3D] 多边形扩展完成', {
      added,
      total: lastSelectedIndicesRef.current.length,
    })
    return added
  }, [])

  // 鼠标点击事件处理（用于坡顶坡底选点）
  const onMouseClick = useCallback((event: MouseEvent) => {
    // 如果启用了坡顶坡底选点模式，处理点击选点
    if (slopePointSelectionModeRef.current.enabled && plyMeshRef.current && sceneRef.current && cameraRef.current && rendererRef.current) {
      const rect = rendererRef.current.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      console.log('[Canvas3D] 鼠标点击 - 屏幕坐标:', event.clientX, event.clientY);
      console.log('[Canvas3D] NDC坐标:', mouse.x, mouse.y);

      const raycaster = new THREE.Raycaster();
      // 增加射线检测的阈值，对点云更加宽容
      raycaster.params.Points.threshold = 0.5;
      raycaster.setFromCamera(mouse, cameraRef.current);

      let intersectionPoint: THREE.Vector3 | null = null;
      let selectedVertexIndex: number = -1;

      // 尝试与模型相交
      if (plyMeshRef.current instanceof THREE.Mesh) {
        console.log('[Canvas3D] 模型类型: Mesh');
        const intersects = raycaster.intersectObject(plyMeshRef.current, true);
        console.log('[Canvas3D] 射线检测结果数量:', intersects.length);
        
        if (intersects.length > 0) {
          intersectionPoint = intersects[0].point.clone();
          console.log('[Canvas3D] Mesh选点成功 - 交点坐标:', {
            x: intersectionPoint.x,
            y: intersectionPoint.y,
            z: intersectionPoint.z
          });
          
          // 找到最近的顶点索引
          const positions = plyMeshRef.current.geometry.getAttribute('position');
          let minDist = Infinity;
          const localPoint = intersectionPoint.clone();
          localPoint.applyMatrix4(new THREE.Matrix4().copy(plyMeshRef.current.matrixWorld).invert());
          
          for (let i = 0; i < positions.count; i++) {
            const vertex = new THREE.Vector3().fromBufferAttribute(positions, i);
            const dist = vertex.distanceTo(localPoint);
            if (dist < minDist) {
              minDist = dist;
              selectedVertexIndex = i;
            }
          }
          console.log('[Canvas3D] 最近顶点索引:', selectedVertexIndex, '距离:', minDist);
        } else {
          console.warn('[Canvas3D] Mesh选点失败：射线未与模型相交');
          alert('未能选中模型上的点，请重试');
          return;
        }
      } else if (plyMeshRef.current instanceof THREE.Points) {
        console.log('[Canvas3D] 模型类型: Points');
        
        // 获取原始几何体（如果有抽稀的话）
        const originalGeometry = (plyMeshRef.current as any).originalGeometry;
        const decimationStep = (plyMeshRef.current as any).decimationStep || 1;
        
        // 使用原始几何体进行选点（更精确）
        const searchGeometry = originalGeometry || plyMeshRef.current.geometry;
        const positions = searchGeometry.attributes.position;
        const originalVertexCount = positions.count;
        
        // 获取渲染用的顶点数
        const renderPositions = plyMeshRef.current.geometry.getAttribute('position');
        const renderVertexCount = renderPositions.count;
        
        console.log('[Canvas3D] 点云顶点数 - 原始:', originalVertexCount, '渲染:', renderVertexCount, '抽稀步长:', decimationStep);
        
        // 根据点云规模动态调整阈值
        const baseThreshold = originalVertexCount > 500000 ? 5.0 : 2.0;
        raycaster.params.Points.threshold = baseThreshold;
        console.log('[Canvas3D] 射线检测阈值设置为:', baseThreshold);
        
        // 先尝试使用内置的射线检测（在渲染几何体上）
        const intersects = raycaster.intersectObject(plyMeshRef.current);
        console.log('[Canvas3D] 点云射线检测结果数量:', intersects.length);
        
        if (intersects.length > 0) {
          // 获取在渲染几何体上的索引
          const renderIndex = intersects[0].index || -1;
          
          // 如果使用了抽稀，将渲染索引映射回原始索引
          if (decimationStep > 1 && renderIndex >= 0) {
            // 在原始索引附近搜索最近的实际顶点
            const approximateOriginalIndex = renderIndex * decimationStep;
            const searchRange = Math.floor(decimationStep / 2);
            
            const rayOrigin = raycaster.ray.origin.clone();
            const rayDirection = raycaster.ray.direction.clone();
            
            let minDistance = Infinity;
            let bestOriginalIndex = approximateOriginalIndex;
            
            // 在近似索引附近搜索
            const startIdx = Math.max(0, approximateOriginalIndex - searchRange);
            const endIdx = Math.min(originalVertexCount, approximateOriginalIndex + searchRange);
            
            for (let i = startIdx; i < endIdx; i++) {
              const vertex = new THREE.Vector3();
              vertex.fromBufferAttribute(positions, i);
              vertex.applyMatrix4(plyMeshRef.current.matrixWorld);
              
              // 计算点到射线的距离
              const vecToPoint = new THREE.Vector3().subVectors(vertex, rayOrigin);
              const projected = vecToPoint.dot(rayDirection);
              const closestPointOnRay = rayOrigin.clone().add(rayDirection.clone().multiplyScalar(projected));
              const distance = vertex.distanceTo(closestPointOnRay);
              
              if (distance < minDistance) {
                minDistance = distance;
                bestOriginalIndex = i;
              }
            }
            
            selectedVertexIndex = bestOriginalIndex;
            intersectionPoint = new THREE.Vector3();
            intersectionPoint.fromBufferAttribute(positions, selectedVertexIndex);
            intersectionPoint.applyMatrix4(plyMeshRef.current.matrixWorld);
            
            console.log('[Canvas3D] 点云选点成功（抽稀映射）- 渲染索引:', renderIndex, '原始索引:', selectedVertexIndex);
          } else {
            // 没有抽稀，直接使用索引
            intersectionPoint = intersects[0].point.clone();
            selectedVertexIndex = renderIndex;
            console.log('[Canvas3D] 点云选点成功（内置方法）- 交点坐标:', {
              x: intersectionPoint.x,
              y: intersectionPoint.y,
              z: intersectionPoint.z,
              index: selectedVertexIndex
            });
          }
        } else {
          // 如果内置方法失败，使用手动查找最近顶点的方法（在原始几何体上）
          console.log('[Canvas3D] 内置方法失败，尝试手动查找最近顶点');
          
          let minDistance = Infinity;
          let closestPoint = new THREE.Vector3();
          let closestIndex = -1;
          
          // 将射线转换到模型的局部坐标系
          const localRay = raycaster.ray.clone();
          const inverseMatrix = new THREE.Matrix4().copy(plyMeshRef.current.matrixWorld).invert();
          localRay.applyMatrix4(inverseMatrix);
          
          // 根据点云规模动态调整搜索阈值和步长
          const searchThreshold = originalVertexCount > 1000000 ? 15.0 : 10.0;
          const step = originalVertexCount > 2000000 ? 50 : (originalVertexCount > 1000000 ? 20 : 1);
          
          console.log('[Canvas3D] 手动搜索阈值:', searchThreshold, '步长:', step);
          
          // 使用空间分区优化 - 只检查射线附近的点
          const rayOriginLocal = localRay.origin.clone();
          const rayDirectionLocal = localRay.direction.clone();
          
          for (let i = 0; i < originalVertexCount; i += step) {
            const vertex = new THREE.Vector3();
            vertex.fromBufferAttribute(positions, i);
            
            // 快速包围盒检查 - 只检查射线附近的点
            const vecToPoint = new THREE.Vector3().subVectors(vertex, rayOriginLocal);
            const projected = vecToPoint.dot(rayDirectionLocal);
            
            // 如果点在射线后方很远，跳过
            if (projected < -searchThreshold) continue;
            
            // 计算点到射线的垂直距离
            const closestPointOnRay = rayOriginLocal.clone().add(rayDirectionLocal.clone().multiplyScalar(projected));
            const distanceToRay = vertex.distanceTo(closestPointOnRay);
            
            if (distanceToRay < minDistance && distanceToRay < searchThreshold) {
              minDistance = distanceToRay;
              closestIndex = i;
              closestPoint.fromBufferAttribute(positions, i);
              closestPoint.applyMatrix4(plyMeshRef.current.matrixWorld);
            }
          }
          
          if (minDistance < Infinity && closestIndex >= 0) {
            intersectionPoint = closestPoint;
            selectedVertexIndex = closestIndex;
            console.log('[Canvas3D] 点云选点成功（手动方法）- 最近顶点:', {
              index: closestIndex,
              distance: minDistance,
              x: intersectionPoint.x,
              y: intersectionPoint.y,
              z: intersectionPoint.z
            });
          } else {
            console.warn('[Canvas3D] 点云选点失败：未找到合适的顶点，最小距离:', minDistance);
            alert('未能选中点云上的点，请靠近模型点击');
            return;
          }
        }
      }

      if (intersectionPoint && selectedVertexIndex >= 0) {
        const currentCount = slopePointSelectionModeRef.current.currentPoints.length;
        
        // 使用当前选择的点类型（由工具栏切换控制）
        const pointType: 'top' | 'bottom' = slopePointSelectionModeRef.current.currentPointType;
        
        const point = {
          x: intersectionPoint.x,
          y: intersectionPoint.y,
          z: intersectionPoint.z,
          type: pointType
        };
        
        console.log('[Canvas3D] 手动选点：添加点', {
          index: currentCount + 1,
          vertexIndex: selectedVertexIndex,
          type: pointType,
          coordinates: { x: point.x, y: point.y, z: point.z }
        });
        
        slopePointSelectionModeRef.current.currentPoints.push(point);
        
        // 将顶点索引添加到lastSelectedIndicesRef，用于后续生成PLY内容
        if (!lastSelectedIndicesRef.current.includes(selectedVertexIndex)) {
          lastSelectedIndicesRef.current.push(selectedVertexIndex);
          console.log('[Canvas3D] 已添加顶点索引到lastSelectedIndicesRef:', selectedVertexIndex, '当前总数:', lastSelectedIndicesRef.current.length);
        } else {
          console.log('[Canvas3D] 顶点索引已存在，跳过:', selectedVertexIndex);
        }
        
        // 在模型上标记选中的顶点（改变颜色）
        // 注意：如果使用抽稀，selectedVertexIndex是原始索引，需要映射到渲染索引
        if (plyMeshRef.current) {
          const decimationStep = (plyMeshRef.current as any).decimationStep || 1;
          const renderIndex = decimationStep > 1 ? Math.floor(selectedVertexIndex / decimationStep) : selectedVertexIndex;
          
          const colors = plyMeshRef.current.geometry.getAttribute('color');
          const maxRenderIndex = plyMeshRef.current.geometry.attributes.position.count - 1;
          
          if (colors && renderIndex >= 0 && renderIndex <= maxRenderIndex) {
            if (!plyMeshRef.current.geometry.userData.originalColors) {
              plyMeshRef.current.geometry.userData.originalColors = colors.clone();
            }
            // 标记为红色
            colors.setXYZ(renderIndex, 1.0, 0.0, 0.0);
            colors.needsUpdate = true;
            console.log('[Canvas3D] 已标记顶点颜色 - 原始索引:', selectedVertexIndex, '渲染索引:', renderIndex);
          } else {
            console.warn('[Canvas3D] 无法标记顶点颜色 - 渲染索引越界:', renderIndex, '最大索引:', maxRenderIndex);
          }
        }
          
          // 创建标记点（坡顶点用蓝色，坡底点用红色）
          const markerColor = pointType === 'top' ? 0x0000ff : 0xff0000;
          // 根据模型大小调整标记点大小（改为原来的1/10）
          const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current);
          const modelSize = boundingBox.getSize(new THREE.Vector3());
          const maxDimension = Math.max(modelSize.x, modelSize.y, modelSize.z);
          
          // 标记点半径为最大尺寸的0.1%（原来的1/10）
          let markerRadius = maxDimension * 0.0008;
          
          // 根据点云规模微调
          if (maxDimension > 1000) {
            markerRadius = maxDimension * 0.0003; // 超大型点云
          } else if (maxDimension > 100) {
            markerRadius = maxDimension * 0.0005; // 大型点云
          } else if (maxDimension < 10) {
            markerRadius = maxDimension * 0.002; // 小型点云
          }
          
          // 确保标记点不会太小（至少0.01）
          markerRadius = Math.max(0.01, markerRadius);
          
          console.log('[Canvas3D] 标记点大小计算:', {
            maxDimension: maxDimension.toFixed(2),
            markerRadius: markerRadius.toFixed(4)
          });
          
          const markerGeometry = new THREE.SphereGeometry(markerRadius, 16, 16);
          const markerMaterial = new THREE.MeshBasicMaterial({ color: markerColor });
          const marker = new THREE.Mesh(markerGeometry, markerMaterial);
          marker.position.copy(intersectionPoint);
          sceneRef.current.add(marker);
          slopePointMarkersRef.current.push(marker);
          
          // 创建文字标签
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d')!;
          canvas.width = 128;
          canvas.height = 64;
          context.fillStyle = 'white';
          context.fillRect(0, 0, 128, 64);
          context.fillStyle = pointType === 'top' ? '#0000ff' : '#ff0000';
          context.font = 'Bold 24px Arial';
          context.textAlign = 'center';
          // 标签文本：根据当前类型的点数量来编号
          const sameTypePoints = slopePointSelectionModeRef.current.currentPoints.filter(p => p.type === pointType);
          const pointIndex = sameTypePoints.length;
          const labelText = pointType === 'top' ? `坡顶${pointIndex}` : `坡脚${pointIndex}`;
          context.fillText(labelText, 64, 40);
          
          const texture = new THREE.CanvasTexture(canvas);
          const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
          const sprite = new THREE.Sprite(spriteMaterial);
          sprite.position.copy(intersectionPoint);
          sprite.position.y += 0.3;
          sprite.scale.set(0.4, 0.2, 1);
          sceneRef.current.add(sprite);
          slopePointLabelsRef.current.push(sprite);
          
          needsUpdateRef.current = true;
          
          // 实时更新selectionStore，让BlastArea组件可以同步显示
          const pointsCopy = slopePointSelectionModeRef.current.currentPoints.map((p, idx) => {
            const pointCopy = {
              x: p.x,
              y: p.y,
              z: p.z,
              type: p.type
            };
            return pointCopy;
          });
          
          const plyContent = generatePLYContent(lastSelectedIndicesRef.current);
          setSelectionData({
            points: pointsCopy,
            vertexIndices: [...lastSelectedIndicesRef.current],
            plyContent,
          });
          console.log('[Canvas3D] 选点更新，写入selectionStore', {
            pointCount: pointsCopy.length,
            vertexCount: lastSelectedIndicesRef.current.length,
          });
      }
      
      return; // 选点模式下不处理其他逻辑
    }
  }, []);

  // 鼠标按下事件处理
  const onMouseDown = useCallback((event: MouseEvent) => {
    if (!rendererRef.current) return;

    // 如果启用了选点模式，由onMouseClick处理
    if (slopePointSelectionModeRef.current.enabled) {
      return;
    }

    isSelectingRef.current = true;

    const rect = rendererRef.current.domElement.getBoundingClientRect();
    selectionStartRef.current.set(
      event.clientX - rect.left,
      event.clientY - rect.top
    );
    selectionEndRef.current.copy(selectionStartRef.current);
  }, []);

  // 鼠标移动事件处理
  const onMouseMove = useCallback((event: MouseEvent) => {
    if (!isSelectingRef.current || !rendererRef.current) return;

    const rect = rendererRef.current.domElement.getBoundingClientRect();
    selectionEndRef.current.set(
      event.clientX - rect.left,
      event.clientY - rect.top
    );

    needsUpdateRef.current = true;
  }, []);

  // 鼠标释放事件处理
  const onMouseUp = useCallback(() => {
    if (!isSelectingRef.current) return;

    isSelectingRef.current = false;

    if (selectionMode === 'rectangle') {
      // 假设有一个selectVerticesInRectangle函数
      // selectVerticesInRectangle(selectionStartRef.current, selectionEndRef.current);
    } else if (selectionMode === 'circle') {
      // 假设有一个selectVerticesInCircle函数
      // selectVerticesInCircle(selectionStartRef.current, selectionEndRef.current);
    }

    needsUpdateRef.current = true;
  }, [selectionMode]);

  // 根据坐标标记点(参考three3.html的markPointAndFindNearest)
  const markPointByCoordinates = useCallback((points: Array<{x: number, y: number, z?: number}>) => {
    console.log('[Canvas3D] markPointByCoordinates被调用，接收到的点:', points);
    
    if (!plyMeshRef.current || !sceneRef.current) {
      console.warn('[Canvas3D] markPointByCoordinates: plyMeshRef或sceneRef为空');
      return;
    }

    // 清除之前的坐标标记
    coordMarkersRef.current.forEach(marker => {
      sceneRef.current?.remove(marker);
      marker.geometry.dispose();
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose();
      }
    });
    coordMarkersRef.current = [];
    lastSelectedIndicesRef.current = [];

    const positions = plyMeshRef.current.geometry.getAttribute('position');
    if (!positions) {
      console.warn('[Canvas3D] markPointByCoordinates: 无法获取position属性');
      return;
    }

    console.log('[Canvas3D] 模型顶点总数:', positions.count);

    // 为每个输入的坐标找到最近的顶点并标记（参考three3.html的markPointAndFindNearest）
    points.forEach((point, pointIdx) => {
      console.log(`[Canvas3D] 处理第${pointIdx + 1}个点:`, point);
      
      // 验证坐标是否有效
      if (point.x === 0 && point.y === 0 && (point.z === 0 || point.z === undefined)) {
        console.warn(`[Canvas3D] 警告：第${pointIdx + 1}个点的坐标为(0,0,0)，可能无效`);
      }
      
      // 支持3D坐标，如果没有z则尝试从模型中找到最近的z值
      const inputPoint = new THREE.Vector3(
        point.x, 
        point.y, 
        point.z !== undefined ? point.z : 0
      );
      
      console.log(`[Canvas3D] 输入点坐标:`, inputPoint);
      
      // 创建红色标记点（参考three3.html使用红色标记）
      const markerGeometry = new THREE.SphereGeometry(0.03, 16, 16);
      const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
      const marker = new THREE.Mesh(markerGeometry, markerMaterial);
      marker.position.copy(inputPoint);
      sceneRef.current?.add(marker);
      coordMarkersRef.current.push(marker);

      // 找到最近的顶点索引（参考three3.html的逻辑）
      let minDistance = Infinity;
      let closestIndex = -1;

      // 将输入点转换到模型的局部坐标系（参考three3.html第1561行）
      const localPoint = inputPoint.clone();
      if (plyMeshRef.current) {
        const inverseMatrix = new THREE.Matrix4().copy(plyMeshRef.current.matrixWorld).invert();
        localPoint.applyMatrix4(inverseMatrix);
      }

      console.log(`[Canvas3D] 转换到局部坐标系的点:`, localPoint);

      // 遍历所有顶点，找到距离最近的顶点（参考three3.html第1563-1571行）
      for (let i = 0; i < positions.count; i++) {
        const vertex = new THREE.Vector3().fromBufferAttribute(positions, i);
        const distance = localPoint.distanceTo(vertex);

        if (distance < minDistance) {
          minDistance = distance;
          closestIndex = i;
        }
      }

      if (closestIndex >= 0) {
        // 验证找到的顶点坐标
        const closestVertex = new THREE.Vector3().fromBufferAttribute(positions, closestIndex);
        const worldVertex = closestVertex.clone();
        if (plyMeshRef.current) {
          worldVertex.applyMatrix4(plyMeshRef.current.matrixWorld);
        }
        console.log(`[Canvas3D] 找到最近顶点，索引: ${closestIndex}, 距离: ${minDistance.toFixed(4)}, 局部坐标:`, closestVertex, '世界坐标:', worldVertex);
        
        lastSelectedIndicesRef.current.push(closestIndex);
      } else {
        console.warn(`[Canvas3D] 未找到最近的顶点，输入点:`, inputPoint);
      }
    });

    needsUpdateRef.current = true;
    console.log('[Canvas3D] 标记了', points.length, '个坐标点，选中了', lastSelectedIndicesRef.current.length, '个顶点');
    console.log('[Canvas3D] 选中的顶点索引:', lastSelectedIndicesRef.current);
  }, []);

  // 智能识别接口返回的边坡边界线不在 3D 中绘制，避免与「确定并绘图」产生的 Line2 坡顶/坡脚线重叠；仍通过 eventBus 供 2D 等使用
  const displaySlopeBoundaryLines = useCallback((_boundaryData: BoundaryLineData[]) => {
    clearSlopeBoundaryLines()
    needsUpdateRef.current = true
  }, [clearSlopeBoundaryLines])

  // 调用后端API生成边界线(参考three3.html的generateBoundaryLines)
  const generateBoundaryLines = useCallback(async () => {
    const selectionState = useSelectionStore.getState()
    const sourceIndices =
      selectionState.vertexIndices.length > 0 ? selectionState.vertexIndices : lastSelectedIndicesRef.current
    const sourcePlyContent =
      selectionState.vertexIndices.length > 0 && selectionState.plyContent
        ? selectionState.plyContent
        : null

    console.log('[Canvas3D] generateBoundaryLines被调用');
    console.log('[Canvas3D] 数据来源', {
      fromStore: selectionState.vertexIndices.length > 0,
      vertexCountStore: selectionState.vertexIndices.length,
      vertexCountRef: lastSelectedIndicesRef.current.length,
    });
    
    if (!plyMeshRef.current || sourceIndices.length === 0) {
      console.warn('[Canvas3D] 没有选中的区域可供生成边界线');
      return;
    }

    try {
      console.log('[Canvas3D] ===== 开始生成边界线 =====');
      console.log('[Canvas3D] 选中顶点索引数量:', lastSelectedIndicesRef.current.length);
      console.log('[Canvas3D] 选中顶点索引列表:', JSON.stringify(lastSelectedIndicesRef.current));
      
      let plyContent = sourcePlyContent
      if (!plyContent) {
      if (!plyMeshRef.current) {
        console.error('[Canvas3D] plyMeshRef.current为空，无法生成PLY内容');
        return;
      }
      
      const positions = plyMeshRef.current.geometry.getAttribute('position');
      const maxIndex = positions.count - 1;
        const invalidIndices = sourceIndices.filter(idx => idx < 0 || idx > maxIndex);
      if (invalidIndices.length > 0) {
        console.error('[Canvas3D] 发现无效的顶点索引:', invalidIndices, '最大索引:', maxIndex);
      }
      
        console.log('[Canvas3D] 开始生成PLY内容，选中顶点数:', sourceIndices.length);
        plyContent = generatePLYContent(sourceIndices);
      } else {
        console.log('[Canvas3D] 使用store中的PLY内容，顶点数:', selectionState.vertexIndices.length, '长度:', plyContent.length)
      }
      
      // 检查PLY内容的前几行，验证坐标是否有效
      const lines = plyContent.split('\n');
      const dataLines = lines.filter(line => line.trim() && !line.startsWith('ply') && !line.startsWith('format') && !line.startsWith('element') && !line.startsWith('property') && !line.startsWith('end_header'));
      console.log('[Canvas3D] PLY数据行数:', dataLines.length);
      console.log('[Canvas3D] PLY前4行数据:', dataLines.slice(0, 4));
      
      // 检查是否有全为0的坐标
      const zeroCoords = dataLines.filter(line => {
        const coords = line.trim().split(/\s+/);
        if (coords.length >= 3) {
          const x = parseFloat(coords[0]);
          const y = parseFloat(coords[1]);
          const z = parseFloat(coords[2]);
          return x === 0 && y === 0 && z === 0;
        }
        return false;
      });
      if (zeroCoords.length > 0) {
        console.warn('[Canvas3D] 警告：发现', zeroCoords.length, '行全为0的坐标！');
      }
      
      console.log('[Canvas3D] PLY内容前500字符:', plyContent.substring(0, 500));
      
      const blob = new Blob([plyContent], { type: 'text/plain' });
      console.log('[Canvas3D] Blob创建完成，大小:', blob.size, 'bytes');

      const formData = new FormData();
      formData.append('ply_file', blob, 'selected_region.ply');
      formData.append('generate_type', 'boundary');
      console.log('[Canvas3D] FormData创建完成，准备发送请求');
      console.log('[Canvas3D] 将发送到后端的数据', {
        vertexCount: lastSelectedIndicesRef.current.length,
        plySize: blob.size,
      })

      // 使用API配置工具获取API地址（支持本地/远程切换）
      const { getFlaskApiUrl } = await import('~/utils/apiConfig');
      const apiUrl = getFlaskApiUrl('/process_slope_ply');
      console.log('[Canvas3D] 发送请求到:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData
      });

      console.log('[Canvas3D] 收到响应，status:', response.status, 'ok:', response.ok);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[Canvas3D] 响应错误，错误内容:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }

      const data: BackendResponse = await response.json();
      
      console.log('[Canvas3D] 后端返回的完整数据:', data);
      console.log('[Canvas3D] data.success:', data.success);
      console.log('[Canvas3D] data.slope_boundary_lines:', data.slope_boundary_lines);
      console.log('[Canvas3D] data.slope_boundary_lines?.length:', data.slope_boundary_lines?.length);

      // 参考three3.html的逻辑：检查success和slope_boundary_lines数组长度
      if (data.success) {
        if (data.slope_boundary_lines && data.slope_boundary_lines.length > 0) {
          displaySlopeBoundaryLines(data.slope_boundary_lines);
          // 同时通知Canvas2D显示边界线
          eventBus.emit('displayBoundaryLines', data.slope_boundary_lines);
          console.log('[Canvas3D] 边界线生成成功（3D 不绘制 API 细线，已清除旧线）', data.slope_boundary_lines.length, '条数据');
          
          // 输出结果信息（参考three3.html）
          if (data.result_info) {
            console.log('[Canvas3D] 检测结果:', {
              total_points: data.result_info.total_points,
              slope_points: data.result_info.slope_points,
              slope_clusters: data.result_info.slope_clusters,
              boundary_lines_count: data.result_info.boundary_lines_count
            });
          }
        } else {
          console.warn('[Canvas3D] 后端返回成功，但slope_boundary_lines为空或长度为0');
          clearSlopeBoundaryLines();
          eventBus.emit('displayBoundaryLines', []);
          console.warn('[Canvas3D] 完整响应数据:', JSON.stringify(data, null, 2));
        }
      } else {
        console.error('[Canvas3D] 边界线生成失败:', data.error);
        console.error('[Canvas3D] 完整响应数据:', JSON.stringify(data, null, 2));
      }
    } catch (error) {
      console.error('生成边界线时出错:', error);
    }
  }, [clearSlopeBoundaryLines, displaySlopeBoundaryLines, generatePLYContent]);

const clearClosedLoop = useCallback(() => {
  if (!sceneRef.current) return
  closedLoopRefs.current.forEach((line) => {
    sceneRef.current?.remove(line)
    line.geometry.dispose()
    const material = line.material as LineMaterial | undefined
    if (material) material.dispose()
  })
  closedLoopRefs.current = []
  closedLoopPointsRef.current = []
  needsUpdateRef.current = true
}, [])

const setClosedLoopVisible = useCallback((visible: boolean) => {
  closedLoopRefs.current.forEach((line) => {
    line.visible = visible
  })
  needsUpdateRef.current = true
}, [])

// 清除坡顶线和坡脚线
const clearSlopeLines = useCallback(() => {
  if (!sceneRef.current) return;
  slopeLinesRef.current.forEach((line) => {
    sceneRef.current?.remove(line);
    line.geometry.dispose();
    if (line.material instanceof LineMaterial) {
      line.material.dispose();
    }
  });
  slopeLinesRef.current = [];
  needsUpdateRef.current = true;
}, []);

// 绘制坡顶线和坡脚线（使用Line2实现粗线条）
const drawSlopeLines = useCallback((data: {
  topPoints: Array<{x: number, y: number, z: number}>,
  bottomPoints: Array<{x: number, y: number, z: number}>
}) => {
  if (!sceneRef.current || !rendererRef.current) {
    console.warn('[Canvas3D] drawSlopeLines: sceneRef或rendererRef为空');
    return;
  }
  
  // 清除之前的坡顶线和坡脚线
  clearSlopeLines();
  
  const { topPoints, bottomPoints } = data;
  
  // 获取渲染器尺寸用于LineMaterial
  const size = new THREE.Vector2();
  rendererRef.current.getSize(size);
  
  // 绘制坡顶线（蓝色）- 使用Line2
  if (topPoints.length >= 2) {
    const topPositions: number[] = [];
    topPoints.forEach(p => {
      topPositions.push(p.x, p.y, p.z);
    });
    
    const topGeometry = new LineGeometry();
    topGeometry.setPositions(topPositions);
    
    const topMaterial = new LineMaterial({
      color: 0x16a34a, // 绿色（与自由边界一致）
      linewidth: 4, // 像素单位的线宽
      resolution: size,
      dashed: false
    });
    
    const topLine = new Line2(topGeometry, topMaterial);
    topLine.computeLineDistances();
    sceneRef.current.add(topLine);
    slopeLinesRef.current.push(topLine);
    console.log('[Canvas3D] 已绘制坡顶线（Line2），点数:', topPoints.length);
  } else if (topPoints.length === 1) {
    console.log('[Canvas3D] 坡顶点只有1个，无法绘制线条');
  }
  
  // 绘制坡脚线（橙色）- 使用Line2
  if (bottomPoints.length >= 2) {
    const bottomPositions: number[] = [];
    bottomPoints.forEach(p => {
      bottomPositions.push(p.x, p.y, p.z);
    });
    
    const bottomGeometry = new LineGeometry();
    bottomGeometry.setPositions(bottomPositions);
    
    const bottomMaterial = new LineMaterial({
      color: 0xff6600, // 橙色
      linewidth: 4, // 像素单位的线宽
      resolution: size,
      dashed: false
    });
    
    const bottomLine = new Line2(bottomGeometry, bottomMaterial);
    bottomLine.computeLineDistances();
    sceneRef.current.add(bottomLine);
    slopeLinesRef.current.push(bottomLine);
    console.log('[Canvas3D] 已绘制坡脚线（Line2），点数:', bottomPoints.length);
  } else if (bottomPoints.length === 1) {
    console.log('[Canvas3D] 坡脚点只有1个，无法绘制线条');
  }
  
  needsUpdateRef.current = true;
}, [clearSlopeLines]);

const clearMeshBoundaryLines = useCallback(() => {
  if (!sceneRef.current) return;
  meshBoundaryLinesRef.current.forEach((line) => {
      sceneRef.current?.remove(line);
      line.geometry.dispose();
      if (line.material instanceof THREE.Material) {
        line.material.dispose();
      }
    });
  meshBoundaryLinesRef.current = [];
  needsUpdateRef.current = true;
}, [])

const displayMeshBoundaryLines = useCallback((meshBoundaryData: MeshBoundaryLineData[]) => {
  if (!sceneRef.current) {
    console.warn('[Canvas3D] 显示网格边界线失败：sceneRef为空');
    return;
  }

  clearMeshBoundaryLines();

  meshBoundaryData.forEach((boundary, index) => {
    if (!boundary.points?.length || !boundary.lines?.length) {
      console.warn('[Canvas3D] mesh boundary 数据不足，跳过', index);
      return;
    }

        const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(boundary.points.length * 3);

    boundary.points.forEach((point, idx) => {
      positions[idx * 3] = point[0];
      positions[idx * 3 + 1] = point[1];
      positions[idx * 3 + 2] = point[2];
    });

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const indices = new Uint32Array(boundary.lines.length * 2);
    boundary.lines.forEach((line, idx) => {
      indices[idx * 2] = line[0];
      indices[idx * 2 + 1] = line[1];
    });
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));

        const material = new THREE.LineBasicMaterial({
      color: new THREE.Color(boundary.color[0], boundary.color[1], boundary.color[2]),
      linewidth: 2,
          transparent: true,
      opacity: 0.9,
    });

    const lineSegments = new THREE.LineSegments(geometry, material);
    sceneRef.current.add(lineSegments);
    meshBoundaryLinesRef.current.push(lineSegments);
  });

  needsUpdateRef.current = true;
  console.log('[Canvas3D] 显示网格边界线数量:', meshBoundaryLinesRef.current.length);
}, [clearMeshBoundaryLines])

const generateMeshBoundaryLines = useCallback(async () => {
  const selectionState = useSelectionStore.getState()
  const sourceIndices =
    selectionState.vertexIndices.length > 0 ? selectionState.vertexIndices : lastSelectedIndicesRef.current
  const sourcePlyContent =
    selectionState.vertexIndices.length > 0 && selectionState.plyContent
      ? selectionState.plyContent
      : null

  console.log('[Canvas3D] generateMeshBoundaryLines被调用')
  console.log('[Canvas3D] mesh boundary 数据来源', {
    fromStore: selectionState.vertexIndices.length > 0,
    vertexCountStore: selectionState.vertexIndices.length,
    vertexCountRef: lastSelectedIndicesRef.current.length,
  })

  if (!plyMeshRef.current || sourceIndices.length === 0) {
    console.warn('[Canvas3D] 没有选中的区域可供生成网格边界线')
    return
  }

  try {
    console.log('[Canvas3D] ===== 开始生成网格边界线 =====')
    let plyContent = sourcePlyContent
    if (!plyContent) {
      console.log('[Canvas3D] mesh boundary 使用lastSelectedIndicesRef生成PLY，数量:', sourceIndices.length)
      plyContent = generatePLYContent(sourceIndices)
      } else {
      console.log('[Canvas3D] mesh boundary 使用store中的PLY内容，长度:', plyContent.length)
    }

    const blob = new Blob([plyContent], { type: 'text/plain' })
    const formData = new FormData()
    formData.append('ply_file', blob, 'selected_region.ply')
    formData.append('generate_type', 'mesh_boundary')

    const { getFlaskApiUrl } = await import('~/utils/apiConfig')
    const apiUrl = getFlaskApiUrl('/process_slope_ply')

    console.log('[Canvas3D] mesh boundary 请求地址:', apiUrl, '数据大小:', blob.size)
    const response = await fetch(apiUrl, {
      method: 'POST',
      body: formData,
    })

    console.log('[Canvas3D] mesh boundary 收到响应:', response.status, response.ok)
    if (!response.ok) {
      const errorText = await response.text()
      console.error('[Canvas3D] mesh boundary 响应错误:', errorText)
      throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`)
    }

    const data: BackendResponse = await response.json()
    console.log('[Canvas3D] mesh boundary 后端返回数据:', data)

    if (data.success && data.mesh_boundary_lines?.length) {
      displayMeshBoundaryLines(data.mesh_boundary_lines)
    } else if (data.success) {
      console.warn('[Canvas3D] mesh boundary 返回成功但无数据')
      clearMeshBoundaryLines()
    } else {
      console.error('[Canvas3D] mesh boundary 生成失败:', data.error)
    }
  } catch (error) {
    console.error('生成网格边界线时出错:', error)
  } finally {
    console.log('[Canvas3D] ===== 生成网格边界线流程结束 =====')
  }
}, [clearMeshBoundaryLines, displayMeshBoundaryLines, generatePLYContent])

  // 显示炮孔标记点
  const displayHoles = useCallback((data: { holes: Array<any>, color?: number[], is3D?: boolean, highlightIndex?: number | null }) => {
    if (!sceneRef.current) {
      console.warn('[Canvas3D] displayHoles: sceneRef为空')
      return
    }

    // 清除之前的炮孔标记
    holeMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    holeMarkersRef.current = []

    const { holes, color = [0, 1, 0], is3D = false, highlightIndex = null } = data
    if (!holes || holes.length === 0) {
      console.log('[Canvas3D] displayHoles: 没有炮孔数据')
      return
    }

    console.log(`[Canvas3D] 显示 ${holes.length} 个炮孔，格式: ${is3D ? '3D' : '2D'}，高亮序号:`, highlightIndex)

    // 获取模型的z坐标范围，用于确定炮孔的z位置（2D模式使用）
    let defaultZ = 0
    if (plyMeshRef.current) {
      const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current)
      defaultZ = boundingBox.max.z + 0.1 // 稍微高于模型表面
    }

    // 创建炮孔标记
    const holeColor = new THREE.Color(color[0], color[1], color[2])
    const highlightColor = new THREE.Color(1, 0, 0) // 高亮时改为红色
    
    holes.forEach((hole, index) => {
      let x: number, y: number, z: number
      
      // 支持多种数据格式
      if (Array.isArray(hole)) {
        // 数组格式: [x, y] 或 [x, y, z]
        x = hole[0]
        y = hole[1]
        z = hole.length > 2 ? hole[2] : defaultZ
      } else if (typeof hole === 'object' && hole !== null) {
        // 对象格式: {x, y, z} 或 {x, y}
        x = hole.x ?? hole[0] ?? 0
        y = hole.y ?? hole[1] ?? 0
        z = hole.z ?? hole[2] ?? defaultZ
      } else {
        console.warn(`[Canvas3D] 炮孔 ${index} 格式无效:`, hole)
        return
      }
      
      // 判断是否是高亮的炮孔（序号从1开始，所以index+1）
      const isHighlighted = highlightIndex !== null && (index + 1) === highlightIndex
      
      // 创建圆柱体标记（模拟炮孔）
      // 高亮的炮孔使用更大的几何体和红色
      const radius = isHighlighted ? 0.08 : 0.05
      const height = isHighlighted ? 0.3 : 0.2
      const geometry = new THREE.CylinderGeometry(radius, radius, height, 16)
      const material = new THREE.MeshBasicMaterial({ color: isHighlighted ? highlightColor : holeColor })
      const marker = new THREE.Mesh(geometry, material)
      
      // 旋转圆柱体使其垂直于地面（沿Z轴）
      marker.rotation.x = Math.PI / 2
      marker.position.set(x, y, z)
      
      sceneRef.current?.add(marker)
      holeMarkersRef.current.push(marker)
    })

    console.log(`[Canvas3D] 成功创建 ${holeMarkersRef.current.length} 个炮孔标记`)
    needsUpdateRef.current = true
  }, [])

  const clearAllSceneArtifacts = useCallback(() => {
    console.log('[Canvas3D] 一键清除触发 - 仅清除爆区规划数据')
    slopePointMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    slopePointMarkersRef.current = []

    slopePointLabelsRef.current.forEach((label) => {
      sceneRef.current?.remove(label)
      if (label.material instanceof THREE.Material) {
        label.material.dispose()
      }
    })
    slopePointLabelsRef.current = []

    coordMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    coordMarkersRef.current = []

    // 清除炮孔标记
    holeMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    holeMarkersRef.current = []
    console.log('[Canvas3D] 已清除炮孔标记')

    clearSlopeBoundaryLines()
    clearMeshBoundaryLines()
    clearClosedLoop()
    clearSlopeLines()

    lastSelectedIndicesRef.current = []
    slopePointSelectionModeRef.current.currentPoints = []
    slopePointSelectionModeRef.current.enabled = false

    if (slopePointSelectionModeRef.current.callback) {
      try {
        slopePointSelectionModeRef.current.callback([])
      } catch (error) {
        console.warn('[Canvas3D] 清除时调用选点回调出错:', error)
      }
    }
    slopePointSelectionModeRef.current.callback = undefined

    restoreOriginalVertexColors()
    clearSelectionData()

    // 清除 selectionStore 中的选点数据（爆区规划的选点）
    useSelectionStore.getState().clearSelection()
    console.log('[Canvas3D] 已清除爆区规划选点数据')

    eventBus.emit('displayBoundaryLines', [])
    eventBus.emit('markCoordinatePoints', [])

    needsUpdateRef.current = true
  }, [clearClosedLoop, clearMeshBoundaryLines, clearSelectionData, clearSlopeLines, clearSlopeBoundaryLines, restoreOriginalVertexColors])

  // 暴露给外部调用的方法
  useEffect(() => {
    // 监听来自BlastArea组件的事件
    const markPointsSub = eventBus.on('markCoordinatePoints', (points: Array<{x: number, y: number, z?: number}>) => {
      markPointByCoordinates(points);
    });

    const generateBoundarySub = eventBus.on('generateBoundaryLines', generateBoundaryLines);
    const generateMeshBoundarySub = eventBus.on('generateMeshBoundaryLines', generateMeshBoundaryLines);
    const clearAllSub = eventBus.on('clearAllSceneArtifacts', () => {
      clearAllSceneArtifacts()
    })
    
    // 监听绘制坡顶线和坡脚线事件
    const drawSlopeLinesSub = eventBus.on('drawSlopeLines', (data: {
      topPoints: Array<{x: number, y: number, z: number}>,
      bottomPoints: Array<{x: number, y: number, z: number}>
    }) => {
      drawSlopeLines(data);
    });
    
    // 监听扩展选区请求事件（来自BlastArea组件）
    // 该事件会将手动选取的点扩展为多边形内的所有模型顶点，然后生成PLY内容
    const expandAndGeneratePLYSub = eventBus.on('expandSelectionAndGeneratePLY', (callback: (result: { success: boolean; plyContent: string; vertexCount: number; error?: string }) => void) => {
      console.log('[Canvas3D] 收到expandSelectionAndGeneratePLY请求');
      
      const selectionState = useSelectionStore.getState();
      const selectedPoints = selectionState.points;
      
      if (!plyMeshRef.current) {
        callback({ success: false, plyContent: '', vertexCount: 0, error: '模型未加载' });
        return;
      }
      
      if (selectedPoints.length < 3) {
        callback({ success: false, plyContent: '', vertexCount: 0, error: '至少需要3个选点才能形成选区' });
        return;
      }
      
      try {
        // 将选点转换为3D坐标数组
        const points3D = selectedPoints.map(p => ({ x: p.x, y: p.y, z: p.z }));
        
        // 如果有4个或更多点，尝试扩展选区（多边形内的所有顶点）
        if (points3D.length >= 4) {
          console.log('[Canvas3D] 开始扩展选区，输入点数:', points3D.length);
          const addedCount = expandSelectionRegion(points3D);
          console.log('[Canvas3D] 扩展选区完成，新增顶点数:', addedCount, '总顶点数:', lastSelectedIndicesRef.current.length);
        }
        
        // 如果扩展后顶点数仍然很少，至少使用已选择的顶点
        if (lastSelectedIndicesRef.current.length < 10) {
          console.warn('[Canvas3D] 扩展后顶点数较少，可能影响后端处理质量');
        }
        
        // 生成PLY内容
        const plyContent = generatePLYContent(lastSelectedIndicesRef.current);
        
        console.log('[Canvas3D] PLY内容生成完成，顶点数:', lastSelectedIndicesRef.current.length);
        
        // 更新selectionStore
        setSelectionData({
          points: selectedPoints,
          vertexIndices: [...lastSelectedIndicesRef.current],
          plyContent,
        });
        
        callback({ 
          success: true, 
          plyContent, 
          vertexCount: lastSelectedIndicesRef.current.length 
        });
      } catch (error) {
        console.error('[Canvas3D] 扩展选区失败:', error);
        callback({ 
          success: false, 
          plyContent: '', 
          vertexCount: 0, 
          error: error instanceof Error ? error.message : '未知错误' 
        });
      }
    });
    
    // 监听显示边界线事件（来自BlastArea组件的后端API调用结果）
    const displayBoundaryLinesSub = eventBus.on('displayBoundaryLines', (boundaryData: BoundaryLineData[]) => {
      if (boundaryData && boundaryData.length > 0) {
        displaySlopeBoundaryLines(boundaryData);
        console.log('[Canvas3D] 收到displayBoundaryLines事件，不绘制 3D API 细线（已清除）', boundaryData.length, '条数据');
      } else {
        clearSlopeBoundaryLines();
        console.log('[Canvas3D] 收到displayBoundaryLines事件，清除边界线');
      }
    });
    
    // 监听显示网格边界线事件（来自BlastArea组件的后端API调用结果）
    const displayMeshBoundaryLinesSub = eventBus.on('displayMeshBoundaryLines', (meshBoundaryData: MeshBoundaryLineData[]) => {
      if (meshBoundaryData && meshBoundaryData.length > 0) {
        displayMeshBoundaryLines(meshBoundaryData);
        console.log('[Canvas3D] 收到displayMeshBoundaryLines事件，显示', meshBoundaryData.length, '条网格边界线');
      } else {
        clearMeshBoundaryLines();
        console.log('[Canvas3D] 收到displayMeshBoundaryLines事件，清除网格边界线');
      }
    });

    // 监听创建爆区闭环事件（来自BlastArea组件）
    const createBlastAreaClosedLoopSub = eventBus.on('createBlastAreaClosedLoop', (data: { 
      slopeTopPoints: Array<{id: number, x: number, y: number, z: number}>, 
      upperBoundaryPoints: Array<{id: number, x: number, y: number, z: number}>,
      segmentTypes?: Array<"FREE" | "VARIABLE" | "PERMANENT">
    }) => {
      console.log('[Canvas3D] 收到createBlastAreaClosedLoop事件');
      
      if (!sceneRef.current) {
        console.warn('[Canvas3D] sceneRef为空，无法创建闭环');
        return;
      }
      
      const { slopeTopPoints, upperBoundaryPoints } = data;
      
      if (!slopeTopPoints || slopeTopPoints.length === 0) {
        console.warn('[Canvas3D] 没有坡顶点数据，无法创建闭环');
        return;
      }
      
      if (!upperBoundaryPoints || upperBoundaryPoints.length === 0) {
        console.warn('[Canvas3D] 没有上边界线数据，无法创建闭环');
        return;
      }
      
      // 清除之前的闭环线条
      clearClosedLoop();
      
      // 恢复之前被标记为黄色的点的原始颜色
      restoreOriginalVertexColors();
      
      // 按id排序坡顶点
      const sortedTopPoints = [...slopeTopPoints].sort((a, b) => (a.id || 0) - (b.id || 0));
      // 按id排序上边界线点
      const sortedUpperPoints = [...upperBoundaryPoints].sort((a, b) => (a.id || 0) - (b.id || 0));
      
      // 构建闭环点序列
      const loopPoints: THREE.Vector3[] = [];
      
      // 1. 坡顶点按编号依次连接
      sortedTopPoints.forEach(point => {
        loopPoints.push(new THREE.Vector3(point.x, point.y, point.z));
      });
      
      // 2. 坡顶最后一个点连接到上边界第一个点
      if (sortedUpperPoints.length > 0) {
        loopPoints.push(new THREE.Vector3(sortedUpperPoints[0].x, sortedUpperPoints[0].y, sortedUpperPoints[0].z));
      }
      
      // 3. 上边界线点按编号依次连接
      for (let i = 1; i < sortedUpperPoints.length; i++) {
        const point = sortedUpperPoints[i];
        loopPoints.push(new THREE.Vector3(point.x, point.y, point.z));
      }
      
      // 4. 上边界最后一个点连接回坡顶第一个点，形成闭环
      if (sortedTopPoints.length > 0) {
        loopPoints.push(new THREE.Vector3(sortedTopPoints[0].x, sortedTopPoints[0].y, sortedTopPoints[0].z));
      }
      
      // 创建闭环线条（按线段绘制，支持每段独立颜色）
      const segmentTypeColorMap: Record<"FREE" | "VARIABLE" | "PERMANENT", number> = {
        FREE: 0x16a34a,
        VARIABLE: 0x2563eb,
        PERMANENT: 0xdc2626
      }
      const incomingSegmentTypes = data.segmentTypes || []

      // 获取渲染器尺寸
      const size = new THREE.Vector2();
      if (rendererRef.current) {
        rendererRef.current.getSize(size);
      } else {
        size.set(window.innerWidth, window.innerHeight);
      }

      for (let i = 0; i < loopPoints.length - 1; i++) {
        const p1 = loopPoints[i]
        const p2 = loopPoints[i + 1]
        const segType = incomingSegmentTypes[i] || "FREE"
        const segColor = segmentTypeColorMap[segType]

        const segGeometry = new LineGeometry()
        segGeometry.setPositions([p1.x, p1.y, p1.z, p2.x, p2.y, p2.z])
        const segMaterial = new LineMaterial({
          color: segColor,
          linewidth: 4,
          resolution: size,
          dashed: false
        })
        const segLine = new Line2(segGeometry, segMaterial)
        segLine.computeLineDistances()
        sceneRef.current.add(segLine)
        closedLoopRefs.current.push(segLine)
      }
      closedLoopPointsRef.current = loopPoints.map((p) => p.clone())
      
      // 标记闭环内的点云数据为黄色（参考three3.html的实现）
      if (plyMeshRef.current && plyMeshRef.current.geometry) {
        const positions = plyMeshRef.current.geometry.getAttribute('position');
        const colors = plyMeshRef.current.geometry.getAttribute('color');
        
        if (positions && colors) {
          // 保存原始颜色（如果还没有保存）
          if (!plyMeshRef.current.geometry.userData.originalColors) {
            plyMeshRef.current.geometry.userData.originalColors = colors.clone();
          }
          
          const matrixWorld = plyMeshRef.current.matrixWorld;
          let yellowCount = 0;
          
          // 将闭环点转换为2D多边形（用于点在多边形内判断）
          // 使用前3个点确定投影平面
          if (loopPoints.length >= 3) {
            const basePoint = loopPoints[0].clone();
            const v1 = new THREE.Vector3().subVectors(loopPoints[1], basePoint);
            const v2 = new THREE.Vector3().subVectors(loopPoints[2], basePoint);
            const normal = new THREE.Vector3().crossVectors(v1, v2);
            
            if (normal.lengthSq() > 0) {
              normal.normalize();
              const xAxis = v1.clone().normalize();
              const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize();
              
              // 将闭环点投影到2D平面
              const polygon2D = loopPoints.map(pt => {
                const vec = new THREE.Vector3().subVectors(pt, basePoint);
                return { x: vec.dot(xAxis), y: vec.dot(yAxis) };
              });
              
              // 遍历所有点云数据
              const worldVertex = new THREE.Vector3();
              for (let i = 0; i < positions.count; i++) {
                worldVertex.fromBufferAttribute(positions, i);
                worldVertex.applyMatrix4(matrixWorld);
                
                // 将点投影到2D平面
                const relative = new THREE.Vector3().subVectors(worldVertex, basePoint);
                const point2D = {
                  x: relative.dot(xAxis),
                  y: relative.dot(yAxis)
                };
                
                // 检查点是否在闭环内
                if (isPointInPolygon2D(point2D, polygon2D)) {
                  // 将点标记为黄色
                  colors.setXYZ(i, 1.0, 1.0, 0.0); // 黄色 RGB(255, 255, 0)
                  yellowCount++;
                }
              }
              
              colors.needsUpdate = true;
              console.log('[Canvas3D] 已将', yellowCount, '个点标记为黄色');
            }
          }
        }
      }
      
      needsUpdateRef.current = true;
      console.log('[Canvas3D] 已创建爆区闭环，点数:', loopPoints.length);
    });

    const updateBlastAreaClosedLoopSegmentTypesSub = eventBus.on("updateBlastAreaClosedLoopSegmentTypes", (data: {
      segmentTypes?: Array<"FREE" | "VARIABLE" | "PERMANENT">
    }) => {
      if (!sceneRef.current || closedLoopPointsRef.current.length < 2) return

      const segmentTypeColorMap: Record<"FREE" | "VARIABLE" | "PERMANENT", number> = {
        FREE: 0x16a34a,
        VARIABLE: 0x2563eb,
        PERMANENT: 0xdc2626
      }
      const segTypes = data.segmentTypes || []

      const points = closedLoopPointsRef.current.map((p) => p.clone())
      clearClosedLoop()
      closedLoopPointsRef.current = points

      const size = new THREE.Vector2()
      if (rendererRef.current) {
        rendererRef.current.getSize(size)
      } else {
        size.set(window.innerWidth, window.innerHeight)
      }

      for (let i = 0; i < points.length - 1; i++) {
        const p1 = points[i]
        const p2 = points[i + 1]
        const segType = segTypes[i] || "FREE"
        const segColor = segmentTypeColorMap[segType]
        const segGeometry = new LineGeometry()
        segGeometry.setPositions([p1.x, p1.y, p1.z, p2.x, p2.y, p2.z])
        const segMaterial = new LineMaterial({
          color: segColor,
          linewidth: 4,
          resolution: size,
          dashed: false
        })
        const segLine = new Line2(segGeometry, segMaterial)
        segLine.computeLineDistances()
        sceneRef.current.add(segLine)
        closedLoopRefs.current.push(segLine)
      }
      needsUpdateRef.current = true
    })

    const setBlastAreaClosedLoopVisibleSub = eventBus.on("setBlastAreaClosedLoopVisible", (visible: boolean) => {
      setClosedLoopVisible(Boolean(visible))
    })

    // 监听手动选点模式启用事件
    const enableSlopePointSelectionSub = eventBus.on('enableSlopePointSelection', (pointType?: 'top' | 'bottom', callback?: () => void) => {
      console.log('[Canvas3D] 收到enableSlopePointSelection事件，选点类型:', pointType, '回调函数:', typeof callback);
      
      // 启用选点模式
      slopePointSelectionModeRef.current.enabled = true;
      slopePointSelectionModeRef.current.currentPoints = [];
      slopePointSelectionModeRef.current.currentPointType = pointType || 'top';
      slopePointSelectionModeRef.current.callback = callback;
      
      console.log('[Canvas3D] 选点模式已启用，当前选点类型:', slopePointSelectionModeRef.current.currentPointType);
      
      // 清除之前的标记
      slopePointMarkersRef.current.forEach(marker => {
        sceneRef.current?.remove(marker);
        marker.geometry.dispose();
        if (marker.material instanceof THREE.Material) {
          marker.material.dispose();
        }
      });
      slopePointMarkersRef.current = [];
      slopePointLabelsRef.current.forEach(label => {
        sceneRef.current?.remove(label);
        label.material.dispose();
      });
      slopePointLabelsRef.current = [];
      
      // 清除之前选择的顶点索引（重新开始手动选点）
      console.log('[Canvas3D] 清除之前的选中顶点索引，旧数量:', lastSelectedIndicesRef.current.length);
      lastSelectedIndicesRef.current = [];
      
      restoreOriginalVertexColors();
      console.log('[Canvas3D] 已启用坡顶坡底选点模式');
    });

    // 监听选点类型更新事件
    const updateSlopePointSelectionTypeSub = eventBus.on('updateSlopePointSelectionType', (pointType: 'top' | 'bottom') => {
      console.log('[Canvas3D] 收到updateSlopePointSelectionType事件，新选点类型:', pointType);
      slopePointSelectionModeRef.current.currentPointType = pointType;
    });

    // 监听手动选点模式禁用事件
    const disableSlopePointSelectionSub = eventBus.on('disableSlopePointSelection', () => {
      slopePointSelectionModeRef.current.enabled = false;
      console.log('[Canvas3D] 已禁用坡顶坡底选点模式');
    });

    // 监听显示炮孔事件（来自AutoHole组件）
    const displayHolesSub = eventBus.on('displayHoles', (data: { holes: Array<any>, color?: number[], is3D?: boolean, highlightIndex?: number | null }) => {
      console.log('[Canvas3D] 收到displayHoles事件，炮孔数量:', data.holes?.length || 0);
      displayHoles(data);
    });

    return () => {
      markPointsSub();
      generateBoundarySub();
      generateMeshBoundarySub();
      clearAllSub();
      drawSlopeLinesSub();
      expandAndGeneratePLYSub();
      displayBoundaryLinesSub();
      displayMeshBoundaryLinesSub();
      createBlastAreaClosedLoopSub();
      updateBlastAreaClosedLoopSegmentTypesSub();
      setBlastAreaClosedLoopVisibleSub();
      enableSlopePointSelectionSub();
      updateSlopePointSelectionTypeSub();
      disableSlopePointSelectionSub();
      displayHolesSub();
    };
  }, [clearAllSceneArtifacts, clearClosedLoop, clearMeshBoundaryLines, clearSlopeLines, clearSlopeBoundaryLines, displayHoles, displayMeshBoundaryLines, displaySlopeBoundaryLines, drawSlopeLines, expandSelectionRegion, generateBoundaryLines, generateMeshBoundaryLines, generatePLYContent, markPointByCoordinates, restoreOriginalVertexColors, setClosedLoopVisible, setSelectionData]);

  // 初始化 Three.js（模型加载由下方 plyFileUrl / fileType 的 effect 统一触发，避免首次导入时连续两次 loadContent）
  useEffect(() => {
    if (!shouldRender || !canvasRef.current) return;

    initThreeJS();

    return () => {
      disposeAxesOverlay();
    };
  }, [shouldRender, initThreeJS, disposeAxesOverlay]);

  // 当 plyFileUrl 或 fileType 变化时重新加载内容
  useEffect(() => {
    if (shouldRender && sceneRef.current) {
      loadContent();
    }
  }, [plyFileUrl, fileType, shouldRender, loadContent]);

  // 监听容器显示状态变化，当从隐藏变为显示时强制触发渲染
  useEffect(() => {
    if (!canvasRef.current || !rendererRef.current) return;

    const checkVisibility = () => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const isVisible = rect && rect.width > 0 && rect.height > 0;
      
      if (isVisible && plyMeshRef.current && sceneRef.current && cameraRef.current) {
        // 容器变为可见且模型存在时，更新渲染器尺寸并强制渲染
        updateRendererSize();
        needsUpdateRef.current = true;
        requestAnimationFrame(() => {
          if (rendererRef.current && sceneRef.current && cameraRef.current) {
            rendererRef.current.render(sceneRef.current, cameraRef.current);
          }
        });
      }
    };

    // 使用MutationObserver监听容器的display变化
    const observer = new MutationObserver(checkVisibility);
    if (canvasRef.current.parentElement) {
      observer.observe(canvasRef.current.parentElement, {
        attributes: true,
        attributeFilter: ['style']
      });
    }

    // 使用ResizeObserver监听容器尺寸变化
    const resizeObserver = new ResizeObserver(checkVisibility);
    resizeObserver.observe(canvasRef.current);

    // 延迟检查一次（处理初始状态）
    setTimeout(checkVisibility, 100);

    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, [updateRendererSize]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div
        ref={canvasRef}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          background: "#f1f2f6",
          borderRadius: "8px",
        }}
      />
      <div
        ref={handleAxesContainerRef}
        style={{
          position: 'absolute',
          bottom: `${AXES_OVERLAY_MARGIN}px`,
          left: `${AXES_OVERLAY_MARGIN}px`,
          width: AXES_OVERLAY_SIZE,
          height: AXES_OVERLAY_SIZE,
          pointerEvents: 'none',
          zIndex: 20,
        }}
      />
      {/* 可以添加一个文件类型指示器 */}
      <div style={{
        position: 'absolute',
        top: '10px',
        left: '10px',
        background: 'rgba(0,0,0,0.5)',
        color: 'white',
        padding: '5px 10px',
        borderRadius: '4px',
        fontSize: '12px'
      }}>
        {fileType === FileType.MODEL && '3D模型'}
        {fileType === FileType.POINT_CLOUD && '点云'}
        {fileType === FileType.IMAGE && '图像'}
      </div>
    </div>
  )
}