import React from "react";
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import useTableDataStore from "~/store/tableDataStore";
import Scrollable from "~/components/Scrollable";
import eventBus from "~/utils/eventBus";

const TableComponent = () => {
    const tableData = useTableDataStore((state) => state.tableData);

    return (
        <div></div>
        // <div style={{ padding: "0.05rem 1.5rem" }}>
        //     <div style={{
        //         display: "flex",
        //         alignItems: "center",
        //         marginBottom: "16px",
        //         fontSize: "16px",
        //         fontWeight: "bold",
        //         color: "black"
        //     }}>
        //         <span style={{
        //             width: "6px",
        //             height: "16px",
        //             backgroundColor: "rgb(41, 49, 55)",
        //             borderRadius: "3px",
        //             display: "inline-block",
        //             marginRight: "8px"
        //         }}></span>
        //         <span>轮廓线坐标</span>
        //     </div>
        //     <div style={{
        //         display: "flex",
        //         alignItems: "center",
        //         marginBottom: "16px",
        //         fontSize: "14px",
        //         fontWeight: "normal",
        //         color: "#666",
        //     }}>
        //         图像中心点坐标：（
        //         <input
        //             type="number"
        //             placeholder="X轴"
        //             defaultValue={0}
        //             style={{
        //                 width: "50px",
        //                 padding: "3px 2px",
        //                 border: "1px solid #ddd",
        //                 borderRadius: "4px",
        //                 textAlign: "center",
        //                 margin: "0 4px"
        //             }}
        //         />
        //         ，
        //         <input
        //             type="number"
        //             placeholder="Y轴"
        //             defaultValue={0}
        //             style={{
        //                 width: "50px",
        //                 padding: "1px 2px",
        //                 border: "1px solid #ddd",
        //                 borderRadius: "4px",
        //                 textAlign: "center",
        //                 margin: "0 4px"
        //             }}
        //         />
        //         ）
        //     </div>
        //     <div style={{
        //         width: "100%",
        //         backgroundColor: "white",
        //         fontSize: "12px"
        //     }}>
        //         <table style={{
        //             width: "100%",
        //             borderCollapse: "collapse"
        //         }}>
        //             <thead>
        //                 <tr>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>序号</th>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔口坐标（m）</th>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔底坐标（m）</th>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>半径（m）</th>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>操作</th>
        //                 </tr>
        //                 <tr>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x1</th>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y1</th>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x2</th>
        //                     <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y2</th>
        //                 </tr>
        //             </thead>
        //             <tbody>
        //                 {tableData.map((row) => (
        //                     <tr key={row.id}>
        //                         <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{row.id}</td>
        //                         <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
        //                             <input
        //                                 type="number"
        //                                 value={row.x1}
        //                                 onChange={(e) => {
        //                                     const newData = tableData.map(item =>
        //                                         item.id === row.id ? { ...item, x1: parseFloat(e.target.value) || 0 } : item
        //                                     );
        //                                     useTableDataStore.getState().setTableData(newData);
        //                                 }}
        //                                 style={{
        //                                     width: "100%",
        //                                     textAlign: "center",
        //                                     border: "none",
        //                                     outline: "none",
        //                                     padding: "12px 0",
        //                                     backgroundColor: "transparent",
        //                                     color: "#111827",
        //                                     caretColor: "#2D3748"
        //                                 }}
        //                             />
        //                         </td>
        //                         <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
        //                             <input
        //                                 type="number"
        //                                 value={row.y1}
        //                                 onChange={(e) => {
        //                                     const newData = tableData.map(item =>
        //                                         item.id === row.id ? { ...item, y1: parseFloat(e.target.value) || 0 } : item
        //                                     );
        //                                     useTableDataStore.getState().setTableData(newData);
        //                                 }}
        //                                 style={{
        //                                     width: "100%",
        //                                     textAlign: "center",
        //                                     border: "none",
        //                                     outline: "none",
        //                                     padding: "12px 0",
        //                                     backgroundColor: "transparent",
        //                                     color: "#111827",
        //                                     caretColor: "#2D3748"
        //                                 }}
        //                             />
        //                         </td>
        //                         <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
        //                             <input
        //                                 type="number"
        //                                 value={row.x2}
        //                                 onChange={(e) => {
        //                                     const newData = tableData.map(item =>
        //                                         item.id === row.id ? { ...item, x2: parseFloat(e.target.value) || 0 } : item
        //                                     );
        //                                     useTableDataStore.getState().setTableData(newData);
        //                                 }}
        //                                 style={{
        //                                     width: "100%",
        //                                     textAlign: "center",
        //                                     border: "none",
        //                                     outline: "none",
        //                                     padding: "12px 0",
        //                                     backgroundColor: "transparent",
        //                                     color: "#111827",
        //                                     caretColor: "#2D3748"
        //                                 }}
        //                             />
        //                         </td>
        //                         <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
        //                             <input
        //                                 type="number"
        //                                 value={row.y2}
        //                                 onChange={(e) => {
        //                                     const newData = tableData.map(item =>
        //                                         item.id === row.id ? { ...item, y2: parseFloat(e.target.value) || 0 } : item
        //                                     );
        //                                     useTableDataStore.getState().setTableData(newData);
        //                                 }}
        //                                 style={{
        //                                     width: "100%",
        //                                     textAlign: "center",
        //                                     border: "none",
        //                                     outline: "none",
        //                                     padding: "12px 0",
        //                                     backgroundColor: "transparent",
        //                                     color: "#111827",
        //                                     caretColor: "#2D3748"
        //                                 }}
        //                             />
        //                         </td>
        //                         <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>
        //                             <input
        //                                 type="number"
        //                                 value={row.radius}
        //                                 onChange={(e) => {
        //                                     const newData = tableData.map(item =>
        //                                         item.id === row.id ? { ...item, radius: parseFloat(e.target.value) || 0 } : item
        //                                     );
        //                                     useTableDataStore.getState().setTableData(newData);
        //                                 }}
        //                                 style={{ width: "100%", textAlign: "center", border: "none", outline: "none" }}
        //                             />
        //                         </td>
        //                         <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>
        //                             <button
        //                                 onClick={() => useTableDataStore.getState().deleteRow(row.id)}
        //                                 style={{
        //                                     padding: "4px 8px",
        //                                     backgroundColor: "#ff4d4f",
        //                                     color: "white",
        //                                     border: "none",
        //                                     borderRadius: "4px",
        //                                     cursor: "pointer",
        //                                     fontSize: "14px",
        //                                     transition: "all 0.3s ease",
        //                                     boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
        //                                     letterSpacing: "0",
        //                                     width: "48px"
        //                                 }}
        //                                 onMouseOver={(e) => {
        //                                     e.currentTarget.style.backgroundColor = "#ff7875";
        //                                 }}
        //                                 onMouseOut={(e) => {
        //                                     e.currentTarget.style.backgroundColor = "#ff4d4f";
        //                                 }}
        //                             >
        //                                 删除
        //                             </button>
        //                         </td>
        //                     </tr>
        //                 ))}
        //             </tbody>
        //         </table>
        //     </div>
        //     <div style={{ marginTop: "1rem", display: "flex", justifyContent: "center", // 改为居中对齐
        //         gap: "120px" // 添加按钮之间的间距
        //     }}>
        //         <button
        //             onClick={() => {
        //                 const newData = {
        //                     x1: 0,
        //                     y1: 0,
        //                     x2: 0,
        //                     y2: 0,
        //                     radius: 0
        //                 };
        //                 useTableDataStore.getState().addRow(newData);
        //             }}
        //             style={{
        //                 padding: "8px 16px",
        //                 backgroundColor: "#1890ff",
        //                 color: "white",
        //                 border: "none",
        //                 borderRadius: "4px",
        //                 cursor: "pointer",
        //                 fontSize: "14px",
        //                 transition: "all 0.3s ease",
        //                 boxShadow: "0 2px 0 rgba(0,0,0,0.045)"
        //             }}
        //             onMouseOver={(e) => {
        //                 e.currentTarget.style.backgroundColor = "#40a9ff";
        //             }}
        //             onMouseOut={(e) => {
        //                 e.currentTarget.style.backgroundColor = "#1890ff";
        //             }}
        //         >
        //             添加坐标
        //         </button>
        //         <button
        //             onClick={() => {
        //                 useTableDataStore.getState().setTableData([]);
        //             }}
        //             style={{
        //                 padding: "8px 16px",
        //                 backgroundColor: "#ff4d4f",
        //                 color: "white",
        //                 border: "none",
        //                 borderRadius: "4px",
        //                 cursor: "pointer",
        //                 fontSize: "14px",
        //                 transition: "all 0.3s ease",
        //                 boxShadow: "0 2px 0 rgba(0,0,0,0.045)"
        //             }}
        //             onMouseOver={(e) => {
        //                 e.currentTarget.style.backgroundColor = "#ff7875";
        //             }}
        //             onMouseOut={(e) => {
        //                 e.currentTarget.style.backgroundColor = "#ff4d4f";
        //             }}
        //         >
        //             清空坐标
        //         </button>
        //     </div>
            
        //     {/* 保存按钮 */}
        //     <div style={{ 
        //         margin: '30px 0',
        //     }}>
        //         <button
        //             onClick={() => {
        //                 // 构造要保存的数据对象
        //                 const saveData = tableData.map(row => ({
        //                     x1: row.x1,
        //                     y1: row.y1,
        //                     x2: row.x2,
        //                     y2: row.y2,
        //                     r: row.radius ?? 0,
        //                     serialLine: '',
        //                     isBottom: 0
        //                 }));
        //                 sessionStorage.setItem('OutlineTableData', JSON.stringify(saveData));

        //                 // 获取 SavedProjectMessage 和 OutlineTableData
        //                 const savedProjectMessage = sessionStorage.getItem('SavedProjectMessage');
        //                 const outlineTableData = sessionStorage.getItem('OutlineTableData');

        //                 // 合并到一个对象
        //                 const allProjectData = {
        //                     SavedProjectMessage: savedProjectMessage ? JSON.parse(savedProjectMessage) : {},
        //                     OutlineTableData: outlineTableData ? JSON.parse(outlineTableData) : []
        //                 };

        //                 //  sessionStorage 方便后续页面用
        //                 sessionStorage.setItem('AllProjectData', JSON.stringify(allProjectData));

        //                 // 
        //                 console.log('轮廓线参数已成功保存');
        //                 console.log('保存的数据:', saveData);
        //                 console.log('AllProjectData:', allProjectData);

        //                 eventBus.setState('shouldRender', true);
        //                 eventBus.emit('startCanvasRendering');
        //                 alert('轮廓线参数保存成功！');
        //             }}
        //             style={{
        //                 width: '100%',
        //                 padding: '16px 24px',
        //                 backgroundColor: '#10B981',
        //                 color: 'white',
        //                 border: 'none',
        //                 borderRadius: '8px',
        //                 cursor: 'pointer',
        //                 fontSize: '16px',
        //                 fontWeight: '600',
        //                 boxShadow: '0 4px 6px rgba(16, 185, 129, 0.2)',
        //                 transition: 'all 0.3s ease',
        //             }}
        //             onMouseOver={(e) => {
        //                 e.currentTarget.style.backgroundColor = '#059669';
        //                 e.currentTarget.style.boxShadow = '0 6px 8px rgba(16, 185, 129, 0.3)';
        //                 e.currentTarget.style.transform = 'translateY(-1px)';
        //             }}
        //             onMouseOut={(e) => {
        //                 e.currentTarget.style.backgroundColor = '#10B981';
        //                 e.currentTarget.style.boxShadow = '0 4px 6px rgba(16, 185, 129, 0.2)';
        //                 e.currentTarget.style.transform = 'translateY(0)';
        //             }}
        //         >
        //             保存工程信息并绘制开挖轮廓线
        //         </button>
        //     </div>
        // </div>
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
                    }}>11</span>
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