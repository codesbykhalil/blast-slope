import React, { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Block } from "baseui/block"
import { styled, useStyletron } from "baseui"
import * as echarts from "echarts"
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import { getBlastEffectAnalysis } from "~/api/blastEffectAnalysis"
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleBarStyle,
} from "~/styles/typographyStyles"

type EvaluationOption = {
  value: string
  label: string
}

type EvaluationItem = {
  title: string
  name: string
  options: EvaluationOption[]
}

const evaluationItems: EvaluationItem[] = [
  {
    title: "超挖值（cm）",
    name: "superExcavation",
    options: [
      { value: "value1", label: "0-5" },
      { value: "value2", label: "5-10" },
      { value: "value3", label: "10-15" },
      { value: "value4", label: "15-20" },
      { value: "value5", label: ">20" },
    ],
  },
  {
    title: "欠挖值（cm）",
    name: "underExcavation",
    options: [
      { value: "value1", label: "0-5" },
      { value: "value2", label: "5-10" },
      { value: "value3", label: "10-15" },
      { value: "value4", label: "15-20" },
      { value: "value5", label: ">20" },
    ],
  },
  {
    title: "块度",
    name: "blockSize",
    options: [
      { value: "value1", label: "很均匀" },
      { value: "value2", label: "均匀" },
      { value: "value3", label: "一般" },
      { value: "value4", label: "有大块" },
      { value: "value5", label: "大块多" },
    ],
  },
  {
    title: "半孔率 %",
    name: "halfHoleRate",
    options: [
      { value: "value1", label: ">90" },
      { value: "value2", label: "70-90" },
      { value: "value3", label: "50-70" },
      { value: "value4", label: "30-50" },
      { value: "value5", label: "<30" },
    ],
  },
  {
    title: "炮孔利用率 %",
    name: "holeUtilization",
    options: [
      { value: "value1", label: ">90" },
      { value: "value2", label: "80-90" },
      { value: "value3", label: "70-80" },
      { value: "value4", label: "60-70" },
      { value: "value5", label: "<60" },
    ],
  },
  {
    title: "振速(cm/s)",
    name: "vibrationSpeed",
    options: [
      { value: "value1", label: "<0.1" },
      { value: "value2", label: "0.1-1" },
      { value: "value3", label: "1-2" },
      { value: "value4", label: "2-5" },
      { value: "value5", label: ">5" },
    ],
  },
]

const scoreMapping: Record<string, { score: number; label: string }> = {
  value1: { score: 100, label: "很好" },
  value2: { score: 85, label: "好" },
  value3: { score: 75, label: "一般" },
  value4: { score: 65, label: "差" },
  value5: { score: 55, label: "很差" },
}

const FormGroup = styled("div", {
  marginBottom: "28px",
})

const FormLabel = styled("label", {
  color: "#111827",
  fontSize: "15px",
  marginBottom: "10px",
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  gap: "10px",
})

const IndexBadge = styled("span", {
  background: "#f3f4f6",
  color: "#2563eb",
  width: "22px",
  height: "22px",
  borderRadius: "6px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "12px",
  fontWeight: 700,
})

const Select = styled("select", {
  width: "100%",
  height: "44px",
  padding: "0 42px 0 16px",
  borderRadius: "8px",
  border: "1px solid #e5e7eb",
  backgroundColor: "#ffffff",
  color: "#4b5563",
  fontSize: "15px",
  fontWeight: 500,
  outline: "none",
  cursor: "pointer",
  appearance: "none",
  backgroundImage: `url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1.5 1.75L6 6.25L10.5 1.75' stroke='%236B7280' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 16px center",
  textAlign: "center",
  transition: "border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease",
  ":hover": {
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  ":focus": {
    borderColor: "#2855fc",
    boxShadow: "0 0 0 3px rgba(40, 85, 252, 0.12)",
  },
})

const AnalysisButton = styled("button", {
  width: "100%",
  height: "52px",
  border: "none",
  borderRadius: "26px",
  background: "#4285f4",
  color: "#ffffff",
  fontSize: "17px",
  fontWeight: 800,
  letterSpacing: "0.18em",
  cursor: "pointer",
  boxShadow: "0 7px 0 rgba(15, 23, 42, 0.18)",
  transition: "transform 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease",
  ":hover": {
    background: "#3276eb",
    transform: "translateY(-1px)",
    boxShadow: "0 8px 0 rgba(15, 23, 42, 0.16)",
  },
  ":active": {
    transform: "translateY(4px)",
    boxShadow: "0 3px 0 rgba(15, 23, 42, 0.16)",
  },
})

const PanelOverlay = styled("div", {
  position: "fixed",
  top: 0,
  left: "696px",
  right: 0,
  bottom: 0,
  background: "transparent",
  zIndex: 12000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
  "@media screen and (max-width: 1100px)": {
    left: 0,
  },
})

const AnalysisPanel = styled("div", {
  width: "min(1120px, calc(100vw - 744px))",
  minWidth: "560px",
  height: "min(820px, 88vh)",
  background: "#ffffff",
  borderRadius: "12px",
  border: "1px solid #e5e7eb",
  boxShadow: "none",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  "@media screen and (max-width: 1100px)": {
    width: "min(92vw, 900px)",
    minWidth: "0",
  },
})

const PanelHeader = styled("div", {
  position: "relative",
  height: "58px",
  padding: "0 120px 0 26px",
  borderBottom: "1px solid #e5e7eb",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flex: "0 0 auto",
})

const PanelTitle = styled("div", {
  fontSize: "18px",
  fontWeight: 800,
  color: "#111827",
})

const CloseButton = styled("button", {
  position: "absolute",
  top: "12px",
  right: "18px",
  height: "34px",
  padding: "0 12px",
  border: "1px solid #cbd5e1",
  borderRadius: "8px",
  background: "#ffffff",
  color: "#64748b",
  cursor: "pointer",
  fontSize: "13px",
  fontWeight: 700,
  zIndex: 2,
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  transition: "background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease",
  ":hover": {
    color: "#dc2626",
    borderColor: "#fecaca",
    background: "#fef2f2",
  },
  fontWeight: 700,
  lineHeight: 1,
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  ":hover": {
    color: "#dc2626",
    borderColor: "#fecaca",
    background: "#f1f5f9",
  },
})

const ScoreContainer = styled("div", {
  width: "156px",
  height: "156px",
  margin: "0 auto",
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
})

const ScoreCircle = styled("div", {})

const ScoreText = styled("div", {
  position: "absolute",
  color: "#2563eb",
  textAlign: "center",
  fontWeight: 800,
})

const AnalysisTextCard = styled("div", {
  marginTop: "18px",
  borderTop: "1px solid #e5e7eb",
  background: "#f8fafc",
})

const AnalysisSectionTitle = styled("div", {
  padding: "14px 12px 10px",
  fontSize: "14px",
  fontWeight: 800,
  color: "#111827",
})

const AnalysisTextBox = styled("div", {
  minHeight: "58px",
  margin: "0 12px 12px",
  padding: "14px 16px",
  border: "1px solid #e5e7eb",
  borderRadius: "8px",
  background: "#ffffff",
  color: "#111827",
  fontSize: "14px",
  lineHeight: 1.7,
  textAlign: "center",
  whiteSpace: "pre-wrap",
})

export default function SchemeOptimization() {
  const [css] = useStyletron()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const chartRef = useRef<HTMLDivElement | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState(false)
  const [potentialIssuesText, setPotentialIssuesText] = useState("")
  const [improvementSuggestionsText, setImprovementSuggestionsText] = useState("")
  const [error, setError] = useState("")
  const [selectedValues, setSelectedValues] = useState<Record<string, string>>(() => {
    const initialValues: Record<string, string> = {}
    evaluationItems.forEach((item) => {
      initialValues[item.name] = "value1"
    })
    return initialValues
  })

  const handleSelectChange = (itemName: string, value: string) => {
    setSelectedValues((prev) => ({
      ...prev,
      [itemName]: value,
    }))
  }

  const getEvaluationResult = (itemName: string) => scoreMapping[selectedValues[itemName] || "value1"]?.label || ""

  const getSelectedOptionLabel = (item: EvaluationItem) => {
    const selectedValue = selectedValues[item.name] || "value1"
    return item.options.find((option) => option.value === selectedValue)?.label || ""
  }

  const getRadarData = () => evaluationItems.map((item) => scoreMapping[selectedValues[item.name] || "value1"]?.score || 100)

  const calculateTotalScore = () => {
    const scores = getRadarData()
    return scores.length ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(2) : "100.00"
  }

  const calculateCircleGradient = () => {
    const score = parseFloat(calculateTotalScore())
    return `conic-gradient(#2563eb 0% ${score}%, #e5e7eb ${score}% 100%)`
  }

  useEffect(() => {
    if (!chartRef.current || !isOpen) return

    let chart: echarts.ECharts | null = null
    let removeResizeListener: (() => void) | null = null
    const timer = window.setTimeout(() => {
      if (!chartRef.current) return

      chart = echarts.init(chartRef.current)
      chart.setOption({
        backgroundColor: "#fff",
        radar: {
          center: ["50%", "50%"],
          radius: "70%",
          indicator: evaluationItems.map((item) => ({
            name: item.title,
            max: 100,
          })),
          shape: "polygon",
          splitNumber: 4,
          axisName: {
            color: "#4b5563",
            fontSize: 13,
          },
          splitLine: {
            lineStyle: {
              color: "#2563eb",
              opacity: 0.22,
            },
          },
          splitArea: {
            show: true,
            areaStyle: {
              color: ["rgba(37, 99, 235, 0.04)", "rgba(37, 99, 235, 0.10)"],
            },
          },
          axisLine: {
            lineStyle: {
              color: "#2563eb",
              opacity: 0.26,
            },
          },
        },
        series: [
          {
            type: "radar",
            data: [
              {
                value: getRadarData(),
                name: "评估指标",
                symbol: "none",
                lineStyle: {
                  width: 2.5,
                  color: "#2563eb",
                },
                areaStyle: {
                  color: "rgba(37, 99, 235, 0.22)",
                },
              },
            ],
          },
        ],
      })

      const handleResize = () => chart?.resize()
      window.addEventListener("resize", handleResize)
      removeResizeListener = () => {
        window.removeEventListener("resize", handleResize)
      }
    }, 120)

    return () => {
      window.clearTimeout(timer)
      removeResizeListener?.()
      chart?.dispose()
    }
  }, [isOpen, selectedValues])

  const handleOpen = async () => {
    setIsOpen(true)
    setIsLoadingAnalysis(true)
    setError("")
    setPotentialIssuesText("")
    setImprovementSuggestionsText("")

    try {
      const response = await getBlastEffectAnalysis({
        totalScore: calculateTotalScore(),
        metrics: evaluationItems.map((item) => ({
          name: item.title,
          value: getSelectedOptionLabel(item),
          result: getEvaluationResult(item.name),
          score: scoreMapping[selectedValues[item.name] || "value1"]?.score || 100,
        })),
      })
      setPotentialIssuesText(response.potentialIssues)
      setImprovementSuggestionsText(response.improvementSuggestions)
    } catch (err: any) {
      console.error("调用爆破效果分析接口失败:", err)
      setError(err?.message ? `错误: ${err.message}` : "连接服务器失败，请检查网络连接后重试")
    } finally {
      setIsLoadingAnalysis(false)
    }
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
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
          } as any}
        >
          <span style={panelTitleNumberStyle}>16</span>
          <span style={panelTitleStyle}>爆破效果评估</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>

      <Scrollable>
        <Block padding="0 1.5rem 1rem">
          {/* <Block
            $style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginTop: "10px",
              marginBottom: "22px",
              color: "#111827",
              fontSize: "19px",
              fontWeight: 800,
            }}
          >
            <span
              style={{
                ...sectionTitleBarStyle,
                backgroundColor: "#111827",
              }}
            />
            爆破方案优化
          </Block> */}

          {evaluationItems.map((item, index) => {
            const result = getEvaluationResult(item.name)
            return (
              <FormGroup key={item.name}>
                <FormLabel>
                  <IndexBadge>{index + 1}</IndexBadge>
                  {item.title}
                </FormLabel>
                <Select
                  value={selectedValues[item.name] || "value1"}
                  onChange={(event) => handleSelectChange(item.name, event.currentTarget.value)}
                >
                  {item.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <div
                  className={css({
                    marginTop: "10px",
                    color: "#2563eb",
                    fontSize: "15px",
                    lineHeight: "22px",
                    fontWeight: 700,
                    textAlign: "center",
                  })}
                >
                  评估结果: {result}
                </div>
              </FormGroup>
            )
          })}

          <div style={{ margin: "30px 0 24px", display: "flex", justifyContent: "center" }}>
            <AnalysisButton onClick={handleOpen}>
              查看分析结果
            </AnalysisButton>
          </div>
        </Block>
      </Scrollable>

      {isOpen && typeof document !== "undefined" && createPortal(
        <PanelOverlay onClick={handleClose}>
          <AnalysisPanel onClick={(event) => event.stopPropagation()}>
            <PanelHeader>
              <PanelTitle>方案分析结果</PanelTitle>
              <CloseButton onClick={handleClose}>
                <span style={{ fontSize: 18, lineHeight: 1 }}>×</span>
                关闭
              </CloseButton>
            </PanelHeader>
            <Scrollable>
              <Block padding="34px 40px 40px" backgroundColor="#ffffff">
                <Block
                  ref={chartRef}
                  $style={{
                    width: "100%",
                    height: "360px",
                    marginBottom: "26px",
                  }}
                />

                <ScoreContainer>
                  <ScoreCircle
                    $style={{
                      width: "156px",
                      height: "156px",
                      borderRadius: "50%",
                      background: calculateCircleGradient(),
                      position: "relative",
                      "::before": {
                        content: '""',
                        position: "absolute",
                        top: "12%",
                        left: "12%",
                        right: "12%",
                        bottom: "12%",
                        background: "#ffffff",
                        borderRadius: "50%",
                        boxShadow: "inset 0 2px 8px rgba(15, 23, 42, 0.08)",
                      },
                    }}
                  />
                  <ScoreText>
                    <div style={{ fontSize: "34px", lineHeight: 1.05 }}>{calculateTotalScore()}</div>
                    <div style={{ fontSize: "14px", marginTop: "6px" }}>分</div>
                  </ScoreText>
                </ScoreContainer>

                {isLoadingAnalysis ? (
                  <Block $style={{ marginTop: "26px", padding: "18px", color: "#2563eb", textAlign: "center" }}>
                    正在分析中，请稍候...
                  </Block>
                ) : error ? (
                  <AnalysisTextCard>
                    <AnalysisSectionTitle style={{ color: "#dc2626" }}>分析出错</AnalysisSectionTitle>
                    <AnalysisTextBox style={{ color: "#dc2626" }}>{error}</AnalysisTextBox>
                  </AnalysisTextCard>
                ) : (
                  <AnalysisTextCard>
                    <AnalysisSectionTitle>潜在问题</AnalysisSectionTitle>
                    <AnalysisTextBox>{potentialIssuesText}</AnalysisTextBox>
                    <AnalysisSectionTitle>改进建议</AnalysisSectionTitle>
                    <AnalysisTextBox>{improvementSuggestionsText}</AnalysisTextBox>
                  </AnalysisTextCard>
                )}
              </Block>
            </Scrollable>
          </AnalysisPanel>
        </PanelOverlay>,
        document.body
      )}
    </Block>
  )
}
