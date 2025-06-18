import React, { useState } from "react";
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import useTableDataStore from "~/store/tableDataStore";
import Scrollable from "~/components/Scrollable";
import eventBus from "~/utils/eventBus";
import apiService from '../../../../../services/api';
import useBlastHoleStore from '~/store/blastHoleStore';
import { ApiResponseItem } from '../../../../../interfaces/common';

// 定义接口返回数据结构
interface ApiResponse {
  status: string;
  holes: ApiResponseItem[];
}

const TableComponent = () => {
  const [responseData, setResponseData] = useState<ApiResponseItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setBlastHoles = useBlastHoleStore(state => state.setBlastHoles);
  const [formData, setFormData] = useState({
    width: 80,
    thickness: 40,
    height: 24,
    slope_angle: 30
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: Number(value) }));
  };

  const testAPI = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('http://localhost:7000/compute_blast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          width: Number(formData.width),
          thickness: Number(formData.thickness),
          height: Number(formData.height),
          slope_angle: Number(formData.slope_angle)
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const apiResponse: ApiResponse = await response.json();
      const holes = apiResponse.holes || [];
      setResponseData(holes);
      
      // 将数据转换为 BlastHole 格式并更新 store
      const blastHoles = holes.map((hole, index) => ({
        id: index + 1,
        x1: hole.x,
        y1: hole.y,
        z1: hole.z,
        x2: hole.x,
        y2: hole.y,
        z2: hole.z + formData.height, // 使用输入的高度作为炮孔深度
        holeType: 'blast'
      }));
      setBlastHoles(blastHoles);
      
      console.log('API response data:', apiResponse.holes);
      alert('数据提交成功！');
    } catch (error) {
      console.error('API request failed:', error);
      setError(error instanceof Error ? error.message : '未知错误');
      alert('提交失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '15px' }}>
        <label style={{ display: 'block', marginBottom: '5px' }}>宽度:</label>
        <input
          type="number"
          name="width"
          value={formData.width}
          onChange={handleChange}
          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
        />
      </div>
      <div style={{ marginBottom: '15px' }}>
        <label style={{ display: 'block', marginBottom: '5px' }}>厚度:</label>
        <input
          type="number"
          name="thickness"
          value={formData.thickness}
          onChange={handleChange}
          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
        />
      </div>
      <div style={{ marginBottom: '15px' }}>
        <label style={{ display: 'block', marginBottom: '5px' }}>高度:</label>
        <input
          type="number"
          name="height"
          value={formData.height}
          onChange={handleChange}
          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
        />
      </div>
      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'block', marginBottom: '5px' }}>倾斜角度:</label>
        <input
          type="number"
          name="slope_angle"
          value={formData.slope_angle}
          onChange={handleChange}
          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
        />
      </div>
      <button
        onClick={testAPI}
        style={{
          backgroundColor: '#007bff',
          color: 'white',
          border: 'none',
          padding: '10px 15px',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '16px'
        }}
      >
        保存数据
      </button>

      {responseData && (
        <div style={{ marginTop: '20px', borderTop: '1px solid #eee', paddingTop: '20px' }}>
          <h3 style={{ marginBottom: '10px', fontSize: '16px', color: '#333' }}>接口返回数据:</h3>
          {isLoading ? (
            <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>加载中...</div>
          ) : error ? (
            <div style={{ padding: '20px', textAlign: 'center', color: '#ff4d4f' }}>获取数据失败: {error}</div>
          ) : responseData.length === 0 ? (
            <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>暂无数据</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f5f5f5' }}>
                    <th style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'left' }}>row</th>
                    <th style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'left' }}>x</th>
                    <th style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'left' }}>y</th>
                    <th style={{ padding: '8px', border: '1px solid #ddd', textAlign: 'left' }}>z</th>
                  </tr>
                </thead>
                <tbody>
                  {responseData.map((item, index) => (
                    <tr key={index} style={{ backgroundColor: index % 2 === 0 ? '#fff' : '#f9f9f9' }}>
                      <td style={{ padding: '8px', border: '1px solid #ddd' }}>{item.row}</td>
                      <td style={{ padding: '8px', border: '1px solid #ddd' }}>{item.x.toFixed(4)}</td>
                      <td style={{ padding: '8px', border: '1px solid #ddd' }}>{item.y.toFixed(4)}</td>
                      <td style={{ padding: '8px', border: '1px solid #ddd' }}>{item.z.toFixed(4)}</td>
                    </tr>
                  ))} 
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default function Outline() {
  const setIsSidebarOpen = useSetIsSidebarOpen();

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block
        $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.5rem",
        }}
      >
        <Block $style={{
          fontSize: "18px",
          color: "#1a1a1a",
          borderBottom: "2px solid rgb(41, 49, 55)",
          paddingBottom: "7px",
          marginBottom: "0px",
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}>
          <span style={{
            background: "rgb(41, 49, 55)",
            color: "white",
            width: "24px",
            height: "24px",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "14px",
          }}>7</span>
          <span style={{
            fontSize: "20px",
            fontWeight: "bold",
          }}>爆区规划</span>
        </Block>

        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <TableComponent />
      </Scrollable>
    </Block>
  );
}