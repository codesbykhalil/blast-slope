import PanelItem from "./PanelItem"
import PanelsList from "./PanelsList"

function Panels() {
  return (
    <div
      style={{
        position: "relative",
        width: "80px",
        flex: "0 0 80px",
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
