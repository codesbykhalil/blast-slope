// import React from "react";
// import { Table, TableProps } from "baseui/table";
// import { useStyletron } from "styletron-react";
// import useTableDataStore from "~/store/tableDataStore";
// import { TableComponentProps } from "../types";

// // 表格组件
// const TableComponent: React.FC<TableComponentProps> = () => {
//   const [css] = useStyletron();
//   const { tableData } = useTableDataStore();
  
//   // 如果没有数据，不渲染
//   if (!tableData || tableData.length === 0) return null;
  
//   const columns = Object.keys(tableData[0]).map((key) => key);
//   const data = tableData.map((item) => Object.values(item));
  
//   // 表格属性，包括正确的覆盖类型
//   const tableProps: TableProps = {
//     columns,
//     data,
//     overrides: {
//       Root: {
//         style: {
//           borderRadius: "8px",
//           overflow: "hidden",
//           border: "1px solid #e6e6e6",
//         },
//       },
//       TableHeadCell: {
//         style: {
//           backgroundColor: "#f3f4f6",
//           color: "#4b5563",
//           fontWeight: 500,
//           fontSize: "14px",
//           padding: "0.75rem 1rem",
//         },
//       },
//       TableBodyCell: {
//         style: {
//           fontSize: "14px",
//           padding: "0.75rem 1rem",
//           color: "#333",
//         },
//       },
//     }
//   }as TableProps;
  
//   return (
//     <div
//       className={css({
//         marginTop: "1rem",
//         marginBottom: "1rem",
//         backgroundColor: "white",
//         borderRadius: "8px",
//         padding: "1rem",
//         boxShadow: "0px 2px 4px rgba(0, 0, 0, 0.05)",
//         border: "1px solid #e6e6e6",
//       })}
//     >
//       <h3
//         className={css({
//           margin: "0 0 1rem 0",
//           fontSize: "16px",
//           fontWeight: 500,
//           color: "#333",
//         })}
//       >
//         岩性参数表
//       </h3>
//       <Table {...tableProps} />
//     </div>
//   );
// };

// export default TableComponent;
