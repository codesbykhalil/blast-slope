import React from "react";
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { styled } from "baseui";

// 样式化组件定义
const ExportContainer = styled('div', {
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  padding: '20px',
  maxWidth: '600px',
  margin: '0 auto',
});

const ExportCard = styled('div', {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
  padding: '20px',
  transition: 'all 0.3s ease',
  cursor: 'pointer',
  border: '1px solid #e0e0e0',
  ':hover': {
    transform: 'translateY(-2px)',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
    borderColor: '#3498db',
  },
});

const ExportTitle = styled('h3', {
  fontSize: '16px',
  fontWeight: 600,
  color: '#2c3e50',
  margin: '0 0 8px 0',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
});

const ExportDescription = styled('p', {
  fontSize: '14px',
  color: '#7f8c8d',
  margin: '0',
});

const FileTypeBadge = styled('span', {
  display: 'inline-block',
  padding: '4px 8px',
  borderRadius: '4px',
  fontSize: '12px',
  fontWeight: 500,
  backgroundColor: '#e0f7fa',
  color: '#00838f',
  marginLeft: '8px',
});

const SectionHeader = styled('div', {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  marginBottom: '20px',
  padding: '0 20px',
});

const SectionTitle = styled('h2', {
  fontSize: '20px',
  fontWeight: 'bold',
  color: '#000000',
  margin: '0',
});

const SectionIndicator = styled('span', {
  width: '6px',
  height: '20px',
  backgroundColor: 'rgb(41, 49, 55)',
  borderRadius: '3px',
  display: 'inline-block'
});

// 组件逻辑
export default function () {
  const setIsSidebarOpen = useSetIsSidebarOpen();

  // 处理导出按钮点击事件
  const handleExport = (option: string) => {
    switch (option) {
      case "option1":
        console.log("导出炮孔信息表格(xlsx文件)");
        break;
      case "option2":
        console.log("导出炮孔布置图(dxf文件)");
        break;
      case "option3":
        console.log("生成爆破软件说明书(word文件)");
        break;
      default:
        break;
    }
  };

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block $style={{
        display: "flex",
        alignItems: "center",
        fontWeight: 500,
        justifyContent: "space-between",
        padding: "1.4rem 1.5rem",
        borderBottom: "1px solid #e0e0e0"
      }}>
        <Block $style={{
          fontSize: "18px",
          color: "#1a1a1a",
          borderBottom: "2px solid rgb(41, 49, 55)",
          paddingBottom: "7px",
          marginBottom: "0px",
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}>
          <span style={{
            background: "rgb(41, 49, 55)",
            color: "white",
            width: "24px",
            height: "24px",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "14px",
          }}>15</span>
          <span style={{
            fontSize: "20px",
            fontWeight: "bold",
          }}>爆破方案导出</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      
      <SectionHeader>
        <SectionIndicator />
        <SectionTitle>爆破方案导出</SectionTitle>
      </SectionHeader>

      <ExportContainer>
        <ExportCard onClick={() => handleExport("option1")}
          style={{
            width: '100%',
            maxWidth: '420px',
            minHeight: '48px',
            margin: '0 auto',
            border: '1.5px solid #1a1a1a',
            borderRadius: '12px',
            boxShadow: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            padding: '18px 32px',
            fontSize: '18px',
            fontWeight: 500,
            letterSpacing: 0,
            marginBottom: '24px',
            cursor: 'pointer',
            background: '#fff',
            transition: 'all 0.2s',
            height: '56px',
          }}
        >
          炮孔信息表格导出/xlsx
        </ExportCard>

        <ExportCard onClick={() => handleExport("option2")}
          style={{
            width: '100%',
            maxWidth: '420px',
            minHeight: '48px',
            margin: '0 auto',
            border: '1.5px solid #1a1a1a',
            borderRadius: '12px',
            boxShadow: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            padding: '18px 32px',
            fontSize: '18px',
            fontWeight: 500,
            letterSpacing: 0,
            marginBottom: '24px',
            cursor: 'pointer',
            background: '#fff',
            transition: 'all 0.2s',
            height: '56px',
          }}
        >
          炮孔布置与起爆顺序图导出/dxf
        </ExportCard>

        <ExportCard onClick={() => handleExport("option3")}
          style={{
            width: '100%',
            maxWidth: '420px',
            minHeight: '48px',
            margin: '0 auto',
            border: '1.5px solid #1a1a1a',
            borderRadius: '12px',
            boxShadow: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            padding: '18px 32px',
            fontSize: '18px',
            fontWeight: 500,
            letterSpacing: 0,
            marginBottom: '24px',
            cursor: 'pointer',
            background: '#fff',
            transition: 'all 0.2s',
            height: '56px',
          }}
        >
          爆破方案设计说明书导出/docx
        </ExportCard>
      </ExportContainer>
    </Block>
  );
}