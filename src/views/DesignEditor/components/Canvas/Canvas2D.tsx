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
  
  // 边界线和标记点存储
  const boundaryLinesRef = useRef<THREE.Line[]>([]);
  const coordMarkersRef = useRef<THREE.Mesh[]>([]);

  // 计算立方体变换
  const cubeTransform = `rotateX(${cubeRotation.x}deg) rotateY(${cubeRotation.y}deg)`;

  // 视图到旋转角度的映射 - 调整为完全正对用户的角度
  const VIEW_ROTATIONS = {
    front: { x: 0, y: 0 },      // 前视图 - 完全正对
    back: { x: 0, y: 180 },     // 后视图 - 绕Y轴旋转180度
    left: { x: 0, y: -90 },     // 左视图 - 绕Y轴旋转-90度
    right: { x: 0, y: 90 },     // 右视图 - 绕Y轴旋转90度
    top: { x: -90, y: 0 },      // 俯视图 - 绕X轴旋转-90度
    bottom: { x: 90, y: 0 }     // 底视图 - 绕X轴旋转90度
  };

  // 初始化 Three.js 场景
  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return;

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
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    // 添加到 DOM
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

    // 开始动画循环
    startAnimationLoop();
  }, []);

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
          vertexColors: true
        });
        mesh = new THREE.Points(geometry, material);
      } else {
        // 3D模型材质
        material = new THREE.MeshStandardMaterial({
          color: 0x87CEEB,
          metalness: 0.2,
          roughness: 0.5,
          flatShading: false,
          side: THREE.DoubleSide
        });
        mesh = new THREE.Mesh(geometry, material);
      }

      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;

      // 调整相机到当前视图
      adjustCameraToView();

      // 触发一次渲染
      needsUpdateRef.current = true;
    }, undefined, err => console.error('Canvas2D 加载失败', err));
  }, [plyFileUrl, fileType]);

  // 调整相机到指定视图
  const adjustCameraToView = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current || !plyMeshRef.current) return;

    const config = VIEW_CONFIGS[currentView];
    
    // 计算模型边界框
    const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current);
    const center = boundingBox.getCenter(new THREE.Vector3());
    const size = boundingBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);

    // 获取当前相机的距离（保持用户的缩放级别）
    const currentDistance = cameraRef.current.position.distanceTo(center);
    
    // 使用更合理的相机距离计算逻辑
    const fov = cameraRef.current.fov * (Math.PI / 180);
    const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2);
    
    // 增加一个最小距离限制，避免视图过近
    const minDistance = maxDim * 1.5; // 至少是模型最大尺寸的1.5倍
    const maxDistance = maxDim * 10;  // 最大不超过模型最大尺寸的10倍
    
    // 默认距离：使用计算出的距离，但确保在合理范围内
    let distance = Math.max(minDistance, Math.min(maxDistance, cameraDistance));
    
    // 如果用户已经调整过相机位置，则保持用户的缩放级别
    // 但只有在用户明确调整过且距离合理的情况下才保持
    if (currentDistance > minDistance && currentDistance < maxDistance && currentDistance !== cameraDistance) {
      distance = currentDistance;
    }

    // 设置相机位置
    const position = new THREE.Vector3(...config.position).multiplyScalar(distance / 10);
    cameraRef.current.position.copy(position);
    cameraRef.current.up.set(...config.up);
    cameraRef.current.lookAt(center);

    // 设置控制器目标
    controlsRef.current.target.copy(center);
    controlsRef.current.update();

    needsUpdateRef.current = true;
  }, [currentView]);

  // 更新渲染器尺寸
  const updateRendererSize = useCallback(() => {
    if (!canvasRef.current || !rendererRef.current || !cameraRef.current) return;

    const width = canvasRef.current.clientWidth;
    const height = canvasRef.current.clientHeight;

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

      if (needsUpdateRef.current) {
        rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
        needsUpdateRef.current = false;
      }
    };

    animate();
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
    if (shouldRender) {
      adjustCameraToView();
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
          flex: 1,
        height: "100%", 
          width: "100%",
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
              position: 'absolute',
              width: '30px',
              height: '30px',
              top: '25px', // 居中定位
              left: '25px', // 居中定位
              background: currentView === 'front' ? '#4f4f4f' : '#ffffff',
              color: currentView === 'front' ? '#ffffff' : '#333',
              border: '2px solid #ddd',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer',
              transform: 'translateZ(15px)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (currentView !== 'front') {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
              }
            }}
            onMouseLeave={(e) => {
              if (currentView !== 'front') {
                e.currentTarget.style.backgroundColor = '#ffffff';
              }
            }}
          >
            前
          </div>

          {/* 后视图 */}
          <div
            onClick={() => handleViewChange('back')}
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              top: '25px', // 居中定位
              left: '25px', // 居中定位
              background: currentView === 'back' ? '#4f4f4f' : '#ffffff',
              color: currentView === 'back' ? '#ffffff' : '#333',
              border: '2px solid #ddd',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer',
              transform: 'translateZ(-15px) rotateY(180deg)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (currentView !== 'back') {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
              }
            }}
            onMouseLeave={(e) => {
              if (currentView !== 'back') {
                e.currentTarget.style.backgroundColor = '#ffffff';
              }
            }}
          >
            后
          </div>

          {/* 左视图 */}
          <div
            onClick={() => handleViewChange('left')}
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              top: '25px', // 居中定位
              left: '25px', // 居中定位
              background: currentView === 'left' ? '#4f4f4f' : '#ffffff',
              color: currentView === 'left' ? '#ffffff' : '#333',
              border: '2px solid #ddd',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer',
              transform: 'rotateY(-90deg) translateZ(15px)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (currentView !== 'left') {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
              }
            }}
            onMouseLeave={(e) => {
              if (currentView !== 'left') {
                e.currentTarget.style.backgroundColor = '#ffffff';
              }
            }}
          >
            左
          </div>

          {/* 右视图 */}
          <div
            onClick={() => handleViewChange('right')}
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              top: '25px', // 居中定位
              left: '25px', // 居中定位
              background: currentView === 'right' ? '#4f4f4f' : '#ffffff',
              color: currentView === 'right' ? '#ffffff' : '#333',
              border: '2px solid #ddd',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer',
              transform: 'rotateY(90deg) translateZ(15px)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (currentView !== 'right') {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
              }
            }}
            onMouseLeave={(e) => {
              if (currentView !== 'right') {
                e.currentTarget.style.backgroundColor = '#ffffff';
              }
            }}
          >
            右
          </div>

          {/* 俯视图 */}
          <div
            onClick={() => handleViewChange('top')}
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              top: '25px', // 居中定位
              left: '25px', // 居中定位
              background: currentView === 'top' ? '#4f4f4f' : '#ffffff',
              color: currentView === 'top' ? '#ffffff' : '#333',
              border: '2px solid #ddd',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer',
              transform: 'rotateX(90deg) translateZ(15px)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (currentView !== 'top') {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
              }
            }}
            onMouseLeave={(e) => {
              if (currentView !== 'top') {
                e.currentTarget.style.backgroundColor = '#ffffff';
              }
            }}
          >
            上
          </div>

          {/* 底视图 */}
          <div
            onClick={() => handleViewChange('bottom')}
            style={{
              position: 'absolute',
              width: '30px',
              height: '30px',
              top: '25px', // 居中定位
              left: '25px', // 居中定位
              background: currentView === 'bottom' ? '#4f4f4f' : '#ffffff',
              color: currentView === 'bottom' ? '#ffffff' : '#333',
              border: '2px solid #ddd',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer',
              transform: 'rotateX(-90deg) translateZ(15px)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (currentView !== 'bottom') {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
              }
            }}
            onMouseLeave={(e) => {
              if (currentView !== 'bottom') {
                e.currentTarget.style.backgroundColor = '#ffffff';
              }
            }}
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
            {/* 上箭头 */}
            <div
              onClick={() => handleArrowClick('up')}
              style={{
                position: 'absolute',
                top: '-12px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '18px',
                height: '18px',
                background: 'rgba(79, 79, 79, 0.8)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                pointerEvents: 'auto',
                fontSize: '10px',
                color: 'white',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 1)';
                e.currentTarget.style.transform = 'translateX(-50%) scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 0.8)';
                e.currentTarget.style.transform = 'translateX(-50%) scale(1)';
              }}
            >
              ↑
            </div>

            {/* 下箭头 */}
            <div
              onClick={() => handleArrowClick('down')}
              style={{
                position: 'absolute',
                bottom: '-12px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '18px',
                height: '18px',
                background: 'rgba(79, 79, 79, 0.8)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                pointerEvents: 'auto',
                fontSize: '10px',
                color: 'white',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 1)';
                e.currentTarget.style.transform = 'translateX(-50%) scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 0.8)';
                e.currentTarget.style.transform = 'translateX(-50%) scale(1)';
              }}
            >
              ↓
            </div>

            {/* 左箭头 */}
            <div
              onClick={() => handleArrowClick('left')}
              style={{
                position: 'absolute',
                left: '-12px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '18px',
                height: '18px',
                background: 'rgba(79, 79, 79, 0.8)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                pointerEvents: 'auto',
                fontSize: '10px',
                color: 'white',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 1)';
                e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 0.8)';
                e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
              }}
            >
              ←
            </div>

            {/* 右箭头 */}
            <div
              onClick={() => handleArrowClick('right')}
              style={{
                position: 'absolute',
                right: '-12px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '18px',
                height: '18px',
                background: 'rgba(79, 79, 79, 0.8)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                pointerEvents: 'auto',
                fontSize: '10px',
                color: 'white',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 1)';
                e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(79, 79, 79, 0.8)';
                e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
              }}
            >
              →
      </div>
          </div>
        )}
      </div>

    </div>
  )
}