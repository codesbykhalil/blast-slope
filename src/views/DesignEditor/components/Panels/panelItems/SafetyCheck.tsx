import React, { useMemo, useState } from "react";
import { Block } from "baseui/block";
import { Input } from "baseui/input";
import { useStyletron } from "baseui";
import { createPortal } from "react-dom";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  containerSpacingStyle,
} from "~/styles/typographyStyles";
import {
  auxiliaryButtonStyle,
  auxiliaryButtonTextStyle,
  auxiliaryDisabledStyle,
  disabledTextStyle,
} from "~/styles/buttonStyles";
import { typeDotHintStyle } from "~/styles/tableStyles";
import { useSafetyCheckStore } from "~/store/safetyCheckStore";
import { useDosageStore } from "~/store/dosageStore";
import { useBlastParametersStore } from "~/store/blastParametersStore";

export default function SafetyCheck() {
  const [css] = useStyletron();
  const setIsSidebarOpen = useSetIsSidebarOpen();
  
  // Tooltip状态
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  
  // 从store获取状态
  const {
    protectionDistance,
    allowedVelocity,
    minWarningDistance,
    setProtectionDistance,
    setAllowedVelocity,
    setMinWarningDistance,
  } = useSafetyCheckStore();

  // 获取单段药量Q（kg）- 取第一个装药量数据
  const dosageData = useDosageStore((state) => state.dosageData);
  const dosage = dosageData.length > 0 ? dosageData[0].dosage : null;
  
  // 获取炮孔孔径D（mm）- 使用主爆孔直径
  const diameter = useBlastParametersStore((state) => state.parameters.main_hole_diameter);

  const handleNumberChange = (
    value: string,
    setValue: (v: string) => void
  ) => {
    // 允许空字符串、负号、数字和小数点
    if (value === '' || value === '-' || /^-?\d*\.?\d*$/.test(value)) {
      setValue(value);
    }
  };

  // Tooltip处理函数
  const handleTooltipShow = (type: string, e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltipPosition({
      x: rect.left + rect.width / 2,
      y: rect.top - 10
    });
    setActiveTooltip(type);
  };

  const handleTooltipHide = () => {
    setActiveTooltip(null);
  };

  // 计算爆破振动安全距离 R_vibration = Q^(1/3) * (K / V)^(1/α)
  const vibrationSafeDistance = useMemo(() => {
    const Q = typeof dosage === 'number' ? dosage : Number(dosage);
    const V = Number(allowedVelocity);
    
    if (!Number.isFinite(Q) || Q <= 0 || !Number.isFinite(V) || V <= 0) {
      return null;
    }

    const K = 250;
    const alpha = 1.8;
    const Q13 = Math.cbrt(Q);
    const base = K / V;
    const exponent = 1 / alpha;
    const R = Q13 * Math.pow(base, exponent);
    
    return R;
  }, [dosage, allowedVelocity]);

  // 计算飞石距离 Rf = 1.57 * D
  const flyrockDistance = useMemo(() => {
    const D = Number(diameter);
    if (!Number.isFinite(D) || D <= 0) {
      return null;
    }
    return 1.57 * D;
  }, [diameter]);

  // 判断保护对象距离是否安全
  const isProtectionDistanceSafe = useMemo(() => {
    const R = Number(protectionDistance);
    if (!Number.isFinite(R) || R <= 0 || vibrationSafeDistance === null) {
      return null;
    }
    return R >= vibrationSafeDistance;
  }, [protectionDistance, vibrationSafeDistance]);

  // 校验最小警戒距离是否满足所有条件
  const warningDistanceValidation = useMemo(() => {
    const warningDist = Number(minWarningDistance);
    const protectionDist = Number(protectionDistance);
    
    if (!Number.isFinite(warningDist) || warningDist <= 0) {
      return { isValid: null, message: '' };
    }

    const conditions: string[] = [];
    
    if (Number.isFinite(protectionDist) && protectionDist > 0) {
      if (warningDist < protectionDist) {
        conditions.push(`应≥保护对象距离(${protectionDist.toFixed(2)}m)`);
      }
    }
    
    if (vibrationSafeDistance !== null) {
      if (warningDist < vibrationSafeDistance) {
        conditions.push(`应≥振动安全距离(${vibrationSafeDistance.toFixed(2)}m)`);
      }
    }
    
    if (flyrockDistance !== null) {
      if (warningDist < flyrockDistance) {
        conditions.push(`应≥飞石距离(${flyrockDistance.toFixed(2)}m)`);
      }
    }

    if (conditions.length > 0) {
      return {
        isValid: false,
        message: conditions.join('，')
      };
    }

    return {
      isValid: true,
      message: '合理'
    };
  }, [minWarningDistance, protectionDistance, vibrationSafeDistance, flyrockDistance]);

  // 保存数据处理
  const handleSaveData = () => {
    if (!hasValidData) return; // 如果数据无效，不执行保存
    
    console.log('保存安全校核数据:', {
      protectionDistance,
      allowedVelocity,
      minWarningDistance,
      vibrationSafeDistance,
      flyrockDistance,
      isProtectionDistanceSafe,
      warningDistanceValidation
    });
    // 这里可以添加实际的保存逻辑
  };

  // 检查是否所有输入框都有数据
  const hasValidData = useMemo(() => {
    return protectionDistance !== '' && 
           allowedVelocity !== '' && 
           minWarningDistance !== '';
  }, [protectionDistance, allowedVelocity, minWarningDistance]);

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
          <span style={panelTitleNumberStyle}>13</span>
          <span style={panelTitleStyle}>安全校核</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <Block padding={"0 1.5rem"}>
          {/* 安全距离参数 */}
          <Block $style={containerSpacingStyle}>
            <Block $style={sectionTitleContainerStyle}>
              <span style={sectionTitleBarStyle}></span>
              <span style={sectionTitleStyle}>安全距离</span>
              {/* 保护对象距离安全提示 */}
              {isProtectionDistanceSafe !== null && (
                <Block $style={{
                  marginLeft: "8px",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  backgroundColor: isProtectionDistanceSafe ? "#52c41a" : "#ff4d4f",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: "600",
                }}>
                  {isProtectionDistanceSafe ? "安全" : "危险"}
                </Block>
              )}
              {/* 警戒距离合理性提示 */}
              {warningDistanceValidation.isValid !== null && (
                <Block $style={{
                  marginLeft: "8px",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  backgroundColor: warningDistanceValidation.isValid ? "#52c41a" : "#ff4d4f",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: "600",
                }}>
                  {warningDistanceValidation.message}
                </Block>
              )}
            </Block>
          </Block>

          {/* 三个参数输入框 */}
          <div style={{ marginBottom: "8px" }}>
            {/* 保护对象距震源距离 */}
            <Block $style={{ marginBottom: "6px" }}>
              <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Block $style={{ fontSize: "12px", fontWeight: "400", color: "#666", minWidth: "140px" }}>
                  保护对象距震源距离(m)
                </Block>
                <Input
                  type="text"
                  aria-label="保护对象距震源距离"
                  value={protectionDistance}
                  onChange={(e) => handleNumberChange(e.target.value, setProtectionDistance)}
                  overrides={{
                    Input: {
                      style: {
                        backgroundColor: "#ffffff",
                        borderRadius: "4px",
                        flex: 1,
                        height: "32px",
                        fontSize: "11px"
                      }
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
                    }
                  }}
                />
                <div 
                  style={{ 
                    position: "relative", 
                    display: "inline-block",
                    marginLeft: "4px",
                    cursor: "pointer"
                  }}
                  onMouseEnter={(e) => handleTooltipShow('protectionDistance', e)}
                  onMouseLeave={handleTooltipHide}
                >
                  <div style={typeDotHintStyle}>
                    i
                  </div>
                </div>
              </Block>
            </Block>

            {/* 允许安全振动速度 */}
            <Block $style={{ marginBottom: "6px" }}>
              <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Block $style={{ fontSize: "12px", fontWeight: "400", color: "#666", minWidth: "140px" }}>
                  允许安全振动速度(cm/s)
                </Block>
                <Input
                  type="text"
                  aria-label="允许安全振动速度"
                  value={allowedVelocity}
                  onChange={(e) => handleNumberChange(e.target.value, setAllowedVelocity)}
                  overrides={{
                    Input: {
                      style: {
                        backgroundColor: "#ffffff",
                        borderRadius: "4px",
                        flex: 1,
                        height: "32px",
                        fontSize: "11px"
                      }
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
                    }
                  }}
                />
                <div 
                  style={{ 
                    position: "relative", 
                    display: "inline-block",
                    marginLeft: "4px",
                    cursor: "pointer"
                  }}
                  onMouseEnter={(e) => handleTooltipShow('allowedVelocity', e)}
                  onMouseLeave={handleTooltipHide}
                >
                  <div style={typeDotHintStyle}>
                    i
                  </div>
                </div>
              </Block>
            </Block>

            {/* 最小警戒距离 */}
            <Block $style={{ marginBottom: "0px" }}>
              <Block $style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <Block $style={{ fontSize: "12px", fontWeight: "400", color: "#666", minWidth: "140px" }}>
                  最小警戒距离(m)
                </Block>
                <Input
                  type="text"
                  aria-label="最小警戒距离"
                  value={minWarningDistance}
                  onChange={(e) => handleNumberChange(e.target.value, setMinWarningDistance)}
                  overrides={{
                    Input: {
                      style: {
                        backgroundColor: "#ffffff",
                        borderRadius: "4px",
                        flex: 1,
                        height: "32px",
                        fontSize: "11px"
                      }
                    },
                    Root: {
                      style: ({ $isFocused }: any) => ({
                        ":hover": $isFocused ? {} : {
                          borderLeftColor: "#000000",
                          borderRightColor: "#000000",
                          borderTopColor: "#000000",
                          borderBottomColor: "#000000"
                        }
                      })
                    }
                  }}
                />
                <div 
                  style={{ 
                    position: "relative", 
                    display: "inline-block",
                    marginLeft: "4px",
                    cursor: "pointer"
                  }}
                  onMouseEnter={(e) => handleTooltipShow('minWarningDistance', e)}
                  onMouseLeave={handleTooltipHide}
                >
                  <div style={typeDotHintStyle}>
                    i
                  </div>
                </div>
              </Block>
            </Block>
          </div>

          {/* 保存数据按钮 */}
          <div style={{ marginTop: "12px" }}>
            <div
              onClick={handleSaveData}
              className={css(hasValidData ? auxiliaryButtonStyle : auxiliaryDisabledStyle)}
              style={{ cursor: hasValidData ? 'pointer' : 'not-allowed' }}
            >
              <div style={hasValidData ? auxiliaryButtonTextStyle : disabledTextStyle}>
                保存数据
              </div>
            </div>
          </div>
        </Block>
      </Scrollable>

      {/* Portal Tooltip */}
      {activeTooltip && createPortal(
        <div
          style={{
            position: "fixed",
            left: tooltipPosition.x,
            top: tooltipPosition.y,
            transform: "translateX(-50%)",
            backgroundColor: "#333",
            color: "white",
            padding: "8px 12px",
            borderRadius: "4px",
            fontSize: "11px",
            whiteSpace: "normal",
            maxWidth: "300px",
            wordWrap: "break-word",
            zIndex: 9999,
            pointerEvents: "none",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)"
          }}
        >
          {activeTooltip === 'protectionDistance' && '需要保护的建筑物、设施或人员距离爆破震源（爆破中心）的实际距离'}
          {activeTooltip === 'allowedVelocity' && '根据保护对象类型和重要性确定的允许最大振动速度，用于计算安全距离'}
          {activeTooltip === 'minWarningDistance' && '爆破作业时设置的警戒范围半径，应大于等于所有计算出的安全距离'}
        </div>,
        document.body
      )}
    </Block>
  );
}
