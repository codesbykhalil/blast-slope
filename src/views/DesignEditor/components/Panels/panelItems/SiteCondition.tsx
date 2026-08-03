import React, { useEffect, useState } from "react"
import { useStyletron } from "baseui"
import { Block } from "baseui/block"
import { Input, SIZE } from "baseui/input"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import eventBus from "~/utils/eventBus"
import { showGlobalMessage } from "~/components/GlobalMessage/messageBus"
import siteConditionApi, { SaveSiteConditionRequest } from "~/api/siteCondition"
import { useUserStore } from "~/store/userStore"
import ProjectManager from "~/utils/projectManager"
import { getProjectData, readStoredBlastLevel, syncProjectDataFromStores, updateProjectData } from "~/utils/projectDataManager"
import { useAutoHoleStore } from "~/store/autoHoleStore"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleBarStyle,
} from "~/styles/typographyStyles"
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle,
} from "~/styles/buttonStyles"
import {
  parameterDesignInputOverrides,
  parameterDesignLabelCellStyle,
  parameterDesignNativeSelectArrowStyle,
  parameterDesignNativeSelectContainerStyle,
  parameterDesignNativeSelectDisplayStyle,
  parameterDesignNativeSelectOptionStyle,
  parameterDesignNativeSelectStyle,
  parameterDesignSectionTitleStyle,
  parameterDesignSelectValueCellStyle,
  parameterDesignTableShellStyle,
  parameterDesignTableStyle,
  parameterDesignValueCellStyle,
} from "~/styles/paramInputStyles"

type SectionKey = "step" | "explosive" | "mainHole" | "perimeterHole" | "bufferHole"
type ExplosiveKey = "type" | "density" | "velocity" | "heat"
type MainHoleKey = "diameter" | "chargeDiameter" | "densityCoefficient" | "drillingAngle" | "unitConsumption" | "throwStrengthType"
type PerimeterHoleKey = "diameter" | "chargeDiameter" | "overDepthCoefficient" | "type"
type BufferHoleKey = "diameter" | "chargeDiameter" | "overDepthCoefficient"

interface ParameterDesignState {
  stepHeight: string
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

//默认参数设计
const initialParameterState: ParameterDesignState = {
  stepHeight: "1.5",
  explosive: {
    type: "emulsion",
    density: "1100",
    velocity: "4100",
    heat: "3200",
  },
  mainHole: {
    diameter: "90",
    chargeDiameter: "70",
    densityCoefficient: "1.25",
    drillingAngle: "90",
    unitConsumption: "",
    throwStrengthType: "standard",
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
  stepHeight: "",
  explosive: {
    type: "",
    density: "",
    velocity: "",
    heat: "",
  },
  mainHole: {
    diameter: "",
    chargeDiameter: "",
    densityCoefficient: "",
    drillingAngle: "",
    unitConsumption: "",
    throwStrengthType: "",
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

const preventWheelChange = (event: React.WheelEvent<HTMLInputElement>) => {
  event.currentTarget.blur()
}

function cloneParameterState(state: ParameterDesignState) {
  return {
    stepHeight: state.stepHeight,
    explosive: { ...state.explosive },
    mainHole: { ...state.mainHole },
    perimeterHole: { ...state.perimeterHole },
    bufferHole: { ...state.bufferHole },
  }
}

const explosiveTypeLabels: Record<string, string> = {
  emulsion: "乳化炸药",
  anfo: "铵油炸药",
  exanfo: "膨化硝铵炸药",
}

const perimeterTypeLabels: Record<string, string> = {
  presplit: "预裂孔",
  smooth: "光面孔",
}

const throwStrengthTypeLabels: Record<string, string> = {
  loose: "松动爆破",
  enhancedLoose: "加强松动爆破",
  standard: "标准抛掷爆破",
  enhancedThrow: "加强抛掷爆破",
}

const toNumber = (value: string, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const toOptionalNumber = (value: string) => {
  if (value.trim() === "") return null

  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

const firstFiniteNumber = (...values: unknown[]) => {
  for (const value of values) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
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

  const storedBlastLevel = readStoredBlastLevel()
  if (storedBlastLevel) {
    return storedBlastLevel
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
              fontWeight: parameterDesignSectionTitleStyle.fontWeight,
              fontSize: parameterDesignSectionTitleStyle.fontSize as any,
              lineHeight: parameterDesignSectionTitleStyle.lineHeight,
              letterSpacing: parameterDesignSectionTitleStyle.letterSpacing as any,
              color: parameterDesignSectionTitleStyle.color,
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
      style={parameterDesignTableShellStyle}
    >
      <table
        style={parameterDesignTableStyle}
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
      style={parameterDesignLabelCellStyle}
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
      style={select ? parameterDesignSelectValueCellStyle : parameterDesignValueCellStyle}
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
  placeholder = "请输入",
  readOnly = false,
  overrides,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  unit?: string
  type?: React.HTMLInputTypeAttribute
  placeholder?: string
  readOnly?: boolean
  overrides?: any
}) {
  return (
    <tr>
      <LabelCell>{label}</LabelCell>
      <ValueCell>
        <Input
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          placeholder={placeholder}
          endEnhancer={unit ? () => unit : undefined}
          onWheel={preventWheelChange}
          readOnly={readOnly}
          size={SIZE.compact}
          type={type}
          overrides={overrides ?? parameterDesignInputOverrides}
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
          style={parameterDesignNativeSelectContainerStyle}
        >
          <select
            className="site-condition-native-select"
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
            style={parameterDesignNativeSelectStyle}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value} style={parameterDesignNativeSelectOptionStyle}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <span
          style={{ ...parameterDesignNativeSelectDisplayStyle, left: displayLeft }}
        >
          {displayValue || placeholder}
        </span>
        <span
          style={parameterDesignNativeSelectArrowStyle}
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
  const setRecommendedDesignParams = useAutoHoleStore((state) => state.setRecommendedDesignParams)

  const [params, setParams] = useState<ParameterDesignState>(() => cloneParameterState(initialParameterState))
  const [calculationText, setCalculationText] = useState("")
  const [isCalculating, setIsCalculating] = useState(false)

  const setStepHeight = (stepHeight: string) => {
    setParams((current) => ({
      ...current,
      stepHeight,
    }))
    setCalculationText("")
  }

  const setExplosive = (nextExplosive: ParameterDesignState["explosive"]) => {
    setParams((current) => ({
      ...current,
      explosive: nextExplosive,
    }))
    setCalculationText("")
  }

  const setMainHole = (nextMainHole: ParameterDesignState["mainHole"]) => {
    setParams((current) => ({
      ...current,
      mainHole: nextMainHole,
    }))
    setCalculationText("")
  }

  const setPerimeterHole = (nextPerimeterHole: ParameterDesignState["perimeterHole"]) => {
    setParams((current) => ({
      ...current,
      perimeterHole: nextPerimeterHole,
    }))
    setCalculationText("")
  }

  const setBufferHole = (nextBufferHole: ParameterDesignState["bufferHole"]) => {
    setParams((current) => ({
      ...current,
      bufferHole: nextBufferHole,
    }))
    setCalculationText("")
  }

  const { stepHeight, explosive, mainHole, perimeterHole, bufferHole } = params
  const blastLevelFromPage7 = getBlastLevel()
  const requiredFields = [
    { label: "台阶高度", value: stepHeight },
    { label: "岩体可爆性等级", value: blastLevelFromPage7 },
    { label: "炸药类型", value: explosive.type },
    { label: "炸药密度", value: explosive.density },
    { label: "炸药爆速", value: explosive.velocity },
    { label: "炸药爆热", value: explosive.heat },
    { label: "主爆孔炮孔直径", value: mainHole.diameter },
    { label: "主爆孔装药直径", value: mainHole.chargeDiameter },
    { label: "主爆孔炮孔密集系数", value: mainHole.densityCoefficient },
    { label: "主爆孔钻孔倾角", value: mainHole.drillingAngle },
    { label: "主爆孔抛掷强度类型", value: mainHole.throwStrengthType },
    { label: "周边孔炮孔直径", value: perimeterHole.diameter },
    { label: "周边孔炸药直径", value: perimeterHole.chargeDiameter },
    { label: "周边孔超深系数", value: perimeterHole.overDepthCoefficient },
    { label: "周边孔类型", value: perimeterHole.type },
    { label: "缓冲孔炮孔直径", value: bufferHole.diameter },
    { label: "缓冲孔炸药直径", value: bufferHole.chargeDiameter },
    { label: "缓冲孔超深系数", value: bufferHole.overDepthCoefficient },
  ]
  const missingRequiredFields = requiredFields.filter((field) => field.value.trim() === "")

  const hasValidParamData = missingRequiredFields.length === 0

  const handleCalculate = async () => {
    if (isCalculating) return

    if (!hasValidParamData) {
      setCalculationText(`请完善以下必填参数：${missingRequiredFields.map((field) => field.label).join("、")}`)
      return
    }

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
        throw new Error("未获取到用户ID，请重新登录后再提交")
      }

      const adminProjectId = projectData.adminProjectId
      const adminProjectName = projectData.adminProjectName || projectData.projectName || ""
      const subprojectId = projectData.subprojectId
      const subprojectName = projectData.subprojectName || projectData.tunnelName || ""
      const workAreaId = projectData.workAreaId
      const workAreaName = projectData.workArea || ""
      const stakeNumber = projectData.pileNumber || ""

      if (!adminProjectId || !subprojectId || !workAreaId) {
        throw new Error("项目工程信息不完整，请重新创建项目后再提交")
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
        step_height: toNumber(stepHeight),
        explosive_type: explosiveTypeLabels[explosive.type] || explosive.type,
        explosive_density: toNumber(explosive.density),
        detonation_velocity: toNumber(explosive.velocity),
        explosion_heat: toNumber(explosive.heat),
        main_hole_diameter: toNumber(mainHole.diameter),
        main_charge_diameter: toNumber(mainHole.chargeDiameter),
        main_specific_consumption: toOptionalNumber(mainHole.unitConsumption),
        clear_main_specific_consumption: toOptionalNumber(mainHole.unitConsumption) === null,
        main_hole_spacing_ratio: toNumber(mainHole.densityCoefficient),
        main_hole_drilling_angle: toNumber(mainHole.drillingAngle),
        perimeter_hole_diameter: toNumber(perimeterHole.diameter),
        perimeter_charge_diameter: toNumber(perimeterHole.chargeDiameter),
        perimeter_overdrill_coeff: toNumber(perimeterHole.overDepthCoefficient),
        perimeter_type: perimeterTypeLabels[perimeterHole.type] || perimeterHole.type,
        buffer_hole_diameter: toNumber(bufferHole.diameter),
        buffer_charge_diameter: toNumber(bufferHole.chargeDiameter),
        buffer_overdrill_coeff: toNumber(bufferHole.overDepthCoefficient),
        throw_strength_type: throwStrengthTypeLabels[mainHole.throwStrengthType] || mainHole.throwStrengthType,
        blast_level: blastLevelFromPage7,
        rock_type_id: projectData.rockId ?? null,
        rock_species: projectData.rockId ?? null,
        rock_strength: projectData.ucs ?? null,
        rock_structure: projectData.structureScore ?? null,
        rock_structure_face: projectData.structuralPlaneScore ?? null,
      }

      const response = await siteConditionApi.saveProjects(payload)
      const result = response.data?.data ?? response.data

      console.log("保存好的工况信息:", result)

      const spacingResult = await siteConditionApi.calculateRowSpacing({
        project_id: projectId,
        step_height: payload.step_height,
        main_hole_diameter: payload.main_hole_diameter,
        main_charge_diameter: payload.main_charge_diameter,
        main_hole_spacing_ratio: payload.main_hole_spacing_ratio,
        main_hole_drilling_angle: payload.main_hole_drilling_angle,
        main_specific_consumption: payload.main_specific_consumption,
        ...(payload.main_specific_consumption === null ? { ignore_project_powder_factor: true } : {}),
        explosive_type: payload.explosive_type,
        explosive_density: payload.explosive_density,
        detonation_velocity: payload.detonation_velocity,
        explosion_heat: payload.explosion_heat,
        rock_blastability: payload.blast_level,
        blast_type: payload.throw_strength_type,
        rock_type_id: projectData.rockId ?? null,
        structure_score: projectData.structureScore ?? null,
        structural_plane_score: projectData.structuralPlaneScore ?? null,
        ucs: projectData.ucs ?? null,
        rock_cohesion: projectData.cohesion ?? null,
        internal_friction_angle: projectData.internalFrictionAngle ?? null,
      })

      const spacingData = spacingResult?.data?.data
      const rowSpacing = firstFiniteNumber(spacingData?.rowSpacing, spacingData?.row_spacing, spacingData?.burden)
      const holeSpacing = firstFiniteNumber(spacingData?.holeSpacing, spacingData?.hole_spacing, spacingData?.spacing)
      const mainBlastParams = (spacingData?.mainBlastParams ?? {}) as Record<string, unknown>

      if (rowSpacing === null || holeSpacing === null) {
        throw new Error("孔排距算法未返回有效的孔距/排距")
      }

      setRecommendedDesignParams({
        mainBlastParams: {
          ...mainBlastParams,
          holeSpacing: mainBlastParams.holeSpacing ?? holeSpacing,
          rowSpacing: mainBlastParams.rowSpacing ?? rowSpacing,
          extraDepth: mainBlastParams.extraDepth ?? spacingData?.subdrillingDepth,
        },
        presplitParams: (spacingData?.presplitParams ?? {}) as Record<string, unknown>,
        bufferParams: (spacingData?.bufferParams ?? {}) as Record<string, unknown>,
      })

      updateProjectData({
        stepHeight: payload.step_height,
        drillingAngle: toNumber(mainHole.drillingAngle),
        throwStrengthType: throwStrengthTypeLabels[mainHole.throwStrengthType] || mainHole.throwStrengthType,
        unitConsumption: payload.main_specific_consumption,
        rowSpacing,
        holeSpacing,
        holeDiameter: payload.main_hole_diameter / 1000,
        explosiveDensity: payload.explosive_density,
        d: payload.detonation_velocity,
      })

      setCalculationText("")
      showGlobalMessage("success", "参数提交成功", 3000)
    } catch (error: any) {
      console.error("保存现场工况失败:", error)
      setCalculationText(error?.message || "保存现场工况失败，请稍后重试。")
    } finally {
      setIsCalculating(false)
    }
  }

  useEffect(() => {
    const handleClearAll = () => {
      setParams(cloneParameterState(emptyParameterState))
      setCalculationText("")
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
          <CollapsibleSection title="台阶参数" sectionKey="step" stepNumber={1}>
            <TableShell>
              <InputRow label="台阶高度" value={stepHeight} onChange={setStepHeight} unit="m" />
              <InputRow label="岩体可爆性等级" value={blastLevelFromPage7} onChange={() => undefined} placeholder="页面7带入" readOnly type="text" />
            </TableShell>
          </CollapsibleSection>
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
                      : explosive.type === "exanfo"
                        ? "膨化硝铵炸药"
                        : ""
                }
                placeholder="请选择炸药类型"
                options={[
                  { value: "emulsion", label: "乳化炸药" },
                  { value: "anfo", label: "铵油炸药" },
                  { value: "exanfo", label: "膨化硝铵炸药" },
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
              <InputRow label="炮孔密集系数" value={mainHole.densityCoefficient} onChange={(value) => setMainHole({ ...mainHole, densityCoefficient: value })} />
              <InputRow label="钻孔倾角" value={mainHole.drillingAngle} onChange={(value) => setMainHole({ ...mainHole, drillingAngle: value })} unit="deg" />
              <NativeTableSelect
                label="抛掷强度类型"
                value={mainHole.throwStrengthType}
                onChange={(value) => setMainHole({ ...mainHole, throwStrengthType: value })}
                displayValue={throwStrengthTypeLabels[mainHole.throwStrengthType] || ""}
                placeholder="请选择抛掷强度类型"
                displayLeft="calc(50% - 8px)"
                options={[
                  { value: "loose", label: "松动爆破" },
                  { value: "enhancedLoose", label: "加强松动爆破" },
                  { value: "standard", label: "标准抛掷爆破" },
                  { value: "enhancedThrow", label: "加强抛掷爆破" },
                ]}
              />
              <InputRow label="炸药单耗" value={mainHole.unitConsumption} onChange={(value) => setMainHole({ ...mainHole, unitConsumption: value })} unit="kg/m³" placeholder="选填" />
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
              backgroundColor: "#ffffff",
              padding: "8px 0 12px",
            }}
          >
            <div
              onClick={handleCalculate}
              className={css(hasValidParamData && !isCalculating ? primaryButtonStyle : primaryDisabledStyle)}
              style={{ cursor: hasValidParamData && !isCalculating ? "pointer" : "not-allowed" }}
            >
              <div style={hasValidParamData && !isCalculating ? primaryButtonTextStyle : disabledTextStyle}>
                {isCalculating ? "提交中..." : "提交参数"}
              </div>
            </div>

            {calculationText && (
              <Block
                marginTop="10px"
                $style={{
                  border: "1px solid #fecaca",
                  backgroundColor: "#fef2f2",
                  color: "#991b1b",
                  borderRadius: "10px",
                  padding: "10px 12px",
                  fontSize: "12px",
                  lineHeight: 1.6,
                  whiteSpace: "pre-line",
                  minHeight: "40px",
                }}
              >
                {calculationText}
              </Block>
            )}
          </Block>
        </Block>
      </Scrollable>
    </Block>
  )
}
