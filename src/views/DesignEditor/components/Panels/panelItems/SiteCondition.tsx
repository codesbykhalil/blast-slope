import React, { useEffect, useMemo, useRef, useState } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Input, SIZE } from "baseui/input"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import eventBus from "~/utils/eventBus"
import {
  dataInputStyle,
  labelStyle,
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleBarStyle,
  sectionTitleStyle,
} from "~/styles/typographyStyles"
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle,
} from "~/styles/buttonStyles"

type SectionKey = "drilling" | "cutting"
type DrillingKey = "diameter" | "advance" | "radio" | "density" | "burstSpeed"
type CuttingKey =
  | "cuttingDc"
  | "cuttingNum"
  | "cuttingRow"
  | "cuttingN"
  | "radio2"
  | "decoupledHoleLength"

interface ParameterDesignState {
  drilling: Record<DrillingKey, string>
  cutting: Record<CuttingKey, string>
}

interface CollapsibleSectionProps {
  title: React.ReactNode
  sectionKey: SectionKey
  children: React.ReactNode
  stepNumber: number
  isLastStep?: boolean
}

interface DropdownInputProps {
  value: string
  onChange: (value: string) => void
  options: string[]
  unit?: string
}

interface NativeTableSelectProps {
  label: string
  value: string
  displayValue: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  placeholder?: string
  displayLeft?: string
}

const initialParameterState: ParameterDesignState = {
  drilling: {
    diameter: "42",
    advance: "3.5",
    radio: "1",
    density: "1100",
    burstSpeed: "4100",
  },
  cutting: {
    cuttingDc: "40",
    cuttingNum: "5",
    cuttingRow: "3",
    cuttingN: "1",
    radio2: "0",
    decoupledHoleLength: "",
  },
}

const emptyParameterState: ParameterDesignState = {
  drilling: {
    diameter: "",
    advance: "",
    radio: "",
    density: "",
    burstSpeed: "",
  },
  cutting: {
    cuttingDc: "",
    cuttingNum: "",
    cuttingRow: "",
    cuttingN: "",
    radio2: "",
    decoupledHoleLength: "",
  },
}

const nativeTableSelectOptionStyle = {
  textAlign: "center" as const,
  color: "#000000",
  backgroundColor: "#ffffff",
  fontSize: dataInputStyle.fontSize,
  fontWeight: dataInputStyle.fontWeight,
}

const tableSectionTitleStyle = {
  ...sectionTitleStyle,
  color: "#111827",
}

const tableLabelTextStyle = {
  ...labelStyle,
  color: "#000000",
}

const tableValueTextStyle = {
  ...dataInputStyle,
  color: "#000000",
}

const preventWheelChange = (event: React.WheelEvent<HTMLInputElement>) => {
  event.currentTarget.blur()
}

const getInputWithUnitOverrides = (): any => ({
  Root: {
    style: {
      width: "100%",
      backgroundColor: "transparent",
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      outline: "none",
      transition: "all 0.3s ease",
      display: "flex",
      alignItems: "center",
      position: "relative",
      minHeight: "32px",
    },
  },
  Input: {
    style: {
      backgroundColor: "transparent",
      color: tableValueTextStyle.color,
      fontSize: tableValueTextStyle.fontSize,
      fontWeight: tableValueTextStyle.fontWeight,
      lineHeight: tableValueTextStyle.lineHeight,
      paddingTop: "8px",
      paddingBottom: "8px",
      paddingLeft: "10px",
      paddingRight: "10px",
      minHeight: "32px",
      outline: "none",
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      transition: "all 0.3s ease",
      textAlign: "center",
      position: "absolute",
      left: "50%",
      transform: "translateX(-50%)",
      width: "calc(100% - 56px)",
      maxWidth: "calc(100% - 56px)",
      boxSizing: "border-box",
      ":focus": {
        outline: "none",
        border: "none",
        borderStyle: "none",
        borderWidth: "0",
        boxShadow: "none",
      },
    },
    props: {
      onWheel: preventWheelChange,
    },
  },
  InputContainer: {
    style: {
      backgroundColor: "transparent",
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      flex: "1",
      minWidth: "0",
      display: "flex",
      alignItems: "center",
      position: "relative",
      minHeight: "32px",
    },
  },
  EndEnhancer: {
    style: {
      backgroundColor: "transparent",
      paddingRight: "12px",
      paddingLeft: "0",
      color: tableValueTextStyle.color,
      fontSize: tableValueTextStyle.fontSize,
      fontWeight: tableValueTextStyle.fontWeight,
      lineHeight: tableValueTextStyle.lineHeight,
      border: "none",
      borderStyle: "none",
      borderWidth: "0",
      boxShadow: "none",
      transition: "all 0.3s ease",
      minHeight: "32px",
      display: "flex",
      alignItems: "center",
      justifyContent: "flex-end",
      textAlign: "right",
      position: "absolute",
      right: "0",
      top: "0",
      bottom: "0",
      width: "56px",
      minWidth: "56px",
      maxWidth: "56px",
    },
  },
})

function cloneParameterState(state: ParameterDesignState) {
  return {
    drilling: { ...state.drilling },
    cutting: { ...state.cutting },
  }
}

function DropdownInput({ value, onChange, options, unit = "mm" }: DropdownInputProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputId = useMemo(() => `diameter-input-${Math.random().toString(36).slice(2)}`, [])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen])

  useEffect(() => {
    if (isOpen && containerRef.current && dropdownRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect()
      dropdownRef.current.style.top = `${containerRect.bottom + window.scrollY}px`
      dropdownRef.current.style.left = `${containerRect.left + window.scrollX}px`
      dropdownRef.current.style.width = `${containerRect.width}px`
    }
  }, [isOpen])

  const handleOptionClick = (option: string) => {
    onChange(option)
    setIsOpen(false)
    const inputElement = document.getElementById(inputId) as HTMLInputElement
    inputElement?.blur()
  }

  return (
    <>
      <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
        <Input
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          onFocus={() => setIsOpen(true)}
          size={SIZE.compact}
          type="text"
          overrides={{
            ...getInputWithUnitOverrides(),
            Input: {
              style: getInputWithUnitOverrides().Input.style,
              props: {
                id: inputId,
                onWheel: preventWheelChange,
              },
            },
            EndEnhancer: {
              style: {
                ...getInputWithUnitOverrides().EndEnhancer.style,
                paddingRight: "28px",
              },
            },
          }}
          endEnhancer={() => unit}
        />
        <span
          style={{
            position: "absolute",
            right: "12px",
            top: "50%",
            transform: "translateY(-50%)",
            pointerEvents: "none",
            fontSize: "10px",
            color: tableValueTextStyle.color,
            zIndex: 2,
          }}
        >
          ▼
        </span>
      </div>
      {isOpen && (
        <div
          ref={dropdownRef}
          style={{
            position: "fixed",
            backgroundColor: "#ffffff",
            border: "1px solid #ddd",
            borderRadius: "4px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            zIndex: 10000,
            maxHeight: "200px",
            overflowY: "auto",
            marginTop: "2px",
          }}
        >
          {options.map((option) => (
            <div
              key={option}
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                handleOptionClick(option)
              }}
              onMouseDown={(event) => {
                event.preventDefault()
                event.stopPropagation()
              }}
              style={{
                padding: "6px 10px",
                cursor: "pointer",
                textAlign: "center",
                fontSize: tableValueTextStyle.fontSize,
                fontWeight: tableValueTextStyle.fontWeight,
                lineHeight: tableValueTextStyle.lineHeight,
                color: "#000000",
                backgroundColor: "#ffffff",
                pointerEvents: "auto",
                zIndex: 1001,
              }}
              onMouseEnter={(event) => {
                event.currentTarget.style.backgroundColor = "#ffffff"
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.backgroundColor = "#ffffff"
              }}
            >
              {option}
              {unit}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function CollapsibleSection({ title, children }: CollapsibleSectionProps) {
  const [css] = useStyletron()

  return (
    <div className={css({ marginBottom: "30px", display: "flex", overflow: "visible" })}>
      <div className={css({ width: "100%", overflow: "visible" })}>
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            padding: "0 0 12px 0",
            backgroundColor: "transparent",
            overflow: "visible",
          })}
        >
          <div
            className={css({
              fontWeight: tableSectionTitleStyle.fontWeight,
              fontSize: tableSectionTitleStyle.fontSize,
              lineHeight: tableSectionTitleStyle.lineHeight,
              letterSpacing: tableSectionTitleStyle.letterSpacing,
              color: tableSectionTitleStyle.color,
              width: "100%",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            })}
          >
            <span
              style={{
                ...sectionTitleBarStyle,
                backgroundColor: "#111827",
              }}
            ></span>
            {title}
          </div>
        </div>

        <div className={css({ padding: "0", backgroundColor: "transparent", overflow: "visible" })}>
          {children}
        </div>
      </div>
    </div>
  )
}

function TableShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        backgroundColor: "white",
        fontSize: tableValueTextStyle.fontSize,
        fontWeight: tableValueTextStyle.fontWeight,
        lineHeight: tableValueTextStyle.lineHeight,
        overflow: "visible",
      }}
    >
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          overflow: "visible",
        }}
      >
        <colgroup>
          <col style={{ width: "96px" }} />
          <col style={{ width: "auto" }} />
        </colgroup>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function LabelCell({ children }: { children: React.ReactNode }) {
  return (
    <td
      style={{
        padding: "6px 8px",
        border: "1px solid #ddd",
        backgroundColor: "#f8f8fb",
        fontSize: tableLabelTextStyle.fontSize,
        fontWeight: tableLabelTextStyle.fontWeight,
        lineHeight: tableLabelTextStyle.lineHeight,
        color: tableLabelTextStyle.color,
        width: "96px",
        textAlign: "center",
        verticalAlign: "middle",
      }}
    >
      {children}
    </td>
  )
}

function ValueCell({
  children,
  select = false,
}: {
  children: React.ReactNode
  select?: boolean
}) {
  return (
    <td
      style={{
        padding: "0",
        border: "1px solid #ddd",
        position: select ? "relative" : undefined,
        overflow: select ? "visible" : undefined,
        verticalAlign: select ? "middle" : undefined,
      }}
    >
      {children}
    </td>
  )
}

function InputRow({
  label,
  value,
  onChange,
  unit,
  type = "number",
  overrides,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  unit?: string
  type?: React.HTMLInputTypeAttribute
  overrides?: any
}) {
  return (
    <tr>
      <LabelCell>{label}</LabelCell>
      <ValueCell>
        <Input
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          endEnhancer={unit ? () => unit : undefined}
          size={SIZE.compact}
          type={type}
          overrides={overrides ?? getInputWithUnitOverrides()}
        />
      </ValueCell>
    </tr>
  )
}

function NativeTableSelect({
  label,
  value,
  displayValue,
  onChange,
  options,
  placeholder = "请选择",
  displayLeft = "50%",
}: NativeTableSelectProps) {
  return (
    <tr>
      <LabelCell>{label}</LabelCell>
      <ValueCell select>
        <div
          style={{
            position: "relative",
            width: "100%",
            overflow: "visible",
            zIndex: 1000,
            minHeight: "32px",
            display: "flex",
            alignItems: "center",
          }}
        >
          <select
            className="site-condition-native-select"
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
            style={{
              display: "block",
              width: "100%",
              padding: "6px 56px 6px 0",
              border: "none",
              backgroundColor: "transparent",
              fontSize: tableValueTextStyle.fontSize,
              fontWeight: tableValueTextStyle.fontWeight,
              lineHeight: tableValueTextStyle.lineHeight,
              color: "transparent",
              height: "32px",
              cursor: "pointer",
              outline: "none",
              appearance: "none",
              WebkitAppearance: "none",
              MozAppearance: "none",
              position: "relative",
              zIndex: 1000,
            }}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value} style={nativeTableSelectOptionStyle}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <span
          style={{
            position: "absolute",
            left: displayLeft,
            top: "50%",
            transform: "translate(-50%, -50%)",
            pointerEvents: "none",
            fontSize: tableValueTextStyle.fontSize,
            fontWeight: tableValueTextStyle.fontWeight,
            lineHeight: tableValueTextStyle.lineHeight,
            color: "#000000",
            zIndex: 2,
            textAlign: "center",
            whiteSpace: "nowrap",
            maxWidth: "calc(100% - 56px)",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {displayValue || placeholder}
        </span>
        <span
          style={{
            position: "absolute",
            right: "12px",
            top: "50%",
            transform: "translateY(-50%)",
            pointerEvents: "none",
            fontSize: "10px",
            color: "#000000",
            zIndex: 2,
          }}
        >
          ▼
        </span>
      </ValueCell>
    </tr>
  )
}

export default function SiteCondition() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()

  const [params, setParams] = useState<ParameterDesignState>(() => cloneParameterState(initialParameterState))
  const [calculationText, setCalculationText] = useState("请填写现场工况参数，点击计算后将在此处展示后端返回的计算结果。")
  const [hasCalculated, setHasCalculated] = useState(false)
  const [isCalculating, setIsCalculating] = useState(false)

  const setDrilling = (nextDrilling: ParameterDesignState["drilling"]) => {
    setParams((current) => {
      const next = cloneParameterState(current)
      next.drilling = nextDrilling
      if (current.drilling.diameter !== nextDrilling.diameter) {
        next.cutting.cuttingDc = nextDrilling.diameter
      }
      return next
    })
    setHasCalculated(false)
  }

  const setCutting = (nextCutting: ParameterDesignState["cutting"]) => {
    setParams((current) => ({
      ...current,
      cutting: nextCutting.radio2 === "0" ? { ...nextCutting, decoupledHoleLength: "" } : nextCutting,
    }))
    setHasCalculated(false)
  }

  const { drilling, cutting } = params
  const requiredValues = [
    drilling.diameter,
    drilling.advance,
    drilling.radio,
    drilling.density,
    drilling.burstSpeed,
    cutting.cuttingDc,
    cutting.cuttingNum,
    cutting.cuttingRow,
    cutting.cuttingN,
    cutting.radio2,
  ]

  const hasValidParamData =
    requiredValues.every((value) => value.trim() !== "") &&
    (cutting.radio2 !== "1" || cutting.decoupledHoleLength.trim() !== "")

  const handleCalculate = () => {
    if (!hasValidParamData || isCalculating) return

    setIsCalculating(true)
    setTimeout(() => {
      setCalculationText(
        [
          "计算结果预览",
          `钻孔与炸药：炮孔直径 ${drilling.diameter} mm，台阶高度 ${drilling.advance} m，炸药密度 ${drilling.density} kg/cm³，爆速 ${drilling.burstSpeed} m/s`,
          `主爆孔设置：装药直径 ${cutting.cuttingDc} mm，主爆孔级数 ${cutting.cuttingNum}，主爆孔高度 ${cutting.cuttingRow} m，调整系数 ${cutting.cuttingN}`,
          `是否解炮：${cutting.radio2 === "1" ? `是，解炮深度 ${cutting.decoupledHoleLength} m` : "否"}`,
          "后续接入后端后，此处将展示真实推荐参数、校核结论或风险提示。",
        ].join("\n")
      )
      setHasCalculated(true)
      setIsCalculating(false)
    }, 250)
  }

  useEffect(() => {
    const handleClearAll = () => {
      setParams(cloneParameterState(emptyParameterState))
      setCalculationText("请填写现场工况参数，点击计算后将在此处展示后端返回的计算结果。")
      setHasCalculated(false)
    }
    const unsubscribe = eventBus.on("clearAllSceneArtifacts", handleClearAll)
    return () => unsubscribe()
  }, [])

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <style>{`
        .site-condition-native-select option,
        .site-condition-native-select option:hover,
        .site-condition-native-select option:checked,
        .site-condition-native-select option:focus {
          color: #000000 !important;
          background-color: #ffffff !important;
          box-shadow: 0 0 0 9999px #ffffff inset !important;
        }
      `}</style>
      <Block>
        <Block
          $style={{
            display: "flex",
            alignItems: "center",
            fontWeight: 500,
            justifyContent: "space-between",
            padding: "1.4rem 1.5rem 0.6rem",
          }}
        >
          <Block
            $style={{
              ...panelTitleContainerStyle,
              paddingBottom: "7px",
              marginBottom: "0px",
            }}
          >
            <span style={panelTitleNumberStyle}>8</span>
            <span style={panelTitleStyle}>现场工况与参数设计</span>
          </Block>
          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>
      </Block>

      <Scrollable>
        <Block padding="0 1.5rem 0">
          <CollapsibleSection title="钻孔与炸药" sectionKey="drilling" stepNumber={2}>
            <TableShell>
              <tr>
                <LabelCell>炮孔直径</LabelCell>
                <ValueCell select>
                  <DropdownInput
                    value={drilling.diameter}
                    onChange={(value) => setDrilling({ ...drilling, diameter: value })}
                    options={["42", "50"]}
                    unit="mm"
                  />
                </ValueCell>
              </tr>
              <InputRow label="台阶高度" value={drilling.advance} onChange={(value) => setDrilling({ ...drilling, advance: value })} unit="m" />
              <NativeTableSelect
                label="炸药类型"
                value={drilling.radio}
                onChange={(value) => setDrilling({ ...drilling, radio: value })}
                displayValue={
                  drilling.radio === "2"
                    ? "32mm/长300mm成品乳化炸药"
                    : drilling.radio === "1"
                      ? "38mm/长300mm成品乳化炸药"
                      : ""
                }
                placeholder="请选择炸药类型"
                options={[
                  { value: "2", label: "32mm/长300mm成品乳化炸药" },
                  { value: "1", label: "38mm/长300mm成品乳化炸药" },
                ]}
              />
              <InputRow label="炸药密度" value={drilling.density} onChange={(value) => setDrilling({ ...drilling, density: value })} unit="kg/cm³" />
              <InputRow label="炸药爆速" value={drilling.burstSpeed} onChange={(value) => setDrilling({ ...drilling, burstSpeed: value })} unit="m/s" />
            </TableShell>
          </CollapsibleSection>

          <CollapsibleSection title="主爆孔设置" sectionKey="cutting" stepNumber={3}>
            <TableShell>
              <InputRow label="装药直径" value={cutting.cuttingDc} onChange={(value) => setCutting({ ...cutting, cuttingDc: value })} unit="mm" type="text" />
              <NativeTableSelect
                label="主爆孔级数"
                value={cutting.cuttingNum}
                onChange={(value) => setCutting({ ...cutting, cuttingNum: value })}
                displayValue={cutting.cuttingNum}
                placeholder="请选择主爆孔级数"
                displayLeft="calc(50% - 8px)"
                options={["7", "6", "5", "4", "3", "2", "1"].map((value) => ({ value, label: value }))}
              />
              <InputRow label="主爆孔高度" value={cutting.cuttingRow} onChange={(value) => setCutting({ ...cutting, cuttingRow: value })} unit="m" />
              <InputRow
                label="调整系数"
                value={cutting.cuttingN}
                onChange={(value) => setCutting({ ...cutting, cuttingN: value })}
                overrides={{
                  ...getInputWithUnitOverrides(),
                  Input: {
                    style: {
                      ...getInputWithUnitOverrides().Input.style,
                      left: "calc(50% - 6px)",
                    },
                    props: {
                      onWheel: preventWheelChange,
                    },
                  },
                }}
              />
              <NativeTableSelect
                label="是否解炮"
                value={cutting.radio2}
                onChange={(value) => setCutting({ ...cutting, radio2: value })}
                displayValue={cutting.radio2 === "1" ? "是" : cutting.radio2 === "0" ? "否" : ""}
                displayLeft="calc(50% - 8px)"
                options={[
                  { value: "1", label: "是" },
                  { value: "0", label: "否" },
                ]}
              />
              {cutting.radio2 === "1" && (
                <InputRow
                  label="解炮深度"
                  value={cutting.decoupledHoleLength}
                  onChange={(value) => setCutting({ ...cutting, decoupledHoleLength: value })}
                  unit="m"
                />
              )}
            </TableShell>
          </CollapsibleSection>

          <Block
            $style={{
              position: "sticky",
              bottom: 0,
              backgroundColor: "#ffffff",
              zIndex: 2,
              padding: "8px 0 12px",
            }}
          >
            <div
              onClick={handleCalculate}
              className={css(hasValidParamData && !isCalculating ? primaryButtonStyle : primaryDisabledStyle)}
              style={{ cursor: hasValidParamData && !isCalculating ? "pointer" : "not-allowed" }}
            >
              <div style={hasValidParamData && !isCalculating ? primaryButtonTextStyle : disabledTextStyle}>
                {isCalculating ? "计算中..." : "点击计算"}
              </div>
            </div>

            <Block
              marginTop="10px"
              $style={{
                border: hasCalculated ? "1px solid #b7ebc6" : "1px dashed #cfd8e3",
                backgroundColor: hasCalculated ? "#f4fff7" : "#f8fafc",
                color: "#000000",
                borderRadius: "10px",
                padding: "10px 12px",
                fontSize: "12px",
                lineHeight: 1.6,
                whiteSpace: "pre-line",
                minHeight: "64px",
              }}
            >
              {calculationText}
            </Block>
          </Block>
        </Block>
      </Scrollable>
    </Block>
  )
}
