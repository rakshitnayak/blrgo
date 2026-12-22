import { lazy, Suspense, useEffect, useState } from "react";
import type { Network, Route, Station } from "./types";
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

export function stationPath(station: Station) {
  const name = station.id === "KGWA" ? "Majestic" : station.name;
  return "stations/" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
}

export function guides(network: Network) {
  return [
    ...network.lines.map(line => ({
      path: line.id + "-line", label: line.name, line,
      from: line.stationIds[0], to: line.stationIds.at(-1)!,
    })),
    ...pairs.flatMap(([from, to, label]) => {
      const reverse = label.split(" to ").reverse().join(" to ");
      const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
      return [
        { path: slug(label), label, from, to, line: null, reverse: slug(reverse), inbound: false },
        { path: slug(reverse), label: reverse, from: to, to: from, line: null, reverse: slug(label), inbound: true },
      ];
    }),
  ];
}

export function GuideLinks({ network, current }: { network: Network; current?: string }) {
  const links = guides(network).filter(g => g.path !== current && !("inbound" in g && g.inbound));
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
  const station = network.stations.find(s => stationPath(s) === path);
  if (station) return <StationGuide network={network} station={station} mounted={mounted} />;
  if (!guide || !route) return <p>{failed || !guide ? "Guide unavailable." : "Loading guide…"} <a href="/">BLRGo home</a></p>;
  const { line, label } = guide;
  return <main className="guide">
    <header><a className="brand" href="/">BLRGo</a><a href="/">Journey planner</a></header>
    <p className="section-label">Bengaluru · Namma Metro</p>
    <h1>{label}{line ? " stations" : " by metro"}</h1>
    <p>{route.origin.name} to {route.destination.name}</p>
    {"reverse" in guide && <a className="return-trip" href={"/" + guide.reverse}>⇄ Return trip · {label.split(" to ").reverse().join(" to ")}</a>}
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
          <ol>{segment.stops.map(stop => <li key={stop.id}><a className="station-name" href={"/" + stationPath(stop)}>{stop.name}</a>
            {stop.lines.filter(id => id !== segment.line).map(id =>
              <a key={id} href={"/" + id + "-line"}>Connects to {network.lines.find(l => l.id === id)?.name}</a>)}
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

function StationGuide({ network, station, mounted }: { network: Network; station: Station; mounted: boolean }) {
  const lines = network.lines.filter(line => station.lines.includes(line.id));
  const byId = new Map(network.stations.map(s => [s.id, s]));
  const trips = guides(network).filter(g => !g.line && g.from === station.id);
  return <main className="guide station-guide">
    <header><a className="brand" href="/">BLRGo</a><a href="/">Journey planner</a></header>
    <p className="section-label">Bengaluru · {lines.length > 1 ? "Metro interchange" : "Namma Metro"}</p>
    <h1>{station.name} Metro Station</h1>
    <p>{station.accessible ? "Step-free access listed" : "Confirm accessibility at the station"} · <a href={"https://www.google.com/maps/dir/?api=1&destination=" + station.latitude + "," + station.longitude}>Get directions</a></p>
    <div className="guide-body">
      <section>
        {lines.map(line => {
          const index = line.stationIds.indexOf(station.id);
          const platforms = station.platforms.filter(p => p.line === line.id);
          return <article key={line.id}>
            <h2><i style={{ background: line.color }}/><a href={"/" + line.id + "-line"}>{line.name}</a></h2>
            <p>{index === 0 || index === line.stationIds.length - 1 ? "Terminus · " : ""}Station {index + 1} of {line.stationIds.length}</p>
            {[-1, 1].map(step => {
              const next = byId.get(line.stationIds[index + step]);
              if (!next) return null;
              const end = byId.get(line.stationIds[step < 0 ? 0 : line.stationIds.length - 1])!;
              const platform = platforms.find(p => p.towards.includes(end.name));
              return <div className="station-direction" key={step}>
                <strong>Towards {end.name}</strong>
                <span>{platform ? "Platform " + platform.code : "Check platform displays"}</span>
                <div>Next stop · <a href={"/" + stationPath(next)}>{next.name}</a></div>
              </div>;
            })}
          </article>;
        })}
        <small>Platform guidance comes from the community GTFS feed. Follow station displays on the day.</small>
        {trips.length > 0 && <div className="station-trips"><strong>Routes from here</strong>{trips.map(t => <a key={t.path} href={"/" + t.path}>{t.label}</a>)}</div>}
      </section>
      <aside>
        <div className="map-card"><Suspense fallback={null}>{mounted && <MetroMap guide network={network} route={null} nearestStation={station} userLocation={null}/>}</Suspense></div>
        <div className="station-actions">{["from", "to"].map(key => <a key={key} className="guide-plan" href={"/?" + key + "=" + station.id + "#planner"}>Plan {key} here</a>)}</div>
      </aside>
    </div>
    <GuideLinks network={network}/>
  </main>;
}
