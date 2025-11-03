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
  const [currentView, setCurrentView] = useState<ViewType>('top'); // 默认上视图
  const [shouldRender, setShouldRender] = useState(false);
  const [cubeRotation, setCubeRotation] = useState({ x: -90, y: 0 }); // 立方体旋转状态 - 默认上视图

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
    left: { x: 0, y: 90 },      // 左视图 - 绕Y轴旋转90度（修正：应该是正90度）
    right: { x: 0, y: -90 },    // 右视图 - 绕Y轴旋转-90度（修正：应该是负90度）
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
    // 移除scale或恢复到scale(1)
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
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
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
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(1, 2, 1);
    directionalLight.castShadow = true;
    scene.add(directionalLight);
    
    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
    directionalLight2.position.set(-1, 1, -1);
    scene.add(directionalLight2);

    // 创建控制器
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableRotate = false; // 2D视图禁用旋转
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controlsRef.current = controls;

    // 添加坐标轴辅助器
    const axesHelper = new THREE.AxesHelper(2);
    scene.add(axesHelper);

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
      // 根据文件类型创建不同的材质
      let material: THREE.Material;
      let mesh: THREE.Mesh | THREE.Points;

      if (fileType === FileType.POINT_CLOUD) {
        // 点云材质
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
          const normalizedHeight = (y - minY) / heightRange;
          colors[i * 3 + 0] = 0.4 - normalizedHeight * 0.2;
          colors[i * 3 + 1] = 0.6 - normalizedHeight * 0.2;
          colors[i * 3 + 2] = 0.9 - normalizedHeight * 0.1;
        }

        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        material = new THREE.PointsMaterial({
          size: 0.05,
          vertexColors: true,
          transparent: true,
          opacity: 1.0
        });
        mesh = new THREE.Points(geometry, material);
      } else {
        // 3D模型材质
        material = new THREE.MeshStandardMaterial({
          color: 0x87CEEB,
          metalness: 0.2,
          roughness: 0.5,
          flatShading: false,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 1.0
        });
        mesh = new THREE.Mesh(geometry, material);
      }

      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;

      // 调整相机到当前视图
      adjustCameraToView();

      // 触发一次渲染
      needsUpdateRef.current = true;

      // 标记模型就绪
      modelReadyRef.current = true;
    }, undefined, err => console.error('Canvas2D 加载失败', err));
  }, [plyFileUrl, fileType, adjustCameraToView]);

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

      if (controlsRef.current) {
        controlsRef.current.update();
      }

      // 确保场景中有模型时才渲染
      if (sceneRef.current && cameraRef.current && rendererRef.current) {
        // 如果标记需要更新，或者场景中有模型，则渲染
        if (needsUpdateRef.current) {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
          needsUpdateRef.current = false;
        } else if (plyMeshRef.current && sceneRef.current.children.includes(plyMeshRef.current)) {
          // 即使不需要更新，只要有模型就继续渲染（防止画面消失）
          rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
      }
    };

    animate();
  }, []);

  // 应用透明度到当前对象
  const applyModelOpacity = useCallback((alpha: number) => {
    if (!plyMeshRef.current) return;
    const effectiveOpacity = Math.max(0, Math.min(1, 1 - alpha));

    if (plyMeshRef.current instanceof THREE.Points) {
      const mat = plyMeshRef.current.material as THREE.PointsMaterial;
      mat.transparent = true;
      mat.opacity = effectiveOpacity;
      mat.needsUpdate = true;
    } else if (plyMeshRef.current instanceof THREE.Mesh) {
      const mat = plyMeshRef.current.material as THREE.MeshStandardMaterial;
      mat.transparent = true;
      mat.opacity = effectiveOpacity;
      mat.needsUpdate = true;
    }
    needsUpdateRef.current = true;
  }, []);

  // 监听透明度变化
  useEffect(() => {
    const unsub = eventBus.on('modelOpacityChanged', (value: number) => {
      applyModelOpacity(value);
    });
    return () => { unsub(); };
  }, [applyModelOpacity]);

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
      const oppositeView = oppositeViews[viewType] as ViewType;
      setCurrentView(oppositeView);
      setCubeRotation(VIEW_ROTATIONS[oppositeView]);
    } else {
      // 否则直接切换到指定视图
      setCurrentView(viewType);
      setCubeRotation(VIEW_ROTATIONS[viewType]);
    }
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