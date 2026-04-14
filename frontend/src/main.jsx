import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./components/auth/AuthContext.jsx";
import "./index.css";

// Legacy client-side auth storage keys are removed permanently.
localStorage.removeItem("maqola_users_v1");
localStorage.removeItem("maqola_session_v1");

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
