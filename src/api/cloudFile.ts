import request from '~/utils/request'

const api_name = '/project'
export const cloudFileApi = {
  // 获取所有数据 - 根据用户ID获取该用户的所有项目列表
  getAllData(userId: string | number) {
    return request({
      url: `${api_name}/getAllData/${userId}`,
      method: 'get'
    })
  },
  // 获取项目详情
  getProject(projectId: string | number) {
    return request({
      url: `${api_name}/get_project/${projectId}`,
      method: 'get'
    })
  },
  // 获取项目所有炮孔数据（参数 + 坐标）
  getAllHole(projectId: string | number) {
    return request({
      url: `${api_name}/getAllHole/${projectId}`,
      method: 'get'
    })
  }
}