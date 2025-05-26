import ReactDOM from "react-dom/client"
import Provider from "./Provider"
import Router from "./Router"
import Container from "./Container"
import "./styles/styles.css"
import { ToasterContainer } from 'baseui/toast'

//根组件
ReactDOM.createRoot(document.getElementById("root")!).render(
  <Provider>
    <Container>
      <ToasterContainer 
        autoHideDuration={3000} 
        overrides={{
          Root: {
            style: {
              zIndex: 9999
            }
          }
        }}
      />
      <Router />
    </Container>
  </Provider>
)
