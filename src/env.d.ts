/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_PIXABAY_KEY: string
  readonly VITE_APP_PEXELS_KEY: string
  /** 边坡布孔 FastAPI 根地址，如 http://127.0.0.1:8020 */
  readonly VITE_SLOPE_LAYOUT_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
