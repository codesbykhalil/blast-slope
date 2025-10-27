// 保存文件相关的API接口

export interface SaveToCloudParams {
    projectId: string;
    fileName: string;
    projectData: any;
    outlineData: any;
    timestamp: string;
  }
  
  export interface SaveToLocalParams {
    fileName: string;
    projectData: any;
    outlineData: any;
  }
  
  // 模拟云端保存API
  export const mockSaveToCloudApi = {
    saveProject: async (params: SaveToCloudParams) => {
      console.log('模拟保存到云端:', params);
      
      // 模拟网络延迟
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // 模拟成功响应
      return {
        code: 1,
        data: {
          cloudFileId: `CLOUD_${Date.now()}`,
          fileName: params.fileName,
          savedAt: new Date().toISOString(),
          fileSize: '2.3MB'
        },
        msg: '云端保存成功'
      };
    }
  };
  
  // 本地文件保存工具函数
  export const saveToLocalFile = (data: any, fileName: string) => {
    try {
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      URL.revokeObjectURL(url);
      return true;
    } catch (error) {
      console.error('本地保存失败:', error);
      return false;
    }
  };
  
  // 获取当前项目数据的工具函数
  export const getCurrentProjectData = () => {
    try {
      const allProjectData = sessionStorage.getItem('AllProjectData');
      const projectId = sessionStorage.getItem('projectId');
      
      if (!allProjectData) {
        throw new Error('未找到项目数据');
      }
      
      const parsedData = JSON.parse(allProjectData);
      
      return {
        projectId: projectId || '',
        projectData: parsedData.SavedProjectMessage || {},
        outlineData: parsedData.OutlineTableData || [],
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('获取项目数据失败:', error);
      throw error;
    }
  };