import React, { useState } from "react"
import { useStyletron } from "baseui"
import { Trash2 } from "lucide-react"
import eventBus from "~/utils/eventBus"
import { useBlastAreaStore } from "~/store/blastAreaStore"
import { useAutoHoleStore } from "~/store/autoHoleStore"
import { useSiteConditionStore } from "~/store/siteConditionStore"
import { useModelCutStore } from "~/store/modelCutStore"
import ConfirmDialog from "~/views/DesignEditor/components/ConfirmDialog"
import { Z_INDEX } from "~/constants/zIndex"

interface ToolbarProps {
  is3D: boolean
  activeView: "3D" | "2D"
  onViewChange: (viewType: "3D" | "2D") => void
}

const boundaryLegendItems = [
  { label: "自由边界", color: "#16a34a" },
  { label: "可变边界", color: "#2563eb" },
  { label: "永久边界", color: "#dc2626" },
]

export default function Toolbar({ is3D, activeView, onViewChange }: ToolbarProps) {
  const [css] = useStyletron()
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const blastAreaPlaneOpen = useBlastAreaStore((state) => state.blastAreaPlaneOpen)
  const blastAreaPlaneAvailable = useBlastAreaStore((state) => state.blastAreaPlaneAvailable)
  const blastAreaPlaneData = useBlastAreaStore((state) => state.blastAreaPlaneData)
  const resetBlastAreaState = useBlastAreaStore((state) => state.resetState)
  const shouldShowPlaneControls =
    !is3D && blastAreaPlaneOpen && blastAreaPlaneAvailable && Boolean(blastAreaPlaneData)

  const handleClearAll = () => {
    setShowClearConfirm(true)
  }

  const handleCancelClear = () => {
    setShowClearConfirm(false)
  }

  const handleConfirmClear = () => {
    setShowClearConfirm(false)
    try {
      localStorage.removeItem("slope-auto-holes")
      sessionStorage.removeItem("blast-area-store-v2")
      sessionStorage.removeItem("holes_data")
    } catch (error) {
      console.warn("[Toolbar] 清除持久化布孔/爆区数据失败:", error)
    }
    resetBlastAreaState()
    useAutoHoleStore.getState().resetState()
    useSiteConditionStore.getState().resetState()
    useModelCutStore.getState().setSelecting(false)
    useModelCutStore.getState().clearPoints()
    eventBus.emit("clearAllSceneArtifacts")
  }

  const viewButtonStyle = (viewType: "3D" | "2D") => {
    const active = activeView === viewType
    return css({
      flex: "1 1 0",
      minWidth: 0,
      height: "34px",
      padding: "0",
      border: "none",
      borderRadius: "8px",
      backgroundColor: active ? "#2855fc" : "transparent",
      color: active ? "#ffffff" : "#2855fc",
      fontSize: "13px",
      fontWeight: 700,
      cursor: "pointer",
      transition: "background-color 0.2s ease, color 0.2s ease",
      ":hover": {
        backgroundColor: active ? "#3b82f6" : "rgba(96, 165, 250, 0.12)",
      },
    })
  }

  const clearButtonStyle = css({
    flex: "0 0 auto",
    width: "96px",
    height: "34px",
    padding: "0 12px",
    color: "#dc2626",
    backgroundColor: "rgba(254, 242, 242, 0.92)",
    border: "1px solid rgba(252, 165, 165, 0.88)",
    borderRadius: "10px",
    cursor: "pointer",
    transition: "all 0.18s ease",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "5px",
    fontSize: "12px",
    fontWeight: 700,
    whiteSpace: "nowrap",
    ":hover": {
      color: "#ffffff",
      backgroundColor: "#ef4444",
      borderColor: "#ef4444",
      boxShadow: "0 8px 18px rgba(239, 68, 68, 0.22)",
    },
    ":active": {
      transform: "translateY(1px)",
    },
  })

  const legendItemStyle = css({
    display: "flex",
    alignItems: "center",
    gap: "6px",
    minWidth: 0,
    fontSize: "11px",
    fontWeight: 600,
    color: "#475569",
    whiteSpace: "nowrap",
  })

  return (
    <>
      <div
        className={css({
          position: "absolute",
          top: "10px",
          right: "10px",
          width: "max-content",
          maxWidth: "calc(100% - 20px)",
          zIndex: Z_INDEX.blastAreaPlaneChild + 100,
          display: "flex",
          flexDirection: "column",
          gap: "6px",
          padding: "6px",
          backgroundColor: "rgba(255, 255, 255, 0.72)",
          backdropFilter: "blur(18px) saturate(150%)",
          WebkitBackdropFilter: "blur(18px) saturate(150%)",
          border: "1px solid rgba(203, 213, 225, 0.62)",
          borderRadius: "14px",
          boxShadow: "0 10px 28px rgba(15, 23, 42, 0.10)",
          userSelect: "none",
        })}
      >
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            gap: "6px",
          })}
        >
          <div
            className={css({
              display: "flex",
              gap: "3px",
              width: "146px",
              padding: "3px",
              borderRadius: "12px",
              backgroundColor: "rgba(239, 246, 255, 0.72)",
              border: "1px solid rgba(191, 219, 254, 0.72)",
            })}
          >
            <button
              type="button"
              onClick={() => onViewChange("3D")}
              className={viewButtonStyle("3D")}
              title="切换到3D视图"
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => onViewChange("2D")}
              className={viewButtonStyle("2D")}
              title="切换到2D视图"
            >
              2D
            </button>
          </div>

          {!is3D && (
            <button
              type="button"
              onClick={handleClearAll}
              className={clearButtonStyle}
              title="一键清除"
              aria-label="一键清除"
            >
              <Trash2 size={15} />
              <span>一键清除</span>
            </button>
          )}
        </div>

        {shouldShowPlaneControls && (
          <div
            className={css({
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "3px 4px 1px",
              minHeight: "20px",
            })}
          >
            {boundaryLegendItems.map((item) => (
              <div key={item.label} className={legendItemStyle}>
                <span
                  className={css({
                    flex: "0 0 auto",
                    width: "20px",
                    height: "3px",
                    borderRadius: "2px",
                    backgroundColor: item.color,
                    boxShadow: "0 0 0 1px rgba(255,255,255,0.55)",
                  })}
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={showClearConfirm}
        title="确认清除所有数据？"
        description="清除后将移除爆区边界、炮孔等数据，此操作不可撤销。"
        confirmLabel="确认清除"
        onCancel={handleCancelClear}
        onConfirm={handleConfirmClear}
      />
    </>
  )
}
