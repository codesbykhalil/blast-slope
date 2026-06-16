import PanelItem from "./PanelItem"
import PanelsList from "./PanelsList"
import BlastArea from "./panelItems/BlastArea"

function Panels() {
  return (
    <>
      <PanelsList />
      <PanelItem />
      <div style={{ position: "absolute", left: "-10000px", top: 0, width: 0, height: 0 }}>
        <BlastArea mode="tailOnly" embedded portalHost />
      </div>
    </>
  )
}

export default Panels
