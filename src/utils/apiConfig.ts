/**
 * API配置工具
 * 用于在开发和生产环境之间切换API地址
 */

// 开发模式：使用本地Flask服务器
// 生产模式：使用远程服务器
const isDevelopment = import.meta.env.DEV || import.meta.env.MODE === 'development';

// 边坡布孔 FastAPI。未配置时优先用当前页面 origin（与 nginx 同域反代 /api/*，避免 https 页面请求 http 被拦截）
const slopeLayoutFromEnv =
  typeof import.meta.env.VITE_SLOPE_LAYOUT_API_URL === "string" &&
  import.meta.env.VITE_SLOPE_LAYOUT_API_URL.trim() !== ""
    ? import.meta.env.VITE_SLOPE_LAYOUT_API_URL.trim().replace(/\/$/, "")
    : typeof import.meta.env.VITE_API_BASE_URL === "string" &&
        import.meta.env.VITE_API_BASE_URL.trim() !== ""
      ? import.meta.env.VITE_API_BASE_URL.trim().replace(/\/$/, "")
      : null

function slopeLayoutBaseRuntime(): string {
  if (slopeLayoutFromEnv) return slopeLayoutFromEnv
  if (isDevelopment) return "http://localhost:8057"
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin
  }
  return "http://bg.aiblast.cn"
}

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

  /**
   * 边坡布孔算法服务（FastAPI）。实际请求 URL 请用 `getSlopeLayoutApiUrl`（含运行时 origin 回退）。
   */
  SLOPE_LAYOUT_BASE_URL: slopeLayoutFromEnv ?? (isDevelopment ? "http://localhost:8057" : "http://bg.aiblast.cn"),
  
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

/**
 * 边坡布孔 FastAPI 完整 URL（路径需含前导 `/`，如 `/api/variable/layout`）
 */
export function getSlopeLayoutApiUrl(endpoint: string): string {
  const base = slopeLayoutBaseRuntime()
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`
  return `${base}${cleanEndpoint}`
}

// 导出当前环境信息
export const isLocalDevelopment = isDevelopment;
