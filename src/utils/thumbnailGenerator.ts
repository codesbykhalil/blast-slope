/**
 * 缩略图生成工具
 * 使用离屏渲染器生成模型的前视图缩略图
 */

import * as THREE from 'three';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader';

interface ThumbnailOptions {
  width?: number;
  height?: number;
  backgroundColor?: number;
}

/**
 * 生成PLY模型的前视图缩略图
 * @param plyFileUrl PLY文件URL
 * @param fileType 文件类型（MODEL或POINT_CLOUD）
 * @param options 可选配置
 * @returns Promise<string> 返回DataURL格式的缩略图
 */
export async function generateThumbnail(
  plyFileUrl: string,
  fileType: 'model' | 'pointCloud',
  options: ThumbnailOptions = {}
): Promise<string> {
  const {
    width = 256,
    height = 256,
    backgroundColor = 0xffffff
  } = options;

  return new Promise((resolve, reject) => {
    // 创建离屏场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(backgroundColor);

    // 创建离屏相机（前视图）
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    camera.position.set(0, 0, 10);
    camera.lookAt(0, 0, 0);
    camera.up.set(0, 1, 0);

    // 创建离屏渲染器
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true // 需要保留绘制缓冲区以便读取
    });
    renderer.setSize(width, height);
    renderer.setClearColor(backgroundColor, 1);

    // 添加光源
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(1, 2, 1);
    scene.add(directionalLight);

    // 加载PLY模型
    const loader = new PLYLoader();
    loader.load(
      plyFileUrl,
      (geometry) => {
        try {
          let material: THREE.Material;
          let mesh: THREE.Mesh | THREE.Points;

          if (fileType === 'pointCloud') {
            // 点云材质
            if (!geometry.attributes.color) {
              // 如果没有颜色属性，根据Y坐标生成颜色
              const vertexCount = geometry.attributes.position.count;
              const colors = new Float32Array(vertexCount * 3);
              const positions = geometry.attributes.position;
              
              let minY = Infinity, maxY = -Infinity;
              for (let i = 0; i < vertexCount; i++) {
                const y = positions.getY(i);
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
              const heightRange = maxY - minY || 1;

              for (let i = 0; i < vertexCount; i++) {
                const y = positions.getY(i);
                const normalizedHeight = (y - minY) / heightRange;
                colors[i * 3 + 0] = 0.4 - normalizedHeight * 0.2;
                colors[i * 3 + 1] = 0.6 - normalizedHeight * 0.2;
                colors[i * 3 + 2] = 0.9 - normalizedHeight * 0.1;
              }
              geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            }

            material = new THREE.PointsMaterial({
              size: 0.05,
              vertexColors: true,
              transparent: true,
              opacity: 1.0
            });
            mesh = new THREE.Points(geometry, material);
          } else {
            // 3D模型材质
            geometry.computeVertexNormals();
            material = new THREE.MeshStandardMaterial({
              vertexColors: geometry.attributes.color ? true : false,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 1.0,
              roughness: 0.7,
              metalness: 0.2,
              flatShading: false,
              color: 0xffffff
            });
            mesh = new THREE.Mesh(geometry, material);
          }

          scene.add(mesh);

          // 调整相机位置以适应模型
          const boundingBox = new THREE.Box3().setFromObject(mesh);
          const center = boundingBox.getCenter(new THREE.Vector3());
          const size = boundingBox.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);

          if (maxDim > 0) {
            const fov = camera.fov * (Math.PI / 180);
            const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2);
            // 将相机距离调远一些（增加1.5倍）
            camera.position.set(center.x, center.y, center.z + cameraDistance * 1.5);
            camera.lookAt(center);
          }

          // 渲染场景
          renderer.render(scene, camera);

          // 获取DataURL
          const dataUrl = renderer.domElement.toDataURL('image/png');

          // 清理资源
          geometry.dispose();
          if (material instanceof THREE.Material) {
            material.dispose();
          }
          renderer.dispose();

          resolve(dataUrl);
        } catch (error) {
          console.error('[ThumbnailGenerator] 生成缩略图失败:', error);
          reject(error);
        }
      },
      undefined,
      (error) => {
        console.error('[ThumbnailGenerator] 加载PLY文件失败:', error);
        reject(error);
      }
    );
  });
}

