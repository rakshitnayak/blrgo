import { lazy, Suspense, useEffect, useState } from "react";
import type { Network, Route } from "./types";
import "./guide.css";

const MetroMap = lazy(() => import("./components/MetroMap").then(({ MetroMap }) => ({ default: MetroMap })));

const pairs = [
  ["KGWA", "WHTM", "Majestic to Whitefield"],
  ["KGWA", "ETCT", "Majestic to Electronic City"],
  ["KGWA", "MAGR", "Majestic to MG Road"],
  ["IDN", "WHTM", "Indiranagar to Whitefield"],
  ["JYN", "ETCT", "Jayanagar to Electronic City"],
  ["YPM", "SBJT", "Yeshwantpur to Central Silk Board"],
];

export function guides(network: Network) {
  return [
    ...network.lines.map(line => ({
      path: line.id + "-line", label: line.name, line,
      from: line.stationIds[0], to: line.stationIds.at(-1)!,
    })),
    ...pairs.map(([from, to, label]) => ({
      path: label.toLowerCase().replaceAll(" ", "-"), label, from, to, line: null,
    })),
  ];
}

export function GuideLinks({ network, current }: { network: Network; current?: string }) {
  const links = guides(network).filter(g => g.path !== current);
  return <nav className="guide-links" aria-label="Bengaluru metro guides">
    {["Metro lines", "Popular routes"].map((title, index) => <div key={title}>
      <strong>{title}</strong>
      {links.filter(g => Boolean(g.line) === (index === 0)).map(g =>
        <a key={g.path} href={"/" + g.path}>{g.line && <i style={{ background: g.line.color }} />}{g.label}</a>)}
    </div>)}
  </nav>;
}

export function Guide({ network, path, trip, mounted }: {
  network: Network; path: string; trip: Route | null; mounted: boolean;
}) {
  const guide = guides(network).find(g => g.path === path);
  const [route, setRoute] = useState(trip);
  const [failed, setFailed] = useState(false);
  const { from, to } = guide ?? {};
  useEffect(() => {
    if (trip || !from || !to) return;
    fetch("/api/routes?from=" + from + "&to=" + to)
      .then(res => { if (!res.ok) throw Error(); return res.json(); })
      .then(setRoute).catch(() => setFailed(true));
  }, [from, to, trip]);
  if (!guide || !route) return <p>{failed || !guide ? "Guide unavailable." : "Loading guide…"} <a href="/">BLRGo home</a></p>;
  const { line, label } = guide;
  return <main className="guide">
    <header><a className="brand" href="/">BLRGo</a><a href="/">Journey planner</a></header>
    <p className="section-label">Bengaluru · Namma Metro</p>
    <h1>{label}{line ? " stations" : " by metro"}</h1>
    <p>{route.origin.name} to {route.destination.name}</p>
    <div className="guide-stats">
      <b>{route.stops.length} stations</b><b>About {route.durationMinutes} min</b>
      <b>₹{route.fareRupees} {route.fareSource.startsWith("Estimated") ? "estimated fare" : "token fare"}</b>
      <b>{route.interchangeCount ? route.interchangeCount + " transfer" + (route.interchangeCount > 1 ? "s" : "") : "Direct train"}</b>
    </div>
    <div className="guide-body">
      <section>
        {route.segments.map(segment => <article key={segment.from.id}>
          <h2><i style={{ background: segment.color }}/><a href={"/" + segment.line + "-line"}>{segment.lineName}</a></h2>
          <p>Board at {segment.from.name} towards {segment.direction}. Get off at {segment.to.name}.</p>
          <ol>{segment.stops.map(stop => <li key={stop.id}>{stop.name}
            {stop.lines.filter(id => id !== segment.line).map(id =>
              <a key={id} href={"/" + id + "-line"}>Change for {network.lines.find(l => l.id === id)?.name}</a>)}
          </li>)}</ol>
        </article>)}
        <small>{route.fareSource}. Times are approximate. Check current fares and service with BMRCL.</small>
      </section>
      <aside>
        <div className="map-card"><Suspense fallback={null}>{mounted && <MetroMap guide network={network} route={route} nearestStation={null} userLocation={null}/>}</Suspense></div>
        <a className="guide-plan" href={"/?from=" + from + "&to=" + to + "#planner"}>Plan this trip</a>
      </aside>
    </div>
    <GuideLinks network={network} current={path}/>
  </main>;
}
