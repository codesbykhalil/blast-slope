import React, { useState, useEffect } from "react";
import { Block } from "baseui/block";
import { useStyletron } from "baseui";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import Scrollable from "~/components/Scrollable";
import { costApi, type BlastCostCalculationRequest } from "~/api/cost";
import { updateProjectData } from "~/utils/projectDataManager";
import "~/styles/easyButton.css";

// 成本计算表初始数据
const initialData: CostTableRow[] = [
  { item: "钻孔", unit: "m", price: "21", quantity: "0", total: 0 },
  { item: "炸药", unit: "kg", price: "12", quantity: "0", total: 0 },
  { item: "雷管", unit: "支", price: "23", quantity: "0", total: 0 },
  { item: "导爆索", unit: "m", price: "3", quantity: "0", total: 0 },
  { item: "人工费", unit: "台班", price: "300", quantity: "15", total: 4500 },
  { item: "机械费", unit: "台班", price: "0", quantity: "0", total: 0 },
  { item: "喷砼超耗", unit: "m³", price: "0", quantity: "0", total: 0 },
  { item: "其他项目1", unit: "自定义", price: "0", quantity: "0", total: 0 },
  { item: "其他项目2", unit: "自定义", price: "0", quantity: "0", total: 0 },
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
  // 优先从 sessionStorage 读取数据，没有则用 initialData
  const [data, setData] = useState<CostTableRow[]>(() => {
    const storage = sessionStorage.getItem('costTableData');
    try {
      if (storage) {
        const parsedData = JSON.parse(storage) as CostTableRow[];
        // 检查并更新旧数据：将"超耗"改为"喷砼超耗"，单位改为"m³"
        const updatedData = parsedData.map((row) => {
          if (row.item === "超耗") {
            return { ...row, item: "喷砼超耗", unit: "m³" };
          }
          return row;
        });
        return updatedData;
      }
      return initialData;
    } catch (e) {
      return initialData;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 组件挂载时检查并更新旧数据
  useEffect(() => {
    const hasOldData = data.some(row => row.item === "超耗");
    if (hasOldData) {
      const updatedData = data.map((row) => {
        if (row.item === "超耗") {
          return { ...row, item: "喷砼超耗", unit: "m³" };
        }
        return row;
      });
      setData(updatedData);
    }
  }, []); // 只在组件挂载时执行一次

  // 每次 data 变更时，自动存入 sessionStorage
  useEffect(() => {
    sessionStorage.setItem('costTableData', JSON.stringify(data));
  }, [data]);

  // 组件挂载时自动加载工作量数据
  useEffect(() => {
    console.log('CostTable组件挂载，开始加载工作量数据');

    const loadWorkloadData = async () => {
      const projectId = sessionStorage.getItem('projectId');
      if (!projectId || projectId === 'undefined' || projectId === 'null') {
        console.log('项目ID不存在，跳过自动加载工作量数据');
        return;
      }

      try {
        console.log('自动加载工作量数据，项目ID:', projectId);
        
        // 第一步：调用 holes-info 接口获取炮孔信息
        const holesInfoResponse = await costApi.getHolesInfo(projectId);
        console.log('获取炮孔信息响应:', holesInfoResponse);
        
        if (holesInfoResponse.data && holesInfoResponse.data.code === 1 && holesInfoResponse.data.data) {
          const holesInfo = holesInfoResponse.data.data;
          
          console.log('获取炮孔信息成功:', holesInfo);
          
          // 更新表格数据，显示工作量
          setData((prevData: CostTableRow[]) => {
            const updatedData = [...prevData];
            
            // 更新前4项的工作量（从 holes-info 接口获取）
            if (holesInfo.totalDrillingLength !== undefined && holesInfo.totalDrillingLength !== null) {
              updatedData[0].quantity = holesInfo.totalDrillingLength.toFixed(2);
              console.log('自动加载钻孔工作量:', holesInfo.totalDrillingLength);
            }
            if (holesInfo.totalExplosiveWeight !== undefined && holesInfo.totalExplosiveWeight !== null) {
              updatedData[1].quantity = holesInfo.totalExplosiveWeight.toFixed(2);
              console.log('自动加载炸药工作量:', holesInfo.totalExplosiveWeight);
            }
            // 🔧 修正：detonating 对应"雷管"的"工作量或消耗量"，totalHoleCount 对应"导爆索"的"工作量或消耗量"
            if (holesInfo.detonating !== undefined && holesInfo.detonating !== null) {
              updatedData[2].quantity = holesInfo.detonating.toString();
              console.log('自动加载雷管工作量:', holesInfo.detonating);
            }
            if (holesInfo.totalHoleCount !== undefined && holesInfo.totalHoleCount !== null) {
              updatedData[3].quantity = holesInfo.totalHoleCount.toFixed(2);
              console.log('自动加载导爆索工作量:', holesInfo.totalHoleCount);
            }
            
            return updatedData;
          });
          console.log('工作量数据自动加载完成');
        } else {
          const errorMsg = holesInfoResponse.data?.msg || '获取炮孔信息失败';
          console.warn('获取炮孔信息失败:', errorMsg);
          // 不显示错误，因为这是自动加载，用户可能还没有完成炮孔布置
        }
      } catch (error) {
        console.error('自动加载工作量数据失败:', error);
        // 不显示错误，因为这是自动加载，用户可能还没有完成炮孔布置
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
    const projectId = sessionStorage.getItem('projectId');
    if (!projectId || projectId === 'undefined' || projectId === 'null') {
      return '请先保存工程信息';
    }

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
    if (!data[4].price || parseFloat(data[4].price as string) <= 0) {
      return '请填写人工费单价';
    }
    if (!data[4].quantity || parseFloat(data[4].quantity) <= 0) {
      return '请填写人工数';
    }

    return null;
  };

  // 构建API请求数据
  const buildRequestData = async (): Promise<BlastCostCalculationRequest> => {
    const rawProjectId = sessionStorage.getItem('projectId');
    const projectId = rawProjectId ? String(rawProjectId) : '';
    if (!projectId) {
      throw new Error('请先保存工程信息');
    }

    // 第一步：获取炮孔信息
    const holesInfoResponse = await costApi.getHolesInfo(projectId);
    
    if (!holesInfoResponse.data || holesInfoResponse.data.code !== 1 || !holesInfoResponse.data.data) {
      const errorMsg = holesInfoResponse.data?.msg || '获取炮孔信息失败';
      throw new Error(errorMsg);
    }

    const holesInfo = holesInfoResponse.data.data;

    // 第二步：构建成本计算请求数据
    return {
      id: null,
      userId: null,
      drillingUnitPrice: parseFloat(data[0].price as string) || 0,
      explosivesUnitPrice: parseFloat(data[1].price as string) || 0,
      detonatorPrice: parseFloat(data[2].price as string) || 0,
      detonatingCordPrice: parseFloat(data[3].price as string) || 0,
      laborCost: parseFloat(data[4].price as string) || 0,
      projectId: projectId,
      laborNum: parseFloat(data[4].quantity) || 0,
      // 从 holes-info 接口获取的炮孔数据
      // 🔧 修正：detonating 对应"雷管"的"工作量或消耗量"，totalHoleCount 对应"导爆索"的"工作量或消耗量"
      totalDrillingLength: holesInfo.totalDrillingLength,
      totalExplosiveWeight: holesInfo.totalExplosiveWeight,
      totalHoleCount: holesInfo.totalHoleCount, // 导爆索
      detonating: holesInfo.detonating, // 雷管
      // 以下字段由后端计算，传null
      totalDrillingPrice: null,
      totalExplosivesPrice: null,
      totalDetonatorPrice: null,
      totalDetonatingCordPrice: null,
      totalLaborCost: null,
      totalPrice: null,
      comprehensiveUnitPrice: null
    };
  };

  // 调用后端API计算成本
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
      
      // 构建请求数据（会自动调用 holes-info 接口获取炮孔数据）
      const requestData = await buildRequestData();
      console.log('成本计算请求数据:', requestData);
      
      // 调用成本计算接口
      const response = await costApi.calculateBlastCost(requestData);
      console.log('成本计算响应:', response);
      
      if (response.data && response.data.code === 1 && response.data.data) {
        const result = response.data.data;
        
        console.log('后端返回的完整数据:', result);
        
        // 更新表格数据，包括工作量和总价
        const updatedData = [...data];
        
        // 更新前4项的工作量（使用 holes-info 接口返回的数据，或使用响应中的字段）
        // 优先使用响应中的字段，如果没有则使用请求数据中的字段
        // 🔧 修正：detonating 对应"雷管"的"工作量或消耗量"，totalHoleCount 对应"导爆索"的"工作量或消耗量"
        const drillingQuantity = result.totalDrillingLength ?? result.drillingQuantity ?? requestData.totalDrillingLength;
        const explosivesQuantity = result.totalExplosiveWeight ?? result.explosivesQuantity ?? requestData.totalExplosiveWeight;
        const detonatorQuantity = result.detonating ?? result.detonatorQuantity ?? requestData.detonating;
        const detonatingCordQuantity = result.totalHoleCount ?? result.detonatingCordQuantity ?? requestData.totalHoleCount;
        
        if (drillingQuantity !== undefined && drillingQuantity !== null) {
          updatedData[0].quantity = drillingQuantity.toFixed(2);
          console.log('钻孔工作量更新:', drillingQuantity);
        }
        if (explosivesQuantity !== undefined && explosivesQuantity !== null) {
          updatedData[1].quantity = explosivesQuantity.toFixed(2);
          console.log('炸药工作量更新:', explosivesQuantity);
        }
        if (detonatorQuantity !== undefined && detonatorQuantity !== null) {
          updatedData[2].quantity = detonatorQuantity.toString();
          console.log('雷管工作量更新:', detonatorQuantity);
        }
        if (detonatingCordQuantity !== undefined && detonatingCordQuantity !== null) {
          updatedData[3].quantity = detonatingCordQuantity.toFixed(2);
          console.log('导爆索工作量更新:', detonatingCordQuantity);
        }
        
        // 更新总价（由后端计算）
        updatedData[0].total = result.totalDrillingPrice;
        updatedData[1].total = result.totalExplosivesPrice;
        updatedData[2].total = result.totalDetonatorPrice;
        updatedData[3].total = result.totalDetonatingCordPrice;
        updatedData[4].total = result.totalLaborCost;
        
        setData(updatedData);
        // 同步到 sessionStorage
        sessionStorage.setItem('costTableData', JSON.stringify(updatedData));
        
        // 更新 ProjectData
        updateProjectData({
          totalAmountDetonators: detonatorQuantity ? parseFloat(detonatorQuantity.toString()) : undefined,
          cost: result.totalPrice
        });
        
        console.log('成本计算完成，更新后的表格数据:', updatedData);
        console.log('成本计算完成:', {
          totalPrice: result.totalPrice,
          comprehensiveUnitPrice: result.comprehensiveUnitPrice,
          quantities: {
            drilling: drillingQuantity,
            explosives: explosivesQuantity,
            detonator: detonatorQuantity,
            detonatingCord: detonatingCordQuantity
          }
        });
      } else {
        const errorMsg = response.data?.msg || '服务器返回数据格式错误';
        console.error('服务器返回错误:', errorMsg);
        setError(errorMsg);
      }
    } catch (error: any) {
      console.error('成本计算失败:', error);
      
      // 根据错误类型显示不同的错误信息
      if (error.message?.includes('请先保存工程信息')) {
        setError('请先保存工程信息');
      } else if (error.message?.includes('获取炮孔信息失败')) {
        setError('获取炮孔信息失败，请先完成炮孔布置');
      } else if (error.message?.includes('项目Id不存在')) {
        setError('项目Id不存在，请先保存项目');
      } else if (error.response?.status === 401) {
        setError('登录已过期，请重新登录');
      } else if (error.response?.status === 500) {
        setError('服务器内部错误，请稍后重试');
      } else if (error.code === 'NETWORK_ERROR') {
        setError('网络连接失败，请检查网络设置');
      } else {
        const errorMsg = error.message || error.response?.data?.msg || '成本计算失败，请重试';
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div style={{ width: "100%", maxWidth: "900px", margin: "0 auto" }}>
        <TableContainer
          component={Paper}
          style={{
            borderRadius: "8px",
            boxShadow: "0 2px 10px rgba(0, 0, 0, 0.08)",
            overflow: "hidden"
          }}
        >
          <Table
            sx={{
              minWidth: "auto",
              tableLayout: "fixed",
              width: "100%",
              borderCollapse: "collapse"
            }}
            size="small"
            aria-label="成本计算表"
          >
            <TableHead style={{ backgroundColor: "#f5f5f5" }}>
              <TableRow>
                {["项目", "计量单位", "单价(元)", "工作量或消耗量", "合价"].map((header, idx) => (
                  <TableCell
                    key={header}
                    align="center"
                    sx={{
                      padding: "10px 6px",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#111827",
                      borderRight: idx === 4 ? "none" : "1px solid #e0e0e0",
                      borderBottom: "1px solid #e0e0e0",
                      width: idx === 0 ? "22%" : idx === 1 ? "18%" : "20%"
                    }}
                  >
                    {header}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((row: CostTableRow, index: number) => (
                <TableRow key={index}>
                  <TableCell
                    align="center"
                    sx={{
                      padding: "10px 8px",
                      fontSize: "13px",
                      fontWeight: 500,
                      color: "#2c3e50",
                      borderRight: "1px solid #e0e0e0",
                      borderBottom: "1px solid #e0e0e0",
                      backgroundColor: "#fff"
                    }}
                  >
                    {row.item}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      padding: "10px 6px",
                      fontSize: "13px",
                      borderRight: "1px solid #e0e0e0",
                      borderBottom: "1px solid #e0e0e0",
                      backgroundColor: "#fff"
                    }}
                  >
                    {row.unit}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      padding: 0,
                      fontSize: "13px",
                      borderRight: "1px solid #e0e0e0",
                      borderBottom: "1px solid #e0e0e0",
                      backgroundColor: "#fff"
                    }}
                  >
                    <input
                      type="number"
                      value={row.price}
                      onChange={(e) => handleChange(index, "price", e.target.value)}
                      style={{
                        width: "100%",
                        border: "none",
                        textAlign: "center",
                        fontSize: "13px",
                        padding: "10px 0",
                        outline: "none",
                        backgroundColor: "transparent",
                        color: "#111827"
                      }}
                    />
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      padding: 0,
                      fontSize: "13px",
                      borderRight: "1px solid #e0e0e0",
                      borderBottom: "1px solid #e0e0e0",
                      backgroundColor: "#fff"
                    }}
                  >
                    <input
                      type="number"
                      value={row.quantity}
                      onChange={(e) => handleChange(index, "quantity", e.target.value)}
                      style={{
                        width: "100%",
                        border: "none",
                        textAlign: "center",
                        fontSize: "13px",
                        padding: "10px 0",
                        outline: "none",
                        backgroundColor: "transparent",
                        color: "#111827"
                      }}
                    />
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      padding: "10px 6px",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#111",
                      borderBottom: "1px solid #e0e0e0",
                      backgroundColor: "#fff"
                    }}
                  >
                    {row.total.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow sx={{ backgroundColor: "#f8f9fa" }}>
                <TableCell
                  colSpan={4}
                  align="right"
                  sx={{
                    padding: "14px 15px",
                    fontSize: "15px",
                    fontWeight: 600,
                    color: "#2c3e50",
                    borderRight: "1px solid #e0e0e0",
                    borderBottom: "1px solid #e0e0e0"
                  }}
                >
                  成本合计：
                </TableCell>
                <TableCell
                  align="center"
                  sx={{
                    padding: "14px 15px",
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#111",
                    borderBottom: "1px solid #e0e0e0"
                  }}
                >
                  {totalCost.toFixed(2)}
                </TableCell>
              </TableRow>
              <TableRow sx={{ backgroundColor: "#f8f9fa" }}>
                <TableCell
                  colSpan={4}
                  align="right"
                  sx={{
                    padding: "14px 15px",
                    fontSize: "15px",
                    fontWeight: 600,
                    color: "#2c3e50",
                    borderRight: "1px solid #e0e0e0"
                  }}
                >
                  综合单价：
                </TableCell>
                <TableCell
                  align="center"
                  sx={{
                    padding: "14px 15px",
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#111"
                  }}
                >
                  {avgPrice}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </div>
      
      {/* 错误信息显示 */}
      {error && (
        <div style={{
          width: "100%",
          maxWidth: "900px",
          margin: "16px auto 0 auto",
          padding: "12px 16px",
          backgroundColor: "#fee",
          border: "1px solid #fcc",
          borderRadius: "6px",
          color: "#c33",
          fontSize: "14px",
          textAlign: "center"
        }}>
          {error}
        </div>
      )}
      
      {/* 加载状态显示 */}
      {loading && (
        <div style={{
          width: "100%",
          maxWidth: "900px",
          margin: "16px auto 0 auto",
          padding: "12px 16px",
          backgroundColor: "#e8f4fd",
          border: "1px solid #bee5eb",
          borderRadius: "6px",
          color: "#0c5460",
          fontSize: "14px",
          textAlign: "center"
        }}>
          正在计算成本，请稍候...
        </div>
      )}
      <div style={{ margin: '30px 0', display: 'flex', justifyContent: 'center' }}>
        <button
          className={`btn btn-primary btn-3d btn-full-width${loading ? " btn-loading" : ""}`}
          style={{
            letterSpacing: '0.2em',
            fontWeight: 900,
            textTransform: 'uppercase',
          }}
          onClick={calculateCostFromServer}
          disabled={loading}
        >
          {loading ? '计算中...' : '计算成本'}
        </button>
        <button
          className="btn btn-outline btn-outline-danger"
          style={{
            flex: "1 1 200px",
            minWidth: "180px",
            fontSize: "16px",
            fontWeight: 600,
            letterSpacing: "0.05em",
            display: "none"
          }}
          onClick={() => {
            const cleared = data.map((row: CostTableRow, idx: number) => {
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
            // 新增：同步到 sessionStorage
            sessionStorage.setItem('costTableData', JSON.stringify(cleared));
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
          padding: "1.4rem 1.5rem",
        }}
      >
        <Block
          $style={{
            fontSize: "18px",
            color: "#1a1a1a",
            // borderBottom: "2px solid rgb(41, 49, 55)", // 移除横线，风格统一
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
      <Scrollable>
        <Block padding={"0 1.5rem"}>
          <CostTable />
        </Block>
      </Scrollable>
    </Block>
  );
}