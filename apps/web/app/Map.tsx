"use client";
import { tr } from "./languages";
import { useState, useRef, useEffect } from "react";
import { MapPin, Navigation, CalendarDays, Trash2 } from "lucide-react";
import { api, type Item, type Action, type Props } from "./hubTypes";
import type { Map as LeafMap, LayerGroup } from "leaflet";
type EventRow = {
  id: number;
  when: string;
  venue: string;
  title: string;
  cancelled: boolean;
};
const positions: Record<string, [number, number]> = {
  "Central library": [52, 55],
  "Outdoor courts": [81, 23],
  "Makerspace 04": [77, 78],
  "North gate": [22, 15],
  "Design studio B": [23, 76],
  "Student centre terrace": [55, 22],
};
export function Atlas({
  items,
  ctx,
  doIt,
}: {
  items: Item[];
  ctx: Props;
  doIt: Action;
}) {
  const [chosen, C] = useState(0),
    [events, E] = useState<EventRow[]>([]),
    [real, R] = useState(false);
  const sel = items.find((i) => i.id === chosen) || items[0],
    box = useRef<HTMLDivElement>(null),
    map = useRef<LeafMap | null>(null);
  const geo = items.filter((i) => i.lat != null && i.lng != null),
    key = geo.map((i) => i.id).join(",");
  useEffect(() => {
    api<EventRow[]>("events")
      .then((v) => E(v.filter((e) => !e.cancelled)))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!real || !box.current || !geo.length) return;
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (!box.current || cancelled) return;
      const m = L.map(box.current, { scrollWheelZoom: false });
      map.current = m;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const pts = geo.map((i) => [i.lat!, i.lng!] as [number, number]);
      geo.forEach((i, n) => {
        const label = document.createElement("span");
        label.textContent = i.title;
        L.circleMarker(pts[n], {
          radius: 11,
          weight: 3,
          color: "#ffffff",
          fillOpacity: 1,
          fillColor: "#5b4bff",
        })
          .addTo(m)
          .bindTooltip(label)
          .on("click", () => C(i.id));
      });
      m.fitBounds(pts, { padding: [40, 40], maxZoom: 16 });
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, [real, key]);
  useEffect(() => {
    if (sel?.lat != null) map.current?.panTo([sel.lat, sel.lng!]);
  }, [chosen]);
  if (!sel)
    return (
      <article className="emptyHub">
        No locations found. An administrator can add places with coordinates.
      </article>
    );
  const related = events.filter(
    (e) => e.venue.toLowerCase() === sel.title.toLowerCase(),
  );
  return (
    <>
      <div className="mapGrid">
        <article className="mapList">
          {items.map((i) => (
            <button key={i.id} aria-pressed={sel === i} onClick={() => C(i.id)}>
              <MapPin />
              <span>
                {i.title}
                <small>{i.category}</small>
              </span>
            </button>
          ))}
        </article>
        <article className="atlas">
          {real && geo.length ? (
            <div className="mapBox" ref={box} />
          ) : ctx.data.demo && sel.lat == null ? (
            <div className="mapBox schematic">
              <svg viewBox="0 0 700 400" preserveAspectRatio="none" aria-hidden>
                <rect width="700" height="400" fill="#d5efd9" />
                <path
                  d="M0 293Q158 318 229 251T421 196T700 242"
                  fill="none"
                  stroke="#92d9ee"
                  strokeWidth="49"
                />
                <g fill="#bacbd7" stroke="#f8fafa" strokeWidth="6">
                  <path d="M260 14h164v118H260zM125 275h125v90H125zM301 158h129v110H301zM458 290h153v75H458zM40 110h88v90H40z" />
                  <rect
                    x="474"
                    y="23"
                    width="191"
                    height="129"
                    rx="56"
                    fill="#99c995"
                  />
                  <path d="M520 42h100v91H520z" fill="#e5b39b" />
                </g>
                <g fill="none" stroke="#fff" strokeWidth="16">
                  <path d="M194 0v228l69 80h154L700 156M0 78h201l96 90M0 213h199l166 124V159H700M443 0v400M0 380h700" />
                </g>
                <g fill="#83c69e">
                  {Array.from({ length: 19 }, (_, n) => (
                    <circle
                      key={n}
                      cx={32 + n * 33}
                      cy={n % 3 === 0 ? 32 : 354}
                      r={10}
                    />
                  ))}
                </g>
              </svg>
              {items.map(
                (i) =>
                  positions[i.title] && (
                    <button
                      key={i.id}
                      aria-label={i.title}
                      onClick={() => C(i.id)}
                      style={{
                        left: positions[i.title][0] + "%",
                        top: positions[i.title][1] + "%",
                      }}
                      aria-pressed={sel === i}
                    >
                      <MapPin fill="currentColor" />
                      <b>{i.title}</b>
                    </button>
                  ),
              )}
              <small>Illustrative demo campus</small>
            </div>
          ) : (
            <div className="mapAccess">
              <MapPin size={48} />
              <h3>View the campus map</h3>
              <p>Loads map tiles from OpenStreetMap.</p>
              <button className="primary" onClick={() => R(true)}>
                {tr("Show map")}{" "}
              </button>
            </div>
          )}
          <div className="inner">
            <h3>{sel.title}</h3>
            <p>{sel.body}</p>
            {sel.lat != null && (
              <a
                className="accent"
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.google.com/maps/dir/?api=1&destination=" +
                  sel.lat +
                  "," +
                  sel.lng
                }
              >
                <Navigation />
                {tr("Directions")}{" "}
              </a>
            )}
            {related.map((e) => (
              <button
                key={e.id}
                className="outline"
                onClick={() => ctx.go("Events")}
              >
                <CalendarDays />
                {e.title} · {new Date(e.when).toLocaleDateString()}
              </button>
            ))}
            {sel.uid === ctx.data.me.id && (
              <button
                onClick={() =>
                  confirm("Remove this place?") &&
                  doIt("remove", { item: sel.id })
                }
              >
                <Trash2 />
                Remove
              </button>
            )}
          </div>
        </article>
      </div>
      {events.length > 0 && (
        <section className="nearby">
          <h3>{tr("Events around campus")}</h3>
          {events.map((e) => (
            <button
              key={e.id}
              onClick={() => {
                const p = items.find(
                  (i) => i.title.toLowerCase() === e.venue.toLowerCase(),
                );
                if (p) {
                  C(p.id);
                  box.current?.scrollIntoView({ block: "center" });
                } else ctx.go("Events");
              }}
            >
              <CalendarDays />
              {e.title}
              <small>{e.venue}</small>
            </button>
          ))}
        </section>
      )}
    </>
  );
}
