import Graphic from "./Graphic"

import Video from "./Video"
import useEditorType from "~/hooks/useEditorType"

export default function () {
  const editorType = useEditorType()

  if (editorType === "NONE") {
    return <></>
  }  else if (editorType === "VIDEO") {
    return <Video />
  } else {
    return <Graphic />
  }
}
