export const BASE_ITEMS = [
  { id: "import", name: "Import" },              // 导入地形
  { id: "blastArea", name: "BlastArea" },        // 爆区规划
  { id: "rockSpecies", name: "RockSpecies" },    // 岩石种类
  { id: "strength", name: "Strength" },          // 岩石强度
  { id: "rockStructure", name: "RockStructure" }, // 岩体结构
  { id: "rockStructureFace", name: "RockStructureFace" }, // 岩石结构面
  { id: "blastLevel", name: "BlastLevel" },      // 岩石可爆性
  { id: "siteCondition", name: "SiteCondition" }, // 现场工况与参数设计
  { id: "autoHole", name: "AutoHole" },          // 一键布孔
  { id: "network", name: "Network" },            // 起爆网络设计
  // { id: "drillPath", name: "DrillPath" },        // 钻孔路径
  { id: "reference", name: "Reference" },        // 药量调整 
  { id: "safetyCheck", name: "SafetyCheck" },    // 安全校核
  { id: "cost", name: "Cost" },                  // 爆破成本计算
  { id: "export", name: "Export" },              // 爆破方案导出
  { id: "optimization", name: "Optimization" },  // 爆破爆破效果评估
]

export enum PanelType {
  IMPORT = "Import",
  BLASTAREA = "BlastArea",
  ROCKSPECIES = "RockSpecies",
  STRENGTH = "Strength",
  ROCKSTRUCTURE = "RockStructure",
  ROCKSTRUCTUREFACE = "RockStructureFace",
  BLASTLEVEL = "BlastLevel",
  SITECONDITION = "SiteCondition",
  AUTOHOLE = "AutoHole",
  NETWORK = "Network",
  // DRILLPATH = "DrillPath",
  REFERENCE = "Reference",
  SAFETYCHECK = "SafetyCheck",
  COST = "Cost",
  EXPORT = "Export",
  OPTIMIZATION = "Optimization",
}
