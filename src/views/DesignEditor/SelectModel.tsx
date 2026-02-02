import React, { useState } from "react"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { styled } from "baseui"
import useLoginModal from "~/hooks/useLoginModal"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { DesignType } from "~/interfaces/DesignEditor"
import tunnel1Icon from "~/assets/icons/slope-logo.png"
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
    {
      id: "full-wedge-1",
      title: "边坡爆破设计",
      icon: tunnel1Icon,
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
      <Title>边坡爆破智能设计平台</Title>
      <Subtitle>Blasting Design Online System for Slope</Subtitle>
      
      <LoginModal isOpen={isOpen} onClose={() => setIsOpen(false)} />

      <Grid style={{ 
        display: "flex", 
        justifyContent: "center" ,
        marginTop: "10rem"
      }}>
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
                  background: "rgba(130, 137, 197, 0.1)",
                  backdropFilter: "blur(10px)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  maxWidth: "300px",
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
        技术支持：江汉大学精细爆破全国重点实验室 &nbsp;&nbsp;&nbsp; Tel: 13283834260 &nbsp;&nbsp;&nbsp; Email: 52472106@qq.com
      </Footer>
    </Container>
  )
}

export default SelectModel


/* ============================================
 * 新版本首页（左右两栏布局 + 轮播图）
 * 已注释保留，供团队评估后决定是否启用
 * ============================================

import React, { useState, useEffect } from "react"
import { Block } from "baseui/block"
import { Button } from "baseui/button"
import { Input } from "baseui/input"
import { styled } from "baseui"
import { ChevronRight, ChevronLeft as ChevronLeftIcon } from "baseui/icon"
import useDesignEditorContext from "~/hooks/useDesignEditorContext"
import { DesignType } from "~/interfaces/DesignEditor"
import { useNavigate } from "react-router-dom"
import { useUserStore } from '~/store/userStore'
import { userApi } from '~/api/user'
import { toaster } from 'baseui/toast'
import tunnel1Icon from "~/assets/icons/slope-logo.png"
import { buttonColors, buttonSizes, buttonTypography, buttonEffects } from '~/styles/buttonStyles'

// 导入轮播图片
import carousel1 from "~/assets/images/carousel/carousel-1.jpg"
import carousel2 from "~/assets/images/carousel/carousel-2.jpg"
import carousel3 from "~/assets/images/carousel/carousel-3.jpg"

// ... 新版本的完整代码在这里 ...
// 包含左右两栏布局、轮播图、登录表单、切换账号等功能
// 详见之前的实现

============================================ */
