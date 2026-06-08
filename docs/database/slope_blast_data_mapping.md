# 边坡爆破项目数据持久化梳理

> 说明：当前仓库只有前端代码，没有后端代码、数据库连接配置或 Navicat 连接信息。因此本文件基于前端 `api`、`store`、`utils/projectDataManager.ts`、各面板页面的数据读写行为整理。  
> 如果需要精确判断 `blast.blast_design` 现有表是否可直接复用，需要提供 Navicat 中 `blast_design` 的建表 SQL，或提供可访问的数据库连接信息。

## 1. 前端需要持久化的数据

### 1.1 项目基础数据

来源：
- `src/utils/projectDataManager.ts`
- `src/utils/projectManager.ts`
- `src/api/cloudFile.ts`
- `src/api/saveFile.ts`
- `src/views/DesignEditor/components/Navbar/*`

需要持久化：
- 项目 ID：`projectId`
- 项目名称：`projectName`
- 单位工程/工区：`workArea`
- 工点名称：`tunnelName`
- 桩号：`pileNumber`
- 组织 ID：`orgId`
- 云端文件/工作面 ID：`workfaceId`
- 开挖/布孔模板：`excavationCode`、`selectedTemplate`
- 作业方式：`isMachine`
- 当前模型文件：`currentModelFileName`
- 项目快照：`AllProjectData`、`SavedProjectMessage`、`OutlineTableData`

建议表：
- `slope_project`
- `slope_project_snapshot`
- `slope_model_file`

### 1.2 岩体与地质参数

来源：
- `src/store/rockSpeciesStore.ts`
- `src/store/rockStrengthStore.ts`
- `src/store/rockStructureStore.ts`
- `src/store/rockStructureFaceStore.ts`
- `src/store/groundStressStore.ts`
- `src/views/DesignEditor/components/Panels/panelItems/RockSpecies.tsx`
- `src/views/DesignEditor/components/Panels/panelItems/Strength.tsx`
- `src/views/DesignEditor/components/Panels/panelItems/RockStructure.tsx`
- `src/views/DesignEditor/components/Panels/panelItems/RockStructureFace.tsx`

需要持久化：
- 岩石类型 ID/名称：`rockId`、`selectedRockType`
- 岩石强度：`ucs`、`selectedStrength`、`selectedRangeIndex`
- 岩体结构评分：`structureScore`
- 围岩等级：`rockClassification`
- 结构面评分：`structuralPlaneScore`
- 结构面明细：胶结程度、粗糙度、风化程度
- 地应力：`buriedDeep`、`initialGroundStress`
- 图片识别结果及上传图片路径/文件名

建议表：
- `slope_rock_geology`
- `slope_uploaded_asset`

### 1.3 现场工况与爆破参数

来源：
- `src/store/blastAreaStore.ts`
- `src/store/blastParametersStore.ts`
- `src/views/DesignEditor/components/Panels/panelItems/SiteCondition.tsx`
- `src/utils/projectDataManager.ts`

需要持久化：
- 超深：`superDepth`
- 坡面/开挖面倾角：`slopeAngle`
- 孔距：`holeSpacing`
- 排距：`rowSpacing`
- 最小抵抗线：`minResistanceLine`
- 台阶高度：`bench_height`
- 主爆孔/周边孔直径、炸药类型、密度、爆速
- 装药类型：`chargeType`
- 炮孔长度/设计进尺：`holeLength`
- 坐标偏移：`offsetX`、`offsetY`

建议表：
- `slope_blast_parameter`

### 1.4 边坡爆区、边界线与模型导入数据

来源：
- `src/store/blastAreaStore.ts`
- `src/api/blastArea.ts`
- `src/views/DesignEditor/components/Panels/panelItems/BlastArea.tsx`
- `src/views/DesignEditor/components/Canvas/Canvas3D.tsx`

需要持久化：
- 框选爆区坐标：`coordTableData`
- 手动坡顶点：`slopeTopData`
- 手动坡脚点：`slopeBottomData`
- 后端识别坡顶/坡脚边界：`upperBoundaryData`、`lowerBoundaryData`
- 爆区闭合圈数据：`blastBoundaryLoopSlopeTopPoints`、`blastBoundaryLoopUpperBoundaryPoints`
- 边界分段类型：`FREE_FACE`、`VARIABLE`、`PERMANENT`
- 边界配置签名：`boundaryConfigSignature`
- CAD/CSV/PLY 等导入文件元数据

建议表：
- `slope_blast_area`
- `slope_boundary_point`
- `slope_boundary_segment`
- `slope_import_file`

### 1.5 自动布孔与炮孔数据

来源：
- `src/store/autoHoleStore.ts`
- `src/views/DesignEditor/components/Panels/panelItems/AutoHole.tsx`
- `src/api/holes.ts`
- `src/utils/slopeLayoutClient.ts`
- `src/utils/exportExcel.ts`

需要持久化：
- 布孔方式：`holeMethod`，取值 `row` 或 `adaptive`
- 排数：`rowCount`
- 容差阈值：`toleranceThreshold`
- 调整阈值：`adjustmentThreshold`
- 布孔算法结果：`slope-auto-holes`
- 炮孔坐标：`x1/y1/z1/x2/y2/z2`
- 炮孔类型：`cutting`、`surrounding`、`auxiliary`
- 周边孔是否底板孔：`isBottom`
- 辅助孔/内圈孔层级：`shrinkNum`
- 炮孔前端/后端 ID 映射

建议表：
- `slope_hole_layout`
- `slope_hole`

### 1.6 起爆网络、药量、成本、安全校核和优化

来源：
- `src/store/networkStore.ts`
- `src/types/network.ts`
- `src/api/network.ts`
- `src/api/cost.ts`
- `src/api/export.ts`
- `src/views/DesignEditor/components/Panels/panelItems/Network.tsx`
- `src/views/DesignEditor/components/Panels/panelItems/Reference.tsx`
- `src/views/DesignEditor/components/Panels/panelItems/Cost.tsx`
- `src/views/DesignEditor/components/Panels/panelItems/SafetyCheck.tsx`

需要持久化：
- 起爆网络计算请求：`singleChargeLimit`、`blastType`、`stepType`
- 起爆顺序结果：`Firing_sequence`、`Time`、`Explosive_amount`
- 参数表人工调整：`SaveSequenceTableRequest.rows`
- 药量估算表：`dosage-estimation-table-data`
- 成本输入和计算结果：人工、炸药、雷管、设备、其他费用，总成本
- 安全校核参数与结果
- 优化参数与建议：`param1` 到 `param6`、`suggestions`

建议表：
- `slope_network_design`
- `slope_network_sequence`
- `slope_dosage_adjustment`
- `slope_cost`
- `slope_safety_check`
- `slope_optimization`

## 2. 前端需要从后端导入并展示的数据

### 2.1 项目与云端文件

API：
- `/project/get_project/{projectId}`
- `/project/getAllHole/{projectId}`
- `/project/sync`
- `/project/save_local_project/...`

展示内容：
- 项目名称、工程信息、云端文件列表
- 已保存项目快照
- 已保存炮孔坐标

### 2.2 岩性、强度和药量识别

API：
- `http://119.45.235.102:8089/rockType/all`
- `http://212.64.29.33:1221/uploadImg`
- `http://212.64.29.33:8088/process_file`
- `http://119.45.235.102:8094/process_file_yaoliang`
- `/mwd/downloadByTime`

展示内容：
- 岩石类型下拉选项
- 岩样图片识别结果
- 岩石强度识别结果
- 药量估算/药卷调整表

### 2.3 边界和布孔算法

API：
- `/blast-area/manual-boundary/import`
- `/api/permanent/layout`
- `/api/variable/layout`
- `/save_blast_params`

展示内容：
- CAD/CSV 导入边界点
- 3D 模型识别出的坡顶/坡脚边界线
- 按排布孔/自适应布孔结果
- 现场工况和爆破参数保存结果

### 2.4 起爆网络、成本、导出

API：
- `/api/blast/firing-sequence`
- `/api/blast/straight-sequence`
- `/api/blast/up-sequence`
- `/api/blast/md-sequence`
- `/api/blast/dw-sequence`
- `/api/blast/hole-params/{projectId}`
- `/api/blast/save-design`
- `/api/blast/save-sequence-table`
- `/api/blast/get-design/{projectId}`
- `/api/blast/statistics/{projectId}`
- `/cost/calculate`
- `/cost/save`
- `/cost/get/{projectId}`
- `/excel/blast_holes_table/{projectId}`
- `/excel/blast_holes_layout/{projectId}`
- `/excel/blast_manual/{projectId}`
- `/excel/blast_plan/{projectId}`

展示内容：
- 起爆顺序图/表
- 炮孔参数表
- 网络统计信息
- 成本计算结果
- Excel/DXF/Word/PDF 导出文件

## 3. 对 `blast_design` 旧库的复用判断

在没有拿到 `blast_design` 建表 SQL 的情况下，只能按前端字段和接口推断。

### 可复用或高概率可复用

- 项目主表：如果旧库有项目 ID、项目名称、组织、工作面/桩号等字段，可复用或迁移为 `slope_project`。
- 炮孔坐标表：旧库如果已有掏槽孔、周边孔、辅助孔坐标表，可复用字段结构中的 `project_id`、`x1/y1/z1/x2/y2/z2`、孔类型、孔深、装药量、起爆时间。
- 起爆网络表：旧库如果已有起爆顺序、起爆时间、单孔药量等字段，可复用计算结果存储结构。
- 成本表、优化建议表、导出记录表：业务差异小，可复用或仅加 `project_type = 'slope'` 区分。
- 岩石类型字典表：可直接复用字典数据。

### 不建议直接复用，建议新建

- 边坡爆区边界：`coordTableData`、坡顶/坡脚线、上下边界线、闭合圈数据，是边坡项目特有。
- 边界分段类型：`FREE_FACE`、`VARIABLE`、`PERMANENT`，与隧道/掌子面结构不同。
- 边坡模型文件：PLY/CAD/CSV 模型导入、模型文件名、识别结果需要独立管理。
- 自适应/按排布孔算法参数：`rowCount`、`toleranceThreshold`、`adjustmentThreshold` 是边坡布孔算法专用。
- 布孔方案版本：同一边坡项目可能多次导入边界、多次生成布孔，需要方案版本表，而不是只覆盖旧炮孔。

## 4. 推荐库结构

建议新建数据库：`slope_blast_design`

原则：
- 保留旧爆破库可复用的项目、炮孔、起爆、成本、导出结构。
- 对边坡专属几何/模型/边界/布孔方案新增独立表。
- 使用 `BIGINT` 主键，但前端传输时仍以字符串处理，避免 JavaScript 大整数精度丢失。
- 坐标、药量、成本等数值用 `DECIMAL`，不要用 `FLOAT` 存关键工程数据。
- 对前端原始复杂 JSON 保留 `raw_payload` 字段，便于兼容当前页面状态和后续迭代。

