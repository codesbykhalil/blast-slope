import { lazy } from "react"

const panelItems = {
  Import: lazy(() => import("./Import")),
  BlastArea: lazy(() => import("./BlastArea")),
  RockSpecies: lazy(() => import("./RockSpecies")),
  Strength: lazy(() => import("./Strength")),
  RockStructure: lazy(() => import("./RockStructure")),
  RockStructureFace: lazy(() => import("./RockStructureFace")),
  BlastLevel: lazy(() => import("./BlastLevel")),
  SiteCondition: lazy(() => import("./SiteCondition")),
  AutoHole: lazy(() => import("./AutoHole")),
  Network: lazy(() => import("./Network")),
  DrillPath: lazy(() => import("./DrillPath")),
  Reference: lazy(() => import("./Reference")),
  SafetyCheck: lazy(() => import("./SafetyCheck")),
  Cost: lazy(() => import("./Cost")),
  Export: lazy(() => import("./Export")),
  Optimization: lazy(() => import("./Optimization")),
}

export default panelItems
