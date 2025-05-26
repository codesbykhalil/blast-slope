import React, { useState, useEffect } from "react";
import { useStyletron } from "styletron-react";
import ChevronDown from "baseui/icon/chevron-down";
import { CollapsibleSectionProps, SectionKey } from "../types";
import { initialExpandedSections } from "../store/InitialStates";
import { useWorkflowStore } from "../store";

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  sectionKey,
  children,
  onSave,
  stepNumber,
  isLastStep = false
}) => {
  const [css] = useStyletron();
  const [expandedSections, setExpandedSections] = useState(initialExpandedSections);
  const { 
    activeStep, 
    completedSteps,
    hoveredStep,
    setActiveStep,
    addCompletedStep,
    setHoveredStep
  } = useWorkflowStore();

  const isActive = activeStep === stepNumber;
  const isCompleted = completedSteps.includes(stepNumber);
  const isHovered = hoveredStep === stepNumber;

  // 当部分展开时，自动将当前步骤标记为已完成
  useEffect(() => {
    if (expandedSections[sectionKey]) {
      // 在展开时仅标记步骤完成，不再自动调用onSave
      addCompletedStep(stepNumber);
    }
  }, [expandedSections, sectionKey, stepNumber, addCompletedStep]);

  const toggleSection = (section: SectionKey) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
    
    if (!expandedSections[section]) {
      setActiveStep(stepNumber);
    }
  };

  const handleMouseEnter = () => {
    setHoveredStep(stepNumber);
  };

  const handleMouseLeave = () => {
    setHoveredStep(null);
  };

  const getTitleColor = () => {
    if (isHovered) return '#2D3748'; // 深灰色
    if (isActive) return '#1A202C'; // 更深的灰色
    if (isCompleted) return '#4A5568'; // 中灰色
    return '#111827';
  };

  return (
    <div 
      className={css({ 
        marginBottom: '24px', 
        display: 'flex',
      })}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className={css({ 
        border: '1px solid #E5E7EB', 
        borderRadius: '8px', 
        backgroundColor: isHovered || isActive ? '#F3F4F6' : '#ffffff',
        width: '100%',
        transition: 'all 0.3s ease',
        boxShadow: isActive ? '0 4px 12px rgba(45, 55, 72, 0.1)' : 'none',
        overflow: 'hidden',
      })}>
        <div
          className={css({
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 16px',
            backgroundColor: 'transparent',
            cursor: 'pointer',
            borderBottom: expandedSections[sectionKey] ? '1px solid #E5E7EB' : 'none',
          })}
          onClick={() => toggleSection(sectionKey)}
        >
          <div className={css({
            fontWeight: isActive || isHovered ? 700 : 600,
            fontSize: '15px',
            color: getTitleColor(),
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.3s ease',
          })}>
            <span style={{
              width: '6px',
              height: '16px',
              backgroundColor: getTitleColor(),
              borderRadius: '3px',
              display: 'inline-block',
              transition: 'all 0.3s ease',
            }}></span>
            {title}
          </div>
          <ChevronDown
            size={18}
            color={getTitleColor()}
            className={css({
              transform: expandedSections[sectionKey] ? 'rotate(0deg)' : 'rotate(-90deg)',
              transition: 'transform 0.2s ease, color 0.3s ease',
              flexShrink: 0
            })}
          />
        </div>
        
        {expandedSections[sectionKey] && (
          <div className={css({ padding: '16px', backgroundColor: '#ffffff' })}>
            {children}
          </div>
        )}
      </div>
    </div>
  );
};

export default CollapsibleSection;
