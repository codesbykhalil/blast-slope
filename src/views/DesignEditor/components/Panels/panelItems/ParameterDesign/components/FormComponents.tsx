import React from 'react';
import { styled } from 'baseui';

// 创建FormGroup组件，使标签和输入框在同一行显示
export const FormGroup = styled('div', {
  display: 'flex',
  alignItems: 'center',
  marginBottom: '14px',
  width: '100%',
  position: 'relative',
  flexWrap: 'nowrap', // 确保不换行
  gap: '12px', // 增加间距
  paddingLeft: '10px', // 整体左侧添加一点填充
});

// 创建FormLabel组件，固定宽度以保持对齐
export const FormLabel = styled('div', {
  color: '#111827',
  fontSize: '14px',
  fontWeight: 600,
  whiteSpace: 'nowrap',
  marginRight: '8px',
  width: '100px', // 固定宽度
  textAlign: 'left', // 左对齐
  paddingLeft: '8px', // 添加左侧填充
});

// 添加一个专门用于RadioGroup的FormGroup变体
export const RadioFormGroup = styled('div', {
  display: 'flex',
  flexDirection: 'row', // 水平布局
  alignItems: 'center',
  marginBottom: '14px',
  width: '100%',
  position: 'relative',
  gap: '12px', // 增加间距
  justifyContent: 'space-between', // 使标签和按钮分别靠左和靠右
  paddingLeft: '10px', // 整体左侧添加一点填充
});

// RadioLabel可以占用更多空间，不需要固定宽度
export const RadioLabel = styled('div', {
  color: '#111827',
  fontSize: '14px',
  fontWeight: 600,
  whiteSpace: 'nowrap',
  marginRight: '8px',
  width: 'auto', // 自适应宽度
  maxWidth: '45%', // 最大占用一半宽度，确保按钮有足够空间
  textAlign: 'left', // 靠左对齐文本
  paddingLeft: '8px', // 添加左侧填充，使其与FormLabel一致
}); 