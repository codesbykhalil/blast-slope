import React, { useEffect, useRef, useState, useCallback, useMemo } from "react"
import * as THREE from "three"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Effects, GizmoHelper, OrbitControls, OrthographicCamera, PerspectiveCamera } from "@react-three/drei"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader"
import { Line2 } from "three/examples/jsm/lines/Line2"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial"
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry"
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2"
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry"
import { useModelStore, FileType } from "../../../../store/modelStore"
import eventBus from "../../../../utils/eventBus"
import * as XLSX from "xlsx"
import { useSelectionStore } from "~/store/selectionStore"
import { DEFAULT_BENCH_HEIGHT_METERS, useBlastAreaStore } from "~/store/blastAreaStore"
import { useModelCutStore } from "~/store/modelCutStore"
import type { ModelCutOutline } from "~/utils/modelCutClient"

interface Canvas3DProps {
  canvasRef?: React.RefObject<HTMLDivElement>
  isActive?: boolean
}

type TerrainDisplayMode = "source" | "elevation" | "slope"
type ProjectionMode = "perspective" | "orthographic"
type StandardView = "isometric" | "top" | "front" | "side"
type PointSizePreset = "fine" | "balanced" | "dense"

type ViewRequest = {
  id: number
  view: StandardView
}

type ScaleBarState = {
  label: string
  width: number
}

type TerrainLoadDetails = {
  format: "PLY"
  representation: "mesh" | "points"
  vertexCount: number
  renderedVertexCount: number
  faceCount: number
  hasFaces: boolean
  hasVertexColors: boolean
  hasNormals: boolean
  bounds: { min: [number, number, number]; max: [number, number, number] }
}

interface Canvas3DSceneProps {
  isActive?: boolean
  displayMode: TerrainDisplayMode
  projectionMode: ProjectionMode
  pointSizePreset: PointSizePreset
  viewRequest: ViewRequest
  onScaleBarChange: React.Dispatch<React.SetStateAction<ScaleBarState>>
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

const MAX_RENDER_PIXEL_RATIO = 2
const INTERACTION_RENDER_PIXEL_RATIO = 1
const CLOSED_LOOP_LINEWIDTH = 3
const CLOSED_LOOP_OPACITY = 0.68
const CLOSED_LOOP_RENDER_ORDER = 980
const HOLE_RENDER_ORDER = 1000
const HOLE_CAP_RENDER_ORDER = 1010
const BLAST_HOLE_COLOR_RGB: [number, number, number] = [99 / 255, 102 / 255, 241 / 255]
const GIZMO_AXIS_LENGTH = 1.6
const GIZMO_LABEL_OFFSET = 1.85
const GIZMO_AXIS_COLORS = ["#dc2626", "#16a34a", "#2563eb"] as const
const TERRAIN_SOURCE_COLORS = "terrainSourceColors"
const TERRAIN_ELEVATION_COLORS = "terrainElevationColors"
const TERRAIN_SLOPE_COLORS = "terrainSlopeColors"

const POINT_SIZE_MULTIPLIERS: Record<PointSizePreset, number> = {
  fine: 0.7,
  balanced: 1,
  dense: 1.45,
}

const sampleColorRamp = (
  value: number,
  low: THREE.Color,
  middle: THREE.Color,
  high: THREE.Color,
  target: THREE.Color
) => {
  const normalized = THREE.MathUtils.clamp(value, 0, 1)
  if (normalized <= 0.5) {
    return target.copy(low).lerp(middle, normalized * 2)
  }
  return target.copy(middle).lerp(high, (normalized - 0.5) * 2)
}

const createElevationColors = (geometry: THREE.BufferGeometry) => {
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute
  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox
  const minZ = bounds?.min.z ?? 0
  const rangeZ = Math.max((bounds?.max.z ?? minZ + 1) - minZ, Number.EPSILON)
  const colors = new Float32Array(positions.count * 3)
  const low = new THREE.Color("#315f53")
  const middle = new THREE.Color("#87945a")
  const high = new THREE.Color("#c8b98d")
  const color = new THREE.Color()

  for (let index = 0; index < positions.count; index += 1) {
    sampleColorRamp((positions.getZ(index) - minZ) / rangeZ, low, middle, high, color)
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b
  }
  return new THREE.BufferAttribute(colors, 3)
}

const createSlopeColors = (
  geometry: THREE.BufferGeometry,
  fallback: THREE.BufferAttribute
) => {
  const normals = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined
  if (!normals || normals.count !== fallback.count) return fallback.clone()

  const colors = new Float32Array(normals.count * 3)
  const low = new THREE.Color("#3f7f5f")
  const middle = new THREE.Color("#d1a64a")
  const high = new THREE.Color("#b9473f")
  const color = new THREE.Color()

  for (let index = 0; index < normals.count; index += 1) {
    const steepness = 1 - THREE.MathUtils.clamp(Math.abs(normals.getZ(index)), 0, 1)
    sampleColorRamp(steepness, low, middle, high, color)
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b
  }
  return new THREE.BufferAttribute(colors, 3)
}

const createNeutralSourceColors = (geometry: THREE.BufferGeometry) => {
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute
  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox
  const minZ = bounds?.min.z ?? 0
  const rangeZ = Math.max((bounds?.max.z ?? minZ + 1) - minZ, Number.EPSILON)
  const colors = new Float32Array(positions.count * 3)
  const low = new THREE.Color("#74776d")
  const high = new THREE.Color("#aaa79a")
  const color = new THREE.Color()

  for (let index = 0; index < positions.count; index += 1) {
    const normalizedHeight = (positions.getZ(index) - minZ) / rangeZ
    color.copy(low).lerp(high, normalizedHeight * 0.35 + 0.25)
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b
  }

  return new THREE.BufferAttribute(colors, 3)
}

const prepareTerrainColors = (geometry: THREE.BufferGeometry) => {
  const sourceColors = geometry.getAttribute("color") as THREE.BufferAttribute | undefined
  const elevationColors = createElevationColors(geometry)
  geometry.userData[TERRAIN_SOURCE_COLORS] = sourceColors?.clone() ?? createNeutralSourceColors(geometry)
  geometry.userData.hasSourceVertexColors = Boolean(sourceColors)
  geometry.userData[TERRAIN_ELEVATION_COLORS] = elevationColors
  geometry.userData[TERRAIN_SLOPE_COLORS] = createSlopeColors(geometry, elevationColors)
}

let softPointTexture: THREE.CanvasTexture | null = null

const getSoftPointTexture = () => {
  if (softPointTexture) return softPointTexture
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext("2d")
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, "rgba(255,255,255,1)")
    gradient.addColorStop(0.68, "rgba(255,255,255,0.96)")
    gradient.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
  }
  softPointTexture = new THREE.CanvasTexture(canvas)
  softPointTexture.colorSpace = THREE.SRGBColorSpace
  return softPointTexture
}

const getAdaptivePointSize = (geometry: THREE.BufferGeometry) => {
  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox
  if (!bounds) return 0.05
  const size = bounds.getSize(new THREE.Vector3())
  const diagonal = Math.max(size.length(), Number.EPSILON)
  const pointCount = Math.max(geometry.getAttribute("position").count, 1)
  const estimatedSpacing = diagonal / Math.sqrt(pointCount)
  return THREE.MathUtils.clamp(estimatedSpacing * 0.9, diagonal / 5000, diagonal / 180)
}

const createTerrainPointsMaterial = (
  geometry: THREE.BufferGeometry,
  opacity: number,
  preset: PointSizePreset
) => {
  const basePointSize = getAdaptivePointSize(geometry)
  geometry.userData.basePointSize = basePointSize
  return new THREE.PointsMaterial({
    size: basePointSize * POINT_SIZE_MULTIPLIERS[preset],
    map: getSoftPointTexture(),
    alphaTest: 0.04,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: opacity >= 1,
    sizeAttenuation: true,
  })
}

const createSpatiallySampledGeometry = (geometry: THREE.BufferGeometry, maxVertices: number) => {
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute
  if (positions.count <= maxVertices) {
    return { geometry, originalIndices: null as Uint32Array | null }
  }

  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox!
  const size = bounds.getSize(new THREE.Vector3())
  const horizontalArea = Math.max(size.x * size.y, Math.max(size.x, size.y, 1) ** 2 * 0.01)
  let cellSize = Math.max(Math.sqrt(horizontalArea / maxVertices), Number.EPSILON)
  let sampledIndices: number[] = []

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const occupiedCells = new Map<string, number>()
    for (let index = 0; index < positions.count; index += 1) {
      const x = Math.floor((positions.getX(index) - bounds.min.x) / cellSize)
      const y = Math.floor((positions.getY(index) - bounds.min.y) / cellSize)
      const z = Math.floor((positions.getZ(index) - bounds.min.z) / cellSize)
      const key = `${x}:${y}:${z}`
      if (!occupiedCells.has(key)) occupiedCells.set(key, index)
    }
    sampledIndices = Array.from(occupiedCells.values())
    if (sampledIndices.length <= maxVertices) break
    cellSize *= Math.sqrt(sampledIndices.length / maxVertices) * 1.05
  }

  if (sampledIndices.length > maxVertices) {
    const stride = sampledIndices.length / maxVertices
    sampledIndices = Array.from({ length: maxVertices }, (_, index) => sampledIndices[Math.floor(index * stride)])
  }

  const sampled = new THREE.BufferGeometry()
  const attributeNames = ["position", "color", "normal"]
  attributeNames.forEach((attributeName) => {
    const source = geometry.getAttribute(attributeName) as THREE.BufferAttribute | undefined
    if (!source) return
    const values = new Float32Array(sampledIndices.length * source.itemSize)
    const getComponent = (index: number, component: number) => {
      if (component === 0) return source.getX(index)
      if (component === 1) return source.getY(index)
      if (component === 2) return source.getZ(index)
      return source.getW(index)
    }
    sampledIndices.forEach((sourceIndex, targetIndex) => {
      for (let component = 0; component < source.itemSize; component += 1) {
        values[targetIndex * source.itemSize + component] = getComponent(sourceIndex, component)
      }
    })
    sampled.setAttribute(attributeName, new THREE.BufferAttribute(values, source.itemSize))
  })
  sampled.computeBoundingBox()
  sampled.computeBoundingSphere()
  return { geometry: sampled, originalIndices: Uint32Array.from(sampledIndices) }
}

const getTerrainLoadDetails = (
  sourceGeometry: THREE.BufferGeometry,
  representation: TerrainLoadDetails["representation"],
  renderedVertexCount = sourceGeometry.getAttribute("position").count
): TerrainLoadDetails => {
  sourceGeometry.computeBoundingBox()
  const bounds = sourceGeometry.boundingBox ?? new THREE.Box3()
  const indexCount = sourceGeometry.index?.count ?? 0
  return {
    format: "PLY",
    representation,
    vertexCount: sourceGeometry.getAttribute("position").count,
    renderedVertexCount,
    faceCount: Math.floor(indexCount / 3),
    hasFaces: indexCount > 0,
    hasVertexColors: Boolean(sourceGeometry.getAttribute("color")),
    hasNormals: Boolean(sourceGeometry.getAttribute("normal")),
    bounds: {
      min: [bounds.min.x, bounds.min.y, bounds.min.z],
      max: [bounds.max.x, bounds.max.y, bounds.max.z],
    },
  }
}

const applyTerrainDisplayMode = (
  object: THREE.Mesh | THREE.Points,
  mode: TerrainDisplayMode
) => {
  const geometry = object.geometry
  const sourceColors = geometry.userData[TERRAIN_SOURCE_COLORS] as THREE.BufferAttribute | undefined
  const elevationColors = geometry.userData[TERRAIN_ELEVATION_COLORS] as THREE.BufferAttribute | undefined
  const slopeColors = geometry.userData[TERRAIN_SLOPE_COLORS] as THREE.BufferAttribute | undefined
  const targetColors =
    mode === "source" ? sourceColors :
    mode === "slope" ? slopeColors ?? elevationColors :
    elevationColors
  if (!targetColors) return

  const currentColors = geometry.getAttribute("color") as THREE.BufferAttribute | undefined
  if (currentColors && currentColors.count === targetColors.count) {
    currentColors.copy(targetColors)
    currentColors.needsUpdate = true
  } else {
    geometry.setAttribute("color", targetColors.clone())
  }
  geometry.userData.originalColors = targetColors.clone()

  const materials = Array.isArray(object.material) ? object.material : [object.material]
  materials.forEach((material) => {
    if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.PointsMaterial) {
      material.vertexColors = true
      material.needsUpdate = true
    }
  })
}

const getNiceScaleLength = (rawLength: number) => {
  if (!Number.isFinite(rawLength) || rawLength <= 0) return 1
  const exponent = Math.floor(Math.log10(rawLength))
  const magnitude = 10 ** exponent
  const normalized = rawLength / magnitude
  const multiplier = normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1
  return multiplier * magnitude
}

const formatScaleLength = (lengthInMeters: number) => {
  if (lengthInMeters >= 1000) return `${Number((lengthInMeters / 1000).toPrecision(3))} km`
  if (lengthInMeters >= 1) return `${Number(lengthInMeters.toPrecision(3))} m`
  if (lengthInMeters >= 0.01) return `${Number((lengthInMeters * 100).toPrecision(3))} cm`
  return `${Number((lengthInMeters * 1000).toPrecision(3))} mm`
}

type GizmoAxisLabelProps = {
  label: string
  position: [number, number, number]
  onSelect: (direction: THREE.Vector3) => void
}

function GizmoAxisLabel({ label, position, onSelect }: GizmoAxisLabelProps) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas")
    canvas.width = 128
    canvas.height = 128
    const context = canvas.getContext("2d")
    if (context) {
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.fillStyle = "#111111"
      context.font = '700 72px "Segoe UI", Arial, sans-serif'
      context.textAlign = "center"
      context.textBaseline = "middle"
      context.fillText(label, 64, 68)
    }
    const labelTexture = new THREE.CanvasTexture(canvas)
    labelTexture.colorSpace = THREE.SRGBColorSpace
    labelTexture.minFilter = THREE.LinearFilter
    return labelTexture
  }, [label])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite
      position={position}
      scale={[0.55, 0.55, 0.55]}
      onPointerDown={(event) => {
        event.stopPropagation()
        onSelect(new THREE.Vector3(...position))
      }}
    >
      <spriteMaterial
        map={texture}
        transparent
        alphaTest={0.02}
        depthTest={false}
        toneMapped={false}
      />
    </sprite>
  )
}

function CanvasOrientationGizmo({ onSelect }: Pick<GizmoAxisLabelProps, "onSelect">) {
  const halfLength = GIZMO_AXIS_LENGTH / 2

  return (
    <group scale={40}>
      <mesh position={[halfLength, 0, 0]}>
        <boxGeometry args={[GIZMO_AXIS_LENGTH, 0.05, 0.05]} />
        <meshBasicMaterial color={GIZMO_AXIS_COLORS[0]} toneMapped={false} />
      </mesh>
      <mesh position={[0, halfLength, 0]}>
        <boxGeometry args={[0.05, GIZMO_AXIS_LENGTH, 0.05]} />
        <meshBasicMaterial color={GIZMO_AXIS_COLORS[1]} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, halfLength]}>
        <boxGeometry args={[0.05, 0.05, GIZMO_AXIS_LENGTH]} />
        <meshBasicMaterial color={GIZMO_AXIS_COLORS[2]} toneMapped={false} />
      </mesh>
      <GizmoAxisLabel label="X" position={[GIZMO_LABEL_OFFSET, 0, 0]} onSelect={onSelect} />
      <GizmoAxisLabel label="Y" position={[0, GIZMO_LABEL_OFFSET, 0]} onSelect={onSelect} />
      <GizmoAxisLabel label="Z" position={[0, 0, GIZMO_LABEL_OFFSET]} onSelect={onSelect} />
    </group>
  )
}

function TerrainPostProcessing() {
  const { gl, size } = useThree()
  const fxaaShader = useMemo(() => ({
    ...FXAAShader,
    uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms),
  }), [])

  useEffect(() => {
    const pixelRatio = gl.getPixelRatio()
    fxaaShader.uniforms.resolution.value.set(
      1 / Math.max(size.width * pixelRatio, 1),
      1 / Math.max(size.height * pixelRatio, 1)
    )
  }, [fxaaShader, gl, size.height, size.width])

  return (
    <Effects multisamping={0} disableGamma>
      <shaderPass args={[fxaaShader]} />
    </Effects>
  )
}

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
  lines?: number[][];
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

function Canvas3DScene({
  isActive = true,
  displayMode,
  projectionMode,
  pointSizePreset,
  viewRequest,
  onScaleBarChange,
}: Canvas3DSceneProps) {

  const { plyFileUrl, fileType } = useModelStore();
  const { camera, gl, set, setDpr, invalidate, size: viewportSize } = useThree()
  const setSelectionData = useSelectionStore((state) => state.setSelectionData)
  const clearSelectionData = useSelectionStore((state) => state.clearSelection)
  const setParamValues = useBlastAreaStore((state) => state.setParamValues)
  const blastParams = useBlastAreaStore((state) => state.paramValues)
  const modelCutIsSelecting = useModelCutStore((state) => state.isSelecting)
  const modelCutProjectEnabled = useModelCutStore((state) => state.projectEnabled)
  const modelCutUploadStatus = useModelCutStore((state) => state.uploadStatus)
  const modelCutStatus = useModelCutStore((state) => state.cutStatus)
  const modelCutResultUrl = useModelCutStore((state) => state.result?.modelUrl ?? null)
  const modelCutResultId = useModelCutStore((state) => state.result?.resultId ?? null)
  const modelCutOutline = useModelCutStore((state) => state.result?.outline ?? null)
  const modelCutSample = useModelCutStore((state) => state.sample)
  const modelCutSelectedPoints = useModelCutStore((state) => state.selectedPoints)
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('rectangle');
  const sceneRef = useRef<THREE.Group | null>(null)
  const perspectiveCameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const orthographicCameraRef = useRef<THREE.OrthographicCamera | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | THREE.OrthographicCamera | null>(
    camera as THREE.PerspectiveCamera
  )
  const controlsRef = useRef<any>(null);

  const rawOverDepthCoefficient = String(blastParams.superDepth ?? "").trim()
  const configuredBenchHeight = Number(blastParams.benchHeight)
  const benchHeight =
    Number.isFinite(configuredBenchHeight) && configuredBenchHeight > 0
      ? configuredBenchHeight
      : DEFAULT_BENCH_HEIGHT_METERS
  const overDepthCoefficient = rawOverDepthCoefficient === "" ? NaN : Number(rawOverDepthCoefficient)
  const designHoleDepth =
    Number.isFinite(benchHeight) && benchHeight > 0 &&
    Number.isFinite(overDepthCoefficient) && overDepthCoefficient >= 0
      ? benchHeight * (1 + overDepthCoefficient)
      : null

  const plyMeshRef = useRef<THREE.Mesh | THREE.Points | null>(null);
  const materialRef = useRef<THREE.Material | null>(null);
  const boundaryLinesRef = useRef<Array<Line2 | LineSegments2>>([]);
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
  const contentLoadTokenRef = useRef(0)
  const loadedModelUrlRef = useRef<string | null>(null)
  const appliedCutOutlineResultIdRef = useRef<string | null>(null)
  const terrainDisplayModeRef = useRef<TerrainDisplayMode>(displayMode)
  const pointSizePresetRef = useRef<PointSizePreset>(pointSizePreset)
  const lastAdaptivePointSizeRef = useRef<number | null>(null)
  useFrame(() => {
    const object = plyMeshRef.current
    if (!(object instanceof THREE.Points)) return
    const basePointSize = Number(object.geometry.userData.basePointSize)
    if (!Number.isFinite(basePointSize)) return

    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere()
    const sphere = object.geometry.boundingSphere
    if (!sphere) return
    const center = sphere.center.clone().applyMatrix4(object.matrixWorld)
    const distance = camera.position.distanceTo(center)
    const referenceDistance = Math.max(sphere.radius * 2, Number.EPSILON)
    const distanceFactor = THREE.MathUtils.clamp(
      Math.sqrt(distance / referenceDistance),
      0.8,
      1.35
    )
    const nextSize = basePointSize * POINT_SIZE_MULTIPLIERS[pointSizePresetRef.current] * distanceFactor
    if (lastAdaptivePointSizeRef.current !== null && Math.abs(nextSize - lastAdaptivePointSizeRef.current) < 0.00001) return

    const material = object.material as THREE.PointsMaterial
    material.size = nextSize
    lastAdaptivePointSizeRef.current = nextSize
  })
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
      invalidate()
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
    invalidate()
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
    invalidate()
  }, [isActive])
  useEffect(() => {
    const sidebarAnimationEndSub = eventBus.on('sidebarAnimationEnd', () => {
      invalidate()
    });

    return () => {
      sidebarAnimationEndSub();
    }
  }, [invalidate]);

  const setRendererPixelRatio = useCallback((isInteracting = false) => {
    const maxRatio = isInteracting ? INTERACTION_RENDER_PIXEL_RATIO : MAX_RENDER_PIXEL_RATIO
    const nextRatio = Math.min(window.devicePixelRatio || 1, maxRatio)
    setDpr(nextRatio)
  }, [setDpr])

  const updateScaleBar = useCallback(() => {
    const activeCamera = cameraRef.current
    const controls = controlsRef.current
    const canvasHeight = gl.domElement.clientHeight
    if (!activeCamera || !controls || canvasHeight <= 0) return

    const visibleHeight = activeCamera instanceof THREE.OrthographicCamera
      ? (activeCamera.top - activeCamera.bottom) / activeCamera.zoom
      : 2 * activeCamera.position.distanceTo(controls.target) *
        Math.tan(THREE.MathUtils.degToRad(activeCamera.fov) / 2)
    const worldUnitsPerPixel = visibleHeight / canvasHeight
    if (!Number.isFinite(worldUnitsPerPixel) || worldUnitsPerPixel <= 0) return

    const worldLength = getNiceScaleLength(worldUnitsPerPixel * 120)
    const width = Math.max(48, Math.min(160, worldLength / worldUnitsPerPixel))
    const nextScale = { label: formatScaleLength(worldLength), width: Math.round(width) }
    onScaleBarChange((current) => (
      current.label === nextScale.label && current.width === nextScale.width
        ? current
        : nextScale
    ))
  }, [gl, onScaleBarChange])

  const setCameraDirection = useCallback((direction: THREE.Vector3) => {
    const activeCamera = cameraRef.current
    const controls = controlsRef.current
    if (!activeCamera || !controls || direction.lengthSq() === 0) return

    const target = controls.target.clone()
    const distance = Math.max(activeCamera.position.distanceTo(target), activeCamera.near * 4)
    const normalizedDirection = direction.normalize()

    activeCamera.position.copy(target).addScaledVector(normalizedDirection, distance)
    if (Math.abs(normalizedDirection.z) > 0.999) {
      activeCamera.up.set(0, 1, 0)
    } else {
      activeCamera.up.set(0, 0, 1)
    }
    activeCamera.lookAt(target)
    controls.object = activeCamera
    controls.target.copy(target)
    controls.update()
    updateScaleBar()
    invalidate()
  }, [invalidate, updateScaleBar])

  useEffect(() => {
    const nextCamera = projectionMode === "orthographic"
      ? orthographicCameraRef.current
      : perspectiveCameraRef.current
    if (!nextCamera || cameraRef.current === nextCamera) return

    const previousCamera = cameraRef.current
    const target = controlsRef.current?.target?.clone() ?? new THREE.Vector3()
    const aspect = Math.max(viewportSize.width / Math.max(viewportSize.height, 1), 0.01)
    const direction = previousCamera
      ? previousCamera.position.clone().sub(target)
      : new THREE.Vector3(1, 1, 1.2)
    if (direction.lengthSq() < 1e-8) direction.set(1, 1, 1.2)
    direction.normalize()

    if (previousCamera) {
      nextCamera.position.copy(previousCamera.position)
      nextCamera.up.copy(previousCamera.up)
      nextCamera.near = previousCamera.near
      nextCamera.far = previousCamera.far
    }

    if (nextCamera instanceof THREE.OrthographicCamera) {
      let visibleHeight = 10
      if (previousCamera instanceof THREE.OrthographicCamera) {
        visibleHeight = (previousCamera.top - previousCamera.bottom) / previousCamera.zoom
      } else if (previousCamera instanceof THREE.PerspectiveCamera) {
        visibleHeight = 2 * Math.max(previousCamera.position.distanceTo(target), 0.01) *
          Math.tan(THREE.MathUtils.degToRad(previousCamera.fov) / 2)
      }
      nextCamera.left = -visibleHeight * aspect / 2
      nextCamera.right = visibleHeight * aspect / 2
      nextCamera.top = visibleHeight / 2
      nextCamera.bottom = -visibleHeight / 2
      nextCamera.zoom = 1
    } else {
      nextCamera.fov = 42
      nextCamera.aspect = aspect
      if (previousCamera instanceof THREE.OrthographicCamera) {
        const visibleHeight = (previousCamera.top - previousCamera.bottom) / previousCamera.zoom
        const distance = visibleHeight / (2 * Math.tan(THREE.MathUtils.degToRad(nextCamera.fov) / 2))
        nextCamera.position.copy(target).addScaledVector(direction, distance)
      }
    }

    nextCamera.lookAt(target)
    nextCamera.updateProjectionMatrix()
    cameraRef.current = nextCamera
    set({ camera: nextCamera })
    const animationFrame = requestAnimationFrame(() => {
      const controls = controlsRef.current
      if (controls) {
        controls.object = nextCamera
        controls.target.copy(target)
        controls.enableRotate = projectionMode === "perspective"
        controls.update()
      }
      updateScaleBar()
      invalidate()
    })
    return () => cancelAnimationFrame(animationFrame)
  }, [invalidate, projectionMode, set, updateScaleBar, viewportSize.height, viewportSize.width])

  useEffect(() => {
    const directions: Record<StandardView, THREE.Vector3> = {
      isometric: new THREE.Vector3(1, 1, 1.2),
      top: new THREE.Vector3(0, 0, 1),
      front: new THREE.Vector3(0, -1, 0),
      side: new THREE.Vector3(1, 0, 0),
    }
    setCameraDirection(directions[viewRequest.view])
  }, [setCameraDirection, viewRequest.id, viewRequest.view])

  // PLY meshes and future tiled-model roots share the same framing contract.
  const fitCameraToObject = useCallback((object: THREE.Object3D, preserveDirection = false) => {
    const activeCamera = cameraRef.current
    const controls = controlsRef.current
    if (!activeCamera || !controls) return

    object.updateWorldMatrix(true, true)
    const bounds = new THREE.Box3().setFromObject(object)
    if (bounds.isEmpty()) return

    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    const radius = Math.max(size.length() / 2, 0.001)
    const aspect = Math.max(viewportSize.width / Math.max(viewportSize.height, 1), 0.01)
    const verticalFov = THREE.MathUtils.degToRad(42)
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect)
    const limitingFov = Math.min(verticalFov, horizontalFov)
    const distance = (radius / Math.sin(limitingFov / 2)) * 1.12
    const currentDirection = activeCamera.position.clone().sub(controls.target)
    const viewDirection = preserveDirection && currentDirection.lengthSq() > 1e-8
      ? currentDirection.normalize()
      : new THREE.Vector3(1, 1, 1.2).normalize()

    if (activeCamera instanceof THREE.OrthographicCamera) {
      const visibleHeight = radius * 2.45
      activeCamera.left = -visibleHeight * aspect / 2
      activeCamera.right = visibleHeight * aspect / 2
      activeCamera.top = visibleHeight / 2
      activeCamera.bottom = -visibleHeight / 2
      activeCamera.zoom = 1
    } else {
      activeCamera.fov = 42
      activeCamera.aspect = aspect
    }
    activeCamera.near = Math.max(radius / 10000, 0.001)
    activeCamera.far = Math.max(distance + radius * 8, radius * 40, 100)
    if (Math.abs(viewDirection.z) > 0.999) {
      activeCamera.up.set(0, 1, 0)
    } else {
      activeCamera.up.set(0, 0, 1)
    }
    activeCamera.position.copy(center).addScaledVector(viewDirection, distance)
    activeCamera.lookAt(center)
    activeCamera.updateProjectionMatrix()

    controls.target.copy(center)
    controls.minDistance = Math.max(radius * 0.02, activeCamera.near * 2)
    controls.maxDistance = Math.max(radius * 20, distance * 2)
    controls.minZoom = 0.08
    controls.maxZoom = 80
    controls.update()
    updateScaleBar()
    invalidate()
  }, [invalidate, updateScaleBar, viewportSize.height, viewportSize.width])

  useEffect(() => {
    const animationFrame = requestAnimationFrame(() => {
      sceneRef.current?.updateWorldMatrix(true, true)
      if (plyMeshRef.current) {
        fitCameraToObject(plyMeshRef.current, true)
      } else {
        updateScaleBar()
        invalidate()
      }
    })
    return () => cancelAnimationFrame(animationFrame)
  }, [fitCameraToObject, invalidate, updateScaleBar])

  const load3DModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;
    const loadToken = ++contentLoadTokenRef.current
    loadedModelUrlRef.current = null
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
      loadedModelUrlRef.current = null
    }

    if (!plyFileUrl) return;

    const loader = new PLYLoader();
    const plyFilePath = plyFileUrl;
    loader.load(plyFilePath, geometry => {
      if (
        loadToken !== contentLoadTokenRef.current ||
        useModelStore.getState().plyFileUrl !== plyFilePath
      ) {
        geometry.dispose()
        return
      }

      const loadDetails = getTerrainLoadDetails(geometry, "points")
      prepareTerrainColors(geometry)
      const pointCloudOpacity = getCurrentModelOpacity()
      const material = createTerrainPointsMaterial(
        geometry,
        pointCloudOpacity,
        pointSizePresetRef.current
      )
      materialRef.current = material;

      const points = new THREE.Points(geometry, material);
      applyTerrainDisplayMode(points, terrainDisplayModeRef.current)

      if (points.material instanceof Array) {
        materialRef.current = points.material[0];
      } else {
        materialRef.current = points.material as THREE.PointsMaterial;
      }

      points.castShadow = false;
      points.receiveShadow = false;
      sceneRef.current?.add(points);
      plyMeshRef.current = points;
      lastAdaptivePointSizeRef.current = null
      loadedModelUrlRef.current = plyFilePath
      points.visible = !isModelCutSampleActive()
      fitCameraToObject(points)
      modelReadyRef.current = true;
      eventBus.setState('modelLoadStatus', 'complete');
      eventBus.emit('modelLoadComplete', loadDetails);
    }, undefined, err => {
      if (loadToken !== contentLoadTokenRef.current) return
      console.error('加载失败', err);
      eventBus.setState('modelLoadStatus', 'error');
      eventBus.emit('modelLoadError', err);
    });
  }, [fitCameraToObject, plyFileUrl]);
  const loadPLYModel = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current || !controlsRef.current) return;
    const loadToken = ++contentLoadTokenRef.current
    loadedModelUrlRef.current = null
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
      loadedModelUrlRef.current = null
    }
    if (!plyFileUrl) return;

    const loader = new PLYLoader();
    const modelFilePath = plyFileUrl;
    loader.load(modelFilePath, geometry => {
      if (
        loadToken !== contentLoadTokenRef.current ||
        useModelStore.getState().plyFileUrl !== modelFilePath
      ) {
        geometry.dispose()
        return
      }

      const hasIndices = geometry.index !== null && geometry.index.count > 0;

      const shouldLoadAsPoints = !hasIndices;
      let loadDetails: TerrainLoadDetails

      if (shouldLoadAsPoints) {
        const maxVertices = 500000;
        const sampled = createSpatiallySampledGeometry(geometry, maxVertices)
        const processedGeometry = sampled.geometry
        loadDetails = getTerrainLoadDetails(geometry, "points", processedGeometry.attributes.position.count)
        prepareTerrainColors(processedGeometry)
        const pointCloudOpacity = getCurrentModelOpacity()
        const material = createTerrainPointsMaterial(
          processedGeometry,
          pointCloudOpacity,
          pointSizePresetRef.current
        )

        materialRef.current = material;

        const points = new THREE.Points(processedGeometry, material);
        applyTerrainDisplayMode(points, terrainDisplayModeRef.current)
        points.castShadow = false;
        points.receiveShadow = false;
        (points as any).originalGeometry = geometry;
        (points as any).renderToOriginalIndices = sampled.originalIndices

        sceneRef.current?.add(points);
        plyMeshRef.current = points;
        lastAdaptivePointSizeRef.current = null
        points.visible = !isModelCutSampleActive()
      } else {

        loadDetails = getTerrainLoadDetails(geometry, "mesh")
        geometry.computeVertexNormals();
        prepareTerrainColors(geometry)
        const modelOpacity = getCurrentModelOpacity()
        const material = new THREE.MeshStandardMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          transparent: modelOpacity < 1,
          opacity: modelOpacity,
          depthWrite: modelOpacity >= 1,
          roughness: 0.84,
          metalness: 0,
          flatShading: false,
          dithering: true,
          color: 0xffffff
        });

        materialRef.current = material;
        const mesh = new THREE.Mesh(geometry, material);
        applyTerrainDisplayMode(mesh, terrainDisplayModeRef.current)
        if (mesh.material instanceof Array) {
          materialRef.current = mesh.material[0];
        } else {
          materialRef.current = mesh.material as THREE.MeshStandardMaterial;
        }
        mesh.castShadow = false
        mesh.receiveShadow = false
        sceneRef.current?.add(mesh);
        plyMeshRef.current = mesh;
        mesh.visible = !isModelCutSampleActive()
      }
      fitCameraToObject(plyMeshRef.current!)
      loadedModelUrlRef.current = modelFilePath
      modelReadyRef.current = true;
      sessionStorage.setItem('currentModelFileName', modelFilePath)
      eventBus.setState('modelLoadStatus', 'complete');
      eventBus.emit('modelLoadComplete', loadDetails);
    }, undefined, err => {
      if (loadToken !== contentLoadTokenRef.current) return
      console.error('加载失败', err);
      eventBus.setState('modelLoadStatus', 'error');
      eventBus.emit('modelLoadError', err);
    });
  }, [fitCameraToObject, plyFileUrl]);
  const loadImage = useCallback(() => {
    if (!sceneRef.current || !cameraRef.current) return;
    const loadToken = ++contentLoadTokenRef.current
    loadedModelUrlRef.current = null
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
      loadedModelUrlRef.current = null
    }

    if (!plyFileUrl) return;

    const textureLoader = new THREE.TextureLoader();

    textureLoader.load(plyFileUrl, (texture) => {
      if (
        loadToken !== contentLoadTokenRef.current ||
        useModelStore.getState().plyFileUrl !== plyFileUrl
      ) {
        texture.dispose()
        return
      }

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
      loadedModelUrlRef.current = plyFileUrl
      mesh.visible = !isModelCutSampleActive()
      cameraRef.current!.position.set(0, 0, 15);
      cameraRef.current!.lookAt(0, 0, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
      }
          invalidate();
      eventBus.setState('modelLoadStatus', 'complete');
      eventBus.emit('modelLoadComplete');
    }, undefined, (err) => {
      if (loadToken !== contentLoadTokenRef.current) return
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
  useEffect(() => {
    const clear = () => {
      contentLoadTokenRef.current += 1
      loadedModelUrlRef.current = null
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
                invalidate();
      materialRef.current = null;
      clearModelCutSample()
      clearModelCutSelectionObjects()
      invalidate()
    };
    const off = eventBus.on('clearModel', clear);
    return () => { off(); };
  }, [clearModelCutSample, clearModelCutSelectionObjects, clearSelectionData, invalidate]);
  useEffect(() => {
    const unsub = eventBus.on('modelOpacityChanged', (value: number) => {

      const opacity = Math.max(0, Math.min(1, value / 100));
      const isTransparent = opacity < 0.999
      if (materialRef.current) {

        materialRef.current.transparent = isTransparent;
        materialRef.current.opacity = opacity;
        materialRef.current.depthWrite = !isTransparent;

        materialRef.current.needsUpdate = true;
      } else if (plyMeshRef.current) {

        const object = plyMeshRef.current;
        if (object instanceof THREE.Points) {
          const mat = object.material as THREE.PointsMaterial;
          mat.transparent = true;
          mat.opacity = opacity;
          mat.depthWrite = !isTransparent;
          mat.needsUpdate = true;
          materialRef.current = mat;
        } else if (object instanceof THREE.Mesh) {
          const mat = object.material as THREE.MeshStandardMaterial;
          mat.transparent = isTransparent;
          mat.opacity = opacity;
          mat.depthWrite = !isTransparent;
          mat.needsUpdate = true;
          materialRef.current = mat;
        }
      } else if (!modelCutSampleRef.current) {
        console.warn('[Canvas3D] materialRef和plyMeshRef都为空，无法设置透明度');
      }
      if (modelCutSampleRef.current?.material instanceof THREE.PointsMaterial) {
        modelCutSampleRef.current.material.transparent = isTransparent
        modelCutSampleRef.current.material.opacity = opacity
        modelCutSampleRef.current.material.depthWrite = !isTransparent
        modelCutSampleRef.current.material.needsUpdate = true
      }
      invalidate();
    });

    return () => {
      unsub();
    };
  }, [invalidate]);
  useEffect(() => {
    terrainDisplayModeRef.current = displayMode
    if (plyMeshRef.current) {
      applyTerrainDisplayMode(plyMeshRef.current, displayMode)
      invalidate()
    }
  }, [displayMode, invalidate])
  useEffect(() => {
    pointSizePresetRef.current = pointSizePreset
    lastAdaptivePointSizeRef.current = null
    const object = plyMeshRef.current
    if (object instanceof THREE.Points) {
      const basePointSize = Number(object.geometry.userData.basePointSize)
      if (Number.isFinite(basePointSize)) {
        const material = object.material as THREE.PointsMaterial
        material.size = basePointSize * POINT_SIZE_MULTIPLIERS[pointSizePreset]
        material.needsUpdate = true
        invalidate()
      }
    }
  }, [invalidate, pointSizePreset])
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
    const matrixWorld = plyMeshRef.current.matrix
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
  const pickModelCutPoint = useCallback((event: MouseEvent) => {
    const cutState = useModelCutStore.getState()
    if (!cutState.isSelecting || !cameraRef.current) return false
    if (cutState.selectedPoints.length >= 4) return true

    const target = shouldUseModelCutSample() ? modelCutSampleRef.current : plyMeshRef.current
    if (!target) return true

    const rect = gl.domElement.getBoundingClientRect()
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

    const point = sceneRef.current
      ? sceneRef.current.worldToLocal(intersections[0].point.clone())
      : intersections[0].point.clone()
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

    if (slopePointSelectionModeRef.current.enabled && plyMeshRef.current && sceneRef.current && cameraRef.current) {
      const rect = gl.domElement.getBoundingClientRect();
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
        const renderToOriginalIndices = (plyMeshRef.current as any).renderToOriginalIndices as Uint32Array | null;
        const searchGeometry = originalGeometry || plyMeshRef.current.geometry;
        const positions = searchGeometry.attributes.position;
        const originalVertexCount = positions.count;
        const renderPositions = plyMeshRef.current.geometry.getAttribute('position');
        const renderVertexCount = renderPositions.count;

        const baseThreshold = originalVertexCount > 500000 ? 5.0 : 2.0;
        raycaster.params.Points.threshold = baseThreshold;

        const intersects = raycaster.intersectObject(plyMeshRef.current);
        if (intersects.length > 0) {

          const renderIndex = intersects[0].index ?? -1;
          if (renderToOriginalIndices && renderIndex >= 0) {
            selectedVertexIndex = renderToOriginalIndices[renderIndex] ?? -1;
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
        intersectionPoint = sceneRef.current.worldToLocal(intersectionPoint.clone())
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
          const renderToOriginalIndices = (plyMeshRef.current as any).renderToOriginalIndices as Uint32Array | null;
          const renderIndex = renderToOriginalIndices
            ? renderToOriginalIndices.indexOf(selectedVertexIndex)
            : selectedVertexIndex;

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

          invalidate();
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
    if (useModelCutStore.getState().isSelecting) {
      modelCutPointerDownRef.current = new THREE.Vector2(event.clientX, event.clientY)
      return
    }
    if (slopePointSelectionModeRef.current.enabled) {
      return;
    }

    isSelectingRef.current = true;

    const rect = gl.domElement.getBoundingClientRect();
    selectionStartRef.current.set(
      event.clientX - rect.left,
      event.clientY - rect.top
    );
    selectionEndRef.current.copy(selectionStartRef.current);
  }, []);
  const onMouseMove = useCallback((event: MouseEvent) => {
    if (!isSelectingRef.current) return;

    const rect = gl.domElement.getBoundingClientRect();
    selectionEndRef.current.set(
      event.clientX - rect.left,
      event.clientY - rect.top
    );

    invalidate();
  }, []);
  const onMouseUp = useCallback(() => {
    if (!isSelectingRef.current) return;

    isSelectingRef.current = false;

    if (selectionMode === 'rectangle') {
    } else if (selectionMode === 'circle') {
    }

    invalidate();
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
        const inverseMatrix = new THREE.Matrix4().copy(plyMeshRef.current.matrix).invert();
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
          worldVertex.applyMatrix4(plyMeshRef.current.matrix);
        }
        lastSelectedIndicesRef.current.push(closestIndex);
      } else {
        console.warn(`[Canvas3D] 未找到最近的顶点，输入点:`, inputPoint);
      }
    });

    invalidate();
  }, []);
  const displaySlopeBoundaryLines = useCallback((boundaryData: BoundaryLineData[]) => {
    clearSlopeBoundaryLines()
    if (!sceneRef.current || boundaryData.length === 0) {
      invalidate()
      return
    }

    const resolution = new THREE.Vector2()
    gl.getSize(resolution)

    boundaryData.forEach((boundary) => {
      if (!boundary.points || boundary.points.length < 2) return

      const segmentPositions = boundary.lines?.length
        ? boundary.lines.flatMap(([startIndex, endIndex]) => {
            const start = boundary.points[startIndex]
            const end = boundary.points[endIndex]
            return start && end
              ? [start[0], start[1], start[2], end[0], end[1], end[2]]
              : []
          })
        : []
      const usesIndexedSegments = segmentPositions.length >= 6
      const positions = usesIndexedSegments
        ? segmentPositions
        : boundary.points.flatMap((point) => [point[0], point[1], point[2]])
      const sourceColor = boundary.color?.length >= 3 ? boundary.color : [0.15, 0.39, 0.92]
      const colorScale = Math.max(...sourceColor) > 1 ? 255 : 1
      const lineColor = new THREE.Color(
        sourceColor[0] / colorScale,
        sourceColor[1] / colorScale,
        sourceColor[2] / colorScale
      ).getHex()

      const hiddenGeometry = usesIndexedSegments ? new LineSegmentsGeometry() : new LineGeometry()
      hiddenGeometry.setPositions(positions)
      const hiddenMaterial = new LineMaterial({
        color: lineColor,
        linewidth: 2,
        resolution,
        dashed: true,
        dashSize: 5,
        gapSize: 4,
        transparent: true,
        opacity: 0.2,
        depthTest: false,
        depthWrite: false,
      })
      const hiddenLine = usesIndexedSegments
        ? new LineSegments2(hiddenGeometry as LineSegmentsGeometry, hiddenMaterial)
        : new Line2(hiddenGeometry as LineGeometry, hiddenMaterial)
      hiddenLine.computeLineDistances()
      hiddenLine.renderOrder = CLOSED_LOOP_RENDER_ORDER - 1
      sceneRef.current?.add(hiddenLine)
      boundaryLinesRef.current.push(hiddenLine)

      const geometry = usesIndexedSegments ? new LineSegmentsGeometry() : new LineGeometry()
      geometry.setPositions(positions)
      const material = new LineMaterial({
        color: lineColor,
        linewidth: 3,
        resolution,
        transparent: true,
        opacity: 0.95,
        depthTest: true,
        depthWrite: false,
      })
      const line = usesIndexedSegments
        ? new LineSegments2(geometry as LineSegmentsGeometry, material)
        : new Line2(geometry as LineGeometry, material)
      line.computeLineDistances()
      line.renderOrder = CLOSED_LOOP_RENDER_ORDER
      sceneRef.current?.add(line)
      boundaryLinesRef.current.push(line)
    })

    invalidate()
  }, [clearSlopeBoundaryLines, gl, invalidate])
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
          const layoutParamValues = { ...backendParamValues }
          delete layoutParamValues.superDepth
          delete layoutParamValues.super_depth
          setParamValues(layoutParamValues)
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
  invalidate()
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
  gl.getSize(size)

  for (let i = 0; i < loopPoints.length - 1; i += 1) {
    const p1 = loopPoints[i]
    const p2 = loopPoints[i + 1]
    const segType = segmentTypes[i] || "VARIABLE"
    const segmentColor = segmentTypeColorMap[segType]

    const hiddenGeometry = new LineGeometry()
    hiddenGeometry.setPositions([p1.x, p1.y, p1.z, p2.x, p2.y, p2.z])
    const hiddenMaterial = new LineMaterial({
      color: segmentColor,
      linewidth: 2,
      resolution: size,
      dashed: true,
      dashSize: 14,
      gapSize: 7,
      transparent: true,
      opacity: 0.16,
      depthTest: false,
      depthWrite: false,
    })
    const hiddenLine = new Line2(hiddenGeometry, hiddenMaterial)
    hiddenLine.computeLineDistances()
    hiddenLine.renderOrder = CLOSED_LOOP_RENDER_ORDER - 1
    sceneRef.current.add(hiddenLine)
    closedLoopRefs.current.push(hiddenLine)

    const segGeometry = new LineGeometry()
    segGeometry.setPositions([p1.x, p1.y, p1.z, p2.x, p2.y, p2.z])
    const segMaterial = new LineMaterial({
      color: segmentColor,
      linewidth: CLOSED_LOOP_LINEWIDTH,
      resolution: size,
      dashed: true,
      dashSize: 14,
      gapSize: 7,
      transparent: true,
      opacity: CLOSED_LOOP_OPACITY,
      depthTest: true,
      depthWrite: false,
    })
    const segLine = new Line2(segGeometry, segMaterial)
    segLine.computeLineDistances()
    segLine.renderOrder = CLOSED_LOOP_RENDER_ORDER
    sceneRef.current.add(segLine)
    closedLoopRefs.current.push(segLine)
  }

  invalidate()
}, [])

const setClosedLoopVisible = useCallback((visible: boolean) => {
  closedLoopRefs.current.forEach((line) => {
    line.visible = visible
  })
  invalidate()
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
  invalidate();
}, []);
const drawSlopeLines = useCallback((data: {
  topPoints: Array<{x: number, y: number, z: number}>,
  bottomPoints: Array<{x: number, y: number, z: number}>
}) => {
  if (!sceneRef.current) {
    console.warn('[Canvas3D] drawSlopeLines: sceneRef或rendererRef为空');
    return;
  }
  clearSlopeLines();

  const { topPoints, bottomPoints } = data;
  const size = new THREE.Vector2();
  gl.getSize(size);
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

  invalidate();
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
  invalidate();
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

          invalidate();
}, [clearMeshBoundaryLines])

useEffect(() => {
  if (!modelCutResultId || !modelCutResultUrl || !modelCutOutline) {
    appliedCutOutlineResultIdRef.current = null
    return
  }

  const applyCutOutline = () => {
    if (loadedModelUrlRef.current !== modelCutResultUrl) return
    if (appliedCutOutlineResultIdRef.current === modelCutResultId) return

    const meshBoundaryLines: MeshBoundaryLineData[] = modelCutOutline.meshBoundaryLines.map((group) => ({
      points: group.points.map((point) => [...point]),
      lines: group.lines.map((line) => [...line]),
      color: [...group.color],
    }))
    const slopeBoundaryLines: BoundaryLineData[] = modelCutOutline.slopeBoundaryLines.map((group) => ({
      type: group.type,
      points: group.points.map((point) => [...point]),
      lines: group.lines.map((line) => [...line]),
      color: [...group.color],
    }))

    displayMeshBoundaryLines(meshBoundaryLines)
    displaySlopeBoundaryLines(slopeBoundaryLines)
    eventBus.setState("meshBoundaryLinesData", meshBoundaryLines)

    const updateBoundaryStore = (type: "upper_boundary" | "lower_boundary") => {
      const candidates = slopeBoundaryLines
        .filter((boundary) => boundary.type === type)
        .map(getOrderedBoundaryPoints)
        .sort((left, right) => right.length - left.length)
      const points = candidates[0] ?? []
      return points.map((point, index) => ({
        id: index + 1,
        x: Number(point[0]),
        y: Number(point[1]),
        z: Number(point[2]),
      }))
    }

    const upperBoundary = updateBoundaryStore("upper_boundary")
    const lowerBoundary = updateBoundaryStore("lower_boundary")
    const blastAreaStore = useBlastAreaStore.getState()
    blastAreaStore.setUpperBoundaryData(upperBoundary)
    blastAreaStore.setLowerBoundaryData(lowerBoundary)
    blastAreaStore.setSlopeTopData(upperBoundary.map(({ id, x, y }) => ({ id, x, y })))
    blastAreaStore.setSlopeBottomData(lowerBoundary.map(({ id, x, y }) => ({ id, x, y })))

    appliedCutOutlineResultIdRef.current = modelCutResultId
    invalidate()
  }

  applyCutOutline()
  const unsubscribe = eventBus.on("modelLoadComplete", applyCutOutline)
  return () => unsubscribe()
}, [
  displayMeshBoundaryLines,
  displaySlopeBoundaryLines,
  invalidate,
  modelCutOutline,
  modelCutResultId,
  modelCutResultUrl,
])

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
    pendingHoleDisplayDataRef.current = data
    if (!isActive) {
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
    const depthSignature = designHoleDepth === null ? "source" : designHoleDepth.toFixed(3)
    const geometrySignature = `${depthSignature}:` + incomingHoles.map((hole, index) => {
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
      invalidate()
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
    let modelBounds: THREE.Box3 | null = null
    let modelMaxDimension = 1
    if (plyMeshRef.current) {
      plyMeshRef.current.updateMatrix()
      const geometry = ((plyMeshRef.current as any).originalGeometry || plyMeshRef.current.geometry) as THREE.BufferGeometry
      geometry.computeBoundingBox()
      const boundingBox = (geometry.boundingBox?.clone() ?? new THREE.Box3()).applyMatrix4(plyMeshRef.current.matrix)
      const boundingSize = boundingBox.getSize(new THREE.Vector3())
      modelPositions = geometry.getAttribute('position') as THREE.BufferAttribute | null
      modelWorldMatrix.copy(plyMeshRef.current.matrix)
      modelSourceUuid = plyMeshRef.current.uuid
      modelBounds = boundingBox
      modelMaxDimension = Math.max(boundingSize.x, boundingSize.y, boundingSize.z, 1)
      defaultZ = boundingBox.max.z + 0.1
    }
    const enhancedHoleRadius = THREE.MathUtils.clamp(modelMaxDimension * 0.0012, 0.12, 0.8)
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

      const boundingBox = modelBounds ?? new THREE.Box3()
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

    const findModelSurfacePoint = (point: THREE.Vector3, drillVector: THREE.Vector3) => {
      if (!is3D || !plyMeshRef.current) return point.clone()

      if (plyMeshRef.current instanceof THREE.Mesh && modelBounds) {
        const raycaster = new THREE.Raycaster()
        const searchDistance = modelMaxDimension * 2 + drillVector.length() * 2
        const candidates: THREE.Vector3[] = []
        const castTowardModel = (direction: THREE.Vector3, origin: THREE.Vector3) => {
          const worldOrigin = sceneRef.current!.localToWorld(origin.clone())
          const worldDirection = direction.clone().transformDirection(sceneRef.current!.matrixWorld)
          raycaster.set(worldOrigin, worldDirection.normalize())
          raycaster.near = 0
          raycaster.far = searchDistance * 2
          raycaster.intersectObject(plyMeshRef.current!, false).forEach((intersection) => {
            candidates.push(sceneRef.current!.worldToLocal(intersection.point.clone()))
          })
        }

        if (drillVector.lengthSq() > 1e-8) {
          const inwardDirection = drillVector.clone().normalize()
          const origin = point.clone().addScaledVector(inwardDirection, -searchDistance)
          castTowardModel(inwardDirection, origin)
        }

        const verticalOrigin = new THREE.Vector3(
          point.x,
          point.y,
          modelBounds.max.z + searchDistance
        )
        castTowardModel(new THREE.Vector3(0, 0, -1), verticalOrigin)

        if (candidates.length > 0) {
          candidates.sort((a, b) => a.distanceToSquared(point) - b.distanceToSquared(point))
          const nearest = candidates[0]
          const maximumSnapDistance = Math.max(modelMaxDimension * 0.15, drillVector.length() * 2, 0.5)
          if (nearest.distanceTo(point) <= maximumSnapDistance) return nearest
        }
      }

      return new THREE.Vector3(point.x, point.y, findNearestModelZ(point.x, point.y, point.z))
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
        if (designHoleDepth !== null) {
          collar = new THREE.Vector3(x, y, z)
          bottom = collar.clone().add(new THREE.Vector3(0, 0, -designHoleDepth))
        }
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
      const sourceVector = collar && bottom ? bottom.clone().sub(collar) : null
      const sourceLength = sourceVector?.length() ?? 0
      if (collar && (designHoleDepth !== null || sourceLength > 0.001)) {
        const drillDirection = sourceVector && sourceLength > 0.001
          ? sourceVector.clone().normalize()
          : new THREE.Vector3(0, 0, -1)
        const renderedLength = designHoleDepth ?? sourceLength
        const renderedVector = drillDirection.clone().multiplyScalar(renderedLength)
        const surfacePoint = findModelSurfacePoint(collar, renderedVector)
        const surfaceOffset = THREE.MathUtils.clamp(modelMaxDimension * 0.00008, 0.01, 0.08)
        const adjustedCollar = surfacePoint.addScaledVector(drillDirection, -surfaceOffset)
        const adjustedBottom = adjustedCollar.clone().add(renderedVector)
        const direction = adjustedBottom.clone().sub(adjustedCollar)
        const length = direction.length()
        if (length <= 0.001) return

        // Keep this display radius separate from the physical diameter; a future
        // configurable hole diameter should become the source or upper bound here.
        const radius = Math.max(0.11, enhancedHoleRadius)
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
      // Keep marker visibility enhanced for the default display mode.
      const radius = Math.max(0.1, enhancedHoleRadius)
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
    invalidate()
  }, [designHoleDepth, invalidate, isActive])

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

        invalidate()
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
    }) => {
      if (!sceneRef.current) {
        console.warn('[Canvas3D] sceneRef为空，无法创建闭环');
        return;
      }

      const { slopeTopPoints, upperBoundaryPoints } = data;
      // Imported boundary coordinates are authoritative. In particular, keep
      // the supplied Z values instead of snapping them to the terrain surface.
      const importedLoopPoints =
        data.loopPoints && data.loopPoints.length >= 3 ? data.loopPoints : null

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
        invalidate()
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
      const incomingSegmentTypes = data.segmentTypes || []
      drawClosedLoopSegments(loopPoints, incomingSegmentTypes)
      closedLoopPointsRef.current = loopPoints.map((p) => p.clone())
      if (plyMeshRef.current && plyMeshRef.current.geometry) {
        const positions = plyMeshRef.current.geometry.getAttribute('position');
        const colors = plyMeshRef.current.geometry.getAttribute('color');

        if (positions && colors) {

          if (!plyMeshRef.current.geometry.userData.originalColors) {
            plyMeshRef.current.geometry.userData.originalColors = colors.clone();
          }

          const matrixWorld = plyMeshRef.current.matrix.clone();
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
                invalidate();
              };

              paintChunk();
            }
          }
        }
      }

      invalidate();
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
  }, [clearAllSceneArtifacts, clearClosedLoop, clearMeshBoundaryLines, clearSlopeLines, clearSlopeBoundaryLines, displayHoles, displayMeshBoundaryLines, displaySlopeBoundaryLines, drawClosedLoopSegments, drawSlopeLines, expandSelectionRegion, generateBoundaryLines, generateMeshBoundaryLines, generatePLYContent, markPointByCoordinates, restoreOriginalVertexColors, setClosedLoopVisible, setSelectionData]);
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('click', onMouseClick)
    canvas.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('mouseup', onMouseUp)

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown)
      canvas.removeEventListener('click', onMouseClick)
      canvas.removeEventListener('mousemove', onMouseMove)
      canvas.removeEventListener('mouseup', onMouseUp)
    }
  }, [gl, onMouseClick, onMouseDown, onMouseMove, onMouseUp])
  useEffect(() => {
    if (!sceneRef.current) return

    clearModelCutSample()
    const showModelCutSample =
      shouldUseModelCutSample() &&
      modelCutUploadStatus === "success" &&
      modelCutStatus !== "success" &&
      modelCutSample.length > 0
    const isWaitingForCutResult =
      modelCutStatus === "success" &&
      Boolean(modelCutResultUrl) &&
      loadedModelUrlRef.current !== modelCutResultUrl

    if (plyMeshRef.current) {
      plyMeshRef.current.visible = !showModelCutSample && !isWaitingForCutResult
    }
    if (!showModelCutSample) {
      invalidate()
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
    const maxDimension = Math.max(size.x, size.y, size.z, 1)
    const sampleOpacity = getCurrentModelOpacity()
    const material = new THREE.PointsMaterial({
      color: 0x64748b,
      size: Math.max(maxDimension / 650, 0.03),
      sizeAttenuation: true,
      transparent: sampleOpacity < 1,
      opacity: sampleOpacity,
      depthWrite: sampleOpacity >= 1,
    })
    const sampleObject = new THREE.Points(geometry, material)
    sampleObject.renderOrder = 1100
    sceneRef.current.add(sampleObject)
    modelCutSampleRef.current = sampleObject

    fitCameraToObject(sampleObject)

    return () => {
      clearModelCutSample()
      if (plyMeshRef.current) plyMeshRef.current.visible = true
    }
  }, [
    modelCutProjectEnabled,
    modelCutUploadStatus,
    modelCutStatus,
    modelCutResultUrl,
    modelCutSample,
    clearModelCutSample,
    fitCameraToObject,
  ])
  useEffect(() => {
    if (!sceneRef.current) return
    renderModelCutSelection(modelCutSelectedPoints)
    return () => clearModelCutSelectionObjects()
  }, [
    modelCutSelectedPoints,
    renderModelCutSelection,
    clearModelCutSelectionObjects,
  ])
  useEffect(() => {
    gl.domElement.style.cursor = modelCutIsSelecting ? "crosshair" : "grab"
    if (modelCutIsSelecting) slopePointSelectionModeRef.current.enabled = false
  }, [gl, modelCutIsSelecting])
  useEffect(() => {
    if (sceneRef.current) {
      loadContent();
    }
  }, [plyFileUrl, fileType, loadContent]);
  return (
    <>
      <PerspectiveCamera
        ref={perspectiveCameraRef}
        fov={42}
        near={0.05}
        far={2000}
        position={[5, 5, 2]}
        up={[0, 0, 1]}
      />
      <OrthographicCamera
        ref={orthographicCameraRef}
        near={0.05}
        far={2000}
        position={[5, 5, 2]}
        up={[0, 0, 1]}
        left={-10}
        right={10}
        top={10}
        bottom={-10}
      />
      <group ref={sceneRef} />
      <color attach="background" args={[0xf5f7fa]} />
      <ambientLight intensity={0.28} />
      <hemisphereLight args={[0xffffff, 0x66736a, 0.72]} />
      <directionalLight color={0xfff7e8} position={[6, -8, 10]} intensity={1.15} />
      <directionalLight color={0xdbeafe} position={[-5, 4, 6]} intensity={0.28} />
      <TerrainPostProcessing />
      <OrbitControls
        ref={controlsRef}
        camera={camera}
        makeDefault
        enableDamping
        dampingFactor={0.05}
        enableRotate={projectionMode === "perspective"}
        rotateSpeed={1}
        minPolarAngle={projectionMode === "perspective" ? 0.02 : 0}
        maxPolarAngle={projectionMode === "perspective" ? Math.PI / 2 - 0.01 : Math.PI}
        minAzimuthAngle={-Infinity}
        maxAzimuthAngle={Infinity}
        screenSpacePanning
        mouseButtons={projectionMode === "perspective"
          ? {
              LEFT: THREE.MOUSE.ROTATE,
              MIDDLE: THREE.MOUSE.DOLLY,
              RIGHT: THREE.MOUSE.PAN,
            }
          : {
              LEFT: THREE.MOUSE.PAN,
              MIDDLE: THREE.MOUSE.DOLLY,
              RIGHT: THREE.MOUSE.PAN,
            }}
        touches={projectionMode === "perspective"
          ? {
              ONE: THREE.TOUCH.ROTATE,
              TWO: THREE.TOUCH.DOLLY_PAN,
            }
          : {
              ONE: THREE.TOUCH.PAN,
              TWO: THREE.TOUCH.DOLLY_PAN,
            }}
        onStart={() => setRendererPixelRatio(true)}
        onEnd={() => {
          setRendererPixelRatio(false)
          updateScaleBar()
        }}
        onChange={() => {
          updateScaleBar()
          invalidate()
        }}
      />
      <GizmoHelper alignment="bottom-left" margin={[88, 88]}>
        <CanvasOrientationGizmo onSelect={setCameraDirection} />
      </GizmoHelper>
    </>
  )
}

const getOrderedBoundaryPoints = (boundary: { points: number[][]; lines?: number[][] }) => {
  if (!boundary.lines?.length) return boundary.points

  const adjacency = new Map<number, number[]>()
  boundary.lines.forEach(([start, end]) => {
    if (!Number.isInteger(start) || !Number.isInteger(end)) return
    if (!boundary.points[start] || !boundary.points[end] || start === end) return
    adjacency.set(start, [...(adjacency.get(start) ?? []), end])
    adjacency.set(end, [...(adjacency.get(end) ?? []), start])
  })
  if (adjacency.size === 0) return boundary.points

  const start = [...adjacency.entries()].find(([, neighbors]) => neighbors.length === 1)?.[0]
    ?? boundary.lines[0][0]
  const orderedIndices: number[] = []
  const visitedEdges = new Set<string>()
  let current: number | undefined = start

  while (current !== undefined) {
    orderedIndices.push(current)
    const next = (adjacency.get(current) ?? []).find((candidate) => {
      const edgeKey = current! < candidate ? `${current}-${candidate}` : `${candidate}-${current}`
      return !visitedEdges.has(edgeKey)
    })
    if (next === undefined) break
    const edgeKey = current < next ? `${current}-${next}` : `${next}-${current}`
    visitedEdges.add(edgeKey)
    current = next
    if (current === start) break
  }

  return orderedIndices.map((index) => boundary.points[index]).filter(Boolean)
}

export default function Canvas3D({ canvasRef, isActive = true }: Canvas3DProps) {
  const internalCanvasRef = useRef<HTMLDivElement>(null)
  const hostRef = canvasRef ?? internalCanvasRef
  const fileType = useModelStore((state) => state.fileType)
  const [displayMode, setDisplayMode] = useState<TerrainDisplayMode>(() => {
    const savedMode = eventBus.getState("terrainDisplayMode")
    return savedMode === "elevation" || savedMode === "slope" ? savedMode : "source"
  })
  const [pointSizePreset, setPointSizePreset] = useState<PointSizePreset>("balanced")
  const [terrainRepresentation, setTerrainRepresentation] = useState<TerrainLoadDetails["representation"] | null>(null)
  const [projectionMode, setProjectionMode] = useState<ProjectionMode>(() => (
    eventBus.getState("useOrthographicView") === true ? "orthographic" : "perspective"
  ))
  const [viewRequest, setViewRequest] = useState<ViewRequest>(() => {
    const savedView = eventBus.getState("orthographicView")
    const view: StandardView = savedView === "top" || savedView === "side" ? savedView : "front"
    return eventBus.getState("useOrthographicView") === true
      ? { id: 0, view }
      : { id: 0, view: "isometric" }
  })
  const [scaleBar, setScaleBar] = useState<ScaleBarState>({ label: "1 m", width: 100 })
  const [shouldRender, setShouldRender] = useState(() => {
    return eventBus.getState('shouldRender') || false
  })

  useEffect(() => {
    const renderSubscription = eventBus.on('startCanvasRendering', () => {
      setShouldRender(true)
      eventBus.setState('shouldRender', true)
    })
    const stateSubscription = eventBus.on('shouldRenderChanged', (value) => {
      setShouldRender(Boolean(value))
    })

    return () => {
      renderSubscription()
      stateSubscription()
    }
  }, [])

  useEffect(() => {
    const off = eventBus.on("terrainDisplayModeChanged", (mode: TerrainDisplayMode) => {
      if (["source", "elevation", "slope"].includes(mode)) setDisplayMode(mode)
    })
    return off
  }, [])

  useEffect(() => {
    const off = eventBus.on("modelLoadComplete", (details?: TerrainLoadDetails) => {
      setTerrainRepresentation(details?.representation ?? null)
    })
    const offClear = eventBus.on("clearModel", () => setTerrainRepresentation(null))
    return () => {
      off()
      offClear()
    }
  }, [])

  const requestStandardView = useCallback((view: StandardView) => {
    setProjectionMode(view === "isometric" ? "perspective" : "orthographic")
    setViewRequest((current) => ({ id: current.id + 1, view }))
  }, [])

  useEffect(() => {
    const off = eventBus.on("standardViewRequested", (view: StandardView) => {
      if (["isometric", "top", "front", "side"].includes(view)) requestStandardView(view)
    })
    return off
  }, [requestStandardView])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div
        ref={hostRef}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          background: "#f1f2f6",
          borderRadius: "8px",
        }}
      >
        {shouldRender && (
          <Canvas
            camera={{
              fov: 42,
              near: 0.05,
              far: 2000,
              position: [5, 5, 2],
              up: [0, 0, 1],
            }}
            dpr={[1, MAX_RENDER_PIXEL_RATIO]}
            frameloop="demand"
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'high-performance',
              preserveDrawingBuffer: false,
            }}
            style={{ width: '100%', height: '100%' }}
          >
            <Canvas3DScene
              isActive={isActive}
              displayMode={displayMode}
              projectionMode={projectionMode}
              pointSizePreset={pointSizePreset}
              viewRequest={viewRequest}
              onScaleBarChange={setScaleBar}
            />
          </Canvas>
        )}
      </div>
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
      {terrainRepresentation === "points" && (
        <div
          role="group"
          aria-label="点云密度"
          style={{
            position: "absolute",
            top: "46px",
            left: "108px",
            zIndex: 2,
            display: "flex",
            gap: "2px",
            padding: "3px",
            borderRadius: "4px",
            background: "rgba(255,255,255,0.92)",
            boxShadow: "0 1px 4px rgba(15,23,42,0.16)",
          }}
        >
          {([
            ["fine", "精细"],
            ["balanced", "平衡"],
            ["dense", "致密"],
          ] as Array<[PointSizePreset, string]>).map(([preset, label]) => {
            const active = pointSizePreset === preset
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={active}
                onClick={() => setPointSizePreset(preset)}
                style={{
                  height: "24px",
                  minWidth: "42px",
                  padding: "0 8px",
                  border: 0,
                  borderRadius: "3px",
                  background: active ? "#dbeafe" : "transparent",
                  color: "#1f2937",
                  fontSize: "11px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
      <div
        aria-label={`比例尺 ${scaleBar.label}`}
        style={{
          position: 'absolute',
          bottom: '18px',
          left: '50%',
          zIndex: 2,
          transform: 'translateX(-50%)',
          color: '#111827',
          fontSize: '12px',
          fontWeight: 600,
          textAlign: 'center',
          pointerEvents: 'none',
          textShadow: '0 1px 2px rgba(255,255,255,0.9)',
        }}
      >
        <div style={{ marginBottom: '5px' }}>{scaleBar.label}</div>
        <div
          style={{
            position: 'relative',
            width: `${scaleBar.width}px`,
            height: '8px',
            borderTop: '2px solid #111827',
          }}
        >
          <span style={{ position: 'absolute', top: '-5px', left: 0, width: '2px', height: '8px', background: '#111827' }} />
          <span style={{ position: 'absolute', top: '-5px', right: 0, width: '2px', height: '8px', background: '#111827' }} />
        </div>
      </div>
      {displayMode !== "source" && (
        <div
          aria-label={displayMode === "elevation" ? "高程图例" : "坡度图例"}
          style={{
            position: 'absolute',
            right: '18px',
            bottom: '18px',
            zIndex: 2,
            width: '132px',
            padding: '7px 9px',
            borderRadius: '4px',
            background: 'rgba(255,255,255,0.88)',
            boxShadow: '0 1px 4px rgba(15,23,42,0.16)',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              height: '7px',
              background: displayMode === "elevation"
                ? 'linear-gradient(90deg, #315f53 0%, #87945a 50%, #c8b98d 100%)'
                : 'linear-gradient(90deg, #3f7f5f 0%, #d1a64a 50%, #b9473f 100%)',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', color: '#334155', fontSize: '11px' }}>
            <span>{displayMode === "elevation" ? "低" : "0°"}</span>
            <span>{displayMode === "elevation" ? "高" : "90°"}</span>
          </div>
        </div>
      )}
    </div>
  )
}
