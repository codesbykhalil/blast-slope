import request from '~/utils/request';



interface ProjectData {
  chargeType: string;
  burstSpeed: string;
  diameter: string;
  projectId?: string;
}

// 定义错误响应的接口
interface ErrorResponse {
  message?: string;
  [key: string]: any;
}

export const calculateApi = {
  saveProject: async (projectData: ProjectData) => {
    try {
      const response = await request.post('/project/save_project', projectData);
      return response.data;
    } catch (error) {
      // 如果 request 中已经有统一错误处理，可以简化这里的代码
      throw error;
    }
  },
  
  // 保存项目ID到cookie
  saveProjectIdToCookie: (projectId: string, days: number = 7) => {
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + days);
    document.cookie = `projectId=${projectId};expires=${expiryDate.toUTCString()};path=/`;
  },
  
  // 从cookie获取项目ID
  getProjectIdFromCookie: (): string | null => {
    const cookies = document.cookie.split(';');
    const projectCookie = cookies.find(cookie => cookie.trim().startsWith('projectId='));
    
    if (projectCookie) {
      return projectCookie.trim().split('=')[1];
    }
    
    return null;
  },
  
  // 获取项目数据
  getProject: async (projectId: string) => {
    try {
      const response = await request.get(`/project/${projectId}`);
      return response.data;
    } catch (error) {
      // 如果 request 中已经有统一错误处理，可以简化这里的代码
      throw error;
    }
  }
};