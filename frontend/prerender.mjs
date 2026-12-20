import { readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

// Render the same component and network the browser will hydrate.
const vite = await createServer({
  configFile: false,
  esbuild: { jsx: "automatic" },
  server: { middlewareMode: true, hmr: false, watch: null },
});
try {
  const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
  const data = JSON.parse(await readFile("../backend/src/main/resources/data/network.json", "utf8"));
  const network = { meta: data.meta, lines: data.lines, stations: data.stations, connections: [] };
  const markup = renderToString(createElement(App, { initialNetwork: network }));
  const snapshot = JSON.stringify(network).replaceAll("<", "\\u003c");
  const html = await readFile("dist/index.html", "utf8");
  const root = '<div id="root"></div>';
  if (!html.includes(root)) throw new Error("Missing planner root");
  await writeFile("dist/index.html", html.replace(root, () =>
    `<div id="root">${markup}</div><script type="application/json" id="network-data">${snapshot}</script>`
  ));
} finally {
  await vite.close();
}
