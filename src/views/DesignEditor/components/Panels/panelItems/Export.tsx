import React, { useState } from "react";
import { Block } from "baseui/block";
import { useStyletron } from "baseui";
import { Checkbox } from "baseui/checkbox";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { FileSpreadsheet, FileImage, FileText } from "~/components/Icons/export";
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  labelStyle,
  listItemTitleStyle,
  hintStyle,
} from "~/styles/typographyStyles";
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle,
} from "~/styles/buttonStyles";

interface ExportOption {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number }>;
}

const exportOptions: ExportOption[] = [
  {
    id: "hole-info",
    title: "炮孔信息表格",
    description: "Excel格式 (.xlsx)",
    icon: FileSpreadsheet,
  },
  {
    id: "hole-layout",
    title: "炮孔布置与起爆顺序图",
    description: "CAD图纸 (.dxf)",
    icon: FileImage,
  },
  {
    id: "blast-plan",
    title: "爆破方案文档",
    description: "Word文档 (.docx)",
    icon: FileText,
  },
  {
    id: "design-report",
    title: "爆破设计报审表",
    description: "Word文档 (.docx)",
    icon: FileText,
  },
];

export default function SchemeExport() {
  const [css] = useStyletron();
  const setIsSidebarOpen = useSetIsSidebarOpen();
  
  // 默认勾选炮孔信息表格
  const [selectedOptions, setSelectedOptions] = useState<string[]>(["hole-info"]);
  const [isExporting, setIsExporting] = useState(false);

  const handleCheckboxChange = (optionId: string) => {
    setSelectedOptions(prev => {
      if (prev.includes(optionId)) {
        return prev.filter(id => id !== optionId);
      } else {
        return [...prev, optionId];
      }
    });
  };

  const handleExport = async () => {
    if (selectedOptions.length === 0) {
      alert("请至少选择一个导出选项");
      return;
    }

    setIsExporting(true);
    try {
      // TODO: 实现导出逻辑
      console.log("导出选项:", selectedOptions);
      
      // 模拟导出过程
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      alert(`成功导出 ${selectedOptions.length} 个文件`);
    } catch (error) {
      console.error("导出失败:", error);
      alert("导出失败，请重试");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block
        $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.4rem 1.5rem 0.6rem",
        }}
      >
        <Block $style={{
          ...panelTitleContainerStyle,
          paddingBottom: "7px",
          marginBottom: "0px"
        }}>
          <span style={panelTitleNumberStyle}>15</span>
          <span style={panelTitleStyle}>爆破方案导出</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      
      <Scrollable>
        <Block padding={"0 1.5rem"}>
          {/* 子标题 */}
          <Block $style={{
            ...sectionTitleContainerStyle,
            marginTop: "0",
            marginBottom: "0",
          }}>
            <span style={sectionTitleBarStyle}></span>
            <span style={sectionTitleStyle}>选择导出文件</span>
          </Block>

          {/* 导出选项列表 */}
          <Block $style={{ marginBottom: "8px" }}>
            {exportOptions.map((option, index) => {
              const Icon = option.icon;
              const isChecked = selectedOptions.includes(option.id);
              
              return (
                <Block key={option.id}>
                  <Block
                    $style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "12px 0",
                      cursor: "pointer",
                      transition: "all 0.2s",
                      ":hover": {
                        backgroundColor: "#F5F7FA",
                        marginLeft: "-8px",
                        marginRight: "-8px",
                        paddingLeft: "8px",
                        paddingRight: "8px",
                        borderRadius: "8px",
                      },
                    }}
                  >
                    {/* 左侧：图标 + 文字 */}
                    <Block 
                      $style={{ display: "flex", alignItems: "center", flex: 1 }}
                      onClick={() => handleCheckboxChange(option.id)}
                    >
                      <Block $style={{ 
                        color: "#666666",
                        display: "flex",
                        alignItems: "center",
                        marginRight: "12px",
                      }}>
                        <Icon size={24} />
                      </Block>
                      <Block>
                        <Block $style={{
                          ...listItemTitleStyle,
                          marginBottom: "2px",
                        }}>
                          {option.title}
                        </Block>
                        <Block $style={hintStyle}>
                          {option.description}
                        </Block>
                      </Block>
                    </Block>

                    {/* 右侧：复选框 */}
                    <Checkbox
                      checked={isChecked}
                      onChange={(e) => {
                        e.stopPropagation();
                        handleCheckboxChange(option.id);
                      }}
                      overrides={{
                        Root: {
                          style: {
                            marginTop: 0,
                            marginBottom: 0,
                            marginLeft: "8px",
                          }
                        },
                        Checkmark: {
                          style: {
                            borderRadius: "4px",
                            borderWidth: "2px",
                            borderColor: isChecked ? "#2855fc" : "#D1D5DB",
                            backgroundColor: isChecked ? "#2855fc" : "#ffffff",
                          }
                        }
                      }}
                    />
                  </Block>

                  {/* 分隔线（最后一项不显示） */}
                  {index < exportOptions.length - 1 && (
                    <Block $style={{
                      height: "1px",
                      backgroundColor: "#E5E7EB",
                      margin: "0",
                    }} />
                  )}
                </Block>
              );
            })}
          </Block>

          {/* 导出按钮 */}
          <Block $style={{ marginTop: "16px", marginBottom: "0.5rem" }}>
            <div
              className={css(selectedOptions.length === 0 || isExporting ? primaryDisabledStyle : primaryButtonStyle)}
              onClick={selectedOptions.length > 0 && !isExporting ? handleExport : undefined}
            >
              <div style={selectedOptions.length === 0 || isExporting ? disabledTextStyle : primaryButtonTextStyle}>
                {isExporting ? "导出中..." : "导出并下载"}
              </div>
            </div>
          </Block>
        </Block>
      </Scrollable>
    </Block>
  );
}

