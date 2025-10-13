import React, { useEffect, useRef, useState, useCallback } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { useModelStore, FileType } from "../../../../store/modelStore"
import eventBus from "../../../../utils/eventBus"

interface Canvas3DThreejsProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

export default function Canvas3DThreejs({ canvasRef = useRef<HTMLDivElement>(null) }: Canvas3DThreejsProps) {
  // 从 modelStore 获取 PLY 文件 URL 和文件类型
  const { plyFileUrl, fileType } = useModelStore();

  // 渲染状态控制
  const [shouldRender, setShouldRender] = useState(() => {
    return eventBus.getState('shouldRender') || false;
  });

  // 模型透明度状态
  const [modelOpacity, setModelOpacity] = useState(0.8);

  // Three.js 对象引用
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const plyMeshRef = useRef<THREE.Mesh | THREE.Points | null>(null);
  const needsUpdateRef = useRef<boolean>(false);

  // 定时器引用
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

    // 监听透明度变化事件
    const opacitySubscription = eventBus.on('modelOpacityChanged', (opacity: number) => {
      console.log('Canvas3DThreejs 收到透明度变化事件:', opacity);
      setModelOpacity(opacity);
    });

    return () => {
      renderSubscription();
      stateSubscription();
      opacitySubscription();
    }
  }, []);

  // 清理现有模型
  const cleanupModel = useCallback(() => {
    if (!plyMeshRef.current || !sceneRef.current) return;
    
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
  }, []);

  // 初始化 Three.js 场景
  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return;

    // 创建场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f7fa);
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
    updateRendererSize();
    canvasRef.current.appendChild(renderer.domElement);

    // 创建光源 - 参考three2.html的设置
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(1, 2, 1);
    directionalLight.castShadow = true;
    scene.add(directionalLight);
    
    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
    directionalLight2.position.set(-1, 1, -1);
    scene.add(directionalLight2);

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

    // 添加坐标轴辅助器
    const axesHelper = new THREE.AxesHelper(2);
    scene.add(axesHelper);

    // 监听控制器变化
    controls.addEventListener('change', () => {
      needsUpdateRef.current = true;
    });

    // 添加事件监听器
    window.addEventListener('resize', updateRendererSize);

    // 开始动画循环
    startAnimationLoop();
  }, []);

  // 根据three2.html的逻辑加载PLY文件
  const loadPLYFromArrayBuffer = useCallback((buffer: ArrayBuffer) => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) {
      console.log('Three.js场景未初始化，跳过加载');
      return;
    }

    console.log('开始解析PLY文件，缓冲区大小:', buffer.byteLength);
    cleanupModel();

    const loader = new PLYLoader();
    
    try {
      const geometry = loader.parse(buffer);
      console.log('PLY解析成功，顶点数:', geometry.attributes.position.count);
      geometry.computeVertexNormals();
      
      // 根据文件类型创建不同的材质和对象
      let model: THREE.Mesh | THREE.Points;
      
      if (fileType === FileType.POINT_CLOUD) {
        // 点云模式：创建点云对象
        // 为点云添加颜色属性（如果没有的话）
        if (!geometry.attributes.color) {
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
        }

        const material = new THREE.PointsMaterial({
          size: 0.05,
          vertexColors: true,
          transparent: true,
          opacity: modelOpacity
        });
        
        model = new THREE.Points(geometry, material);
        console.log('创建点云对象');
      } else {
        // 3D模型模式：创建网格对象 - 参考three2.html的材质设置
        const material = new THREE.MeshStandardMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: modelOpacity,
          roughness: 0.7,
          metalness: 0.2,
          flatShading: false,
          transparent: geometry.attributes.color ? true : false,
          color: 0xffffff
        });
        
        model = new THREE.Mesh(geometry, material);
        console.log('创建3D网格对象');
      }
      
      // 计算边界框并居中模型 - 参考three2.html的逻辑
      geometry.computeBoundingBox();
      const center = geometry.boundingBox!.getCenter(new THREE.Vector3());
      model.position.set(-center.x, -center.y, -center.z);
      
      sceneRef.current.add(model);
      plyMeshRef.current = model;
      
      // 自动调整相机位置（参考three2.html的逻辑）
      const boundingBox = new THREE.Box3().setFromObject(model);
      const size = boundingBox.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      
      // 修改相机位置，使Z轴垂直向上，视角垂直于Z坐标
      cameraRef.current.position.set(maxDim * 2, maxDim * 2, maxDim);
      cameraRef.current.up.set(0, 0, 1); // 确保Z轴为上方向
      cameraRef.current.lookAt(0, 0, 0);
      controlsRef.current.update();
      
      console.log('PLY模型加载成功！');
      needsUpdateRef.current = true;
      
    } catch (error: any) {
      console.error("加载PLY模型时出错:", error);
      alert("加载PLY模型失败，请检查文件格式是否正确。" + error.message);
    }
  }, [fileType, modelOpacity, cleanupModel]);

  // 加载点云数据
  const loadPointCloud = useCallback(() => {
    if (!plyFileUrl) {
      console.log('没有PLY文件URL，跳过加载');
      return;
    }
    
    console.log('正在加载点云数据，路径:', plyFileUrl);
    console.log('当前文件类型:', fileType);
    
    // 使用fetch获取文件并转换为ArrayBuffer
    fetch(plyFileUrl)
      .then(response => {
        console.log('文件获取响应:', response.status, response.statusText);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.arrayBuffer();
      })
      .then(buffer => {
        console.log('文件内容大小:', buffer.byteLength, 'bytes');
        loadPLYFromArrayBuffer(buffer);
      })
      .catch(error => {
        console.error('加载点云文件失败:', error);
        alert('加载点云文件失败: ' + error.message);
      });
  }, [plyFileUrl, fileType, loadPLYFromArrayBuffer]);
  
  // 加载3D模型
  const load3DModel = useCallback(() => {
    if (!plyFileUrl) return;
    
    console.log('正在加载3D模型，路径:', plyFileUrl);
    
    // 使用fetch获取文件并转换为ArrayBuffer
    fetch(plyFileUrl)
      .then(response => response.arrayBuffer())
      .then(buffer => {
        loadPLYFromArrayBuffer(buffer);
      })
      .catch(error => {
        console.error('加载3D模型文件失败:', error);
        alert('加载3D模型文件失败: ' + error.message);
      });
  }, [plyFileUrl, loadPLYFromArrayBuffer]);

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
        load3DModel();
        break;
      case FileType.POINT_CLOUD:
        loadPointCloud();
        break;
      case FileType.IMAGE:
        loadImage();
        break;
      default:
        // 默认加载3D模型
        load3DModel();
    }
  }, [fileType, load3DModel, loadPointCloud, loadImage]);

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

  // 初始化和清理
  useEffect(() => {
    if (!shouldRender || !canvasRef.current) return;

    // 初始化 Three.js
    initThreeJS();

    // 加载内容
    loadContent();

    // 清理函数
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      
      if (plyMeshRef.current && sceneRef.current) {
        sceneRef.current.remove(plyMeshRef.current);
        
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
      }
      
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
      
      window.removeEventListener('resize', updateRendererSize);
    };
  }, [shouldRender, initThreeJS, loadContent, updateRendererSize]);

  // 当 plyFileUrl 或 fileType 变化时重新加载内容
  useEffect(() => {
    if (shouldRender && sceneRef.current) {
      loadContent();
    }
  }, [plyFileUrl, fileType, shouldRender, loadContent]);

  // 当透明度变化时更新材质
  useEffect(() => {
    console.log('透明度useEffect触发，当前透明度:', modelOpacity);
    if (plyMeshRef.current && sceneRef.current) {
      if (plyMeshRef.current instanceof THREE.Points) {
        const material = plyMeshRef.current.material as THREE.PointsMaterial;
        console.log('更新点云材质透明度:', modelOpacity);
        material.opacity = modelOpacity;
        material.needsUpdate = true;
      } else if (plyMeshRef.current instanceof THREE.Mesh) {
        const material = plyMeshRef.current.material as THREE.MeshStandardMaterial;
        console.log('更新3D模型材质透明度:', modelOpacity);
        material.opacity = modelOpacity;
        material.needsUpdate = true;
      }
      needsUpdateRef.current = true;
    } else {
      console.log('无法更新透明度：模型或场景未初始化');
    }
  }, [modelOpacity]);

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
      {/* 文件类型指示器 */}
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
