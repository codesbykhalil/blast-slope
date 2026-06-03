import React, { useLayoutEffect, useMemo } from "react"
import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  shift,
  useDismiss,
  useFloating,
  useInteractions,
  useMergeRefs,
} from "@floating-ui/react"
import type { Placement } from "@floating-ui/react"
import { Z_INDEX } from "~/constants/zIndex"

export type BlastPopoverSegmentType = "FREE_FACE" | "VARIABLE" | "PERMANENT"

export interface BlastSegmentTypePopoverProps {
  open: boolean
  /** 视口坐标：折线弧长中点（Floating 参考点） */
  refClientX: number
  refClientY: number
  placement: Placement
  zIndex?: number
  segmentTypes: BlastPopoverSegmentType[]
  selectedSegmentIndex: number
  onSegmentTypeChange: (type: BlastPopoverSegmentType) => void
  onRequestClose: () => void
  title?: string
  options: BlastPopoverSegmentType[]
  optionLabels: Record<BlastPopoverSegmentType, string>
}

export const BlastSegmentTypePopover = React.forwardRef<HTMLDivElement, BlastSegmentTypePopoverProps>(
  function BlastSegmentTypePopover(
    {
      open,
      refClientX,
      refClientY,
      placement,
      zIndex = Z_INDEX.floatingPopover,
      segmentTypes,
      selectedSegmentIndex,
      onSegmentTypeChange,
      onRequestClose,
      title = "线段类型",
      options,
      optionLabels,
    },
    forwardedRef
  ) {
    const selectRef = React.useRef<HTMLSelectElement>(null)

    const virtualReference = useMemo(
      () => ({
        getBoundingClientRect() {
          return DOMRect.fromRect({
            x: refClientX,
            y: refClientY,
            width: 0,
            height: 0,
          })
        },
      }),
      [refClientX, refClientY]
    )

    const { refs, floatingStyles, context, update } = useFloating({
      open,
      onOpenChange: (next) => {
        if (!next) onRequestClose()
      },
      placement,
      middleware: [
        offset(12),
        flip({ padding: 8, crossAxis: true, fallbackAxisSideDirection: "start" }),
        shift({ padding: 8 }),
      ],
      elements: {
        reference: virtualReference,
      },
      whileElementsMounted: autoUpdate,
    })

    const dismiss = useDismiss(context, {
      escapeKey: true,
      outsidePress: false,
    })
    const { getFloatingProps } = useInteractions([dismiss])

    const mergedFloatingRef = useMergeRefs([refs.setFloating, forwardedRef])

    useLayoutEffect(() => {
      if (open) update()
    }, [open, refClientX, refClientY, placement, update])

    useLayoutEffect(() => {
      if (!open) return
      const id = requestAnimationFrame(() => {
        selectRef.current?.focus({ preventScroll: true })
      })
      return () => cancelAnimationFrame(id)
    }, [open, refClientX, refClientY, selectedSegmentIndex])

    if (!open) return null

    const titleId = "blast-segment-type-popover-title"

    return (
      <FloatingPortal id="blast-segment-type-popover-root">
        <div
          ref={mergedFloatingRef}
          style={{
            ...floatingStyles,
            zIndex,
            width: "240px",
            background: "rgba(255,255,255,0.95)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            border: "1px solid rgba(229,231,235,1)",
            borderRadius: "10px",
            padding: "12px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
          }}
          role="dialog"
          aria-modal={false}
          aria-labelledby={titleId}
          {...getFloatingProps()}
        >
          <div id={titleId} style={{ fontSize: 14, fontWeight: 600, color: "#333" }}>
            {title}
          </div>
          <select
            ref={selectRef}
            value={segmentTypes[selectedSegmentIndex] || "FREE_FACE"}
            onChange={(e) => {
              onSegmentTypeChange(e.target.value as BlastPopoverSegmentType)
            }}
            aria-label={title}
            style={{
              width: "100%",
              height: "34px",
              borderRadius: "8px",
              border: "1px solid rgba(209,213,219,1)",
              background: "#ffffff",
              padding: "0 10px",
              fontSize: 13,
              color: "#111827",
              outline: "none",
              marginTop: 8,
            }}
          >
            {options.map((t) => (
              <option key={t} value={t}>
                {optionLabels[t]}
              </option>
            ))}
          </select>
        </div>
      </FloatingPortal>
    )
  }
)
