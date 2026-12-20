import React from "react";
import ReactDOM from "react-dom/client";
import { inject } from "@vercel/analytics";
import App from "./App";
import "./styles.css";

const root = document.getElementById("root")!;
const snapshot = document.getElementById("network-data")?.textContent;
const app = (
  <React.StrictMode>
    <App initialNetwork={snapshot ? JSON.parse(snapshot) : null} />
  </React.StrictMode>
);
if (snapshot) ReactDOM.hydrateRoot(root, app);
else ReactDOM.createRoot(root).render(app);

inject();
