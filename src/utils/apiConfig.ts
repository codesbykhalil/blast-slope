/**
 * API配置工具
 * 用于在开发和生产环境之间切换API地址
 */

// 开发模式：使用本地Flask服务器
// 生产模式：使用远程服务器
const isDevelopment = import.meta.env.DEV || import.meta.env.MODE === 'development';

// API基础地址配置
export const API_CONFIG = {
  // Flask后端API地址 (app3.py - 端口5000)
  FLASK_BASE_URL: isDevelopment 
    ? 'http://localhost:5000'  // 本地开发
    : 'http://212.64.29.33:5001',  // 生产环境
  
  // 起爆网络API地址 (app_denotation.py - 端口5002)
  DETONATION_NETWORK_BASE_URL: isDevelopment
    ? 'http://localhost:5002'  // 本地开发
    : 'http://212.64.29.33:5002',  // 生产环境
  
  // 其他API地址（如果有）
  OTHER_API_BASE_URL: 'http://212.64.29.33:8088',
  IMAGE_API_BASE_URL: 'http://212.64.29.33:8080',
};

/**
 * 获取Flask API的完整URL (app3.py - 端口5000)
 * @param endpoint API端点（如 '/process_slope_ply'）
 * @returns 完整的API URL
 */
export function getFlaskApiUrl(endpoint: string): string {
  // 移除开头的斜杠（如果有）
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_CONFIG.FLASK_BASE_URL}${cleanEndpoint}`;
}

/**
 * 获取起爆网络API的完整URL (app_denotation.py - 端口5002)
 * @param endpoint API端点（如 '/design_detonation_network'）
 * @returns 完整的API URL
 */
export function getDetonationNetworkApiUrl(endpoint: string): string {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_CONFIG.DETONATION_NETWORK_BASE_URL}${cleanEndpoint}`;
}

/**
 * 获取其他API的完整URL
 * @param endpoint API端点
 * @returns 完整的API URL
 */
export function getOtherApiUrl(endpoint: string): string {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_CONFIG.OTHER_API_BASE_URL}${cleanEndpoint}`;
}

/**
 * 获取图片API的完整URL
 * @param endpoint API端点
 * @returns 完整的API URL
 */
export function getImageApiUrl(endpoint: string): string {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_CONFIG.IMAGE_API_BASE_URL}${cleanEndpoint}`;
}

// 导出当前环境信息
export const isLocalDevelopment = isDevelopment;
