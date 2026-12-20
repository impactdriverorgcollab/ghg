"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clampZoom, fitView, MAX_ZOOM, MIN_ZOOM, panBy, toScreen, visibleTiles, type LatLng } from "@/lib/geo";
import { words, type Page, type Row } from "@/lib/uecs";
import { Card, FilterSelect, Loaded, Notice, PageTitle, Pill, Table, Td, Tile, useLoad } from "./kit";
import { useUecs } from "./UecsContext";

export interface MapPoint {
  kind: "asset" | "facility" | "well";
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  type: string | null;
  status: string | null;
  assetId: string;
  assetName: string;
  standing: "attention" | "watch" | "ok";
  overdue: number;
  openNonCompliances: number;
  expiredPermits: number;
  renewalDue: number;
}
interface MapData {
  points: MapPoint[];
  counts: { attention: number; watch: number; ok: number };
  missing: { assets: number; facilities: number; wells: number };
}

// Where the map pictures come from. Any server that serves standard 256 pixel tiles will do, so it can be changed without touching
// the code. The default is OpenStreetMap's own, which asks to be used lightly and to be credited; a busy company should use a provider.
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || "Map data from OpenStreetMap contributors";

const STANDING = {
  attention: { label: "Needs attention", pill: "overdue", fill: "fill-red-700", box: "bg-red-700" },
  watch: { label: "Keep an eye on", pill: "pending", fill: "fill-amber-600", box: "bg-amber-600" },
  ok: { label: "On track", pill: "compliant", fill: "fill-primary-700", box: "bg-primary-700" },
} as const;
const KIND = { asset: "Asset", facility: "Facility", well: "Well or location" } as const;

/** A marker's shape tells the kind of place, and its colour and printed label tell its standing, so neither depends on the other. */
function Shape({ kind, standing }: { kind: MapPoint["kind"]; standing: MapPoint["standing"] }) {
  const fill = STANDING[standing].fill;
  return (
    <svg viewBox="0 0 24 24" className="size-7 drop-shadow" aria-hidden="true">
      {kind === "asset" && <circle cx="12" cy="12" r="9" className={`${fill} stroke-white`} strokeWidth="2.5" />}
      {kind === "facility" && <rect x="4" y="4" width="16" height="16" rx="2" className={`${fill} stroke-white`} strokeWidth="2.5" />}
      {kind === "well" && <path d="M12 2.5 22 20.5H2z" className={`${fill} stroke-white`} strokeWidth="2.5" strokeLinejoin="round" />}
    </svg>
  );
}

function useSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 800, h: 480 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ w: Math.max(el.clientWidth, 200), h: Math.max(el.clientHeight, 200) });
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/** The map itself: tiles, markers, drag to move, buttons and keys to zoom and move. No outside map package. */
export function MapView({ points, selectedId, onSelect }: { points: MapPoint[]; selectedId: string | null; onSelect: (p: MapPoint | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { w, h } = useSize(box);
  const fit = useMemo(() => fitView(points.map((p) => ({ lat: p.latitude, lng: p.longitude })), w, h), [points, w, h]);
  const [view, setView] = useState<{ center: LatLng; zoom: number } | null>(null);
  const shown = view ?? fit;
  // New places (a filter changed) start from a view that fits them all again.
  const key = points.map((p) => p.id).join();
  const lastKey = useRef(key);
  useEffect(() => {
    if (lastKey.current !== key) {
      lastKey.current = key;
      setView(null);
    }
  }, [key]);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const move = useCallback((dx: number, dy: number) => setView((v) => ({ zoom: (v ?? fit).zoom, center: panBy((v ?? fit).center, (v ?? fit).zoom, dx, dy) })), [fit]);
  const zoomBy = useCallback((d: number) => setView((v) => ({ center: (v ?? fit).center, zoom: clampZoom((v ?? fit).zoom + d) })), [fit]);

  const tiles = useMemo(() => visibleTiles(shown.center, shown.zoom, w, h, TILE_URL), [shown, w, h]);
  const onKey = (e: KeyboardEvent) => {
    const step = 80;
    const map: Record<string, () => void> = { ArrowLeft: () => move(step, 0), ArrowRight: () => move(-step, 0), ArrowUp: () => move(0, step), ArrowDown: () => move(0, -step), "+": () => zoomBy(1), "=": () => zoomBy(1), "-": () => zoomBy(-1) };
    const act = map[e.key];
    if (act) {
      e.preventDefault();
      act();
    }
  };
  const down = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const dragMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    d.x = e.clientX;
    d.y = e.clientY;
    move(dx, dy);
  };
  const up = () => {
    if (drag.current && !drag.current.moved) onSelect(null);
    drag.current = null;
  };

  const btn = "grid size-11 place-items-center rounded-lg bg-white text-xl font-semibold text-gray-900 shadow-menu hover:bg-gray-100 active:bg-gray-200 disabled:opacity-50";
  return (
    <div className="relative overflow-hidden rounded-lg bg-gray-200">
      <div
        ref={box}
        role="group"
        aria-label={`Map of ${points.length} place${points.length === 1 ? "" : "s"}. Arrow keys move the map. Plus and minus zoom. The same places are listed below the map.`}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={down}
        onPointerMove={dragMove}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={() => zoomBy(1)}
        className="relative h-96 cursor-grab touch-none select-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary-700 active:cursor-grabbing sm:h-[32rem]"
      >
        {tiles.map((t) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={t.key} src={t.url} alt="" draggable={false} referrerPolicy="no-referrer" loading="lazy" width={256} height={256} className="pointer-events-none absolute max-w-none" style={{ left: t.left, top: t.top }} />
        ))}
        {points.map((p) => {
          const s = toScreen({ lat: p.latitude, lng: p.longitude }, shown.center, shown.zoom, w, h);
          if (s.x < -30 || s.y < -30 || s.x > w + 30 || s.y > h + 30) return null;
          const selected = p.id === selectedId;
          return (
            <button
              key={`${p.kind}-${p.id}`}
              type="button"
              onClick={() => onSelect(p)}
              aria-pressed={selected}
              aria-label={`${p.name}, ${KIND[p.kind].toLowerCase()}, ${STANDING[p.standing].label.toLowerCase()}`}
              className={`absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-primary-900 ${selected ? "z-10 bg-white/70" : ""}`}
              style={{ left: s.x, top: s.y }}
            >
              <Shape kind={p.kind} standing={p.standing} />
            </button>
          );
        })}
        {points.length === 0 && <p className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-lg bg-white px-4 py-3 text-base text-gray-900">No places with coordinates to show.</p>}
      </div>
      <div className="absolute right-3 top-3 flex flex-col gap-2">
        <button type="button" onClick={() => zoomBy(1)} disabled={shown.zoom >= MAX_ZOOM} aria-label="Zoom in" className={btn}>+</button>
        <button type="button" onClick={() => zoomBy(-1)} disabled={shown.zoom <= MIN_ZOOM} aria-label="Zoom out" className={btn}>−</button>
        <button type="button" onClick={() => setView(null)} aria-label="Show all places" className={`${btn} text-sm`}>All</button>
      </div>
      <p className="absolute bottom-0 right-0 rounded-tl-lg bg-white/85 px-2 py-1 text-xs text-gray-800">{ATTRIBUTION}</p>
    </div>
  );
}

/** Where everything is, and how each place is doing. */
export function PlacesMap() {
  const { api } = useUecs();
  const [asset, setAsset] = useState("");
  const [kind, setKind] = useState("");
  const [selected, setSelected] = useState<MapPoint | null>(null);
  const [res, reload] = useLoad(() => api.get<MapData>(`/map?${new URLSearchParams({ ...(asset ? { assetId: asset } : {}), ...(kind ? { kind } : {}) }).toString()}`), [asset, kind]);
  const [assets] = useLoad(() => api.get<Page<Row>>("/r/assets?limit=200").catch(() => ({ rows: [], total: 0 }) as Page<Row>), []);
  return (
    <div>
      <PageTitle title="Map">
        Your assets, facilities and wells, marked by how they are doing. A place takes the standing of its asset. Places without coordinates cannot be shown, and are counted below.
      </PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {assets.kind === "ok" && assets.data.rows.length > 0 && <FilterSelect label="Asset" value={asset} onChange={(v) => { setAsset(v); setSelected(null); }} options={assets.data.rows.map((a) => ({ value: a.id, label: String(a.name) }))} />}
        <FilterSelect label="Kind" value={kind} onChange={(v) => { setKind(v); setSelected(null); }} options={[{ value: "asset", label: "Assets" }, { value: "facility", label: "Facilities" }, { value: "well", label: "Wells and locations" }]} />
      </div>
      <Loaded resource={res} reload={reload}>
        {(d) => {
          const missing = d.missing.assets + d.missing.facilities + d.missing.wells;
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {(["attention", "watch", "ok"] as const).map((k) => (
                  <Tile key={k} label={STANDING[k].label} value={d.counts[k]} />
                ))}
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-900" aria-label="Key">
                {(["attention", "watch", "ok"] as const).map((k) => (
                  <li key={k} className="flex items-center gap-2">
                    <span aria-hidden="true" className={`inline-block size-3 rounded-sm ${STANDING[k].box}`} />
                    {STANDING[k].label}
                  </li>
                ))}
                <li>Circle: asset. Square: facility. Triangle: well or location.</li>
              </ul>
              <MapView points={d.points} selectedId={selected?.id ?? null} onSelect={setSelected} />
              {selected && (
                <Card title={selected.name}>
                  <div className="space-y-2 text-base text-gray-900">
                    <p>
                      {KIND[selected.kind]}
                      {selected.type ? `, ${words(selected.type)}` : ""}
                      {selected.status ? `, ${words(selected.status)}` : ""}. At {selected.assetName}. <Pill status={STANDING[selected.standing].pill} label={STANDING[selected.standing].label} />
                    </p>
                    <ul className="list-disc pl-5">
                      <li>{selected.overdue} overdue obligation{selected.overdue === 1 ? "" : "s"}</li>
                      <li>{selected.openNonCompliances} open non-compliance{selected.openNonCompliances === 1 ? "" : "s"}</li>
                      <li>{selected.expiredPermits} expired permit{selected.expiredPermits === 1 ? "" : "s"}, {selected.renewalDue} due for renewal</li>
                    </ul>
                    <p>
                      <Link href={`/uecs/assets/${selected.assetId}`} className="font-semibold underline underline-offset-2">Open the asset</Link>
                    </p>
                  </div>
                </Card>
              )}
              {missing > 0 && (
                <Notice>
                  {missing} registered place{missing === 1 ? " has" : "s have"} no coordinates, so {missing === 1 ? "it is" : "they are"} not on the map ({d.missing.assets} assets, {d.missing.facilities} facilities, {d.missing.wells} wells). Add latitude and longitude in the <Link href="/uecs/registers/assets" className="font-semibold underline underline-offset-2">registers</Link>.
                </Notice>
              )}
              <Card title="The same places, as a list">
                {d.points.length === 0 ? (
                  <p className="text-base text-gray-900">Nothing to list.</p>
                ) : (
                  <Table caption="Places" head={["Name", "Kind", "Asset", "Standing", "Overdue", "Open non-compliances"]}>
                    {d.points.map((p) => (
                      <tr key={`${p.kind}-${p.id}`}>
                        <Td strong>
                          <button type="button" onClick={() => setSelected(p)} className="min-h-11 text-left underline underline-offset-2">{p.name}</button>
                        </Td>
                        <Td>{KIND[p.kind]}</Td>
                        <Td>{p.assetName}</Td>
                        <Td><Pill status={STANDING[p.standing].pill} label={STANDING[p.standing].label} /></Td>
                        <Td className="tabular-nums">{p.overdue}</Td>
                        <Td className="tabular-nums">{p.openNonCompliances}</Td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}
