import { TableOverrides } from '../types';
import { InputProps } from 'baseui/input';

// 防止滚轮改变输入值
export const preventWheelChange = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

// 获取带单位的输入覆盖样式
export const getInputWithUnitOverrides = (): any => {
  return {
    Root: {
      style: {
        maxWidth: '247px',
        minWidth: '170px', 
        backgroundColor: '#ffffff', // 默认白色背景
        borderRadius: '4px',
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
        transition: 'all 0.3s ease',
        border: '1px solid #e2e8f0', // 淡灰色边框
        // @ts-ignore
        ':hover': {
          backgroundColor: '#f5f5f5', // 悬浮时背景为淡灰色
          boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
          borderColor: '#cbd5e0',
        },
        // @ts-ignore
        ':focus-within': {
          boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
          border: '1px solid #63b3ed', // 聚焦时边框为淡蓝色
        }
      }
    },
    Input: {
      style: {
        backgroundColor: 'transparent', // 透明背景，继承Root的背景色
        color: '#242424',
        padding: '.15rem .5rem',
        minHeight: '40px',
        borderRadius: '4px 0 0 4px',
        outline: 'none',
        border: 'none',
        lineHeight: '1.15',
        transition: 'all 0.3s ease',
        textAlign: 'center', // 添加文本居中
      },
      props: {
        onWheel: preventWheelChange
      }
    },
    InputContainer: {
      style: {
        backgroundColor: 'transparent', // 透明背景，继承Root的背景色
        borderRadius: '4px 0 0 4px',
        transition: 'all 0.3s ease',
        border: 'none',
      }
    },
    EndEnhancer: {
      style: {
        backgroundColor: 'transparent', // 透明背景，继承Root的背景色
        paddingRight: '12px',
        paddingLeft: '8px',
        color: '#242424',
        border: 'none',
        borderLeft: 'none',
        borderRadius: '0 4px 4px 0',
        transition: 'all 0.3s ease',
        minHeight: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center', // 添加单位文本居中
      }
    }
  };
};

// 获取坐标输入覆盖样式
export const getCoordInputOverrides = (): any => {
  return {
    Root: {
      style: {
        maxWidth: '70px',
        minWidth: '50px',
        backgroundColor: '#ffffff',
        borderRadius: '4px',
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
        transition: 'all 0.3s ease',
        overflow: 'hidden',
        // 默认状态下也确保子元素样式一致
        '& div[data-baseweb="end-enhancer"]:after': {
          backgroundColor: '#f3f4f6',
        },
        // @ts-ignore
        ':hover': {
          backgroundColor: '#f5f5f5',
          boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
        },
        // @ts-ignore
        ':focus-within': {
          boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
          border: '1px solid #63b3ed',
        }
      }
    },
    Input: {
      style: {
        backgroundColor: '#f3f4f6',
        color: '#242424',
        padding: '.15rem .5rem',
        minHeight: '35px',
        borderRadius: '4px',
        outline: 'none',
        border: 'none',
        lineHeight: '1.15',
        textAlign: 'center',
        transition: 'all 0.3s ease',
        // 移除独立的悬停和聚焦样式，由Root控制
        // @ts-ignore
        ':hover': {
          backgroundColor: '#f3f4f6', // 保持一致的背景色
        },
        // @ts-ignore
        ':focus': {
          backgroundColor: '#f3f4f6', // 保持一致的背景色
        }
      },
      props: {
        onWheel: preventWheelChange
      }
    },
    InputContainer: {
      style: {
        backgroundColor: '#f3f4f6',
        borderRadius: '4px 0 0 4px',
        transition: 'all 0.3s ease',
        border: 'none',
        // 移除独立的悬停样式，由Root控制
        // @ts-ignore
        ':hover': {
          backgroundColor: '#f3f4f6', // 保持一致的背景色
        }
      }
    },
    EndEnhancer: {
      style: {
        backgroundColor: '#f3f4f6',
        paddingRight: '20px', // 不要太大，避免挤压单位文本
        paddingLeft: '8px',
        color: '#242424',
        border: 'none',
        borderLeft: 'none',
        borderRadius: '0 4px 4px 0',
        transition: 'all 0.3s ease',
        minHeight: '35px',
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        margin: 0,
        boxSizing: 'border-box',
        // 使用伪元素添加额外的背景覆盖
        position: 'relative',
        ':after': {
          content: '""',
          position: 'absolute',
          backgroundColor: '#f3f4f6',
          top: '-5px',
          right: '-40px', // 延伸到视野之外
          bottom: '-5px',
          width: '100px', // 超大宽度确保完全覆盖
          zIndex: -1,
        }
      },
      props: {
        before: '$'
      }
    },
    TableHeadCell: {
      style: {
        backgroundColor: 'transparent',
        color: '#242424',
        padding: '.15rem .5rem',
        minHeight: '35px',
        borderRadius: '4px',
        outline: 'none',
        border: 'none',
        lineHeight: '1.15',
        textAlign: 'center',
        transition: 'all 0.3s ease',
      }
    },
    TableBodyCell: {
      style: {
        backgroundColor: 'transparent',
        borderRadius: '4px',
        transition: 'all 0.3s ease',
        border: 'none',
      }
    }
  };
};
