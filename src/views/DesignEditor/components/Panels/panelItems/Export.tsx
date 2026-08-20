import React, { useState } from "react";
import { Block } from "baseui/block";
import { useStyletron } from "baseui";
import { Checkbox } from "baseui/checkbox";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { FileSpreadsheet, FileImage, FileText } from "~/components/Icons/export";
import {
  exportHoleInfoToExcel,
  exportHoleLayoutAndSequenceToWord,
} from "~/utils/exportExcel";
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
  successBoxStyle,
  errorBoxStyle,
} from "~/styles/typographyStyles";
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
  primaryDisabledStyle,
  disabledTextStyle,
  auxiliaryButtonStyle,
  auxiliaryButtonTextStyle,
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
    description: "Word 图文文档 (.doc)",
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
  const [exportMessage, setExportMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleCheckboxChange = (optionId: string) => {
    setSelectedOptions(prev => {
      if (prev.includes(optionId)) {
        return prev.filter(id => id !== optionId);
      } else {
        return [...prev, optionId];
      }
    });
    // 清除之前的消息
    setExportMessage(null);
  };

  // 全选/取消全选
  const handleToggleAll = () => {
    if (selectedOptions.length === exportOptions.length) {
      setSelectedOptions([]);
    } else {
      setSelectedOptions(exportOptions.map(opt => opt.id));
    }
    setExportMessage(null);
  };

  const handleExport = async () => {
    if (selectedOptions.length === 0) {
      setExportMessage({ type: 'error', text: '请至少选择一个导出选项' });
      return;
    }

    setIsExporting(true);
    setExportMessage(null);
    
    try {
      console.log("导出选项:", selectedOptions);
      let successCount = 0;
      
      // 处理炮孔信息表格导出
      if (selectedOptions.includes("hole-info")) {
        await exportHoleInfoToExcel();
        successCount++;
      }
      
      // TODO: 处理其他导出选项
      if (selectedOptions.includes("hole-layout")) {
        await exportHoleLayoutAndSequenceToWord();
        successCount++;
      }
      if (selectedOptions.includes("blast-plan")) {
        console.log("导出爆破方案文档 - 待实现");
        // successCount++;
      }
      if (selectedOptions.includes("design-report")) {
        console.log("导出爆破设计报审表 - 待实现");
        // successCount++;
      }
      
      setExportMessage({ 
        type: 'success', 
        text: `成功导出 ${successCount} 个文件` 
      });
    } catch (error) {
      console.error("导出失败:", error);
      setExportMessage({ 
        type: 'error', 
        text: error instanceof Error ? error.message : "导出失败，请重试" 
      });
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
            marginBottom: "12px",
          }}>
            <span style={sectionTitleBarStyle}></span>
            <span style={sectionTitleStyle}>选择导出文件</span>
          </Block>

          {/* 已选择数量和全选按钮 */}
          <Block $style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px"
          }}>
            <Block $style={{
              ...labelStyle,
              color: "#666",
              flex: 1
            }}>
              已选择 {selectedOptions.length} / {exportOptions.length} 项
            </Block>
            <div
              className={css(auxiliaryButtonStyle)}
              onClick={handleToggleAll}
              style={{
                padding: "6px 16px",
                fontSize: "11px",
                minWidth: "auto",
                width: "auto",
                borderRadius: "16px"
              }}
            >
              <div style={auxiliaryButtonTextStyle}>
                {selectedOptions.length === exportOptions.length ? '取消全选' : '全选'}
              </div>
            </div>
          </Block>

          {/* 导出选项列表 */}
          <Block $style={{ marginBottom: "12px" }}>
            {exportOptions.map((option, index) => {
              const Icon = option.icon;
              const isChecked = selectedOptions.includes(option.id);
              
              return (
                <Block key={option.id}>
                  <Block
                    onClick={() => handleCheckboxChange(option.id)}
                    $style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "14px 12px",
                      cursor: "pointer",
                      transition: "background-color 0.2s ease",
                      borderRadius: "8px",
                      marginBottom: index < exportOptions.length - 1 ? "8px" : "0",
                      backgroundColor: isChecked ? "rgba(40, 85, 252, 0.04)" : "transparent",
                      border: isChecked ? "1px solid rgba(40, 85, 252, 0.2)" : "1px solid #E5E7EB",
                      ":hover": {
                        backgroundColor: isChecked ? "rgba(40, 85, 252, 0.08)" : "#F9FAFB",
                      },
                    }}
                  >
                    {/* 左侧：图标 + 文字 */}
                    <Block $style={{ display: "flex", alignItems: "center", flex: 1 }}>
                      <Block $style={{ 
                        color: isChecked ? "#2855fc" : "#666666",
                        display: "flex",
                        alignItems: "center",
                        marginRight: "12px",
                        transition: "color 0.2s ease"
                      }}>
                        <Icon size={20} />
                      </Block>
                      <Block>
                        <Block $style={{
                          ...listItemTitleStyle,
                          marginBottom: "2px",
                          color: isChecked ? "#2855fc" : "#333333",
                          fontWeight: isChecked ? 600 : 500,
                          transition: "color 0.2s ease"
                        }}>
                          {option.title}
                        </Block>
                        <Block $style={{
                          ...hintStyle,
                          fontSize: "11px"
                        }}>
                          {option.description}
                        </Block>
                      </Block>
                    </Block>

                    {/* 右侧：复选框 */}
                    <Checkbox
                      checked={isChecked}
                      onChange={(e) => {
                        e.stopPropagation();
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
                </Block>
              );
            })}
          </Block>

          {/* 导出按钮 */}
          <Block $style={{ marginTop: "8px", marginBottom: "0.5rem" }}>
            <div
              className={css(selectedOptions.length === 0 || isExporting ? primaryDisabledStyle : primaryButtonStyle)}
              onClick={selectedOptions.length > 0 && !isExporting ? handleExport : undefined}
            >
              <div style={selectedOptions.length === 0 || isExporting ? disabledTextStyle : primaryButtonTextStyle}>
                {isExporting ? "导出中..." : "导出文件"}
              </div>
            </div>
          </Block>

          {/* 导出消息提示 */}
          {exportMessage && (
            <Block $style={{
              ...(exportMessage.type === 'success' ? successBoxStyle : errorBoxStyle),
              marginTop: "12px"
            }}>
              {exportMessage.text}
            </Block>
          )}
        </Block>
      </Scrollable>
    </Block>
  );
}

