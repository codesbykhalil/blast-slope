import { ApiResponse, ProjectData, HoleData, CuttingArrayItem } from '../types';

// 计算相关API类型
export interface CalculateApiType {
  saveProject(data: ProjectData): Promise<ApiResponse<string>>;
  getProject(projectId: string): Promise<ApiResponse<ProjectData>>;
}

// 辅助孔API类型
export interface AuxiliaryHolesApiType {
  calculateAuxiliaryHoles(params: any): Promise<ApiResponse<any>>;
}

// 掏槽API类型
export interface CuttingApiType {
  calculateCuttingHoles(params: any): Promise<ApiResponse<HoleData[]>>;
}

// 周边孔API类型
export interface SurroundingHolesApiType {
  calculateSurroundingHoles(params: any): Promise<ApiResponse<any>>;
}
