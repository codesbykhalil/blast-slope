import Cookies from 'js-cookie';

/**
 * 项目ID管理工具
 * 统一管理项目ID的获取、设置和清除，确保在sessionStorage和cookie之间保持同步
 */
export const ProjectManager = {
  /**
   * 获取当前项目ID
   * 优先从sessionStorage获取，如不存在则从cookie获取
   * @returns {string} 项目ID或空字符串
   */
  getProjectId(): string {
    // 优先从sessionStorage获取
    const sessionProjectId = sessionStorage.getItem('projectId');
    if (sessionProjectId) {
      return sessionProjectId;
    }
    
    // 其次从cookie获取
    const cookieProjectId = Cookies.get('projectId');
    if (cookieProjectId) {
      // 如果只在cookie中有，同步到sessionStorage
      sessionStorage.setItem('projectId', cookieProjectId);
      return cookieProjectId;
    }
    
    return '';
  },
  
  /**
   * 设置项目ID - 同时保存到sessionStorage和cookie
   * @param {string} projectId - 项目ID
   * @param {number} cookieDays - cookie保存天数，默认7天
   */
  setProjectId(projectId: string, cookieDays: number = 7): void {
    if (!projectId) {
      console.warn('尝试设置空的项目ID');
      return;
    }
    
    // 保存到sessionStorage
    sessionStorage.setItem('projectId', projectId);
    
    // 保存到cookie
    Cookies.set('projectId', projectId, { expires: cookieDays, path: '/' });
    
    console.log(`项目ID已设置: ${projectId}`);
  },
  
  /**
   * 从API响应中提取项目ID
   * 适应多种可能的数据结构
   * @param {any} response - API响应数据
   * @returns {string} 提取的项目ID或空字符串
   */
  extractProjectIdFromResponse(response: any): string {
    try {
      if (!response) return '';
      
      // 处理不同的响应结构
      if (response.data && response.data.id) {
        return response.data.id;
      } else if (response.data && typeof response.data === 'string') {
        return response.data;
      } else if (response.data && response.data.data && response.data.data.id) {
        return response.data.data.id;
      } else if (response.data && response.data.data && typeof response.data.data === 'string') {
        return response.data.data;
      } else if (response.data && response.data.projectId) {
        return response.data.projectId;
      } else if (typeof response.data === 'object' && response.data && response.data.data && response.data.data.projectId) {
        return response.data.data.projectId;
      } else if (typeof response === 'string') {
        return response;
      }
      
      return '';
    } catch (error) {
      console.error('从响应中提取项目ID时出错:', error);
      return '';
    }
  },
  
  /**
   * 清除项目ID
   */
  clearProjectId(): void {
    sessionStorage.removeItem('projectId');
    Cookies.remove('projectId', { path: '/' });
    console.log('项目ID已清除');
  },
  
  /**
   * 验证项目ID是否有效
   * @param {string} projectId - 要验证的项目ID
   * @returns {boolean} 是否有效
   */
  isValidProjectId(projectId: string): boolean {
    // 这里可以添加更复杂的验证逻辑，如格式检查等
    return !!projectId && projectId.length > 0;
  },
  
  /**
   * 处理导入的项目数据
   * @param {any} data - 导入的数据
   */
  handleImportedData(data: any): void {
    if (!data) return;
    
    let projectId = '';
    
    // 尝试从不同位置提取projectId
    if (data.proDatas && data.proDatas.id) {
      projectId = data.proDatas.id;
    } else if (data.id) {
      projectId = data.id;
    } else if (data.projectId) {
      projectId = data.projectId;
    }
    
    if (projectId) {
      this.setProjectId(projectId);
    }
  }
};

export default ProjectManager; 