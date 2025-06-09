import React, { useState } from 'react';
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import useTableDataStore from "~/store/tableDataStore";
import Scrollable from "~/components/Scrollable";
import eventBus from "~/utils/eventBus";

const TableComponent = () => {
    const tableData = useTableDataStore((state) => state.tableData);
    const [showModelDialog, setShowModelDialog] = useState(false);
    const [showPointCloudDialog, setShowPointCloudDialog] = useState(false);
    const [showImageDialog, setShowImageDialog] = useState(false);

    const handleImportModel = () => {
        setShowModelDialog(true);
        console.log('导入模型文件');
    };

    const handleImportPointCloud = () => {
        setShowPointCloudDialog(true);
        console.log('导入点云数据');
    };

    const handleImportImage = () => {
        setShowImageDialog(true);
        console.log('导入图像');
    };

    // 按钮通用样式
    const buttonStyle: React.CSSProperties = {
        padding: '10px 18px',
        backgroundColor: '#2b6cb0',
        color: 'white',
        border: 'none',
        borderRadius: '6px',
        cursor: 'pointer',
        fontWeight: 'bold',
        fontSize: '14px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        transition: 'all 0.3s ease',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px'
    };

    // 关闭按钮样式
    const closeButtonStyle: React.CSSProperties = {
        padding: '8px 16px',
        backgroundColor: '#e2e8f0',
        color: '#4a5568',
        border: 'none',
        borderRadius: '4px',
        cursor: 'pointer',
        marginTop: '15px',
        fontWeight: 'bold',
        transition: 'all 0.2s ease'
    };

    return (
        <div style={{ display: 'flex', gap: '15px', marginBottom: '25px', padding: '10px' }}>
            <button 
                style={buttonStyle}
                onClick={handleImportModel}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3182ce'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
            >
                <span>📁</span> 导入模型文件
            </button>
            <button 
                style={buttonStyle}
                onClick={handleImportPointCloud}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3182ce'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
            >
                <span>📊</span> 导入点云数据
            </button>
            <button 
                style={buttonStyle}
                onClick={handleImportImage}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3182ce'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
            >
                <span>🖼️</span> 导入图像
            </button>

            {/* 弹窗示例 */}
            {showModelDialog && (
                <div style={dialogStyle}>
                    <h3 style={{ margin: '0 0 15px 0', color: '#2d3748', fontSize: '18px' }}>导入模型文件</h3>
                    <p style={{ margin: '0 0 20px 0', color: '#4a5568' }}>这里是导入模型文件的弹窗内容</p>
                    <button 
                        style={closeButtonStyle} 
                        onClick={() => setShowModelDialog(false)}
                        onMouseEnter={(e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.style.backgroundColor = '#cbd5e0'}
                        onMouseLeave={(e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.style.backgroundColor = '#e2e8f0'}
                    >
                        关闭
                    </button>
                </div>
            )}

            {/* 其他弹窗类似实现 */}
            {showPointCloudDialog && (
                <div style={dialogStyle}>
                    <h3 style={{ margin: '0 0 15px 0', color: '#2d3748', fontSize: '18px' }}>导入点云数据</h3>
                    <p style={{ margin: '0 0 20px 0', color: '#4a5568' }}>这里是导入点云数据的弹窗内容</p>
                    <button 
                        style={closeButtonStyle} 
                        onClick={() => setShowPointCloudDialog(false)}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#cbd5e0'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#e2e8f0'}
                    >
                        关闭
                    </button>
                </div>
            )}

            {showImageDialog && (
                <div style={dialogStyle}>
                    <h3 style={{ margin: '0 0 15px 0', color: '#2d3748', fontSize: '18px' }}>导入图像</h3>
                    <p style={{ margin: '0 0 20px 0', color: '#4a5568' }}>这里是导入图像的弹窗内容</p>
                    <button 
                        style={closeButtonStyle} 
                        onClick={() => setShowImageDialog(false)}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#cbd5e0'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#e2e8f0'}
                    >
                        关闭
                    </button>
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
                    }}>6</span>
                    <span style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                    }}>三维建模</span>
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

// 弹窗样式
const dialogStyle: React.CSSProperties = {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    padding: '25px',
    backgroundColor: 'white',
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
    borderRadius: '8px',
    zIndex: 1000,
    minWidth: '300px'
};