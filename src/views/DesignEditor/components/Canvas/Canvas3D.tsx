import React, { useEffect, useRef, useState, useCallback } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { Line2 } from "three/examples/jsm/lines/Line2"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial"
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry"
import { useModelStore, FileType } from "../../../../store/modelStore"
import eventBus from "../../../../utils/eventBus"
import * as XLSX from "xlsx"
import { createAxesHelperWithLabels } from "~/utils/axesHelper"
import { useSelectionStore } from "~/store/selectionStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useModelCutStore } from "~/store/modelCutStore"

interface Canvas3DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
  isActive?: boolean
}

type DisplayHolesPayload = {
  holes: Array<any>
  color?: number[]
  is3D?: boolean
  highlightIndex?: number | null
}

type HoleRenderItem = {
  seq: number
  cylinderIndex: number
  capIndex: number | null
}

type SurfaceZGridPoint = {
  x: number
  y: number
  z: number
}

type SurfaceZGridIndex = {
  sourceUuid: string
  cellSize: number
  maxSearchRing: number
  buckets: Map<string, SurfaceZGridPoint[]>
}

const isPointInPolygon2D = (point: { x: number; y: number }, polygon: Array<{ x: number; y: number }>) => {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x
    const yi = polygon[i].y
    const xj = polygon[j].x
    const yj = polygon[j].y
    const denominator = (yj - yi) || Number.EPSILON
    const offset = ((xj - xi) * (point.y - yi)) / denominator + xi
    const intersect = ((yi > point.y) !== (yj > point.y)) && point.x < offset
    if (intersect) {
      inside = !inside
    }
  }
  return inside
}

const AXES_OVERLAY_SIZE = 128
const AXES_OVERLAY_MARGIN = 16
const MAX_RENDER_PIXEL_RATIO = 1.5
const INTERACTION_RENDER_PIXEL_RATIO = 1
const CLOSED_LOOP_LINEWIDTH = 3
const CLOSED_LOOP_OPACITY = 0.68
const CLOSED_LOOP_RENDER_ORDER = 980
const HOLE_RENDER_ORDER = 1000
const HOLE_CAP_RENDER_ORDER = 1010
const BLAST_HOLE_COLOR_RGB: [number, number, number] = [37 / 255, 99 / 255, 235 / 255]
const getCurrentModelOpacity = () => {
  const opacityPercent = Number(eventBus.getState("modelOpacity"))
  return Number.isFinite(opacityPercent)
    ? Math.max(0, Math.min(1, opacityPercent / 100))
    : 1
}
const shouldUseModelCutSample = () => {
  const state = useModelCutStore.getState()
  const extension = state.filename?.toLowerCase().split(".").pop() ?? ""
  return state.projectEnabled || (extension !== "" && extension !== "ply")
}
const isModelCutSampleActive = () => {
  const state = useModelCutStore.getState()
  return (
    shouldUseModelCutSample() &&
    state.uploadStatus === "success" &&
    state.cutStatus !== "success" &&
    state.sample.length > 0
  )
}
type SelectionMode = 'rectangle' | 'circle';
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

interface MeshBoundaryLineData {
  points: number[][];
  lines: number[][];
  color: number[];
}

type BlastAreaLoopPoint = {
  id: number
  x: number
  y: number
  z: number
}

type BlastAreaSegmentType = "FREE" | "FREE_FACE" | "VARIABLE" | "PERMANENT"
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
  default_params?: Record<string, unknown>;
  data?: Record<string, unknown>;
}

export default function Canvas3D({ canvasRef = useRef<HTMLDivElement>(null), isActive = true }: Canvas3DProps) {

  const { plyFileUrl, fileType } = useModelStore();
  const setSelectionData = useSelectionStore((state) => state.setSelectionData)
  const clearSelectionData = useSelectionStore((state) => state.clearSelection)
  const setParamValues = useBlastAreaStore((state) => state.setParamValues)
  const modelCutIsSelecting = useModelCutStore((state) => state.isSelecting)
  const modelCutProjectEnabled = useModelCutStore((state) => state.projectEnabled)
  const modelCutUploadStatus = useModelCutStore((state) => state.uploadStatus)
  const modelCutStatus = useModelCutStore((state) => state.cutStatus)
  const modelCutSample = useModelCutStore((state) => state.sample)
  const modelCutSelectedPoints = useModelCutStore((state) => state.selectedPoints)
  const [shouldRender, setShouldRender] = useState(() => {
    return eventBus.getState('shouldRender') || false;
  });
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('rectangle');
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const plyMeshRef = useRef<THREE.Mesh | THREE.Points | null>(null);
  const needsUpdateRef = useRef<boolean>(false);
  const materialRef = useRef<THREE.Material | null>(null);
  const boundaryLinesRef = useRef<THREE.Line[]>([]);
  const meshBoundaryLinesRef = useRef<THREE.LineSegments[]>([]);
  const closedLoopRefs = useRef<Line2[]>([]);
  const closedLoopPointsRef = useRef<THREE.Vector3[]>([]);
  const slopeLinesRef = useRef<Line2[]>([]);
  const coordMarkersRef = useRef<THREE.Mesh[]>([]);
  const holeMarkersRef = useRef<THREE.InstancedMesh[]>([]);
  const holeRenderItemsRef = useRef<HoleRenderItem[]>([]);
  const holeGeometrySignatureRef = useRef<string>("");
  const pendingHoleDisplayDataRef = useRef<DisplayHolesPayload | null>(null);
  const holeSurfaceZCacheRef = useRef<Map<string, number>>(new Map());
  const holeSurfaceZIndexRef = useRef<SurfaceZGridIndex | null>(null);
  const modelCutSampleRef = useRef<THREE.Points | null>(null)
  const modelCutMarkersRef = useRef<Array<THREE.Mesh | THREE.Sprite>>([])
  const modelCutBoundaryRef = useRef<THREE.Line | null>(null)
  const modelCutPointerDownRef = useRef<THREE.Vector2 | null>(null)
  const lastSelectedIndicesRef = useRef<number[]>([]);
  const modelReadyRef = useRef<boolean>(false);
  const axesHelperRef = useRef<THREE.Group | null>(null);
  const axesSceneRef = useRef<THREE.Scene | null>(null);
  const axesCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const axesCameraDistance = 20;
  const axesTempVec = useRef(new THREE.Vector3(0, 0, 1));
  const axesOrigin = useRef(new THREE.Vector3(0, 0, 0));
  const rendererPixelRatioRef = useRef<number>(0);
  const createLabelSprite = useCallback((text: string, color: string, scale = 2) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const sprite = new THREE.Sprite();
      sprite.scale.set(scale, scale, scale);
      return sprite;
    }
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = color;
    ctx.font = '600 180px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 140);
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(scale, scale, scale);
    return sprite;
  }, []);

  const appendCustomAxes = useCallback((helper: THREE.Group) => {
    helper.traverse(obj => {
      if ((obj as THREE.Line).material) {
        const mat = (obj as THREE.Line).material as THREE.Material;
        mat.visible = false;
      }
      if ((obj as THREE.Points).material) {
        const mat = (obj as THREE.Points).material as THREE.Material;
        mat.visible = false;
      }
      if ((obj as THREE.Sprite).material) {
        const mat = (obj as THREE.Sprite).material as THREE.Material;
        mat.visible = false;
      }
    });

    const axisLength = 6;
    const radius = 0.16;
    const segments = 24;
    const axisMaterial = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false });
    const createAxis = (orient: (mesh: THREE.Mesh) => void, position: THREE.Vector3) => {
      const geometry = new THREE.CylinderGeometry(radius, radius, axisLength, segments);
      const mesh = new THREE.Mesh(geometry, axisMaterial.clone());
      orient(mesh);
      mesh.position.copy(position);
      return mesh;
    };

    const axesGroup = new THREE.Group();
    const xAxis = createAxis(mesh => { mesh.rotation.z = -Math.PI / 2; }, new THREE.Vector3(axisLength / 2, 0, 0));
    const yAxis = createAxis(() => undefined, new THREE.Vector3(0, axisLength / 2, 0));
    const zAxis = createAxis(mesh => { mesh.rotation.x = Math.PI / 2; }, new THREE.Vector3(0, 0, axisLength / 2));
    axesGroup.add(xAxis, yAxis, zAxis);

    const labelX = createLabelSprite('X', '#111111', 2);
    labelX.position.set(axisLength + 1.5, 0, 0);
    const labelY = createLabelSprite('Y', '#111111', 2);
    labelY.position.set(0, axisLength + 1.5, 0);
    const labelZ = createLabelSprite('Z', '#111111', 2);
    labelZ.position.set(0, 0, axisLength + 1.5);

    helper.add(axesGroup, labelX, labelY, labelZ);
  }, [createLabelSprite]);
  const slopePointSelectionModeRef = useRef<{
    enabled: boolean;
    currentPointType: 'top' | 'bottom';
    currentPoints: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>;
    callback?: (points: Array<{x: number, y: number, z: number, type: 'top' | 'bottom'}>) => void;
  }>({
    enabled: false,
    currentPointType: 'top',
    currentPoints: []
  });
  const slopePointMarkersRef = useRef<THREE.Mesh[]>([]);
  const slopePointLabelsRef = useRef<THREE.Sprite[]>([]);
  const isSelectingRef = useRef<boolean>(false);
  const selectionStartRef = useRef<THREE.Vector2>(new THREE.Vector2());
  const selectionEndRef = useRef<THREE.Vector2>(new THREE.Vector2());
  const mouseDownTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mouseMoveDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const clearModelCutSample = useCallback(() => {
    const sample = modelCutSampleRef.current
    if (!sample) return
    sceneRef.current?.remove(sample)
    sample.geometry.dispose()
    if (sample.material instanceof THREE.Material) sample.material.dispose()
    modelCutSampleRef.current = null
  }, [])

  const clearModelCutSelectionObjects = useCallback(() => {
    modelCutMarkersRef.current.forEach((object) => {
      sceneRef.current?.remove(object)
      if (object instanceof THREE.Mesh) object.geometry.dispose()
      if (object.material instanceof THREE.Material) {
        if (object.material instanceof THREE.SpriteMaterial) object.material.map?.dispose()
        object.material.dispose()
      }
    })
    modelCutMarkersRef.current = []

    if (modelCutBoundaryRef.current) {
      sceneRef.current?.remove(modelCutBoundaryRef.current)
      modelCutBoundaryRef.current.geometry.dispose()
      if (modelCutBoundaryRef.current.material instanceof THREE.Material) {
        modelCutBoundaryRef.current.material.dispose()
      }
      modelCutBoundaryRef.current = null
    }
  }, [])

  const renderModelCutSelection = useCallback((points: Array<{ x: number; y: number; z: number }>) => {
    clearModelCutSelectionObjects()
    if (!sceneRef.current || points.length === 0) {
      needsUpdateRef.current = true
      return
    }

    const targetObject = modelCutSampleRef.current ?? plyMeshRef.current
    const targetBounds = targetObject ? new THREE.Box3().setFromObject(targetObject) : null
    const targetSize = targetBounds?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(10, 10, 10)
    const maxDimension = Math.max(targetSize.x, targetSize.y, targetSize.z, 1)
    const markerRadius = Math.max(0.02, maxDimension * 0.002)

    points.forEach((point, index) => {
      const geometry = new THREE.SphereGeometry(markerRadius, 18, 18)
      const material = new THREE.MeshBasicMaterial({
        color: index === 0 ? 0x0f766e : 0x14b8a6,
        depthTest: false,
        depthWrite: false,
      })
      const marker = new THREE.Mesh(geometry, material)
      marker.position.set(point.x, point.y, point.z)
      marker.renderOrder = 1300
      sceneRef.current?.add(marker)
      modelCutMarkersRef.current.push(marker)

      const label = createLabelSprite(String(index + 1), "#0f766e", markerRadius * 7)
      label.position.set(point.x, point.y, point.z + markerRadius * 2.8)
      label.renderOrder = 1301
      sceneRef.current?.add(label)
      modelCutMarkersRef.current.push(label)
    })

    if (points.length >= 2) {
      const linePoints = points.map((point) => new THREE.Vector3(point.x, point.y, point.z))
      if (points.length >= 3) linePoints.push(linePoints[0].clone())
      const geometry = new THREE.BufferGeometry().setFromPoints(linePoints)
      const material = new THREE.LineBasicMaterial({
        color: 0x0f766e,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
        depthWrite: false,
      })
      const boundary = new THREE.Line(geometry, material)
      boundary.renderOrder = 1299
      sceneRef.current.add(boundary)
      modelCutBoundaryRef.current = boundary
    }
    needsUpdateRef.current = true
  }, [clearModelCutSelectionObjects, createLabelSprite])

  const restoreOriginalVertexColors = useCallback(() => {
    if (!plyMeshRef.current) return
    const colors = plyMeshRef.current.geometry.getAttribute('color')
    const originalColors = plyMeshRef.current.geometry.userData.originalColors
    if (colors && originalColors) {
      colors.copy(originalColors)
      colors.needsUpdate = true
    }
  }, [isActive])

  const clearSlopeBoundaryLines = useCallback(() => {
    if (!sceneRef.current) return
    boundaryLinesRef.current.forEach((line) => {
      sceneRef.current?.remove(line)
      line.geometry.dispose()
      if (line.material instanceof THREE.Material) {
        line.material.dispose()
      }
    })
    boundaryLinesRef.current = []
    needsUpdateRef.current = true
  }, [isActive])
  useEffect(() => {
    const renderSubscription = eventBus.on('startCanvasRendering', () => {
      setShouldRender(true);
      eventBus.setState('shouldRender', true);
    });

    const stateSubscription = eventBus.on('shouldRenderChanged', (value) => {
      setShouldRender(value);
    });
    const sidebarAnimationEndSub = eventBus.on('sidebarAnimationEnd', () => {

      if (canvasRef.current && rendererRef.current && cameraRef.current) {
        const width = Math.max(1, canvasRef.current.clientWidth);
        const height = Math.max(1, canvasRef.current.clientHeight);
        rendererRef.current.setSize(width, height);
        cameraRef.current.aspect = width / height;
        cameraRef.current.updateProjectionMatrix();
        needsUpdateRef.current = true;
      }
    });

    return () => {
      renderSubscription();
      stateSubscription();
      sidebarAnimationEndSub();
    }
  }, []);

  const disposeAxesOverlay = useCallback(() => {
    if (axesSceneRef.current && axesHelperRef.current) {
      axesSceneRef.current.remove(axesHelperRef.current);
      axesHelperRef.current.traverse((child) => {
        if (child instanceof THREE.Line || child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.Sprite) {
          if ((child as any).geometry) {
            (child as any).geometry.dispose?.();
          }
          const material = (child as any).material as THREE.Material | THREE.Material[] | undefined;
          if (material) {
            if (Array.isArray(material)) {
              material.forEach(m => m.dispose());
            } else {
              material.dispose();
            }
          }
        }
      });
      axesHelperRef.current = null;
    }

    axesSceneRef.current = null;
    axesCameraRef.current = null;
  }, []);

  const initializeAxesOverlay = useCallback(() => {
    if (axesSceneRef.current && axesCameraRef.current && axesHelperRef.current) {
      return;
    }

    const axesScene = new THREE.Scene();
    axesScene.background = null;
    axesSceneRef.current = axesScene;

    const axesCamera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 50);
    axesCamera.position.set(0, 0, 20);
    axesCamera.lookAt(0, 0, 0);
    axesCameraRef.current = axesCamera;

    const helper = createAxesHelperWithLabels(10);
    appendCustomAxes(helper);
    axesHelperRef.current = helper;
    axesScene.add(helper);
    needsUpdateRef.current = true;
  }, [appendCustomAxes]);

  useEffect(() => {
    if (!axesSceneRef.current) {
      initializeAxesOverlay();
    }
  }, [initializeAxesOverlay, shouldRender]);

  const setRendererPixelRatio = useCallback((isInteracting = false) => {
    if (!rendererRef.current) return
    const maxRatio = isInteracting ? INTERACTION_RENDER_PIXEL_RATIO : MAX_RENDER_PIXEL_RATIO
    const nextRatio = Math.min(window.devicePixelRatio || 1, maxRatio)
    if (Math.abs(rendererPixelRatioRef.current - nextRatio) < 0.01) return

    rendererRef.current.setPixelRatio(nextRatio)
    rendererPixelRatioRef.current = nextRatio
    if (canvasRef.current && cameraRef.current) {
      const width = Math.max(1, canvasRef.current.clientWidth)
      const height = Math.max(1, canvasRef.current.clientHeight)
      rendererRef.current.setSize(width, height)
      cameraRef.current.aspect = width / height
      cameraRef.current.updateProjectionMatrix()
    }
  }, [])

  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 2000);
    camera.position.set(5, 5, 2);
    camera.up.set(0, 0, 1);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    });
    const initialPixelRatio = Math.min(window.devicePixelRatio || 1, MAX_RENDER_PIXEL_RATIO);
    renderer.setPixelRatio(initialPixelRatio);
    rendererPixelRatioRef.current = initialPixelRatio;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.setClearColor(0xf5f7fa, 1);
    rendererRef.current = renderer;
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.right = '0';
    renderer.domElement.style.bottom = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    updateRendererSize();
    canvasRef.current.appendChild(renderer.domElement);
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
    mainLight.position.set(3, 8, 5);
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
    fillLight.position.set(-3, 2, 3);
    scene.add(fillLight);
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
    controls.addEventListener('start', () => {
      setRendererPixelRatio(true);
      needsUpdateRef.current = true;
    });
    controls.addEventListener('end', () => {
      setRendererPixelRatio(false);
      needsUpdateRef.current = true;
    });
    controls.addEventListener('change', () => {
      needsUpdateRef.current = true;
    });
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('click', onMouseClick);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', updateRendererSize);
    const resizeObserver = new ResizeObserver(() => updateRendererSize());
    resizeObserver.observe(canvasRef.current);
    startAnimationLoop();
    return () => {
      resizeObserver.disconnect();
    };
  }, [setRendererPixelRatio]);

  const load3DModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;
    holeSurfaceZCacheRef.current.clear()
    holeSurfaceZIndexRef.current = null
    if (plyMeshRef.current) {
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

      plyMeshRef.current = null;
    }

    if (!plyFileUrl) return;

    const loader = new PLYLoader();
    const plyFilePath = plyFileUrl;
    loader.load(plyFilePath, geometry => {

      const vertexCount = geometry.attributes.position.count;
      const colors = new Float32Array(vertexCount * 3);
      const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
      const minY = box.min.y;
      const maxY = box.max.y;
      const heightRange = maxY - minY;
      for (let i = 0; i < vertexCount; i++) {
        const y = geometry.attributes.position.getY(i);
        const normalizedHeight = (y - minY) / heightRange;

        colors[i * 3 + 0] = 0.4 - normalizedHeight * 0.2;
        colors[i * 3 + 1] = 0.6 - normalizedHeight * 0.2;
        colors[i * 3 + 2] = 0.9 - normalizedHeight * 0.1;

      }

      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const material = new THREE.PointsMaterial({
        size: 0.05,
        vertexColors: true,
        transparent: true,
        opacity: getCurrentModelOpacity()

      });
      materialRef.current = material;

      const points = new THREE.Points(geometry, material);

      if (points.material instanceof Array) {
        materialRef.current = points.material[0];
      } else {
        materialRef.current = points.material as THREE.PointsMaterial;
      }

      points.castShadow = false;
      points.receiveShadow = false;
      sceneRef.current?.add(points);
      plyMeshRef.current = points;
      points.visible = !isModelCutSampleActive()
      const boundingBox = new THREE.Box3().setFromObject(points);
      const center = boundingBox.getCenter(new THREE.Vector3());
      const size = boundingBox.getSize(new THREE.Vector3());

      const maxDim = Math.max(size.x, size.y, size.z);
      const fov = cameraRef.current!.fov * (Math.PI / 180);
      const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2);
      cameraRef.current!.position.set(
        center.x + cameraDistance,
        center.y + cameraDistance * 0.5,
        center.z + cameraDistance * 0.3
      );
      cameraRef.current!.lookAt(center);
      controlsRef.current!.target.copy(center);
      needsUpdateRef.current = true;
      modelReadyRef.current = true;
      eventBus.setState('modelLoadStatus', 'complete');
      eventBus.emit('modelLoadComplete');
    }, undefined, err => {
      console.error('加载失败', err);
      eventBus.setState('modelLoadStatus', 'error');
      eventBus.emit('modelLoadError', err);
    });
  }, [plyFileUrl]);
  const loadPLYModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;
    holeSurfaceZCacheRef.current.clear()
    holeSurfaceZIndexRef.current = null
    sessionStorage.removeItem('currentModelFileName')

    if (plyMeshRef.current) {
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

      plyMeshRef.current = null;
    }
    if (!plyFileUrl) return;

    const loader = new PLYLoader();
    const modelFilePath = plyFileUrl;
    loader.load(modelFilePath, geometry => {

      const hasIndices = geometry.index !== null && geometry.index.count > 0;

      const vertexCount = geometry.attributes.position.count;

      const shouldLoadAsPoints = !hasIndices || vertexCount > 1000000;

      if (shouldLoadAsPoints) {

        let processedGeometry = geometry;
        const maxVertices = 500000;

        if (vertexCount > maxVertices) {
          const step = Math.ceil(vertexCount / maxVertices);
          const positions = geometry.attributes.position;
          const colors = geometry.attributes.color;
          const hasColor = colors !== undefined;

          const newVertexCount = Math.floor(vertexCount / step);
          const newPositions = new Float32Array(newVertexCount * 3);
          const newColors = hasColor ? new Float32Array(newVertexCount * 3) : null;
          for (let i = 0, j = 0; i < vertexCount; i += step, j++) {
            newPositions[j * 3] = positions.getX(i);
            newPositions[j * 3 + 1] = positions.getY(i);
            newPositions[j * 3 + 2] = positions.getZ(i);

            if (hasColor && newColors) {
              newColors[j * 3] = colors.getX(i);
              newColors[j * 3 + 1] = colors.getY(i);
              newColors[j * 3 + 2] = colors.getZ(i);
            }
          }
          processedGeometry = new THREE.BufferGeometry();
          processedGeometry.setAttribute('position', new THREE.BufferAttribute(newPositions, 3));
          if (newColors) {
            processedGeometry.setAttribute('color', new THREE.BufferAttribute(newColors, 3));
          }
        }

        const finalVertexCount = processedGeometry.attributes.position.count;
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
        const material = new THREE.PointsMaterial({
          size: pointSize,
          vertexColors: true,
          transparent: true,
          opacity: getCurrentModelOpacity(),
          sizeAttenuation: true
        });

        materialRef.current = material;

        const points = new THREE.Points(processedGeometry, material);
        points.castShadow = false;
        points.receiveShadow = false;
        (points as any).originalGeometry = geometry;
        (points as any).decimationStep = vertexCount > maxVertices ? Math.ceil(vertexCount / maxVertices) : 1;

        sceneRef.current?.add(points);
        plyMeshRef.current = points;
        points.visible = !isModelCutSampleActive()
      } else {

        geometry.computeVertexNormals();
        const material = new THREE.MeshStandardMaterial({
          vertexColors: geometry.attributes.color ? true : false,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: getCurrentModelOpacity(),
          roughness: 0.7,
          metalness: 0.2,
          flatShading: false,
          color: 0xffffff
        });

        materialRef.current = material;
        const mesh = new THREE.Mesh(geometry, material);
        if (mesh.material instanceof Array) {
          materialRef.current = mesh.material[0];
        } else {
          materialRef.current = mesh.material as THREE.MeshStandardMaterial;
        }
        sceneRef.current?.add(mesh);
        plyMeshRef.current = mesh;
        mesh.visible = !isModelCutSampleActive()
      }
      const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current!);
      const center = boundingBox.getCenter(new THREE.Vector3());
      const size = boundingBox.getSize(new THREE.Vector3());

      const maxDim = Math.max(size.x, size.y, size.z);
      const fov = cameraRef.current!.fov * (Math.PI / 180);
      const cameraDistance = Math.abs(maxDim / Math.sin(fov / 2) / 2);
      cameraRef.current!.position.set(
        center.x + cameraDistance,
        center.y + cameraDistance * 0.5,
        center.z + cameraDistance * 0.3
      );
      cameraRef.current!.lookAt(center);
      controlsRef.current!.target.copy(center);
      needsUpdateRef.current = true;
      modelReadyRef.current = true;
      sessionStorage.setItem('currentModelFileName', modelFilePath)
      eventBus.setState('modelLoadStatus', 'complete');
      eventBus.emit('modelLoadComplete');
    }, undefined, err => {
      console.error('加载失败', err);
      eventBus.setState('modelLoadStatus', 'error');
      eventBus.emit('modelLoadError', err);
    });
  }, [plyFileUrl]);
  const loadImage = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current) return;
    holeSurfaceZCacheRef.current.clear()
    holeSurfaceZIndexRef.current = null
    if (plyMeshRef.current) {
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

      plyMeshRef.current = null;
    }

    if (!plyFileUrl) return;

    const textureLoader = new THREE.TextureLoader();

    textureLoader.load(plyFileUrl, (texture) => {

      const imageAspect = texture.image.width / texture.image.height;
      let planeWidth = 10;
      let planeHeight = planeWidth / imageAspect;

      const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: getCurrentModelOpacity(),
      });
      materialRef.current = material;

      const mesh = new THREE.Mesh(geometry, material);
      sceneRef.current?.add(mesh);
      plyMeshRef.current = mesh;
      mesh.visible = !isModelCutSampleActive()
      cameraRef.current!.position.set(0, 0, 15);
      cameraRef.current!.lookAt(0, 0, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
      }
      needsUpdateRef.current = true;
      eventBus.setState('modelLoadStatus', 'complete');
      eventBus.emit('modelLoadComplete');
    }, undefined, (err) => {
      console.error('图像加载失败', err);
      eventBus.setState('modelLoadStatus', 'error');
      eventBus.emit('modelLoadError', err);
    });
  }, [plyFileUrl]);
  const loadContent = useCallback(() => {
    if (!plyFileUrl) {
      eventBus.emit('clearModel');
      return;
    }

    switch (fileType) {
      case FileType.MODEL:

        loadPLYModel();
        break;
      case FileType.POINT_CLOUD:

        load3DModel();
        break;
      case FileType.IMAGE:
        loadImage();
        break;
      default:

        eventBus.emit('clearModel');
    }
  }, [fileType, plyFileUrl, load3DModel, loadPLYModel, loadImage]);
  const updateRendererSize = useCallback(() => {
    if (!canvasRef.current || !rendererRef.current || !cameraRef.current) return;

    const width = Math.max(1, canvasRef.current.clientWidth);
    const height = Math.max(1, canvasRef.current.clientHeight);

    rendererRef.current.setSize(width, height);
    cameraRef.current.aspect = width / height;
    cameraRef.current.updateProjectionMatrix();
    needsUpdateRef.current = true;
  }, []);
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
      lastSelectedIndicesRef.current = [];
      holeSurfaceZCacheRef.current.clear()
      holeSurfaceZIndexRef.current = null
      clearSelectionData();
      sessionStorage.removeItem('currentModelFileName');
      modelReadyRef.current = false;
      needsUpdateRef.current = true;
      materialRef.current = null;
      clearModelCutSample()
      clearModelCutSelectionObjects()
      rendererRef.current?.clear(true, true, true);
    };
    const off = eventBus.on('clearModel', clear);
    return () => { off(); };
  }, [clearModelCutSample, clearModelCutSelectionObjects, clearSelectionData]);

  const renderSceneWithAxes = useCallback(() => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return

    const renderer = rendererRef.current
    const scene = sceneRef.current
    const camera = cameraRef.current
    const width = Math.max(1, canvasRef.current?.clientWidth || renderer.domElement.clientWidth)
    const height = Math.max(1, canvasRef.current?.clientHeight || renderer.domElement.clientHeight)
    const previousAutoClear = renderer.autoClear
    const previousAutoClearColor = renderer.autoClearColor
    const previousAutoClearDepth = renderer.autoClearDepth
    const previousAutoClearStencil = renderer.autoClearStencil

    renderer.autoClear = false
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, width, height)
    renderer.clear(true, true, true)
    renderer.render(scene, camera)

    if (axesSceneRef.current && axesCameraRef.current) {
      const axesCamera = axesCameraRef.current
      const target = controlsRef.current ? controlsRef.current.target : axesOrigin.current
      const tempVec = axesTempVec.current
      tempVec.copy(camera.position).sub(target)
      if (tempVec.lengthSq() === 0) {
        tempVec.set(0, 0, 1)
      }
      tempVec.normalize().multiplyScalar(axesCameraDistance)
      axesCamera.position.copy(tempVec)
      axesCamera.up.copy(camera.up)
      axesCamera.lookAt(0, 0, 0)
      axesCamera.updateProjectionMatrix()

      renderer.clearDepth()
      renderer.autoClearColor = false
      renderer.autoClearDepth = false
      renderer.autoClearStencil = false
      renderer.setScissorTest(true)
      renderer.setViewport(AXES_OVERLAY_MARGIN, AXES_OVERLAY_MARGIN, AXES_OVERLAY_SIZE, AXES_OVERLAY_SIZE)
      renderer.setScissor(AXES_OVERLAY_MARGIN, AXES_OVERLAY_MARGIN, AXES_OVERLAY_SIZE, AXES_OVERLAY_SIZE)
      renderer.render(axesSceneRef.current, axesCamera)
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, width, height)
    }
    renderer.autoClear = previousAutoClear
    renderer.autoClearColor = previousAutoClearColor
    renderer.autoClearDepth = previousAutoClearDepth
    renderer.autoClearStencil = previousAutoClearStencil
  }, [])

  const startAnimationLoop = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;

    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);
      let controlsNeedUpdate = false;
      if (controlsRef.current) {
        controlsNeedUpdate = controlsRef.current.update();
      }
      const shouldRender = needsUpdateRef.current || controlsNeedUpdate;

      if (shouldRender) {
        renderSceneWithAxes();
        needsUpdateRef.current = false;
      }
    };

    animate();
  }, [renderSceneWithAxes]);
  useEffect(() => {
    const unsub = eventBus.on('modelOpacityChanged', (value: number) => {

      const opacity = Math.max(0, Math.min(1, value / 100));
      if (materialRef.current) {

        materialRef.current.transparent = true;
        materialRef.current.opacity = opacity;

        materialRef.current.needsUpdate = true;
      } else if (plyMeshRef.current) {

        const object = plyMeshRef.current;
        if (object instanceof THREE.Points) {
          const mat = object.material as THREE.PointsMaterial;
          mat.transparent = true;
          mat.opacity = opacity;
          mat.needsUpdate = true;
          materialRef.current = mat;
        } else if (object instanceof THREE.Mesh) {
          const mat = object.material as THREE.MeshStandardMaterial;
          mat.transparent = true;
          mat.opacity = opacity;
          mat.needsUpdate = true;
          materialRef.current = mat;
        }
      } else if (!modelCutSampleRef.current) {
        console.warn('[Canvas3D] materialRef和plyMeshRef都为空，无法设置透明度');
      }
      if (modelCutSampleRef.current?.material instanceof THREE.PointsMaterial) {
        modelCutSampleRef.current.material.opacity = opacity
        modelCutSampleRef.current.material.needsUpdate = true
      }
      renderSceneWithAxes();
    });

    return () => {
      unsub();
    };
  }, [renderSceneWithAxes]);
  const generatePLYContent = useCallback((selectedIndices: number[]): string => {
    if (!plyMeshRef.current) return '';
    const originalGeometry = (plyMeshRef.current as any).originalGeometry;
    const geometry = originalGeometry || plyMeshRef.current.geometry;

    const positions = geometry.getAttribute('position');
    const colors = geometry.getAttribute('color');
    const normals = geometry.getAttribute('normal');
    const worldMatrix = plyMeshRef.current.matrixWorld;
    const maxIndex = positions.count - 1;
    const validIndices = selectedIndices.filter(idx => idx >= 0 && idx <= maxIndex);

    if (validIndices.length !== selectedIndices.length) {
      console.warn(`[Canvas3D] 过滤无效索引: ${selectedIndices.length - validIndices.length} 个索引超出范围 [0, ${maxIndex}]`);
    }

    let header = 'ply\nformat ascii 1.0\n';
    header += `element vertex ${validIndices.length}\n`;
    header += 'property float x\nproperty float y\nproperty float z\n';
    if (normals) header += 'property float nx\nproperty float ny\nproperty float nz\n';
    if (colors) header += 'property uchar red\nproperty uchar green\nproperty uchar blue\n';
    header += 'end_header\n';

    let content = '';
    const worldPos = new THREE.Vector3();

    validIndices.forEach((index, idx) => {

      if (index < 0 || index >= positions.count) {
        console.warn(`[Canvas3D] 跳过无效索引: ${index}`);
        return;
      }

      worldPos.fromBufferAttribute(positions, index);
      worldPos.applyMatrix4(worldMatrix);

      if (idx < 4) {
        const localX = positions.getX(index);
        const localY = positions.getY(index);
        const localZ = positions.getZ(index);
      }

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

    const ply = header + content
    return ply;
  }, []);

  const expandSelectionRegion = useCallback((selectedPoints: Array<{ x: number; y: number; z: number }>) => {
    if (!plyMeshRef.current || selectedPoints.length < 4) {
      console.warn('[Canvas3D] expandSelectionRegion 输入不足，跳过', { selectedPoints })
      return 0
    }
    const originalGeometry = (plyMeshRef.current as any).originalGeometry;
    const geometry = originalGeometry || plyMeshRef.current.geometry;
    const positions = geometry.getAttribute('position') as THREE.BufferAttribute | null
    if (!positions) {
      return 0
    }

    const basePoint = new THREE.Vector3(selectedPoints[0].x, selectedPoints[0].y, selectedPoints[0].z)
    const p1 = new THREE.Vector3(selectedPoints[1].x, selectedPoints[1].y, selectedPoints[1].z)
    const p2 = new THREE.Vector3(selectedPoints[2].x, selectedPoints[2].y, selectedPoints[2].z)

    const v1 = new THREE.Vector3().subVectors(p1, basePoint)
    const v2 = new THREE.Vector3().subVectors(p2, basePoint)
    const normal = new THREE.Vector3().crossVectors(v1, v2)
    if (normal.lengthSq() === 0) {
      return 0
    }
    normal.normalize()

    const xAxis = v1.clone().normalize()
    if (xAxis.lengthSq() === 0) {
      return 0
    }

    const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize()
    if (yAxis.lengthSq() === 0) {
      return 0
    }
    const polygon2D = selectedPoints.map((pt) => {
      const vec = new THREE.Vector3(pt.x, pt.y, pt.z).sub(basePoint)
      return { x: vec.dot(xAxis), y: vec.dot(yAxis) }
    })
    const matrixWorld = plyMeshRef.current.matrixWorld
    const worldVertex = new THREE.Vector3()
    const relative = new THREE.Vector3()

    const selectedSet = new Set<number>(lastSelectedIndicesRef.current)
    let added = 0

    for (let i = 0; i < positions.count; i++) {
      if (selectedSet.has(i)) continue
      worldVertex.fromBufferAttribute(positions, i)
      worldVertex.applyMatrix4(matrixWorld)
      relative.copy(worldVertex).sub(basePoint)
      const point2D = {
        x: relative.dot(xAxis),
        y: relative.dot(yAxis),
      }

      if (isPointInPolygon2D(point2D, polygon2D)) {
        selectedSet.add(i)
        lastSelectedIndicesRef.current.push(i)
        added++
      }
    }
    return added
  }, [])
  const projectImportedBoundaryToSurface = useCallback((points: BlastAreaLoopPoint[]) => {
    if (!plyMeshRef.current || !points.length) return points

    const geometry = (plyMeshRef.current as any).originalGeometry || plyMeshRef.current.geometry
    const positions = geometry.getAttribute('position') as THREE.BufferAttribute | null
    if (!positions) return points

    const matrixWorld = plyMeshRef.current.matrixWorld
    const worldVertex = new THREE.Vector3()

    return points.map((point) => {
      let bestZ = Number.isFinite(point.z) ? point.z : 0
      let bestDistanceSq = Infinity

      for (let i = 0; i < positions.count; i++) {
        worldVertex.fromBufferAttribute(positions, i)
        worldVertex.applyMatrix4(matrixWorld)
        const dx = worldVertex.x - point.x
        const dy = worldVertex.y - point.y
        const distanceSq = dx * dx + dy * dy
        if (distanceSq < bestDistanceSq) {
          bestDistanceSq = distanceSq
          bestZ = worldVertex.z
        }
      }

      return {
        ...point,
        z: bestZ,
      }
    })
  }, [])

  const pickModelCutPoint = useCallback((event: MouseEvent) => {
    const cutState = useModelCutStore.getState()
    if (!cutState.isSelecting || !cameraRef.current || !rendererRef.current) return false

    const target = shouldUseModelCutSample() ? modelCutSampleRef.current : plyMeshRef.current
    if (!target) return true

    const rect = rendererRef.current.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    const raycaster = new THREE.Raycaster()
    if (target instanceof THREE.Points) {
      const size = new THREE.Box3().setFromObject(target).getSize(new THREE.Vector3())
      raycaster.params.Points.threshold = Math.max(Math.max(size.x, size.y, size.z) * 0.006, 0.05)
    }
    raycaster.setFromCamera(mouse, cameraRef.current)
    const intersections = raycaster.intersectObject(target, true)
    if (intersections.length === 0) return true

    const point = intersections[0].point
    const previous = cutState.selectedPoints[cutState.selectedPoints.length - 1]
    if (previous) {
      const duplicateDistance = point.distanceTo(new THREE.Vector3(previous.x, previous.y, previous.z))
      if (duplicateDistance < 1e-6) return true
    }
    cutState.addPoint({ x: point.x, y: point.y, z: point.z })
    return true
  }, [])

  const onMouseClick = useCallback((event: MouseEvent) => {

    if (useModelCutStore.getState().isSelecting) {
      const pointerDown = modelCutPointerDownRef.current
      modelCutPointerDownRef.current = null
      if (pointerDown && pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 4) return
      pickModelCutPoint(event)
      return
    }

    if (slopePointSelectionModeRef.current.enabled && plyMeshRef.current && sceneRef.current && cameraRef.current && rendererRef.current) {
      const rect = rendererRef.current.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      const raycaster = new THREE.Raycaster();

      raycaster.params.Points.threshold = 0.5;
      raycaster.setFromCamera(mouse, cameraRef.current);

      let intersectionPoint: THREE.Vector3 | null = null;
      let selectedVertexIndex: number = -1;
      if (plyMeshRef.current instanceof THREE.Mesh) {
        const intersects = raycaster.intersectObject(plyMeshRef.current, true);
        if (intersects.length > 0) {
          intersectionPoint = intersects[0].point.clone();

          const positions = plyMeshRef.current.geometry.getAttribute('position');
          let minDist = Infinity;
          const localPoint = intersectionPoint.clone();
          localPoint.applyMatrix4(new THREE.Matrix4().copy(plyMeshRef.current.matrixWorld).invert());

          for (let i = 0; i < positions.count; i++) {
            const vertex = new THREE.Vector3().fromBufferAttribute(positions, i);
            const dist = vertex.distanceTo(localPoint);
            if (dist < minDist) {
              minDist = dist;
              selectedVertexIndex = i;
            }
          }
        } else {
          console.warn('[Canvas3D] Mesh选点失败：射线未与模型相交');
          alert('未能选中模型上的点，请重试');
          return;
        }
      } else if (plyMeshRef.current instanceof THREE.Points) {

        const originalGeometry = (plyMeshRef.current as any).originalGeometry;
        const decimationStep = (plyMeshRef.current as any).decimationStep || 1;
        const searchGeometry = originalGeometry || plyMeshRef.current.geometry;
        const positions = searchGeometry.attributes.position;
        const originalVertexCount = positions.count;
        const renderPositions = plyMeshRef.current.geometry.getAttribute('position');
        const renderVertexCount = renderPositions.count;

        const baseThreshold = originalVertexCount > 500000 ? 5.0 : 2.0;
        raycaster.params.Points.threshold = baseThreshold;

        const intersects = raycaster.intersectObject(plyMeshRef.current);
        if (intersects.length > 0) {

          const renderIndex = intersects[0].index || -1;
          if (decimationStep > 1 && renderIndex >= 0) {

            const approximateOriginalIndex = renderIndex * decimationStep;
            const searchRange = Math.floor(decimationStep / 2);

            const rayOrigin = raycaster.ray.origin.clone();
            const rayDirection = raycaster.ray.direction.clone();

            let minDistance = Infinity;
            let bestOriginalIndex = approximateOriginalIndex;
            const startIdx = Math.max(0, approximateOriginalIndex - searchRange);
            const endIdx = Math.min(originalVertexCount, approximateOriginalIndex + searchRange);

            for (let i = startIdx; i < endIdx; i++) {
              const vertex = new THREE.Vector3();
              vertex.fromBufferAttribute(positions, i);
              vertex.applyMatrix4(plyMeshRef.current.matrixWorld);
              const vecToPoint = new THREE.Vector3().subVectors(vertex, rayOrigin);
              const projected = vecToPoint.dot(rayDirection);
              const closestPointOnRay = rayOrigin.clone().add(rayDirection.clone().multiplyScalar(projected));
              const distance = vertex.distanceTo(closestPointOnRay);

              if (distance < minDistance) {
                minDistance = distance;
                bestOriginalIndex = i;
              }
            }

            selectedVertexIndex = bestOriginalIndex;
            intersectionPoint = new THREE.Vector3();
            intersectionPoint.fromBufferAttribute(positions, selectedVertexIndex);
            intersectionPoint.applyMatrix4(plyMeshRef.current.matrixWorld);
          } else {

            intersectionPoint = intersects[0].point.clone();
            selectedVertexIndex = renderIndex;
          }
        } else {

          let minDistance = Infinity;
          let closestPoint = new THREE.Vector3();
          let closestIndex = -1;
          const localRay = raycaster.ray.clone();
          const inverseMatrix = new THREE.Matrix4().copy(plyMeshRef.current.matrixWorld).invert();
          localRay.applyMatrix4(inverseMatrix);
          const searchThreshold = originalVertexCount > 1000000 ? 15.0 : 10.0;
          const step = originalVertexCount > 2000000 ? 50 : (originalVertexCount > 1000000 ? 20 : 1);

          const rayOriginLocal = localRay.origin.clone();
          const rayDirectionLocal = localRay.direction.clone();

          for (let i = 0; i < originalVertexCount; i += step) {
            const vertex = new THREE.Vector3();
            vertex.fromBufferAttribute(positions, i);
            const vecToPoint = new THREE.Vector3().subVectors(vertex, rayOriginLocal);
            const projected = vecToPoint.dot(rayDirectionLocal);
            if (projected < -searchThreshold) continue;
            const closestPointOnRay = rayOriginLocal.clone().add(rayDirectionLocal.clone().multiplyScalar(projected));
            const distanceToRay = vertex.distanceTo(closestPointOnRay);

            if (distanceToRay < minDistance && distanceToRay < searchThreshold) {
              minDistance = distanceToRay;
              closestIndex = i;
              closestPoint.fromBufferAttribute(positions, i);
              closestPoint.applyMatrix4(plyMeshRef.current.matrixWorld);
            }
          }

          if (minDistance < Infinity && closestIndex >= 0) {
            intersectionPoint = closestPoint;
            selectedVertexIndex = closestIndex;
          } else {
            console.warn('[Canvas3D] 点云选点失败：未找到合适的顶点，最小距离:', minDistance);
            alert('未能选中点云上的点，请靠近模型点击');
            return;
          }
        }
      }

      if (intersectionPoint && selectedVertexIndex >= 0) {
        const currentCount = slopePointSelectionModeRef.current.currentPoints.length;
        const pointType: 'top' | 'bottom' = slopePointSelectionModeRef.current.currentPointType;

        const point = {
          x: intersectionPoint.x,
          y: intersectionPoint.y,
          z: intersectionPoint.z,
          type: pointType
        };
        slopePointSelectionModeRef.current.currentPoints.push(point);
        if (!lastSelectedIndicesRef.current.includes(selectedVertexIndex)) {
          lastSelectedIndicesRef.current.push(selectedVertexIndex);
        } else {
        }
        if (plyMeshRef.current) {
          const decimationStep = (plyMeshRef.current as any).decimationStep || 1;
          const renderIndex = decimationStep > 1 ? Math.floor(selectedVertexIndex / decimationStep) : selectedVertexIndex;

          const colors = plyMeshRef.current.geometry.getAttribute('color');
          const maxRenderIndex = plyMeshRef.current.geometry.attributes.position.count - 1;

          if (colors && renderIndex >= 0 && renderIndex <= maxRenderIndex) {
            if (!plyMeshRef.current.geometry.userData.originalColors) {
              plyMeshRef.current.geometry.userData.originalColors = colors.clone();
            }

            colors.setXYZ(renderIndex, 1.0, 0.0, 0.0);
            colors.needsUpdate = true;
          } else {
            console.warn('[Canvas3D] 无法标记顶点颜色 - 渲染索引越界:', renderIndex, '最大索引:', maxRenderIndex);
          }
        }
          const markerColor = pointType === 'top' ? 0x0000ff : 0xff0000;

          const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current);
          const modelSize = boundingBox.getSize(new THREE.Vector3());
          const maxDimension = Math.max(modelSize.x, modelSize.y, modelSize.z);
          let markerRadius = maxDimension * 0.0008;
          if (maxDimension > 1000) {
            markerRadius = maxDimension * 0.0003;
          } else if (maxDimension > 100) {
            markerRadius = maxDimension * 0.0005;
          } else if (maxDimension < 10) {
            markerRadius = maxDimension * 0.002;
          }
          markerRadius = Math.max(0.01, markerRadius);

          const markerGeometry = new THREE.SphereGeometry(markerRadius, 16, 16);
          const markerMaterial = new THREE.MeshBasicMaterial({ color: markerColor });
          const marker = new THREE.Mesh(markerGeometry, markerMaterial);
          marker.position.copy(intersectionPoint);
          sceneRef.current.add(marker);
          slopePointMarkersRef.current.push(marker);
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d')!;
          canvas.width = 128;
          canvas.height = 64;
          context.fillStyle = 'white';
          context.fillRect(0, 0, 128, 64);
          context.fillStyle = pointType === 'top' ? '#0000ff' : '#ff0000';
          context.font = 'Bold 24px Arial';
          context.textAlign = 'center';

          const sameTypePoints = slopePointSelectionModeRef.current.currentPoints.filter(p => p.type === pointType);
          const pointIndex = sameTypePoints.length;
          const labelText = pointType === 'top' ? `坡顶${pointIndex}` : `坡脚${pointIndex}`;
          context.fillText(labelText, 64, 40);

          const texture = new THREE.CanvasTexture(canvas);
          const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
          const sprite = new THREE.Sprite(spriteMaterial);
          sprite.position.copy(intersectionPoint);
          sprite.position.y += 0.3;
          sprite.scale.set(0.4, 0.2, 1);
          sceneRef.current.add(sprite);
          slopePointLabelsRef.current.push(sprite);

          needsUpdateRef.current = true;
          const pointsCopy = slopePointSelectionModeRef.current.currentPoints.map((p, idx) => {
            const pointCopy = {
              x: p.x,
              y: p.y,
              z: p.z,
              type: p.type
            };
            return pointCopy;
          });

          const plyContent = generatePLYContent(lastSelectedIndicesRef.current);
          setSelectionData({
            points: pointsCopy,
            vertexIndices: [...lastSelectedIndicesRef.current],
            plyContent,
          });
      }

      return;
    }
  }, [pickModelCutPoint]);
  const onMouseDown = useCallback((event: MouseEvent) => {
    if (!rendererRef.current) return;
    if (useModelCutStore.getState().isSelecting) {
      modelCutPointerDownRef.current = new THREE.Vector2(event.clientX, event.clientY)
      return
    }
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
  const onMouseMove = useCallback((event: MouseEvent) => {
    if (!isSelectingRef.current || !rendererRef.current) return;

    const rect = rendererRef.current.domElement.getBoundingClientRect();
    selectionEndRef.current.set(
      event.clientX - rect.left,
      event.clientY - rect.top
    );

    needsUpdateRef.current = true;
  }, []);
  const onMouseUp = useCallback(() => {
    if (!isSelectingRef.current) return;

    isSelectingRef.current = false;

    if (selectionMode === 'rectangle') {
    } else if (selectionMode === 'circle') {
    }

    needsUpdateRef.current = true;
  }, [selectionMode]);
  const markPointByCoordinates = useCallback((points: Array<{x: number, y: number, z?: number}>) => {
    if (!plyMeshRef.current || !sceneRef.current) {
      console.warn('[Canvas3D] markPointByCoordinates: plyMeshRef或sceneRef为空');
      return;
    }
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
    if (!positions) {
      console.warn('[Canvas3D] markPointByCoordinates: 无法获取position属性');
      return;
    }

    points.forEach((point, pointIdx) => {

      if (point.x === 0 && point.y === 0 && (point.z === 0 || point.z === undefined)) {
        console.warn(`[Canvas3D] 警告：第${pointIdx + 1}个点的坐标为(0,0,0)，可能无效`);
      }
      const inputPoint = new THREE.Vector3(
        point.x,
        point.y,
        point.z !== undefined ? point.z : 0
      );

      const markerGeometry = new THREE.SphereGeometry(0.03, 16, 16);
      const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
      const marker = new THREE.Mesh(markerGeometry, markerMaterial);
      marker.position.copy(inputPoint);
      sceneRef.current?.add(marker);
      coordMarkersRef.current.push(marker);
      let minDistance = Infinity;
      let closestIndex = -1;
      const localPoint = inputPoint.clone();
      if (plyMeshRef.current) {
        const inverseMatrix = new THREE.Matrix4().copy(plyMeshRef.current.matrixWorld).invert();
        localPoint.applyMatrix4(inverseMatrix);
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

        const closestVertex = new THREE.Vector3().fromBufferAttribute(positions, closestIndex);
        const worldVertex = closestVertex.clone();
        if (plyMeshRef.current) {
          worldVertex.applyMatrix4(plyMeshRef.current.matrixWorld);
        }
        lastSelectedIndicesRef.current.push(closestIndex);
      } else {
        console.warn(`[Canvas3D] 未找到最近的顶点，输入点:`, inputPoint);
      }
    });

    needsUpdateRef.current = true;
  }, []);
  const displaySlopeBoundaryLines = useCallback((_boundaryData: BoundaryLineData[]) => {
    clearSlopeBoundaryLines()
    needsUpdateRef.current = true
  }, [clearSlopeBoundaryLines])
  const generateBoundaryLines = useCallback(async () => {
    const selectionState = useSelectionStore.getState()
    const sourceIndices =
      selectionState.vertexIndices.length > 0 ? selectionState.vertexIndices : lastSelectedIndicesRef.current
    const sourcePlyContent =
      selectionState.vertexIndices.length > 0 && selectionState.plyContent
        ? selectionState.plyContent
        : null
    if (!plyMeshRef.current || sourceIndices.length === 0) {
      console.warn('[Canvas3D] 没有选中的区域可供生成边界线');
      return;
    }

    try {
      let plyContent = sourcePlyContent
      if (!plyContent) {
      if (!plyMeshRef.current) {
        console.error('[Canvas3D] plyMeshRef.current为空，无法生成PLY内容');
        return;
      }

      const positions = plyMeshRef.current.geometry.getAttribute('position');
      const maxIndex = positions.count - 1;
        const invalidIndices = sourceIndices.filter(idx => idx < 0 || idx > maxIndex);
      if (invalidIndices.length > 0) {
        console.error('[Canvas3D] 发现无效的顶点索引:', invalidIndices, '最大索引:', maxIndex);
      }
        plyContent = generatePLYContent(sourceIndices);
      } else {
      }
      const lines = plyContent.split('\n');
      const dataLines = lines.filter(line => line.trim() && !line.startsWith('ply') && !line.startsWith('format') && !line.startsWith('element') && !line.startsWith('property') && !line.startsWith('end_header'));

      const zeroCoords = dataLines.filter(line => {
        const coords = line.trim().split(/\s+/);
        if (coords.length >= 3) {
          const x = parseFloat(coords[0]);
          const y = parseFloat(coords[1]);
          const z = parseFloat(coords[2]);
          return x === 0 && y === 0 && z === 0;
        }
        return false;
      });
      if (zeroCoords.length > 0) {
        console.warn('[Canvas3D] 警告：发现', zeroCoords.length, '行全为0的坐标！');
      }
      const blob = new Blob([plyContent], { type: 'text/plain' });
      const formData = new FormData();
      formData.append('ply_file', blob, 'selected_region.ply');
      formData.append('generate_type', 'boundary');

      const { getFlaskApiUrl } = await import('~/utils/apiConfig');
      const apiUrl = getFlaskApiUrl('/process_slope_ply');
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('[Canvas3D] 响应错误，错误内容:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }

      const data: BackendResponse = await response.json();

      if (data.success) {
        const backendParamValues =
          data.default_params ??
          (data.data && typeof data.data === 'object' && !Array.isArray(data.data) ? data.data : null)

        if (backendParamValues) {
          setParamValues(backendParamValues)
          if (
            backendParamValues.holeSpacing === undefined &&
            backendParamValues.hole_spacing === undefined
          ) {
            console.warn('[Canvas3D] 后端 default_params 未返回孔距字段 holeSpacing/hole_spacing')
          }
          if (
            backendParamValues.rowSpacing === undefined &&
            backendParamValues.row_spacing === undefined
          ) {
            console.warn('[Canvas3D] 后端 default_params 未返回排距字段 rowSpacing/row_spacing')
          }
        } else {
          console.warn('[Canvas3D] 后端未返回 default_params，孔距/排距无法写入前端展示')
        }

        if (data.slope_boundary_lines && data.slope_boundary_lines.length > 0) {
          displaySlopeBoundaryLines(data.slope_boundary_lines);

          eventBus.emit('displayBoundaryLines', data.slope_boundary_lines);

          if (data.result_info) {
          }
        } else {
          console.warn('[Canvas3D] 后端返回成功，但slope_boundary_lines为空或长度为0');
          clearSlopeBoundaryLines();
          eventBus.emit('displayBoundaryLines', []);
          console.warn('[Canvas3D] 完整响应数据:', JSON.stringify(data, null, 2));
        }
      } else {
        console.error('[Canvas3D] 边界线生成失败:', data.error);
        console.error('[Canvas3D] 完整响应数据:', JSON.stringify(data, null, 2));
      }
    } catch (error) {
      console.error('生成边界线时出错:', error);
    }
  }, [clearSlopeBoundaryLines, displaySlopeBoundaryLines, generatePLYContent, setParamValues]);

const clearClosedLoop = useCallback(() => {
  if (!sceneRef.current) return
  closedLoopRefs.current.forEach((line) => {
    sceneRef.current?.remove(line)
    line.geometry.dispose()
    const material = line.material as LineMaterial | undefined
    if (material) material.dispose()
  })
  closedLoopRefs.current = []
  closedLoopPointsRef.current = []
  needsUpdateRef.current = true
}, [])

const drawClosedLoopSegments = useCallback((
  loopPoints: THREE.Vector3[],
  segmentTypes: BlastAreaSegmentType[] = []
) => {
  if (!sceneRef.current || loopPoints.length < 2) return

  const segmentTypeColorMap: Record<BlastAreaSegmentType, number> = {
    FREE: 0x22c55e,
    FREE_FACE: 0x22c55e,
    VARIABLE: 0x3b82f6,
    PERMANENT: 0xef4444,
  }

  const size = new THREE.Vector2()
  if (rendererRef.current) {
    rendererRef.current.getSize(size)
  } else {
    size.set(window.innerWidth, window.innerHeight)
  }

  for (let i = 0; i < loopPoints.length - 1; i += 1) {
    const p1 = loopPoints[i]
    const p2 = loopPoints[i + 1]
    const segType = segmentTypes[i] || "VARIABLE"
    const segGeometry = new LineGeometry()
    segGeometry.setPositions([p1.x, p1.y, p1.z, p2.x, p2.y, p2.z])
    const segMaterial = new LineMaterial({
      color: segmentTypeColorMap[segType],
      linewidth: CLOSED_LOOP_LINEWIDTH,
      resolution: size,
      dashed: true,
      dashSize: 14,
      gapSize: 7,
      transparent: true,
      opacity: CLOSED_LOOP_OPACITY,
      depthTest: false,
      depthWrite: false,
    })
    const segLine = new Line2(segGeometry, segMaterial)
    segLine.computeLineDistances()
    segLine.renderOrder = CLOSED_LOOP_RENDER_ORDER
    sceneRef.current.add(segLine)
    closedLoopRefs.current.push(segLine)
  }

  needsUpdateRef.current = true
}, [])

const setClosedLoopVisible = useCallback((visible: boolean) => {
  closedLoopRefs.current.forEach((line) => {
    line.visible = visible
  })
  needsUpdateRef.current = true
}, [])
const clearSlopeLines = useCallback(() => {
  if (!sceneRef.current) return;
  slopeLinesRef.current.forEach((line) => {
    sceneRef.current?.remove(line);
    line.geometry.dispose();
    if (line.material instanceof LineMaterial) {
      line.material.dispose();
    }
  });
  slopeLinesRef.current = [];
  needsUpdateRef.current = true;
}, []);
const drawSlopeLines = useCallback((data: {
  topPoints: Array<{x: number, y: number, z: number}>,
  bottomPoints: Array<{x: number, y: number, z: number}>
}) => {
  if (!sceneRef.current || !rendererRef.current) {
    console.warn('[Canvas3D] drawSlopeLines: sceneRef或rendererRef为空');
    return;
  }
  clearSlopeLines();

  const { topPoints, bottomPoints } = data;
  const size = new THREE.Vector2();
  rendererRef.current.getSize(size);
  if (topPoints.length >= 2) {
    const topPositions: number[] = [];
    topPoints.forEach(p => {
      topPositions.push(p.x, p.y, p.z);
    });

    const topGeometry = new LineGeometry();
    topGeometry.setPositions(topPositions);

    const topMaterial = new LineMaterial({
      color: 0x16a34a,
      linewidth: 4,
      resolution: size,
      dashed: false
    });

    const topLine = new Line2(topGeometry, topMaterial);
    topLine.computeLineDistances();
    sceneRef.current.add(topLine);
    slopeLinesRef.current.push(topLine);
  } else if (topPoints.length === 1) {
  }
  if (bottomPoints.length >= 2) {
    const bottomPositions: number[] = [];
    bottomPoints.forEach(p => {
      bottomPositions.push(p.x, p.y, p.z);
    });

    const bottomGeometry = new LineGeometry();
    bottomGeometry.setPositions(bottomPositions);

    const bottomMaterial = new LineMaterial({
      color: 0xff6600,
      linewidth: 4,
      resolution: size,
      dashed: false
    });

    const bottomLine = new Line2(bottomGeometry, bottomMaterial);
    bottomLine.computeLineDistances();
    sceneRef.current.add(bottomLine);
    slopeLinesRef.current.push(bottomLine);
  } else if (bottomPoints.length === 1) {
  }

  needsUpdateRef.current = true;
}, [clearSlopeLines]);

const clearMeshBoundaryLines = useCallback(() => {
  if (!sceneRef.current) return;
  meshBoundaryLinesRef.current.forEach((line) => {
      sceneRef.current?.remove(line);
      line.geometry.dispose();
      if (line.material instanceof THREE.Material) {
        line.material.dispose();
      }
    });
  meshBoundaryLinesRef.current = [];
  needsUpdateRef.current = true;
}, [])

const displayMeshBoundaryLines = useCallback((meshBoundaryData: MeshBoundaryLineData[]) => {
  if (!sceneRef.current) {
    console.warn('[Canvas3D] 显示网格边界线失败：sceneRef为空');
    return;
  }

  clearMeshBoundaryLines();

  meshBoundaryData.forEach((boundary, index) => {
    if (!boundary.points?.length || !boundary.lines?.length) {
      console.warn('[Canvas3D] mesh boundary 数据不足，跳过', index);
      return;
    }

        const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(boundary.points.length * 3);

    boundary.points.forEach((point, idx) => {
      positions[idx * 3] = point[0];
      positions[idx * 3 + 1] = point[1];
      positions[idx * 3 + 2] = point[2];
    });

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const indices = new Uint32Array(boundary.lines.length * 2);
    boundary.lines.forEach((line, idx) => {
      indices[idx * 2] = line[0];
      indices[idx * 2 + 1] = line[1];
    });
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));

        const material = new THREE.LineBasicMaterial({
      color: new THREE.Color(boundary.color[0], boundary.color[1], boundary.color[2]),
      linewidth: 2,
          transparent: true,
      opacity: 0.9,
    });

    const lineSegments = new THREE.LineSegments(geometry, material);
    sceneRef.current.add(lineSegments);
    meshBoundaryLinesRef.current.push(lineSegments);
  });

  needsUpdateRef.current = true;
}, [clearMeshBoundaryLines])

const generateMeshBoundaryLines = useCallback(async () => {
  const selectionState = useSelectionStore.getState()
  const sourceIndices =
    selectionState.vertexIndices.length > 0 ? selectionState.vertexIndices : lastSelectedIndicesRef.current
  const sourcePlyContent =
    selectionState.vertexIndices.length > 0 && selectionState.plyContent
      ? selectionState.plyContent
      : null
  if (!plyMeshRef.current || sourceIndices.length === 0) {
    console.warn('[Canvas3D] 没有选中的区域可供生成网格边界线')
    return
  }

  try {
    let plyContent = sourcePlyContent
    if (!plyContent) {
      plyContent = generatePLYContent(sourceIndices)
      } else {
    }

    const blob = new Blob([plyContent], { type: 'text/plain' })
    const formData = new FormData()
    formData.append('ply_file', blob, 'selected_region.ply')
    formData.append('generate_type', 'mesh_boundary')

    const { getFlaskApiUrl } = await import('~/utils/apiConfig')
    const apiUrl = getFlaskApiUrl('/process_slope_ply')
    const response = await fetch(apiUrl, {
      method: 'POST',
      body: formData,
    })
    if (!response.ok) {
      const errorText = await response.text()
      console.error('[Canvas3D] mesh boundary 响应错误:', errorText)
      throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`)
    }

    const data: BackendResponse = await response.json()
    if (data.success && data.mesh_boundary_lines?.length) {
      displayMeshBoundaryLines(data.mesh_boundary_lines)
    } else if (data.success) {
      console.warn('[Canvas3D] mesh boundary 返回成功但无数据')
      clearMeshBoundaryLines()
    } else {
      console.error('[Canvas3D] mesh boundary 生成失败:', data.error)
    }
  } catch (error) {
    console.error('生成网格边界线时出错:', error)
  } finally {
  }
}, [clearMeshBoundaryLines, displayMeshBoundaryLines, generatePLYContent])
  const displayHoles = useCallback((data: { holes: Array<any>, color?: number[], is3D?: boolean, highlightIndex?: number | null }) => {
    if (!isActive) {
      pendingHoleDisplayDataRef.current = data
      return
    }

    if (!sceneRef.current) {
      pendingHoleDisplayDataRef.current = data
      console.warn('[Canvas3D] displayHoles: sceneRef为空')
      return
    }

    const incomingHoles = data.holes || []
    const incomingColor = data.color ?? BLAST_HOLE_COLOR_RGB
    const incomingHighlightIndex = data.highlightIndex ?? null
    const getHoleSeq = (hole: any, index: number) => {
      const seq = typeof hole === 'object' && hole !== null ? Number(hole.seq ?? hole.index) : NaN
      return Number.isFinite(seq) ? seq : index + 1
    }
    const pointSignature = (point: any) => {
      if (!point) return ""
      if (Array.isArray(point)) {
        return `${Number(point[0] ?? 0).toFixed(3)},${Number(point[1] ?? 0).toFixed(3)},${Number(point[2] ?? 0).toFixed(3)}`
      }
      if (typeof point === 'object') {
        return `${Number(point.x ?? point[0] ?? 0).toFixed(3)},${Number(point.y ?? point[1] ?? 0).toFixed(3)},${Number(point.z ?? point[2] ?? 0).toFixed(3)}`
      }
      return ""
    }
    const geometrySignature = incomingHoles.map((hole, index) => {
      const seq = getHoleSeq(hole, index)
      if (Array.isArray(hole)) return `${seq}:${pointSignature(hole)}`
      if (typeof hole === 'object' && hole !== null) {
        return `${seq}:${pointSignature(hole.collar ?? hole)}:${pointSignature(hole.bottom)}`
      }
      return `${seq}:invalid`
    }).join("|")

    if (
      incomingHoles.length > 0 &&
      geometrySignature === holeGeometrySignatureRef.current &&
      holeRenderItemsRef.current.length > 0
    ) {
      const normalColor = new THREE.Color(incomingColor[0], incomingColor[1], incomingColor[2])
      const highlightColor = new THREE.Color(1, 0, 0)
      const cylinders = holeMarkersRef.current[0]
      const caps = holeMarkersRef.current[1]
      holeRenderItemsRef.current.forEach((item) => {
        const isHighlighted = incomingHighlightIndex !== null && item.seq === incomingHighlightIndex
        if (cylinders && item.cylinderIndex < cylinders.count) {
          cylinders.setColorAt(item.cylinderIndex, isHighlighted ? highlightColor : normalColor)
        }
        if (caps && item.capIndex !== null && item.capIndex < caps.count) {
          caps.setColorAt(item.capIndex, isHighlighted ? highlightColor : normalColor)
        }
      })
      if (cylinders?.instanceColor) cylinders.instanceColor.needsUpdate = true
      if (caps?.instanceColor) caps.instanceColor.needsUpdate = true
      needsUpdateRef.current = true
      return
    }

    holeMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    holeMarkersRef.current = []
    holeRenderItemsRef.current = []

    const { holes, color = BLAST_HOLE_COLOR_RGB, is3D = false, highlightIndex = null } = data
    if (!holes || holes.length === 0) {
      holeGeometrySignatureRef.current = ""
      holeRenderItemsRef.current = []
      return
    }

    let defaultZ = 0
    let modelPositions: THREE.BufferAttribute | null = null
    const modelWorldMatrix = new THREE.Matrix4()
    let modelSourceUuid = ""
    if (plyMeshRef.current) {
      const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current)
      const geometry = ((plyMeshRef.current as any).originalGeometry || plyMeshRef.current.geometry) as THREE.BufferGeometry
      modelPositions = geometry.getAttribute('position') as THREE.BufferAttribute | null
      modelWorldMatrix.copy(plyMeshRef.current.matrixWorld)
      modelSourceUuid = plyMeshRef.current.uuid
      defaultZ = boundingBox.max.z + 0.1
    }
    const holeColor = new THREE.Color(color[0], color[1], color[2])
    const highlightColor = new THREE.Color(1, 0, 0)
    const tempVertex = new THREE.Vector3()
    const yAxis = new THREE.Vector3(0, 1, 0)

    const toFiniteNumber = (value: unknown, fallback = 0) => {
      const numeric = Number(value)
      return Number.isFinite(numeric) ? numeric : fallback
    }

    const normalizePoint = (point: any, fallback?: THREE.Vector3) => {
      if (!point) return fallback?.clone() ?? null
      if (Array.isArray(point)) {
        return new THREE.Vector3(
          toFiniteNumber(point[0], fallback?.x ?? 0),
          toFiniteNumber(point[1], fallback?.y ?? 0),
          toFiniteNumber(point[2], fallback?.z ?? defaultZ)
        )
      }
      if (typeof point === 'object') {
        return new THREE.Vector3(
          toFiniteNumber(point.x ?? point[0], fallback?.x ?? 0),
          toFiniteNumber(point.y ?? point[1], fallback?.y ?? 0),
          toFiniteNumber(point.z ?? point[2], fallback?.z ?? defaultZ)
        )
      }
      return fallback?.clone() ?? null
    }

    const getSurfaceZIndex = () => {
      if (!modelPositions || !plyMeshRef.current) return null
      const cached = holeSurfaceZIndexRef.current
      if (cached && cached.sourceUuid === modelSourceUuid) return cached

      const boundingBox = new THREE.Box3().setFromObject(plyMeshRef.current)
      const size = boundingBox.getSize(new THREE.Vector3())
      const cellSize = Math.max(Math.max(size.x, size.y, 1) / 160, 0.5)
      const buckets = new Map<string, SurfaceZGridPoint[]>()

      for (let i = 0; i < modelPositions.count; i++) {
        tempVertex.fromBufferAttribute(modelPositions, i)
        tempVertex.applyMatrix4(modelWorldMatrix)
        const cellX = Math.floor(tempVertex.x / cellSize)
        const cellY = Math.floor(tempVertex.y / cellSize)
        const key = `${cellX},${cellY}`
        const bucket = buckets.get(key)
        const point = { x: tempVertex.x, y: tempVertex.y, z: tempVertex.z }
        if (bucket) {
          bucket.push(point)
        } else {
          buckets.set(key, [point])
        }
      }

      const index: SurfaceZGridIndex = {
        sourceUuid: modelSourceUuid,
        cellSize,
        maxSearchRing: 10,
        buckets,
      }
      holeSurfaceZIndexRef.current = index
      return index
    }

    const findNearestModelZ = (x: number, y: number, fallbackZ: number) => {
      if (!is3D || !modelPositions) return fallbackZ
      const cacheKey = `${x.toFixed(3)},${y.toFixed(3)}`
      const cached = holeSurfaceZCacheRef.current.get(cacheKey)
      if (cached !== undefined) return cached

      const surfaceIndex = getSurfaceZIndex()
      let bestZ = fallbackZ
      let bestDistanceSq = Infinity

      if (surfaceIndex) {
        const baseCellX = Math.floor(x / surfaceIndex.cellSize)
        const baseCellY = Math.floor(y / surfaceIndex.cellSize)

        for (let ring = 0; ring <= surfaceIndex.maxSearchRing; ring++) {
          for (let dxCell = -ring; dxCell <= ring; dxCell++) {
            for (let dyCell = -ring; dyCell <= ring; dyCell++) {
              if (Math.max(Math.abs(dxCell), Math.abs(dyCell)) !== ring) continue
              const bucket = surfaceIndex.buckets.get(`${baseCellX + dxCell},${baseCellY + dyCell}`)
              if (!bucket) continue

              for (const point of bucket) {
                const dx = point.x - x
                const dy = point.y - y
                const distanceSq = dx * dx + dy * dy
                if (distanceSq < bestDistanceSq) {
                  bestDistanceSq = distanceSq
                  bestZ = point.z
                }
              }
            }
          }

          if (bestDistanceSq < Infinity && ring >= 1) {
            break
          }
        }
      }

      if (bestDistanceSq === Infinity) {
        for (let i = 0; i < modelPositions.count; i++) {
          tempVertex.fromBufferAttribute(modelPositions, i)
          tempVertex.applyMatrix4(modelWorldMatrix)
          const dx = tempVertex.x - x
          const dy = tempVertex.y - y
          const distanceSq = dx * dx + dy * dy
          if (distanceSq < bestDistanceSq) {
            bestDistanceSq = distanceSq
            bestZ = tempVertex.z
          }
        }
      }
      holeSurfaceZCacheRef.current.set(cacheKey, bestZ)
      return bestZ
    }

    const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 18)
    const capGeometry = new THREE.CylinderGeometry(1, 1, 1, 18)
    const holeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
    const capMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
    const cylinderTransforms: Array<{ matrix: THREE.Matrix4; color: THREE.Color }> = []
    const capTransforms: Array<{ matrix: THREE.Matrix4; color: THREE.Color }> = []
    const nextRenderItems: HoleRenderItem[] = []
    const tempMatrix = new THREE.Matrix4()
    const tempPosition = new THREE.Vector3()
    const tempQuaternion = new THREE.Quaternion()
    const tempScale = new THREE.Vector3()

    holes.forEach((hole, index) => {
      let x: number, y: number, z: number
      let collar: THREE.Vector3 | null = null
      let bottom: THREE.Vector3 | null = null
      if (Array.isArray(hole)) {

        x = toFiniteNumber(hole[0])
        y = toFiniteNumber(hole[1])
        z = hole.length > 2 ? toFiniteNumber(hole[2], defaultZ) : defaultZ
      } else if (typeof hole === 'object' && hole !== null) {

        x = toFiniteNumber(hole.x ?? hole[0])
        y = toFiniteNumber(hole.y ?? hole[1])
        z = toFiniteNumber(hole.z ?? hole[2], defaultZ)
        collar = normalizePoint(hole.collar, new THREE.Vector3(x, y, z))
        bottom = normalizePoint(hole.bottom, collar ?? new THREE.Vector3(x, y, z))
      } else {
        console.warn(`[Canvas3D] 炮孔 ${index} 格式无效:`, hole)
        return
      }
      const holeSeq = getHoleSeq(hole, index)
      const isHighlighted = highlightIndex !== null && holeSeq === highlightIndex
      const instanceColor = isHighlighted ? highlightColor : holeColor
      if (collar && bottom && collar.distanceTo(bottom) > 0.001) {
        const originalVector = bottom.clone().sub(collar)
        const surfaceZ = findNearestModelZ(collar.x, collar.y, collar.z)
        const adjustedCollar = new THREE.Vector3(collar.x, collar.y, surfaceZ + 0.08)
        const adjustedBottom = adjustedCollar.clone().add(originalVector)
        const direction = adjustedBottom.clone().sub(adjustedCollar)
        const length = direction.length()
        if (length <= 0.001) return

        const radius = 0.11
        const cylinderIndex = cylinderTransforms.length
        const capIndex = capTransforms.length
        tempPosition.copy(adjustedCollar).add(adjustedBottom).multiplyScalar(0.5)
        tempQuaternion.setFromUnitVectors(yAxis, direction.normalize())
        tempScale.set(radius, length, radius)
        tempMatrix.compose(tempPosition, tempQuaternion, tempScale)
        cylinderTransforms.push({
          matrix: tempMatrix.clone(),
          color: instanceColor.clone(),
        })

        const directionUnit = direction.clone().normalize()
        const capHeight = Math.max(radius * 0.9, 0.08)
        tempPosition.copy(adjustedCollar).addScaledVector(directionUnit, -capHeight * 0.5)
        tempQuaternion.setFromUnitVectors(yAxis, directionUnit)
        tempScale.set(radius * 1.65, capHeight, radius * 1.65)
        tempMatrix.compose(tempPosition, tempQuaternion, tempScale)
        capTransforms.push({
          matrix: tempMatrix.clone(),
          color: instanceColor.clone(),
        })
        nextRenderItems.push({ seq: holeSeq, cylinderIndex, capIndex })
        return
      }
      const radius = 0.1
      const height = 0.2
      const cylinderIndex = cylinderTransforms.length
      tempPosition.set(x, y, z)
      tempQuaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
      tempScale.set(radius, height, radius)
      tempMatrix.compose(tempPosition, tempQuaternion, tempScale)
      cylinderTransforms.push({
        matrix: tempMatrix.clone(),
        color: instanceColor.clone(),
      })
      nextRenderItems.push({ seq: holeSeq, cylinderIndex, capIndex: null })
    })

    if (cylinderTransforms.length > 0) {
      const cylinders = new THREE.InstancedMesh(cylinderGeometry, holeMaterial, cylinderTransforms.length)
      cylinders.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      cylinders.frustumCulled = false
      cylinders.renderOrder = HOLE_RENDER_ORDER
      cylinderTransforms.forEach((item, index) => {
        cylinders.setMatrixAt(index, item.matrix)
        cylinders.setColorAt(index, item.color)
      })
      if (cylinders.instanceColor) {
        cylinders.instanceColor.needsUpdate = true
      }
      cylinders.instanceMatrix.needsUpdate = true
      cylinders.computeBoundingSphere()
      sceneRef.current?.add(cylinders)
      holeMarkersRef.current.push(cylinders)
    } else {
      cylinderGeometry.dispose()
      holeMaterial.dispose()
    }

    if (capTransforms.length > 0) {
      const caps = new THREE.InstancedMesh(capGeometry, capMaterial, capTransforms.length)
      caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      caps.frustumCulled = false
      caps.renderOrder = HOLE_CAP_RENDER_ORDER
      capTransforms.forEach((item, index) => {
        caps.setMatrixAt(index, item.matrix)
        caps.setColorAt(index, item.color)
      })
      if (caps.instanceColor) {
        caps.instanceColor.needsUpdate = true
      }
      caps.instanceMatrix.needsUpdate = true
      caps.computeBoundingSphere()
      sceneRef.current?.add(caps)
      holeMarkersRef.current.push(caps)
    } else {
      capGeometry.dispose()
      capMaterial.dispose()
    }

    holeRenderItemsRef.current = nextRenderItems
    holeGeometrySignatureRef.current = geometrySignature
    needsUpdateRef.current = true
  }, [isActive])

  useEffect(() => {
    if (!isActive || !pendingHoleDisplayDataRef.current) return
    const pending = pendingHoleDisplayDataRef.current
    pendingHoleDisplayDataRef.current = null
    displayHoles(pending)
  }, [displayHoles, isActive])

  const clearAllSceneArtifacts = useCallback(() => {
    slopePointMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    slopePointMarkersRef.current = []

    slopePointLabelsRef.current.forEach((label) => {
      sceneRef.current?.remove(label)
      if (label.material instanceof THREE.Material) {
        label.material.dispose()
      }
    })
    slopePointLabelsRef.current = []

    coordMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    coordMarkersRef.current = []
    holeMarkersRef.current.forEach((marker) => {
      sceneRef.current?.remove(marker)
      marker.geometry.dispose()
      if (marker.material instanceof THREE.Material) {
        marker.material.dispose()
      }
    })
    holeMarkersRef.current = []
    holeRenderItemsRef.current = []
    holeGeometrySignatureRef.current = ""
    pendingHoleDisplayDataRef.current = null
    clearSlopeBoundaryLines()
    clearMeshBoundaryLines()
    clearClosedLoop()
    clearSlopeLines()

    lastSelectedIndicesRef.current = []
    slopePointSelectionModeRef.current.currentPoints = []
    slopePointSelectionModeRef.current.enabled = false

    if (slopePointSelectionModeRef.current.callback) {
      try {
        slopePointSelectionModeRef.current.callback([])
      } catch (error) {
        console.warn('[Canvas3D] 清除时调用选点回调出错:', error)
      }
    }
    slopePointSelectionModeRef.current.callback = undefined

    restoreOriginalVertexColors()
    clearSelectionData()
    useSelectionStore.getState().clearSelection()
    eventBus.emit('displayBoundaryLines', [])
    eventBus.emit('markCoordinatePoints', [])

    needsUpdateRef.current = true
  }, [clearClosedLoop, clearMeshBoundaryLines, clearSelectionData, clearSlopeLines, clearSlopeBoundaryLines, restoreOriginalVertexColors])
  useEffect(() => {

    const markPointsSub = eventBus.on('markCoordinatePoints', (points: Array<{x: number, y: number, z?: number}>) => {
      markPointByCoordinates(points);
    });

    const generateBoundarySub = eventBus.on('generateBoundaryLines', generateBoundaryLines);
    const generateMeshBoundarySub = eventBus.on('generateMeshBoundaryLines', generateMeshBoundaryLines);
    const clearAllSub = eventBus.on('clearAllSceneArtifacts', () => {
      useModelCutStore.getState().setSelecting(false)
      useModelCutStore.getState().clearPoints()
      clearAllSceneArtifacts()
    })
    const drawSlopeLinesSub = eventBus.on('drawSlopeLines', (data: {
      topPoints: Array<{x: number, y: number, z: number}>,
      bottomPoints: Array<{x: number, y: number, z: number}>
    }) => {
      drawSlopeLines(data);
    });
    const expandAndGeneratePLYSub = eventBus.on('expandSelectionAndGeneratePLY', (callback: (result: { success: boolean; plyContent: string; vertexCount: number; error?: string }) => void) => {
      const selectionState = useSelectionStore.getState();
      const selectedPoints = selectionState.points;

      if (!plyMeshRef.current) {
        callback({ success: false, plyContent: '', vertexCount: 0, error: '模型未加载' });
        return;
      }

      if (selectedPoints.length < 3) {
        callback({ success: false, plyContent: '', vertexCount: 0, error: '至少需要3个选点才能形成选区' });
        return;
      }

      try {

        const points3D = selectedPoints.map(p => ({ x: p.x, y: p.y, z: p.z }));
        if (points3D.length >= 4) {
          const addedCount = expandSelectionRegion(points3D);
        }
        if (lastSelectedIndicesRef.current.length < 10) {
          console.warn('[Canvas3D] 扩展后顶点数较少，可能影响后端处理质量');
        }
        const plyContent = generatePLYContent(lastSelectedIndicesRef.current);

        setSelectionData({
          points: selectedPoints,
          vertexIndices: [...lastSelectedIndicesRef.current],
          plyContent,
        });

        callback({
          success: true,
          plyContent,
          vertexCount: lastSelectedIndicesRef.current.length
        });
      } catch (error) {
        console.error('[Canvas3D] 扩展选区失败:', error);
        callback({
          success: false,
          plyContent: '',
          vertexCount: 0,
          error: error instanceof Error ? error.message : '未知错误'
        });
      }
    });
    const displayBoundaryLinesSub = eventBus.on('displayBoundaryLines', (boundaryData: BoundaryLineData[]) => {
      if (boundaryData && boundaryData.length > 0) {
        displaySlopeBoundaryLines(boundaryData);
      } else {
        clearSlopeBoundaryLines();
      }
    });
    const displayMeshBoundaryLinesSub = eventBus.on('displayMeshBoundaryLines', (meshBoundaryData: MeshBoundaryLineData[]) => {
      if (meshBoundaryData && meshBoundaryData.length > 0) {
        displayMeshBoundaryLines(meshBoundaryData);
      } else {
        clearMeshBoundaryLines();
      }
    });
    const createBlastAreaClosedLoopSub = eventBus.on('createBlastAreaClosedLoop', (data: {
      slopeTopPoints: Array<{id: number, x: number, y: number, z: number}>,
      upperBoundaryPoints: Array<{id: number, x: number, y: number, z: number}>,
      loopPoints?: BlastAreaLoopPoint[],
      segmentTypes?: Array<"FREE" | "FREE_FACE" | "VARIABLE" | "PERMANENT">,
      projectToSurface?: boolean
      selectionProjection?: "xy"
    }) => {
      if (!sceneRef.current) {
        console.warn('[Canvas3D] sceneRef为空，无法创建闭环');
        return;
      }

      const { slopeTopPoints, upperBoundaryPoints } = data;
      const importedLoopPoints =
        data.loopPoints && data.loopPoints.length >= 3
          ? (data.projectToSurface
              ? projectImportedBoundaryToSurface(data.loopPoints)
              : data.loopPoints)
          : null

      if (importedLoopPoints) {
        const loopPoints = importedLoopPoints.map(
          (point) => new THREE.Vector3(point.x, point.y, Number.isFinite(point.z) ? point.z : 0)
        )
        const first = loopPoints[0]
        const last = loopPoints[loopPoints.length - 1]
        if (!first.equals(last)) {
          loopPoints.push(first.clone())
        }

        if (loopPoints.length < 4) {
          console.warn("[Canvas3D] imported loop points are insufficient")
          return
        }

        clearClosedLoop()
        restoreOriginalVertexColors()
        closedLoopPointsRef.current = loopPoints.map((point) => point.clone())
        drawClosedLoopSegments(loopPoints, data.segmentTypes || [])
        needsUpdateRef.current = true
        return
      }

      if (!slopeTopPoints || slopeTopPoints.length === 0) {
        console.warn('[Canvas3D] 没有坡顶点数据，无法创建闭环');
        return;
      }

      if (!upperBoundaryPoints || upperBoundaryPoints.length === 0) {
        console.warn('[Canvas3D] 没有上边界线数据，无法创建闭环');
        return;
      }
      clearClosedLoop();
      restoreOriginalVertexColors();
      const sortedTopPoints = [...slopeTopPoints].sort((a, b) => (a.id || 0) - (b.id || 0));

      const sortedUpperPoints = [...upperBoundaryPoints].sort((a, b) => (a.id || 0) - (b.id || 0));
      const loopPoints: THREE.Vector3[] = [];
      sortedTopPoints.forEach(point => {
        loopPoints.push(new THREE.Vector3(point.x, point.y, point.z));
      });
      if (sortedUpperPoints.length > 0) {
        loopPoints.push(new THREE.Vector3(sortedUpperPoints[0].x, sortedUpperPoints[0].y, sortedUpperPoints[0].z));
      }
      for (let i = 1; i < sortedUpperPoints.length; i++) {
        const point = sortedUpperPoints[i];
        loopPoints.push(new THREE.Vector3(point.x, point.y, point.z));
      }
      if (sortedTopPoints.length > 0) {
        loopPoints.push(new THREE.Vector3(sortedTopPoints[0].x, sortedTopPoints[0].y, sortedTopPoints[0].z));
      }
      const segmentTypeColorMap: Record<"FREE" | "FREE_FACE" | "VARIABLE" | "PERMANENT", number> = {
        FREE: 0x22c55e,
        FREE_FACE: 0x22c55e,
        VARIABLE: 0x3b82f6,
        PERMANENT: 0xef4444
      }
      const incomingSegmentTypes = data.segmentTypes || []
      const size = new THREE.Vector2();
      if (rendererRef.current) {
        rendererRef.current.getSize(size);
      } else {
        size.set(window.innerWidth, window.innerHeight);
      }

      for (let i = 0; i < loopPoints.length - 1; i++) {
        const p1 = loopPoints[i]
        const p2 = loopPoints[i + 1]
        const segType = incomingSegmentTypes[i] || "FREE_FACE"
        const segColor = segmentTypeColorMap[segType]

        const segGeometry = new LineGeometry()
        segGeometry.setPositions([p1.x, p1.y, p1.z, p2.x, p2.y, p2.z])
        const segMaterial = new LineMaterial({
          color: segColor,
          linewidth: CLOSED_LOOP_LINEWIDTH,
          resolution: size,
          dashed: true,
          dashSize: 14,
          gapSize: 7,
          transparent: true,
          opacity: CLOSED_LOOP_OPACITY,
          depthTest: false,
          depthWrite: false,
        })
        const segLine = new Line2(segGeometry, segMaterial)
        segLine.computeLineDistances()
        segLine.renderOrder = CLOSED_LOOP_RENDER_ORDER
        sceneRef.current.add(segLine)
        closedLoopRefs.current.push(segLine)
      }
      closedLoopPointsRef.current = loopPoints.map((p) => p.clone())
      if (plyMeshRef.current && plyMeshRef.current.geometry) {
        const positions = plyMeshRef.current.geometry.getAttribute('position');
        const colors = plyMeshRef.current.geometry.getAttribute('color');

        if (positions && colors) {

          if (!plyMeshRef.current.geometry.userData.originalColors) {
            plyMeshRef.current.geometry.userData.originalColors = colors.clone();
          }

          const matrixWorld = plyMeshRef.current.matrixWorld.clone();
          if (loopPoints.length >= 3) {
            const basePoint = loopPoints[0].clone();
            const v1 = new THREE.Vector3().subVectors(loopPoints[1], basePoint);
            const v2 = new THREE.Vector3().subVectors(loopPoints[2], basePoint);
            const normal = new THREE.Vector3().crossVectors(v1, v2);

            if (normal.lengthSq() > 0) {
              normal.normalize();
              const xAxis = v1.clone().normalize();
              const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize();
              const polygon2D = loopPoints.map(pt => {
                const vec = new THREE.Vector3().subVectors(pt, basePoint);
                return { x: vec.dot(xAxis), y: vec.dot(yAxis) };
              });
              const worldVertex = new THREE.Vector3();
              const relative = new THREE.Vector3();
              const batchSize = 20000;
              let cursor = 0;

              const paintChunk = () => {
                const end = Math.min(cursor + batchSize, positions.count);
                for (let i = cursor; i < end; i++) {
                  worldVertex.fromBufferAttribute(positions, i);
                  worldVertex.applyMatrix4(matrixWorld);
                  relative.subVectors(worldVertex, basePoint);
                  const point2D = {
                    x: relative.dot(xAxis),
                    y: relative.dot(yAxis)
                  };
                  if (isPointInPolygon2D(point2D, polygon2D)) {
                    colors.setXYZ(i, 1.0, 1.0, 0.0);
                  }
                }
                cursor = end;
                if (cursor < positions.count) {
                  requestAnimationFrame(paintChunk);
                  return;
                }
                colors.needsUpdate = true;
                needsUpdateRef.current = true;
              };

              paintChunk();
            }
          }
        }
      }

      needsUpdateRef.current = true;
    });

    const updateBlastAreaClosedLoopSegmentTypesSub = eventBus.on("updateBlastAreaClosedLoopSegmentTypes", (data: {
      segmentTypes?: BlastAreaSegmentType[]
    }) => {
      if (!sceneRef.current || closedLoopPointsRef.current.length < 2) return

      const segTypes = data.segmentTypes || []
      const points = closedLoopPointsRef.current.map((p) => p.clone())
      clearClosedLoop()
      closedLoopPointsRef.current = points
      drawClosedLoopSegments(points, segTypes)
    })

    const setBlastAreaClosedLoopVisibleSub = eventBus.on("setBlastAreaClosedLoopVisible", (visible: boolean) => {
      setClosedLoopVisible(Boolean(visible))
    })
    const enableSlopePointSelectionSub = eventBus.on('enableSlopePointSelection', (pointType?: 'top' | 'bottom', callback?: () => void) => {

      slopePointSelectionModeRef.current.enabled = true;
      slopePointSelectionModeRef.current.currentPoints = [];
      slopePointSelectionModeRef.current.currentPointType = pointType || 'top';
      slopePointSelectionModeRef.current.callback = callback;

      slopePointMarkersRef.current.forEach(marker => {
        sceneRef.current?.remove(marker);
        marker.geometry.dispose();
        if (marker.material instanceof THREE.Material) {
          marker.material.dispose();
        }
      });
      slopePointMarkersRef.current = [];
      slopePointLabelsRef.current.forEach(label => {
        sceneRef.current?.remove(label);
        label.material.dispose();
      });
      slopePointLabelsRef.current = [];
      lastSelectedIndicesRef.current = [];

      restoreOriginalVertexColors();
    });
    const updateSlopePointSelectionTypeSub = eventBus.on('updateSlopePointSelectionType', (pointType: 'top' | 'bottom') => {
      slopePointSelectionModeRef.current.currentPointType = pointType;
    });
    const disableSlopePointSelectionSub = eventBus.on('disableSlopePointSelection', () => {
      slopePointSelectionModeRef.current.enabled = false;
    });
    const displayHolesSub = eventBus.on('displayHoles', (data: { holes: Array<any>, color?: number[], is3D?: boolean, highlightIndex?: number | null }) => {
      displayHoles(data);
    });

    return () => {
      markPointsSub();
      generateBoundarySub();
      generateMeshBoundarySub();
      clearAllSub();
      drawSlopeLinesSub();
      expandAndGeneratePLYSub();
      displayBoundaryLinesSub();
      displayMeshBoundaryLinesSub();
      createBlastAreaClosedLoopSub();
      updateBlastAreaClosedLoopSegmentTypesSub();
      setBlastAreaClosedLoopVisibleSub();
      enableSlopePointSelectionSub();
      updateSlopePointSelectionTypeSub();
      disableSlopePointSelectionSub();
      displayHolesSub();
    };
  }, [clearAllSceneArtifacts, clearClosedLoop, clearMeshBoundaryLines, clearSlopeLines, clearSlopeBoundaryLines, displayHoles, displayMeshBoundaryLines, displaySlopeBoundaryLines, drawSlopeLines, expandSelectionRegion, generateBoundaryLines, generateMeshBoundaryLines, generatePLYContent, markPointByCoordinates, restoreOriginalVertexColors, setClosedLoopVisible, setSelectionData]);
  useEffect(() => {
    if (!shouldRender || !canvasRef.current) return;

    initThreeJS();

    return () => {
      disposeAxesOverlay();
    };
  }, [shouldRender, initThreeJS, disposeAxesOverlay]);
  useEffect(() => {
    if (!shouldRender || !sceneRef.current) return

    clearModelCutSample()
    const showModelCutSample =
      shouldUseModelCutSample() &&
      modelCutUploadStatus === "success" &&
      modelCutStatus !== "success" &&
      modelCutSample.length > 0

    if (plyMeshRef.current) plyMeshRef.current.visible = !showModelCutSample
    if (!showModelCutSample) {
      needsUpdateRef.current = true
      return
    }

    const positions = new Float32Array(modelCutSample.length * 3)
    modelCutSample.forEach((point, index) => {
      positions[index * 3] = point.x
      positions[index * 3 + 1] = point.y
      positions[index * 3 + 2] = point.z
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    geometry.computeBoundingBox()
    const bounds = geometry.boundingBox ?? new THREE.Box3().setFromBufferAttribute(geometry.getAttribute("position") as THREE.BufferAttribute)
    const size = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())
    const maxDimension = Math.max(size.x, size.y, size.z, 1)
    const material = new THREE.PointsMaterial({
      color: 0x64748b,
      size: Math.max(maxDimension / 650, 0.03),
      sizeAttenuation: true,
      transparent: true,
      opacity: getCurrentModelOpacity(),
    })
    const sampleObject = new THREE.Points(geometry, material)
    sampleObject.renderOrder = 1100
    sceneRef.current.add(sampleObject)
    modelCutSampleRef.current = sampleObject

    if (cameraRef.current && controlsRef.current) {
      const fov = cameraRef.current.fov * (Math.PI / 180)
      const distance = Math.max(maxDimension / Math.sin(fov / 2) / 2, 1)
      cameraRef.current.position.set(
        center.x + distance,
        center.y + distance * 0.55,
        center.z + distance * 0.35
      )
      cameraRef.current.lookAt(center)
      controlsRef.current.target.copy(center)
      controlsRef.current.update()
    }
    needsUpdateRef.current = true

    return () => {
      clearModelCutSample()
      if (plyMeshRef.current) plyMeshRef.current.visible = true
    }
  }, [
    shouldRender,
    modelCutProjectEnabled,
    modelCutUploadStatus,
    modelCutStatus,
    modelCutSample,
    clearModelCutSample,
  ])
  useEffect(() => {
    if (!shouldRender || !sceneRef.current) return
    renderModelCutSelection(modelCutSelectedPoints)
    return () => clearModelCutSelectionObjects()
  }, [
    shouldRender,
    modelCutSelectedPoints,
    renderModelCutSelection,
    clearModelCutSelectionObjects,
  ])
  useEffect(() => {
    if (!rendererRef.current) return
    rendererRef.current.domElement.style.cursor = modelCutIsSelecting ? "crosshair" : "grab"
    if (modelCutIsSelecting) slopePointSelectionModeRef.current.enabled = false
  }, [modelCutIsSelecting, shouldRender])
  useEffect(() => {
    if (shouldRender && sceneRef.current) {
      loadContent();
    }
  }, [plyFileUrl, fileType, shouldRender, loadContent]);
  useEffect(() => {
    if (!canvasRef.current || !rendererRef.current) return;

    const checkVisibility = () => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const isVisible = rect && rect.width > 0 && rect.height > 0;

      if (isVisible && plyMeshRef.current && sceneRef.current && cameraRef.current) {

        updateRendererSize();
        needsUpdateRef.current = true;
        requestAnimationFrame(() => {
          renderSceneWithAxes();
        });
      }
    };
    const observer = new MutationObserver(checkVisibility);
    if (canvasRef.current.parentElement) {
      observer.observe(canvasRef.current.parentElement, {
        attributes: true,
        attributeFilter: ['style']
      });
    }
    const resizeObserver = new ResizeObserver(checkVisibility);
    resizeObserver.observe(canvasRef.current);
    setTimeout(checkVisibility, 100);

    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, [renderSceneWithAxes, updateRendererSize]);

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
      {}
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
