# 修改记录

## 2026-06-03 爆区规划页面功能补齐与 full-stack 架构审视

### 修改背景

用户要求按 `fullstack-dev` 思路审视当前项目，并重点检查“爆区规划”页面功能按钮是否已经实现。经检查，项目主体是 Vite + React 前端单页应用，后端以外部 API 服务形式接入；爆区规划页面已有选点识别、边界线绘制、边界类型弹窗等功能，但“手动定义爆破区域边界”区域中的部分按钮仍停留在 TODO / console 占位状态。

### 架构判断记录

- 当前项目不是同仓完整 full-stack monorepo，而是“前端 SPA + 外部后端 API 服务”的集成型架构。
- 前端技术栈为 Vite、React、Zustand、Redux、Axios、Three.js。
- 后端服务通过多个 API base URL 接入，包括业务接口、Flask 坡面处理服务、起爆网络服务、边坡布孔 FastAPI 等。
- 前后端边界中等偏弱：存在统一 `request` 实例，但也有页面直接 `fetch`、硬编码 IP、多个 API base 配置分散的问题。

### 成熟度判断记录

- Auth：低到中等。当前主要依赖 cookie 中的 `user_token` 判断登录态，并通过 Axios interceptor 附带 token；未发现 refresh token、RBAC 或完整会话续期。
- API client：中等。有统一 Axios wrapper，但 API 模块仍不完全统一，部分页面直接调用后端。
- 错误处理：中等偏低。401 有统一跳转处理，但业务错误仍大量使用 `alert` 和 `console.error`，缺少统一错误类型与用户提示映射。
- 配置管理：中等偏低。有环境变量文件，但仍存在硬编码远程 IP 和服务端口。

### 新增文件

#### `src/api/blastArea.ts`

新增爆区规划相关 API client，用于承接不适合前端直接完成的后端能力。

新增内容：

- `BoundaryType`
- `ManualBoundaryPoint`
- `ManualBoundaryImportResponse`
- `blastAreaApi.importManualBoundaryFile(file, fileType)`

预留后端接口：

```http
POST /blast-area/manual-boundary/import
Content-Type: multipart/form-data
```

请求字段：

```text
file: File
fileType: "cad" | "csv"
```

期望响应：

```json
{
  "code": 0,
  "msg": null,
  "data": {
    "points": [
      {
        "id": 1,
        "x": 0,
        "y": 0,
        "z": 0,
        "boundaryType": "VARIABLE"
      }
    ]
  }
}
```

说明：

- CAD / DXF 解析属于后端职责，前端只负责上传文件并消费标准化点位结果。
- `boundaryType` 支持 `FREE`、`VARIABLE`、`PERMANENT`。

### 修改文件

#### `src/views/DesignEditor/components/Panels/panelItems/BlastArea.tsx`

新增手动边界辅助函数：

- `normalizeManualBoundaryRows`
  - 重新编号手动边界点。
  - 自动生成边界线编号，例如 `1-2`、`2-3`、`3-1`。

- `normalizeBoundaryType`
  - 将输入值规范为 `FREE`、`VARIABLE`、`PERMANENT`。
  - 不识别或为空时默认使用 `VARIABLE`。

- `parseCsvManualBoundary`
  - 在前端解析 CSV / TSV / 分号分隔文本。
  - 支持有表头格式：`x,y,z,type`、`x,y,z,boundaryType`、`x,y,z,boundary_type`。
  - 支持无表头格式：默认第 1 列为 `x`，第 2 列为 `y`，第 3 列为 `z`，第 4 列为边界类型。
  - 过滤无效坐标行。

### 功能按钮实现记录

#### CAD 导入

原状态：

- 页面有 `CAD导入` 按钮。
- 原处理函数仅打印占位日志，未真正接入功能。

现状态：

- 按钮已接入 `handleManualBoundaryFileImportImplemented("cad", event)`。
- 前端通过 `blastAreaApi.importManualBoundaryFile` 上传文件。
- 后端成功返回点位后，自动填充手动边界表格。
- 后端未实现或请求失败时，给出明确提示：需要实现 `/blast-area/manual-boundary/import`。

职责划分：

- 前端：上传 CAD / DXF 文件，消费标准化点位响应。
- 后端：解析 CAD / DXF，返回边界点数组。

#### CSV 导入

原状态：

- 页面有 `CSV导入` 按钮。
- 原处理函数仅打印占位日志，未真正解析文件。

现状态：

- 按钮已接入 `handleManualBoundaryFileImportImplemented("csv", event)`。
- 前端直接使用 `FileReader` 读取 CSV。
- 前端解析有效边界点并填充表格。
- 自动重算控制点编号和边界线编号。

职责划分：

- 前端已完成，不依赖后端。

#### 添加边界点/线

原状态：

- 页面有 `添加边界点/线` 按钮。
- 原处理函数仅打印占位日志。

现状态：

- 按钮已接入 `handleManualBoundaryAddPointOrLineImplemented`。
- 点击后新增一行空边界点。
- 自动刷新 `控制点` 和 `边界线` 编号。
- 已接入已有撤销 / 重做历史栈。

职责划分：

- 前端已完成。

#### 确认并绘制爆区平面图

原状态：

- 页面有 `确认并绘制爆区平面图` 按钮。
- 原处理函数仅打印占位日志。

现状态：

- 按钮已接入 `handleManualBoundaryDrawPlaneImplemented`。
- 点击后校验至少 3 个有效边界点。
- 将手动边界点写入 `blastAreaStore`。
- 生成闭环签名与边界类型配置。
- 调用现有事件链路：

```ts
eventBus.emit("drawSlopeLines", { topPoints: [], bottomPoints: [] })
eventBus.emit("createBlastAreaClosedLoop", {
  slopeTopPoints,
  upperBoundaryPoints,
  segmentTypes: segmentTypesForLoop,
})
eventBus.emit("setBlastAreaClosedLoopVisible", true)
```

- 自动打开爆区边界平面图弹窗。

职责划分：

- 前端已完成。
- 后端暂不需要参与绘制逻辑。

### 验证记录

已执行：

```bash
npm run build
```

结果：

- 构建成功。
- Vite 输出了既有警告，包括 chunk 过大、Browserslist 数据较旧、部分依赖的 `"use client"` directive 被忽略。
- 这些警告不是本次修改引入的构建失败。

尝试执行：

```bash
npx tsc --noEmit
```

结果：

- 未通过。
- 失败原因来自 `node_modules/@types/d3-dispatch` 类型定义与当前项目 TypeScript `4.6.3` 不兼容。
- 该问题属于依赖类型版本 / TypeScript 版本兼容问题，不是本次新增爆区代码直接导致。

### 已知遗留问题

- 项目中仍存在硬编码后端地址，建议统一迁移到环境变量。
- API client 尚未完全统一，建议减少页面直接 `fetch` 后端服务。
- 错误处理仍偏分散，建议引入统一 `ApiError` 和错误提示映射。
- Auth 仅按 token 存在性做基础判断，建议后续补充 refresh token、服务端会话校验和权限模型。
- `BlastArea.tsx` 原文件存在编码混杂问题，后续建议单独做一次编码清理，但本次未大范围重写，以免影响既有业务逻辑。

### 本次变更文件清单

- `src/api/blastArea.ts`
- `src/views/DesignEditor/components/Panels/panelItems/BlastArea.tsx`

### 未改动但存在的工作区状态

- `ui-design/` 是原本未跟踪目录，本次未修改。
