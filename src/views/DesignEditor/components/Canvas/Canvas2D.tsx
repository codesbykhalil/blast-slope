import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from 'three';
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry";
import useBlastHoleStore from '~/store/blastHoleStore';

export default function Canvas2D() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const blastHoles = useBlastHoleStore(state => state.blastHoles);
  const [formData] = useState({
    width: 95,
    thickness: 40,
    height: 24,
    slope_angle: 30
  });
  
  // Three.js相关引用
  const scene = useRef<THREE.Scene | null>(null);
  const camera = useRef<THREE.PerspectiveCamera | null>(null);
  const renderer = useRef<THREE.WebGLRenderer | null>(null);
  const controls = useRef<OrbitControls | null>(null);
  const animationId = useRef<number | null>(null);
  const blastHoleGroup = useRef<THREE.Group | null>(null);
  const font = useRef<any>(null);
  
  // 创建梯形体
  const createTrapezoid = useCallback(() => {
    if (!scene.current) return;
  
    // 计算梯形的顶点
    const { width, thickness, height, slope_angle } = formData;
    const angleRad = (slope_angle * Math.PI) / 180;
    const bottomOffset = height * Math.tan(angleRad);
    
    // 创建梯形的顶点
    const vertices = new Float32Array([
      // 底面四点
      0, 0, 0,               // 左下
      width, 0, 0,           // 右下
      width, 0, -thickness,    // 右后
      0, 0, -thickness,       // 左后
      // 顶面四点
      0, height, 0,                    // 左上
      width - bottomOffset, height, 0,  // 右上
      width - bottomOffset, height, -thickness, // 右后上
      0, height, -thickness,             // 左后上
    ]);
    
    // 创建面的索引
    const indices = new Uint16Array([
      0, 2, 1, 0, 3, 2,    // 底面
      4, 6, 5, 4, 7, 6,    // 顶面
      2, 6, 3, 3, 6, 7,    // 后面
      0, 4, 7, 0, 7, 3,    // 左面
      1, 5, 6, 1, 6, 2,    // 右面
    ]);
    
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    
    // 所有面使用半透明材质
    const material = new THREE.MeshPhongMaterial({
      color: 0xcccccc,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false // 确保透明度正确显示
    });
    
    // 创建主体网格
    const mainMesh = new THREE.Mesh(geometry, material);
    scene.current.add(mainMesh);
    
    // 添加线框以突出形状
    const edgesGeometry = new THREE.EdgesGeometry(geometry);
    const linesMaterial = new THREE.LineBasicMaterial({ 
      color: 0x666666,
      transparent: true,
      opacity: 0.5
    });
    const lines = new THREE.LineSegments(edgesGeometry, linesMaterial);
    scene.current.add(lines);
  }, [formData]);
  
  // 初始化Three.js场景
  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return;
    
    // 创建场景
    scene.current = new THREE.Scene();
    scene.current.background = new THREE.Color(0xf1f2f6);
    
    // 创建相机
    camera.current = new THREE.PerspectiveCamera(
      75, 
      canvasRef.current.clientWidth / canvasRef.current.clientHeight, 
      0.1, 
      1000
    );
    camera.current.position.set(120, 80, -120);
    camera.current.lookAt(formData.width/2, formData.height/2, -formData.thickness/2);
    
    // 创建渲染器
    renderer.current = new THREE.WebGLRenderer({ antialias: true });
    renderer.current.setSize(
      canvasRef.current.clientWidth, 
      canvasRef.current.clientHeight
    );
    renderer.current.setPixelRatio(window.devicePixelRatio);
    
    // 添加到DOM
    canvasRef.current.appendChild(renderer.current.domElement);
    
    // 添加轨道控制器
    if (camera.current && renderer.current) {
      controls.current = new OrbitControls(camera.current, renderer.current.domElement);
      controls.current.enableDamping = true;
      controls.current.dampingFactor = 0.05;
    }
    
    // 添加网格辅助线
    const gridHelper = new THREE.GridHelper(200, 20, 0xcccccc, 0xeeeeee);
    scene.current.add(gridHelper);
    
    // 添加坐标轴辅助线
    const axesHelper = new THREE.AxesHelper(100);
    // 设置不同轴的颜色
    if (axesHelper.material instanceof THREE.Material) {
      const material = axesHelper.material as THREE.LineBasicMaterial;
      material.vertexColors = true; // 启用顶点颜色
    }
    // 添加轴的标签
    const xMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 }); // 红色
    const yMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 }); // 绿色
    const zMaterial = new THREE.MeshBasicMaterial({ color: 0x0000ff }); // 蓝色
    const loader = new FontLoader();
    loader.load('/fonts/helvetiker_regular.typeface.json', function(font) {
      const xLabel = new TextGeometry('X', { font: font, size: 5, depth: 1 });
      const yLabel = new TextGeometry('Y', { font: font, size: 5, depth: 1 });
      const zLabel = new TextGeometry('Z', { font: font, size: 5, depth: 1 });
      
      const xMesh = new THREE.Mesh(xLabel, xMaterial);
      const yMesh = new THREE.Mesh(yLabel, yMaterial);
      const zMesh = new THREE.Mesh(zLabel, zMaterial);
      
      xMesh.position.set(105, 0, 0);
      yMesh.position.set(0, 105, 0);
      zMesh.position.set(0, 0, 105);
      
      scene.current?.add(xMesh);
      scene.current?.add(yMesh);
      scene.current?.add(zMesh);
    });
    scene.current.add(axesHelper);
    
    // 添加光源
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.current.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(1, 1, 1);
    scene.current.add(directionalLight);
    
    // 创建梯形体
    createTrapezoid();
    
    // 启动渲染循环
    animate();
  }, [createTrapezoid]);

  // 渲染循环
  const animate = () => {
    animationId.current = requestAnimationFrame(animate);
    controls.current?.update();
    renderer.current?.render(scene.current!, camera.current!);
  };
  
  // 清理资源
  const cleanup = useCallback(() => {
    if (animationId.current) {
      cancelAnimationFrame(animationId.current);
    }
    
    if (renderer.current) {
      renderer.current.dispose();
    }
    
    if (canvasRef.current) {
      while (canvasRef.current.firstChild) {
        canvasRef.current.removeChild(canvasRef.current.firstChild);
      }
    }
  }, []);
  
  // 渲染爆破孔
   const renderBlastHoles = useCallback(() => {
     if (!scene.current || !blastHoles || blastHoles.length === 0) return;
  
     // 清除现有的爆破孔组
     if (blastHoleGroup.current) {
       scene.current.remove(blastHoleGroup.current);
     }
  
     // 创建新的组
     blastHoleGroup.current = new THREE.Group();
  
     // 创建圆形几何体（用于标记爆破孔位置）
     const circleGeometry = new THREE.CircleGeometry(0.5, 32);
     const circleMaterial = new THREE.MeshBasicMaterial({
       color: 0xff0000,
       side: THREE.DoubleSide
     });
  
     blastHoles.forEach((hole, index) => {
       const circle = new THREE.Mesh(circleGeometry, circleMaterial);
       
       // 设置圆形位置
       circle.position.set(hole.x1 ,24  , -hole.y1); // 固定z坐标为24，并取反以匹配当前坐标系
       // 旋转圆形使其平行于xz平面  
       circle.rotation.x = -Math.PI / 2;
       
       // 添加到组中
       blastHoleGroup.current?.add(circle);
  
       // 添加标签
       if (font.current) {
         const textGeometry = new TextGeometry(String(index + 1), {
           font: font.current,
           size: 1,
           depth: 0.1
         });
         const textMaterial = new THREE.MeshPhongMaterial({ color: 0x000000 });
         const textMesh = new THREE.Mesh(textGeometry, textMaterial);
         
         // 将文本放在圆点旁边
         textMesh.position.set(hole.x1 - 0.3, hole.y1 + 0.5, -24 - 0.3); // 固定z坐标为24
        //  blastHoleGroup.current?.add(textMesh);
       }
     });
  
     scene.current.add(blastHoleGroup.current);
   }, [blastHoles]);
  
   // 在初始化时加载字体
   useEffect(() => {
     const fontLoader = new FontLoader();
     fontLoader.load('https://threejs.org/examples/fonts/helvetiker_regular.typeface.json', (loadedFont) => {
       font.current = loadedFont;
       renderBlastHoles();
     });
   }, [renderBlastHoles]);
  
   // 当爆破孔数据更新时重新渲染
   useEffect(() => {
     renderBlastHoles();
   }, [blastHoles, renderBlastHoles]);
  
  // 响应窗口大小变化
  const handleResize = useCallback(() => {
    if (!camera.current || !renderer.current || !canvasRef.current) return;
    
    camera.current.aspect = canvasRef.current.clientWidth / canvasRef.current.clientHeight;
    camera.current.updateProjectionMatrix();
    renderer.current.setSize(
      canvasRef.current.clientWidth, 
      canvasRef.current.clientHeight
    );
  }, []);
  
  // 组件挂载时初始化Three.js
  useEffect(() => {
    initThreeJS();
    window.addEventListener('resize', handleResize);
    
    return () => {
      cleanup();
      window.removeEventListener('resize', handleResize);
    };
  }, [initThreeJS, cleanup, handleResize]);
  
  // 当爆破孔数据变化时重新渲染
  useEffect(() => {
    renderBlastHoles();
  }, [blastHoles, renderBlastHoles]);
  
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
      <div 
        style={{
          position: 'absolute',
          top: '10px',
          left: '10px',
          background: 'rgba(0, 0, 0, 0.7)',
          color: 'white',
          padding: '8px 12px',
          borderRadius: '5px',
          fontFamily: 'monospace',
          fontSize: '12px',
          zIndex: 10
        }}
      >
        <p>爆破孔3D可视化</p>
        <p>状态: {blastHoles.length > 0 ? `已渲染 ${blastHoles.length} 个爆破孔` : '等待数据'}</p>
        <p>操作提示: 拖动鼠标旋转视图，滚轮缩放，按住Shift平移</p>
      </div>
    </div>
  );
}
