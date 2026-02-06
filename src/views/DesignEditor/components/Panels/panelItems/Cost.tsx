import React, { useState, useEffect } from "react";
import { Block } from "baseui/block";
import { useStyletron } from "baseui";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import Scrollable from "~/components/Scrollable";
import { costApi, type BlastCostCalculationRequest } from "~/api/cost";
import { updateProjectData } from "~/utils/projectDataManager";
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  containerSpacingStyle,
} from "~/styles/typographyStyles";
import {
  primaryButtonStyle,
  primaryButtonTextStyle,
} from "~/styles/buttonStyles";
import {
  tableContainerStyle,
  tableStyle,
  tableHeaderStyle,
  tableCellStyle,
  tableInputStyle,
} from "~/styles/tableStyles";

// 成本计算表初始数据
const initialData: CostTableRow[] = [
  { item: "钻孔", unit: "m", price: "21", quantity: "0", total: 0 },
  { item: "炸药", unit: "kg", price: "12", quantity: "0", total: 0 },
  { item: "雷管", unit: "支", price: "23", quantity: "0", total: 0 },
  { item: "导爆索", unit: "米", price: "3", quantity: "0", total: 0 },
  { item: "钻机燃油", unit: "L", price: "8", quantity: "0", total: 0 },
  { item: "人工费", unit: "天", price: "300", quantity: "0", total: 0 },
  { item: "防护及加固", unit: "项", price: "500", quantity: "0", total: 0 },
  { item: "清渣", unit: "m³", price: "50", quantity: "0", total: 0 },
  { item: "预裂爆破", unit: "m", price: "15", quantity: "0", total: 0 },
];
// 为表格数据定义类型
interface CostTableRow {
  item: string;
  unit: string;
  price: number | string;
  quantity: string;
  total: number;
}

// 成本计算表组件
const CostTable: React.FC = () => {
  const [css] = useStyletron();
  // 优先从 sessionStorage 读取数据，没有则用 initialData
  const [data, setData] = useState<CostTableRow[]>(() => {
    const storage = sessionStorage.getItem('costTableData');
    try {
      if (storage) {
        const parsedData = JSON.parse(storage) as CostTableRow[];
        // 检查数据格式：如果项目数量或名称不匹配新格式，使用新的 initialData
        const expectedItems = ["钻孔", "炸药", "雷管", "导爆索", "钻机燃油", "人工费", "防护及加固", "清渣", "预裂爆破"];
        const hasNewFormat = parsedData.length === expectedItems.length && 
          parsedData.every((row, index) => row.item === expectedItems[index]);
        
        if (hasNewFormat) {
          // 数据格式匹配，但需要检查并更新人工费的单位
          const updatedData = parsedData.map((row, index) => {
            if (row.item === "人工费" && row.unit === "人天") {
              return { ...row, unit: "天" };
            }
            return row;
          });
          return updatedData;
        } else {
          // 数据格式不匹配，使用新的 initialData
          console.log('检测到旧数据格式，使用新的初始数据');
          return initialData;
        }
      }
      return initialData;
    } catch (e) {
      return initialData;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 组件挂载时检查数据格式并更新单位
  useEffect(() => {
    const expectedItems = ["钻孔", "炸药", "雷管", "导爆索", "钻机燃油", "人工费", "防护及加固", "清渣", "预裂爆破"];
    const hasCorrectFormat = data.length === expectedItems.length && 
      data.every((row, index) => row.item === expectedItems[index]);
    
    if (!hasCorrectFormat) {
      // 数据格式不正确，使用新的 initialData
      console.log('数据格式不匹配，重置为新的初始数据');
      setData(initialData);
    } else {
      // 数据格式正确，但需要检查并更新人工费的单位
      const needsUpdate = data.some(row => row.item === "人工费" && row.unit === "人天");
      if (needsUpdate) {
        const updatedData = data.map((row) => {
          if (row.item === "人工费" && row.unit === "人天") {
            return { ...row, unit: "天" };
          }
          return row;
        });
        setData(updatedData);
      }
    }
  }, []); // 只在组件挂载时执行一次

  // 每次 data 变更时，自动存入 sessionStorage
  useEffect(() => {
    sessionStorage.setItem('costTableData', JSON.stringify(data));
  }, [data]);

  // 组件挂载时自动加载工作量数据
  useEffect(() => {
    console.log('CostTable组件挂载，开始加载工作量数据');

    const loadWorkloadData = () => {
      try {
        // 从sessionStorage读取炮孔数据
        const holesDataStr = sessionStorage.getItem('holes_data');
        if (!holesDataStr) {
          console.log('未找到炮孔数据，跳过自动加载工作量数据');
          return;
        }

        const holesData = JSON.parse(holesDataStr);
        console.log('读取到炮孔数据:', holesData);

        // 计算工作量
        const all_holes = holesData.all_holes || [];
        const holes_3d = holesData.holes_3d || [];
        
        // 计算总炮孔数
        let totalHoleCount = 0;
        if (all_holes.length > 0) {
          totalHoleCount = all_holes.reduce((sum: number, row: any[]) => sum + row.length, 0);
        } else if (holes_3d.length > 0) {
          totalHoleCount = holes_3d.length;
        }

        // 计算钻孔总长度（假设每个炮孔深度相同，这里需要根据实际数据调整）
        // 如果有3D坐标，可以计算每个孔的深度
        let totalDrillingLength = 0;
        if (holes_3d.length > 0 && holes_3d[0].length === 3) {
          // 假设炮孔是垂直的，深度就是z坐标的绝对值
          totalDrillingLength = holes_3d.reduce((sum: number, hole: number[]) => {
            return sum + Math.abs(hole[2] || 0);
          }, 0);
        } else {
          // 如果没有3D数据，使用默认深度（例如5米）
          totalDrillingLength = totalHoleCount * 5;
        }

        // 炸药用量（假设每米孔深使用0.5kg炸药，实际应根据设计参数）
        const totalExplosiveWeight = totalDrillingLength * 0.5;

        // 雷管数量（每个炮孔1个雷管）
        const detonating = totalHoleCount;

        // 导爆索长度（假设每个炮孔使用2米导爆索）
        const detonatingCordLength = totalHoleCount * 2;

        console.log('计算得到的工作量:', {
          totalHoleCount,
          totalDrillingLength,
          totalExplosiveWeight,
          detonating,
          detonatingCordLength
        });

        // 更新表格数据
        setData((prevData: CostTableRow[]) => {
          const updatedData = [...prevData];
          
          updatedData[0].quantity = totalDrillingLength.toFixed(2); // 钻孔
          updatedData[1].quantity = totalExplosiveWeight.toFixed(2); // 炸药
          updatedData[2].quantity = detonating.toString(); // 雷管
          updatedData[3].quantity = detonatingCordLength.toFixed(2); // 导爆索
          
          // 重新计算总价
          updatedData.forEach((row, index) => {
            row.total = parseFloat(row.price as string) * parseFloat(row.quantity) || 0;
          });
          
          return updatedData;
        });
        
        console.log('工作量数据自动加载完成');
      } catch (error) {
        console.error('自动加载工作量数据失败:', error);
      }
    };

    loadWorkloadData();
  }, []); // 只在组件挂载时执行一次

  const handleChange = (
    index: number,
    field: "price" | "quantity",
    value: string
  ) => {
    const updatedData = [...data];
    updatedData[index][field] = value;
    updatedData[index].total =
      parseFloat(updatedData[index].price as string) *
        parseFloat(updatedData[index].quantity as string) || 0;
    setData(updatedData);
    // 新增：同步到 sessionStorage
    sessionStorage.setItem('costTableData', JSON.stringify(updatedData));
  };

  const totalCost = data.reduce((sum: number, row: CostTableRow) => sum + row.total, 0);

  const totalQuantity = data.reduce(
    (sum: number, row: CostTableRow) => sum + (parseFloat(row.quantity) || 0),
    0
  );
  const avgPrice = totalQuantity
    ? (totalCost / totalQuantity).toFixed(2)
    : "0.00";

  // 数据验证
  const validateData = (): string | null => {
    // 检查必填的单价字段
    if (!data[0].price || parseFloat(data[0].price as string) <= 0) {
      return '请填写钻孔单价';
    }
    if (!data[1].price || parseFloat(data[1].price as string) <= 0) {
      return '请填写炸药单价';
    }
    if (!data[2].price || parseFloat(data[2].price as string) <= 0) {
      return '请填写雷管单价';
    }
    if (!data[3].price || parseFloat(data[3].price as string) <= 0) {
      return '请填写导爆索单价';
    }
    if (!data[5].price || parseFloat(data[5].price as string) <= 0) {
      return '请填写人工费单价';
    }
    if (!data[5].quantity || parseFloat(data[5].quantity) <= 0) {
      return '请填写人工数';
    }

    return null;
  };

  // 调用后端API计算成本（简化版：直接在前端计算）
  const calculateCostFromServer = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // 数据验证
      const validationError = validateData();
      if (validationError) {
        setError(validationError);
        setLoading(false);
        return;
      }
      
      // 从sessionStorage读取炮孔数据
      const holesDataStr = sessionStorage.getItem('holes_data');
      if (!holesDataStr) {
        setError('未找到炮孔数据，请先完成一键布孔');
        setLoading(false);
        return;
      }

      const holesData = JSON.parse(holesDataStr);
      const all_holes = holesData.all_holes || [];
      const holes_3d = holesData.holes_3d || [];
      
      // 计算总炮孔数
      let totalHoleCount = 0;
      if (all_holes.length > 0) {
        totalHoleCount = all_holes.reduce((sum: number, row: any[]) => sum + row.length, 0);
      } else if (holes_3d.length > 0) {
        totalHoleCount = holes_3d.length;
      }

      // 计算钻孔总长度
      let totalDrillingLength = 0;
      if (holes_3d.length > 0 && holes_3d[0].length === 3) {
        totalDrillingLength = holes_3d.reduce((sum: number, hole: number[]) => {
          return sum + Math.abs(hole[2] || 0);
        }, 0);
      } else {
        totalDrillingLength = totalHoleCount * 5;
      }

      // 炸药用量
      const totalExplosiveWeight = totalDrillingLength * 0.5;

      // 雷管数量
      const detonating = totalHoleCount;

      // 导爆索长度
      const detonatingCordLength = totalHoleCount * 2;

      console.log('成本计算数据:', {
        totalHoleCount,
        totalDrillingLength,
        totalExplosiveWeight,
        detonating,
        detonatingCordLength
      });
      
      // 更新表格数据
      const updatedData = [...data];
      
      // 更新工作量
      updatedData[0].quantity = totalDrillingLength.toFixed(2);
      updatedData[1].quantity = totalExplosiveWeight.toFixed(2);
      updatedData[2].quantity = detonating.toString();
      updatedData[3].quantity = detonatingCordLength.toFixed(2);
      
      // 计算总价
      updatedData.forEach((row, index) => {
        row.total = parseFloat(row.price as string) * parseFloat(row.quantity) || 0;
      });
      
      setData(updatedData);
      sessionStorage.setItem('costTableData', JSON.stringify(updatedData));
      
      // 计算总成本
      const totalCost = updatedData.reduce((sum: number, row: CostTableRow) => sum + row.total, 0);
      
      // 更新 ProjectData
      updateProjectData({
        totalAmountDetonators: detonating,
        cost: totalCost
      });
      
      console.log('成本计算完成:', {
        totalCost,
        quantities: {
          drilling: totalDrillingLength,
          explosives: totalExplosiveWeight,
          detonator: detonating,
          detonatingCord: detonatingCordLength
        }
      });
      
      setLoading(false);
    } catch (error: any) {
      console.error('成本计算失败:', error);
      setError(error.message || '成本计算失败，请重试');
      setLoading(false);
    }
  };

  return (
    <>
      <div style={containerSpacingStyle}>
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={{...tableHeaderStyle, width: "22%"}}>项目</th>
                <th style={{...tableHeaderStyle, width: "18%"}}>计量单位</th>
                <th style={{...tableHeaderStyle, width: "20%"}}>单价(元)</th>
                <th style={{...tableHeaderStyle, width: "20%"}}>工作量或消耗量</th>
                <th style={{...tableHeaderStyle, width: "20%"}}>合价</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row: CostTableRow, index: number) => (
                <tr key={index}>
                  <td style={tableCellStyle}>{row.item}</td>
                  <td style={tableCellStyle}>{row.unit}</td>
                  <td style={tableCellStyle}>
                    <input
                      type="number"
                      value={row.price}
                      onChange={(e) => handleChange(index, "price", e.target.value)}
                      style={tableInputStyle}
                    />
                  </td>
                  <td style={tableCellStyle}>
                    <input
                      type="number"
                      value={row.quantity}
                      onChange={(e) => handleChange(index, "quantity", e.target.value)}
                      style={tableInputStyle}
                    />
                  </td>
                  <td style={{...tableCellStyle, fontWeight: 600}}>
                    {row.total.toFixed(2)}
                  </td>
                </tr>
              ))}
              <tr style={{ backgroundColor: "#f8f9fa" }}>
                <td colSpan={4} style={{...tableCellStyle, textAlign: "right", fontWeight: 600, padding: "12px 15px"}}>
                  成本合计
                </td>
                <td style={{...tableCellStyle, fontWeight: 700, padding: "12px 15px"}}>
                  {totalCost.toFixed(2)}
                </td>
              </tr>
              <tr style={{ backgroundColor: "#f8f9fa" }}>
                <td colSpan={4} style={{...tableCellStyle, textAlign: "right", fontWeight: 600, padding: "12px 15px", borderBottom: "none"}}>
                  综合单价
                </td>
                <td style={{...tableCellStyle, fontWeight: 700, padding: "12px 15px", borderBottom: "none"}}>
                  {avgPrice}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      
      {/* 错误信息显示 */}
      {error && (
        <div style={{
          marginTop: "12px",
          padding: "10px 12px",
          backgroundColor: "#FEE2E2",
          border: "1px solid #FCA5A5",
          borderRadius: "6px",
          color: "#991B1B",
          fontSize: "12px",
          textAlign: "center"
        }}>
          {error}
        </div>
      )}
      
      {/* 加载状态显示 */}
      {loading && (
        <div style={{
          marginTop: "12px",
          padding: "10px 12px",
          backgroundColor: "#DBEAFE",
          border: "1px solid #93C5FD",
          borderRadius: "6px",
          color: "#1E40AF",
          fontSize: "12px",
          textAlign: "center"
        }}>
          正在计算成本，请稍候...
        </div>
      )}
      
      {/* 计算成本按钮 */}
      <div style={{ marginTop: "16px" }}>
        <div
          className={css({
            ...primaryButtonStyle,
            opacity: loading ? 0.6 : 1,
            cursor: loading ? "not-allowed" : "pointer"
          })}
          onClick={loading ? undefined : calculateCostFromServer}
        >
          <div style={primaryButtonTextStyle}>
            {loading ? "计算中..." : "计算成本"}
          </div>
        </div>
      </div>
    </>
  );
};

// 主组件
export default function () {
  const setIsSidebarOpen = useSetIsSidebarOpen();
  const [css] = useStyletron();

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block
        $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.4rem 1.5rem 0.6rem",
        }}
      >
        <Block $style={{
          ...panelTitleContainerStyle,
          paddingBottom: "7px",
          marginBottom: "0px"
        }}>
          <span style={panelTitleNumberStyle}>14</span>
          <span style={panelTitleStyle}>爆破成本计算</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      <Scrollable>
        <Block padding={"0 1.5rem"}>
          <CostTable />
        </Block>
      </Scrollable>
    </Block>
  );
}