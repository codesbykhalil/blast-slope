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
  
  // 材质引用（用于直接访问材质，避免通过mesh访问）- 移到组件顶层，确保在loadPLYModel中可访问
  const materialRef = useRef<THREE.Material | null>(null);
  
  // 边界线和标记点存储
  const boundaryLinesRef = useRef<THREE.Line[]>([]);
  const coordMarkersRef = useRef<THREE.Mesh[]>([]);
  const lastSelectedIndicesRef = useRef<number[]>([]);
  const modelReadyRef = useRef<boolean>(false);
  
  // 坐标系辅助器引用（用于左下角显示，原点固定，显示XYZ）
  const axesHelperRef = useRef<THREE.Group | null>(null);
  
  // 坡顶坡底选点模式
  const slopePointSelectionModeRef = useRef<{
    enabled: boolean;
    maxPoints: number;
    currentPoints: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>;
    callback?: (points: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>) => void;
  }>({
    enabled: false,
    maxPoints: 4,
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
      
      // 添加坐标系辅助器（左下角显示，3D视图，原点固定）
      if (!axesHelperRef.current && sceneRef.current) {
        import('../../../../utils/axesHelper').then(({ createAxesHelperWithLabels }) => {
          const axesHelper = createAxesHelperWithLabels(2, false);
          axesHelperRef.current = axesHelper;
          sceneRef.current?.add(axesHelper);
        });
      }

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
      geometry.computeVertexNormals();
      
      // 为3D模型创建材质（完全参考three3.html的实现）
      const material = new THREE.MeshStandardMaterial({
        vertexColors: geometry.attributes.color ? true : false,
        side: THREE.DoubleSide,
        transparent: true, // three3.html中直接设置
        opacity: 1.0, // 默认不透明，由透明度控件控制
        roughness: 0.7,
        metalness: 0.2,
        flatShading: false,
        color: 0xffffff
        // 注意：three3.html中没有设置depthWrite和alphaTest，保持默认值即可
      });
      
      // 保存材质引用 - 确保在mesh创建之前保存
      materialRef.current = material;
      console.log('[Canvas3D] 3D模型材质创建完成，已保存到materialRef，opacity:', material.opacity, 'transparent:', material.transparent);

      const mesh = new THREE.Mesh(geometry, material);
      // 确保材质引用正确（mesh.material可能是数组，需要处理）
      if (mesh.material instanceof Array) {
        materialRef.current = mesh.material[0];
      } else {
        materialRef.current = mesh.material as THREE.MeshStandardMaterial;
      }
      // 不进行旋转，保持原始方向
      // mesh.rotation.x = Math.PI / 2; 
      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;
      
      // 添加坐标系辅助器（左下角显示，3D视图，原点固定）
      if (!axesHelperRef.current && sceneRef.current) {
        import('../../../../utils/axesHelper').then(({ createAxesHelperWithLabels }) => {
          const axesHelper = createAxesHelperWithLabels(2, false);
          axesHelperRef.current = axesHelper;
          sceneRef.current?.add(axesHelper);
        });
      }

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
      
      // 清空坐标系
      if (axesHelperRef.current && sceneRef.current) {
        sceneRef.current.remove(axesHelperRef.current);
        // 清理坐标系的子对象
        axesHelperRef.current.traverse((child) => {
          if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.Points || child instanceof THREE.Sprite) {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
              if (Array.isArray(child.material)) {
                child.material.forEach(m => m.dispose());
              } else {
                child.material.dispose();
              }
            }
          }
        });
        axesHelperRef.current = null;
      }
      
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

      // 更新坐标系位置（固定在左下角，3D视图，原点固定，不随缩放变化）
      if (axesHelperRef.current && cameraRef.current && sceneRef.current && rendererRef.current) {
        // 3D视图：坐标系原点固定在世界坐标中（相对于模型），不随相机缩放变化
        if (plyMeshRef.current) {
          const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current);
          const center = boundingBox.getCenter(new THREE.Vector3());
          const size = boundingBox.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          
          // 坐标系原点固定在模型左下角（固定在世界坐标中，不随相机变化）
          const offsetScale = maxDim * 0.1;
          const fixedOrigin = new THREE.Vector3(
            center.x - size.x / 2 - offsetScale,
            center.y - size.y / 2 - offsetScale,
            center.z - size.z / 2 - offsetScale
          );
          
          // 计算屏幕左下角对应的世界坐标方向
          const width = rendererRef.current.domElement.clientWidth || 800;
          const height = rendererRef.current.domElement.clientHeight || 600;
          const offset = 50;
          
          const ndcX = (offset / width) * 2 - 1;
          const ndcY = -1 + (offset / height) * 2;
          
          // 计算从相机到屏幕左下角的方向
          const screenWorldPos = new THREE.Vector3(ndcX, ndcY, 0.5);
          screenWorldPos.unproject(cameraRef.current);
          const screenDir = screenWorldPos.sub(cameraRef.current.position).normalize();
          
          // 计算从相机到固定原点的距离（用于保持坐标系大小不变）
          const cameraToOrigin = fixedOrigin.clone().sub(cameraRef.current.position);
          const originDistance = cameraToOrigin.length();
          
          // 将坐标系放置在屏幕左下角对应的世界位置
          // 使用固定原点的距离，确保坐标系不随缩放变化
          const targetPos = cameraRef.current.position.clone().add(screenDir.multiplyScalar(originDistance * 0.3));
          
          axesHelperRef.current.position.copy(targetPos);
        } else {
          // 如果没有模型，使用固定距离
          const width = rendererRef.current.domElement.clientWidth || 800;
          const height = rendererRef.current.domElement.clientHeight || 600;
          const offset = 50;
          
          const ndcX = (offset / width) * 2 - 1;
          const ndcY = -1 + (offset / height) * 2;
          
          const screenWorldPos = new THREE.Vector3(ndcX, ndcY, 0.5);
          screenWorldPos.unproject(cameraRef.current);
          const screenDir = screenWorldPos.sub(cameraRef.current.position).normalize();
          
          // 使用固定距离，不随缩放变化
          const fixedDistance = 5;
          const position = cameraRef.current.position.clone().add(screenDir.multiplyScalar(fixedDistance));
          axesHelperRef.current.position.copy(position);
        }
        
        // 3D视图：坐标系保持世界坐标方向，不跟随相机旋转
        axesHelperRef.current.rotation.set(0, 0, 0);
      }

      // 参考three3.html：每帧都无条件渲染，确保透明度变化立即可见
      // three3.html的animate函数：renderer.render(scene, camera); 没有任何条件判断
      rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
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

  // 鼠标点击事件处理（用于坡顶坡底选点）
  const onMouseClick = useCallback((event: MouseEvent) => {
    // 如果启用了坡顶坡底选点模式，处理点击选点
    if (slopePointSelectionModeRef.current.enabled && plyMeshRef.current && sceneRef.current && cameraRef.current) {
      const rect = rendererRef.current!.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, cameraRef.current);

      let intersectionPoint: THREE.Vector3 | null = null;

      // 尝试与模型相交
      if (plyMeshRef.current instanceof THREE.Mesh) {
        const intersects = raycaster.intersectObject(plyMeshRef.current);
        if (intersects.length > 0) {
          intersectionPoint = intersects[0].point;
        }
      } else if (plyMeshRef.current instanceof THREE.Points) {
        // 对于点云，找到最近的顶点
        const positions = plyMeshRef.current.geometry.getAttribute('position');
        let minDistance = Infinity;
        let closestPoint = new THREE.Vector3();
        
        for (let i = 0; i < positions.count; i++) {
          const vertex = new THREE.Vector3();
          vertex.fromBufferAttribute(positions, i);
          vertex.applyMatrix4(plyMeshRef.current.matrixWorld);
          
          const distanceToRay = raycaster.ray.distanceToPoint(vertex);
          if (distanceToRay < minDistance && distanceToRay < 0.5) { // 0.5是阈值
            minDistance = distanceToRay;
            closestPoint.copy(vertex);
          }
        }
        
        if (minDistance < Infinity) {
          intersectionPoint = closestPoint;
        }
      }

      if (intersectionPoint) {
        const currentCount = slopePointSelectionModeRef.current.currentPoints.length;
        const maxPoints = slopePointSelectionModeRef.current.maxPoints;
        
        if (currentCount < maxPoints) {
          // 前两个点为坡顶点，后两个点为坡底点
          const pointType: 'top' | 'bottom' = currentCount < 2 ? 'top' : 'bottom';
          
          const point = {
            x: intersectionPoint.x,
            y: intersectionPoint.y,
            z: intersectionPoint.z,
            type: pointType
          };
          
          slopePointSelectionModeRef.current.currentPoints.push(point);
          
          // 创建标记点（坡顶点用蓝色，坡底点用红色）
          const markerColor = pointType === 'top' ? 0x0000ff : 0xff0000;
          const markerGeometry = new THREE.SphereGeometry(0.1, 16, 16);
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
          // 标签文本：坡顶点显示"坡顶1"、"坡顶2"，坡底点显示"坡底1"、"坡底2"
          const pointIndex = pointType === 'top' ? currentCount + 1 : (currentCount - 1);
          const labelText = pointType === 'top' ? `坡顶${pointIndex}` : `坡底${pointIndex}`;
          context.fillText(labelText, 64, 40);
          
          const texture = new THREE.CanvasTexture(canvas);
          const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
          const sprite = new THREE.Sprite(spriteMaterial);
          sprite.position.copy(intersectionPoint);
          sprite.position.y += 0.2;
          sprite.scale.set(0.3, 0.15, 1);
          sceneRef.current.add(sprite);
          slopePointLabelsRef.current.push(sprite);
          
          needsUpdateRef.current = true;
          
          // 如果已选满4个点，自动完成并调用回调
          if (slopePointSelectionModeRef.current.currentPoints.length >= maxPoints) {
            if (slopePointSelectionModeRef.current.callback) {
              slopePointSelectionModeRef.current.callback(slopePointSelectionModeRef.current.currentPoints);
            }
            // 重置选点模式
            slopePointSelectionModeRef.current.enabled = false;
            slopePointSelectionModeRef.current.currentPoints = [];
          }
        }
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

      // 使用API配置工具获取API地址（支持本地/远程切换）
      const { getFlaskApiUrl } = await import('~/utils/apiConfig');
      const response = await fetch(getFlaskApiUrl('/process_slope_ply'), {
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