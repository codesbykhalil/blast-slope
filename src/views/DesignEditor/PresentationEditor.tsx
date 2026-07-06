import Navbar from "./components/Navbar"
import Panels from "./components/Panels"
import Canvas from "./components/Canvas"
import EditorContainer from "./components/EditorContainer"

function PresentationEditor() {
  return (
    <>
      <EditorContainer>
        <Navbar />
        <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>
          <Panels />
          <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <Canvas />
          </div>
        </div>
      </EditorContainer>
    </>
  )
}

export default PresentationEditor
