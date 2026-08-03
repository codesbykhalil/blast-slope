import React, { useState, useRef } from "react"
import * as THREE from "three"
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader"
import { PLYExporter } from "three/examples/jsm/exporters/PLYExporter"
import { Block } from "baseui/block"
import { useStyletron } from "baseui"
import { Slider } from "baseui/slider"
import { Input, SIZE } from "baseui/input"
import { createPortal } from "react-dom"
import { Download, RotateCcw, Trash2, Undo2 } from "lucide-react"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import ConfirmDialog from "~/views/DesignEditor/components/ConfirmDialog"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { useModelStore, FileType } from "~/store/modelStore"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useAutoHoleStore } from "~/store/autoHoleStore"
import { useSiteConditionStore } from "~/store/siteConditionStore"
import { useNetworkStore } from "~/store/networkStore"
import { useModelCutStore } from "~/store/modelCutStore"
import eventBus from "~/utils/eventBus"
import {
  cutModel,
  uploadModelForCut,
} from "~/utils/modelCutClient"
import InteractiveButton from "~/components/Button/InteractiveButton"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"
import {
  panelTitleStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
} from "~/styles/typographyStyles"
import {
  primaryButtonTextStyle,
  primaryButtonStyle,
  primaryDisabledStyle,
  disabledTextStyle,
  buttonColors,
  buttonEffects,
  buttonTypography,
} from "~/styles/buttonStyles"
import {
  propertyInputOverrides,
  propertyLabelStyle,
  propertyPanelStyle,
  propertyRowStyle,
  propertyToggleStyle,
} from "~/styles/paramInputStyles"
import {
  tableCellStyle,
  tableContainerStyle,
  tableHeaderStyle,
  tableStyle,
} from "~/styles/tableStyles"

const MODEL_CUT_SUPPORTED_EXTENSIONS = new Set(["ply", "xyz", "txt", "csv"])
type TerrainDisplayMode = "source" | "elevation" | "slope"
type OrthographicView = "front" | "top" | "side"

type ImportModelDetails = {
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

type ImportFeedback = {
  status: "idle" | "loading" | "success" | "error" | "info"
  fileName?: string
  fileSize?: number
  details?: ImportModelDetails
}

const formatFileSize = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Number((bytes / 1024).toPrecision(3))} KB`
  return `${Number((bytes / (1024 * 1024)).toPrecision(3))} MB`
}

const revokeBlobUrl = (url: string | null) => {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url)
}

const adjustmentActionButtonStyle = {
  flex: "1 1 0",
  minWidth: 0,
  height: "32px",
  padding: "0 10px",
  borderRadius: "16px",
  border: "1px solid rgba(148, 163, 184, 0.32)",
  backgroundColor: "#ffffff",
  color: "#334155",
  fontSize: buttonTypography.fontSize,
  fontWeight: buttonTypography.fontWeightMedium,
  lineHeight: 1,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  boxSizing: "border-box" as const,
  whiteSpace: "nowrap" as const,
  transition: buttonEffects.transition,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  ":hover": {
    backgroundColor: "#f8fafc",
    borderColor: "rgba(148, 163, 184, 0.42)",
  },
  ":active": {
    backgroundColor: "#f1f5f9",
    borderColor: "rgba(148, 163, 184, 0.52)",
  },
}

const adjustmentDeleteButtonStyle = {
  ...adjustmentActionButtonStyle,
  color: buttonColors.danger,
  borderColor: buttonColors.danger,
  ":hover": {
    backgroundColor: "#fff5f5",
    borderColor: buttonColors.dangerHover,
    color: "#d9363e",
  },
  ":active": {
    backgroundColor: "#fff1f0",
    borderColor: "#d9363e",
    color: "#b91c1c",
  },
}

const opacityStepButtonStyle = {
  flex: "0 0 28px",
  width: "28px",
  height: "28px",
  padding: 0,
  border: "1px solid rgba(148, 163, 184, 0.38)",
  borderRadius: "50%",
  backgroundColor: "#ffffff",
  color: "#475569",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  transition: "background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease",
  ":hover": {
    backgroundColor: "#f8fafc",
    borderColor: "#94a3b8",
    color: "#1f2937",
  },
  ":active": {
    backgroundColor: "#f1f5f9",
  },
}

const opacityStepButtonDisabledStyle = {
  ...opacityStepButtonStyle,
  color: "#cbd5e1",
  cursor: "not-allowed",
  backgroundColor: "#f8fafc",
  ":hover": {
    backgroundColor: "#f8fafc",
    borderColor: "rgba(148, 163, 184, 0.38)",
    color: "#cbd5e1",
  },
}

const getInitialModelOpacity = () => {
  const savedOpacity = Number(eventBus.getState("modelOpacity"))
  return Number.isFinite(savedOpacity) ? Math.max(0, Math.min(100, savedOpacity)) : 100
}

const getInitialCoordinateRecalibration = () => eventBus.getState("recalibrateCoordinateSystem") === true

const recalibratePlyToProjectCoordinates = async (file: File) => {
  const loader = new PLYLoader()
  const geometry = loader.parse(await file.arrayBuffer())
  // Source datasets are commonly Y-up. The project uses right-handed Z-up:
  // x' = x, y' = -z, z' = y.
  geometry.rotateX(Math.PI / 2)
  geometry.computeBoundingSphere()

  const hasFaces = Boolean(geometry.getIndex())
  const material = hasFaces
    ? new THREE.MeshBasicMaterial()
    : new THREE.PointsMaterial({ size: 1 })
  const object = hasFaces
    ? new THREE.Mesh(geometry, material)
    : new THREE.Points(geometry, material)
  object.updateMatrixWorld(true)

  try {
    const exported = new PLYExporter().parse(object, () => undefined, {
      binary: true,
      littleEndian: true,
    })
    if (!(exported instanceof ArrayBuffer)) {
      throw new Error("坐标重校准后无法生成 PLY 文件")
    }
    return new File([exported], file.name, {
      type: file.type || "application/octet-stream",
      lastModified: file.lastModified,
    })
  } finally {
    geometry.dispose()
    material.dispose()
  }
}

export default function Import() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const loadingFallbackTimerRef = useRef<number | null>(null)
  const loadingPollTimerRef = useRef<number | null>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)
  const cutAbortRef = useRef<AbortController | null>(null)
  const importLoadingRef = useRef(false)
  const sourceFileRef = useRef<File | null>(null)
  const processFileTokenRef = useRef(0)
  
  const { 
    fileType,
    plyFile,
    plyFileUrl,
    sourceModelUrl,
    setPlyFile, 
    setPlyFileName, 
    setPlyFileUrl, 
    setSourceModelUrl,
    setFileType,
    resetModelState,
  } = useModelStore()
  const modelCut = useModelCutStore()

  const [showLoadingModal, setShowLoadingModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [importFeedback, setImportFeedback] = useState<ImportFeedback>({ status: "idle" })
  const [loadingMessage, setLoadingMessage] = useState("正在导入模型")
  const [modelOpacity, setModelOpacity] = useState(getInitialModelOpacity)
  const [opacityInput, setOpacityInput] = useState(() => String(getInitialModelOpacity()))
  const [recalibrateCoordinateSystem, setRecalibrateCoordinateSystem] = useState(getInitialCoordinateRecalibration)
  const [terrainDisplayMode, setTerrainDisplayMode] = useState<TerrainDisplayMode>(() => {
    const savedMode = eventBus.getState("terrainDisplayMode")
    return savedMode === "elevation" || savedMode === "slope" ? savedMode : "source"
  })
  const [useOrthographicView, setUseOrthographicView] = useState(
    () => eventBus.getState("useOrthographicView") === true
  )
  const [orthographicView, setOrthographicView] = useState<OrthographicView>(() => {
    const savedView = eventBus.getState("orthographicView")
    return savedView === "top" || savedView === "side" ? savedView : "front"
  })
  const modelOpacityRef = useRef(modelOpacity)
  const hasModel = Boolean(plyFile || plyFileUrl)
  const hasRenderableModel = Boolean(plyFileUrl || modelCut.sample.length > 0)
  const hasLoadedModel =
    hasModel &&
    (importFeedback.status === "success" || eventBus.getState("modelLoadStatus") === "complete")

  const clearLoadingTimers = () => {
    if (loadingFallbackTimerRef.current !== null) {
      window.clearTimeout(loadingFallbackTimerRef.current)
      loadingFallbackTimerRef.current = null
    }
    if (loadingPollTimerRef.current !== null) {
      window.clearInterval(loadingPollTimerRef.current)
      loadingPollTimerRef.current = null
    }
  }

  const finishLoading = () => {
    clearLoadingTimers()
    importLoadingRef.current = false
    setShowLoadingModal(false)
  }

  React.useEffect(() => {
    const off = eventBus.on('modelLoadComplete', (details?: ImportModelDetails) => {
      eventBus.emit('modelOpacityChanged', modelOpacityRef.current)
      setImportFeedback((current) => ({
        ...current,
        status: "success",
        details: details ?? current.details,
      }))
      const shouldNotifyImportSuccess = importLoadingRef.current
      setTimeout(() => {
        finishLoading()
        if (shouldNotifyImportSuccess) showGlobalMessage("success", "导入成功")
      }, 300)
    })
    const offError = eventBus.on('modelLoadError', (error) => {
      console.error('[Import] 模型加载失败:', error)
      setImportFeedback((current) => ({
        ...current,
        status: "error",
      }))
      finishLoading()
      if (useModelCutStore.getState().cutStatus === "success") {
        useModelCutStore.getState().failCut("刨切结果模型加载失败")
      }
      showGlobalMessage("error", "模型加载失败")
    })
    const offStatus = eventBus.on('modelLoadStatusChanged', (status) => {
      if (status === 'complete' && !importLoadingRef.current) {
        finishLoading()
      }
      if (status === 'error') {
        finishLoading()
      }
    })

    return () => {
      clearLoadingTimers()
      uploadAbortRef.current?.abort()
      cutAbortRef.current?.abort()
      off()
      offError()
      offStatus()
    }
  }, [])

  React.useEffect(() => {
    const off = eventBus.on("terrainDisplayModeChanged", (mode: TerrainDisplayMode) => {
      if (["source", "elevation", "slope"].includes(mode)) setTerrainDisplayMode(mode)
    })
    return off
  }, [])

  const updateTerrainDisplayMode = (mode: TerrainDisplayMode) => {
    setTerrainDisplayMode(mode)
    eventBus.setState("terrainDisplayMode", mode)
  }

  const updateOrthographicMode = (enabled: boolean) => {
    setUseOrthographicView(enabled)
    eventBus.setState("useOrthographicView", enabled)
    eventBus.emit("standardViewRequested", enabled ? orthographicView : "isometric")
  }

  const updateOrthographicView = (view: OrthographicView) => {
    setOrthographicView(view)
    eventBus.setState("orthographicView", view)
    if (useOrthographicView) eventBus.emit("standardViewRequested", view)
  }

  const updateModelOpacity = (value: number, syncInput = true) => {
    const nextOpacity = Math.round(Math.max(0, Math.min(100, value)))
    modelOpacityRef.current = nextOpacity
    setModelOpacity(nextOpacity)
    if (syncInput) setOpacityInput(String(nextOpacity))
    eventBus.setState("modelOpacity", nextOpacity)
  }

  const updateCoordinateRecalibration = (enabled: boolean) => {
    setRecalibrateCoordinateSystem(enabled)
    eventBus.setState("recalibrateCoordinateSystem", enabled)
    const sourceFile = sourceFileRef.current
    if (sourceFile) void processFile(sourceFile, enabled, false)
  }

  const handleOpacityChange = (value: number[]) => {
    updateModelOpacity(value[0] ?? 100)
  }

  const handleOpacityInputChange = (rawValue: string) => {
    setOpacityInput(rawValue)
    if (rawValue.trim() === "") return

    const numericValue = Number(rawValue)
    if (Number.isFinite(numericValue)) updateModelOpacity(numericValue, false)
  }

  const prepareModelForCut = async (file: File, projectEnabled: boolean) => {
    uploadAbortRef.current?.abort()
    const controller = new AbortController()
    uploadAbortRef.current = controller

    const extension = file.name.toLowerCase().split(".").pop() ?? ""
    const cutStore = useModelCutStore.getState()
    cutStore.setProjectEnabled(projectEnabled)
    cutStore.beginUpload()
    if (!MODEL_CUT_SUPPORTED_EXTENSIONS.has(extension)) {
      cutStore.failUpload(
        "该文件类型暂不支持选取设计区域"
      )
      if (uploadAbortRef.current === controller) uploadAbortRef.current = null
      return
    }

    try {
      const data = await uploadModelForCut(file, { projectEnabled }, controller.signal)
      if (useModelStore.getState().plyFile !== file) return
      useModelCutStore.getState().completeUpload(data)
      eventBus.emit("switchTo3DView")
      if (extension !== "ply") showGlobalMessage("success", "导入成功")
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
      const message = error instanceof Error ? error.message : "模型上传失败"
      useModelCutStore.getState().failUpload(message)
      showGlobalMessage("error", `设计区域准备失败：${message}`)
    } finally {
      if (uploadAbortRef.current === controller) uploadAbortRef.current = null
    }
  }

  /* 坐标模式暂时隐藏，当前导入文件统一按工程坐标处理。
  const handleProjectModeChange = (enabled: boolean) => {
    if (modelCut.projectEnabled === enabled || modelCut.uploadStatus === "loading") return
    modelCut.setProjectEnabled(enabled)
    modelCut.setSelecting(false)
    modelCut.clearPoints()
    modelCut.clearResult()
    if (plyFile) void prepareModelForCut(plyFile, enabled)
  }
  */

  const handleToggleModelCutSelection = () => {
    if (modelCut.uploadStatus !== "success") return
    const sourceExtension = modelCut.filename?.toLowerCase().split(".").pop()
    const selectionUsesSample = modelCut.projectEnabled || !sourceExtension || sourceExtension !== "ply"
    if (selectionUsesSample && modelCut.sample.length === 0) {
      showGlobalMessage("error", "后端未返回抽样点，无法选取设计区域")
      return
    }
    const nextSelecting = !modelCut.isSelecting
    modelCut.setSelecting(nextSelecting)
    if (nextSelecting) eventBus.emit("switchTo3DView")
  }

  const handleRunModelCut = async () => {
    const cutState = useModelCutStore.getState()
    if (!cutState.cloudId || cutState.selectedPoints.length < 3 || cutState.cutStatus === "loading") return

    cutAbortRef.current?.abort()
    const controller = new AbortController()
    cutAbortRef.current = controller
    cutState.beginCut()
    const requestCloudId = cutState.cloudId
    try {
      const result = await cutModel({
        cloudId: requestCloudId,
        blastPoints: cutState.selectedPoints,
        alphaScale: cutState.alphaScale,
        smoothIterations: cutState.smoothIterations,
        maxEdgeFactor: cutState.maxEdgeFactor,
      }, controller.signal)
      if (useModelCutStore.getState().cloudId !== requestCloudId) return
      clearSceneElements()
      useModelCutStore.getState().completeCut(result)
      setPlyFileUrl(result.modelUrl)
      setFileType(FileType.MODEL)
      eventBus.emit("blastAreaOutlineSourceChanged")
      eventBus.emit("startCanvasRendering")
      showGlobalMessage(
        "success",
        "设计区域生成成功"
      )
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
      const message = error instanceof Error ? error.message : "模型刨切失败"
      useModelCutStore.getState().failCut(message)
      showGlobalMessage("error", `设计区域生成失败：${message}`)
    } finally {
      if (cutAbortRef.current === controller) cutAbortRef.current = null
    }
  }

  const handleRestoreSourceModel = () => {
    if (!sourceModelUrl) return
    const sourceExtension = plyFile?.name.toLowerCase().split(".").pop()
    if (sourceExtension === "ply") {
      clearLoadingTimers()
      importLoadingRef.current = false
      setLoadingMessage("正在恢复模型")
      setShowLoadingModal(true)
      eventBus.setState("modelLoadStatus", "loading")
      loadingFallbackTimerRef.current = window.setTimeout(() => {
        finishLoading()
      }, 30000)
    }
    modelCut.setSelecting(false)
    modelCut.clearResult()
    setPlyFileUrl(sourceExtension === "ply" ? sourceModelUrl : null)
    setFileType(FileType.MODEL)
    eventBus.emit("blastAreaOutlineSourceChanged")
    eventBus.emit("startCanvasRendering")
    showGlobalMessage("success", "已恢复剖切前模型")
  }

  const handleDownloadCutModel = () => {
    const downloadUrl = modelCut.result?.downloadUrl
    if (!downloadUrl) return
    const separator = downloadUrl.includes("?") ? "&" : "?"
    window.open(`${downloadUrl}${separator}download=1`, "_blank", "noopener,noreferrer")
  }

  const clearSceneElements = () => {
    try {
      localStorage.removeItem("slope-auto-holes")
      sessionStorage.removeItem("blast-area-store-v2")
      sessionStorage.removeItem("holes_data")
    } catch (error) {
      console.warn("[Import] 清除持久化布孔/爆区数据失败:", error)
    }

    useBlastAreaStore.getState().resetState()
    useAutoHoleStore.getState().resetState()
    useSiteConditionStore.getState().resetState()
    useNetworkStore.getState().resetState()
    useModelCutStore.getState().setSelecting(false)
    useModelCutStore.getState().clearPoints()
    eventBus.setState("meshBoundaryLinesData", [])
    eventBus.emit("clearAllSceneArtifacts")
  }

  const handleClearSceneElements = () => {
    if (!hasModel) return
    clearSceneElements()
    showGlobalMessage("success", "模型元素已清空")
  }

  const handleDeleteModel = () => {
    if (!hasModel) return

    setShowDeleteConfirm(false)
    uploadAbortRef.current?.abort()
    cutAbortRef.current?.abort()
    clearSceneElements()
    new Set([plyFileUrl, sourceModelUrl]).forEach(revokeBlobUrl)
    modelOpacityRef.current = 100
    setModelOpacity(100)
    setOpacityInput("100")
    setImportFeedback({ status: "idle" })
    sourceFileRef.current = null
    setRecalibrateCoordinateSystem(false)
    eventBus.setState("recalibrateCoordinateSystem", false)
    setUseOrthographicView(false)
    eventBus.setState("useOrthographicView", false)
    eventBus.emit("standardViewRequested", "isometric")
    eventBus.setState("modelOpacity", 100)
    useModelCutStore.getState().reset()
    resetModelState()
    eventBus.emit("clearModel")
    eventBus.emit("startCanvasRendering")
    showGlobalMessage("success", "模型已删除")
  }



/**
 * 处理文件上传并设置相关状态的函数
 * @param file - 用户上传的文件对象
 */
  const processFile = async (sourceFile: File, recalibrate = recalibrateCoordinateSystem, rememberSource = true) => {
  const processToken = ++processFileTokenRef.current
  if (rememberSource) sourceFileRef.current = sourceFile
  uploadAbortRef.current?.abort()
  cutAbortRef.current?.abort()
  const extension = sourceFile.name.toLowerCase().split('.').pop()
  const shouldRecalibrate = recalibrate && extension === "ply"
  setLoadingMessage(shouldRecalibrate ? "正在校准模型" : "正在导入模型")
  if (shouldRecalibrate) {
    importLoadingRef.current = true
    setShowLoadingModal(true)
  }

  let file = sourceFile
  if (shouldRecalibrate) {
    try {
      file = await recalibratePlyToProjectCoordinates(sourceFile)
      if (processToken !== processFileTokenRef.current) return
    } catch (error) {
      if (processToken !== processFileTokenRef.current) return
      setImportFeedback({
        status: "error",
        fileName: sourceFile.name,
        fileSize: sourceFile.size,
      })
      finishLoading()
      showGlobalMessage("error", error instanceof Error ? error.message : "坐标重校准失败")
      return
    }
  }
  if (processToken !== processFileTokenRef.current) return
  const previousModelState = useModelStore.getState()
  const projectEnabled = false
  new Set([previousModelState.plyFileUrl, previousModelState.sourceModelUrl]).forEach(revokeBlobUrl)
  clearSceneElements()
  eventBus.emit('clearModel')

  const fileUrl = URL.createObjectURL(file)
  const processedExtension = file.name.toLowerCase().split('.').pop()
  const canLoadDirectly = processedExtension === 'ply'

  setImportFeedback({
    status: canLoadDirectly ? "loading" : "info",
    fileName: file.name,
    fileSize: file.size,
  })

  importLoadingRef.current = canLoadDirectly
  setShowLoadingModal(canLoadDirectly)
  eventBus.setState('modelLoadStatus', canLoadDirectly ? 'loading' : 'complete')
  clearLoadingTimers()
  if (canLoadDirectly) {
    loadingPollTimerRef.current = window.setInterval(() => {
      const status = eventBus.getState('modelLoadStatus')
      const currentModelFileName = sessionStorage.getItem('currentModelFileName')
      if (status === 'complete' || currentModelFileName === fileUrl) finishLoading()
      if (status === 'error') finishLoading()
    }, 300)
    loadingFallbackTimerRef.current = window.setTimeout(() => {
      console.warn('[Import] 模型加载完成事件超时，自动关闭导入弹窗')
      finishLoading()
    }, 30000)
  }

  setPlyFile(file)
  setPlyFileName(file.name)
  setPlyFileUrl(canLoadDirectly ? fileUrl : null)
  setSourceModelUrl(fileUrl)

  if (canLoadDirectly || !fileType || fileType === FileType.NONE) setFileType(FileType.MODEL)

  eventBus.emit('startCanvasRendering')
  void prepareModelForCut(file, projectEnabled)

  if (fileInputRef.current) fileInputRef.current.value = ''
}

  // 处理文件选择
const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0]
  if (!file) return
   void processFile(file)
}

  const modelCutReady = modelCut.uploadStatus === "success" && Boolean(modelCut.cloudId)
  const canSelectModelCut = modelCutReady && hasLoadedModel && modelCut.cutStatus !== "loading"
  const canRunModelCut =
    modelCutReady && modelCut.selectedPoints.length >= 3 && modelCut.cutStatus !== "loading"
  const renderModelCutParamInput = (
    label: string,
    key: "alphaScale" | "smoothIterations" | "maxEdgeFactor",
    min: number,
    step: number
  ) => (
    <Block $style={propertyRowStyle}>
      <span style={propertyLabelStyle}>{label}</span>
      <Input
        type="number"
        min={min}
        step={step}
        value={String(modelCut[key])}
        size={SIZE.compact}
        disabled={modelCut.cutStatus === "loading"}
        onChange={(event) => {
          const numeric = Number(event.currentTarget.value)
          if (!Number.isFinite(numeric)) return
          const nextValue = key === "smoothIterations" ? Math.floor(numeric) : numeric
          modelCut.setParameters({ [key]: Math.max(min, nextValue) })
        }}
        overrides={propertyInputOverrides}
      />
    </Block>
  )

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* 顶部标题区域 */}
      <Block>
        <Block
          $style={{
            display: "flex",
            alignItems: "center",
            fontWeight: 500,
            justifyContent: "space-between",
            padding: "1.4rem 1.5rem 0.6rem",
            position: "relative",
            zIndex: 0,  // 确保标题区域不会遮挡按钮
          }}
        >
          
          <Block
              $style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                paddingBottom: "7px",
                marginBottom: "0px"
              }}
            >
            <span style={panelTitleNumberStyle}>1</span>
            <span style={panelTitleStyle}>导入地形</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>
      
      {/* 可滚动的内容区域 */}
      <Scrollable>
        <Block padding={"0 1.5rem 0"}>
          
          {/* 文件导入区域 */}
          <Block marginBottom="0.75rem" marginTop="0.25rem">
            <InteractiveButton
              variant="primary"
              disabled={modelCut.uploadStatus === "loading" || modelCut.cutStatus === "loading"}
              onClick={() => {
                // 设置文件输入框的accept属性为所有支持的文件类型
                if (fileInputRef.current) {
                  fileInputRef.current.accept = ".ply,.xyz,.txt,.pts,.csv,.pcd,.gltf,.json,.bin,.jpg,.jpeg,.png,.gif,.bmp"
                }
                // 触发文件选择
                fileInputRef.current?.click()
              }}
            >
              <div style={primaryButtonTextStyle}>
                {modelCut.uploadStatus === "loading" ? "准备中..." : "导入文件"}
              </div>
            </InteractiveButton>
            
       
            
            {/* 隐藏的文件输入 */}
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              style={{ display: "none" }}
            />

            {importFeedback.status !== "idle" && (
              <Block
                aria-live="polite"
                $style={{
                  marginTop: "10px",
                  padding: "8px 10px",
                  borderLeft: `3px solid ${buttonColors.primary}`,
                  backgroundColor: "#f8fafc",
                  color: "#334155",
                  fontSize: "11px",
                  lineHeight: 1.5,
                }}
              >
                {importFeedback.fileName && (
                  <div>
                    文件：{importFeedback.fileName}（{formatFileSize(importFeedback.fileSize ?? 0)}）
                  </div>
                )}
                {importFeedback.details && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                      gap: "2px 10px",
                      marginTop: "4px",
                    }}
                  >
                    <span>格式：{importFeedback.details.format}</span>
                    <span>
                      结构：{importFeedback.details.representation === "mesh" ? "三角网格" : "点云"}
                    </span>
                    <span>顶点：{importFeedback.details.vertexCount.toLocaleString()}</span>
                    <span>
                      face：{importFeedback.details.hasFaces
                        ? importFeedback.details.faceCount.toLocaleString()
                        : "无"}
                    </span>
                    <span>仅顶点：{importFeedback.details.hasFaces ? "否" : "是"}</span>
                    <span>顶点 RGB：{importFeedback.details.hasVertexColors ? "有" : "无"}</span>
                    <span>法线：{importFeedback.details.hasNormals ? "有" : "无"}</span>
                    <span style={{ gridColumn: "1 / -1" }}>
                      尺寸：X {Number((importFeedback.details.bounds.max[0] - importFeedback.details.bounds.min[0]).toPrecision(4))}，
                      Y {Number((importFeedback.details.bounds.max[1] - importFeedback.details.bounds.min[1]).toPrecision(4))}，
                      Z {Number((importFeedback.details.bounds.max[2] - importFeedback.details.bounds.min[2]).toPrecision(4))}
                    </span>
                    {importFeedback.details.representation === "points" &&
                      importFeedback.details.renderedVertexCount !== importFeedback.details.vertexCount && (
                        <span>
                          实际渲染：{importFeedback.details.renderedVertexCount.toLocaleString()}
                        </span>
                      )}
                  </div>
                )}
              </Block>
            )}
            
          
          </Block>

          {hasLoadedModel && (
            <>
          <Block marginTop="0.75rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>调整设置</span>
            </Block>

            <Block
              $style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                minHeight: "32px",
              }}
            >
              <span
                style={{
                  flex: "0 0 42px",
                  color: "#475569",
                  fontSize: "12px",
                  fontWeight: 500,
                }}
              >
                透明度
              </span>
              <Block $style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "6px" }}>
                <Block $style={{ flex: 1, minWidth: 0 }}>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    marks={false}
                    disabled={!hasRenderableModel}
                    value={[modelOpacity]}
                    onChange={({ value }) => handleOpacityChange(value)}
                    overrides={{
                      InnerThumb: () => null,
                      ThumbValue: () => null,
                      TickBar: () => null,
                      Track: {
                        style: {
                          paddingLeft: 0,
                          paddingRight: 0,
                        },
                      },
                      Thumb: {
                        style: {
                          width: "14px",
                          height: "14px",
                        },
                      },
                    }}
                  />
                </Block>
                <div
                  style={{
                    flex: "0 0 52px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    border: `1px solid ${hasRenderableModel ? "#cbd5e1" : "#e2e8f0"}`,
                    borderRadius: "4px",
                    backgroundColor: hasRenderableModel ? "#ffffff" : "#f8fafc",
                    overflow: "hidden",
                    justifyContent: "center",
                  }}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="模型透明度百分比"
                    disabled={!hasRenderableModel}
                    value={opacityInput}
                    onChange={(event) => handleOpacityInputChange(event.currentTarget.value)}
                    onBlur={() => setOpacityInput(String(modelOpacity))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur()
                    }}
                    onWheel={(event) => event.currentTarget.blur()}
                    style={{
                      flex: "0 0 30px",
                      width: "30px",
                      minWidth: 0,
                      height: "100%",
                      padding: 0,
                      border: 0,
                      outline: 0,
                      backgroundColor: "transparent",
                      color: hasRenderableModel ? "#334155" : "#94a3b8",
                      fontSize: "11px",
                      fontWeight: 500,
                      textAlign: "center",
                      fontVariantNumeric: "tabular-nums",
                      boxSizing: "border-box",
                    }}
                  />
                  <span
                    style={{
                      flex: "0 0 10px",
                      color: hasRenderableModel ? "#64748b" : "#94a3b8",
                      fontSize: "11px",
                    }}
                  >
                    %
                  </span>
                </div>
              </Block>
            </Block>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                minHeight: "32px",
                marginTop: "8px",
                color: "#475569",
                fontSize: "12px",
                cursor: sourceFileRef.current?.name.toLowerCase().endsWith(".ply") && modelCut.uploadStatus !== "loading" ? "pointer" : "not-allowed",
              }}
            >
              <span
                style={{
                  flex: 1,
                  color: "#475569",
                  fontSize: "12px",
                  fontWeight: 500,
                }}
              >
                是否重新校准坐标系
              </span>
              <input
                type="checkbox"
                checked={recalibrateCoordinateSystem}
                disabled={!sourceFileRef.current?.name.toLowerCase().endsWith(".ply") || modelCut.uploadStatus === "loading" || modelCut.cutStatus === "loading"}
                className={css(propertyToggleStyle)}
                onChange={(event) => updateCoordinateRecalibration(event.currentTarget.checked)}
              />
            </label>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                minHeight: "32px",
                marginTop: "8px",
                color: "#475569",
                fontSize: "12px",
                fontWeight: 500,
                cursor: hasRenderableModel ? "pointer" : "not-allowed",
              }}
            >
              <span style={{ flex: 1 }}>是否采用正交视图</span>
              <input
                type="checkbox"
                checked={useOrthographicView}
                disabled={!hasRenderableModel}
                className={css(propertyToggleStyle)}
                onChange={(event) => updateOrthographicMode(event.currentTarget.checked)}
              />
            </label>

            {useOrthographicView && (
              <Block
                $style={{
                  display: "grid",
                  gridTemplateColumns: "42px minmax(0, 1fr)",
                  alignItems: "center",
                  gap: "8px",
                  marginTop: "4px",
                }}
              >
                <span style={propertyLabelStyle}>视图</span>
                <div
                  role="group"
                  aria-label="正交视图方向"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    padding: "2px",
                    borderRadius: "4px",
                    backgroundColor: "#f1f5f9",
                  }}
                >
                  {([
                    ["front", "正视"],
                    ["top", "俯视"],
                    ["side", "侧视"],
                  ] as Array<[OrthographicView, string]>).map(([view, label]) => {
                    const active = orthographicView === view
                    return (
                      <button
                        key={view}
                        type="button"
                        disabled={!hasRenderableModel}
                        aria-pressed={active}
                        onClick={() => updateOrthographicView(view)}
                        style={{
                          height: "28px",
                          padding: "0 6px",
                          border: 0,
                          borderRadius: "3px",
                          backgroundColor: active ? "#ffffff" : "transparent",
                          color: hasRenderableModel ? (active ? "#111827" : "#64748b") : "#94a3b8",
                          fontSize: "11px",
                          fontWeight: active ? 600 : 500,
                          cursor: hasRenderableModel ? "pointer" : "not-allowed",
                          boxShadow: active ? "0 1px 2px rgba(15, 23, 42, 0.1)" : "none",
                        }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </Block>
            )}


            <Block
              $style={{
                display: "grid",
                gridTemplateColumns: "42px minmax(0, 1fr)",
                alignItems: "center",
                gap: "8px",
                marginTop: "8px",
              }}
            >
              <span style={propertyLabelStyle}>着色</span>
              <div
                role="group"
                aria-label="地形显示模式"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  padding: "2px",
                  borderRadius: "4px",
                  backgroundColor: "#f1f5f9",
                }}
              >
                {([
                  ["source", "原色"],
                  ["elevation", "高程"],
                  ["slope", "坡度"],
                ] as Array<[TerrainDisplayMode, string]>).map(([mode, label]) => {
                  const active = terrainDisplayMode === mode
                  return (
                    <button
                      key={mode}
                      type="button"
                      disabled={!hasRenderableModel}
                      aria-pressed={active}
                      onClick={() => updateTerrainDisplayMode(mode)}
                      style={{
                        height: "28px",
                        padding: "0 6px",
                        border: 0,
                        borderRadius: "3px",
                        backgroundColor: active ? "#ffffff" : "transparent",
                        color: hasRenderableModel ? (active ? "#111827" : "#64748b") : "#94a3b8",
                        fontSize: "11px",
                        fontWeight: active ? 600 : 500,
                        cursor: hasRenderableModel ? "pointer" : "not-allowed",
                        boxShadow: active ? "0 1px 2px rgba(15, 23, 42, 0.1)" : "none",
                      }}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </Block>



            {hasModel && (
              <Block $style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={handleClearSceneElements}
                  className={css(adjustmentActionButtonStyle)}
                >
                  清空内容
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className={css(adjustmentDeleteButtonStyle)}
                >
                  删除模型
                </button>
              </Block>
            )}
          </Block>

          <Block marginTop="1rem" marginBottom="0.75rem">
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>爆破区域智能识别</span>
            </Block>

            {/* 坐标模式暂时隐藏，当前导入文件统一按工程坐标处理。
            <Block
              $style={{
                display: "grid",
                gridTemplateColumns: "72px minmax(0, 1fr)",
                alignItems: "center",
                gap: "8px",
                marginBottom: "8px",
              }}
            >
              <span style={propertyLabelStyle}>坐标模式</span>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  padding: "2px",
                  borderRadius: "4px",
                  backgroundColor: "#f1f5f9",
                }}
              >
                {([
                  { label: "工程坐标", enabled: false },
                  { label: "经纬度投影", enabled: true },
                ] as const).map((option) => {
                  const active = modelCut.projectEnabled === option.enabled
                  return (
                    <button
                      key={option.label}
                      type="button"
                      disabled={modelCut.uploadStatus === "loading" || modelCut.cutStatus === "loading"}
                      onClick={() => handleProjectModeChange(option.enabled)}
                      className={css({
                        height: "28px",
                        padding: "0 6px",
                        border: 0,
                        borderRadius: "3px",
                        backgroundColor: active ? "#ffffff" : "transparent",
                        color: active ? "#1f2937" : "#64748b",
                        fontSize: "11px",
                        fontWeight: active ? 600 : 500,
                        cursor: "pointer",
                        boxShadow: active ? "0 1px 2px rgba(15, 23, 42, 0.1)" : "none",
                      })}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </Block>
            */}

            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
              <button
                type="button"
                disabled={!canSelectModelCut}
                onClick={handleToggleModelCutSelection}
                className={css({
                  ...adjustmentActionButtonStyle,
                  flex: "1 1 auto",
                  width: "100%",
                  height: "34px",
                  minHeight: "34px",
                  padding: "8px 12px",
                  borderRadius: "18px",
                  fontWeight: 600,
                  color: canSelectModelCut ? (modelCut.isSelecting ? "#ffffff" : "#334155") : "#9CA3AF",
                  borderColor: canSelectModelCut
                    ? (modelCut.isSelecting ? "#2563eb" : "rgba(148, 163, 184, 0.32)")
                    : "#E5E7EB",
                  backgroundColor: canSelectModelCut
                    ? (modelCut.isSelecting ? "#2563eb" : "#ffffff")
                    : "#E5E7EB",
                  cursor: canSelectModelCut ? "pointer" : "not-allowed",
                  opacity: 1,
                  ":hover": canSelectModelCut
                    ? {
                        backgroundColor: modelCut.isSelecting ? "#1d4ed8" : "#f8fafc",
                        borderColor: modelCut.isSelecting ? "#1d4ed8" : "rgba(148, 163, 184, 0.42)",
                      }
                    : {},
                })}
              >
                {modelCut.isSelecting ? "完成选取" : "选取爆区"}
              </button>
              {modelCut.selectedPoints.length > 0 && (
                <>
                  <button
                    type="button"
                    aria-label="撤销上一个剖切区域点"
                    title="撤销选点"
                    disabled={modelCut.cutStatus === "loading"}
                    onClick={modelCut.undoPoint}
                    className={css(
                      modelCut.cutStatus === "loading"
                        ? opacityStepButtonDisabledStyle
                        : opacityStepButtonStyle
                    )}
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="清空剖切区域点"
                    title="清空选点"
                    disabled={modelCut.cutStatus === "loading"}
                    onClick={modelCut.clearPoints}
                    className={css(
                      modelCut.cutStatus === "loading"
                        ? opacityStepButtonDisabledStyle
                        : opacityStepButtonStyle
                    )}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>

            {modelCut.selectedPoints.length > 0 && (
              <div style={{ ...tableContainerStyle, maxHeight: "150px", overflowY: "auto", marginBottom: "8px" }}>
                <table style={{ ...tableStyle, tableLayout: "fixed" }}>
                  <thead>
                    <tr>
                      <th style={{ ...tableHeaderStyle, width: "34px" }}>序号</th>
                      <th style={tableHeaderStyle}>X</th>
                      <th style={tableHeaderStyle}>Y</th>
                      <th style={tableHeaderStyle}>Z</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modelCut.selectedPoints.map((point, index) => (
                      <tr key={`${index}:${point.x}:${point.y}:${point.z}`}>
                        <td style={tableCellStyle}>{index + 1}</td>
                        <td style={tableCellStyle}>{point.x.toFixed(3)}</td>
                        <td style={tableCellStyle}>{point.y.toFixed(3)}</td>
                        <td style={tableCellStyle}>{point.z.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <details style={{ marginBottom: "8px" }}>
              <summary
                style={{
                  padding: "5px 0",
                  color: "#64748b",
                  fontSize: "11px",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                高级参数
              </summary>
              <Block $style={propertyPanelStyle}>
                {renderModelCutParamInput("边界倍数", "alphaScale", 0.1, 0.1)}
                {renderModelCutParamInput("平滑次数", "smoothIterations", 0, 1)}
                {renderModelCutParamInput("最大边长倍数", "maxEdgeFactor", 0.1, 0.1)}
              </Block>
            </details>

            <div
              className={css(canRunModelCut ? primaryButtonStyle : primaryDisabledStyle)}
              onClick={canRunModelCut ? () => { void handleRunModelCut() } : undefined}
              style={{ cursor: canRunModelCut ? "pointer" : "not-allowed" }}
            >
              <div style={canRunModelCut ? primaryButtonTextStyle : disabledTextStyle}>
                {modelCut.cutStatus === "loading" ? "生成中..." : "生成剖切区域"}
              </div>
            </div>

            {modelCut.result && (
              <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={handleRestoreSourceModel}
                  className={css(adjustmentActionButtonStyle)}
                >
                  <RotateCcw size={13} style={{ marginRight: "5px" }} />
                  恢复模型
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCutModel}
                  className={css(adjustmentActionButtonStyle)}
                >
                  <Download size={13} style={{ marginRight: "5px" }} />
                  下载结果
                </button>
              </div>
            )}
          </Block>
            </>
          )}

        </Block>
      </Scrollable>
      
      {/* 加载弹窗 */}
      {showLoadingModal && createPortal(
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000,
            backdropFilter: "blur(4px)"
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "16px",
              padding: "32px 40px",
              minWidth: "320px",
              maxWidth: "400px",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.3)",
              textAlign: "center"
            }}
          >
            {/* 加载动画 */}
            <div style={{ marginBottom: "20px" }}>
              <div
                style={{
                  width: "60px",
                  height: "60px",
                  margin: "0 auto",
                  border: "4px solid #f0f0f0",
                  borderTop: "4px solid #2855fc",
                  borderRadius: "50%",
                  animation: "spin 1s linear infinite"
                }}
              />
              <style>{`
                @keyframes spin {
                  0% { transform: rotate(0deg); }
                  100% { transform: rotate(360deg); }
                }
              `}</style>
            </div>
            
            {/* 标题 */}
            <div style={{ 
              fontSize: "18px", 
              fontWeight: 600, 
              color: "#1a1a1a",
              marginBottom: "16px"
            }}>
              {loadingMessage}
            </div>
          </div>
        </div>,
        document.body
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        title="确认删除模型？"
        description="删除后将同时清除模型、爆区边界和炮孔等数据，此操作不可撤销。"
        confirmLabel="确认删除"
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteModel}
      />
    </Block>
  )
}
