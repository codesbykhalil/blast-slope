import React from "react";
import useTableDataStore from "~/store/tableDataStore";

// 轮廓线坐标表格组件
const OutlineCoordinateTable: React.FC = () => {
  const tableData = useTableDataStore((state) => state.tableData);

  return (
    <div style={{ margin: "0 0.5rem 1.5rem 0" }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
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
          margin:"0 0 0 0.5rem"
        }}></span>
        轮廓线坐标
      </div>
      <div style={{ 
        width: "100%",  // 设置固定宽度
        backgroundColor: "white",
        fontSize: "12px"
      }}>
        <table style={{ 
          width: "100%",  // 设置表格宽度为100%
          borderCollapse: "collapse"
        }}>
          <thead>
            <tr>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>序号</th>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔口坐标</th>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb", width: "120px" }} colSpan={2}>孔底坐标</th>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }} rowSpan={2}>半径</th>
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
            {tableData.map((row) => (
              <tr key={row.id}>
                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>{row.id}</td>
                <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center" }}>
                  <input
                    type="number"
                    value={row.x1}
                    onChange={(e) => {
                      const newData = tableData.map(item =>
                        item.id === row.id ? { ...item, x1: parseFloat(e.target.value) || 0 } : item
                      )
                      useTableDataStore.getState().setTableData(newData)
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
                    value={row.y1}
                    onChange={(e) => {
                      const newData = tableData.map(item =>
                        item.id === row.id ? { ...item, y1: parseFloat(e.target.value) || 0 } : item
                      )
                      useTableDataStore.getState().setTableData(newData)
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
                    value={row.x2}
                    onChange={(e) => {
                      const newData = tableData.map(item =>
                        item.id === row.id ? { ...item, x2: parseFloat(e.target.value) || 0 } : item
                      )
                      useTableDataStore.getState().setTableData(newData)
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
                    value={row.y2}
                    onChange={(e) => {
                      const newData = tableData.map(item =>
                        item.id === row.id ? { ...item, y2: parseFloat(e.target.value) || 0 } : item
                      )
                      useTableDataStore.getState().setTableData(newData)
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
                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>
                  <input
                    type="number"
                    value={row.radius}
                    onChange={(e) => {
                      const newData = tableData.map(item =>
                        item.id === row.id ? { ...item, radius: parseFloat(e.target.value) || 0 } : item
                      )
                      useTableDataStore.getState().setTableData(newData)
                    }}
                    style={{ width: "100%", textAlign: "center", border: "none", outline: "none" }}
                  />
                </td>
                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center" }}>
                  <button
                    onClick={() => useTableDataStore.getState().deleteRow(row.id)}
                    style={{
                      padding: "4px 8px",
                      backgroundColor: "#ff4d4f",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                      fontSize: "14px",
                      transition: "all 0.3s ease",
                      boxShadow: "0 2px 0 rgba(0,0,0,0.045)",
                      letterSpacing: "0",
                      width: "48px"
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
      </div>
      <div style={{ marginTop: "1rem", display: "flex", justifyContent: "space-between" }}>
        <button
          onClick={() => {
            const newData = {
              x1: 0,
              y1: 0,
              x2: 0,
              y2: 0,
              radius: 0
            }
            useTableDataStore.getState().addRow(newData)
          }}
          style={{
            padding: "8px 16px",
            backgroundColor: "#4CAF50",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "14px",
            transition: "all 0.3s ease",
            boxShadow: "0 2px 0 rgba(0,0,0,0.045)"
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.backgroundColor = "#66bb6a";
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = "#4CAF50";
          }}
        >
          添加坐标
        </button>
        <button
          onClick={() => {
            useTableDataStore.getState().setTableData([])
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
            boxShadow: "0 2px 0 rgba(0,0,0,0.045)"
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.backgroundColor = "#ff7875";
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = "#ff4d4f";
          }}
        >
          清空坐标
        </button>
      </div>
    </div>
  );
};

export default OutlineCoordinateTable; 