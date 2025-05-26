import { BrowserRouter, Routes, Route } from "react-router-dom"
import Dashboard from "~/views/Dashboard"
import Login from "~/views/Login/Login"
import Register from "~/views/Login/Register"
import UpdatePassword from './views/Login/UpdatePassword'
import AuthGuard from "./components/AuthGuard/AuthGuard"
import SelectModel from "~/views/DesignEditor/SelectModel"
import GraphicEditor from "~/views/DesignEditor/GraphicEditor"

/**
 * 应用路由配置
 * 
 * 路径说明：
 * / - 首页，显示模板选择界面
 * /index - 全断面设计编辑器
 */
function Router() {
  return (
    <BrowserRouter>
      <AuthGuard>
        <Routes>
          <Route path="/" element={<SelectModel />} />
          <Route path="/index" element={<GraphicEditor />} />
          <Route path="/manage" element={<Dashboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />    
          <Route path="/update-password" element={<UpdatePassword />} />
        </Routes>
      </AuthGuard>
    </BrowserRouter>
  )
}

export default Router