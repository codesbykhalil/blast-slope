import React, { CSSProperties, useEffect, useState } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Input, SIZE } from "baseui/input"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import eventBus from "~/utils/eventBus"
import siteConditionApi, { SaveSiteConditionRequest } from "~/api/siteCondition"
import { useUserStore } from "~/store/userStore"
import ProjectManager from "~/utils/projectManager"
import { getProjectData, syncProjectDataFromStores, updateProjectData } from "~/utils/projectDataManager"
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

type SectionKey = "explosive" | "mainHole" | "perimeterHole" | "bufferHole"
type ExplosiveKey = "type" | "density" | "velocity" | "heat"
type MainHoleKey = "diameter" | "chargeDiameter" | "unitConsumption" | "densityCoefficient"
type PerimeterHoleKey = "diameter" | "chargeDiameter" | "overDepthCoefficient" | "type"
type BufferHoleKey = "diameter" | "chargeDiameter" | "overDepthCoefficient"

interface ParameterDesignState {
  explosive: Record<ExplosiveKey, string>
  mainHole: Record<MainHoleKey, string>
  perimeterHole: Record<PerimeterHoleKey, string>
  bufferHole: Record<BufferHoleKey, string>
}

interface CollapsibleSectionProps {
  title: React.ReactNode
  sectionKey: SectionKey
  children: React.ReactNode
  stepNumber: number
  isLastStep?: boolean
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
  explosive: {
    type: "emulsion",
    density: "1100",
    velocity: "4100",
    heat: "3200",
  },
  mainHole: {
    diameter: "90",
    chargeDiameter: "70",
    unitConsumption: "",
    densityCoefficient: "1.25",
  },
  perimeterHole: {
    diameter: "90",
    chargeDiameter: "50",
    overDepthCoefficient: "0.15",
    type: "presplit",
  },
  bufferHole: {
    diameter: "90",
    chargeDiameter: "50",
    overDepthCoefficient: "0.1",
  },
}

const emptyParameterState: ParameterDesignState = {
  explosive: {
    type: "",
    density: "",
    velocity: "",
    heat: "",
  },
  mainHole: {
    diameter: "",
    chargeDiameter: "",
    unitConsumption: "",
    densityCoefficient: "",
  },
  perimeterHole: {
    diameter: "",
    chargeDiameter: "",
    overDepthCoefficient: "",
    type: "",
  },
  bufferHole: {
    diameter: "",
    chargeDiameter: "",
    overDepthCoefficient: "",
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
    explosive: { ...state.explosive },
    mainHole: { ...state.mainHole },
    perimeterHole: { ...state.perimeterHole },
    bufferHole: { ...state.bufferHole },
  }
}

const explosiveTypeLabels: Record<string, string> = {
  emulsion: "乳化炸药",
  anfo: "铵油炸药",
}

const perimeterTypeLabels: Record<string, string> = {
  presplit: "预裂孔",
  smooth: "光面孔",
}

const toNumber = (value: string, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const getCurrentUserId = () => {
  const { currentUser, userInfo } = useUserStore.getState()
  return currentUser?.id
    ?? userInfo?.data?.id
    ?? userInfo?.data?.user_id
    ?? userInfo?.data?.userId
    ?? userInfo?.data?.user_info?.id
    ?? userInfo?.data?.user_info?.user_id
    ?? userInfo?.data?.user_info?.userId
    ?? userInfo?.map?.user_id
    ?? userInfo?.map?.id
    ?? userInfo?.map?.userId
}

const getBlastAreaId = () => {
  const storedBlastAreaId = sessionStorage.getItem("blastAreaId")
  if (storedBlastAreaId) return storedBlastAreaId

  try {
    const blastAreaStore = sessionStorage.getItem("blast-area-storage") || sessionStorage.getItem("blast-area")
    if (blastAreaStore) {
      const parsed = JSON.parse(blastAreaStore)
      return parsed.state?.blastAreaId ?? parsed.state?.id ?? parsed.blast_area_id ?? parsed.id ?? 90001
    }
  } catch (error) {
    console.warn("读取爆区ID失败，使用默认值:", error)
  }

  return 90001
}

const getBlastLevel = () => {
  const projectData = getProjectData()
  if (projectData.explosibility_lassification) {
    return projectData.explosibility_lassification
  }

  try {
    const blastLevelStore = sessionStorage.getItem("blast-level")
    if (blastLevelStore) {
      const parsed = JSON.parse(blastLevelStore)
      return parsed.state?.blastLevel
        ?? parsed.state?.selectedLevel
        ?? parsed.state?.explosibilityClassification
        ?? "易爆"
    }
  } catch (error) {
    console.warn("读取爆破等级失败，使用默认值:", error)
  }

  return "易爆"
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
              fontSize: tableSectionTitleStyle.fontSize as any,
              lineHeight: tableSectionTitleStyle.lineHeight,
              letterSpacing: tableSectionTitleStyle.letterSpacing as any,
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

  const setExplosive = (nextExplosive: ParameterDesignState["explosive"]) => {
    setParams((current) => ({
      ...current,
      explosive: nextExplosive,
    }))
    setHasCalculated(false)
  }

  const setMainHole = (nextMainHole: ParameterDesignState["mainHole"]) => {
    setParams((current) => ({
      ...current,
      mainHole: nextMainHole,
    }))
    setHasCalculated(false)
  }

  const setPerimeterHole = (nextPerimeterHole: ParameterDesignState["perimeterHole"]) => {
    setParams((current) => ({
      ...current,
      perimeterHole: nextPerimeterHole,
    }))
    setHasCalculated(false)
  }

  const setBufferHole = (nextBufferHole: ParameterDesignState["bufferHole"]) => {
    setParams((current) => ({
      ...current,
      bufferHole: nextBufferHole,
    }))
    setHasCalculated(false)
  }

  const { explosive, mainHole, perimeterHole, bufferHole } = params
  const requiredValues = [
    explosive.type,
    explosive.density,
    explosive.velocity,
    explosive.heat,
    mainHole.diameter,
    mainHole.chargeDiameter,
    mainHole.densityCoefficient,
    perimeterHole.diameter,
    perimeterHole.chargeDiameter,
    perimeterHole.overDepthCoefficient,
    perimeterHole.type,
    bufferHole.diameter,
    bufferHole.chargeDiameter,
    bufferHole.overDepthCoefficient,
  ]

  const hasValidParamData = requiredValues.every((value) => value.trim() !== "")

  const handleCalculate = async () => {
    if (!hasValidParamData || isCalculating) return

    setIsCalculating(true)
    try {
      syncProjectDataFromStores()
      const projectData = getProjectData()
      const projectId = projectData.id ?? ProjectManager.getProjectId()
      const userId = getCurrentUserId()

      if (!projectId) {
        throw new Error("未获取到项目ID，请先创建项目")
      }

      if (userId === undefined || userId === null || userId === "") {
        throw new Error("未获取到用户ID，请重新登录后再计算")
      }

      const adminProjectId = projectData.adminProjectId
      const adminProjectName = projectData.adminProjectName || projectData.projectName || ""
      const subprojectId = projectData.subprojectId
      const subprojectName = projectData.subprojectName || projectData.tunnelName || ""
      const workAreaId = projectData.workAreaId
      const workAreaName = projectData.workArea || ""
      const stakeNumber = projectData.pileNumber || ""

      if (!adminProjectId || !subprojectId || !workAreaId) {
        throw new Error("项目工程信息不完整，请重新创建项目后再计算")
      }

      //类型注解 请求的工况保存的类型要求
      const payload: SaveSiteConditionRequest = {
        project_id: projectId,
        user_id: userId,
        admin_project_id: adminProjectId,
        admin_project_name: adminProjectName,
        subproject_id: subprojectId,
        subproject_name: subprojectName,
        work_area_id: workAreaId,
        work_area_name: workAreaName,
        stake_number: stakeNumber,
        blast_area_id: getBlastAreaId(),
        explosive_type: explosiveTypeLabels[explosive.type] || explosive.type,
        explosive_density: toNumber(explosive.density),
        detonation_velocity: toNumber(explosive.velocity),
        explosion_heat: toNumber(explosive.heat),
        main_hole_diameter: toNumber(mainHole.diameter),
        main_charge_diameter: toNumber(mainHole.chargeDiameter),
        main_specific_consumption: toNumber(mainHole.unitConsumption),
        main_hole_spacing_ratio: toNumber(mainHole.densityCoefficient),
        perimeter_hole_diameter: toNumber(perimeterHole.diameter),
        perimeter_charge_diameter: toNumber(perimeterHole.chargeDiameter),
        perimeter_overdrill_coeff: toNumber(perimeterHole.overDepthCoefficient),
        perimeter_type: perimeterTypeLabels[perimeterHole.type] || perimeterHole.type,
        buffer_hole_diameter: toNumber(bufferHole.diameter),
        blast_level: getBlastLevel(),
        rock_species: projectData.rockId ?? null,
        rock_strength: projectData.ucs ?? null,
        rock_structure: projectData.structureScore ?? null,
        rock_structure_face: projectData.structuralPlaneScore ?? null,
      }

      const response = await siteConditionApi.saveProjects(payload)
      const result = response.data?.data ?? response.data

      console.log("保存好的工况信息:", result)

      updateProjectData({
        holeDiameter: payload.main_hole_diameter / 1000,
        explosiveDensity: payload.explosive_density,
        d: payload.detonation_velocity,
      })

      setCalculationText(
        [
          "计算结果预览",
          `炸药：类型 ${payload.explosive_type}，密度 ${explosive.density} kg/m³，爆速 ${explosive.velocity} m/s，爆热 ${explosive.heat} kJ/kg`,
          `主爆孔：炮孔直径 ${mainHole.diameter} mm，装药直径 ${mainHole.chargeDiameter} mm，炸药单耗 ${mainHole.unitConsumption || "未填写"} kg/m³，炮孔密集系数 ${mainHole.densityCoefficient}`,
          `周边孔：炮孔直径 ${perimeterHole.diameter} mm，炸药直径 ${perimeterHole.chargeDiameter} mm，超深系数 ${perimeterHole.overDepthCoefficient}，类型 ${payload.perimeter_type}`,
          `缓冲孔：炮孔直径 ${bufferHole.diameter} mm，炸药直径 ${bufferHole.chargeDiameter} mm，超深系数 ${bufferHole.overDepthCoefficient}`,
          "后续接入后端后，此处将展示真实推荐参数、校核结论或风险提示。",
        ].join("\n")
      )
      setHasCalculated(true)
    } catch (error: any) {
      console.error("保存现场工况失败:", error)
      setCalculationText(error?.message || "保存现场工况失败，请稍后重试。")
      setHasCalculated(false)
    } finally {
      setIsCalculating(false)
    }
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
            }as any}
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
          <CollapsibleSection title="炸药" sectionKey="explosive" stepNumber={2}>
            <TableShell>
              <NativeTableSelect
                label="炸药类型"
                value={explosive.type}
                onChange={(value) => setExplosive({ ...explosive, type: value })}
                displayValue={
                  explosive.type === "emulsion"
                    ? "乳化炸药"
                    : explosive.type === "anfo"
                      ? "铵油炸药"
                      : ""
                }
                placeholder="请选择炸药类型"
                options={[
                  { value: "emulsion", label: "乳化炸药" },
                  { value: "anfo", label: "铵油炸药" },
                ]}
              />
              <InputRow label="密度" value={explosive.density} onChange={(value) => setExplosive({ ...explosive, density: value })} unit="kg/m³" />
              <InputRow label="爆速" value={explosive.velocity} onChange={(value) => setExplosive({ ...explosive, velocity: value })} unit="m/s" />
              <InputRow label="爆热" value={explosive.heat} onChange={(value) => setExplosive({ ...explosive, heat: value })} unit="kJ/kg" />
            </TableShell>
          </CollapsibleSection>

          <CollapsibleSection title="主爆孔" sectionKey="mainHole" stepNumber={3}>
            <TableShell>
              <InputRow label="炮孔直径" value={mainHole.diameter} onChange={(value) => setMainHole({ ...mainHole, diameter: value })} unit="mm" />
              <InputRow label="装药直径" value={mainHole.chargeDiameter} onChange={(value) => setMainHole({ ...mainHole, chargeDiameter: value })} unit="mm" />
              <InputRow label="炸药单耗" value={mainHole.unitConsumption} onChange={(value) => setMainHole({ ...mainHole, unitConsumption: value })} unit="kg/m³" />
              <InputRow label="炮孔密集系数" value={mainHole.densityCoefficient} onChange={(value) => setMainHole({ ...mainHole, densityCoefficient: value })} />
            </TableShell>
          </CollapsibleSection>

          <CollapsibleSection title="周边孔" sectionKey="perimeterHole" stepNumber={4}>
            <TableShell>
              <InputRow label="炮孔直径" value={perimeterHole.diameter} onChange={(value) => setPerimeterHole({ ...perimeterHole, diameter: value })} unit="mm" />
              <InputRow label="炸药直径" value={perimeterHole.chargeDiameter} onChange={(value) => setPerimeterHole({ ...perimeterHole, chargeDiameter: value })} unit="mm" />
              <InputRow label="超深系数" value={perimeterHole.overDepthCoefficient} onChange={(value) => setPerimeterHole({ ...perimeterHole, overDepthCoefficient: value })} />
              <NativeTableSelect
                label="类型"
                value={perimeterHole.type}
                onChange={(value) => setPerimeterHole({ ...perimeterHole, type: value })}
                displayValue={perimeterHole.type === "presplit" ? "预裂" : perimeterHole.type === "smooth" ? "光面" : ""}
                placeholder="请选择类型"
                displayLeft="calc(50% - 8px)"
                options={[
                  { value: "presplit", label: "预裂" },
                  { value: "smooth", label: "光面" },
                ]}
              />
            </TableShell>
          </CollapsibleSection>

          <CollapsibleSection title="缓冲孔" sectionKey="bufferHole" stepNumber={5}>
            <TableShell>
              <InputRow label="炮孔直径" value={bufferHole.diameter} onChange={(value) => setBufferHole({ ...bufferHole, diameter: value })} unit="mm" />
              <InputRow label="炸药直径" value={bufferHole.chargeDiameter} onChange={(value) => setBufferHole({ ...bufferHole, chargeDiameter: value })} unit="mm" />
              <InputRow label="超深系数" value={bufferHole.overDepthCoefficient} onChange={(value) => setBufferHole({ ...bufferHole, overDepthCoefficient: value })} />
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
