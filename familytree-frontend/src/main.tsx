import React from "react";
import ReactDOM from "react-dom/client";
import * as Sentry from "@sentry/react";
import App from "./App";
import { environment, sentry_dsn } from "./constants/Strings";
import "./styles/theme.scss";
import "react-toastify/dist/ReactToastify.css";

if (sentry_dsn) {
  Sentry.init({ dsn: sentry_dsn, environment, tracesSampleRate: 0.1, sendDefaultPii: false });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Sentry.ErrorBoundary fallback={<p className="p-4">Something went wrong. Please reload the page.</p>}>
      <App />
    </Sentry.ErrorBoundary>
  </React.StrictMode>,
);
