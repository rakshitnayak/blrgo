import { readFile, writeFile, mkdir } from "node:fs/promises";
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
  const { guides, stationPath } = await vite.ssrLoadModule("/src/Guide.tsx");
  const { findRoute } = await vite.ssrLoadModule("../server/metro.ts");
  const html = await readFile("dist/index.html", "utf8");
  const root = '<div id="root"></div>';
  if (!html.includes(root)) throw new Error("Missing planner root");
  const base = "https://blrgo.vercel.app/";
  const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  const pages = [...guides(network), ...network.stations.map(station => ({ station, path: stationPath(station) }))];
  if (new Set(pages.map(p => p.path)).size !== pages.length) throw Error("Duplicate guide URL");
  for (const guide of [null, ...pages]) {
    const path = guide?.path ?? "";
    const station = guide?.station;
    const trip = guide && !station ? findRoute(guide.from, guide.to) : null;
    let template = html;
    if (guide) {
      if (!station && (!trip || trip.origin.id !== guide.from || trip.destination.id !== guide.to ||
          (guide.line && guide.line.stationIds.join() !== trip.stops.map(s => s.id).join()))) {
        throw Error("Invalid route for " + path);
      }
      const title = escape((station ? station.name + " Metro Station, Bengaluru" :
        guide.label + (guide.line ? " Metro Stations & Map" : " Metro Route & Fare")) + " | BLRGo");
      const lineNames = network.lines.filter(l => station?.lines.includes(l.id)).map(l => l.name);
      const description = escape(station
        ? `Find ${station.name} on the ${lineNames.join(" and ")} of Bengaluru’s Namma Metro. See nearby stops, directions and the station map, or plan a trip from here.`
        : `${trip.origin.name} to ${trip.destination.name} on Namma Metro. See all ${trip.stops.length} stations, the route map, transfers and estimated travel time of ${trip.durationMinutes} minutes.`);
      template = html.replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
        .replace(/(<meta (?:name|property)="(?:og:|twitter:)?description" content=")[^"]+/g, "$1" + description)
        .replace(/(<meta (?:name|property)="(?:og:|twitter:)title" content=")[^"]+/g, "$1" + title)
        .replaceAll(base + '"', base + path + '"')
        .replace(/<script type="application\/ld\+json">[^]*?<\/script>/g, "");
      await mkdir("dist/" + path, { recursive: true });
    }
    const props = { initialNetwork: network, path, trip };
    const markup = renderToString(createElement(App, props));
    const snapshot = JSON.stringify(props).replaceAll("<", "\\u003c");
    await writeFile(`dist/${path ? path + "/" : ""}index.html`, template.replace(root, () =>
      `<div id="root">${markup}</div><script type="application/json" id="network-data">${snapshot}</script>`
    ));
  }
  const urls = ["", ...pages.map(g => g.path)].map(path => `  <url><loc>${base}${path}</loc></url>`);
  await writeFile("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>\n`);
} finally {
  await vite.close();
}
