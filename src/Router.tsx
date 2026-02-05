import { BrowserRouter, Routes, Route } from "react-router-dom"
import Dashboard from "~/views/Dashboard"
import AuthGuard from "./components/AuthGuard/AuthGuard"
import MainEditor from "~/views/DesignEditor/MainEditor"
import GraphicEditor from "~/views/DesignEditor/GraphicEditor"

/**
 * 应用路由配置
 * 
 * 路径说明：
 * / - 首页，显示模板选择界面（整合登录功能）
 */
function Router() {
  return (
    <BrowserRouter>
      <AuthGuard>
        <Routes>
          <Route path="/" element={<MainEditor />} />
          <Route path="/index" element={<GraphicEditor />} />
          <Route path="/manage" element={<Dashboard />} />
        </Routes>
      </AuthGuard>
    </BrowserRouter>
  )
}

export default Router