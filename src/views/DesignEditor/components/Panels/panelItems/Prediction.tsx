import { Button, SIZE } from "baseui/button"
import { useStyletron } from "styletron-react"
import { useEditor } from "@layerhub-io/react"
import { FontItem } from "~/interfaces/common"
import { loadFonts } from "~/utils/fonts"
import { Block } from "baseui/block"
import AngleDoubleLeft from "~/components/Icons/AngleDoubleLeft"
import Scrollable from "~/components/Scrollable"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import useTableDataStore from "~/store/tableDataStore"
import { Modal } from "baseui/modal"
import React from "react"
import titleBg from "~/assets/images/title/title.png"

// 导入本地字体文件
import notoSansSCRegular from "~/assets/fonts/Noto_Sans_SC/static/NotoSansSC-Regular.ttf"
import notoSansSCMedium from "~/assets/fonts/Noto_Sans_SC/static/NotoSansSC-Medium.ttf"
import notoSansSCBold from "~/assets/fonts/Noto_Sans_SC/static/NotoSansSC-Bold.ttf"
import mfJianHei from "~/assets/fonts/MFJianHei_Noncommercial-Regular.ttf"
import { size } from "lodash"
import { height } from "@mui/system"
import { AlignCenter } from "lucide-react"

export default function () {
  const editor = useEditor()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const tableData = useTableDataStore((state) => state.tableData)
  const [isOpen, setIsOpen] = React.useState(false)

  React.useEffect(() => {
    const fonts: FontItem[] = [
      {
        name: "Noto Sans SC Regular",
        url: notoSansSCRegular
      },
      {
        name: "Noto Sans SC Medium",
        url: notoSansSCMedium
      },
      {
        name: "Noto Sans SC Bold",
        url: notoSansSCBold
      },
      {
        name: "MFJianHei",
        url: mfJianHei
      }
    ]
    loadFonts(fonts)
  }, [])

  return (
    <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Block $style={{
        display: "flex",
        alignItems: "center",
        fontWeight: 500,
        justifyContent: "space-between",
        padding: "1.4rem 1.5rem",
      }}>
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
          }}>13</span>
          <span style={{
            fontSize: "20px",
            fontWeight: "bold",
          }}>爆破效果预测</span>
        </Block>
        <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
          <AngleDoubleLeft size={18} />
        </Block>
      </Block>
      
      <Scrollable>
        <div style={{ padding: "0 1.5rem" }}>
          <div style={{ marginBottom: "20px" }}>
            <h3 style={{ color: "#333", marginBottom: "10px", display: "flex", alignItems: "center" }}>
              <span style={{ width: "6px", height: "16px", backgroundColor: "rgb(41, 49, 55)", borderRadius: "3px", display: "inline-block", marginRight: "8px" }}></span>
              <strong>线性超挖预测值为：</strong>
            </h3>
            <input
              style={{
                width: "100%",
                padding: "8px",
                border: "1px solid #ddd",
                borderRadius: "4px",
                marginTop: "10px"
              }}
              value="0"
              readOnly
            />
          </div>

          <div style={{ marginBottom: "20px" }}>
            <h3 style={{ color: "#333", marginBottom: "10px", display: "flex", alignItems: "center" }}>
              <span style={{ width: "6px", height: "16px", backgroundColor: "rgb(41, 49, 55)", borderRadius: "3px", display: "inline-block", marginRight: "8px" }}></span>
              <strong>平均块度预测值为：</strong>
            </h3>
            <input
              style={{
                width: "100%",
                padding: "8px",
                border: "1px solid #ddd",
                borderRadius: "4px",
                marginTop: "10px"
              }}
              value="0"
              readOnly
            />
          </div>

          <div style={{ marginBottom: "20px" }}>
            <h3 style={{ color: "#333", marginBottom: "10px", display: "flex", alignItems: "center" }}>
              <span style={{ width: "6px", height: "16px", backgroundColor: "rgb(41, 49, 55)", borderRadius: "3px", display: "inline-block", marginRight: "8px" }}></span>
              <strong>最大块度预测值为：</strong>
            </h3>
            <input
              style={{
                width: "100%",
                padding: "8px",
                border: "1px solid #ddd",
                borderRadius: "4px",
                marginTop: "10px"
              }}
              value="0"
              readOnly
            />
          </div>

          <Button
            onClick={() => setIsOpen(true)}
            size={SIZE.compact}
            overrides={{
              Root: {
                style: {
                  width: "50%",
                  backgroundColor: "#00c4ee",
                  color: "white",
                  height: "40px",
                  display: "block",
                  margin: "20px auto",
                  ':hover': {
                    backgroundColor: "#00a6cc !important"
                  },
                  ':active': {
                    backgroundColor: "#00a6cc !important"
                  }
                }
              }
            }}
          >
            查看范围预测
          </Button>

          <Modal
            onClose={() => setIsOpen(false)}
            isOpen={isOpen}
            overrides={{
              DialogContainer: {
                style: {
                  backgroundColor: "rgba(255, 255, 255, 0.2)"
                }
              },
              Dialog: {
                style: {
                  width: "45vw",
                  height: "60vh",
                  display: "flex",
                  flexDirection: "column",
                  borderRadius: "10px",
                  backdropFilter: "blur(5px)",
                  backgroundColor: "transparent",
                  boxShadow: "rgba(0, 0, 0, 0.3) 2px 8px 8px",
                  border: "2px rgba(255,255,255,0.4) solid",
                  borderBottom: "2px rgba(40,40,40,0.35) solid",
                  borderRight: "2px rgba(40,40,40,0.35) solid"
                }
              }
            }}
          >
            <div style={{ padding: "15px", height: "100%", overflow: "auto", borderRadius: "8px" }}>
              <h2 style={{ 
                fontSize: "20px", 
                fontWeight: "bold", 
                marginBottom: "20px",
                color: "black",
                textAlign: "left"
              }}>爆破效果预测</h2>
              <div style={{ marginBottom: "20px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                  <thead>
                    <tr>
                      <th style={{ 
                        padding: "8px", 
                        border: "1px solid #5B9BD5", 
                        fontFamily: "'MFJianHei', sans-serif",
                        fontWeight: "normal",
                        fontSize:"18px",
                      }}>粒径</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",   }}>&lt;10cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",  }}>&lt;20cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",   }}>&lt;30cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",   }}>&lt;40cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",  }}>&lt;50cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5", }}>&lt;60cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",   }}>&lt;70cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",  }}>&lt;80cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",   }}>&lt;90cm</th>
                      <th style={{ padding: "8px", border: "1px solid #5B9BD5",   }}>&lt;100cm</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5",textAlign: "center",color: "black",fontFamily: "'MFJianHei', sans-serif", fontSize:"18px", fontWeight: "normal"}}>数值</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                      <td style={{ padding: "8px", border: "1px solid #5B9BD5", textAlign: "center" }}>0</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div style={{ 
                border: "1px solid #d4e3fc",
                padding: "15px",
              }}>
                <div style={{
                  display: "flex",
                  justifyContent: "center",
                  marginBottom: "20px",
                  // backgroundColor: "#1e90ff",
                  padding: "10px",
                  borderRadius: "4px"
                }}>
                  <h3 style={{ 
                    color: "#4da0e7",
                    textAlign: "center",
                    margin: "0px 10px 0 0",
                    padding: "0 0 0 20px",
                    fontSize: "20px",
                    position: "relative",
                    overflow: "hidden",
                    display: "inline-block",
                    background: `url(${titleBg})`,
                    backgroundSize: "100% 100%",
                    backgroundRepeat: "no-repeat",
                    border: "none",
                    boxShadow: "none",
                    textShadow: "0 0 10px rgba(255,255,255,0.3)",
                    minWidth: "300px",
                    fontFamily: "'MFJianHei', sans-serif"
                  }}>
                    <span style={{ 
                      position: "relative", 
                      zIndex: 2,
                      display: "inline-block",
                      padding: "0 10px 10px 0",
                      margin:"0 0 0 55px",
                    }}>掏槽爆破槽腔范围预测</span>
                  </h3>
                </div>
                <div style={{ 
                  height: "300px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  {/* 这里可以添加3D视图组件 */}
                  <div></div>
                </div>
              </div>
            </div>
          </Modal>
        </div>
      </Scrollable>
    </Block>
  )
}

interface TextComponent {
  id: string
  metadata: {
    preview: string
  }
}
function TextComponentItem({ component, onClick }: { component: any; onClick: (option: any) => void }) {
  const [css] = useStyletron()
  return (
    <div
      onClick={() => onClick(component.layers[0])}
      className={css({
        position: "relative",
        height: "84px",
        background: "#f8f8fb",
        cursor: "pointer",
        padding: "12px",
        borderRadius: "8px",
        overflow: "hidden",
        "::before:hover": {
          opacity: 1,
        },
      })}
    >
      <div
        className={css({
          backgroundImage: `linear-gradient(to bottom,
          rgba(0, 0, 0, 0) 0,
          rgba(0, 0, 0, 0.006) 8.1%,
          rgba(0, 0, 0, 0.022) 15.5%,
          rgba(0, 0, 0, 0.047) 22.5%,
          rgba(0, 0, 0, 0.079) 29%,
          rgba(0, 0, 0, 0.117) 35.3%,
          rgba(0, 0, 0, 0.158) 41.2%,
          rgba(0, 0, 0, 0.203) 47.1%,
          rgba(0, 0, 0, 0.247) 52.9%,
          rgba(0, 0, 0, 0.292) 58.8%,
          rgba(0, 0, 0, 0.333) 64.7%,
          rgba(0, 0, 0, 0.371) 71%,
          rgba(0, 0, 0, 0.403) 77.5%,
          rgba(0, 0, 0, 0.428) 84.5%,
          rgba(0, 0, 0, 0.444) 91.9%,
          rgba(0, 0, 0, 0.45) 100%)`,
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: 0,
          transition: "opacity 0.3s ease-in-out",
          height: "100%",
          width: "100%",
          ":hover": {
            opacity: 1,
          },
        })}
      ></div>
      <img
        src={component.preview}
        className={css({
          width: "100%",
          height: "100%",
          objectFit: "contain",
          pointerEvents: "none",
          verticalAlign: "middle",
        })}
      />
    </div>
  )
}
