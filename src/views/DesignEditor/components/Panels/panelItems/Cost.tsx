import React, { useState } from "react";
import { Block } from "baseui/block";
import { Input } from "baseui/input";
import { useStyletron } from "baseui";
import { styled } from "baseui";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";

// 成本计算表初始数据
const initialData = [
  { item: "钻孔", unit: "m", price: 21, quantity: "0", total: 0 },
  { item: "炸药", unit: "kg", price: 12, quantity: "0", total: 0 },
  { item: "雷管", unit: "支", price: 23, quantity: "0", total: 0 },
  { item: "导爆索", unit: "m", price: 3, quantity: "0", total: 0 },
  { item: "人工费", unit: "台班", price: 300, quantity: "15", total: 4500 },
  { item: "机械费", unit: "台班", price: "0", quantity: "0", total: 0 },
  { item: "其他项目", unit: "自定义", price: "0", quantity: "0", total: 0 },
  { item: "其他项目2", unit: "自定义", price: "0", quantity: "0", total: 0 },
  { item: "其他项目3", unit: "自定义", price: "0", quantity: "0", total: 0 },
];

// 表格容器样式
const TableContainer = styled("div", {
  width: "100%",
  maxWidth: "900px",
  minHeight: "700px",
  margin: "0 auto",
  padding: "20px",
  backgroundColor: "#ffffff",
  borderRadius: "8px",
  boxShadow: "0 2px 10px rgba(0, 0, 0, 0.08)",
});

// 表格样式
const StyledTable = styled("table", {
  width: "100%",
  borderCollapse: "separate",
  borderSpacing: "0",
  borderRadius: "6px",
  overflow: "hidden",
  minHeight: "500px",
  tableLayout: "fixed",
});

// 表头样式
const StyledTh = styled("th", {
  padding: "12px 15px",
  textAlign: "center",
  backgroundColor: "#f5f5f5", // 改为浅灰色背景
  color: "#333333",          // 文字改为深灰色
  fontWeight: 600,
  fontSize: "14px",
  borderBottom: "2px solid #e0e0e0",
  "&:first-child": {
    borderTopLeftRadius: "6px",
  },
  "&:last-child": {
    borderTopRightRadius: "6px",
  },
});

// 单元格样式
const StyledTd = styled("td", {
  padding: "12px 15px",
  textAlign: "center",
  fontSize: "14px",
  borderBottom: "1px solid #e0e0e0",
  backgroundColor: "#ffffff",
  transition: "background-color 0.2s",
  height: "48px",
  ":hover": {
    backgroundColor: "#f8f9fa",
  },
  "&:nth-child(1)": {  // 项目列
    fontWeight: 500,
    color: "#2c3e50",
    textAlign: "left",
  },
  "&:nth-child(5)": {  // 合价列
    fontWeight: 600,
    color: "#e74c3c",
  },
});

// 输入框样式
const TableInput = styled(Input, {
  width: "80px",
  fontSize: "14px",
  padding: "6px 10px",
  border: "1px solid #e0e0e0",
  borderRadius: "4px",
  backgroundColor: "#ffffff",
  textAlign: "center",
  ":hover": {
    borderColor: "#bdc3c7",
  },
  ":focus": {
    borderColor: "#3498db",
    boxShadow: "0 0 0 2px rgba(52,152,219,0.2)",
    outline: "none",
  },
});

// 表格标题样式
const TableTitle = styled("h2", {
  textAlign: "center",
  fontSize: "22px",
  fontWeight: 600,
  margin: "0 0 20px 0",
  color: "#2c3e50",
  position: "relative",
  ":after": {
    content: '""',
    display: "block",
    width: "60px",
    height: "3px",
    background: "#3498db",
    margin: "10px auto 0",
    borderRadius: "3px",
  },
});

// 合计行样式
const TotalRow = styled("tr", {
  backgroundColor: "#f8f9fa",
  fontWeight: 600,
  "& td": {
    color: "#2c3e50",
    fontSize: "15px",
    borderBottom: "none",
    padding: "14px 15px",
  },
  "&:last-child td": {
    borderBottomLeftRadius: "6px",
    borderBottomRightRadius: "6px",
  },
});

// 成本计算表组件
const CostTable: React.FC = () => {
  const [data, setData] = useState(initialData);

  const handleChange = (
    index: number,
    field: "price" | "quantity",
    value: string
  ) => {
    const updatedData = [...data];
    updatedData[index][field] = value;
    updatedData[index].total =
      parseFloat(updatedData[index].price as any) *
        parseFloat(updatedData[index].quantity as any) || 0;
    setData(updatedData);
  };

  const totalCost = data.reduce((sum: number, row) => sum + row.total, 0);

  const totalQuantity = data.reduce(
    (sum: number, row) => sum + (parseFloat(row.quantity) || 0),
    0
  );
  const avgPrice = totalQuantity
    ? (totalCost / totalQuantity).toFixed(2)
    : "0.00";

  return (
    <>
      <div style={{
        width: "100%",
        maxWidth: "900px",
        minHeight: "700px",
        margin: "0 auto",
        backgroundColor: "#ffffff",
        borderRadius: "8px",
        boxShadow: "0 2px 10px rgba(0, 0, 0, 0.08)"
      }}>
        <table style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: "14px",
          backgroundColor: "white",
          borderRadius: "8px",
          margin: 0,
          overflow: "hidden",
          tableLayout: "fixed"
        }}>
          <colgroup>
            <col style={{ width: "22%" }} />
            <col style={{ width: "18%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "20%" }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }}>项目</th>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }}>计量单位</th>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }}>单价(元)</th>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }}>工作量或消耗量</th>
              <th style={{ padding: "12px", border: "1px solid #ddd", backgroundColor: "#f8f8fb" }}>合价</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => (
              <tr key={index}>
                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "left", fontWeight: 500, color: "#2c3e50", background: "#fff", minWidth: '80px' }}>{row.item}</td>
                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", background: "#fff", minWidth: '60px' }}>{row.unit}</td>
                <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center", background: "#fff", minWidth: '100px' }}>
                  <Input
                    type="number"
                    value={row.price}
                    onChange={(e) => handleChange(index, "price", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          textAlign: "center",
                          border: "none",
                          outline: "none",
                          padding: "12px 0",
                          backgroundColor: "#f5f5f5",
                          color: "#111827",
                          fontSize: "14px",
                          width: '100%'
                        },
                      },
                    }}
                  />
                </td>
                <td style={{ padding: "0", border: "1px solid #ddd", textAlign: "center", background: "#fff", minWidth: '100px' }}>
                  <Input
                    type="number"
                    value={row.quantity}
                    onChange={(e) => handleChange(index, "quantity", e.target.value)}
                    overrides={{
                      Input: {
                        style: {
                          textAlign: "center",
                          border: "none",
                          outline: "none",
                          padding: "12px 0",
                          backgroundColor: "#f5f5f5",
                          color: "#111827",
                          fontSize: "14px",
                          width: '100%'
                        },
                      },
                    }}
                  />
                </td>
                <td style={{ padding: "12px", border: "1px solid #ddd", textAlign: "center", fontWeight: 700, color: "#111", background: "#fff", minWidth: '100px' }}>{row.total.toFixed(2)}</td>
              </tr>
            ))}
            <tr style={{ backgroundColor: "#f8f9fa", fontWeight: 600 }}>
              <td colSpan={4} style={{ textAlign: "right", color: "#2c3e50", fontSize: "15px", border: "1px solid #ddd", padding: "14px 15px" }}>成本合计：</td>
              <td style={{ color: "#111", fontSize: "15px", border: "1px solid #ddd", padding: "14px 15px", fontWeight: 700 }}>{totalCost.toFixed(2)}</td>
            </tr>
            <tr style={{ backgroundColor: "#f8f9fa", fontWeight: 600 }}>
              <td colSpan={4} style={{ textAlign: "right", color: "#2c3e50", fontSize: "15px", border: "1px solid #ddd", padding: "14px 15px" }}>综合单价：</td>
              <td style={{ border: "1px solid #ddd", fontSize: "15px", padding: "14px 15px", fontWeight: 700, color: "#111" }}>{avgPrice}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div style={{
        width: "100%",
        maxWidth: "900px",
        margin: "32px auto 0 auto",
        display: "flex",
        justifyContent: "space-between"
      }}>
        <button
          style={{
            padding: '8px 32px',
            background: '#3498db',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '16px',
            cursor: 'pointer',
            fontWeight: 500,
            minWidth: '140px'
          }}
          onClick={() => setData([...data])}
        >
          计算成本
        </button>
        <button
          style={{
            padding: '8px 32px',
            background: '#e74c3c',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '16px',
            cursor: 'pointer',
            fontWeight: 500,
            minWidth: '140px'
          }}
          onClick={() => {
            const cleared = data.map((row, idx) => {
              if (typeof initialData[idx].price === 'number') {
                return {
                  ...row,
                  price: initialData[idx].price as number,
                  quantity: '0',
                  total: 0
                };
              } else {
                return {
                  ...row,
                  price: '0',
                  quantity: '0',
                  total: 0
                };
              }
            });
            setData(cleared);
          }}
        >
          清空表格
        </button>
      </div>
    </>
  );
};

// 主组件保持不变
export default function () {
  const setIsSidebarOpen = useSetIsSidebarOpen();
  const [css] = useStyletron();

  return (
    <Block
      $style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Block
        $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1rem",
        }}
      >
        <Block
          $style={{
            fontSize: "18px",
            color: "#1a1a1a",
            borderBottom: "2px solid rgb(41, 49, 55)",
            paddingBottom: "7px",
            marginBottom: "0px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span
            style={{
              background: "rgb(41, 49, 55)",
              color: "white",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "14px",
            }}
          >
            14
          </span>
          <span
            style={{
              fontSize: "20px",
              fontWeight: "bold",
            }}
          >
            爆破成本计算
          </span>
        </Block>

        <Block
          onClick={() => setIsSidebarOpen(false)}
          $style={{ cursor: "pointer", display: "flex" }}
        >
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Block
        $style={{
          display: "flex",
          flexDirection: "column",
          marginTop: "20px",
          alignItems: "center",
          color: "#000000",
          padding: "20px",
        }}
      >
        <CostTable />
      </Block>
    </Block>
  );
}