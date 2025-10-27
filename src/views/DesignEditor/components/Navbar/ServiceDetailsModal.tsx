import React from 'react'
import { styled } from 'baseui'
import { Button } from 'baseui/button'
import { Line } from '@ant-design/plots'

const ModalOverlay = styled('div', {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2002, // 确保在CloudFileModal之上
})

const ModalContainer = styled('div', {
  width: '800px',
  maxHeight: '600px',
  background: '#ffffff',
  borderRadius: '12px',
  boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
  position: 'relative',
  zIndex: 2003,
})

const ModalHeader = styled('div', {
  padding: '16px 24px',
  borderBottom: '1px solid #e5e7eb',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
})

const ModalTitle = styled('h3', {
  margin: 0,
  color: '#111827',
  fontSize: '18px',
  fontWeight: 600,
})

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
})

const ContentContainer = styled('div', {
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
})

const Table = styled('table', {
  width: '100%',
  borderCollapse: 'collapse',
  textAlign: 'center',
})

const Th = styled('th', {
  padding: '12px 16px',
  color: '#374151',
  fontSize: '14px',
  fontWeight: 600,
  borderBottom: '2px solid #e5e7eb',
  textAlign: 'center',
})

const Td = styled('td', {
  padding: '12px 16px',
  color: '#4b5563',
  fontSize: '14px',
  borderBottom: '1px solid #e5e7eb',
  textAlign: 'center',
})

// 模拟数据
const mockServiceData = {
  projectId: 'PRJ001',
  details: [
    {
      id: 1,
      holeCount: 45,
      explosiveAmount: 120.5,
      detonatorCount: 45,
      excavationLength: 2.5,
      consumptionRate: 0.85,
      effect: 'good',
      date: '2024-01-15',
    },
    {
      id: 2,
      holeCount: 42,
      explosiveAmount: 115.2,
      detonatorCount: 42,
      excavationLength: 2.3,
      consumptionRate: 0.82,
      effect: 'medium',
      date: '2024-01-16',
    },
    {
      id: 3,
      holeCount: 48,
      explosiveAmount: 125.8,
      detonatorCount: 48,
      excavationLength: 2.6,
      consumptionRate: 0.88,
      effect: 'poor',
      date: '2024-01-17',
    },
  ]
}

const getEffectColor = (effect: string) => {
  switch (effect) {
    case 'good':
      return '#22c55e'
    case 'medium':
      return '#eab308'
    case 'poor':
      return '#ef4444'
    default:
      return '#4b5563'
  }
}

const getEffectText = (effect: string) => {
  switch (effect) {
    case 'good':
      return '好'
    case 'medium':
      return '中'
    case 'poor':
      return '差'
    default:
      return '-'
  }
}

interface ServiceDetailsModalProps {
  projectId: string
  onClose: () => void
}

const ServiceDetailsModal: React.FC<ServiceDetailsModalProps> = ({ projectId, onClose }) => {
  // 图表数据处理
  const chartData = mockServiceData.details.map(detail => ({
    date: detail.date,
    count: 1, // 每天记一次服务
  }))

  const config = {
    data: chartData,
    xField: 'date',
    yField: 'count',
    point: {
      size: 5,
      shape: 'diamond',
    },
    yAxis: {
      min: 0,
      title: {
        text: '服务次数',
      },
    },
    xAxis: {
      title: {
        text: '日期',
      },
    },
  }

  return (
    <ModalOverlay onClick={onClose}>
      <ModalContainer onClick={e => e.stopPropagation()}>
        <ModalHeader>
          <ModalTitle>服务详情 - {projectId}</ModalTitle>
          <CloseButton onClick={onClose}>✕</CloseButton>
        </ModalHeader>
        <ContentContainer>
          <Table>
            <thead>
              <tr>
                <Th>项目ID</Th>
                <Th>孔数量</Th>
                <Th>装药量(kg)</Th>
                <Th>雷管量</Th>
                <Th>开挖进尺(m)</Th>
                <Th>平均单耗</Th>
                <Th>爆破效果</Th>
              </tr>
            </thead>
            <tbody>
              {mockServiceData.details.map((detail) => (
                <tr key={detail.id}>
                  <Td>{projectId}</Td>
                  <Td>{detail.holeCount}</Td>
                  <Td>{detail.explosiveAmount}</Td>
                  <Td>{detail.detonatorCount}</Td>
                  <Td>{detail.excavationLength}</Td>
                  <Td>{detail.consumptionRate}</Td>
                  <Td style={{ color: getEffectColor(detail.effect) }}>
                    {getEffectText(detail.effect)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div style={{ height: '300px', marginTop: '20px' }}>
            <Line {...config} />
          </div>
        </ContentContainer>
      </ModalContainer>
    </ModalOverlay>
  )
}

export default ServiceDetailsModal 
