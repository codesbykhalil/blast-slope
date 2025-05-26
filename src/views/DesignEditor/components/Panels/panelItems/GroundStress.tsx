import React from "react";
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft";
import { Button, SIZE } from "baseui/button";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { nanoid } from "nanoid";
import { ChevronLeft, ChevronRight } from "baseui/icon";
import { useGroundStressStore } from "~/store/groundStressStore";

export default function () {
    const setIsSidebarOpen = useSetIsSidebarOpen();
    // 使用zustand持久化store
    const tunnelDepthValue = useGroundStressStore(state => state.tunnelDepthValue);
    const stressValue = useGroundStressStore(state => state.stressValue);
    const setTunnelDepthValue = useGroundStressStore(state => state.setTunnelDepthValue);
    const setStressValue = useGroundStressStore(state => state.setStressValue);

    // 处理隧道埋深输入框的变化
    const handleTunnelDepthChange = (e: { target: { value: any; }; }) => {
        const value = e.target.value;
        setTunnelDepthValue(value);
        if (value) {
            const calculatedStress = (parseFloat(value) / 39.21569).toFixed(4);
            setStressValue(calculatedStress);
        } else {
            setStressValue('0');
        }
    };

    // 处理地应力输入框的变化
    const handleStressChange = (e: { target: { value: any; }; }) => {
        const value = e.target.value;
        setStressValue(value);
        if (value) {
            const calculatedDepth = (parseFloat(value) * 39.21569).toFixed(4);
            setTunnelDepthValue(calculatedDepth);
        } else {
            setTunnelDepthValue('0');
        }
    };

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
                    }}>5</span>
                    <span style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                    }}>隧道地应力</span>
                </Block>

                <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
                    <AngleDoubleLeft size={18} />
                </Block>
            </Block>

            <Block padding={"0 1.5rem"}>
                <Block>
                    <Block
                        $style={{
                            fontSize: "18px",
                            fontWeight: "bold",
                            marginBottom: "8px",
                            color: "#000000",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px"
                        }}
                    >
                        <span style={{
                            width: "6px",
                            height: "16px",
                            backgroundColor: "rgb(41, 49, 55)",
                            borderRadius: "3px",
                            display: "inline-block"
                        }}></span>
                        隧道中心到地表距离(隧道埋深或地应力2选1填写)：
                    </Block>
                    <div style={{ position: 'relative', display: 'inline-block' }}>
                        <input
                            type="text"
                            value={tunnelDepthValue}
                            onChange={handleTunnelDepthChange}
                            style={{
                                display: "block",
                                border: "1px solid black",
                                padding: "8px",
                                borderRadius: "8px",
                                margin: "6px", // 统一左右间距
                                width: "431px",
                                height: "48px",
                                marginBottom: "16px",
                                boxSizing: 'border-box', // 确保内边距和边框包含在宽度内
                                textAlign: 'center', // 文字居中
                                color: "rgb(66, 137, 208)", // 与其他输入框保持一致
                                fontSize: "16px" // 设置字体大小
                            }}
                        />
                        <span style={{ position: 'absolute', right: '16px', top: '40%', transform: 'translateY(-50%)' }}>m</span>
                    </div>
                </Block>
                <Block
                    $style={{
                        fontSize: "18px",
                        fontWeight: "bold",
                        marginBottom: "8px",
                        color: "#000000",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px"
                    }}
                >
                    <span style={{
                        width: "6px",
                        height: "16px",
                        backgroundColor: "rgb(41, 49, 55)",
                        borderRadius: "3px",
                        display: "inline-block"
                    }}></span>
                    该处最大地应力值(隧道埋深或地应力2选1填写)：
                </Block>
                <div style={{ position: 'relative', display: 'inline-block' }}>
                    <input
                        type="text"
                        value={stressValue}
                        onChange={handleStressChange}
                        style={{
                            display: "block",
                            border: "1px solid black",
                            padding: "8px",
                            borderRadius: "8px",
                            margin: "6px", // 统一左右间距
                            width: "431px",
                            height: "48px",
                            marginBottom: "16px",
                            boxSizing: 'border-box', // 确保内边距和边框包含在宽度内
                            textAlign: 'center', // 文字居中
                            color: "rgb(66, 137, 208)", // 与其他输入框保持一致
                            fontSize: "16px" // 设置字体大小
                        }}
                    />
                    <span style={{ position: 'absolute', right: '16px', top: '40%', transform: 'translateY(-50%)' }}>MPa</span>
                </div>
            </Block>
        </Block>
    );
}    