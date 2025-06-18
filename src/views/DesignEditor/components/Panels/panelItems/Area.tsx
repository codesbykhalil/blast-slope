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
  const [selectedHoleIndex, setSelectedHoleIndex] = useState(0);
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
    <div style={{ 
        padding: '16px', 
        backgroundColor: '#fff', 
        borderRadius: '8px', 
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        maxWidth: '400px',
        margin: '0 auto'
      }}>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(2, 1fr)', 
          gap: '16px',
          marginBottom: '16px'
        }}>
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontSize: '14px', 
              fontWeight: '600', 
              color: '#1a1a1a' 
            }}>宽度 (m)</label>
            <input
              type="number"
              name="width"
              value={formData.width}
              onChange={handleChange}
              style={{ 
                width: '100%', 
                padding: '10px 16px', 
                borderRadius: '8px', 
                border: '2px solid #e2e8f0',
                fontSize: '14px',
                transition: 'all 0.2s ease',
                backgroundColor: '#f8fafc'
              }}
            />
          </div>
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontSize: '14px', 
              fontWeight: '600', 
              color: '#1a1a1a' 
            }}>厚度 (m)</label>
            <input
              type="number"
              name="thickness"
              value={formData.thickness}
              onChange={handleChange}
              style={{ 
                width: '100%', 
                padding: '10px 16px', 
                borderRadius: '8px', 
                border: '2px solid #e2e8f0',
                fontSize: '14px',
                transition: 'all 0.2s ease',
                backgroundColor: '#f8fafc'
              }}
            />
          </div>
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontSize: '14px', 
              fontWeight: '600', 
              color: '#1a1a1a' 
            }}>高度 (m)</label>
            <input
              type="number"
              name="height"
              value={formData.height}
              onChange={handleChange}
              style={{ 
                width: '100%', 
                padding: '10px 16px', 
                borderRadius: '8px', 
                border: '2px solid #e2e8f0',
                fontSize: '14px',
                transition: 'all 0.2s ease',
                backgroundColor: '#f8fafc'
              }}
            />
          </div>
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontSize: '14px', 
              fontWeight: '600', 
              color: '#1a1a1a' 
            }}>倾斜角度 (°)</label>
            <input
              type="number"
              name="slope_angle"
              value={formData.slope_angle}
              onChange={handleChange}
              style={{ 
                width: '100%', 
                padding: '10px 16px', 
                borderRadius: '8px', 
                border: '2px solid #e2e8f0',
                fontSize: '14px',
                transition: 'all 0.2s ease',
                backgroundColor: '#f8fafc'
              }}
            />
          </div>
        </div>
        <button
          onClick={testAPI}
          style={{
            width: '100%',
            backgroundColor: '#3b82f6',
            color: 'white',
            border: 'none',
            padding: '14px 24px',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '16px',
            fontWeight: '600',
            transition: 'all 0.2s ease',
            boxShadow: '0 4px 6px -1px rgba(59, 130, 246, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}
        >
          <span>保存数据</span>
        </button>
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