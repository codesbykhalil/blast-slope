export const BASE_ITEMS = [
  { id: "import", name: "Import" },              // 导入地形
  { id: "blastArea", name: "BlastArea" },        // 爆区规划
  { id: "rockSpecies", name: "RockSpecies" },    // 岩石种类
  { id: "strength", name: "Strength" },          // 岩石强度
  { id: "rockStructure", name: "RockStructure" }, // 岩体结构
  { id: "rockStructureFace", name: "RockStructureFace" }, // 岩石结构面
  { id: "blastLevel", name: "BlastLevel" },      // 岩石可爆性
  { id: "network", name: "Network" },            // 装药量与起爆网络设计
  { id: "reference", name: "Reference" },        // 药量预估
  { id: "cost", name: "Cost" },                  // 爆破成本计算
]

export enum PanelType {
  IMPORT = "Import",
  BLASTAREA = "BlastArea",
  ROCKSPECIES = "RockSpecies",
  STRENGTH = "Strength",
  ROCKSTRUCTURE = "RockStructure",
  ROCKSTRUCTUREFACE = "RockStructureFace",
  BLASTLEVEL = "BlastLevel",
  NETWORK = "Network",
  REFERENCE = "Reference",
  COST = "Cost",
}
