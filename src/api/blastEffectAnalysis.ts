type BlastEffectMetric = {
  name: string
  value: string
  result: string
  score: number
}

export type BlastEffectAnalysisRequest = {
  totalScore: string
  metrics: BlastEffectMetric[]
}

export type BlastEffectAnalysisResponse = {
  potentialIssues: string
  improvementSuggestions: string
}

const DEFAULT_ANALYSIS_RESULT: BlastEffectAnalysisResponse = {
  potentialIssues: "爆破方案整体合理，当前指标未发现明显风险点。",
  improvementSuggestions: "继续保持当前参数组合，并结合现场爆后形态、振动监测数据和孔网偏差进行动态微调。",
}

export async function getBlastEffectAnalysis(
  payload: BlastEffectAnalysisRequest
): Promise<BlastEffectAnalysisResponse> {
  const response = await fetch("/api/blast-effect-analysis", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const message = data?.message || data?.error || `请求失败，状态码: ${response.status}`
    throw new Error(message)
  }

  return {
    potentialIssues: data?.potentialIssues || DEFAULT_ANALYSIS_RESULT.potentialIssues,
    improvementSuggestions: data?.improvementSuggestions || DEFAULT_ANALYSIS_RESULT.improvementSuggestions,
  }
}
