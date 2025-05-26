// // 导入必要的依赖
// import React, { useReducer, useEffect, useState, useCallback, useMemo } from "react"
// // import { calculateApi } from '~/api/calculate';
// import { Select } from "baseui/select"
// import { Button, SIZE,KIND } from "baseui/button"
// import { Radio, RadioGroup } from "baseui/radio";
// import { Input, InputProps } from "baseui/input"
// import { Table } from "baseui/table";
// import { Block } from "baseui/block"
// import { useStyletron, styled } from "styletron-react"
// import { useEditor } from "@layerhub-io/react"
// import { nanoid } from "nanoid";
// import { IStaticText } from "@layerhub-io/types";
// import { loadFonts } from "~/utils/fonts";
// import { textComponents } from "~/constants/editor";
// import Delete from "baseui/icon/delete"
// import Plus from "baseui/icon/plus"
// import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
// import Canvas from '~/views/DesignEditor/components/Canvas/Canvas';
// import Scrollable from "~/components/Scrollable"
// import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
// import { debounce } from 'lodash';
// import ChevronDown from "baseui/icon/chevron-down"

// import axios from 'axios';
// import useTableDataStore from "~/store/tableDataStore"
// import { Modal } from "baseui/modal";
// import { create } from 'zustand';
// import { toast } from 'react-toastify';
// import ProjectManager from '~/utils/projectManager';
// import request from "~/utils/request";

// // 添加工作流步骤的状态管理
// interface WorkflowState {
//   activeStep: number;
//   completedSteps: number[];
//   hoveredStep: number | null;
//   setActiveStep: (step: number) => void;
//   setCompletedSteps: (steps: number[]) => void;
//   addCompletedStep: (step: number) => void;
//   setHoveredStep: (step: number | null) => void;
// }

// const useWorkflowStore = create<WorkflowState>((set) => ({
//   activeStep: 1,
//   completedSteps: [],
//   hoveredStep: null,
//   setActiveStep: (step) => set({ activeStep: step }),
//   setCompletedSteps: (steps) => set({ completedSteps: steps }),
//   addCompletedStep: (step) => set((state) => {
//     const newCompletedSteps = state.completedSteps.includes(step) 
//       ? state.completedSteps 
//       : [...state.completedSteps, step];
//     return { 
//       completedSteps: newCompletedSteps,
//       // 如果是最后一步完成，清除激活状态
//       activeStep: step === 4 ? 0 : state.activeStep 
//     };
//   }),
//   setHoveredStep: (step) => set({ hoveredStep: step }),
// }));

// // 添加 reducer 相关类型定义
// interface SaveProjectMessage {
//   rockId: string;
//   chargeType: string;
//   burstSpeed: string;
//   diameter: string;
//   ucs: string;
//   structureScore: string;
//   structuralPlaneScore: string;
//   s12: string;
//   index: string;
// }

// interface HoleData {
//   id: string;
//   x1: number;
//   y1: number;
//   x2: number;
//   y2: number;
// }

// // FormState接口已删除，使用分离的状态接口

// interface TableOverrides {
//   Root?: {
//     style: React.CSSProperties;
//   };
//   TableHeadCell?: {
//     style: React.CSSProperties;
//   };
//   TableBodyCell?: {
//     style: React.CSSProperties;
//   };
// }

// // 添加CuttingObjType接口，用于处理掏槽孔参数
// interface CuttingObjType {
//   cuttingDc: number;
//   cuttingNum: number;
//   cuttingRow: number;
//   cuttingDipAngle1: number;
//   projectId: string;
//   decoupledHoles: string;
//   duplexLength: string;
//   emptyCuttingDc: string;
//   emptyHoles: string;
//   isComplex: string;
//   adjustmentFactor?: number;
//   machineLength?: number;
//   minAngle?: number;
// }

// // 添加CuttingArrayItem接口，处理掏槽孔计算结果
// interface CuttingArrayItem {
//   cuttingNum: number;
//   orificeRow: number;
//   orificeSpacing: number;
//   bottomRow: number;
//   bottomSpacing: number;
//   cuttingDipAngle: number;
//   orificeX?: number;
//   orificeY?: number;
//   bottomX?: number;
//   bottomY?: number;
//   cuttingId?: string;
// }

// type ActionType = 
//   | { type: 'BURST_SPEED_UPDATED'; payload: string }
//   | { type: 'DIAMETER_UPDATED'; payload: string }
//   | { type: 'CHARGE_TYPE_UPDATED'; payload: string };

//   // 在文件顶部添加折叠面板组件定义
// type SectionKey = 'drilling' | 'cutting' | 'surrounding'  |'explosive' | 'help';

// // 添加 reducer 函数
// const projectReducer = (state: SaveProjectMessage, action: ActionType): SaveProjectMessage => {
//   switch (action.type) {
//     case 'BURST_SPEED_UPDATED':
//       return { ...state, burstSpeed: action.payload };
//     case 'DIAMETER_UPDATED':
//       return { ...state, diameter: action.payload };
//     case 'CHARGE_TYPE_UPDATED':
//       return { ...state, chargeType: action.payload };
//     default:
//       return state;
//   }
// };

// // Constants
// // 移除initialFormState，各部分使用分离的状态

// const initialProjectState: SaveProjectMessage = {
//   rockId: '',
//   chargeType: '1',
//   burstSpeed: '',
//   diameter: '',
//   ucs: '',
//   structureScore: '',
//   structuralPlaneScore: '',
//   s12: '',
//   index: ''
// };

// const initialHoleData: HoleData = {
//   id: nanoid(),
//   x1: 0,
//   y1: 0,
//   x2: 0,
//   y2: 0
// };

// const initialExpandedSections = {
//   drilling: true,
//   cutting: true,
//   surrounding: true,
//   holeArrangement: true,
//   explosive: true,
//   help: true
// };

// // Styles
// const styles = {
//   button: {
//     primary: {
//       background: '#4a70ff',
//       border: 'none',
//       color: '#fff',
//       padding: '12px 24px',
//       borderRadius: '4px',
//       cursor: 'pointer',
//       fontSize: '16px',
//       width: '100%',
//       marginBottom: '16px'
//     }
//   },
//   input: {
//     Root: {
//       style: {
//         maxWidth: '200px', // 缩短输入框宽度
//         minWidth: '150px', 
//         backgroundColor: '#ffffff',
//         borderRadius: '4px',
//         boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
//         transition: 'all 0.3s ease',
//         border: '1px solid #e2e8f0',  // Add consistent border to the Root
//         ':hover': {
//           backgroundColor: '#f5f5f5',
//           boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
//           borderColor: '#cbd5e0',
//         },
//         ':focus-within': {
//           boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
//           border: '1px solid #63b3ed',
//         }
//       }
//     },
//     Input: {
//       style: {
//         backgroundColor: 'transparent',
//         color: '#242424',
//         padding: '.15rem .5rem',
//         minHeight: '40px',
//         borderRadius: '4px 0 0 4px', // Only round the left corners
//         outline: 'none',
//         border: 'none',
//         lineHeight: '1.15',
//         transition: 'all 0.3s ease',
//         ':hover': {
//           backgroundColor: '#f5f5f5',
//         },
//         ':focus': {
//           backgroundColor: '#ffffff',
//         }
//       }
//     },
//     InputContainer: {
//       style: {
//         backgroundColor: 'transparent',
//         borderRadius: '4px',
//         transition: 'all 0.3s ease',
//         border: 'none',  // Remove the border to eliminate division
//         ':hover': {
//           borderColor: 'transparent',
//         }
//       }
//     },
//     EndEnhancer: {
//       style: {
//         backgroundColor: 'transparent',
//         paddingRight: '12px',
//         color: '#242424',
//         border: 'none',
//         borderRadius: '0 4px 4px 0',
//         transition: 'all 0.3s ease',
//         borderLeft: 'none',  // Ensure no left border
//       }
//     },
//     Before: {
//       style: {
//         backgroundColor: 'transparent',
//         transition: 'all 0.3s ease',
//       }
//     },
//     After: {
//       style: {
//         backgroundColor: 'transparent',
//         transition: 'all 0.3s ease',
//       }
//     }
//   },
//   inputWithUnit: {
//     Root: {
//       style: {
//         maxWidth: '200px',
//         minWidth: '150px', 
//         backgroundColor: '#ffffff',
//         borderRadius: '4px',
//         boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
//         transition: 'all 0.3s ease',
//         border: '1px solid #e2e8f0',
//         ':hover': {
//           backgroundColor: '#f5f5f5',
//           boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
//           borderColor: '#cbd5e0',
//         },
//         ':focus-within': {
//           boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
//           border: '1px solid #63b3ed',
//         }
//       }
//     },
//     Input: {
//       style: {
//         backgroundColor: 'transparent',
//         color: '#242424',
//         padding: '.15rem .5rem',
//         minHeight: '40px',
//         borderRadius: '4px 0 0 4px',
//         outline: 'none',
//         border: 'none',
//         lineHeight: '1.15',
//         transition: 'all 0.3s ease',
//         ':hover': {
//           backgroundColor: 'transparent',
//         },
//         ':focus': {
//           backgroundColor: 'transparent',
//         }
//       }
//     },
//     InputContainer: {
//       style: {
//         backgroundColor: 'transparent',
//         borderRadius: '4px',
//         transition: 'all 0.3s ease',
//         border: 'none',
//         ':hover': {
//           borderColor: 'transparent',
//         }
//       }
//     },
//     EndEnhancer: {
//       style: {
//         backgroundColor: 'transparent',
//         paddingRight: '12px',
//         color: '#242424',
//         border: 'none',
//         borderLeft: 'none',
//         borderRadius: '0 4px 4px 0',
//         transition: 'all 0.3s ease',
//       }
//     }
//   },
//   coordInput: {
//     Root: {
//       style: {
//         maxWidth: '70px', // 缩短坐标输入框宽度
//         minWidth: '50px',
//         backgroundColor: '#ffffff',
//         borderRadius: '4px',
//         boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
//         transition: 'all 0.3s ease',
//         ':hover': {
//           backgroundColor: '#f5f5f5',
//           boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
//         },
//         ':focus-within': {
//           boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
//           border: '1px solid #63b3ed',
//         }
//       }
//     },
//     Input: {
//       style: {
//         backgroundColor: 'transparent',
//         color: '#242424',
//         padding: '.15rem .5rem',
//         minHeight: '35px',
//         borderRadius: '4px',
//         outline: 'none',
//         border: 'none',
//         lineHeight: '1.15',
//         textAlign: 'center',
//         transition: 'all 0.3s ease',
//         ':hover': {
//           backgroundColor: '#f5f5f5',
//         },
//         ':focus': {
//           backgroundColor: '#ffffff',
//         }
//       }
//     },
//     InputContainer: {
//       style: {
//         backgroundColor: 'transparent',
//         border: '1px solid #e2e8f0',
//         borderRadius: '4px',
//         transition: 'all 0.3s ease',
//         ':hover': {
//           borderColor: '#cbd5e0',
//         }
//       }
//     },
//     EndEnhancer: {
//       style: {
//         backgroundColor: 'transparent',
//         padding: '0',
//         color: '#242424',
//         border: 'none',
//         borderRadius: '0',
//         transition: 'none',
//       }
//     },
//     StartEnhancer: {
//       style: {
//         backgroundColor: 'transparent',
//         padding: '0',
//         color: '#242424',
//         border: 'none',
//         borderRadius: '0',
//         transition: 'none',
//       }
//     }
//   },
//   table: {
//     main: {
//       width: '100%',
//       borderCollapse: 'collapse',
//       color: '#111827',
//       border: '1px solid #E5E7EB'
//     }
//   },
//   radio: {
//     Root: {
//       style: {
//         marginRight: '24px',
//         position: 'relative',
//         ':checked + div': {
//           fontWeight: 600, // 选中时标签加粗
//         }
//       }
//     },
//     Label: {
//       style: {
//         color: '#111827',
//         fontSize: '14px',
//         paddingLeft: '4px', // 减少标签与按钮的间距
//       }
//     },
//     RadioMarkOuter: {
//       style: {
//         width: '16px', // 外圈尺寸
//         height: '16px', // 外圈尺寸
//         borderWidth: '1.5px', // 边框
//         borderColor: '#9ca3af', // 未选中的灰色边框
//         transition: 'all 0.2s ease',
//         boxSizing: 'border-box',
//         ':hover': {
//           borderColor: '#4B5563', // 悬停时变深
//           backgroundColor: '#f3f4f6' // 悬停时的背景色
//         }
//       }
//     },
//     RadioMarkInnerCheck: {
//       style: {
//         width: '9px', // 内圈尺寸
//         height: '9px', // 内圈尺寸
//         backgroundColor: '#2563eb', // 明亮的蓝色
//         transition: 'all 0.2s ease',
//         borderRadius: '50%',
//         boxShadow: '0 0 2px #2563eb', // 添加发光效果
//       }
//     },
//     RadioMarkInner: {
//       style: {
//         width: '9px', // 内圈尺寸
//         height: '9px', // 内圈尺寸
//         backgroundColor: '#2563eb', // 明亮的蓝色
//         transition: 'all 0.2s ease',
//         borderRadius: '50%',
//         boxShadow: '0 0 2px #2563eb', // 添加发光效果
//       }
//     }
//   }
// };

// // Styled Components
// const FormGroup = styled('div', {
//   display: 'flex',
//   alignItems: 'center',
//   marginBottom: '14px',
//   width: '100%',
//   position: 'relative',
//   flexWrap: 'nowrap', // 确保不换行
//   gap: '12px', // 增加间距
//   paddingLeft: '10px', // 整体左侧添加一点填充
// });

// // 添加一个专门用于RadioGroup的FormGroup变体
// const RadioFormGroup = styled('div', {
//   display: 'flex',
//   flexDirection: 'row', // 改为水平布局
//   alignItems: 'center',
//   marginBottom: '14px',
//   width: '100%',
//   position: 'relative',
//   gap: '12px', // 增加间距
//   justifyContent: 'space-between', // 使标签和按钮分别靠左和靠右
//   paddingLeft: '10px', // 整体左侧添加一点填充
// });

// const FormLabel = styled('div', {
//   color: '#111827',
//   fontSize: '14px',
//   fontWeight: 600,
//   whiteSpace: 'nowrap',
//   marginRight: '8px',
//   width: '100px', // 减少固定宽度
//   textAlign: 'left', // 从右对齐改为左对齐
//   paddingLeft: '8px', // 添加左侧填充
// });

// // RadioLabel可以占用更多空间，不需要固定宽度
// const RadioLabel = styled('div', {
//   color: '#111827',
//   fontSize: '14px',
//   fontWeight: 600,
//   whiteSpace: 'nowrap',
//   marginRight: '8px',
//   width: 'auto', // 自适应宽度
//   maxWidth: '45%', // 最大占用一半宽度，确保按钮有足够空间
//   textAlign: 'left', // 靠左对齐文本
//   paddingLeft: '8px', // 添加左侧填充，使其与FormLabel一致
// });

// // Component Types
// interface CollapsibleSectionProps {
//   title: React.ReactNode;
//   sectionKey: SectionKey;
//   children: React.ReactNode;
//   onSave: () => void;
//   stepNumber: number;
//   isLastStep?: boolean;
// }

// //Header组件 页头头切换功能
// const Header = ({ setIsSidebarOpen }: { setIsSidebarOpen: (open: boolean) => void }) => (
//   <Block
//     $style={{
//       display: "flex",
//       alignItems: "center",
//       fontWeight: 500,
//       justifyContent: "space-between",
//       padding: "1.4rem 1.5rem",
//     }}
//   >
//     <Block $style={{
//       fontSize: "18px",
//       color: "#1a1a1a",
//       borderBottom: "2px solid rgb(41, 49, 55)",
//       paddingBottom: "7px",
//       marginBottom: "0px",
//       display: "flex",
//       alignItems: "center",
//       gap: "8px"
//     }}>
//       <span style={{
//         background: "rgb(41, 49, 55)",
//         color: "white",
//         width: "24px",
//         height: "24px",
//         borderRadius: "50%",
//         display: "flex",
//         alignItems: "center",
//         justifyContent: "center",
//         fontSize: "14px",
//       }}>7</span>
//       <span style={{
//         fontSize: "20px",
//         fontWeight: "bold",
//       }}>现场工况与参数设计</span>
//     </Block>
//     <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
//       <AngleDoubleLeft size={18} />
//     </Block>
//   </Block>
  
// );

// const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
//   title,
//   sectionKey,
//   children,
//   onSave,
//   stepNumber,
//   isLastStep = false
// }) => {
//   const [css] = useStyletron();
//   const [expandedSections, setExpandedSections] = useState(initialExpandedSections);
//   const { 
//     activeStep, 
//     completedSteps,
//     hoveredStep,
//     setActiveStep,
//     addCompletedStep,
//     setHoveredStep
//   } = useWorkflowStore();

//   const isActive = activeStep === stepNumber;
//   const isCompleted = completedSteps.includes(stepNumber);
//   const isHovered = hoveredStep === stepNumber;

//   const toggleSection = (section: SectionKey) => {
//     setExpandedSections(prev => ({
//       ...prev,
//       [section]: !prev[section]
//     }));
    
//     if (!expandedSections[section]) {
//       setActiveStep(stepNumber);
//     }
//   };

//   const handleMouseEnter = () => {
//     setHoveredStep(stepNumber);
//   };

//   const handleMouseLeave = () => {
//     setHoveredStep(null);
//   };

//   const getTitleColor = () => {
//     if (isHovered) return '#2D3748'; // 深灰色
//     if (isActive) return '#1A202C'; // 更深的灰色
//     if (isCompleted) return '#4A5568'; // 中灰色
//     return '#111827';
//   };

//   return (
//     <div 
//       className={css({ 
//         marginBottom: '24px', 
//         display: 'flex',
//         gap: '16px',
//       })}
//       onMouseEnter={handleMouseEnter}
//       onMouseLeave={handleMouseLeave}
//     >
//       <VerticalStepIndicator
//         number={stepNumber}
//         isActive={isActive}
//         isCompleted={isCompleted}
//         isHovered={isHovered}
//         isLastStep={isLastStep}
//       />
      
//       <div className={css({ 
//         border: '1px solid #E5E7EB', 
//         borderRadius: '8px', 
//         backgroundColor: isHovered || isActive ? '#F3F4F6' : '#ffffff',
//         width: '100%',
//         transition: 'all 0.3s ease',
//         boxShadow: isActive ? '0 4px 12px rgba(45, 55, 72, 0.1)' : 'none',
//         overflow: 'hidden',
//       })}>
//         <div
//           className={css({
//             display: 'flex',
//             justifyContent: 'space-between',
//             alignItems: 'center',
//             padding: '12px 16px',
//             backgroundColor: 'transparent',
//             cursor: 'pointer',
//             borderBottom: expandedSections[sectionKey] ? '1px solid #E5E7EB' : 'none',
//           })}
//           onClick={() => toggleSection(sectionKey)}
//         >
//           <div className={css({
//             fontWeight: isActive || isHovered ? 700 : 600,
//             fontSize: '15px',
//             color: getTitleColor(),
//             width: '100%',
//             display: 'flex',
//             alignItems: 'center',
//             gap: '8px',
//             transition: 'all 0.3s ease',
//           })}>
//             <span style={{
//               width: '6px',
//               height: '16px',
//               backgroundColor: getTitleColor(),
//               borderRadius: '3px',
//               display: 'inline-block',
//               transition: 'all 0.3s ease',
//             }}></span>
//             {title}
//             {isActive && (
//               <span className={css({
//                 fontSize: '12px',
//                 backgroundColor: '#2D3748',
//                 color: 'white',
//                 padding: '2px 8px',
//                 borderRadius: '10px',
//                 marginLeft: '8px',
//               })}>当前步骤</span>
//             )}
//             {isCompleted && !isActive && (
//               <span className={css({
//                 fontSize: '12px',
//                 backgroundColor: '#4A5568',
//                 color: 'white',
//                 padding: '2px 8px',
//                 borderRadius: '10px',
//                 marginLeft: '8px',
//               })}>已完成</span>
//             )}
//           </div>
//           <ChevronDown
//             size={18}
//             color={getTitleColor()}
//             className={css({
//               transform: expandedSections[sectionKey] ? 'rotate(0deg)' : 'rotate(-90deg)',
//               transition: 'transform 0.2s ease, color 0.3s ease',
//               flexShrink: 0
//             })}
//           />
//         </div>
        
//         {expandedSections[sectionKey] && (
//           <div className={css({ padding: '16px', backgroundColor: '#ffffff' })}>
//             {children}
//             <Button
//               onClick={() => {
//                 onSave();
//                 addCompletedStep(stepNumber);
//                 if (!isLastStep) {
//                   setActiveStep(stepNumber + 1);
//                 }
//                 setExpandedSections(prev => ({ ...prev, [sectionKey]: false }));
//               }}
//               overrides={{
//                 Root: {
//                   style: {
//                     width: '100%',
//                     color: '#090909',
//                     padding: '0.7em 1.7em',
//                     fontSize: '16px',
//                     borderRadius: '0.5em',
//                     background: '#f5f5f5',
//                     border: '1px solid #f0f0f0',
//                     cursor: 'pointer',
//                     transition: 'all 0.3s',
//                     boxShadow: '6px 6px 12px #d9d9d9, -6px -6px 12px #ffffff',
//                     marginTop: '16px',
//                     ':hover': {
//                       background: '#f0f0f0',
//                     },
//                     ':active': {
//                       color: '#666',
//                       boxShadow: 'inset 4px 4px 12px #d9d9d9, inset -4px -4px 12px #ffffff'
//                     }
//                   }
//                 }
//               }}
//             >
//               保存{typeof title === 'string' ? title : ''}
//             </Button>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

// // 垂直步骤工作流容器
// const WorkflowContainer: React.FC<{children: React.ReactNode}> = ({ children }) => {
//   const [css] = useStyletron();
//   const { activeStep, completedSteps, setActiveStep, setCompletedSteps } = useWorkflowStore();
  
//   // 用于调试的函数
//   const resetWorkflow = () => {
//     setActiveStep(1);
//     setCompletedSteps([]);
//   };
  
//   return (
//     <div className={css({
//       display: 'flex',
//       marginBottom: '1.5rem',
//       position: 'relative',
//       padding: '1rem 0',
//     })}>
//       <div className={css({
//         width: '100%',
//         position: 'relative',
//         zIndex: 1,
//       })}>
//         {children}
//       </div>
//     </div>
//   );
// };

// // 定义步骤组件
// interface StepIndicatorProps {
//   number: number;
//   isActive: boolean;
//   isCompleted: boolean;
//   isHovered: boolean;
//   isLast: boolean;
// }

// // 创建一个新的垂直步骤指示器组件
// const VerticalStepIndicator: React.FC<{
//   number: number;
//   isActive: boolean;
//   isCompleted: boolean;
//   isHovered: boolean;
//   isLastStep: boolean;
// }> = ({
//   number,
//   isActive,
//   isCompleted,
//   isHovered,
//   isLastStep
// }) => {
//   const [css] = useStyletron();
  
//   const getBackgroundColor = () => {
//     if (isHovered) return '#2D3748'; // 深灰色
//     if (isActive) return '#1A202C'; // 更深的灰色
//     if (isCompleted) return '#4A5568'; // 中灰色
//     return '#E2E8F0'; // 浅灰色
//   };

//   const getConnectorColor = () => {
//     if (isCompleted) return '#4A5568'; // 中灰色
//     return '#E2E8F0'; // 浅灰色
//   };

//   return (
//     <div className={css({
//       position: 'relative',
//       display: 'flex',
//       flexDirection: 'column',
//       alignItems: 'center',
//       minHeight: '100px', // 确保最小高度
//     })}>
//       {/* 圆形数字标志 */}
//       <div className={css({
//         width: '30px',
//         height: '30px',
//         borderRadius: '50%',
//         backgroundColor: getBackgroundColor(),
//         display: 'flex',
//         alignItems: 'center',
//         justifyContent: 'center',
//         color: isActive || isCompleted || isHovered ? 'white' : '#4A5568',
//         fontWeight: 'bold',
//         zIndex: 2,
//         boxShadow: isActive || isHovered ? '0 0 0 4px rgba(45, 55, 72, 0.2)' : 'none',
//         transform: isActive || isHovered ? 'scale(1.1)' : 'scale(1)',
//         transition: 'all 0.3s ease',
//         marginBottom: '5px',
//       })}>
//         {number}
//       </div>
      
//       {/* 垂直连接线 */}
//       <div className={css({
//         width: '2px',
//         backgroundColor: getConnectorColor(),
//         marginTop: '-5px', // 与数字圆形重叠一点
//         marginBottom: '3px', // 为底部横线留出空间
//         flexGrow: 1, // 自动延伸到底部
//         minHeight: isLastStep ? '80px' : '60px', // 最后一步有更长的连接线
//         transition: 'background-color 0.3s ease',
//       })}></div>
      
//       {/* 底部横线 */}
//       <div className={css({
//         width: '12px',
//         height: '2px',
//         backgroundColor: getConnectorColor(),
//         transition: 'background-color 0.3s ease',
//       })}></div>
//     </div>
//   );
// };

// const StepIndicator: React.FC<StepIndicatorProps> = ({ 
//   number, 
//   isActive, 
//   isCompleted,
//   isHovered,
//   isLast 
// }) => {
//   const [css] = useStyletron();
  
//   const getBackgroundColor = () => {
//     if (isHovered) return '#4a70ff';
//     if (isActive) return '#4a70ff';
//     if (isCompleted) return '#52c41a';
//     return '#e6e6e6';
//   };

//   const getConnectorColor = () => {
//     if (isCompleted) return '#52c41a';
//     return '#e6e6e6';
//   };

//   return (
//     <div className={css({
//       display: 'flex',
//       flexDirection: 'column',
//       alignItems: 'center',
//       position: 'relative',
//       height: '100%',
//     })}>
//       <div className={css({
//         width: '30px',
//         height: '30px',
//         borderRadius: '50%',
//         backgroundColor: getBackgroundColor(),
//         display: 'flex',
//         alignItems: 'center',
//         justifyContent: 'center',
//         color: isActive || isCompleted || isHovered ? 'white' : '#888',
//         fontWeight: 'bold',
//         transition: 'all 0.3s ease',
//         zIndex: 1,
//         boxShadow: isActive || isHovered ? '0 0 0 4px rgba(74, 112, 255, 0.2)' : 'none',
//         transform: isActive || isHovered ? 'scale(1.1)' : 'scale(1)',
//       })}>
//         {number}
//       </div>
//       <div className={css({
//         width: '2px',
//         height: 'calc(100% - 30px)', // 从圆形底部到容器底部
//         backgroundColor: getConnectorColor(),
//         position: 'absolute',
//         top: '30px',
//         left: '50%',
//         transform: 'translateX(-50%)',
//         zIndex: 0,
//         transition: 'background-color 0.3s ease',
//       })}></div>
//       {/* 在线的末端添加一个小横条 */}
//       <div className={css({
//         width: '10px',
//         height: '2px',
//         backgroundColor: getConnectorColor(),
//         position: 'absolute',
//         bottom: '0',
//         left: '50%',
//         transform: 'translateX(-50%)',
//         zIndex: 0,
//         transition: 'background-color 0.3s ease',
//       })}></div>
//     </div>
//   );
// };

// // 添加一个阻止滚轮事件的辅助函数
// const preventWheelChange = (e: React.WheelEvent<HTMLInputElement>) => {
//   // 阻止默认的滚轮行为
//   e.currentTarget.blur();
// };

// // 钻孔与炸药
// const DrillingSection: React.FC = React.memo(() => {
//   const {
//     diameter,
//     advance,
//     radio,
//     density,
//     burstSpeed,
//     offsetX,
//     offsetY,
//     updateDrilling
//   } = useDrillingStore();

//   // 添加控制台输出，帮助调试
//   useEffect(() => {
//     console.log('DrillingSection rendered, radio value:', radio);
//   }, [radio]);

//   const handleSave = async () => {
//     console.log('Saving drilling section...');
    
//     try {
//       // 准备保存的项目数据
//       const projectData = {
//         // 基本信息
//         rockId: '', // 如需要，可以从projectReducer获取
//         ucs: '', 
//         structureScore: '',
//         structuralPlaneScore: '',
//         s12: '',
//         index: '',
        
//         // 钻孔与炸药相关信息
//         diameter: diameter || '',
//         burstSpeed: burstSpeed || '',
//         chargeType: radio || '1', // 装药类型
        
//         // 项目ID - 如果存在就用现有的，不存在则不传，让后端生成
//         projectId: sessionStorage.getItem('projectId') || ''
//       };

//       // 记录请求内容
//       console.log('发送的数据:', projectData);

//       // 检查所有必填字段
//       if (!projectData.diameter) {
//         toast.warning("请填写炮孔直径");
//         return;
//       }
      
//       if (!projectData.chargeType) {
//         toast.warning("请选择装药类型");
//         return;
//       }

//       // 添加加载提示
//       toast.info("正在保存工程信息...");

//       // 直接使用axios发送请求到指定URL - 确保URL正确
//       const response = await request.post(
//         '/project/save_project', 
//         projectData
//       );
      
//       // 详细记录响应
//       console.log('服务器完整响应:', JSON.stringify(response.data, null, 2));
      
//       // 检查响应中是否包含有效数据
//       if (!response.data) {
//         console.error('API响应中没有data字段');
//         toast.error("服务器返回数据格式错误");
//         return;
//       }
      
//       // 检查业务状态码
//       if (response.data.code === 0) {
//         const errorMsg = response.data.msg || '未知错误';
//         console.error(`API返回错误: ${errorMsg}`);
        
//         if (errorMsg === 'not login') {
//           toast.error("用户未登录，请先登录后再试");
//         } else {
//           toast.error(`保存失败: ${errorMsg}`);
//         }
        
//         return;
//       }
      
//       // 处理响应 - 确保从正确的位置提取projectId
//       if (response.status === 200 && response.data) {
//         let projectId = '';
        
//         // 尝试从不同位置提取projectId
//         if (response.data.data && response.data.data.id) {
//           projectId = response.data.data.id;
//         } else if (response.data.data && typeof response.data.data === 'string') {
//           projectId = response.data.data;
//         } else if (typeof response.data.data === 'object' && response.data.data.projectId) {
//           projectId = response.data.data.projectId;
//         } else if (typeof response.data === 'string') {
//           projectId = response.data;
//         }
        
//         // 验证和保存projectId
//         if (projectId) {
//           console.log('成功获取projectId:', projectId);
//           sessionStorage.setItem('projectId', projectId);
          
//           // 显示成功消息
//           toast.success("工程信息保存成功，已生成项目ID!");
//         } else {
//           console.error('未能提取projectId，响应数据结构:', response.data);
//           toast.warning("工程信息已保存，但未能获取项目ID");
//         }
//       } else {
//         toast.error("工程信息保存失败，请重新尝试!");
//       }
//     } catch (error) {
//       console.error('保存项目时发生错误:', error);
      
//       // 处理错误
//       if (axios.isAxiosError(error) && error.response) {
//         console.error('API错误详情:', error.response.status, error.response.data);
//         const responseData = error.response.data as Record<string, any>;
//         if (responseData?.msg === "not login") {
//           toast.error("用户未登录，请先登录后再试");
//         } else {
//           toast.error(responseData?.msg || '服务器错误');
//         }
//       } else {
//         toast.error(error instanceof Error ? error.message : '保存项目时发生错误');
//       }
//     }
//   };

//   return (
//     <CollapsibleSection
//       title="钻孔与炸药"
//       sectionKey="drilling"
//       onSave={handleSave}
//       stepNumber={1}
//     >
//       <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
//         <FormGroup>
//           <FormLabel>炮孔直径：</FormLabel>
//           <Input
//             value={diameter}
//             onChange={(e) => updateDrilling("diameter", e.target.value)}
//             endEnhancer={() => "mm"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>设计进尺：</FormLabel>
//           <Input
//             value={advance}
//             onChange={(e) => updateDrilling("advance", e.target.value)}
//             endEnhancer={() => "m"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>装药类型：</FormLabel>
//           <div style={{ 
//             position: 'relative', 
//             maxWidth: '200px', 
//             minWidth: '150px',
//             width: '100%' // 确保宽度与其他输入框一致
//           }}>
//             <select 
//               value={radio}
//               onChange={e => updateDrilling("radio", e.target.value)}
//               style={{
//                 display: 'block',
//                 width: '100%',
//                 padding: '8px 12px',
//                 borderRadius: '4px',
//                 border: '1px solid #e2e8f0',
//                 backgroundColor: '#ffffff',
//                 fontSize: '14px',
//                 color: '#242424',
//                 height: '40px',
//                 transition: 'all 0.3s ease',
//                 boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
//                 cursor: 'pointer',
//                 outline: 'none',
//               }}
//               onMouseOver={(e) => {
//                 e.currentTarget.style.backgroundColor = '#f5f5f5';
//                 e.currentTarget.style.boxShadow = '0px 4px 8px rgba(0, 0, 0, 0.1)';
//               }}
//               onMouseOut={(e) => {
//                 e.currentTarget.style.backgroundColor = '#ffffff';
//                 e.currentTarget.style.boxShadow = '0px 2px 4px rgba(0, 0, 0, 0.05)';
//               }}
//               onFocus={(e) => {
//                 e.currentTarget.style.boxShadow = '0 0 0 2px rgba(99, 179, 237, 0.4)';
//                 e.currentTarget.style.borderColor = '#63b3ed';
//               }}
//               onBlur={(e) => {
//                 e.currentTarget.style.boxShadow = '0px 2px 4px rgba(0, 0, 0, 0.05)';
//                 e.currentTarget.style.borderColor = '#e2e8f0';
//               }}
//             >
//               <option value="" disabled>请选择装药类型</option>
//               <option value="1">40乳化装药</option>
//               <option value="2">32乳化装药</option>
//               <option value="3">装药台车装药</option>
//             </select>
//           </div>
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>炸药密度：</FormLabel>
//           <Input
//             value={density}
//             onChange={(e) => updateDrilling("density", e.target.value)}
//             endEnhancer={() => "kg/cm³"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>炸药爆速：</FormLabel>
//           <Input
//             value={burstSpeed}
//             onChange={(e) => updateDrilling("burstSpeed", e.target.value)}
//             endEnhancer={() => "m/s"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>图像中心点坐标：</FormLabel>
//           <Block $style={{ display: "flex", alignItems: "center", gap: "4px" }}>
//             （<Input
//               value={offsetX}
//               onChange={(e) => updateDrilling("offsetX", e.target.value)}
//               placeholder="X轴"
//               size={SIZE.compact}
//               type="number"
//               overrides={getCoordInputOverrides()}
//             />
//             ，
//             <Input
//               value={offsetY}
//               onChange={(e) => updateDrilling("offsetY", e.target.value)}
//               placeholder="Y轴"
//               size={SIZE.compact}
//               type="number"
//               overrides={getCoordInputOverrides()}
//             />）
//           </Block>
//         </FormGroup>
//       </div>
//     </CollapsibleSection>
//   );
// });


// //掏槽孔设置
// const CuttingSection: React.FC<{ 
//   setTableData: (data: HoleData[]) => void
// }> = React.memo(({ setTableData }) => {
//   const {
//     cuttingDc,
//     cuttingNum,
//     cuttingRow,
//     radio1,
//     radio2,
//     radio3,
//     radio4,
//     adjustFactor,
//     FSTC,
//     machineLength,
//     minAngle,
//     firstAngle,
//     updateCutting
//   } = useCuttingStore();
  
//   // 添加状态管理掏槽孔计算结果
//   const [cuttingData, setCuttingData] = useState<any>(null);
//   const [cuttingTable, setCuttingTable] = useState<CuttingArrayItem[]>([]);
//   const [cuttingId, setCuttingId] = useState<string>('');
//   const [isLoading, setIsLoading] = useState<boolean>(false);
//   const [showDiagram, setShowDiagram] = useState<boolean>(false);

//   const calculateCuttingHoles = async () => {
//     try {
//       setIsLoading(true);
      
//       // 1. 准备参数 - 转换格式和单位
//       const cuttingObj: CuttingObjType = {
//         cuttingDc: parseFloat(cuttingDc) / 1000, // 转换为米
//         cuttingNum: parseInt(cuttingNum),
//         cuttingRow: parseFloat(cuttingRow),
//         cuttingDipAngle1: parseFloat(firstAngle) || 0, // 第一级掏槽孔倾斜角度，默认为0
//         projectId: sessionStorage.getItem('projectId') || '',
//         decoupledHoles: radio2 === "1" ? "1" : "0", // 是否添加解炮孔
//         duplexLength: radio2 === "1" && FSTC ? (parseFloat(FSTC) * 1.1 * 0.5).toString() : "", // 双排孔长度
//         emptyCuttingDc: "", // 空孔直径
//         emptyHoles: "", // 空孔数量
//         isComplex: radio1 === "1" ? "1" : "0" // 是否采用复式掏槽
//       };
      
//       // 添加调整系数参数
//       if (radio1 === "1" && adjustFactor) {
//         cuttingObj.adjustmentFactor = parseFloat(adjustFactor);
//       }
      
//       // 添加台车计算参数
//       if (radio3 === "1" && machineLength && minAngle) {
//         cuttingObj.machineLength = parseFloat(machineLength);
//         cuttingObj.minAngle = parseFloat(minAngle);
//       }
      
      
//       // 记录请求内容
//       console.log('发送的掏槽孔计算参数:', cuttingObj);
      
//       // 2. 调用API - 选择直孔或楔形掏槽API
//       const url = radio1 === "1"
//         ? "/cuttingHoles/get_straight_cutting_holes"  // 直孔掏槽孔
//         : "/cuttingHoles/get_cutting_array";          // 获取掏槽孔排距数据
        
//       const response = await request.post(url, cuttingObj);
      
//       // 记录响应
//       console.log('掏槽孔计算响应:', response.data);
      
//       // 3. 处理返回数据
//       if (response.status === 200 && response.data) {
//         // 保存掏槽孔排距数据
//         if (response.data.data && response.data.data.cuttingArrays) {
//           setCuttingTable(response.data.data.cuttingArrays);
//           setCuttingData(response.data.data.cutting);
          
//           // 更新表格数据 - 转换为合适的格式
//           const holeData = processHoleData(response.data.data.cuttingArrays);
//           setTableData(holeData);
          
//           // 4. 保存掏槽孔信息到后端
//           try {
//             const saveCuttingResponse = await request.post(
//               '/cuttingHoles/save_cutting',
//               response.data.data.cutting
//             );
            
//             if (saveCuttingResponse.status === 200 && saveCuttingResponse.data) {
//               // 保存成功后的处理
//               setCuttingId(saveCuttingResponse.data.data.id);
              
//               // 更新cuttingArrays的cuttingId
//               const updatedCuttingArrays = response.data.data.cuttingArrays.map((item: CuttingArrayItem) => ({
//                 ...item,
//                 cuttingId: saveCuttingResponse.data.data.id
//               }));
              
//               // 保存cuttingArrays
//               await request.post(
//                 '/cuttingHoles/save_cutting_arrays',
//                 updatedCuttingArrays
//               );
              
//               toast.success("掏槽孔计算完成并保存成功");
//             }
//           } catch (saveError) {
//             console.error('保存掏槽孔信息失败:', saveError);
//             toast.warning("掏槽孔计算成功，但保存失败");
//           }
//         } else {
//           // 直接处理hole数据
//           setTableData(response.data.data || response.data);
//           toast.success("掏槽孔设置已保存");
//         }
//       } else {
//         toast.warning("掏槽孔计算结果为空，请检查输入参数");
//       }
//     } catch (error) {
//       console.error('计算掏槽孔失败:', error);
//       // 处理错误
//       if (axios.isAxiosError(error) && error.response) {
//         const responseData = error.response.data as Record<string, any>;
//         toast.error(responseData?.msg || '服务器错误');
//       } else {
//         toast.error(error instanceof Error ? error.message : '掏槽孔设置保存失败');
//       }
//     } finally {
//       setIsLoading(false);
//     }
//   };
  
//   // 处理掏槽孔数据转换为表格数据格式
//   const processHoleData = (cuttingArrays: CuttingArrayItem[]): HoleData[] => {
//     if (!cuttingArrays || cuttingArrays.length === 0) return [];
    
//     // 将cuttingArrays转换为HoleData格式
//     const holeData: HoleData[] = [];
    
//     cuttingArrays.forEach((item) => {
//       // 计算孔口和孔底坐标
//       // 这里需要根据实际数据结构进行转换
//       // 示例转换逻辑 - 需要根据实际数据调整
//       const x1 = item.orificeX || 0;
//       const y1 = item.orificeY || 0;
//       const x2 = item.bottomX || 0;
//       const y2 = item.bottomY || 0;
      
//       holeData.push({
//         id: nanoid(),
//         x1,
//         y1,
//         x2,
//         y2
//       });
//     });
    
//     return holeData;
//   };

//   // 创建一个容器样式
//   const radioGroupContainerStyle = {
//     display: 'flex',
//     justifyContent: 'flex-end', // 靠右对齐
//     flexGrow: 1,
//     minWidth: '150px',
//   };

//   // 定义EnhancedRadioGroup组件的接口
//   interface EnhancedRadioGroupProps {
//     label: string;
//     value: string;
//     onChange: (e: any) => void;
//     options?: Array<{value: string; label: string}>;
//     containerStyle?: React.CSSProperties;
//   }

//   // 添加一个新的组件，集成RadioFormGroup、RadioLabel和RadioGroup
//   const EnhancedRadioGroup = ({ 
//     label, 
//     value, 
//     onChange, 
//     options = [
//       { value: "1", label: "是" },
//       { value: "2", label: "否" }
//     ],
//     containerStyle = {}
//   }: EnhancedRadioGroupProps) => {
//     const radioGroupContainerStyle: React.CSSProperties = {
//       display: 'flex',
//       justifyContent: 'flex-end',
//       flexGrow: 1,
//       minWidth: '150px',
//       ...containerStyle
//     };

//     return (
//       <RadioFormGroup>
//         <RadioLabel>{label}：</RadioLabel>
//         <div style={radioGroupContainerStyle}>
//           <RadioGroup
//             value={value}
//             onChange={onChange}
//             align="horizontal"
//           >
//             {options.map(option => (
//               <CustomRadio key={option.value} value={option.value}>
//                 {option.label}
//               </CustomRadio>
//             ))}
//           </RadioGroup>
//         </div>
//       </RadioFormGroup>
//     );
//   };

//   return (
//     <CollapsibleSection
//       title="掏槽孔设置"
//       sectionKey="cutting"
//       onSave={calculateCuttingHoles}
//       stepNumber={2}
//     >
//       <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
//         <FormGroup>
//           <FormLabel>装药直径：</FormLabel>
//           <Input
//             value={cuttingDc}
//             onChange={(e) => updateCutting("cuttingDc", e.target.value)}
//             endEnhancer={() => "mm"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>掏槽级数：</FormLabel>
//           <Input
//             value={cuttingNum}
//             onChange={(e) => updateCutting("cuttingNum", e.target.value)}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>掏槽高度：</FormLabel>
//           <Input
//             value={cuttingRow}
//             onChange={(e) => updateCutting("cuttingRow", e.target.value)}
//             endEnhancer={() => "m"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <EnhancedRadioGroup
//           label="是否采用复式掏槽"
//           value={radio1}
//           onChange={e => updateCutting("radio1", e.target.value)}
//         />

//         {radio1 === "1" && (
//           <div style={{
//             marginLeft: '30px',
//             marginBottom: '8px',
//             borderLeft: '2px solid #e2e8f0',
//             paddingLeft: '15px',
//           }}>
//             <FormGroup>
//               <FormLabel style={{ color: '#64748b', fontSize: '13px' }}>调整级数：</FormLabel>
//               <Input
//                 value={adjustFactor}
//                 onChange={(e) => updateCutting("adjustFactor", e.target.value)}
//                 size={SIZE.compact}
//                 type="number"
//                 overrides={getInputWithUnitOverrides()}
//               />
//             </FormGroup>
//           </div>
//         )}

//         <EnhancedRadioGroup
//           label="是否添加解炮孔"
//           value={radio2}
//           onChange={e => updateCutting("radio2", e.target.value)}
//         />

//         {radio2 === "1" && (
//           <div style={{
//             marginLeft: '30px',
//             marginBottom: '8px',
//             borderLeft: '2px solid #e2e8f0',
//             paddingLeft: '15px',
//           }}>
//             <FormGroup>
//               <FormLabel style={{ color: '#64748b', fontSize: '13px' }}>解炮孔长度：</FormLabel>
//               <Input
//                 value={FSTC}
//                 onChange={(e) => updateCutting("FSTC", e.target.value)}
//                 size={SIZE.compact}
//                 type="number"
//                 overrides={getInputWithUnitOverrides()}
//               />
//             </FormGroup>
//           </div>
//         )}

//         <EnhancedRadioGroup
//           label="根据凿岩台车臂长计算角度"
//           value={radio3}
//           onChange={e => updateCutting("radio3", e.target.value)}
//         />

//         {radio3 === "1" && (
//           <div style={{
//             marginLeft: '30px',
//             marginBottom: '8px',
//             borderLeft: '2px solid #e2e8f0',
//             paddingLeft: '15px',
//           }}>
//             <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
//               <FormGroup>
//                 <FormLabel style={{ color: '#64748b', fontSize: '13px' }}>凿岩台车臂长：</FormLabel>
//                 <Input
//                   value={machineLength}
//                   onChange={(e) => updateCutting("machineLength", e.target.value)}
//                   size={SIZE.compact}
//                   type="number"
//                   overrides={getInputWithUnitOverrides()}
//                 />
//               </FormGroup>
//               <FormGroup>
//                 <FormLabel style={{ color: '#64748b', fontSize: '13px' }}>最小角度：</FormLabel>
//                 <Input
//                   value={minAngle}
//                   onChange={(e) => updateCutting("minAngle", e.target.value)}
//                   size={SIZE.compact}
//                   type="number"
//                   overrides={getInputWithUnitOverrides()}
//                 />
//               </FormGroup>
//               <FormGroup>
//                 <FormLabel style={{ color: '#64748b', fontSize: '13px' }}>第一级掏槽孔角度：</FormLabel>
//                 <Input
//                   value={firstAngle}
//                   onChange={(e) => updateCutting("firstAngle", e.target.value)}
//                   size={SIZE.compact}
//                   type="number"
//                   overrides={getInputWithUnitOverrides()}
//                 />
//               </FormGroup>
//             </div>
//           </div>
//         )}

//         <EnhancedRadioGroup
//           label="是否采用辅助掏槽"
//           value={radio4}
//           onChange={e => updateCutting("radio4", e.target.value)}
//         />
        
//         {radio4 === "1" && (
//           <div style={{
//             marginLeft: '30px',
//             marginBottom: '8px',
//             borderLeft: '2px solid #e2e8f0',
//             paddingLeft: '15px',
//           }}>
//             <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
//               <FormGroup>
//                 <FormLabel style={{ color: '#64748b', fontSize: '13px' }}>辅助掏槽参数：</FormLabel>
//                 <Input
//                   placeholder="请输入参数"
//                   size={SIZE.compact}
//                   type="number"
//                   overrides={getInputWithUnitOverrides()}
//                 />
//               </FormGroup>
//             </div>
//           </div>
//         )}
        
//         {/* 添加计算结果展示表格 */}
//         {cuttingTable.length > 0 && (
//           <div style={{ 
//             marginTop: '20px',
//             padding: '12px',
//             backgroundColor: '#f8f9fa',
//             borderRadius: '8px'
//           }}>
//             <div style={{ 
//               fontWeight: 'bold', 
//               marginBottom: '10px',
//               fontSize: '15px',
//               display: 'flex',
//               alignItems: 'center',
//               gap: '8px'
//             }}>
//               <span style={{
//                 width: '6px',
//                 height: '16px',
//                 backgroundColor: '#2D3748',
//                 borderRadius: '3px',
//                 display: 'inline-block'
//               }}></span>
//               掏槽孔计算结果
//             </div>
//             <table style={{ 
//               width: '100%',
//               borderCollapse: 'collapse',
//               fontSize: '14px' 
//             }}>
//               <thead>
//                 <tr>
//                   <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>掏槽级数</th>
//                   <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>位置</th>
//                   <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>排距(m)</th>
//                   <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>孔距(m)</th>
//                   <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>角度(°)</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {cuttingTable.map((item, index) => (
//                   <React.Fragment key={index}>
//                     <tr>
//                       <td rowSpan={2} style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>
//                         {item.cuttingNum + 1}
//                       </td>
//                       <td style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>孔口</td>
//                       <td style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>{item.orificeRow.toFixed(3)}</td>
//                       <td style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>{item.orificeSpacing.toFixed(3)}</td>
//                       <td rowSpan={2} style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>
//                         {item.cuttingDipAngle.toFixed(1)}
//                       </td>
//                     </tr>
//                     <tr>
//                       <td style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>孔底</td>
//                       <td style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>{item.bottomRow.toFixed(3)}</td>
//                       <td style={{ padding: '10px', border: '1px solid #ddd', textAlign: 'center' }}>{item.bottomSpacing.toFixed(3)}</td>
//                     </tr>
//                   </React.Fragment>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}
        
//         {/* 添加加载指示器 */}
//         {isLoading && (
//           <div style={{ 
//             display: 'flex',
//             justifyContent: 'center',
//             padding: '20px'
//           }}>
//             <div style={{
//               display: 'inline-block',
//               width: '2rem',
//               height: '2rem',
//               borderRadius: '50%',
//               border: '0.25rem solid #e2e8f0',
//               borderTopColor: '#3182ce',
//               animation: 'spin 1s linear infinite'
//             }}></div>
//             <style>{`
//               @keyframes spin {
//                 to { transform: rotate(360deg); }
//               }
//             `}</style>
//           </div>
//         )}
//       </div>
//     </CollapsibleSection>
//   );
// });

// //周边孔设置
// const SurroundingSection: React.FC = React.memo(() => {
//   const [css] = useStyletron();
//   const {
//     surDc,
//     heterodyneAngle,
//     surHoleSpacing,
//     blastThick,
//     updateSurrounding
//   } = useSurroundingStore();
  
//   // 添加状态管理表格数据和计算状态
//   const [isCalculating, setIsCalculating] = useState<boolean>(false);
//   const [holeTableData, setHoleTableData] = useState<any[]>([]);
//   const [vertices, setVertices] = useState<any[]>([]);
//   const [tube, setTube] = useState<any[]>([]);
//   const [vertices2, setVertices2] = useState<any[]>([]);
//   const [timer, setTimer] = useState<number>(0);
  
//   // 获取项目ID
//   const projectId = sessionStorage.getItem('projectId') || '';

//   // 计算周边孔并回显表格
//   const calculateSurroundingHoles = async () => {
//     try {
//       // 显示计算中提示并设置状态
//       toast.info("计算中...");
//       setIsCalculating(true);
      
//       // 获取项目ID
//       const currentProjectId = sessionStorage.getItem('projectId');
//       if (!currentProjectId) {
//         toast.error("未找到项目ID，请确保已创建项目");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 准备计算参数 - 注意heterodyneAngle必须提供
//       const surroundingData = {
//         projectId: currentProjectId,
//         heterodyneAngle: parseFloat(heterodyneAngle) || 0,
//         surDc: parseFloat(surDc) / 1000 // 将毫米转换为米
//       };
      
//       // 详细记录参数
//       console.log('发送周边孔计算参数:', JSON.stringify(surroundingData, null, 2));
      
//       // 验证必填字段 - 必须有装药直径和外插角
//       if (!surroundingData.heterodyneAngle || !surroundingData.surDc) {
//         toast.error("请填写必要的周边孔参数：装药直径、外插角");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 调用API计算周边孔的排距和光爆层厚度
//       const response = await request.post(
//         '/surroundingHoles/array_row',
//         surroundingData
//       );
      
//       // 详细记录完整API响应
//       console.log('周边孔计算完整响应:', JSON.stringify(response.data, null, 2));
      
//       // 添加更详细的数据检查和日志
//       if (!response.data) {
//         console.error('API响应中没有data字段');
//         toast.error("服务器返回数据格式错误");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 检查响应状态码和结果码
//       if (response.data.code === 0) {
//         const errorMsg = response.data.msg || '未知错误';
//         console.error(`API返回错误: ${errorMsg}`);
        
//         if (errorMsg === 'not login') {
//           toast.error("用户未登录，请先登录后再试");
//         } else {
//           toast.error(`计算失败: ${errorMsg}`);
//         }
        
//         setIsCalculating(false);
//         return;
//       }
      
//       // 检查data是否存在，可能是空或undefined
//       if (!response.data.data) {
//         console.error('响应中data.data为空或不存在');
//         toast.warning("计算结果为空，请检查参数是否正确");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 提取响应中的数据
//       const responseData = response.data.data;
//       console.log('周边孔响应数据结构:', Object.keys(responseData));
      
//       let newBlastThick = '';
//       let newSurHoleSpacing = '';
      
//       // 适应不同API返回格式的字段名
//       if (responseData.blastThick !== undefined) {
//         newBlastThick = responseData.blastThick;
//       } else if (responseData.blast_thick !== undefined) {
//         newBlastThick = responseData.blast_thick;
//       } else {
//         console.warn('API响应中未找到光爆层厚度字段');
//       }
      
//       if (responseData.surHoleSpacing !== undefined) {
//         newSurHoleSpacing = responseData.surHoleSpacing;
//       } else if (responseData.hole_spacing !== undefined) {
//         newSurHoleSpacing = responseData.hole_spacing;
//       } else {
//         console.warn('API响应中未找到孔距字段');
//       }
      
//       console.log(`解析后的数据: 光爆层厚度=${newBlastThick}, 孔距=${newSurHoleSpacing}`);
      
//       // 检查是否成功获取到必要数据
//       if (!newBlastThick && !newSurHoleSpacing) {
//         toast.warning("计算结果中缺少必要的数据，请联系技术支持");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 更新周边孔状态
//       updateSurrounding("blastThick", newBlastThick.toString());
//       updateSurrounding("surHoleSpacing", newSurHoleSpacing.toString());
      
//       // 调用计算周边孔表格数据的方法
//       await calculateHoleTable(newBlastThick.toString(), newSurHoleSpacing.toString());
      
//       // 保存周边孔数据到后端
//       try {
//         const saveSurroundingResponse = await request.post(
//           '/surroundingHoles/save_surrounding',
//           {
//             projectId: currentProjectId,
//             heterodyneAngle: surroundingData.heterodyneAngle,
//             surDc: surroundingData.surDc / 1000, // 将毫米转换为米
//             blastThick: newBlastThick,
//             surHoleSpacing: newSurHoleSpacing
//           }
//         );
        
//         console.log('保存周边孔响应:', JSON.stringify(saveSurroundingResponse.data, null, 2));
        
//         if (saveSurroundingResponse.status === 200) {
//           toast.success("周边孔设置已计算并保存");
//         }
//       } catch (saveError) {
//         console.error('保存周边孔数据失败:', saveError);
//         toast.warning("周边孔计算成功，但保存失败");
//       }
//     } catch (error) {
//       console.error('计算周边孔失败:', error);
      
//       // 处理错误
//       if (axios.isAxiosError(error) && error.response) {
//         console.error('API错误详情:', error.response.status, error.response.data);
//         const responseData = error.response.data as Record<string, any>;
//         if (responseData?.msg === "not login") {
//           toast.error("用户未登录，请先登录后再试");
//         } else {
//           toast.error(responseData?.msg || '服务器错误');
//         }
//       } else {
//         toast.error(error instanceof Error ? error.message : '周边孔设置计算失败');
//       }
//     } finally {
//       setIsCalculating(false);
//     }
//   };
  
//   // 计算周边孔表格数据
//   const calculateHoleTable = async (blastThick: string, surHoleSpacing: string) => {
//     try {
//       // 准备计算周边孔的数据
//       const calHolesData = {
//         blastThick,
//         surHoleSpacing,
//         surDc: parseFloat(surDc) / 1000, // 转换为米
//         heterodyneAngle: parseFloat(heterodyneAngle) || 0,
//         projectId: sessionStorage.getItem('projectId') || ''
//       };
      
//       console.log('计算周边孔表格数据:', JSON.stringify(calHolesData, null, 2));
      
//       // 设置新的时间戳
//       const newTimer = new Date().getTime();
//       setTimer(newTimer);
      
//       // 清空表格和模型数据，防止数据重复
//       setHoleTableData([]);
//       setVertices([]);
//       setTube([]);
//       setVertices2([]);
      
//       // 调用API获取周边孔数据
//       const response = await request.post(
//         '/surroundingHoles/get_surrounding',
//         calHolesData
//       );
      
//       console.log('周边孔表格数据响应:', JSON.stringify(response.data, null, 2));
      
//       if (!response.data) {
//         console.error('获取表格数据响应没有data字段');
//         return;
//       }
      
//       if (response.data.code === 0) {
//         console.error(`获取表格数据错误: ${response.data.msg}`);
//         return;
//       }
      
//       if (!response.data.data) {
//         console.error('获取表格数据响应中data.data为空');
//         return;
//       }
      
//       // 检查并记录响应数据结构
//       console.log('表格数据响应结构:', Object.keys(response.data.data));
      
//       // 处理返回的表格数据 - 支持多种可能的数据结构
//       let tableData = [];
//       if (response.data.data.holeTable) {
//         tableData = response.data.data.holeTable;
//       } else if (Array.isArray(response.data.data)) {
//         tableData = response.data.data;
//       } else {
//         // 尝试将对象转换为数组
//         try {
//           tableData = Object.values(response.data.data).filter(item => item !== null && typeof item === 'object');
//         } catch (e) {
//           console.error('转换表格数据失败:', e);
//         }
//       }
      
//       console.log(`解析后的表格数据共 ${tableData.length} 条`);
//       setHoleTableData(tableData);
      
//       // 如果有顶点数据，也进行处理
//       if (response.data.data.vertices) {
//         setVertices(response.data.data.vertices);
//       }
      
//       if (response.data.data.tube) {
//         setTube(response.data.data.tube);
//       }
      
//       if (response.data.data.vertices2) {
//         setVertices2(response.data.data.vertices2);
//       }
      
//       // 记录成功信息
//       console.log('周边孔表格数据计算成功:', tableData);
      
//       // 如果没有数据，显示提示
//       if (tableData.length === 0) {
//         toast.info("计算完成，但未生成周边孔数据");
//       }
//     } catch (error) {
//       console.error('计算周边孔表格数据失败:', error);
      
//       // 详细记录错误
//       if (axios.isAxiosError(error)) {
//         if (error.response) {
//           console.error('表格数据API错误:', error.response.status, error.response.data);
//         } else if (error.request) {
//           console.error('表格数据请求未收到响应:', error.request);
//         } else {
//           console.error('表格数据请求配置错误:', error.message);
//         }
//       }
      
//       toast.error('计算周边孔表格数据失败，请稍后再试');
//     }
//   };

//   // 渲染周边孔表格
//   const renderHoleTable = () => {
//     if (holeTableData.length === 0) return null;
    
//     return (
//       <div style={{ 
//         marginTop: '20px',
//         padding: '12px',
//         backgroundColor: '#f8f9fa',
//         borderRadius: '8px'
//       }}>
//         <div style={{ 
//           fontWeight: 'bold', 
//           marginBottom: '10px',
//           fontSize: '15px',
//           display: 'flex',
//           alignItems: 'center',
//           gap: '8px'
//         }}>
//           <span style={{
//             width: '6px',
//             height: '16px',
//             backgroundColor: '#2D3748',
//             borderRadius: '3px',
//             display: 'inline-block'
//           }}></span>
//           周边孔计算结果
//         </div>
//         <table style={{ 
//           width: '100%',
//           borderCollapse: 'collapse',
//           fontSize: '14px' 
//         }}>
//           <thead>
//             <tr>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>孔号</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>坐标X</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>坐标Y</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>坐标Z</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>倾角</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>方位角</th>
//             </tr>
//           </thead>
//           <tbody>
//             {holeTableData.map((item, index) => (
//               <tr key={index}>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{item.holeNum || index + 1}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.x).toFixed(3)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.y).toFixed(3)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.z || 0).toFixed(3)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.dipAngle || 0).toFixed(1)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.azimuth || 0).toFixed(1)}</td>
//               </tr>
//             ))}
//           </tbody>
//         </table>
//       </div>
//     );
//   };

//   return (
//     <CollapsibleSection
//       title="周边孔设置"
//       sectionKey="surrounding"
//       onSave={calculateSurroundingHoles}
//       stepNumber={3}
//     >
//       <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
//         <FormGroup>
//           <FormLabel>装药直径：</FormLabel>
//           <Input
//             value={surDc}
//             onChange={(e) => updateSurrounding("surDc", e.target.value)}
//             endEnhancer={() => "mm"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>外插角：</FormLabel>
//           <Input
//             value={heterodyneAngle}
//             onChange={(e) => updateSurrounding("heterodyneAngle", e.target.value)}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <div className={css({
//           display: 'flex',
//           alignItems: 'center',
//           justifyContent: 'flex-start',
//           marginBottom: '14px',
//           gap: '12px'
//         })}>
//           <Button
//             onClick={calculateSurroundingHoles}
//             size={SIZE.compact}
//             isLoading={isCalculating}
//             overrides={{
//               Root: {
//                 style: {
//                   backgroundColor: '#4B5563',
//                   color: '#ffffff',
//                   width: '400px',
//                   padding: '8px 16px',
//                 }
//               }
//             }}
//           >
//             计算孔距与光爆层厚度
//           </Button>
//         </div>

//         <FormGroup>
//           <FormLabel>孔距：</FormLabel>
//           <Input
//             value={surHoleSpacing}
//             onChange={(e) => updateSurrounding("surHoleSpacing", e.target.value)}
//             endEnhancer={() => "m"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>光爆层厚度：</FormLabel>
//           <Input
//             value={blastThick}
//             onChange={(e) => updateSurrounding("blastThick", e.target.value)}
//             endEnhancer={() => "m"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>
        
//         {/* 周边孔计算结果表格 */}
//         {renderHoleTable()}
        
//         {/* 添加加载指示器 */}
//         {isCalculating && (
//           <div style={{ 
//             display: 'flex',
//             justifyContent: 'center',
//             padding: '20px'
//           }}>
//             <div style={{
//               display: 'inline-block',
//               width: '2rem',
//               height: '2rem',
//               borderRadius: '50%',
//               border: '0.25rem solid #e2e8f0',
//               borderTopColor: '#3182ce',
//               animation: 'spin 1s linear infinite'
//             }}></div>
//             <style>{`
//               @keyframes spin {
//                 to { transform: rotate(360deg); }
//               }
//             `}</style>
//           </div>
//         )}
//       </div>
//     </CollapsibleSection>
//   );
// });

// //辅助孔设置
// const AuxiliarySection: React.FC = React.memo(() => {
//   const {
//     auxDc,
//     ratioRow,
//     ratioSpacing,
//     updateHelp
//   } = useHelpStore();
  
//   // 添加状态管理计算结果和加载状态
//   const [isCalculating, setIsCalculating] = useState<boolean>(false);
//   const [auxHolesData, setAuxHolesData] = useState<any[]>([]);
  
//   const handleSave = async () => {
//     try {
//       // 显示计算中提示
//       toast.info("计算中...");
//       setIsCalculating(true);
      
//       // 获取项目ID
//       const currentProjectId = sessionStorage.getItem('projectId');
//       if (!currentProjectId) {
//         toast.error("未找到项目ID，请确保已创建项目");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 准备计算参数
//       const auxHolesParams = {
//         projectId: currentProjectId,
//         auxDc: parseFloat(auxDc) / 1000, // 将毫米转换为米
//         ratioRow: parseFloat(ratioRow) || 0.8, // 默认0.8
//         ratioSpacing: parseFloat(ratioSpacing) || 0.6, // 默认0.6
//       };
      
//       // 记录请求内容
//       console.log('发送辅助孔计算参数:', JSON.stringify(auxHolesParams, null, 2));
      
//       // 验证必填字段
//       if (!auxHolesParams.auxDc) {
//         toast.error("请填写辅助孔装药直径");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 调用API计算辅助孔
//       const response = await auxiliaryHolesApi.getAuxHoles(auxHolesParams);
      
//       // 详细记录响应
//       console.log('辅助孔计算响应:', JSON.stringify(response.data, null, 2));
      
//       // 检查响应
//       if (!response.data) {
//         console.error('API响应中没有data字段');
//         toast.error("服务器返回数据格式错误");
//         setIsCalculating(false);
//         return;
//       }
      
//       // 检查响应状态码
//       if (response.data.code === 0) {
//         const errorMsg = response.data.msg || '未知错误';
//         console.error(`API返回错误: ${errorMsg}`);
        
//         if (errorMsg === 'not login') {
//           toast.error("用户未登录，请先登录后再试");
//         } else {
//           toast.error(`计算失败: ${errorMsg}`);
//         }
        
//         setIsCalculating(false);
//         return;
//       }
      
//       // 提取计算结果
//       if (response.data.data) {
//         // 设置辅助孔计算结果
//         setAuxHolesData(Array.isArray(response.data.data) ? 
//           response.data.data : 
//           [response.data.data]
//         );
        
//         // 保存计算结果到后端
//         try {
//           const saveResponse = await auxiliaryHolesApi.saveAuxHoles({
//             projectId: currentProjectId,
//             auxHoles: response.data.data,
//             auxDc: auxHolesParams.auxDc,
//             ratioRow: auxHolesParams.ratioRow,
//             ratioSpacing: auxHolesParams.ratioSpacing
//           });
          
//           console.log('保存辅助孔响应:', JSON.stringify(saveResponse.data, null, 2));
          
//           if (saveResponse.status === 200) {
//             toast.success("辅助孔设置已计算并保存");
//           }
//         } catch (saveError) {
//           console.error('保存辅助孔数据失败:', saveError);
//           toast.warning("辅助孔计算成功，但保存失败");
//         }
//       } else {
//         toast.warning("计算结果为空，请检查参数是否正确");
//       }
//     } catch (error) {
//       console.error('计算辅助孔失败:', error);
      
//       // 处理错误
//       if (axios.isAxiosError(error) && error.response) {
//         console.error('API错误详情:', error.response.status, error.response.data);
//         const responseData = error.response.data as Record<string, any>;
//         if (responseData?.msg === "not login") {
//           toast.error("用户未登录，请先登录后再试");
//         } else {
//           toast.error(responseData?.msg || '服务器错误');
//         }
//       } else {
//         toast.error(error instanceof Error ? error.message : '辅助孔设置计算失败');
//       }
//     } finally {
//       setIsCalculating(false);
//     }
//   };

//   // 渲染辅助孔计算结果表格
//   const renderAuxHolesTable = () => {
//     if (!auxHolesData || auxHolesData.length === 0) return null;
    
//     return (
//       <div style={{ 
//         marginTop: '20px',
//         padding: '12px',
//         backgroundColor: '#f8f9fa',
//         borderRadius: '8px'
//       }}>
//         <div style={{ 
//           fontWeight: 'bold', 
//           marginBottom: '10px',
//           fontSize: '15px',
//           display: 'flex',
//           alignItems: 'center',
//           gap: '8px'
//         }}>
//           <span style={{
//             width: '6px',
//             height: '16px',
//             backgroundColor: '#2D3748',
//             borderRadius: '3px',
//             display: 'inline-block'
//           }}></span>
//           辅助孔计算结果
//         </div>
//         <table style={{ 
//           width: '100%',
//           borderCollapse: 'collapse',
//           fontSize: '14px' 
//         }}>
//           <thead>
//             <tr>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>孔号</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>X坐标</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>Y坐标</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>角度</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>排距(m)</th>
//               <th style={{ padding: '10px', border: '1px solid #ddd', backgroundColor: '#f2f2f2' }}>孔距(m)</th>
//             </tr>
//           </thead>
//           <tbody>
//             {auxHolesData.map((item, index) => (
//               <tr key={index}>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{item.holeNum || index + 1}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.x || 0).toFixed(3)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.y || 0).toFixed(3)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.angle || 0).toFixed(1)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.rowSpacing || 0).toFixed(3)}</td>
//                 <td style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'center' }}>{Number(item.holeSpacing || 0).toFixed(3)}</td>
//               </tr>
//             ))}
//           </tbody>
//         </table>
//       </div>
//     );
//   };

//   return (
//     <CollapsibleSection
//       title="辅助孔设置"
//       sectionKey="help"
//       onSave={handleSave}
//       stepNumber={4}
//       isLastStep={true}
//     >
//       <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
//         <FormGroup>
//           <FormLabel>装药直径：</FormLabel>
//           <Input
//             value={auxDc}
//             onChange={(e) => updateHelp("auxDc", e.target.value)}
//             endEnhancer={() => "mm"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>排距系数：</FormLabel>
//           <Input
//             value={ratioRow}
//             onChange={(e) => updateHelp("ratioRow", e.target.value)}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>

//         <FormGroup>
//           <FormLabel>孔距系数：</FormLabel>
//           <Input
//             value={ratioSpacing}
//             onChange={(e) => updateHelp("ratioSpacing", e.target.value)}
//             endEnhancer={() => "m"}
//             size={SIZE.compact}
//             type="number"
//             overrides={getInputWithUnitOverrides()}
//           />
//         </FormGroup>
        
//         {/* 辅助孔计算结果表格 */}
//         {renderAuxHolesTable()}
        
//         {/* 添加加载指示器 */}
//         {isCalculating && (
//           <div style={{ 
//             display: 'flex',
//             justifyContent: 'center',
//             padding: '20px'
//           }}>
//             <div style={{
//               display: 'inline-block',
//               width: '2rem',
//               height: '2rem',
//               borderRadius: '50%',
//               border: '0.25rem solid #e2e8f0',
//               borderTopColor: '#3182ce',
//               animation: 'spin 1s linear infinite'
//             }}></div>
//             <style>{`
//               @keyframes spin {
//                 to { transform: rotate(360deg); }
//               }
//             `}</style>
//           </div>
//         )}
//       </div>
//     </CollapsibleSection>
//   );
// });

// //炮孔布置
// const HoleArrangementTable: React.FC = React.memo(() => {
//   const { 
//     holeData, 
//     showTable, 
//     addHole, 
//     updateHole, 
//     deleteHole, 
//     clearHoles, 
//     setShowTable 
//   } = useHoleDataStore();
  
//   return (
//     <div style={{ marginBottom: '16px' }}>
//       <button
//         onClick={() => setShowTable(true)}
//         style={{
//           ...styles.button.primary,
//           background: '#2D3748',
//           transition: 'all 0.3s ease',
//         }}
//         onMouseOver={(e) => {
//           e.currentTarget.style.background = '#1A202C';
//         }}
//         onMouseOut={(e) => {
//           e.currentTarget.style.background = '#2D3748';
//         }}
//       >
//         一键布置炮孔
//       </button>
//       {showTable && (
//         <>
//           <div style={{ 
//             width: "100%",  // 设置固定宽度
//             backgroundColor: "white",
//             fontSize: "12px"
//           }}>
//             <table style={{ 
//               width: "100%",  // 设置表格宽度为100%
//               borderCollapse: "collapse"
//             }}>
//               <thead>
//                 <tr>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>序号</th>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔口坐标</th>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔底坐标</th>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>操作</th>
//                 </tr>
//                 <tr>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x1</th>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y1</th>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x2</th>
//                   <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y2</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {holeData.map((hole, index) => (
//                   <tr key={hole.id}>
//                     <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{index + 1}</td>
//                     <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
//                       <input
//                         type="number"
//                         value={hole.x1}
//                         onChange={(e) => updateHole(hole.id, 'x1', Number(e.target.value))}
//                         style={{ 
//                           width: "100%", 
//                           textAlign: "center", 
//                           border: "none", 
//                           outline: "none",
//                           padding: "12px 0",
//                           backgroundColor: "transparent",
//                           color: "#111827",
//                           caretColor: "#2D3748"
//                         }}
//                       />
//                     </td>
//                     <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
//                       <input
//                         type="number"
//                         value={hole.y1}
//                         onChange={(e) => updateHole(hole.id, 'y1', Number(e.target.value))}
//                         style={{ 
//                           width: "100%", 
//                           textAlign: "center", 
//                           border: "none", 
//                           outline: "none",
//                           padding: "12px 0",
//                           backgroundColor: "transparent",
//                           color: "#111827",
//                           caretColor: "#2D3748"
//                         }}
//                       />
//                     </td>
//                     <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
//                       <input
//                         type="number"
//                         value={hole.x2}
//                         onChange={(e) => updateHole(hole.id, 'x2', Number(e.target.value))}
//                         style={{ 
//                           width: "100%", 
//                           textAlign: "center", 
//                           border: "none", 
//                           outline: "none",
//                           padding: "12px 0",
//                           backgroundColor: "transparent",
//                           color: "#111827",
//                           caretColor: "#2D3748"
//                         }}
//                       />
//                     </td>
//                     <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
//                       <input
//                         type="number"
//                         value={hole.y2}
//                         onChange={(e) => updateHole(hole.id, 'y2', Number(e.target.value))}
//                         style={{ 
//                           width: "100%", 
//                           textAlign: "center", 
//                           border: "none", 
//                           outline: "none",
//                           padding: "12px 0",
//                           backgroundColor: "transparent",
//                           color: "#111827",
//                           caretColor: "#2D3748"
//                         }}
//                       />
//                     </td>
//                     <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>
//                       <Button
//                         onClick={() => deleteHole(hole.id)}
//                         size={SIZE.compact}
//                         kind={KIND.secondary}
//                         overrides={{
//                           Root: {
//                             style: {
//                               backgroundColor: '#EF4444',
//                               color: '#ffffff',
//                               ':hover': {
//                                 backgroundColor: '#DC2626'
//                               }
//                             }
//                           }
//                         }}
//                       >
//                         删除
//                       </Button>
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//           <div style={{ marginTop: "1rem", display: "flex", justifyContent: "space-between" }}>
//             <button
//               onClick={() => addHole()}
//               style={{
//                 padding: "8px 16px",
//                 backgroundColor: "#4CAF50",
//                 color: "white",
//                 border: "none",
//                 borderRadius: "4px",
//                 cursor: "pointer",
//                 fontSize: "14px"
//               }}
//             >
//               添加坐标
//             </button>
//             <button
//               onClick={clearHoles}
//               style={{
//                 padding: "8px 16px",
//                 backgroundColor: "#ff4d4f",
//                 color: "white",
//                 border: "none",
//                 borderRadius: "4px",
//                 cursor: "pointer",
//                 fontSize: "14px"
//               }}
//             >
//               清空坐标
//             </button>
//           </div>
//         </>
//       )}
//     </div>
//   );
// });

// // Main Component
// export default function TextPanel() {
//   const editor = useEditor();
//   const setIsSidebarOpen = useSetIsSidebarOpen();
  
//   // State Management
//   const [saveProjectMessage, dispatch] = useReducer(projectReducer, initialProjectState);
  
//   // 用于同步数据到 reducer 的防抖函数
//   const debouncedDispatch = useMemo(
//     () => debounce((type: ActionType['type'], payload: string) => {
//       dispatch({ type, payload });
//     }, 300),
//     []
//   );

//   useEffect(() => {
//     // 监听需要同步到 reducer 的值
//     const unsubDrilling = useDrillingStore.subscribe(
//       (state) => {
//         debouncedDispatch('DIAMETER_UPDATED', state.diameter);
//         debouncedDispatch('BURST_SPEED_UPDATED', state.burstSpeed);
//       }
//     );

//     return () => {
//       unsubDrilling();
//     };
//   }, [debouncedDispatch]);

//   // 更新CuttingSection组件以使用holeDataStore
//   const synchronizeCuttingData = async (responseData: HoleData[]) => {
//     // 清空当前数据
//     useHoleDataStore.getState().clearHoles();
    
//     // 添加响应数据
//     responseData.forEach(hole => {
//       useHoleDataStore.getState().addHole({
//         x1: hole.x1,
//         y1: hole.y1,
//         x2: hole.x2,
//         y2: hole.y2
//       });
//     });
    
//     // 显示表格
//     useHoleDataStore.getState().setShowTable(true);
//   };

//   const collectAllData = () => {
//     const drillingData = useDrillingStore.getState();
//     const cuttingData = useCuttingStore.getState();
//     const surroundingData = useSurroundingStore.getState();
//     const helpData = useHelpStore.getState();
//     const holeData = useHoleDataStore.getState().holeData;

//     return {
//       drilling: drillingData,
//       cutting: cuttingData,
//       surrounding: surroundingData,
//       help: helpData,
//       holes: holeData
//     };
//   };

//   return (
//     <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
//       <Header setIsSidebarOpen={setIsSidebarOpen} />
//       <Scrollable>
//         <Block padding={"0 1.5rem"}>
//           <WorkflowContainer>
//             <DrillingSection />
//             <CuttingSection setTableData={synchronizeCuttingData} />
//             <SurroundingSection />
//             <AuxiliarySection />
//           </WorkflowContainer>
//           <HoleArrangementTable />
//         </Block>
//       </Scrollable>
//     </Block>
//   );
// }


// // 文本组件接口定义
// interface TextComponent {
//   id: string
//   metadata: {
//     preview: string
//   }
// }

// // 文本组件项渲染组件
// interface TextComponentItemProps {
//   component: {
//     layers: any[];
//     preview: string;
//   };
//   onClick: (option: any) => void;
// }

// function TextComponentItem({ component, onClick }: TextComponentItemProps) {
//   const [css] = useStyletron()
//   return (
//     // 组件容器
//     <div
//       onClick={() => onClick(component.layers[0])}
//       className={css({
//         position: "relative",
//         height: "84px",
//         background: "#f8f8fb",
//         cursor: "pointer",
//         padding: "12px",
//         borderRadius: "8px",
//         overflow: "hidden",
//         "::before:hover": {
//           opacity: 1,
//         },
//       })}
//     >
//       {/* 渐变遮罩层 */}
//       <div
//         className={css({
//           backgroundImage: `linear-gradient(to bottom,
//           rgba(0, 0, 0, 0) 0,
//           rgba(0, 0, 0, 0.006) 8.1%,
//           rgba(0, 0, 0, 0.022) 15.5%,
//           rgba(0, 0, 0, 0.047) 22.5%,
//           rgba(0, 0, 0, 0.079) 29%,
//           rgba(0, 0, 0, 0.117) 35.3%,
//           rgba(0, 0, 0, 0.158) 41.2%,
//           rgba(0, 0, 0, 0.203) 47.1%,
//           rgba(0, 0, 0, 0.247) 52.9%,
//           rgba(0, 0, 0, 0.292) 58.8%,
//           rgba(0, 0, 0, 0.333) 64.7%,
//           rgba(0, 0, 0, 0.371) 71%,
//           rgba(0, 0, 0, 0.403) 77.5%,
//           rgba(0, 0, 0, 0.428) 84.5%,
//           rgba(0, 0, 0, 0.444) 91.9%,
//           rgba(0, 0, 0, 0.45) 100%)`,
//           position: "absolute",
//           top: 0,
//           left: 0,
//           right: 0,
//           bottom: 0,
//           opacity: 0,
//           transition: "opacity 0.3s ease-in-out",
//           height: "100%",
//           width: "100%",
//           ":hover": {
//             opacity: 1,
//           },
//         })}
//       ></div>
//       {/* 预览图片 */}
//       <img
//         src={component.preview}
//         className={css({
//           width: "100%",
//           height: "100%",
//           objectFit: "contain",
//           pointerEvents: "none",
//           verticalAlign: "middle",
//         })}
//       />
//     </div>
//   )
// }

// // 添加 API 响应类型
// export interface ApiResponse<T> {
//   data: T;
//   status: number;
//   message?: string;
// }

// // 添加计算结果类型
// interface CalculationResult {
//   holeSpacing: string;
//   blastThickness: string;
// }

// // 添加保存数据类型
// interface SaveData {
//   projectId: string;
//   [key: string]: any;
// }

// // 添加项目数据接口定义
// export interface ProjectData {
//   chargeType: string;
//   burstSpeed: string;
//   diameter: string;
// }

// export interface CalculateApi {
//   saveProject(data: ProjectData): Promise<ApiResponse<string>>;
//   getProject(projectId: string): Promise<ApiResponse<ProjectData>>;
//   // 其他方法...
// }

// interface DrillingState {
//   diameter: string;
//   advance: string;
//   radio: string;
//   density: string;
//   burstSpeed: string;
//   offsetX: string;
//   offsetY: string;
//   updateDrilling: (field: keyof Omit<DrillingState, 'updateDrilling'>, value: string) => void;
// }

// interface CuttingState {
//   cuttingDc: string;
//   cuttingNum: string;
//   cuttingRow: string;
//   cuttingN: string;
//   emptyCuttingDc: string;
//   emptyHoles: string;
//   radio1: string;
//   adjustFactor: string;
//   radio2: string;
//   FSTC: string;
//   radio3: string;
//   machineLength: string;
//   minAngle: string;
//   firstAngle: string;
//   radio4: string;
//   updateCutting: (field: keyof Omit<CuttingState, 'updateCutting'>, value: string) => void;
// }

// interface SurroundingState {
//   surDc: string;
//   heterodyneAngle: string;
//   surHoleSpacing: string;
//   blastThick: string;
//   updateSurrounding: (field: keyof Omit<SurroundingState, 'updateSurrounding'>, value: string) => void;
// }

// interface HelpState {
//   auxDc: string;
//   ratioRow: string;//辅助孔排距系数
//   ratioSpacing: string;//辅助孔间距系数
//   updateHelp: (field: keyof Omit<HelpState, 'updateHelp'>, value: string) => void;
// }

// const useDrillingStore = create<DrillingState>((set) => ({
//   diameter: "",
//   advance: "",
//   radio: "", // 初始值设为空字符串，这样会显示placeholder
//   density: "",
//   burstSpeed: "",
//   offsetX: "",
//   offsetY: "",
//   updateDrilling: (field, value) => set(state => ({ ...state, [field]: value })),
// }));

// const useCuttingStore = create<CuttingState>((set) => ({
//   cuttingDc: "",
//   cuttingNum: "",
//   cuttingRow: "",
//   cuttingN: "",
//   emptyCuttingDc: "",
//   emptyHoles: "",
//   radio1: "1",
//   adjustFactor: "",
//   radio2: "1",
//   FSTC: "",
//   radio3: "2",
//   machineLength: "",
//   minAngle: "",
//   firstAngle: "",
//   radio4: "1",
//   updateCutting: (field, value) => set(state => ({ ...state, [field]: value })),
// }));

// const useSurroundingStore = create<SurroundingState>((set) => ({
//   surDc: "",
//   heterodyneAngle: "",
//   surHoleSpacing: "",
//   blastThick: "",
//   updateSurrounding: (field, value) => set(state => ({ ...state, [field]: value })),
// }));

// const useHelpStore = create<HelpState>((set) => ({
//   auxDc: "",
//   ratioRow: "0.8", // 辅助孔排距系数
//   ratioSpacing: "0.6", // 辅助孔间距系数
//   updateHelp: (field, value) => set(state => ({ ...state, [field]: value })),
// }));

// // 在其他store定义之后添加
// interface HoleDataState {
//   holeData: HoleData[];
//   showTable: boolean;
//   addHole: (newHole?: Partial<Omit<HoleData, 'id'>>) => void;
//   updateHole: (id: string, field: keyof Omit<HoleData, 'id'>, value: number) => void;
//   deleteHole: (id: string) => void;
//   clearHoles: () => void;
//   setShowTable: (show: boolean) => void;
// }

// const useHoleDataStore = create<HoleDataState>((set) => ({
//   holeData: [initialHoleData],
//   showTable: false,
//   addHole: (newHole = {}) => set((state) => ({
//     holeData: [...state.holeData, {
//       id: nanoid(),
//       x1: newHole.x1 ?? 0,
//       y1: newHole.y1 ?? 0,
//       x2: newHole.x2 ?? 0,
//       y2: newHole.y2 ?? 0
//     }]
//   })),
//   updateHole: (id, field, value) => set((state) => ({
//     holeData: state.holeData.map(hole => 
//       hole.id === id ? { ...hole, [field]: value } : hole
//     )
//   })),
//   deleteHole: (id) => set((state) => ({
//     holeData: state.holeData.filter(hole => hole.id !== id)
//   })),
//   clearHoles: () => set({ holeData: [] }),
//   setShowTable: (show) => set({ showTable: show })
// }));

// const CustomRadio = (props: any) => {
//   const [css] = useStyletron();
//   return (
//     <Radio
//       {...props}
//       overrides={{
//         Root: {
//           style: ({ $checked }) => ({
//             marginRight: '24px',
//             position: 'relative',
//           })
//         },
//         Label: {
//           style: ({ $checked }) => ({
//             color: $checked ? '#111827' : '#4B5563',
//             fontSize: '14px',
//             paddingLeft: '8px',
//             fontWeight: $checked ? 600 : 400,
//             transition: 'all 0.2s ease',
//           })
//         },
//         RadioMarkOuter: {
//           style: ({ $checked }) => ({
//             width: '18px',
//             height: '18px',
//             borderWidth: '2px',
//             borderColor: $checked ? '#2563eb' : '#9ca3af',
//             boxShadow: $checked ? '0 0 0 3px rgba(37, 99, 235, 0.2)' : 'none',
//             transition: 'all 0.2s ease',
//             backgroundColor: $checked ? '#f0f7ff' : 'transparent',
//             transform: $checked ? 'scale(1.05)' : 'scale(1)',
//           })
//         },
//         RadioMarkInner: {
//           style: ({ $checked }) => ({
//             width: '10px',
//             height: '10px',
//             backgroundColor: '#2563eb',
//             transition: 'all 0.2s ease',
//             transform: $checked ? 'scale(1)' : 'scale(0)',
//             opacity: $checked ? 1 : 0,
//           })
//         }
//       }}
//     />
//   );
// };

// const getInputWithUnitOverrides = () => {
//   return {
//     ...styles.inputWithUnit as InputProps['overrides'],
//     Input: {
//       style: {
//         ...(styles.inputWithUnit.Input.style as React.CSSProperties),
//       },
//       props: {
//         onWheel: preventWheelChange
//       }
//     }
//   };
// };

// const getCoordInputOverrides = () => {
//   return {
//     ...styles.coordInput as InputProps['overrides'],
//     Input: {
//       style: {
//         ...(styles.coordInput.Input.style as React.CSSProperties),
//       },
//       props: {
//         onWheel: preventWheelChange
//       }
//     }
//   };
// };
