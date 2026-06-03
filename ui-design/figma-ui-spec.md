# 边坡爆破智能设计平台 UI 设计说明

## 参考与定位

参考页面：`https://www.strayos.com/drill-and-blast-design.html`

参考重点不是照搬营销页，而是提炼其“矿山/爆破软件”的产品气质：数字地形、钻爆设计、AI 优化、成果导出、工程数据面板。新 UI 设计应服务你的现有 React 工作台，首屏就是可操作的爆破设计界面，而不是宣传首页。

## 画板

- Frame 名称：`Blast Slope Design Workbench`
- 尺寸：`1440 x 960`
- 布局：顶部导航 64px；主体四栏布局 `86 / 344 / fill / 356`
- 背景：`#EEF3F8`
- 字体：优先 `Noto Sans SC`，英文与数字可用 `Inter`

## 信息架构

1. 顶部导航
   - 平台 Logo 与中英文名称
   - 当前项目选择器
   - 云端文件、方案对比、导出爆破方案
   - 帮助与用户头像

2. 左侧功能轨
   - 导入
   - 爆区
   - 岩性
   - 结构
   - 布孔
   - 网络
   - 校核
   - 导出

3. 左侧参数/流程面板
   - 当前模块标题：爆区规划与参数设计
   - 设计流程卡片：地形与边坡模型、爆区边界、智能布孔、装药与起爆网络、安全校核与优化
   - 当前步骤内展示台阶高度、坡面角、安全距离、爆区类型等输入控件

4. 中央画布
   - 顶部工具条：3D / 2D / 剖面 segmented control，缩放、定位、撤销、重做
   - 主体地图/地形画布：等高线、爆区边界、坡面、孔网、延期线、风险孔标记
   - 浮动工具：回正视角、图层、选择、测量
   - 底部指标带：炮孔数量、总装药量、预计振速、钻孔成本、方案评分

5. 右侧智能校核面板
   - AI 设计建议
   - 关键参数
   - 安全校核
   - 药量分布
   - 成果清单

## 颜色 Tokens

- `Background / App`: `#EEF3F8`
- `Surface / Primary`: `#FFFFFF`
- `Surface / Soft`: `#F7FAFC`
- `Text / Strong`: `#172033`
- `Text / Muted`: `#64748B`
- `Border / Default`: `#DBE4EE`
- `Brand / Blue`: `#2457D6`
- `Brand / Action`: `#1677FF`
- `Data / Teal`: `#13A89E`
- `Status / Success`: `#22A06B`
- `Status / Warning`: `#F59E0B`
- `Status / Danger`: `#D92D20`
- `Data / Violet`: `#6955D9`

## 组件规格

- 顶部导航高度：64px，白色背景，底部分割线
- 按钮：高度 36px，圆角 8px，文字 13px semibold
- Icon Button：36 x 36，圆角 8px
- 左侧功能项：宽 70px，高 62px，圆角 8px，active 背景 `#EEF5FF`
- 面板卡片：圆角 8px，边框 `#DBE4EE`
- 输入框：高度 34px，圆角 7px
- Segmented Control：容器圆角 8px，选中项白底加轻阴影
- 地图画布：深色数字地形背景，等高线使用半透明白色，爆区边界使用 amber 描边

## 交互状态

- `active`：蓝色文字 + 浅蓝背景 + 蓝色边框
- `done`：绿色胶囊状态
- `warning`：黄色胶囊状态
- `risk`：红色孔位与红色状态点
- 画布 hover：孔位显示坐标、孔深、单孔药量、延期段
- AI 建议点击后：高亮对应孔位或边界调整区域

## 本地原型

本目录包含一个静态高保真原型：

`ui-design/blast-slope-figma-prototype.html`

可以直接在浏览器打开。该原型可作为 Figma 画板复刻参考，也可以在 Figma MCP 恢复后由脚本转换为 Figma frame。

## Figma MCP 状态

本次会话中 `figma-generate-design` 技能可读取，但其依赖的 `figma-use` 技能文件未出现在本机路径，工具发现也未暴露 `use_figma`、`get_screenshot`、`get_metadata` 等 Figma MCP 写入工具。因此当前无法直接把 frame 创建到 Figma 文件中。

当 Figma MCP 接通后，建议按以下顺序执行：

1. 创建新 frame：`Blast Slope Design Workbench / 1440x960`
2. 建立上述颜色变量和文字样式
3. 先绘制顶部导航、左侧功能轨和三栏布局
4. 再绘制中央地形画布与孔网
5. 最后绘制右侧 AI 校核面板
6. 截图校验文字截断、层级、间距和风险标记可读性
