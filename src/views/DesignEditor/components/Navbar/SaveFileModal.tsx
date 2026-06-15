import React, { useState } from 'react';
import { styled } from 'baseui';
import { Button } from 'baseui/button';
import { Input } from 'baseui/input';
import { Radio, RadioGroup } from 'baseui/radio';
import { showGlobalMessage } from '~/components/GlobalMessage/messageBus';

const ModalOverlay = styled('div', {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.4)',
  zIndex: 2000,
  opacity: 0,
  visibility: 'hidden',
  transition: 'all 0.3s ease',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center'
});

const ModalContainer = styled('div', {
  width: '500px',
  maxHeight: '500px',
  background: '#ffffff',
  borderRadius: '12px',
  boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
  zIndex: 2001,
  transform: 'translateY(-20px)',
  opacity: 0,
  visibility: 'hidden',
  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
});

const ModalHeader = styled('div', {
  padding: '16px 24px',
  borderBottom: '1px solid #e5e7eb',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
});

const ModalTitle = styled('h3', {
  margin: 0,
  color: '#111827',
  fontSize: '18px',
  fontWeight: 600,
});

const CloseButton = styled(Button, {
  backgroundColor: 'transparent !important',
  color: '#6b7280 !important',
  padding: '8px !important',
  minWidth: 'auto !important',
  border: 'none !important',
  ':hover': {
    backgroundColor: 'rgba(0, 0, 0, 0.05) !important',
    color: '#374151 !important',
  },
});

const ContentContainer = styled('div', {
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
});

const FormGroup = styled('div', {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

const Label = styled('label', {
  fontSize: '14px',
  fontWeight: 600,
  color: '#374151',
});

const StyledInput = styled(Input, {
  fontSize: '14px',
});

const SliderContainer = styled('div', {
  position: 'relative',
  display: 'flex',
  backgroundColor: '#f3f4f6',
  borderRadius: '8px',
  padding: '4px',
  marginTop: '8px',
});

const SliderOption = styled('div', ({ $active }: { $active: boolean }) => ({
  flex: 1,
  padding: '12px 16px',
  textAlign: 'center',
  fontSize: '14px',
  fontWeight: 500,
  cursor: 'pointer',
  borderRadius: '6px',
  transition: 'all 0.2s ease',
  position: 'relative',
  zIndex: 2,
  color: $active ? '#ffffff' : '#6b7280',
}));

const SliderIndicator = styled('div', ({ $position }: { $position: number }) => ({
  position: 'absolute',
  top: '4px',
  left: '4px',
  width: 'calc(33.333% - 2.67px)',
  height: 'calc(100% - 8px)',
  backgroundColor: '#2855fc',
  borderRadius: '6px',
  transition: 'transform 0.2s ease',
  transform: `translateX(${$position * 100}%)`,
  zIndex: 1,
}));

const ButtonGroup = styled('div', {
  display: 'flex',
  gap: '12px',
  justifyContent: 'flex-end',
  paddingTop: '16px',
  borderTop: '1px solid #e5e7eb',
});

const CancelButton = styled(Button, {
  backgroundColor: 'transparent !important',
  color: '#6b7280 !important',
  border: '1px solid #d1d5db !important',
  fontSize: '12px !important',
  fontWeight: '600 !important',
  ':hover': {
    backgroundColor: 'rgba(0, 0, 0, 0.05) !important',
    color: '#374151 !important',
    borderColor: '#9ca3af !important',
  },
});

const ConfirmButton = styled(Button, {
  backgroundColor: '#2855fc !important',
  color: '#ffffff !important',
  border: 'none !important',
  fontSize: '12px !important',
  fontWeight: '600 !important',
  ':hover': {
    backgroundColor: '#1e3fd1 !important',
  },
  ':disabled': {
    backgroundColor: '#e5e7eb !important',
    color: '#9ca3af !important',
    cursor: 'not-allowed !important',
  },
  // 加载状态时的特殊样式 - 使用更高优先级
  '&[data-loading="true"]': {
    backgroundColor: '#2855fc !important',
    color: '#ffffff !important',
    opacity: '0.9 !important',
    cursor: 'not-allowed !important',
  },
  '&[data-loading="true"]:hover': {
    backgroundColor: '#2855fc !important',
    color: '#ffffff !important',
  },
  '&[data-loading="true"]:disabled': {
    backgroundColor: '#2855fc !important',
    color: '#ffffff !important',
  },
  // 针对 BaseUI 加载状态的特殊处理
  '&[aria-busy="true"]': {
    backgroundColor: '#2855fc !important',
    color: '#ffffff !important',
  },
  '&[aria-busy="true"]:hover': {
    backgroundColor: '#2855fc !important',
    color: '#ffffff !important',
  },
  '&[aria-busy="true"]:disabled': {
    backgroundColor: '#2855fc !important',
    color: '#ffffff !important',
  },
});

type SaveType = 'cloud' | 'local' | 'both';

interface SaveFileModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (fileName: string, saveType: SaveType) => void;
  defaultFileName?: string;
}

const SaveFileModal: React.FC<SaveFileModalProps> = ({
  visible,
  onClose,
  onConfirm,
  defaultFileName = ''
}) => {
  const [fileName, setFileName] = useState(defaultFileName);
  const [saveType, setSaveType] = useState<SaveType>('cloud');
  const [isLoading, setIsLoading] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);

  React.useEffect(() => {
    if (visible && defaultFileName) {
      setFileName(defaultFileName);
    }
  }, [visible, defaultFileName]);

  const checkProjectData = () => {
    try {
      const allProjectData = sessionStorage.getItem('AllProjectData');
      const projectId = sessionStorage.getItem('projectId');
      
      if (!allProjectData) {
        return false;
      }
      
      const parsedData = JSON.parse(allProjectData);
      
      // 检查是否有有效的项目数据和轮廓线数据
      if (!parsedData.SavedProjectMessage || !parsedData.OutlineTableData) {
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('检测项目数据失败:', error);
      return false;
    }
  };

  const handleConfirm = async () => {
    if (!fileName.trim()) {
      showGlobalMessage('error', '请输入文件名');
      return;
    }

    if (!checkProjectData()) {
      setShowWarningModal(true);
      return;
    }

    setIsLoading(true);
    try {
      await onConfirm(fileName.trim(), saveType);
      onClose();
      setFileName('');
      setSaveType('cloud');
    } catch (error) {
      console.error('保存失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isLoading && fileName.trim()) {
      handleConfirm();
    }
    if (e.key === 'Escape') {
      onClose();
    }
  };

  const modalStyle = {
    opacity: visible ? 1 : 0,
    visibility: visible ? 'visible' : 'hidden',
  } as React.CSSProperties;

  const containerStyle = {
    ...modalStyle,
    transform: visible ? 'translateY(0)' : 'translateY(-20px)',
  } as React.CSSProperties;

  const getButtonText = () => {
    if (isLoading) {
      switch (saveType) {
        case 'cloud': return '保存到云端中...';
        case 'local': return '保存到本地中...';
        case 'both': return '保存中...';
        default: return '保存中...';
      }
    }
    return '确认保存';
  };

  const getSliderPosition = (saveType: SaveType) => {
    switch (saveType) {
      case 'cloud': return 0;
      case 'local': return 1;
      case 'both': return 2;
      default: return 0;
    }
  };

  const handleWarningConfirm = () => {
    setShowWarningModal(false);
    onClose();
  };

  return (
    <>
      <ModalOverlay onClick={handleOverlayClick} style={modalStyle}>
        <ModalContainer style={containerStyle} onClick={e => e.stopPropagation()}>
          <ModalHeader>
            <ModalTitle>保存文件</ModalTitle>
            <CloseButton
              onClick={onClose}
              disabled={isLoading}
              size="compact"
            >
              ✕
            </CloseButton>
          </ModalHeader>
          
          <ContentContainer>
            <FormGroup>
              <Label>文件名</Label>
              <StyledInput
                value={fileName}
                onChange={(e) => setFileName(e.currentTarget.value)}
                placeholder="请输入文件名"
                autoFocus
                disabled={isLoading}
                onKeyDown={handleKeyPress}
                overrides={{
                  Root: {
                    style: {
                      borderColor: '#d1d5db',
                    },
                  },
                  Input: {
                    style: {
                      backgroundColor: '#ffffff',
                    },
                  },
                }}
              />
            </FormGroup>

            <FormGroup>
              <Label>保存位置</Label>
              <SliderContainer>
                <SliderIndicator $position={getSliderPosition(saveType)} />
                <SliderOption
                  $active={saveType === 'cloud'}
                  onClick={() => !isLoading && setSaveType('cloud')}
                >
                  云端
                </SliderOption>
                <SliderOption
                  $active={saveType === 'local'}
                  onClick={() => !isLoading && setSaveType('local')}
                >
                  本地
                </SliderOption>
                <SliderOption
                  $active={saveType === 'both'}
                  onClick={() => !isLoading && setSaveType('both')}
                >
                  同时保存
                </SliderOption>
              </SliderContainer>
            </FormGroup>

            <ButtonGroup>
              <CancelButton
                onClick={onClose}
                disabled={isLoading}
                size="compact"
              >
                取消
              </CancelButton>
              <ConfirmButton
                onClick={handleConfirm}
                isLoading={isLoading}
                disabled={!fileName.trim()}
                size="compact"
                data-loading={isLoading}
                overrides={{
                  BaseButton: {
                    style: ({ $theme, $isLoading, $disabled }) => ({
                      backgroundColor: $isLoading ? '#2855fc !important' : '#2855fc !important',
                      color: '#ffffff !important',
                      border: 'none !important',
                      fontSize: '12px !important',
                      fontWeight: '600 !important',
                      opacity: $isLoading ? 0.9 : 1,
                      ':hover': $isLoading ? {
                        backgroundColor: '#2855fc !important',
                        color: '#ffffff !important',
                      } : {
                        backgroundColor: '#1e3fd1 !important',
                      },
                      ':disabled': $isLoading ? {
                        backgroundColor: '#2855fc !important',
                        color: '#ffffff !important',
                        cursor: 'not-allowed',
                      } : {
                        backgroundColor: '#e5e7eb !important',
                        color: '#9ca3af !important',
                        cursor: 'not-allowed',
                      },
                    }),
                  },
                  LoadingSpinner: {
                    style: {
                      borderTopColor: '#ffffff',
                      borderRightColor: 'transparent',
                      borderBottomColor: 'transparent',
                      borderLeftColor: 'transparent',
                    }
                  }
                }}
              >
                {getButtonText()}
              </ConfirmButton>
            </ButtonGroup>
          </ContentContainer>
        </ModalContainer>
      </ModalOverlay>

      {/* 警告弹窗 */}
      <WarningModalOverlay 
        onClick={() => setShowWarningModal(false)}
        style={{
          opacity: showWarningModal ? 1 : 0,
          visibility: showWarningModal ? 'visible' : 'hidden',
        }}
      >
        <WarningModalContainer
          style={{
            opacity: showWarningModal ? 1 : 0,
            visibility: showWarningModal ? 'visible' : 'hidden',
            transform: showWarningModal ? 'translateY(0)' : 'translateY(-20px)',
          }}
          onClick={e => e.stopPropagation()}
        >
          <WarningModalHeader>
            <WarningTitle>
              注意：未发现项目数据⚠️
            </WarningTitle>
          </WarningModalHeader>
          <WarningModalBody>
            <WarningText>
              请先按顺序输入数据并到<strong>开挖轮廓线</strong>页面中点击<strong>"保存工程信息并绘制轮廓线"</strong>按钮保存项目数据，然后再进行文件保存操作。
            </WarningText>
          </WarningModalBody>
          <WarningModalFooter>
            <WarningButton
              onClick={handleWarningConfirm}
              size="compact"
            >
              我知道了
            </WarningButton>
          </WarningModalFooter>
        </WarningModalContainer>
      </WarningModalOverlay>
    </>
  );
};

const WarningModalOverlay = styled('div', {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  zIndex: 2002, // 确保在保存弹窗之上
  opacity: 0,
  visibility: 'hidden',
  transition: 'all 0.3s ease',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center'
});

const WarningModalContainer = styled('div', {
  width: '480px',
  background: '#ffffff',
  borderRadius: '12px',
  boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
  zIndex: 2003,
  transform: 'translateY(-20px)',
  opacity: 0,
  visibility: 'hidden',
  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
});

const WarningModalHeader = styled('div', {
  padding: '16px 24px',
  borderBottom: '1px solid #e5e7eb',
});

const WarningModalBody = styled('div', {
  padding: '24px',
});

const WarningModalFooter = styled('div', {
  padding: '16px 24px',
  borderTop: '1px solid #e5e7eb',
  display: 'flex',
  justifyContent: 'flex-end',
});

const WarningTitle = styled('h3', {
  margin: 0,
  color: '#dc2626',
  fontSize: '18px',
  fontWeight: 600,
});

const WarningText = styled('p', {
  margin: 0,
  color: '#374151',
  fontSize: '16px',
  lineHeight: '1.5',
});

const WarningButton = styled(Button, {
  backgroundColor: '#2855fc !important',
  color: '#ffffff !important',
  border: 'none !important',
  fontSize: '12px !important',
  fontWeight: '600 !important',
  ':hover': {
    backgroundColor: '#1e3fd1 !important',
  },
});

export default SaveFileModal;
