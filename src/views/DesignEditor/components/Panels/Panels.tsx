import PanelItem from "./PanelItem"
import PanelsList from "./PanelsList"
import { PANEL_NAV_WIDTH } from "./layout"

function Panels() {
  return (
    <div
      style={{
        position: "relative",
        width: `${PANEL_NAV_WIDTH}px`,
        flex: `0 0 ${PANEL_NAV_WIDTH}px`,
        height: "100%",
        display: "flex",
        zIndex: 30,
        overflow: "visible",
      }}
    >
      <PanelsList />
      <PanelItem />
    </div>
  )
}

export default Panels
