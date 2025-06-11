import React, { useState, useRef } from 'react';
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import useTableDataStore from "~/store/tableDataStore";
import Scrollable from "~/components/Scrollable";
import eventBus from "~/utils/eventBus";
import { useModelStore, FileType } from "~/store/modelStore";
import { nanoid } from 'nanoid';

// 导入 react-toastify
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const TableComponent = () => {
    const tableData = useTableDataStore((state) => state.tableData);
    const [showModelDialog, setShowModelDialog] = useState(false);
    const [showPointCloudDialog, setShowPointCloudDialog] = useState(false);
    const [showImageDialog, setShowImageDialog] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const pointCloudInputRef = useRef<HTMLInputElement>(null);
    
    // 从modelStore获取状态和方法
    const { setPlyFile, setPlyFileName, setPlyFileUrl, setFileType, plyFileName } = useModelStore();

    const handleImportModel = () => {
        // 触发文件选择
        fileInputRef.current?.click();
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        
        // 存储文件信息到store
        setPlyFile(file);
        setPlyFileName(file.name);
        
        // 创建文件的URL以便后续访问
        const fileUrl = URL.createObjectURL(file);
        setPlyFileUrl(fileUrl);
        
        // 设置文件类型为模型
        setFileType(FileType.MODEL);
        
        // 显示提示信息
        toast.success(`已成功导入模型文件: ${file.name}`);
        
        // 模型文件导入成功后
        eventBus.emit('startCanvasRendering');
        
        // 重置input的value
        if (event.target) {
            event.target.value = '';
        }
    };

    const handlePointCloudFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        
        // 检查文件类型是否为点云格式
        const validExtensions = ['.ply', '.xyz', '.pts', '.csv','.pcd','.gltf','json','bin'];
        const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
        
        if (!validExtensions.includes(fileExtension)) {
            alert('请选择有效的点云文件格式（.ply, .xyz, .pts, .csv, .pcd, .gltf, .json, .bin）');
            return;
        }
        
        // 存储文件信息到store
        setPlyFile(file);
        setPlyFileName(file.name);
        
        // 创建文件的URL以便后续访问
        const fileUrl = URL.createObjectURL(file);
        setPlyFileUrl(fileUrl);
        
        // 设置文件类型为点云
        setFileType(FileType.POINT_CLOUD);
        
        // 显示提示信息
        toast.success(`已成功导入点云文件: ${file.name}`);
        
        // 点云文件导入成功后
        eventBus.emit('startCanvasRendering');
        
        // 重置input的value
        if (event.target) {
            event.target.value = '';
        }
    };

    const handleImportImage = () => {
        // 创建一个临时的文件输入元素
        const imageInput = document.createElement('input');
        imageInput.type = 'file';
        imageInput.accept = 'image/*';
        imageInput.style.display = 'none';
        
        imageInput.onchange = (event) => {
            const file = (event.target as HTMLInputElement).files?.[0];
            if (!file) return;
            
            // 存储文件信息到store
            setPlyFile(file);
            setPlyFileName(file.name);
            
            // 创建文件的URL以便后续访问
            const fileUrl = URL.createObjectURL(file);
            setPlyFileUrl(fileUrl);
            
            // 设置文件类型为图像
            setFileType(FileType.IMAGE);
            
            // 显示提示信息
            toast.success(`已成功导入图像文件: ${file.name}`);
            
            // 图像文件导入成功后
            eventBus.emit('startCanvasRendering');
            
            // 移除临时元素
            document.body.removeChild(imageInput);
        };
        
        document.body.appendChild(imageInput);
        imageInput.click();
    };

    const handleImportPointCloud = () => {
        // 触发文件选择
        pointCloudInputRef.current?.click();
    };

    const handleShowImageDialog = () => {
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
            {/* 隐藏的文件输入框 */}
            <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept=".ply"
                onChange={handleFileChange}
            />
            
            {/* 隐藏的点云文件输入框 */}
            <input
                type="file"
                ref={pointCloudInputRef}
                style={{ display: 'none' }}
                accept=".ply,.xyz,.pts,.csv,.pcd,.gltf,.json,.bin"
                onChange={handlePointCloudFileChange}
            />
            
            <button 
                style={buttonStyle}
                onClick={handleImportModel}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3182ce'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
            >
                <span>📁</span> 导入模型文件
            </button>
            
            {/* 其他按钮保持不变 */}
            <button 
                style={buttonStyle}
                onClick={handleImportPointCloud}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3182ce'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
            >
                <span>📊</span> 导入点云文件
            </button>
            <button 
                style={buttonStyle}
                onClick={handleShowImageDialog}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3182ce'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
            >
                <span>🖼️</span> 导入图像
            </button>

            {/* 模型文件弹窗 */}
            {showModelDialog && (
                <div style={{
                    position: 'fixed',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: 'white',
                    padding: '25px 30px',
                    borderRadius: '10px',
                    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                    zIndex: 1000,
                    minWidth: '350px',
                    textAlign: 'center',
                    border: '1px solid #e2e8f0',
                    animation: 'fadeIn 0.3s ease-out'
                }}>
                    <div style={{ marginBottom: '5px' }}>
                        <span style={{ 
                            fontSize: '40px', 
                            display: 'block', 
                            marginBottom: '10px',
                            color: '#2b6cb0'
                        }}>✓</span>
                    </div>
                    <h3 style={{ 
                        margin: '0 0 15px 0', 
                        color: '#2d3748', 
                        fontSize: '20px',
                        fontWeight: '600'
                    }}>导入成功</h3>
                    <p style={{ 
                        margin: '0 0 25px 0', 
                        color: '#4a5568',
                        fontSize: '15px',
                        lineHeight: '1.5'
                    }}>
                        已成功导入模型文件:<br/>
                        <span style={{ fontWeight: '500', color: '#2b6cb0' }}>{plyFileName}</span>
                    </p>
                    <button 
                        style={{
                            padding: '10px 25px',
                            backgroundColor: '#2b6cb0',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                            fontSize: '14px',
                            transition: 'all 0.2s ease',
                            width: '100%'
                        }}
                        onClick={() => setShowModelDialog(false)}
                        onMouseEnter={(e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.style.backgroundColor = '#3182ce'}
                        onMouseLeave={(e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
                    >
                        确定
                    </button>
                </div>
            )}

            {/* 点云文件弹窗 */}
            {showPointCloudDialog && (
                <div style={{
                    position: 'fixed',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: 'white',
                    padding: '25px 30px',
                    borderRadius: '10px',
                    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                    zIndex: 1000,
                    minWidth: '350px',
                    textAlign: 'center',
                    border: '1px solid #e2e8f0',
                    animation: 'fadeIn 0.3s ease-out'
                }}>
                    <div style={{ marginBottom: '5px' }}>
                        <span style={{ 
                            fontSize: '40px', 
                            display: 'block', 
                            marginBottom: '10px',
                            color: '#2b6cb0'
                        }}>✓</span>
                    </div>
                    <h3 style={{ 
                        margin: '0 0 15px 0', 
                        color: '#2d3748', 
                        fontSize: '20px',
                        fontWeight: '600'
                    }}>导入成功</h3>
                    <p style={{ 
                        margin: '0 0 25px 0', 
                        color: '#4a5568',
                        fontSize: '15px',
                        lineHeight: '1.5'
                    }}>
                        已成功导入点云文件:<br/>
                        <span style={{ fontWeight: '500', color: '#2b6cb0' }}>{plyFileName}</span>
                    </p>
                    <button 
                        style={{
                            padding: '10px 25px',
                            backgroundColor: '#2b6cb0',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                            fontSize: '14px',
                            transition: 'all 0.2s ease',
                            width: '100%'
                        }}
                        onClick={() => setShowPointCloudDialog(false)}
                        onMouseEnter={(e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.style.backgroundColor = '#3182ce'}
                        onMouseLeave={(e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.style.backgroundColor = '#2b6cb0'}
                    >
                        确定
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