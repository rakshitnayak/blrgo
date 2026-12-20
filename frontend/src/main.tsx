import React from "react";
import ReactDOM from "react-dom/client";
import { inject } from "@vercel/analytics";
import App from "./App";
import "./styles.css";

const root = document.getElementById("root")!;
const snapshot = document.getElementById("network-data")?.textContent;
const page = snapshot ? JSON.parse(snapshot) : { initialNetwork: null, path: location.pathname.replace(/^\/|\/$/g, "") };
const app = (
  <React.StrictMode>
    <App {...page} />
  </React.StrictMode>
);
if (snapshot) ReactDOM.hydrateRoot(root, app);
else ReactDOM.createRoot(root).render(app);

inject();
