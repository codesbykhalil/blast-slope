import React from "react";
import { useStyletron } from "styletron-react";
import { useWorkflowStore } from "~/views/DesignEditor/components/Panels/panelItems/ParameterDesign/store";
import { WorkflowContainerProps } from "../types";

// 工作流容器组件
export const WorkflowContainer: React.FC<WorkflowContainerProps> = ({ children }) => {
  const [css] = useStyletron();
  const { activeStep, completedSteps, setActiveStep, setCompletedSteps } = useWorkflowStore();
  
  // 用于调试的函数
  const resetWorkflow = () => {
    setActiveStep(1);
    setCompletedSteps([]);
  };
  
  return (
    <div className={css({
      display: 'flex',
      marginBottom: '1.5rem',
      position: 'relative',
      padding: '1rem 0',
    })}>
      <div className={css({
        width: '100%',
        position: 'relative',
        zIndex: 1,
      })}>
        {children}
      </div>
    </div>
  );
};
