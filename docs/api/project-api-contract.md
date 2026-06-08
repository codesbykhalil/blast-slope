# 工程树与用户项目 API Contract

本文档定义前端创建项目下拉组件需要的两个接口。后端接入 MySQL 时，请不要把数据库连接串、用户名或密码暴露给前端；前端只通过 HTTP API 访问。

## 1. 获取管理员工程树

`GET /api/projectsTree`

用途：返回管理员预先配置的“工程 / 分项工程 / 工区”三级树，供前端创建新项目下拉组件渲染。

### Response

```json
{
  "code": 1,
  "msg": "success",
  "data": [
    {
      "id": 1,
      "name": "G209项目",
      "code": "GC001",
      "tunnels": [
        {
          "id": 11,
          "name": "路基分项工程",
          "code": "FX001",
          "work_areas": [
            {
              "id": 111,
              "name": "一工区",
              "code": "GQ001"
            }
          ]
        }
      ]
    }
  ]
}
```

### 字段说明

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `code` | number | 是 | `1` 表示成功，其他值表示失败 |
| `msg` | string | 是 | 响应信息 |
| `data` | array | 是 | 工程列表 |
| `data[].id` | number/string | 是 | 管理员配置的工程 ID |
| `data[].name` | string | 是 | 工程名称 |
| `data[].code` | string | 否 | 工程编码 |
| `data[].tunnels` | array | 是 | 分项工程列表。为了兼容现有前端命名，字段暂定为 `tunnels` |
| `data[].tunnels[].id` | number/string | 是 | 分项工程 ID |
| `data[].tunnels[].name` | string | 是 | 分项工程名称 |
| `data[].tunnels[].code` | string | 否 | 分项工程编码 |
| `data[].tunnels[].work_areas` | array | 是 | 工区列表 |
| `data[].tunnels[].work_areas[].id` | number/string | 是 | 工区 ID |
| `data[].tunnels[].work_areas[].name` | string | 是 | 工区名称 |
| `data[].tunnels[].work_areas[].code` | string | 否 | 工区编码 |

## 2. 创建用户项目

`POST /api/user/projects`

用途：用户选择工程、分项工程、工区，并输入桩号后，创建一个属于当前用户的项目。前端提交时 `project_id` 传空字符串，由后端生成最终 `project_id` 并在响应中返回。前端后续只使用后端返回的 `project_id`。

### Request

```json
{
  "project_id": "",
  "admin_project_id": 1,
  "admin_project_name": "G209项目",
  "sub_project_id": 11,
  "sub_project_name": "路基分项工程",
  "work_area_id": 111,
  "work_area_name": "一工区",
  "stake_number": "K0+100"
}
```

### Response

```json
{
  "code": 1,
  "msg": "success",
  "data": {
    "project_id": "project_1780918234567_8f7c1e2a9b0d4c3f6a5b1d0e9c8b7a6f5e4d3c2b1a0f",
    "admin_project_id": 1,
    "admin_project_name": "G209项目",
    "sub_project_id": 11,
    "sub_project_name": "路基分项工程",
    "work_area_id": 111,
    "work_area_name": "一工区",
    "stake_number": "K0+100",
    "created_at": "2026-06-08T10:00:00+08:00"
  }
}
```

### 字段说明

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `project_id` | string | 是 | 前端固定传空字符串 `""`，后端生成最终用户项目 ID |
| `admin_project_id` | number/string | 是 | 管理员工程 ID |
| `admin_project_name` | string | 是 | 管理员工程名称快照 |
| `sub_project_id` | number/string | 是 | 分项工程 ID |
| `sub_project_name` | string | 是 | 分项工程名称快照 |
| `work_area_id` | number/string | 是 | 工区 ID |
| `work_area_name` | string | 是 | 工区名称快照 |
| `stake_number` | string | 是 | 用户输入桩号 |
| `created_at` | string | 否 | 创建时间，建议 ISO 8601 |

## 前端当前行为

- `GET /api/projectsTree` 成功且返回非空数组时，直接渲染后端数据。
- 后端接口未完成、请求失败或返回空数组时，前端临时使用一条示例树，保证创建流程可以继续调试。
- 用户确认桩号时，前端调用 `POST /api/user/projects`。
- `POST` 成功后，前端使用后端响应中的 `data.project_id` 初始化当前项目数据。
- `POST` 不可用或后端未返回 `project_id` 时，前端不会本地生成项目 ID，会提示创建失败。
