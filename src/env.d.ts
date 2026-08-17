/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_PIXABAY_KEY: string
  readonly VITE_APP_PEXELS_KEY: string
  /** Spring Boot 后端根地址，如 http://127.0.0.1:8057 */
  readonly VITE_API_BASE_URL?: string
  /** 边坡布孔 FastAPI 根地址，如 http://127.0.0.1:8020 */
  readonly VITE_SLOPE_LAYOUT_API_URL?: string
  /** 开发环境认证调试日志开关，设为 false 可关闭 */
  readonly VITE_AUTH_DEBUG?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
