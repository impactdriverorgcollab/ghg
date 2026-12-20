import { describe, expect, it } from "vitest";
import { clampZoom, fitView, MAX_ZOOM, MIN_ZOOM, panBy, project, toScreen, unproject, visibleTiles, worldSize } from "@/lib/geo";

describe("projection", () => {
  it("puts the middle of the world in the middle of the picture", () => {
    expect(project({ lat: 0, lng: 0 }, 1)).toEqual({ x: 256, y: 256 });
    expect(project({ lat: 0, lng: -180 }, 3).x).toBe(0);
    expect(project({ lat: 0, lng: 180 }, 3).x).toBe(worldSize(3));
  });

  it("agrees with the standard OpenStreetMap tile formula for Port Harcourt at zoom 10", () => {
    const p = project({ lat: 4.8156, lng: 7.0498 }, 10);
    // worked out separately, straight from the formula on the OpenStreetMap wiki (slippy map tilenames)
    const n = 2 ** 10;
    const rad = (4.8156 * Math.PI) / 180;
    expect(Math.floor(p.x / 256)).toBe(Math.floor(((7.0498 + 180) / 360) * n));
    expect(Math.floor(p.y / 256)).toBe(Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n));
    expect([Math.floor(p.x / 256), Math.floor(p.y / 256)]).toEqual([532, 498]);
  });

  it("is reversed by unproject", () => {
    for (const z of [3, 8, 14]) {
      const back = unproject(project({ lat: 5.123456, lng: 6.654321 }, z), z);
      expect(back.lat).toBeCloseTo(5.123456, 6);
      expect(back.lng).toBeCloseTo(6.654321, 6);
    }
  });

  it("keeps a point off the very poles from running off the map", () => {
    expect(Number.isFinite(project({ lat: 90, lng: 0 }, 5).y)).toBe(true);
  });
});

describe("fitView", () => {
  it("shows a calm default when there is nothing to show", () => {
    expect(fitView([], 800, 500)).toEqual({ center: { lat: 6.5, lng: 5.5 }, zoom: 6 });
  });
  it("goes in close for a single place", () => {
    expect(fitView([{ lat: 5, lng: 6 }], 800, 500).zoom).toBe(13);
  });
  it("chooses the closest zoom at which every place fits inside the box, with room at the edge", () => {
    const pts = [{ lat: 4.5, lng: 6.0 }, { lat: 5.5, lng: 7.5 }];
    const { center, zoom } = fitView(pts, 800, 500);
    for (const p of pts) {
      const s = toScreen(p, center, zoom, 800, 500);
      expect(s.x).toBeGreaterThanOrEqual(48);
      expect(s.x).toBeLessThanOrEqual(752);
      expect(s.y).toBeGreaterThanOrEqual(48);
      expect(s.y).toBeLessThanOrEqual(452);
    }
    // one step closer would not fit
    const a = project(pts[1]!, zoom + 1);
    const b = project(pts[0]!, zoom + 1);
    expect(Math.abs(b.x - a.x) > 800 - 96 || Math.abs(b.y - a.y) > 500 - 96).toBe(true);
  });
});

describe("tiles", () => {
  const url = "https://tiles.example/{z}/{x}/{y}.png";
  it("covers the whole view, with each tile placed so the centre of the map is the centre of the screen", () => {
    const tiles = visibleTiles({ lat: 5, lng: 6 }, 10, 800, 500, url);
    const lefts = tiles.map((t) => t.left);
    const tops = tiles.map((t) => t.top);
    expect(Math.min(...lefts)).toBeLessThanOrEqual(0);
    expect(Math.max(...lefts) + 256).toBeGreaterThanOrEqual(800);
    expect(Math.min(...tops)).toBeLessThanOrEqual(0);
    expect(Math.max(...tops) + 256).toBeGreaterThanOrEqual(500);
    expect(new Set(tiles.map((t) => t.key)).size).toBe(tiles.length);
    expect(tiles[0]!.url).toMatch(/^https:\/\/tiles\.example\/10\/\d+\/\d+\.png$/);
  });
  it("wraps sideways round the world and stops at the top and bottom", () => {
    const wrapped = visibleTiles({ lat: 0, lng: 179.9 }, 3, 1200, 400, url);
    expect(wrapped.every((t) => /\/3\/[0-7]\/[0-7]\.png$/.test(t.url))).toBe(true);
    const polar = visibleTiles({ lat: 80, lng: 0 }, 2, 1000, 1000, url);
    expect(polar.every((t) => /\/2\/\d\/[0-3]\.png$/.test(t.url))).toBe(true);
  });
});

describe("panning", () => {
  it("drags the map under the finger: the centre moves the opposite way", () => {
    const start = { lat: 5, lng: 6 };
    const moved = panBy(start, 8, 100, 0);
    expect(moved.lng).toBeLessThan(start.lng);
    expect(panBy(start, 8, 0, 100).lat).toBeGreaterThan(start.lat);
  });
  it("comes back to the same place after dragging there and back", () => {
    const start = { lat: 5, lng: 6 };
    const there = panBy(start, 9, 137, -42);
    const back = panBy(there, 9, -137, 42);
    expect(back.lat).toBeCloseTo(start.lat, 6);
    expect(back.lng).toBeCloseTo(start.lng, 6);
  });
  it("cannot be dragged off the top or bottom of the world, and the longitude stays in range", () => {
    expect(panBy({ lat: 84, lng: 0 }, 3, 0, 100000).lat).toBeLessThanOrEqual(85.06);
    const far = panBy({ lat: 0, lng: 179 }, 3, -5000, 0);
    expect(far.lng).toBeGreaterThanOrEqual(-180);
    expect(far.lng).toBeLessThan(180);
  });
  it("keeps the zoom inside what the tiles support", () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(8.4)).toBe(8);
  });
});
