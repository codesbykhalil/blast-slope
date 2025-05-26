import React, { useState, useEffect } from 'react';
import { 
  useHoleDataStore,
  useSurroundingStore, 
  useAuxiliaryStore 
} from '../store';
import { Button, KIND, SIZE } from 'baseui/button';
import { styled } from 'baseui';
import { FormGroup, FormLabel } from '../styles/formStyles';
// 导入surroundingHoles API
import surroundingHolesApi from '../api/surroundingHoles';

// 定义样式
const TableWrapper = styled('div', {
  marginTop: '20px',
  overflow: 'auto',
  maxHeight: '400px',
  width: '100%',
  backgroundColor: 'white',
  fontSize: '12px'
});

const ParameterTableWrapper = styled('div', {
  marginTop: '20px',
  marginBottom: '20px',
  width: '100%',
  backgroundColor: 'white',
  fontSize: '12px',
  border: '1px solid #ddd',
  borderRadius: '4px',
  overflow: 'hidden'
});

const ParameterTableRow = styled('div', {
  display: 'flex',
  borderBottom: '1px solid #ddd',
  ':last-child': {
    borderBottom: 'none'
  }
});

const ParameterTableCell = styled('div', {
  padding: '12px',
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#f8f8fb',
  borderRight: '1px solid #ddd',
  fontWeight: 'bold'
});

const ParameterTableValueCell = styled('div', {
  padding: '12px',
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#111827'
});

const LayoutButtonStyle = {
  background: '#2D3748',
  color: 'white',
  borderRadius: '4px',
  padding: '10px 16px',
  cursor: 'pointer',
  border: 'none',
  transition: 'all 0.3s ease',
  marginBottom: '16px',
  fontSize: '14px',
  width: '100%'
};

const BottomButtonsContainer = styled('div', {
  marginTop: '16px',
  display: 'flex',
  justifyContent: 'space-between'
});

const GreenButton = styled('button', {
  padding: '8px 16px',
  backgroundColor: '#4CAF50',
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  cursor: 'pointer',
  fontSize: '14px',
  ':hover': {
    backgroundColor: '#3d8b40'
  }
});

const RedButton = styled('button', {
  padding: '8px 16px',
  backgroundColor: '#ff4d4f',
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  cursor: 'pointer',
  fontSize: '14px',
  ':hover': {
    backgroundColor: '#d9363e'
  }
});

// 参数表格组件
const ParametersTable: React.FC = () => {
  const { surHoleSpacing, blastThick } = useSurroundingStore();
  const { ratioRow, ratioSpacing } = useAuxiliaryStore();

  return (
    <TableWrapper>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "30%" }}>参数类型</th>
            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "40%" }}>参数名称</th>
            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "30%" }}>参数值</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", backgroundColor: "#f8f8fb" }} rowSpan={2}>周边孔数据</td>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", backgroundColor: "#f8f8fb" }}>孔距</td>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{surHoleSpacing || '-'}</td>
          </tr>
          <tr>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", backgroundColor: "#f8f8fb" }}>光爆层厚度</td>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{blastThick || '-'}</td>
          </tr>
          <tr>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", backgroundColor: "#f8f8fb" }} rowSpan={2}>排距孔数据</td>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", backgroundColor: "#f8f8fb" }}>排距系数</td>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{ratioRow || '-'}</td>
          </tr>
          <tr>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", backgroundColor: "#f8f8fb" }}>孔距系数</td>
            <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{ratioSpacing || '-'}</td>
          </tr>
        </tbody>
      </table>
    </TableWrapper>
  );
};

// 炮孔布置组件
const HoleSection: React.FC = () => {
  // 添加加载状态
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    holeData,
    showTable,
    addHole,
    updateHole,
    deleteHole,
    clearHoles,
    setShowTable
  } = useHoleDataStore();

  // 获取surroundingStore的更新方法
  const { updateSurrounding, updateMultipleSurroundingFields } = useSurroundingStore();

  // 检查并显示当前的projectId
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  
  // 组件挂载和更新时检查projectId
  useEffect(() => {
    const checkProjectId = () => {
      // 首先检查sessionStorage
      let id = sessionStorage.getItem('projectId');
      
      // 如果在sessionStorage中找不到，尝试从localStorage获取
      if (!id || id === 'undefined' || id === 'null') {
        id = localStorage.getItem('projectId');
        if (id && id !== 'undefined' && id !== 'null') {
          console.log('从localStorage找到项目ID:', id);
          // 将它保存回sessionStorage
          try {
            sessionStorage.setItem('projectId', id);
          } catch (err: any) {
            console.error('同步项目ID到sessionStorage失败:', err);
          }
        }
      }
      
      setCurrentProjectId(id);
    };
    
    // 初始检查
    checkProjectId();
    
    // 设置定期检查
    const interval = setInterval(checkProjectId, 2000);
    
    return () => clearInterval(interval);
  }, []);

  // 组件加载时确保表格显示
  React.useEffect(() => {
    setShowTable(true);
  }, [setShowTable]);

  // 获取项目ID的辅助函数
  const getProjectId = () => {
    // 首先从sessionStorage获取
    let projectId = sessionStorage.getItem('projectId');
    
    // 如果没有找到或无效，从localStorage获取
    if (!projectId || projectId === 'undefined' || projectId === 'null') {
      projectId = localStorage.getItem('projectId');
    }
    
    return projectId;
  };

  // 显示成功消息的辅助函数
  const showSuccessMessage = (message: string) => {
    setSuccessMessage(message);
    // 3秒后自动清除消息
    setTimeout(() => {
      setSuccessMessage(null);
    }, 3000);
  };

  // 按钮点击处理函数
  const handleAutoArrangeHoles = async () => {
    // 设置加载状态
    setIsLoading(true);
    setSuccessMessage(null);

    // 使用辅助函数获取项目ID
    const projectId = getProjectId();
    
    if (!projectId || projectId === 'undefined' || projectId === 'null') {
      // 如果不存在项目ID或者是无效值，提示用户先保存工况信息
      alert('请先保存工况信息以生成项目ID');
      setIsLoading(false);
      return;
    }
    
    try {
      // 准备请求数据，这里需要根据实际需要传递的数据结构进行调整
      const requestData = {
        projectId: projectId,
        // 可能需要的其他数据
      };
      
      // 调用surroundingHoles API的arrayRow方法获取周边孔参数
      const response = await surroundingHolesApi.arrayRow(requestData);
      
      // 检查响应
      if (response && response.data) {
        // 从响应中获取surHoleSpacing和blastThick
        const { surHoleSpacing, blastThick } = response.data;
        
        // 使用updateMultipleSurroundingFields方法一次性更新多个字段
        updateMultipleSurroundingFields({
          surHoleSpacing: String(surHoleSpacing),
          blastThick: String(blastThick)
        });
        
        console.log("成功获取周边孔参数:", { surHoleSpacing, blastThick });
        
        // 准备第二个请求的数据，用于获取布置的炮孔坐标
        const tableData = {
          projectId: projectId,
          surHoleSpacing: surHoleSpacing,
          blastThick: blastThick,
          // 其他可能需要的参数
        };
        
        // 调用getSurrounding方法获取炮孔布置数据
        const holeResponse = await surroundingHolesApi.getSurrounding(tableData);
        
        if (holeResponse && holeResponse.data && Array.isArray(holeResponse.data)) {
          // 清空现有炮孔数据
          clearHoles();
          
          // 将API返回的炮孔数据添加到store中
          holeResponse.data.forEach(hole => {
            addHole({
              x1: hole.x1,
              y1: hole.y1,
              x2: hole.x2,
              y2: hole.y2
            });
          });
          
          // 显示炮孔表格
          setShowTable(true);
          
          console.log("成功布置炮孔，共布置", holeResponse.data.length, "个炮孔");
          showSuccessMessage(`成功布置${holeResponse.data.length}个炮孔`);
        } else {
          console.error("获取炮孔布置数据失败");
          alert("布置炮孔失败，请检查数据");
        }
      } else {
        console.error("API请求成功但数据格式不正确");
        alert("获取周边孔参数失败，请检查数据格式");
      }
    } catch (error) {
      console.error("调用API失败:", error);
      alert("布置炮孔失败，请稍后重试");
    } finally {
      // 无论成功失败都重置加载状态
      setIsLoading(false);
    }
  };

  const handleRearrangeHoles = async () => {
    // 设置加载状态
    setIsLoading(true);
    setSuccessMessage(null);

    // 使用辅助函数获取项目ID
    const projectId = getProjectId();
    
    if (!projectId || projectId === 'undefined' || projectId === 'null') {
      // 如果不存在项目ID或者是无效值，提示用户先保存工况信息
      alert('请先保存工况信息以生成项目ID');
      setIsLoading(false);
      return;
    }
    
    // 检查是否已经有周边孔参数
    const { surHoleSpacing, blastThick } = useSurroundingStore.getState();
    
    // 如果参数不存在，提示用户先使用一键布置功能
    if (!surHoleSpacing || !blastThick) {
      alert('请先使用"一键布置炮孔"功能获取周边孔参数');
      setIsLoading(false);
      return;
    }
    
    try {
      // 准备请求数据
      const tableData = {
        projectId: projectId,
        surHoleSpacing: surHoleSpacing,
        blastThick: blastThick,
        // 可能需要额外的参数来表明这是重新布置
        isRearrange: true
      };
      
      // 调用getSurrounding方法获取新的炮孔布置
      const response = await surroundingHolesApi.getSurrounding(tableData);
      
      if (response && response.data && Array.isArray(response.data)) {
        // 确认是否要清空现有炮孔
        let wasCleared = false;
        if (holeData.length > 0) {
          if (confirm('是否清空现有炮孔并重新布置？点击"取消"将在现有炮孔基础上添加新布置。')) {
            clearHoles();
            wasCleared = true;
          }
        }
        
        // 将API返回的炮孔数据添加到store中
        response.data.forEach(hole => {
          addHole({
            x1: hole.x1,
            y1: hole.y1,
            x2: hole.x2,
            y2: hole.y2
          });
        });
        
        // 显示炮孔表格
        setShowTable(true);
        
        console.log("成功重新布置炮孔，共布置", response.data.length, "个炮孔");
        
        // 显示成功消息
        if (wasCleared) {
          showSuccessMessage(`已清空原炮孔并布置${response.data.length}个新炮孔`);
        } else {
          showSuccessMessage(`已添加${response.data.length}个新炮孔`);
        }
      } else {
        console.error("重新布置炮孔数据失败");
        alert("重新布置炮孔失败，请检查数据");
      }
    } catch (error) {
      console.error("调用重新布置API失败:", error);
      alert("重新布置炮孔失败，请稍后重试");
    } finally {
      // 无论成功失败都重置加载状态
      setIsLoading(false);
    }
  };

  // 渲染坐标表格
  const renderCoordinatesTable = () => {
    return (
      <>
        <TableWrapper>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>序号</th>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔口坐标</th>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔底坐标</th>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>操作</th>
              </tr>
              <tr>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x1</th>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y1</th>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x2</th>
                <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y2</th>
              </tr>
            </thead>
            <tbody>
              {holeData.map((hole, index) => (
                <tr key={hole.id}>
                  <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{index + 1}</td>
                  <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
                    <input
                      type="number"
                      value={hole.x1}
                      onChange={(e) => updateHole(hole.id, 'x1', Number(e.target.value))}
                      style={{ 
                        width: "100%", 
                        textAlign: "center", 
                        border: "none", 
                        outline: "none",
                        padding: "12px 0",
                        backgroundColor: "transparent",
                        color: "#111827",
                        caretColor: "#2D3748"
                      }}
                    />
                  </td>
                  <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
                    <input
                      type="number"
                      value={hole.y1}
                      onChange={(e) => updateHole(hole.id, 'y1', Number(e.target.value))}
                      style={{ 
                        width: "100%", 
                        textAlign: "center", 
                        border: "none", 
                        outline: "none",
                        padding: "12px 0",
                        backgroundColor: "transparent",
                        color: "#111827",
                        caretColor: "#2D3748"
                      }}
                    />
                  </td>
                  <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
                    <input
                      type="number"
                      value={hole.x2}
                      onChange={(e) => updateHole(hole.id, 'x2', Number(e.target.value))}
                      style={{ 
                        width: "100%", 
                        textAlign: "center", 
                        border: "none", 
                        outline: "none",
                        padding: "12px 0",
                        backgroundColor: "transparent",
                        color: "#111827",
                        caretColor: "#2D3748"
                      }}
                    />
                  </td>
                  <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
                    <input
                      type="number"
                      value={hole.y2}
                      onChange={(e) => updateHole(hole.id, 'y2', Number(e.target.value))}
                      style={{ 
                        width: "100%", 
                        textAlign: "center", 
                        border: "none", 
                        outline: "none",
                        padding: "12px 0",
                        backgroundColor: "transparent",
                        color: "#111827",
                        caretColor: "#2D3748"
                      }}
                    />
                  </td>
                  <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>
                    <Button
                      onClick={() => deleteHole(hole.id)}
                      size={SIZE.compact}
                      kind={KIND.secondary}
                      overrides={{
                        Root: {
                          style: {
                            backgroundColor: '#8db6c8',
                            color: '#ffffff',
                            ':hover': {
                              backgroundColor: '#7aa2b3'
                            }
                          }
                        }
                      }}
                    >
                      删除
                    </Button>
                  </td>
                </tr>
              ))}
              {/* 操作按钮作为表格的一部分 */}
              <tr>
                <td colSpan={6} style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <button
                      onClick={() => addHole()}
                      style={{
                        padding: "8px 16px",
                        backgroundColor: "#c1d7b2",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px"
                      }}
                      onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#a8c193";
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#c1d7b2";
                      }}
                    >
                      添加炮孔
                    </button>
                    <button
                      onClick={clearHoles}
                      style={{
                        padding: "8px 16px",
                        backgroundColor: "#8db6c8",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px"
                      }}
                      onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#7aa2b3";
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#8db6c8";
                      }}
                    >
                      清空炮孔
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </TableWrapper>
      </>
    );
  };

  return (
    <div style={{ marginBottom: '16px' }}>
      {/* 顶部操作按钮 */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
        <button
          onClick={handleAutoArrangeHoles}
          disabled={isLoading}
          style={{
            padding: "8px 16px",
            backgroundColor: isLoading ? "#a8c193" : "#c1d7b2",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: isLoading ? "not-allowed" : "pointer",
            fontSize: "14px",
            flex: 1,
            position: "relative"
          }}
          onMouseOver={(e) => {
            if (!isLoading) e.currentTarget.style.backgroundColor = "#a8c193";
          }}
          onMouseOut={(e) => {
            if (!isLoading) e.currentTarget.style.backgroundColor = "#c1d7b2";
          }}
        >
          {isLoading ? "布置中..." : "一键布置炮孔"}
        </button>
        <button
          onClick={handleRearrangeHoles}
          disabled={isLoading}
          style={{
            padding: "8px 16px",
            backgroundColor: isLoading ? "#7aa2b3" : "#8db6c8",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: isLoading ? "not-allowed" : "pointer",
            fontSize: "14px",
            flex: 1
          }}
          onMouseOver={(e) => {
            if (!isLoading) e.currentTarget.style.backgroundColor = "#7aa2b3";
          }}
          onMouseOut={(e) => {
            if (!isLoading) e.currentTarget.style.backgroundColor = "#8db6c8";
          }}
        >
          {isLoading ? "布置中..." : "重新布置炮孔"}
        </button>
      </div>

      {/* 成功消息提示 */}
      {successMessage && (
        <div style={{
          backgroundColor: "rgba(16, 185, 129, 0.1)",
          border: "1px solid rgba(16, 185, 129, 0.3)",
          borderRadius: "4px",
          padding: "10px",
          marginBottom: "16px",
          color: "rgb(16, 185, 129)",
          textAlign: "center",
          fontSize: "14px",
          animation: "fadeIn 0.3s ease-in-out"
        }}>
          <span style={{ marginRight: "8px" }}>✓</span>
          {successMessage}
        </div>
      )}

      {/* 参数表格显示 */}
      <ParametersTable />

      {renderCoordinatesTable()} 
    </div>
  );
};

export default HoleSection;

