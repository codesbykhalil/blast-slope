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
      "name": "引江补汉工程",
      "subprojects": [
        {
          "id": 2,
          "name": "分项工程1",
	  "id": 6,
          "name": "分项工程2",
          "work_areas": [
            {
              "id": 3,
              "name": "17#施工支洞工区",
            }
          ]
        }
      ]
    }
  ]
}
```

### 字段说明

| 字段                                       | 类型          | 必填 | 说明                           |
| ------------------------------------------ | ------------- | ---- | ------------------------------ |
| `code`                                   | number        | 是   | `1` 表示成功，其他值表示失败 |
| `msg`                                    | string        | 是   | 响应信息                       |
| `data`                                   | array         | 是   | 工程列表                       |
| `data[].id`                              | number/string | 是   | 管理员配置的工程 ID            |
| `data[].name`                            | string        | 是   | 工程名称                       |
| `data[].code`                            | string        | 否   | 工程编码                       |
| `data[].subprojects`                     | array         | 是   | 分项工程列表。`subprojects`  |
| `data[].subprojects[].id`                | number/string | 是   | 分项工程 ID                    |
| `data[].subprojects[].name`              | string        | 是   | 分项工程名称                   |
| `data[].subprojects[].work_areas`        | array         | 是   | 工区列表                       |
| `data[].subprojects[].work_areas[].id`   | number/string | 是   | 工区 ID                        |
| `data[].subprojects[].work_areas[].name` | string        | 是   | 工区名                         |

## 2. 创建用户项目

`POST /api/user/projects`

用途：用户选择工程、分项工程、工区，并输入桩号后，创建一个属于当前用户的项目。前端提交时 `project_id` 传空字符串，由后端生成最终 `project_id` 并在响应中返回。前端后续只使用后端返回的 `project_id`。

### Request

```json

{
  "project_id": "",
  "user_id": 1,
   "id":1,
   "name":"引江补汉工程",
  "subproject_id": 11,
  "subproject_name": "路基分项工程",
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
    "project_id": "1780918234567",
 "user_id": 1,
   "id":1,
   "name":"引江补汉工程",
  "subproject_id": 11,
  "subproject_name": "路基分项工程",
  "work_area_id": 111,
  "work_area_name": "一工区",
  "stake_number": "K0+100"，
`created_at`：
  }
}
```

### 字段说明

| 字段                   | 类型          | 必填 | 说明                                               |
| ---------------------- | ------------- | ---- | -------------------------------------------------- |
| `project_id`         | string        | 是   | 前端固定传空字符串 `""`，后端生成最终用户项目 ID |
| `admin_project_id`   | number/string | 是   | 管理员工程 ID                                      |
| `admin_project_name` | string        | 是   | 管理员工程名称快照                                 |
| `sub_project_id`     | number/string | 是   | 分项工程 ID                                        |
| `sub_project_name`   | string        | 是   | 分项工程名称快照                                   |
| `work_area_id`       | number/string | 是   | 工区 ID                                            |
| `work_area_name`     | string        | 是   | 工区名称快照                                       |
| `stake_number`       | string        | 是   | 用户输入桩号                                       |
| `created_at`         | string        | 否   | 创建时间                                           |

## 前端当前行为

- `GET /api/projectsTree` 成功且返回非空数组时，直接渲染后端数据。
- 后端接口未完成、请求失败或返回空数组时，前端临时使用一条示例树，保证创建流程可以继续调试。
- 用户确认桩号时，前端调用 `POST /api/user/saveProjects`。
- `POST` 成功后，前端使用后端响应中的 `data.project_id` 初始化当前项目数据。
- `POST` 不可用或后端未返回 `project_id` 时，前端不会本地生成项目 ID，会提示创建失败。
