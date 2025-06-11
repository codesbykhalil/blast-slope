import React, { useEffect, useRef, useState, useCallback } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { useModelStore } from "../../../../store/modelStore"
import eventBus from "../../../../utils/eventBus"
import * as XLSX from "xlsx"

interface Canvas3DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

// 选择模式类型
type SelectionMode = 'rectangle' | 'circle';

export default function Canvas3D({ canvasRef = useRef<HTMLDivElement>(null) }: Canvas3DProps) {
  // 从 modelStore 获取 PLY 文件 URL
  const { plyFileUrl } = useModelStore();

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
  const plyMeshRef = useRef<THREE.Mesh | null>(null);
  const needsUpdateRef = useRef<boolean>(false);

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
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.set(0, 0, 100);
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
    controls.enableDamping = false;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 1.0;
    controls.panSpeed = 1.0;
    controls.minDistance = 5;
    controls.maxDistance = 200;
    controls.enableRotate = true;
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

    // 开始动画循环
    startAnimationLoop();
  }, []);

  // 加载 PLY 模型
  const loadPLYModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;

    // 清理之前的模型
    if (plyMeshRef.current) {
      sceneRef.current.remove(plyMeshRef.current);
      if (plyMeshRef.current.geometry) {
        plyMeshRef.current.geometry.dispose();
      }
      if (plyMeshRef.current.material instanceof THREE.Material) {
        plyMeshRef.current.material.dispose();
      }
      plyMeshRef.current = null;
    }

    const loader = new PLYLoader();
    const plyFilePath = plyFileUrl || 'LC_2_35wan_Poisson.ply';

    console.log('正在加载模型，路径:', plyFilePath);
    // 在loadPLYModel函数中修改
    loader.load(plyFilePath, geometry => {
      // 初始化颜色属性
      const vertexCount = geometry.attributes.position.count;
      const colors = new Float32Array(vertexCount * 4);

      // 获取几何体的边界框，用于计算相对高度
      const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
      const minY = box.min.y;
      const maxY = box.max.y;
      const heightRange = maxY - minY;

      // 为每个顶点设置颜色
      for (let i = 0; i < vertexCount; i++) {
        const y = geometry.attributes.position.getY(i);
        const normalizedHeight = (y - minY) / heightRange; // 0到1之间的值

        colors[i * 4 + 0] = 0.8 - normalizedHeight * 0.6; // R
        colors[i * 4 + 1] = 0.9 - normalizedHeight * 0.4; // G
        colors[i * 4 + 2] = 1.0; // B 保持最高值
        colors[i * 4 + 3] = 1.0; // Alpha
      }

      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));

      // 创建材质和网格
      const material = new THREE.MeshPhongMaterial({
        vertexColors: true,
        transparent: true,
        side: THREE.DoubleSide,
        shininess: 80 // 增加光泽度
      });

      const mesh = new THREE.Mesh(geometry, material);
      // 绕 x 轴旋转 90 度
      mesh.rotation.x = Math.PI / 2; 
      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;

      // 自动调整相机位置
      const boundingBox = new THREE.Box3().setFromObject(mesh);
      const center = boundingBox.getCenter(new THREE.Vector3());
      const size = boundingBox.getSize(new THREE.Vector3());

      const maxDim = Math.max(size.x, size.y, size.z);
      const fov = cameraRef.current!.fov * (Math.PI / 180);
      // 减小相机距离，让相机离模型更近
      const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 5); // 原来除以 1.5，现在改为除以 3

      cameraRef.current!.position.set(
        center.x + cameraDistance,
        center.y + cameraDistance,
        center.z + cameraDistance
      );
      cameraRef.current!.lookAt(center);
      controlsRef.current!.target.copy(center);

      // 触发一次渲染
      needsUpdateRef.current = true;
    }, undefined, err => console.error('加载失败', err));
  }, [plyFileUrl]);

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

  // 动画循环
  const startAnimationLoop = useCallback(() => {
    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);

      // 只在需要时更新和渲染
      if (needsUpdateRef.current && rendererRef.current && sceneRef.current && cameraRef.current) {
        controlsRef.current?.update();
        rendererRef.current.render(sceneRef.current, cameraRef.current);
        needsUpdateRef.current = false;
      }
    };

    animate();
  }, []);

  // 鼠标事件处理
  const onMouseDown = useCallback((event: MouseEvent) => {
    if (!plyMeshRef.current || !rendererRef.current) return;

    event.preventDefault();

    // 清除之前的定时器
    if (mouseDownTimeoutRef.current) {
      clearTimeout(mouseDownTimeoutRef.current);
    }

    // 使用定时器延迟处理
    mouseDownTimeoutRef.current = setTimeout(() => {
      const rect = rendererRef.current!.domElement.getBoundingClientRect();
      selectionStartRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      selectionStartRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      isSelectingRef.current = true;
      selectionEndRef.current.copy(selectionStartRef.current);
    }, 50);
  }, []);

  const onMouseMove = useCallback((event: MouseEvent) => {
    if (!isSelectingRef.current || !plyMeshRef.current || !rendererRef.current) return;

    event.preventDefault();

    // 添加防抖处理
    if (mouseMoveDebounceRef.current) {
      clearTimeout(mouseMoveDebounceRef.current);
    }

    mouseMoveDebounceRef.current = setTimeout(() => {
      const rect = rendererRef.current!.domElement.getBoundingClientRect();
      selectionEndRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      selectionEndRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      needsUpdateRef.current = true;
    }, 30);
  }, []);

  const onMouseUp = useCallback((event: MouseEvent) => {
    if (!isSelectingRef.current || !plyMeshRef.current || !cameraRef.current) return;

    event.preventDefault();
    isSelectingRef.current = false;

    // 根据选择模式执行不同的选择逻辑
    if (selectionMode === 'rectangle') {
      selectVerticesInRectangle();
    } else if (selectionMode === 'circle') {
      const radius = selectionStartRef.current.distanceTo(selectionEndRef.current);
      selectVerticesInCircle(radius);
    }
  }, [selectionMode]);

  // 顶点选择函数
  const selectVerticesInRectangle = useCallback(() => {
    if (!plyMeshRef.current || !cameraRef.current) return;

    const mesh = plyMeshRef.current;
    const start = selectionStartRef.current;
    const end = selectionEndRef.current;

    if (!mesh.geometry.attributes.position) return;

    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);

    const positions = mesh.geometry.attributes.position;
    const colors = mesh.geometry.attributes.color;
    const newSelectedIndices: number[] = [];

    // 遍历所有顶点
    for (let i = 0; i < positions.count; i++) {
      const vertex = new THREE.Vector3();
      vertex.fromBufferAttribute(positions, i);

      // 将3D顶点投影到屏幕空间
      vertex.project(cameraRef.current);

      // 检查顶点是否在选择矩形内
      // if (vertex.x >= minX && vertex.x <= maxX && vertex.y >= minY && vertex.y <= maxY) {
      //   // 将顶点颜色设置为红色
      //   colors.array[i * 4 + 0] = 1; // R
      //   colors.array[i * 4 + 1] = 0; // G
      //   colors.array[i * 4 + 2] = 0; // B

      //   newSelectedIndices.push(i);
      // }
    }

    colors.needsUpdate = true;
    needsUpdateRef.current = true;
    setSelectedIndices(prev => [...prev, ...newSelectedIndices]);
  }, []);

  const selectVerticesInCircle = useCallback((radius: number) => {
    if (!plyMeshRef.current || !cameraRef.current) return;

    const mesh = plyMeshRef.current;
    const center = selectionStartRef.current;

    if (!mesh.geometry.attributes.position) return;

    const positions = mesh.geometry.attributes.position;
    const colors = mesh.geometry.attributes.color;
    const newSelectedIndices: number[] = [];

    // 遍历所有顶点
    for (let i = 0; i < positions.count; i++) {
      const vertex = new THREE.Vector3();
      vertex.fromBufferAttribute(positions, i);

      // 将3D顶点投影到屏幕空间
      vertex.project(cameraRef.current);

      // 计算顶点到圆心的距离
      const distance = new THREE.Vector2(vertex.x, vertex.y).distanceTo(center);

      // 检查顶点是否在选择圆内
      if (distance <= radius) {
        // 将顶点颜色设置为红色
        colors.array[i * 4 + 0] = 1; // R
        colors.array[i * 4 + 1] = 0; // G
        colors.array[i * 4 + 2] = 0; // B

        newSelectedIndices.push(i);
      }
    }

    colors.needsUpdate = true;
    needsUpdateRef.current = true;
    setSelectedIndices(prev => [...prev, ...newSelectedIndices]);
  }, []);

  // 键盘事件处理改为按钮点击事件处理
  const handleButtonClick = useCallback((action: string) => {
    if (!plyMeshRef.current) return;

    switch (action) {
      case 'hide': // 隐藏选中的顶点
        hideSelectedVertices();
        break;
      case 'save': // 保存可见点到Excel
        saveVisiblePointsToExcel();
        break;
      case 'projection': // 保存投影图
        saveProjectionAsPNG();
        break;
      case 'rectangle': // 切换到矩形选择模式
        setSelectionMode('rectangle');
        break;
      case 'circle': // 切换到圆形选择模式
        setSelectionMode('circle');
        break;
    }
  }, []);

  // 隐藏选中的顶点
  const hideSelectedVertices = useCallback(() => {
    if (!plyMeshRef.current || !plyMeshRef.current.geometry.attributes.color) return;

    const colors = plyMeshRef.current.geometry.attributes.color;

    selectedIndices.forEach(index => {
      const i = index * 4;
      colors.array[i + 0] = 0; // R
      colors.array[i + 1] = 0; // G
      colors.array[i + 2] = 0; // B
      colors.array[i + 3] = 0; // A => 透明
    });

    colors.needsUpdate = true;
    needsUpdateRef.current = true;
  }, [selectedIndices]);

  // 保存可见点到Excel
  const saveVisiblePointsToExcel = useCallback(() => {
    if (!plyMeshRef.current) return;

    const positions = plyMeshRef.current.geometry.attributes.position.array;
    const colors = plyMeshRef.current.geometry.attributes.color.array;
    const visiblePoints: number[][] = [];

    for (let i = 0; i < positions.length / 3; i++) {
      if (colors[i * 4 + 3] > 0) { // Alpha不为0
        visiblePoints.push([
          positions[i * 3],     // X
          positions[i * 3 + 1], // Y
          positions[i * 3 + 2], // Z
        ]);
      }
    }

    const sheet = XLSX.utils.aoa_to_sheet([['X', 'Y', 'Z'], ...visiblePoints]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'VisiblePoints');
    XLSX.writeFile(wb, 'visible_points.xlsx');
  }, []);

  // 保存当前投影图为PNG
  const saveProjectionAsPNG = useCallback(() => {
    if (!rendererRef.current) return;

    const imageURL = rendererRef.current.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = imageURL;
    link.download = 'projection.png';
    link.click();
  }, []);

  // 初始化和清理
  useEffect(() => {
    if (!shouldRender || !canvasRef.current) return;

    // 初始化 Three.js
    initThreeJS();

    // 加载 PLY 模型
    loadPLYModel();

    // 清理函数
    return () => {
      // 取消动画帧
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      // 清理定时器
      if (mouseDownTimeoutRef.current) clearTimeout(mouseDownTimeoutRef.current);
      if (mouseMoveDebounceRef.current) clearTimeout(mouseMoveDebounceRef.current);

      // 移除事件监听器
      if (rendererRef.current) {
        rendererRef.current.domElement.removeEventListener('mousedown', onMouseDown);
        rendererRef.current.domElement.removeEventListener('mousemove', onMouseMove);
        rendererRef.current.domElement.removeEventListener('mouseup', onMouseUp);
      }
      // 移除了键盘事件监听器
      window.removeEventListener('resize', updateRendererSize);

      // 清理 Three.js 资源
      if (controlsRef.current) {
        controlsRef.current.dispose();
      }

      if (plyMeshRef.current && sceneRef.current) {
        sceneRef.current.remove(plyMeshRef.current);
        if (plyMeshRef.current.geometry) {
          plyMeshRef.current.geometry.dispose();
        }
        if (plyMeshRef.current.material instanceof THREE.Material) {
          plyMeshRef.current.material.dispose();
        } else if (Array.isArray(plyMeshRef.current.material)) {
          plyMeshRef.current.material.forEach(material => material.dispose());
        }
      }

      if (sceneRef.current) {
        sceneRef.current.traverse(object => {
          if (object instanceof THREE.Mesh) {
            if (object.geometry) object.geometry.dispose();
            if (object.material instanceof THREE.Material) {
              object.material.dispose();
            } else if (Array.isArray(object.material)) {
              object.material.forEach(material => material.dispose());
            }
          }
        });
        sceneRef.current.clear();
      }

      if (rendererRef.current && canvasRef.current) {
        if (canvasRef.current.contains(rendererRef.current.domElement)) {
          canvasRef.current.removeChild(rendererRef.current.domElement);
        }
        rendererRef.current.dispose();
      }
    };
  }, [shouldRender, plyFileUrl, initThreeJS, loadPLYModel, updateRendererSize, onMouseDown, onMouseMove, onMouseUp]);

  // 当 plyFileUrl 变化时重新加载模型
  useEffect(() => {
    if (shouldRender && sceneRef.current) {
      loadPLYModel();
    }
  }, [plyFileUrl, shouldRender, loadPLYModel]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div
        ref={canvasRef}
        style={{
          flex: 1,
          height: "100%",
          width: "100%",
          background: "#f1f2f6",
          borderRadius: "8px",
        }}
      />
    </div>
  )
}