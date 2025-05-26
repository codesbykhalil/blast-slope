import React, { useState } from "react"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { styled } from "baseui"
import useLoginModal from "~/hooks/useLoginModal"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { DesignType } from "~/interfaces/DesignEditor"
import tunnel1Icon from "~/assets/icons/tunnel-1.png"
import tunnel2Icon from "~/assets/icons/tunnel-2.png"
import tunnel3Icon from "~/assets/icons/tunnel-3.png"
import tunnel4Icon from "~/assets/icons/tunnel-4.png"
import LoginModal from "~/components/LoginModal/LoginModal"
import { useNavigate } from "react-router-dom"

const Container = styled("div", {
  background: "linear-gradient(90deg, #001529, #003366)",
  minHeight: "100vh",
  width: "100vw",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "2rem 0",
  color: "#ffffff",
  overflow: "hidden",
})

const Title = styled("h1", {
  fontSize: "2rem",
  fontWeight: "bold",
  marginBottom: "1rem",
  textAlign: "center",
  color: "#ffffff",
  textShadow: "0 2px 4px rgba(0,0,0,0.3)",
})

const Subtitle = styled("h2", {
  fontSize: "1.5rem",
  fontWeight: "500",
  marginBottom: "3rem",
  textAlign: "center",
  color: "rgba(255,255,255,0.8)",
  textShadow: "0 2px 4px rgba(0,0,0,0.2)",
})

const Grid = styled("div", {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "2rem",
  width: "100%",
  maxWidth: "1200px",
  margin: "0 auto",
  padding: "0 2rem",
  "@media screen and (min-width: 1024px)": {
    gridTemplateColumns: "repeat(4, 1fr)",
  },
})

const Card = styled(Button, {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  padding: "2rem",
  borderRadius: "12px",
  background: "rgba(255,255,255,0.1)",
  backdropFilter: "blur(10px)",
  border: "1px solid rgba(255,255,255,0.2)",
  cursor: "pointer",
  transition: "all 0.3s ease",
  minHeight: "200px",
  width: "100%",
  ":hover": {
    transform: "translateY(-5px)",
    border: "1px solid rgba(255,255,255,0.3)",
    boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
  },
})

const Icon = styled("div", {
  width: "150px",
  height: "100px",
  "& img": {
    width: "100%",
    height: "100%",
    objectFit: "contain",
  },
})

const CardTitle = styled("div", {
  fontSize: "1.125rem",
  fontWeight: "500",
  color: "#ffffff",
  textAlign: "center",
  marginBottom: "1rem",
})

const Footer = styled("div", {
  marginTop: "auto",
  width: "100%",
  textAlign: "center",
  padding: "2rem 0",
  color: "rgba(255,255,255,0.6)",
  fontSize: "0.875rem",
  background: "rgba(0,0,0,0.2)",
})

/**
 * SelectModel组件 - 应用首页
 * 
 * 提供各种隧道爆破设计模板选择，根据用户选择导航到对应模块
 */
function SelectModel() {
  const { setEditorType, setEditorConfig } = useDesignEditorContext()
  const { isOpen, setIsOpen, checkLogin } = useLoginModal()
  const navigate = useNavigate()
  
  // 定义模板数据
  const templates: Array<{id: string; title: string; icon: string; type: DesignType; url: string}> = [
    // 上排四个模块
    {
      id: "full-wedge-1",
      title: "全断面+楔形掏槽",
      icon: tunnel1Icon,
      type: "GRAPHIC",
      url: "/index"
    },
    {
      id: "partial-wedge-1",
      title: "分台阶+楔形掏槽",
      icon: tunnel2Icon,
      type: "PRESENTATION",
      url: "/index"
    },
    {
      id: "full-straight-1",
      title: "全断面+直孔掏槽",
      icon: tunnel3Icon,
      type: "VIDEO",
      url: "/index"
    },
    {
      id: "partial-straight-1",
      title: "分台阶+直孔掏槽",
      icon: tunnel4Icon,
      type: "GRAPHIC",
      url: "/index"
    },
    // 下排四个模块
    {
      id: "full-wedge-2",
      title: "全断面+楔形掏槽",
      icon: tunnel1Icon,
      type: "GRAPHIC",
      url: "/index"
    },
    {
      id: "partial-wedge-2",
      title: "分台阶+楔形掏槽",
      icon: tunnel2Icon,
      type: "PRESENTATION",
      url: "/index"
    },
    {
      id: "full-straight-2",
      title: "全断面+直孔掏槽",
      icon: tunnel3Icon,
      type: "VIDEO",
      url: "/index"
    },
    {
      id: "partial-straight-2",
      title: "分台阶+直孔掏槽",
      icon: tunnel4Icon,
      type: "GRAPHIC",
      url: "/index"
    }
  ]

  // 处理卡片点击
  const handleCardClick = (template: typeof templates[0]) => {
    checkLogin(() => {
      // 存储选中的模板信息
      localStorage.setItem('selectedTemplate', JSON.stringify({
        id: template.id,
        type: template.type,
        title: template.title,
        icon: template.icon
      }))
      
      // 设置编辑器类型和配置
      setEditorType(template.type)
      setEditorConfig({
        icon: template.icon,
        title: template.title,
      })
      
      // 导航到指定页面（统一使用/index）
      navigate(template.url)
    })
  }

  return (
    <Container>
      <Title>隧道爆破智能设计平台</Title>
      <Subtitle>Blasting Design Online System for NATM Tunnels</Subtitle>
      
      <LoginModal isOpen={isOpen} onClose={() => setIsOpen(false)} />

      <Block marginBottom="2rem" display="flex" alignItems="center" justifyContent="center">
        <Button
          overrides={{
            BaseButton: {
              style: {
                background: "linear-gradient(45deg, #4a90e2, #357abd)",
                color: "white",
                border: "none",
                paddingLeft: "24px",
                paddingRight: "24px",
                paddingTop: "12px",
                paddingBottom: "12px",
                fontSize: "1.125rem",
                fontWeight: "500",
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(74,144,226,0.3)",
                ":hover": {
                  background: "linear-gradient(45deg, #5a9ee8, #4289d0)",
                  transform: "translateY(-2px)",
                  boxShadow: "0 6px 16px rgba(74,144,226,0.4)",
                },
              },
            },
          }}
        >
          一键设计模块
        </Button>
      </Block>

      <Grid>
        {templates.map((template) => (
          <Card
            key={template.id}
            onClick={() => handleCardClick(template)}
            overrides={{
              BaseButton: {
                style: {
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(255,255,255,0.1)",
                  backdropFilter: "blur(10px)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  ":hover": {
                    background: "rgba(255,255,255,0.15)",
                    border: "1px solid rgba(255,255,255,0.3)",
                    transform: "translateY(-5px)",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
                  },
                },
              },
            }}
          >
            <Icon>
              <img src={template.icon} alt={template.title} />
            </Icon>
            <CardTitle style={{
              paddingTop: "3.5rem",
            }}>{template.title}</CardTitle>
          </Card>
        ))}
      </Grid>

      <Footer>
        技术支持：江汉大学精细爆破国家重点实验室 &nbsp;&nbsp;&nbsp; Tel: 13283834260 &nbsp;&nbsp;&nbsp; Email: 52472106@qq.com
      </Footer>
    </Container>
  )
}

export default SelectModel
