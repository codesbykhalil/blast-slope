import React from "react";
import { Block } from "baseui/block";
import Scrollable from "~/components/Scrollable";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import useBlastHoleStore from "~/store/blastHoleStore";

const BlastHoleTable = () => {
    const blastHoles = useBlastHoleStore(state => state.blastHoles);
    const [currentPage, setCurrentPage] = React.useState(1);
    const pageSize = 10;
    const totalPages = Math.ceil(blastHoles.length / pageSize);
    const currentData = blastHoles.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    return (
        <div style={{ margin: "0 1.5rem 1.5rem 1.5rem" }}>
            <div style={{
                display: "flex",
                alignItems: "center",
                marginBottom: "16px",
                fontSize: "16px",
                fontWeight: "bold",
                color: "black"
            }}>
                <span style={{
                    width: "6px",
                    height: "16px",
                    backgroundColor: "rgb(41, 49, 55)",
                    borderRadius: "3px",
                    display: "inline-block",
                    marginRight: "8px"
                }}></span>
                <span>炮孔坐标</span>
            </div>
            <div style={{
                width: "100%",
                backgroundColor: "white",
                fontSize: "12px"
            }}>
                <table style={{
                    width: "100%",
                    borderCollapse: "collapse"
                }}>
                    <thead>
                        <tr>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>序号</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "180px" }} colSpan={3}>孔口坐标（m）</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "180px" }} colSpan={3}>孔底坐标（m）</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>炮孔类型</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>操作</th>
                        </tr>
                        <tr>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x1</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y1</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>z1</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>x2</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>y2</th>
                            <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "60px" }}>z2</th>
                        </tr>
                    </thead>
                    <tbody>
                        {currentData.map((hole) => (
                            <tr key={hole.id}>
                                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{hole.id}</td>
                                <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min="-9999"
                                        value={hole.x1.toFixed(2)}
                                        onChange={(e) => {
                                            useBlastHoleStore.getState().updateHole(hole.id, { x1: Number(Number(e.target.value).toFixed(2)) || 0 });
                                        }}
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
                                        step="0.1"
                                        min="-9999"
                                        value={hole.y1.toFixed(2)}
                                        onChange={(e) => {
                                            useBlastHoleStore.getState().updateHole(hole.id, { y1: Number(Number(e.target.value).toFixed(2)) || 0 });
                                        }}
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
                                        step="0.1"
                                        min="-9999"
                                        value={hole.z1.toFixed(2)}
                                        onChange={(e) => {
                                            useBlastHoleStore.getState().updateHole(hole.id, { z1: Number(Number(e.target.value).toFixed(2)) || 0 });
                                        }}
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
                                        step="0.1"
                                        min="-9999"
                                        value={hole.x2.toFixed(2)}
                                        onChange={(e) => {
                                            useBlastHoleStore.getState().updateHole(hole.id, { x2: Number(Number(e.target.value).toFixed(2)) || 0 });
                                        }}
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
                                        step="0.1"
                                        min="-9999"
                                        value={hole.y2.toFixed(2)}
                                        onChange={(e) => {
                                            useBlastHoleStore.getState().updateHole(hole.id, { y2: Number(Number(e.target.value).toFixed(2)) || 0 });
                                        }}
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
                                        step="0.1"
                                        min="-9999"
                                        value={hole.z2.toFixed(2)}
                                        onChange={(e) => {
                                            useBlastHoleStore.getState().updateHole(hole.id, { z2: Number(Number(e.target.value).toFixed(2)) || 0 });
                                        }}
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
                                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", whiteSpace: "nowrap" }}>
                                    {hole.holeType || "普通炮孔"}
                                </td>
                                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", width: "50px" }}>
                                    <button
                                        onClick={() => useBlastHoleStore.getState().deleteHole(hole.id)}
                                        style={{
                                            padding: "2px 4px",
                                            backgroundColor: "#ff4d4f",
                                            color: "white",
                                            border: "none",
                                            borderRadius: "4px",
                                            cursor: "pointer",
                                            fontSize: "12px",
                                            transition: "all 0.3s ease",
                                            boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                                            letterSpacing: "0",
                                            width: "32px"
                                        }}
                                        onMouseOver={(e) => {
                                            e.currentTarget.style.backgroundColor = "#ff7875";
                                        }}
                                        onMouseOut={(e) => {
                                            e.currentTarget.style.backgroundColor = "#ff4d4f";
                                        }}
                                    >
                                        删除
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {totalPages > 1 && (
                    <div style={{ display: "flex", justifyContent: "center", marginTop: "1rem", gap: "0.5rem" }}>
                        <button
                            onClick={() => handlePageChange(currentPage - 1)}
                            disabled={currentPage === 1}
                            style={{
                                padding: "4px 8px",
                                backgroundColor: currentPage === 1 ? "#d9d9d9" : "#1890ff",
                                color: "white",
                                border: "none",
                                borderRadius: "4px",
                                cursor: currentPage === 1 ? "not-allowed" : "pointer",
                                fontSize: "14px"
                            }}
                        >
                            上一页
                        </button>
                        <span style={{ padding: "4px 8px", color: "#666" }}>
                            {currentPage} / {totalPages}
                        </span>
                        <button
                            onClick={() => handlePageChange(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            style={{
                                padding: "4px 8px",
                                backgroundColor: currentPage === totalPages ? "#d9d9d9" : "#1890ff",
                                color: "white",
                                border: "none",
                                borderRadius: "4px",
                                cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                                fontSize: "14px"
                            }}
                        >
                            下一页
                        </button>
                    </div>
                )}
            </div>
            <div style={{ marginTop: "1rem", display: "flex", justifyContent: "space-between" }}>
                <button
                    style={{
                        padding: "8px 16px",
                        backgroundColor: "#722ed1", // 紫色
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px",
                        transition: "all 0.3s ease",
                        boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                        width: "100px"
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#9254de";
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#722ed1";
                    }}
                >
                    掏槽孔
                </button>
                <button
                    style={{
                        padding: "8px 16px",
                        backgroundColor: "#13c2c2", // 青色
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px",
                        transition: "all 0.3s ease",
                        boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                        width: "100px"
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#36cfc9";
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#13c2c2";
                    }}
                >
                    周边孔
                </button>
                <button
                    style={{
                        padding: "8px 16px",
                        backgroundColor: "#fa8c16", // 橙色
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px",
                        transition: "all 0.3s ease",
                        boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                        width: "100px"
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#ffa940";
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#fa8c16";
                    }}
                >
                    辅助孔
                </button>
            </div>
            <div style={{ marginTop: "1rem", display: "flex", justifyContent: "space-between" }}>
                <button
                    onClick={() => {
                        const newHole = {
                            x1: 0,
                            y1: 0,
                            z1: 1,
                            x2: 0,
                            y2: 0,
                            z2: -1,
                            holeType: "周边孔" // 设置默认炮孔类型
                        };
                        useBlastHoleStore.getState().addHole(newHole);
                    }}
                    style={{
                        padding: "8px 16px",
                        backgroundColor: "#1890ff",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px",
                        transition: "all 0.3s ease",
                        boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                        width: "100px"
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#40a9ff";
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#1890ff";
                    }}
                >
                    添加炮孔
                </button>
                <button
                    onClick={() => {
                        useBlastHoleStore.getState().setBlastHoles([]);
                    }}
                    style={{
                        padding: "8px 16px",
                        backgroundColor: "#ff4d4f",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px",
                        transition: "all 0.3s ease",
                        boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                        width: "100px"
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#ff7875";
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#ff4d4f";
                    }}
                >
                    清空炮孔
                </button>
            </div>
            
            {/* 添加炮孔类型按钮 - 移动到添加和清空按钮上方 */}
          
        </div>
    );
};

export default function BlastHoleArrangement() {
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
                    }}>9</span>
                    <span style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                    }}>一键布孔设置</span>
                </Block>

                <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
                    <AngleDoubleLeft size={18} />
                </Block>
            </Block>
            <Scrollable>
                <BlastHoleTable />
            </Scrollable>
        </Block>
    );
}