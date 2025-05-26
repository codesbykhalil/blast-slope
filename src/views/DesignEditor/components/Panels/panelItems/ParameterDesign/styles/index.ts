import { CSSProperties } from 'react';

// 样式类型定义
export interface StyleObject {
  [key: string]: {
    style: {
      [key: string]: any;
    };
  } | {
    [key: string]: any;
  };
}

export interface ButtonStyles {
  [key: string]: CSSProperties;
}

// 统一的样式对象
const styles = {
  button: {
    primary: {
      background: '#4a70ff',
      border: 'none',
      color: '#fff',
      padding: '12px 24px',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '16px',
      width: '100%',
      marginBottom: '16px'
    }
  },
  input: {
    Root: {
      style: {
        maxWidth: '200px', // 缩短输入框宽度
        minWidth: '150px', 
        backgroundColor: '#ffffff',
        borderRadius: '4px',
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
        transition: 'all 0.3s ease',
        border: '1px solid #e2e8f0',  // Add consistent border to the Root
        ':hover': {
          backgroundColor: '#f5f5f5',
          boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
          borderColor: '#cbd5e0',
        },
        ':focus-within': {
          boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
          border: '1px solid #63b3ed',
        }
      }
    },
    Input: {
      style: {
        backgroundColor: 'transparent',
        color: '#242424',
        padding: '.15rem .5rem',
        minHeight: '40px',
        borderRadius: '4px 0 0 4px', // Only round the left corners
        outline: 'none',
        border: 'none',
        lineHeight: '1.15',
        transition: 'all 0.3s ease',
        ':hover': {
          backgroundColor: '#f5f5f5',
        },
        ':focus': {
          backgroundColor: '#ffffff',
        }
      }
    },
    InputContainer: {
      style: {
        backgroundColor: 'transparent',
        borderRadius: '4px',
        transition: 'all 0.3s ease',
        border: 'none',  // Remove the border to eliminate division
        ':hover': {
          borderColor: 'transparent',
        }
      }
    },
    EndEnhancer: {
      style: {
        backgroundColor: 'transparent',
        paddingRight: '12px',
        color: '#242424',
        border: 'none',
        borderRadius: '0 4px 4px 0',
        transition: 'all 0.3s ease',
        borderLeft: 'none',  // Ensure no left border
      }
    },
    Before: {
      style: {
        backgroundColor: 'transparent',
        transition: 'all 0.3s ease',
      }
    },
    After: {
      style: {
        backgroundColor: 'transparent',
        transition: 'all 0.3s ease',
      }
    }
  },
  inputWithUnit: {
    Root: {
      style: {
        maxWidth: '200px',
        minWidth: '150px', 
        backgroundColor: '#ffffff',
        borderRadius: '4px',
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
        transition: 'all 0.3s ease',
        border: '1px solid #e2e8f0',  // 淡灰色边框
        ':hover': {
          backgroundColor: '#f5f5f5', // 悬浮时背景为淡灰色
          boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
          borderColor: '#cbd5e0',
        },
        ':focus-within': {
          boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
          border: '1px solid #63b3ed', // 聚焦时边框为淡蓝色
        }
      }
    },
    Input: {
      style: {
        backgroundColor: 'transparent', // 使用透明背景，让Root的背景色显示出来
        color: '#242424',
        padding: '.15rem .5rem',
        minHeight: '40px',
        borderRadius: '4px 0 0 4px', 
        outline: 'none',
        border: 'none',
        lineHeight: '1.15',
        transition: 'all 0.3s ease',
      }
    },
    InputContainer: {
      style: {
        backgroundColor: 'transparent',
        borderRadius: '4px 0 0 4px',
        transition: 'all 0.3s ease',
        border: 'none',
      }
    },
    EndEnhancer: {
      style: {
        backgroundColor: 'transparent', // 使用透明背景，让Root的背景色显示出来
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
      }
    }
  },
  coordInput: {
    Root: {
      style: {
        maxWidth: '70px', // 缩短坐标输入框宽度
        minWidth: '50px',
        backgroundColor: '#ffffff',
        borderRadius: '4px',
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.05)',
        transition: 'all 0.3s ease',
        ':hover': {
          backgroundColor: '#f5f5f5',
          boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.1)',
        },
        ':focus-within': {
          boxShadow: '0 0 0 2px rgba(99, 179, 237, 0.4)',
          border: '1px solid #63b3ed',
        }
      }
    },
    Input: {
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
        ':hover': {
          backgroundColor: '#f5f5f5',
        },
        ':focus': {
          backgroundColor: '#ffffff',
        }
      }
    },
    InputContainer: {
      style: {
        backgroundColor: 'transparent',
        border: '1px solid #e2e8f0',
        borderRadius: '4px',
        transition: 'all 0.3s ease',
        ':hover': {
          borderColor: '#cbd5e0',
        }
      }
    },
    EndEnhancer: {
      style: {
        backgroundColor: 'transparent',
        padding: '0',
        color: '#242424',
        border: 'none',
        borderRadius: '0',
        transition: 'none',
      }
    },
    StartEnhancer: {
      style: {
        backgroundColor: 'transparent',
        padding: '0',
        color: '#242424',
        border: 'none',
        borderRadius: '0',
        transition: 'none',
      }
    }
  },
  table: {
    main: {
      width: '100%',
      borderCollapse: 'collapse',
      color: '#111827',
      border: '1px solid #E5E7EB'
    }
  },
  radio: {
    Root: {
      style: {
        marginRight: '24px',
        position: 'relative',
        ':checked + div': {
          fontWeight: 600, // 选中时标签加粗
        }
      }
    },
    Label: {
      style: {
        color: '#111827',
        fontSize: '14px',
        paddingLeft: '4px', // 减少标签与按钮的间距
      }
    },
    RadioMarkOuter: {
      style: {
        width: '16px', // 外圈尺寸
        height: '16px', // 外圈尺寸
        borderWidth: '1.5px', // 边框
        borderColor: '#9ca3af', // 未选中的灰色边框
        transition: 'all 0.2s ease',
        boxSizing: 'border-box',
        ':hover': {
          borderColor: '#4B5563', // 悬停时变深
          backgroundColor: '#f3f4f6' // 悬停时的背景色
        }
      }
    },
    RadioMarkInnerCheck: {
      style: {
        width: '9px', // 内圈尺寸
        height: '9px', // 内圈尺寸
        backgroundColor: '#2563eb', // 明亮的蓝色
        transition: 'all 0.2s ease',
        borderRadius: '50%',
        boxShadow: '0 0 2px #2563eb', // 添加发光效果
      }
    },
    RadioMarkInner: {
      style: {
        width: '9px', // 内圈尺寸
        height: '9px', // 内圈尺寸
        backgroundColor: '#2563eb', // 明亮的蓝色
        transition: 'all 0.2s ease',
        borderRadius: '50%',
        boxShadow: '0 0 2px #2563eb', // 添加发光效果
      }
    }
  }
};

// 导出单个样式类别，方便按需导入
export const buttonStyles = styles.button;
export const inputStyles = styles.input;
export const inputWithUnitStyles = styles.inputWithUnit;
export const coordInputStyles = styles.coordInput;
export const tableStyles = styles.table;
export const radioStyles = styles.radio;

// 默认导出整个样式对象
export default styles;
