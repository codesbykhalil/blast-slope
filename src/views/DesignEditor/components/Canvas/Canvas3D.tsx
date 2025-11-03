import React, { useEffect, useRef, useState, useCallback } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { useModelStore, FileType } from "../../../../store/modelStore"
import eventBus from "../../../../utils/eventBus"
import * as XLSX from "xlsx"

interface Canvas3DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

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
  
  // 边界线和标记点存储
  const boundaryLinesRef = useRef<THREE.Line[]>([]);
  const coordMarkersRef = useRef<THREE.Mesh[]>([]);
  const lastSelectedIndicesRef = useRef<number[]>([]);
  const modelReadyRef = useRef<boolean>(false);

  // 选择状态
  const isSelectingRef = useRef<boolean>(false);
  const selectionStartRef = useRef<THREE.Vector2>(new THREE.Vector2());
  const selectionEndRef = useRef<THREE.Vector2>(new THREE.Vector2());

  // 定时器引用
  const mouseDownTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mouseMoveDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // 监听渲染事件
  useEffect(() => {
    const renderSubscription = eventBus.on('startCanvasRendering', () => {
      setShouldRender(true);
      eventBus.setState('shouldRender', true);
    });

    const stateSubscription = eventBus.on('shouldRenderChanged', (value) => {
      setShouldRender(value);
    });

    return () => {
      renderSubscription();
      stateSubscription();
    }
  }, []);

  // 初始化 Three.js 场景
  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return;

    // 创建场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);
    sceneRef.current = scene;

    // 创建相机 - 参考three2.html的设置
    const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 2000);
    camera.position.set(5, 5, 2);
    camera.up.set(0, 0, 1); // Z轴向上
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // 创建渲染器
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

    // 创建控制器 - 参考three2.html的设置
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

      // 创建材质和网格 - 使用 PointsMaterial 而不是 MeshPhongMaterial
      const material = new THREE.PointsMaterial({
        size: 0.05,
        vertexColors: true,
        transparent: true,
        opacity: 1.0
      });

      // 创建 Points 对象而不是 Mesh
      const points = new THREE.Points(geometry, material);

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
      // 为3D模型创建材质（与点云不同）
      const material = new THREE.MeshStandardMaterial({
        color: 0x87CEEB, 
        metalness: 0.2,
        roughness: 0.5,
        flatShading: false,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1.0
      });

      const mesh = new THREE.Mesh(geometry, material);
      // 不进行旋转，保持原始方向
      // mesh.rotation.x = Math.PI / 2; 
      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;
      

      // 自动调整相机位置 - 参考three2.html的逻辑
      const boundingBox = new THREE.Box3().setFromObject(mesh);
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

      // 控制器中心对准模型中心
      controlsRef.current!.target.copy(center);

      // 触发一次渲染
      needsUpdateRef.current = true;
      modelReadyRef.current = true;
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

    needsUpdateRef.current = true;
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
      modelReadyRef.current = false;
      needsUpdateRef.current = true;
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.clear();
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };
    const off = eventBus.on('clearModel', clear);
    return () => { off(); };
  }, []);

  // 开始动画循环
  const startAnimationLoop = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;

    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);

      if (controlsRef.current) {
        controlsRef.current.update();
      }

      // 确保有模型时持续渲染（防止长时间切换后空白）
      if (needsUpdateRef.current) {
        rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
        needsUpdateRef.current = false;
      } else if (plyMeshRef.current && sceneRef.current.children.includes(plyMeshRef.current)) {
        // 即使不需要更新，只要有模型就持续渲染
        rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
      }
    };

    animate();
  }, []);

  // 应用透明度到当前模型
  const applyModelOpacity = useCallback((alpha: number) => {
    if (!plyMeshRef.current) return;

    const effectiveOpacity = Math.max(0, Math.min(1, 1 - alpha)); // 滑块值越大越透明

    const object = plyMeshRef.current;
    if (object instanceof THREE.Points) {
      const mat = object.material as THREE.PointsMaterial;
      mat.transparent = true;
      mat.opacity = effectiveOpacity;
      mat.needsUpdate = true;
    } else if (object instanceof THREE.Mesh) {
      const mat = object.material as THREE.MeshStandardMaterial;
      mat.transparent = true;
      mat.opacity = effectiveOpacity;
      mat.needsUpdate = true;
    }

    needsUpdateRef.current = true;
  }, []);

  // 监听透明度变化事件
  useEffect(() => {
    const unsub = eventBus.on('modelOpacityChanged', (value: number) => {
      applyModelOpacity(value);
    });
    return () => { unsub(); };
  }, [applyModelOpacity]);

  // 鼠标按下事件处理
  const onMouseDown = useCallback((event: MouseEvent) => {
    if (!rendererRef.current) return;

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
  const markPointByCoordinates = useCallback((points: Array<{x: number, y: number}>) => {
    if (!plyMeshRef.current || !sceneRef.current) return;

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
    if (!positions) return;

    // 为每个输入的坐标找到最近的顶点并标记
    points.forEach(point => {
      const inputPoint = new THREE.Vector3(point.x, point.y, 0);
      
      // 创建红色标记点
      const markerGeometry = new THREE.SphereGeometry(0.03, 16, 16);
      const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
      const marker = new THREE.Mesh(markerGeometry, markerMaterial);
      marker.position.copy(inputPoint);
      sceneRef.current?.add(marker);
      coordMarkersRef.current.push(marker);

      // 找到最近的顶点索引
      let minDistance = Infinity;
      let closestIndex = -1;

      const localPoint = inputPoint.clone();
      if (plyMeshRef.current) {
        localPoint.applyMatrix4(new THREE.Matrix4().copy(plyMeshRef.current.matrixWorld).invert());
      }

      for (let i = 0; i < positions.count; i++) {
        const vertex = new THREE.Vector3().fromBufferAttribute(positions, i);
        const distance = localPoint.distanceTo(vertex);

        if (distance < minDistance) {
          minDistance = distance;
          closestIndex = i;
        }
      }

      if (closestIndex >= 0) {
        lastSelectedIndicesRef.current.push(closestIndex);
      }
    });

    needsUpdateRef.current = true;
    console.log('标记了', points.length, '个坐标点');
  }, []);

  // 生成PLY内容(参考three3.html的generatePLYContent)
  const generatePLYContent = useCallback((selectedIndices: number[]): string => {
    if (!plyMeshRef.current) return '';

    const geometry = plyMeshRef.current.geometry;
    const positions = geometry.getAttribute('position');
    const colors = geometry.getAttribute('color');
    const normals = geometry.getAttribute('normal');
    const worldMatrix = plyMeshRef.current.matrixWorld;

    let header = 'ply\nformat ascii 1.0\n';
    header += `element vertex ${selectedIndices.length}\n`;
    header += 'property float x\nproperty float y\nproperty float z\n';
    if (normals) header += 'property float nx\nproperty float ny\nproperty float nz\n';
    if (colors) header += 'property uchar red\nproperty uchar green\nproperty uchar blue\n';
    header += 'end_header\n';

    let content = '';
    const worldPos = new THREE.Vector3();

    selectedIndices.forEach(index => {
      worldPos.fromBufferAttribute(positions, index);
      worldPos.applyMatrix4(worldMatrix);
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

    return header + content;
  }, []);

  // 调用后端API生成边界线(参考three3.html的generateBoundaryLines)
  const generateBoundaryLines = useCallback(async () => {
    if (!plyMeshRef.current || lastSelectedIndicesRef.current.length === 0) {
      console.warn('没有选中的区域可供生成边界线');
      return;
    }

    try {
      const plyContent = generatePLYContent(lastSelectedIndicesRef.current);
      const blob = new Blob([plyContent], { type: 'text/plain' });

      const formData = new FormData();
      formData.append('ply_file', blob, 'selected_region.ply');
      formData.append('generate_type', 'boundary');

      const response = await fetch('http://212.64.29.33:5001/process_slope_ply', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: BackendResponse = await response.json();

      if (data.success && data.slope_boundary_lines) {
        displaySlopeBoundaryLines(data.slope_boundary_lines);
        // 同时通知Canvas2D显示边界线
        eventBus.emit('displayBoundaryLines', data.slope_boundary_lines);
        console.log('边界线生成成功:', data);
      } else {
        console.error('边界线生成失败:', data.error);
      }
    } catch (error) {
      console.error('生成边界线时出错:', error);
    }
  }, [generatePLYContent]);

  // 显示边坡边界线(参考three3.html的displaySlopeBoundaryLines)
  const displaySlopeBoundaryLines = useCallback((boundaryData: BoundaryLineData[]) => {
    if (!sceneRef.current) return;

    // 清除旧的边界线
    boundaryLinesRef.current.forEach(line => {
      sceneRef.current?.remove(line);
      line.geometry.dispose();
      if (line.material instanceof THREE.Material) {
        line.material.dispose();
      }
    });
    boundaryLinesRef.current = [];

    for (const boundary of boundaryData) {
      const { points, color } = boundary;

      if (points && points.length >= 2) {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(points.length * 3);

        for (let i = 0; i < points.length; i++) {
          positions[i * 3] = points[i][0];
          positions[i * 3 + 1] = points[i][1];
          positions[i * 3 + 2] = points[i][2];
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.LineBasicMaterial({
          color: new THREE.Color(color[0] * 0.7, color[1] * 0.7, color[2] * 0.7),
          linewidth: 3,
          transparent: true,
          opacity: 1.0
        });

        const line = new THREE.Line(geometry, material);
        // 存储点信息到userData
        line.userData = { 
          pointInfo: boundary.point_info, 
          boundaryType: boundary.type 
        };
        
        sceneRef.current.add(line);
        boundaryLinesRef.current.push(line);
      }
    }

    needsUpdateRef.current = true;
    console.log('已显示', boundaryData.length, '条边界线');
  }, []);

  // 暴露给外部调用的方法
  useEffect(() => {
    // 监听来自BlastArea组件的事件
    const markPointsSub = eventBus.on('markCoordinatePoints', (points: Array<{x: number, y: number}>) => {
      markPointByCoordinates(points);
    });

    const generateBoundarySub = eventBus.on('generateBoundaryLines', () => {
      generateBoundaryLines();
    });

    return () => {
      markPointsSub();
      generateBoundarySub();
    };
  }, [markPointByCoordinates, generateBoundaryLines]);

  // 初始化和清理
  useEffect(() => {
    if (!shouldRender || !canvasRef.current) return;

    // 初始化 Three.js
    initThreeJS();

    // 加载内容
    loadContent();

    // 清理函数
    return () => {
      // ... 清理代码保持不变
    };
  }, [shouldRender, initThreeJS, loadContent]);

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