# PLY 生成脚本使用说明

在项目根目录执行：

```bash
node "public/static/model/generate-stepped-slope-ply.mjs"
```

可选：自定义参数（示例）：

```bash
node "public/static/model/generate-stepped-slope-ply.mjs" --length 100 --width 50 --drop 10 --topZ 0 --roughness 0.28 --seed 21213 --nx 401 --ny 201 --output "public/static/model/two-level-stepped-slope.ply"
```

注意：生成的模型文件要及时移动，不要一起提交了
