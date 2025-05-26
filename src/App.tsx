import React from "react";
import Router from "./Router";
import { Provider } from "react-redux";
import { store } from "./store/store";
import { editorFonts } from "~/constants/fonts";
import { Client as Styletron } from "styletron-engine-atomic";
import { Provider as StyletronProvider } from "styletron-react";
import { LightTheme, BaseProvider } from "baseui";
import { Provider as LayerhubProvider } from "@layerhub-io/react";
import ChatAssistant from "./components/ChatAssistant";

const engine = new Styletron();

function App() {
  return (
    <StyletronProvider value={engine}>
      <BaseProvider theme={LightTheme}>
        <LayerhubProvider
          config={{
            fonts: editorFonts,
          }}
        >
          {/* 路由和状态管路 */}
          <Provider store={store}>
            <Router />
            <ChatAssistant />
          </Provider>
        </LayerhubProvider>
      </BaseProvider>
    </StyletronProvider>
  );
}

export default App; 