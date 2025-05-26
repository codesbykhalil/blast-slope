import React, { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import useTableDataStore from "../../../../store/tableDataStore"
import useBlastHoleStore from "../../../../store/blastHoleStore"
import useDrillingStore from "src/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store/DrillingStore"
import eventBus from "../../../../utils/eventBus"

interface Canvas3DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
}

interface CylinderCoordinates {
  id: number;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
}

export default function Canvas3D({ canvasRef = useRef<HTMLDivElement>(null) }: Canvas3DProps) {
  const tableData = useTableDataStore(state => state.tableData)
  const blastHoles = useBlastHoleStore(state => state.blastHoles)
  const advance = useDrillingStore(state => state.advance)
  const [shouldRender, setShouldRender] = useState(() => {
    // 初始化时从eventBus获取渲染状态
    return eventBus.getState('shouldRender') || false;
  });
  const [coordinates, setCoordinates] = useState<CylinderCoordinates>({
    id: 0,
    start: { x: 0, y: 0, z: 0 },
    end: { x: 0, y: 0, z: 0 }
  })

  // 监听渲染事件
  useEffect(() => {
    // 监听startCanvasRendering事件
    const renderSubscription = eventBus.on('startCanvasRendering', () => {
      setShouldRender(true);
      eventBus.setState('shouldRender', true); // 更新全局状态
    });
    
    // 监听shouldRenderChanged事件
    const stateSubscription = eventBus.on('shouldRenderChanged', (value) => {
      setShouldRender(value);
    });
    
    // 组件卸载时取消订阅
    return () => {
      renderSubscription();
      stateSubscription();
    }
  }, []);

  useEffect(() => {
    // 只有当shouldRender为true且tableData有数据时才渲染
    if (!canvasRef.current || tableData.length === 0 || !shouldRender) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xffffff)

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000)
    camera.position.set(1, 15, 15)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ 
      antialias: true,
      alpha: true
    })
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap

    // 创建 Raycaster 用于拖拽检测
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    let isDragging = false
    let selectedObject: THREE.Mesh | null = null
    const dragPlane = new THREE.Plane()
    const intersection = new THREE.Vector3()
    
    // 保存拖拽开始时的偏移量
    const dragOffset = new THREE.Vector3()

    // 创建环境光和其他光源
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8)
    scene.add(ambientLight)

    const axesHelper = new THREE.AxesHelper(10)
    // scene.add(axesHelper)

    const mainLight = new THREE.DirectionalLight(0xffffff, 1.2)
    mainLight.position.set(3, 8, 5)
    scene.add(mainLight)

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.6)
    fillLight.position.set(-3, 2, 3)
    scene.add(fillLight)

    // 创建轨道控制器
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.rotateSpeed = 0.8
    controls.zoomSpeed = 1.0
    controls.panSpeed = 1.0
    controls.minDistance = 5
    controls.maxDistance = 50
    controls.enableRotate = true
    controls.screenSpacePanning = true

    // 存储所有炮孔的引用，使用Map以便通过id快速查找
    const cylinderMap = new Map<number, THREE.Mesh>()

    // 记录拖拽开始时的位置和方向
    let dragStartPosition = new THREE.Vector3()
    let dragStartDirection = new THREE.Vector3()

    // 渲染炮孔 - 修正y和z的映射
    blastHoles.forEach((hole) => {
      const direction = new THREE.Vector3(
        hole.x2 - hole.x1,
        hole.y2 - hole.y1,  // 使用y差值作为y分量
        hole.z2 - hole.z1   // 使用z差值作为z分量
      )
      const length = direction.length() || 3 // 如果长度为0，使用默认长度
      direction.normalize()

      const cylinderGeometry = new THREE.CylinderGeometry(0.1, 0.1, length, 16)
      const cylinderMaterial = new THREE.MeshPhongMaterial({
        color: 0x6dd3e2,//炮孔颜色
        transparent: true,
        opacity: 0.8,
        specular: 0x111111,
        shininess: 30
      })

      const cylinder = new THREE.Mesh(cylinderGeometry, cylinderMaterial)
      cylinder.position.set(
        hole.x1 + (hole.x2 - hole.x1) / 2,
        hole.y1 + (hole.y2 - hole.y1) / 2,  // 使用y作为y轴
        hole.z1 + (hole.z2 - hole.z1) / 2   // 使用z作为z轴
      )

      // 设置用户数据，存储炮孔ID
      cylinder.userData.holeId = hole.id

      if (length > 0) {
        cylinder.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          direction
        )
      }

      cylinderMap.set(hole.id, cylinder)
      scene.add(cylinder)
    })

    // 鼠标事件处理函数
    const onMouseDown = (event: MouseEvent) => {
      event.preventDefault()
      
      const rect = renderer.domElement.getBoundingClientRect()
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

      raycaster.setFromCamera(mouse, camera)
      const intersects = raycaster.intersectObjects([...cylinderMap.values()])

      if (intersects.length > 0) {
        controls.enabled = false
        isDragging = true
        selectedObject = intersects[0].object as THREE.Mesh
        dragStartPosition.copy(selectedObject.position)

        // 记录初始方向 - 修正y和z的映射
        const holeId = selectedObject.userData.holeId
        const hole = blastHoles.find(h => h.id === holeId)
        if (hole) {
          dragStartDirection.set(
            hole.x2 - hole.x1,
            hole.y2 - hole.y1,  // 使用y差值作为y分量
            hole.z2 - hole.z1   // 使用z差值作为z分量
          ).normalize()
        }

        // 创建一个与相机视线垂直的拖拽平面
        const planeNormal = new THREE.Vector3().copy(camera.position).sub(selectedObject.position).normalize()
        dragPlane.setFromNormalAndCoplanarPoint(planeNormal, selectedObject.position)
        
        // 保存射线与拖拽平面的交点作为拖拽开始点
        raycaster.ray.intersectPlane(dragPlane, intersection)
        dragOffset.copy(selectedObject.position).sub(intersection)
      }
    }

    const onMouseMove = (event: MouseEvent) => {
      event.preventDefault()

      if (isDragging && selectedObject) {
        const rect = renderer.domElement.getBoundingClientRect()
        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

        raycaster.setFromCamera(mouse, camera)
        if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
          // 更新物体位置 - 现在允许在所有三个轴上移动
          const newPosition = intersection.add(dragOffset);
          selectedObject.position.copy(newPosition);
        }
      }
    }

    const onMouseUp = (event: MouseEvent) => {
      event.preventDefault()
      if (isDragging && selectedObject) {
        const holeId = selectedObject.userData.holeId
        const cylinder = cylinderMap.get(holeId)
        if (cylinder) {
          const currentPosition = cylinder.position.clone()
          const cylinderGeometry = cylinder.geometry as THREE.CylinderGeometry
          const halfHeight = (cylinderGeometry as any).parameters?.height / 2 || 1.5

          // 使用记录的初始方向
          dragStartDirection.multiplyScalar(halfHeight)

          // 计算起点和终点，使用原始方向
          const startPoint = currentPosition.clone().sub(dragStartDirection)
          const endPoint = currentPosition.clone().add(dragStartDirection)

          // 在拖拽结束时更新store中的坐标，修正y和z的映射
          useBlastHoleStore.getState().updateHoleWithSource(holeId, {
            x1: Number(startPoint.x.toFixed(2)),
            y1: Number(startPoint.y.toFixed(2)),  // 将3D的y值存储为y1
            z1: Number(startPoint.z.toFixed(2)),  // 将3D的z值存储为z1
            x2: Number(endPoint.x.toFixed(2)),
            y2: Number(endPoint.y.toFixed(2)),    // 将3D的y值存储为y2
            z2: Number(endPoint.z.toFixed(2))     // 将3D的z值存储为z2
          }, '3d-drag')
        }

        isDragging = false
        selectedObject = null
        controls.enabled = true
      }
    }

    // 添加事件监听器
    renderer.domElement.addEventListener('mousedown', onMouseDown)
    renderer.domElement.addEventListener('mousemove', onMouseMove)
    renderer.domElement.addEventListener('mouseup', onMouseUp)
    document.addEventListener('mouseleave', onMouseUp)
    document.addEventListener('mouseout', onMouseUp)

    const shape = new THREE.Shape()

    // 计算圆弧参数的辅助函数
    const calculateArcParams = (x1: number, y1: number, x2: number, y2: number, radius: number) => {
      const dx = x2 - x1
      const dy = y2 - y1
      const distance = Math.sqrt(dx * dx + dy * dy)
      const angle = Math.atan2(dy, dx)
      const centerDistance = Math.sqrt(radius * radius - (distance / 2) * (distance / 2))
      const centerX = x1 + dx / 2 + centerDistance * Math.sin(angle)
      const centerY = y1 + dy / 2 - centerDistance * Math.cos(angle)
      const startAngle = Math.atan2(y1 - centerY, x1 - centerX)
      const endAngle = Math.atan2(y2 - centerY, x2 - centerX)
      return { centerX, centerY, startAngle, endAngle }
    }

    shape.moveTo(tableData[0].x1, tableData[0].y1)

    tableData.forEach((segment) => {
      const { x1, y1, x2, y2, radius } = segment

      if (radius === 0) {
        shape.lineTo(x2, y2)
      } else {
        const arcParams = calculateArcParams(x1, y1, x2, y2, radius)
        const clockwise = x2 > x1
        shape.absarc(
          arcParams.centerX,
          arcParams.centerY,
          radius,
          arcParams.startAngle,
          arcParams.endAngle,
          clockwise
        )
      }
    })

    const extrudeSettings = {
      steps: 2,
      depth: Number(advance) * -1 || -4, 
      bevelEnabled: false,
      bevelThickness: 0,
      bevelSize: 0,
      bevelOffset: 0,
      bevelSegments: 1,
      openEnded: true,
      curveSegments: 12
    }

    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings)
    
    const material = new THREE.MeshPhongMaterial({ 
      color: 0xffffff,
      shininess: 100,
      specular: 0x666666,
      side: THREE.DoubleSide,
      flatShading: false,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    })

    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(0, 0, 0)
    
    const box = new THREE.Box3().setFromObject(mesh)
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    
    mesh.position.sub(center)
    mesh.position.z -= 2
    const maxDim = Math.max(size.x, size.y, size.z)
    const fov = camera.fov * (Math.PI / 180)
    const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2)
    
    camera.position.set(
      cameraDistance * 0.8,   
      cameraDistance * 0.8, 
      cameraDistance * 0.8
    )
    camera.lookAt(0, 0, 0)
    
    controls.target.set(0, 0, 0)
    
    scene.add(mesh)

    const edges = new THREE.EdgesGeometry(geometry, 40)
    const lineMaterial = new THREE.LineBasicMaterial({ 
      color: 0x000000,
      linewidth: 1,
      transparent: true,
      opacity: 0.5
    })
    const wireframe = new THREE.LineSegments(edges, lineMaterial)
    mesh.add(wireframe)

    const updateRendererSize = () => {
      if (!canvasRef.current) return
      const width = canvasRef.current.clientWidth
      const height = canvasRef.current.clientHeight
      renderer.setSize(width, height)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    updateRendererSize()
    canvasRef.current.appendChild(renderer.domElement)
    window.addEventListener('resize', updateRendererSize)

    // 创建动画循环函数
    const animate = () => {
      // 只有在shouldRender为true时才继续请求动画帧
      if (shouldRender) {
        requestAnimationFrame(animate)
        if (!isDragging) {
          controls.update()
        }
        renderer.render(scene, camera)
      }
    }
    
    // 开始动画循环
    animate()

    // 监听store中坐标的变化
    const unsubscribe = useBlastHoleStore.subscribe((state) => {
      // 检查更新是否来自3D场景的拖拽
      const isFromDrag = state.updateSource === '3d-drag'
      if (isFromDrag) {
        return // 如果是从3D场景拖拽触发的更新，则不需要再更新3D场景
      }

      state.blastHoles.forEach(hole => {
        const cylinder = cylinderMap.get(hole.id)
        if (cylinder) {  // 移除isDragging检查，因为现在只在表格输入时才会触发
          // 修正y和z的映射
          const direction = new THREE.Vector3(
            hole.x2 - hole.x1,
            hole.y2 - hole.y1,  // 使用y差值作为y分量
            hole.z2 - hole.z1   // 使用z差值作为z分量
          )
          const length = direction.length() || 3
          direction.normalize()

          // 修正位置计算
          cylinder.position.set(
            hole.x1 + (hole.x2 - hole.x1) / 2,
            hole.y1 + (hole.y2 - hole.y1) / 2,  // 使用y作为y轴
            hole.z1 + (hole.z2 - hole.z1) / 2   // 使用z作为z轴
          )

          if (length > 0) {
            cylinder.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              direction
            )
          }

          const geometry = cylinder.geometry as THREE.CylinderGeometry
          geometry.dispose()
          cylinder.geometry = new THREE.CylinderGeometry(0.1, 0.1, length, 16)
        }
      })
    })

    return () => {
      unsubscribe()
      controls.dispose()
      window.removeEventListener('resize', updateRendererSize)
      renderer.domElement.removeEventListener('mousedown', onMouseDown)
      renderer.domElement.removeEventListener('mousemove', onMouseMove)
      renderer.domElement.removeEventListener('mouseup', onMouseUp)
      document.removeEventListener('mouseleave', onMouseUp)
      document.removeEventListener('mouseout', onMouseUp)
      scene.clear()
      canvasRef.current?.removeChild(renderer.domElement)
      renderer.dispose()
    }
  }, [tableData, blastHoles, shouldRender])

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
          top: '0px',
          left: '0px',
          background: 'rgba(0, 0, 0, 0.7)',
          color: 'white',
          padding: '0px',
          borderRadius: '5px',
          fontFamily: 'monospace'
        }}
      >
      </div>
    </div>
  )
}
