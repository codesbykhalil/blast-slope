import request from '~/utils/request'

const api_name = '/user'

interface UserResponse {
  code: number
  msg: string | null
  data: {
    phone?: string // 实际为用户名
    username?: string // 实际为手机号
    password: string
    status?: number
  } | null
  map: Record<string, any>
}

export const userApi = {
  // 用户注册
  register: (data: { username: string; phone: string; password: string; status: number }): Promise<{ data: UserResponse }> => {
    return request({
      url: `${api_name}/register`,
      method: 'post',
      data
    })
  },

  // 用户登录
  login: (data: { phone: string; password: string }): Promise<{ data: UserResponse }> => {
    return request({
      url: `${api_name}/login`,
      method: 'post',
      data
    })
  },

  // 修改密码
  updatePassword: (data: { phone: string; password: string; newPassword: string }) => {
    return request({
      url: `${api_name}/update`,
      method: 'post',
      data
    })
  },

  // 修改项目名称
  saveProjectName: (data: { projectId: string; newProjectName: string }) => {
    return request({
      url: `${api_name}/updateProjectName`,
      method: 'post',
      data
    })
  },

  // 保存本地JSON
  saveLocalJson: () => {
    return request({
      url: `/project/save_local_project/1879372245002420226`,
      method: 'get'
    })
  },

  // 用户退出
  logout: () => {
    return request({
      url: `${api_name}/logout`,
      method: 'get'
    })
  }
}