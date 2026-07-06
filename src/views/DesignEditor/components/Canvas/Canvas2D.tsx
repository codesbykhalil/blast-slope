import React, { useRef, useState, useEffect, useCallback } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { useModelStore, FileType } from "../../../../store/modelStore"
import eventBus from "../../../../utils/eventBus"

interface Canvas2DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

// 视图类型定义
type ViewType = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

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

// 视图配置
const VIEW_CONFIGS = {
  front: { position: [0, 0, 10], lookAt: [0, 0, 0], up: [0, 1, 0], label: '前视图' },
  back: { position: [0, 0, -10], lookAt: [0, 0, 0], up: [0, 1, 0], label: '后视图' },
  left: { position: [-10, 0, 0], lookAt: [0, 0, 0], up: [0, 1, 0], label: '左视图' },
  right: { position: [10, 0, 0], lookAt: [0, 0, 0], up: [0, 1, 0], label: '右视图' },
  top: { position: [0, 10, 0], lookAt: [0, 0, 0], up: [0, 0, -1], label: '上视图' },
  bottom: { position: [0, -10, 0], lookAt: [0, 0, 0], up: [0, 0, 1], label: '下视图' }
};

export default function Canvas2D({ canvasRef = useRef<HTMLDivElement>(null) }: Canvas2DProps) {
  const { plyFileUrl, fileType } = useModelStore();
  const [currentView, setCurrentView] = useState<ViewType>('front'); // 默认前视图
  const [shouldRender, setShouldRender] = useState(false);
  const [cubeRotation, setCubeRotation] = useState({ x: 0, y: 0 }); // 立方体旋转状态 - 默认前视图

  // Three.js 对象引用
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const plyMeshRef = useRef<THREE.Mesh | THREE.Points | null>(null);
  const needsUpdateRef = useRef<boolean>(false);
  const animationFrameRef = useRef<number | null>(null);
  const modelReadyRef = useRef<boolean>(false);
  
  // 边界线和标记点存储
  const boundaryLinesRef = useRef<THREE.Line[]>([]);
  const coordMarkersRef = useRef<THREE.Mesh[]>([]);

  // 计算立方体变换
  const cubeTransform = `rotateX(${cubeRotation.x}deg) rotateY(${cubeRotation.y}deg)`;

  // 视图到旋转角度的映射 - 立方体容器的旋转角度（用于显示对应面）
  const VIEW_ROTATIONS = {
    front: { x: 0, y: 0 },      // 前视图 - 不旋转
    back: { x: 0, y: 180 },     // 后视图 - 绕Y轴旋转180度
    left: { x: 0, y: 90 },      // 左视图 - 绕Y轴旋转90度
    right: { x: 0, y: -90 },    // 右视图 - 绕Y轴旋转-90度
    top: { x: -90, y: 0 },      // 俯视图 - 绕X轴旋转-90度
    bottom: { x: 90, y: 0 }     // 底视图 - 绕X轴旋转90度
  };

  // 视图按钮基础样式
  const viewButtonBaseStyle: React.CSSProperties = {
    position: 'absolute',
    width: '30px',
    height: '30px',
    top: '25px',
    left: '25px',
    background: '#ffffff',
    color: '#333',
    border: '2px solid #ddd',
    borderRadius: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '10px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'box-shadow 0.2s ease'
  };

  // 视图按钮悬停处理函数
  const handleViewButtonHover = (e: React.MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
  };

  const handleViewButtonLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.boxShadow = 'none';
  };

  // 箭头按钮基础样式
  const arrowButtonBaseStyle: React.CSSProperties = {
    position: 'absolute',
    width: 0,
    height: 0,
    cursor: 'pointer',
    pointerEvents: 'auto' as const,
    transition: 'all 0.2s ease',
    borderStyle: 'solid',
    opacity: 0.8
  };

  // 箭头悬停处理
  const handleArrowHover = (e: React.MouseEvent<HTMLDivElement>) => {
    const currentTransform = e.currentTarget.style.transform;
    // 保持原有的transform（translateX/translateY），添加scale
    if (currentTransform && !currentTransform.includes('scale')) {
      e.currentTarget.style.transform = currentTransform + ' scale(1.15)';
    } else {
      e.currentTarget.style.transform = currentTransform.replace(/scale\([^)]*\)/g, 'scale(1.15)');
    }
    e.currentTarget.style.opacity = '1';
  };

  const handleArrowLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    const currentTransform = e.currentTarget.style.transform;
    if (currentTransform) {
      e.currentTarget.style.transform = currentTransform.replace(/scale\([^)]*\)/g, '');
    }
    e.currentTarget.style.opacity = '0.8';
  };

  // 初始化 Three.js 场景（确保即使隐藏时也能正常工作）
  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return;

    // 如果容器尺寸为0，设置最小尺寸以确保渲染器可以工作
    const containerWidth = canvasRef.current.clientWidth || 320;
    const containerHeight = canvasRef.current.clientHeight || 200;
    
    // 创建场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f7fa);
    sceneRef.current = scene;

    // 创建相机
    const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 2000);
    cameraRef.current = camera;

    // 创建渲染器
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true, // alpha通道
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    // 设置渲染器清除色
    renderer.setClearColor(0xf5f7fa, 1);
    // 确保渲染器有最小尺寸，即使容器隐藏也能工作
    renderer.setSize(Math.max(320, containerWidth), Math.max(200, containerHeight));
    rendererRef.current = renderer;

    // 添加到 DOM
    // 让渲染画布绝对填充容器，避免尺寸不同步导致的空白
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
    mainLight.position.set(1, 2, 1);
    // mainLight.castShadow = true; // 启用阴影
    scene.add(mainLight);
    
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
    fillLight.position.set(-1, 1, -1);
    scene.add(fillLight);

    // 创建控制器
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableRotate = false; // 2D视图禁用旋转
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controlsRef.current = controls;

    // 坐标系将在场景中动态添加，跟随相机转动

    // 监听控制器变化
    controls.addEventListener('change', () => {
      needsUpdateRef.current = true;
    });

    // 监听容器尺寸变化
    const resizeObserver = new ResizeObserver(() => updateRendererSize());
    resizeObserver.observe(canvasRef.current);

    // 开始动画循环
    startAnimationLoop();

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // 调整相机到指定视图
  const adjustCameraToView = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current || !plyMeshRef.current || !sceneRef.current) return;

    // 确保模型在场景中
    if (!sceneRef.current.children.includes(plyMeshRef.current)) {
      sceneRef.current.add(plyMeshRef.current);
    }

    const config = VIEW_CONFIGS[currentView];
    
    // 计算模型边界框
    const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current);
    if (boundingBox.isEmpty()) return;
    
    const center = boundingBox.getCenter(new THREE.Vector3());
    const size = boundingBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim === 0) return;

    // 计算相机距离（调整让模型显示更大，从1.5改为0.8）
    const fov = cameraRef.current.fov * (Math.PI / 180);
    const distance = maxDim * 0.8 / Math.tan(fov / 2);

    // 设置相机位置和朝向
    const direction = new THREE.Vector3(...config.position).normalize();
    cameraRef.current.position.copy(center).add(direction.multiplyScalar(distance));
    cameraRef.current.up.set(...config.up);
    cameraRef.current.lookAt(center);
    cameraRef.current.updateProjectionMatrix();

    // 设置控制器
    controlsRef.current.target.copy(center);
    controlsRef.current.update();

    needsUpdateRef.current = true;
  }, [currentView]);

  // 加载PLY模型
  const loadPLYModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;

    // 清理之前的模型
    if (plyMeshRef.current) {
      sceneRef.current.remove(plyMeshRef.current);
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
      plyMeshRef.current = null;
    }

    if (!plyFileUrl) return;

    const loader = new PLYLoader();
    console.log('Canvas2D 正在加载PLY模型，路径:', plyFileUrl);

    loader.load(plyFileUrl, geometry => {
      // 检查是否需要抽稀（大型点云）
      const vertexCount = geometry.attributes.position.count;
      const maxVertices = 300000; // 2D视图最大渲染顶点数（比3D视图更小）
      let processedGeometry = geometry;
      
      if (vertexCount > maxVertices) {
        console.log(`[Canvas2D] 点云顶点数(${vertexCount})超过阈值(${maxVertices})，进行抽稀处理`);
        const step = Math.ceil(vertexCount / maxVertices);
        const newVertexCount = Math.floor(vertexCount / step);
        
        const positions = geometry.attributes.position;
        const hasColors = geometry.attributes.color !== undefined;
        
        const newPositions = new Float32Array(newVertexCount * 3);
        const newColors = hasColors ? new Float32Array(newVertexCount * 3) : null;
        
        // 抽稀采样
        for (let i = 0, j = 0; i < vertexCount; i += step, j++) {
          newPositions[j * 3] = positions.getX(i);
          newPositions[j * 3 + 1] = positions.getY(i);
          newPositions[j * 3 + 2] = positions.getZ(i);
          
          if (hasColors && newColors) {
            newColors[j * 3] = geometry.attributes.color.getX(i);
            newColors[j * 3 + 1] = geometry.attributes.color.getY(i);
            newColors[j * 3 + 2] = geometry.attributes.color.getZ(i);
          }
        }
        
        processedGeometry = new THREE.BufferGeometry();
        processedGeometry.setAttribute('position', new THREE.BufferAttribute(newPositions, 3));
        if (newColors) {
          processedGeometry.setAttribute('color', new THREE.BufferAttribute(newColors, 3));
        }
        
        console.log(`[Canvas2D] 抽稀完成，新顶点数: ${newVertexCount}`);
      }
      
      const finalVertexCount = processedGeometry.attributes.position.count;

      // 根据文件类型创建不同的材质
      let material: THREE.Material;
      let mesh: THREE.Mesh | THREE.Points;

      if (fileType === FileType.POINT_CLOUD) {
        // 点云材质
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
        
        // 根据顶点数调整点大小
        const pointSize = finalVertexCount > 100000 ? 0.02 : 0.05;
        material = new THREE.PointsMaterial({
          size: pointSize,
          vertexColors: true,
          transparent: true,
          opacity: 1.0,
          sizeAttenuation: true
        });
        mesh = new THREE.Points(processedGeometry, material);
        if (materialRef) materialRef.current = material;
        console.log('[Canvas2D] 点云材质创建完成，顶点数:', finalVertexCount);
      } else {
        // 检查是Mesh还是Points（根据是否有索引）
        const hasIndices = geometry.index !== null && geometry.index.count > 0;
        
        if (hasIndices && vertexCount <= maxVertices) {
          // 真正的3D网格模型
          processedGeometry.computeVertexNormals();
          material = new THREE.MeshStandardMaterial({
            vertexColors: processedGeometry.attributes.color ? true : false,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 1.0,
            roughness: 0.7,
            metalness: 0.2,
            flatShading: false,
            color: 0xffffff
          });
          mesh = new THREE.Mesh(processedGeometry, material);
          console.log('[Canvas2D] 3D网格模型创建完成');
        } else {
          // 没有索引的点云（OSGB转换的PLY）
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
          
          const pointSize = finalVertexCount > 100000 ? 0.02 : 0.05;
          material = new THREE.PointsMaterial({
            size: pointSize,
            vertexColors: true,
            transparent: true,
            opacity: 1.0,
            sizeAttenuation: true
          });
          mesh = new THREE.Points(processedGeometry, material);
          console.log('[Canvas2D] 点云模型创建完成（无索引），顶点数:', finalVertexCount);
        }
        
        if (materialRef) materialRef.current = material;
      }

      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;

      // 调整相机到当前视图
      // 注意：这里直接调用，不需要将adjustCameraToView作为依赖项
      if (cameraRef.current && controlsRef.current && mesh && sceneRef.current) {
        const config = VIEW_CONFIGS[currentView];
        
        // 计算模型边界框
        const boundingBox = new THREE.Box3().setFromObject(mesh);
        if (!boundingBox.isEmpty()) {
          const center = boundingBox.getCenter(new THREE.Vector3());
          const size = boundingBox.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          
          if (maxDim > 0) {
            // 计算相机距离
            const fov = cameraRef.current.fov * (Math.PI / 180);
            const distance = maxDim * 0.8 / Math.tan(fov / 2);

            // 设置相机位置和朝向
            const direction = new THREE.Vector3(...config.position).normalize();
            cameraRef.current.position.copy(center).add(direction.multiplyScalar(distance));
            cameraRef.current.up.set(...config.up);
            cameraRef.current.lookAt(center);
            cameraRef.current.updateProjectionMatrix();

            // 设置控制器
            controlsRef.current.target.copy(center);
            controlsRef.current.update();
          }
        }
      }

      // 触发一次渲染
      needsUpdateRef.current = true;

      // 标记模型就绪
      modelReadyRef.current = true;
      
      // 发送模型加载完成事件
      console.log('[Canvas2D] 模型加载完成，发送事件');
      eventBus.emit('modelLoadComplete');
      
      // 生成缩略图（使用离屏渲染器）
      // 每次加载模型都生成缩略图，因为可能是不同的文件类型
      import('../../../../utils/thumbnailGenerator').then(({ generateThumbnail }) => {
        const thumbFileType = fileType === FileType.MODEL ? 'model' : 'pointCloud';
        generateThumbnail(plyFileUrl, thumbFileType)
          .then((dataUrl) => {
            console.log('[Canvas2D] 缩略图生成成功，文件类型:', thumbFileType);
            // 发送缩略图就绪事件，包含文件类型信息
            eventBus.emit('modelThumbnailReady', { url: dataUrl, fileType });
          })
          .catch((error) => {
            console.error('[Canvas2D] 缩略图生成失败:', error);
          });
      });
    }, undefined, err => console.error('Canvas2D 加载失败', err));
  }, [plyFileUrl, fileType, currentView]);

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

  // 开始动画循环
  const startAnimationLoop = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;

    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);

      // 更新控制器（阻尼效果需要持续更新）
      let controlsNeedUpdate = false;
      if (controlsRef.current) {
        // OrbitControls.update() 返回 true 表示控制器状态发生了变化
        controlsNeedUpdate = controlsRef.current.update();
      }

      // 按需渲染：只在需要更新或控制器变化时才渲染
      if ((needsUpdateRef.current || controlsNeedUpdate) && sceneRef.current && cameraRef.current && rendererRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
        needsUpdateRef.current = false; // 渲染后重置标记
      }
    };

    animate();
  }, []);

  // 材质引用（用于直接访问材质）
  const materialRef = useRef<THREE.Material | null>(null);

  // 监听透明度变化
  useEffect(() => {
    console.log('[Canvas2D] 注册透明度变化事件监听器');
    
    const unsub = eventBus.on('modelOpacityChanged', (value: number) => {
      console.log('[Canvas2D] ===== 收到透明度变化事件 =====');
      console.log('[Canvas2D] 接收到的事件值(0-100):', value);
      
      const opacity = Math.max(0, Math.min(1, value / 100));
      console.log('[Canvas2D] 转换后的opacity值(0-1):', opacity);
      
      // 完全参考three3.html的实现：直接修改material.opacity
      // three3.html中：modelMaterial.opacity = this.value / 100;
      
      if (materialRef.current) {
        console.log('[Canvas2D] 使用materialRef直接设置透明度（参考three3.html）');
        // three3.html中只修改opacity，不修改transparent（因为创建时已经设置了）
        materialRef.current.opacity = opacity;
        console.log('[Canvas2D] materialRef设置完成，当前opacity:', materialRef.current.opacity);
      } else if (plyMeshRef.current) {
        // 备用方案：通过mesh访问材质
        const object = plyMeshRef.current;
        if (object instanceof THREE.Points) {
          const mat = object.material as THREE.PointsMaterial;
          mat.opacity = opacity;
          materialRef.current = mat;
          console.log('[Canvas2D] 通过Points设置opacity:', opacity);
        } else if (object instanceof THREE.Mesh) {
          const mat = object.material as THREE.MeshStandardMaterial;
          mat.opacity = opacity;
          materialRef.current = mat;
          console.log('[Canvas2D] 通过Mesh设置opacity:', opacity);
        }
      } else {
        console.warn('[Canvas2D] materialRef和plyMeshRef都为空，无法设置透明度');
      }
      
      // three3.html中每帧都无条件渲染，所以这里不需要做任何特殊处理
      // 动画循环会自动渲染，透明度变化会立即显示
      
      console.log('[Canvas2D] ===== 透明度变化事件处理完成 =====');
    });
    
    return () => {
      console.log('[Canvas2D] 卸载透明度变化事件监听器');
      unsub();
    };
  }, []);

  // 清空模型的事件处理（删除文件或重置时）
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
      // 清空标记和线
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

  // 处理视图切换
  const handleViewChange = (viewType: ViewType) => {
    let newViewType: ViewType;
    // 如果点击的是当前视图，则切换到相对面
    if (viewType === currentView) {
      const oppositeViews = {
        front: 'back',
        back: 'front',
        left: 'right',
        right: 'left',
        top: 'bottom',
        bottom: 'top'
      };
      newViewType = oppositeViews[viewType] as ViewType;
    } else {
      // 否则直接切换到指定视图
      newViewType = viewType;
    }
    console.log('[Canvas2D] 视图切换:', currentView, '->', newViewType);
    setCurrentView(newViewType);
    setCubeRotation(VIEW_ROTATIONS[newViewType]);
  };

  // 处理箭头点击 - 切换到相邻视图
  const handleArrowClick = (direction: 'up' | 'down' | 'left' | 'right') => {
    const adjacentViews = {
      front: { up: 'top', down: 'bottom', left: 'left', right: 'right' },
      back: { up: 'top', down: 'bottom', left: 'right', right: 'left' },
      left: { up: 'top', down: 'bottom', left: 'back', right: 'front' },
      right: { up: 'top', down: 'bottom', left: 'front', right: 'back' },
      top: { up: 'back', down: 'front', left: 'left', right: 'right' },
      bottom: { up: 'front', down: 'back', left: 'left', right: 'right' }
    };
    
    const nextView = adjacentViews[currentView][direction] as ViewType;
    if (nextView) {
      setCurrentView(nextView);
      setCubeRotation(VIEW_ROTATIONS[nextView]);
    }
  };

  // 初始化
  useEffect(() => {
    if (!canvasRef.current) return;

    setShouldRender(true);
    initThreeJS();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (rendererRef.current && canvasRef.current) {
        canvasRef.current.removeChild(rendererRef.current.domElement);
      }
    };
  }, [initThreeJS]);

  // 加载模型
  useEffect(() => {
    if (shouldRender && sceneRef.current) {
      loadPLYModel();
    }
  }, [plyFileUrl, fileType, shouldRender, loadPLYModel]);

  // 视图变化时调整相机
  useEffect(() => {
    if (shouldRender && plyMeshRef.current && sceneRef.current && cameraRef.current && controlsRef.current) {
      adjustCameraToView();
      requestAnimationFrame(() => {
        needsUpdateRef.current = true;
        if (rendererRef.current) {
          rendererRef.current.render(sceneRef.current!, cameraRef.current!);
        }
      });
    }
  }, [currentView, adjustCameraToView, shouldRender]);

  // 显示边界线(用于2D视图)
  const displayBoundaryLines = useCallback((boundaryData: BoundaryLineData[]) => {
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
          color: new THREE.Color(color[0], color[1], color[2]),
          linewidth: 2,
          transparent: true,
          opacity: 1.0
        });

        const line = new THREE.Line(geometry, material);
        line.userData = { 
          pointInfo: boundary.point_info, 
          boundaryType: boundary.type 
        };
        
        sceneRef.current.add(line);
        boundaryLinesRef.current.push(line);
      }
    }

    needsUpdateRef.current = true;
  }, []);

  // 标记坐标点(用于2D视图)
  const markCoordinatePoints = useCallback((points: Array<{x: number, y: number}>) => {
    if (!sceneRef.current) return;

    // 清除之前的标记
    coordMarkersRef.current.forEach(marker => {
      sceneRef.current?.remove(marker);
      marker.geometry.dispose();
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose();
      }
    });
    coordMarkersRef.current = [];

    // 为每个坐标创建标记点
    points.forEach(point => {
      const markerGeometry = new THREE.SphereGeometry(0.05, 16, 16);
      const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
      const marker = new THREE.Mesh(markerGeometry, markerMaterial);
      marker.position.set(point.x, point.y, 0);
      sceneRef.current?.add(marker);
      coordMarkersRef.current.push(marker);
    });

    needsUpdateRef.current = true;
  }, []);

  // 监听来自BlastArea的事件(2D视图也需要显示标记点)
  useEffect(() => {
    const markPointsSub = eventBus.on('markCoordinatePoints', (points: Array<{x: number, y: number}>) => {
      markCoordinatePoints(points);
    });

    const displayBoundarySub = eventBus.on('displayBoundaryLines', (lines: BoundaryLineData[]) => {
      displayBoundaryLines(lines);
    });

    return () => {
      markPointsSub();
      displayBoundarySub();
    };
  }, [markCoordinatePoints, displayBoundaryLines]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* 3D渲染区域 */}
      <div ref={canvasRef} style={{ 
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          background: "#f5f7fa",
          borderRadius: "8px" 
      }} />

      <div
        id="blast-area-plane-canvas-host"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none'
        }}
      />

      {/* 立方体视图控制器 */}
      <div style={{
        position: 'absolute',
        top: '100px', // 位于3D/2D切换按钮正下方
        right: '10px',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'center', // 水平居中对齐
        width: '100px'
      }}>
        {/* 立方体容器 */}
        <div style={{
          width: '80px',
          height: '80px',
          position: 'relative',
          transformStyle: 'preserve-3d',
          transformOrigin: 'center center',
          transform: cubeTransform,
          transition: 'transform 0.3s ease'
        }}>
          {/* 前视图 */}
          <div
            onClick={() => handleViewChange('front')}
            style={{
              ...viewButtonBaseStyle,
              transform: 'translateZ(15px)'
            }}
            onMouseEnter={handleViewButtonHover}
            onMouseLeave={handleViewButtonLeave}
          >
            前
          </div>

          {/* 后视图 */}
          <div
            onClick={() => handleViewChange('back')}
            style={{
              ...viewButtonBaseStyle,
              transform: 'translateZ(-15px) rotateY(180deg)'
            }}
            onMouseEnter={handleViewButtonHover}
            onMouseLeave={handleViewButtonLeave}
          >
            后
          </div>

          {/* 左视图 */}
          <div
            onClick={() => handleViewChange('left')}
            style={{
              ...viewButtonBaseStyle,
              transform: 'rotateY(-90deg) translateZ(15px)',
              transformStyle: 'preserve-3d'
            }}
            onMouseEnter={handleViewButtonHover}
            onMouseLeave={handleViewButtonLeave}
          >
            左
          </div>

          {/* 右视图 */}
          <div
            onClick={() => handleViewChange('right')}
            style={{
              ...viewButtonBaseStyle,
              transform: 'rotateY(90deg) translateZ(15px)',
              transformStyle: 'preserve-3d'
            }}
            onMouseEnter={handleViewButtonHover}
            onMouseLeave={handleViewButtonLeave}
          >
            右
          </div>

          {/* 俯视图 */}
          <div
            onClick={() => handleViewChange('top')}
            style={{
              ...viewButtonBaseStyle,
              transform: 'rotateX(90deg) translateZ(15px)'
            }}
            onMouseEnter={handleViewButtonHover}
            onMouseLeave={handleViewButtonLeave}
          >
            上
          </div>

          {/* 底视图 */}
          <div
            onClick={() => handleViewChange('bottom')}
            style={{
              ...viewButtonBaseStyle,
              transform: 'rotateX(-90deg) translateZ(15px)'
            }}
            onMouseEnter={handleViewButtonHover}
            onMouseLeave={handleViewButtonLeave}
          >
            下
          </div>
        </div>

        {/* 箭头控制器 - 只在单面显示时出现 */}
        {currentView && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '60px',
            height: '60px',
            pointerEvents: 'none'
          }}>
            {/* 上箭头 - 三角形 */}
            <div
              onClick={() => handleArrowClick('up')}
              style={{
                ...arrowButtonBaseStyle,
                top: '-6px',
                left: '50%',
                transform: 'translateX(-50%)',
                borderLeft: '6px solid transparent',
                borderRight: '6px solid transparent',
                borderBottom: '8px solid rgba(79, 79, 79, 0.8)',
                borderTop: 'none'
              }}
              onMouseEnter={handleArrowHover}
              onMouseLeave={handleArrowLeave}
            />

            {/* 下箭头 - 三角形 */}
            <div
              onClick={() => handleArrowClick('down')}
              style={{
                ...arrowButtonBaseStyle,
                bottom: '-6px',
                left: '50%',
                transform: 'translateX(-50%)',
                borderLeft: '6px solid transparent',
                borderRight: '6px solid transparent',
                borderTop: '8px solid rgba(79, 79, 79, 0.8)',
                borderBottom: 'none'
              }}
              onMouseEnter={handleArrowHover}
              onMouseLeave={handleArrowLeave}
            />

            {/* 左箭头 - 三角形 */}
            <div
              onClick={() => handleArrowClick('left')}
              style={{
                ...arrowButtonBaseStyle,
                left: '-6px',
                top: '50%',
                transform: 'translateY(-50%)',
                borderTop: '6px solid transparent',
                borderBottom: '6px solid transparent',
                borderRight: '8px solid rgba(79, 79, 79, 0.8)',
                borderLeft: 'none'
              }}
              onMouseEnter={handleArrowHover}
              onMouseLeave={handleArrowLeave}
            />

            {/* 右箭头 - 三角形 */}
            <div
              onClick={() => handleArrowClick('right')}
              style={{
                ...arrowButtonBaseStyle,
                right: '-6px',
                top: '50%',
                transform: 'translateY(-50%)',
                borderTop: '6px solid transparent',
                borderBottom: '6px solid transparent',
                borderLeft: '8px solid rgba(79, 79, 79, 0.8)',
                borderRight: 'none'
              }}
              onMouseEnter={handleArrowHover}
              onMouseLeave={handleArrowLeave}
            />
          </div>
        )}
      </div>

    </div>
  )
}
