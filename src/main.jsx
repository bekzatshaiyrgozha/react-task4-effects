import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { store } from "./app/store";
import { AuthProvider } from "./auth/AuthContext";
import App from "./App";
import { listenForConnectivity, listenForInstallPrompt, registerServiceWorker } from "./pwa/pwa";

listenForConnectivity();
listenForInstallPrompt();
registerServiceWorker();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Provider>
  </StrictMode>,
);
