import React, { useEffect, useState } from 'react'
import { styled } from 'baseui'
import { Button } from 'baseui/button'
import { Checkbox } from 'baseui/checkbox'
import { cloudFileApi } from '~/api/cloudFile'
import { useUserStore } from '~/store/userStore'
import { format } from 'date-fns'
import ServiceDetailsModal from './ServiceDetailsModal'

// 模拟数据
const mockProjects = [
  {
    id: "PRJ001",
    excavationType: "全断面",
    createdAt: "2024-01-15T10:30:00",
    updatedAt: "2024-01-16T15:45:00"
  },
  {
    id: "PRJ002",
    excavationType: "台阶法",
    createdAt: "2024-01-14T09:20:00",
    updatedAt: "2024-01-15T11:30:00"
  },
  {
    id: "PRJ003",
    excavationType: "中隔壁法",
    createdAt: "2024-01-13T14:15:00",
    updatedAt: "2024-01-14T16:20:00"
  }
]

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
})

const ModalContainer = styled('div', {
  width: '800px',
  maxHeight: '600px',
  background: '#ffffff',
  borderRadius: '12px',
  boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
  zIndex: 2001,
  transform: 'translateY(-20px)',
  opacity: 0,
  visibility: 'hidden',
  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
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

const TableContainer = styled('div', {
  padding: '16px 24px',
  maxHeight: '500px',
  overflowY: 'auto',
})

const Table = styled('table', {
  width: '100%',
  borderCollapse: 'collapse',
  textAlign: 'center', // 修改为居中对齐
})

const Th = styled('th', {
  padding: '12px 16px',
  color: '#374151',
  fontSize: '14px',
  fontWeight: 600,
  borderBottom: '2px solid #e5e7eb',
  cursor: 'pointer',
  userSelect: 'none',
  textAlign: 'center', // 修改为居中对齐
  ':hover': {
    color: '#2563eb',
  },
})

const Td = styled('td', {
  padding: '12px 16px',
  color: '#4b5563',
  fontSize: '14px',
  borderBottom: '1px solid #e5e7eb',
  textAlign: 'center',
})

const ActionButton = styled(Button, {
  fontSize: '14px',
  height: '28px',
  paddingTop: '4px',
  paddingBottom: '4px',
})

const DeleteButton = styled(ActionButton, {
  backgroundColor: '#ef4444',
  fontSize: '12px', 
  fontWeight: 600,
  height: '34px',
  ':hover': { 
    backgroundColor: '#dc2626',
  },
  ':disabled': {
    backgroundColor: '#e5e7eb',
    cursor: 'not-allowed',
  },
})
const DetailButton = styled(Button, {
  marginRight: '8px !important',
  fontSize: '12px !important',
  fontWeight: '600 !important',
  height: '28px !important',
  paddingTop: '4px !important',
  paddingBottom: '4px !important',
  backgroundColor: 'transparent !important',
  color: '#2855fc !important',
  border: 'none !important',
  ':hover': {
    backgroundColor: 'rgba(40, 85, 252, 0.1) !important',
    color: '#1e3fd1 !important',
  },
})

interface CloudFileModalProps {
  visible: boolean
  anchorRef: React.RefObject<HTMLElement>
  onClose: () => void
}

interface ProjectData {
  id: string
  excavationType: string
  createdAt: string
  updatedAt: string
}

const CloudFileModal: React.FC<CloudFileModalProps> = ({ visible, anchorRef, onClose }) => {
  const [projects, setProjects] = useState<ProjectData[]>([])
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [sortField, setSortField] = useState<'createdAt' | 'updatedAt'>('updatedAt')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [selectedProjectForDetails, setSelectedProjectForDetails] = useState<string | null>(null)
  const { userInfo } = useUserStore()

  useEffect(() => {
    if (visible) {
      loadProjects()
    }
  }, [visible])

  const loadProjects = async () => {
    try {
      // const response = await cloudFileApi.getAllData(userId)
      // setProjects(response.data)
      // 先用模拟数据
      setProjects(mockProjects)
    } catch (error) {
      console.error('加载云端文件失败:', error)
      setProjects([])
    }
  }

  const handleSort = (field: 'createdAt' | 'updatedAt') => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('desc')
    }
  }

  const sortedProjects = [...projects].sort((a, b) => {
    const dateA = new Date(a[sortField]).getTime()
    const dateB = new Date(b[sortField]).getTime()
    return sortDirection === 'asc' ? dateA - dateB : dateB - dateA
  })

  const handleCheckboxChange = (projectId: string) => {
    setSelectedProjects(prev => 
      prev.includes(projectId)
        ? prev.filter(id => id !== projectId)
        : [...prev, projectId]
    )
  }

  const handleImport = async (projectId: string) => {
    try {
      const response = await cloudProjectApi.getAllHole(projectId)
      // 在这处理导入云端文件的操作
      console.log('导入数据:', response.data)
    } catch (error) {
      console.error('导入数据失败:', error)
    }

  }

  const handleDelete = async (projectIds: string[]) => {
    // 在这处理删除功能
    console.log('Delete projects:', projectIds)
  }

  const handleViewDetails = (projectId: string) => {
    setSelectedProjectForDetails(projectId)
  }

  const handleOverlayClick = (e: React.MouseEvent) => {
    // 只有当没有显示详情弹窗时，才允许点击关闭云端文件弹窗
    if (!selectedProjectForDetails) {
      onClose()
    }
  }

  const modalStyle = {
    opacity: visible ? 1 : 0,
    visibility: visible ? 'visible' : 'hidden',
  }

  const containerStyle = {
    ...modalStyle,
    transform: visible ? 'translateY(0)' : 'translateY(-20px)',
  }

  return (
    <ModalOverlay onClick={handleOverlayClick} style={modalStyle}>
      <ModalContainer style={containerStyle} onClick={e => e.stopPropagation()}>
        <ModalHeader>
          <ModalTitle>云端文件</ModalTitle>
          <CloseButton 
            onClick={onClose}
            size="compact"
          >
            ✕
          </CloseButton>
        </ModalHeader>
        <TableContainer>
          <Table>
            <thead>
              <tr>
                <Th style={{ width: '40px' }}>
                  <Checkbox
                    checked={selectedProjects.length === projects.length}
                    isIndeterminate={selectedProjects.length > 0 && selectedProjects.length < projects.length}
                    onChange={() => {
                      if (selectedProjects.length === projects.length) {
                        setSelectedProjects([])
                      } else {
                        setSelectedProjects(projects.map(p => p.id))
                      }
                    }}
                  />
                </Th>
                <Th>工程ID</Th>
                <Th>开挖方式</Th>
                <Th onClick={() => handleSort('createdAt')}>
                  创建日期 {sortField === 'createdAt' && (sortDirection === 'asc' ? '↑' : '↓')}
                </Th>
                <Th onClick={() => handleSort('updatedAt')}>
                  修改日期 {sortField === 'updatedAt' && (sortDirection === 'asc' ? '↑' : '↓')}
                </Th>
                <Th>操作</Th>
              </tr>
            </thead>
            <tbody>
              {sortedProjects.map(project => (
                <tr key={project.id}>
                  <Td>
                    <Checkbox
                      checked={selectedProjects.includes(project.id)}
                      onChange={() => handleCheckboxChange(project.id)}
                    />
                  </Td>
                  <Td>{project.id}</Td>
                  <Td>{project.excavationType}</Td>
                  <Td>{format(new Date(project.createdAt), 'yyyy-MM-dd HH:mm:ss')}</Td>
                  <Td>{format(new Date(project.updatedAt), 'yyyy-MM-dd HH:mm:ss')}</Td>
                  <Td>
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                      <DetailButton
                        size="compact"
                        onClick={() => handleViewDetails(project.id)}
                      >
                        查看服务详情
                      </DetailButton>
                      <ActionButton
                        size="compact"
                        onClick={() => handleImport(project.id)}
                        overrides={{
                          BaseButton: {
                            style: {
                              backgroundColor: '#2855fc',
                              fontSize: '12px',
                              fontWeight: 600,
                              ':hover': { backgroundColor: '#1e3fd1' },
                            },
                          },
                        }}
                      >
                        导入
                      </ActionButton>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableContainer>
        <div style={{ padding: '16px 24px', borderTop: '1px solid #e5e7eb' }}>
          <DeleteButton
            onClick={() => handleDelete(selectedProjects)}
            disabled={selectedProjects.length === 0}
          >
            删除选中 {selectedProjects.length > 0 ? `(${selectedProjects.length})` : ''}
          </DeleteButton>
        </div>
      </ModalContainer>
      {selectedProjectForDetails && (
        <ServiceDetailsModal
          projectId={selectedProjectForDetails}
          onClose={() => setSelectedProjectForDetails(null)}
        />
      )}
    </ModalOverlay>

  )
}

export default CloudFileModal 
