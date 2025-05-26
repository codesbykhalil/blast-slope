import React from "react";
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import { HeaderProps } from "../types";

const Header: React.FC<HeaderProps> = ({ setIsSidebarOpen }) => {
  return (
    <Block
      $style={{
        display: "flex",
        alignItems: "center",
        fontWeight: 500,
        justifyContent: "space-between",
        padding: "1.4rem 1.5rem",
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
        }}>8</span>
        <span style={{
          fontSize: "20px",
          fontWeight: "bold",
        }}>现场工况与参数设计</span>
      </Block>
      <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
        <AngleDoubleLeft size={18} />
      </Block>
    </Block>
  );
};

export default Header;
