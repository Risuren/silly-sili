// The finished corner: Aling Nena's store and one house, down to the jars and the potted plants. What stands out from a
// wall stays close to it, because the match only knows the walls.
import * as THREE from "three";
import { card, CELLS, cover, put, solid, wrapped } from "./atlas.js";
import { lock } from "./clay.js";
import type { Box, Lamp } from "./dusk.js";
import { part, random } from "../paint.js";

type G = THREE.BufferGeometry[];
type At = [number, number, number];
export const box = (x: number, y: number, z: number, cut = 1) => new THREE.BoxGeometry(x, y, z, Math.max(1, Math.round(x / 1.2 * cut)), Math.max(1, Math.round(y / 1.2 * cut)), Math.max(1, Math.round(z / 1.2 * cut)));
export const tube = (r: number, h: number, sides = 7, top = r) => new THREE.CylinderGeometry(top, r, h, sides).translate(0, h / 2, 0);
const HALF = Math.PI / 2;

/** Leaves in an old can or pot. `kind`: 0 broad leaves, 1 long blades, 2 a bush with little flowers. */
function plant(x: number, z: number, size: number, kind: number, y = 0): G {
    const pots = ["#b0705a", "#8fa4a8", "#c4b49c", "#7d8f9c"], all: G = [put(tube(0.105 * size, 0.22 * size, 8, 0.13 * size), pots[Math.floor(random() * 4)]!, [x, y, z]), put(new THREE.CylinderGeometry(0.115 * size, 0.115 * size, 0.02, 8), "#5a4248", [x, y + 0.215 * size, z])];
    const green = ["#6f8f52", "#87a45c", "#557a50"], n = kind === 1 ? 7 : 8;
    for (let i = 0; i < n; i++) {
        const a = i * 2.4 + x * 3, out = (kind === 1 ? 0.12 + 0.05 * (i % 3) : 0.15 + 0.03 * (i % 3)) * size, up = (kind === 1 ? 0.62 - 0.05 * (i % 4) : 0.42 - 0.04 * (i % 4)) * size, b = y + 0.2 * size;
        const leaf = lock([x, b, z], [x + Math.cos(a) * out * 0.5, b + up, z + Math.sin(a) * out * 0.5], [x + Math.cos(a) * out * (kind === 1 ? 1.3 : 1.5), b + up * (kind === 1 ? 1 : 0.62), z + Math.sin(a) * out * 0.9], (kind === 1 ? 0.026 : 0.062) * size, 0.35, 3, 0.15, 4);
        all.push(solid(part(leaf, green[i % 3]!, {}, "#3f5a4a")));
        if (kind === 2 && i % 2) all.push(put(new THREE.IcosahedronGeometry(0.036 * size, 0), i % 4 === 1 ? "#e6a0bc" : "#f0dfe8", [x + Math.cos(a) * out, b + up * 0.85, z + Math.sin(a) * out * 0.8]));
    }
    return all;
}

/** A window in a wall that looks along +z: the room behind, a frame, iron bars and a little roof of its own. */
function windowAt(x: number, y: number, z: number, w: number, h: number, s: number, frame: string, shelter = true, every = 0.19): G {
    const turn: At = [0, s > 0 ? 0 : Math.PI, 0], all: G = [card(CELLS.window, w, h, [x, y, z + s * 0.012], "#ffffff", turn)];
    const wood = (ww: number, hh: number, dx: number, dy: number, deep = 0.09) => all.push(put(box(ww, hh, deep), frame, [x + dx, y + dy, z + s * deep / 2]));
    wood(w + 0.2, 0.1, 0, h / 2 + 0.05); wood(w + 0.28, 0.09, 0, -h / 2 - 0.045, 0.17); wood(0.1, h, -w / 2 - 0.05, 0); wood(0.1, h, w / 2 + 0.05, 0); wood(0.05, h, 0, 0, 0.05);
    // Rejas
    const iron = "#5d5868", bars = Math.round(w / every);
    for (let i = 0; i <= bars; i++) all.push(put(new THREE.BoxGeometry(0.018, h, 0.018), iron, [x - w / 2 + w * i / bars, y, z + s * 0.13]));
    for (const dy of [-0.3, 0, 0.3]) all.push(put(new THREE.BoxGeometry(w, 0.018, 0.018), iron, [x, y + dy * h, z + s * 0.13]));
    if (shelter) all.push(...cover(CELLS.yero, w + 0.5, 0.42, 1.4, [x, y + h / 2 + 0.24, z + s * 0.2], "#a9b0a4", [s * -HALF + s * 0.42, 0, 0], 1));
    return all;
}

/** A roof of yero that leans down to the front, with a thick edge so it has an underside. */
function yero(x0: number, x1: number, z0: number, z1: number, back: number, front: number, tint: string, s: number): G {
    const w = x1 - x0, d = z1 - z0, a = Math.atan2(back - front, d), long = Math.hypot(d, back - front), mid: At = [(x0 + x1) / 2, (back + front) / 2, (z0 + z1) / 2];
    const lean = s * a, all = cover(CELLS.yero, w, long, 2, mid, tint, [-HALF + lean, 0, 0], 2);
    all.push(solid(part(new THREE.BoxGeometry(w, 0.05, long, Math.ceil(w / 1.5), 1, 2), "#8d7a80", { at: [mid[0], mid[1] - 0.05, mid[2]], turn: [lean, 0, 0] }, "#6a5866")));
    // Waves along the front edge
    const edge = s > 0 ? z1 : z0;
    for (let x = x0 + 0.06; x < x1; x += 0.25) all.push(put(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 5, 1, true).rotateX(HALF), tint, [x, front + 0.005, edge]));
    return all;
}

export function store(x: number, z: number, w: number, d: number): { parts: G; boxes: Box[]; lamps: Lamp[] } {
    const parts: G = [], hx = w / 2, hz = d / 2, add = (...g: G) => { for (const one of g) parts.push(one.translate(x, 0, z)); };
    const paintA = "#6fb0a4", paintB = "#e4d9c2", wood = "#8a5f4c", top = 2.95, sill = 1.05, head = 2.32, side = 0.42, deep = 0.55;
    // Walls: hollow blocks painted sea green below, planks above
    for (const [ww, at, turn] of [[w, [0, 0, -hz], [0, Math.PI, 0]], [d, [-hx, 0, 0], [0, -HALF, 0]], [d, [hx, 0, 0], [0, HALF, 0]]] as [number, At, At][]) {
        add(...cover(CELLS.block, ww, sill, 1.05, [at[0], sill / 2, at[2]], paintA, turn), ...cover(CELLS.planks, ww, top - sill, 1.9, [at[0], (top + sill) / 2, at[2]], paintB, turn));
    }
    add(...cover(CELLS.block, w, sill, 1.05, [0, sill / 2, hz], paintA));
    for (const s of [-1, 1]) add(...cover(CELLS.planks, side, top - sill, 1.9, [s * (hx - side / 2), (top + sill) / 2, hz], paintB), put(box(0.13, top, 0.13), wood, [s * (hx - 0.03), top / 2, hz - 0.02]), put(box(0.13, top, 0.13), wood, [s * (hx - 0.03), top / 2, -hz + 0.02]));
    add(...cover(CELLS.planks, w - side * 2, top - head, 1.9, [0, (top + head) / 2, hz], paintB));
    // The window: a lit room behind wire, a counter with jars, sachets hanging down
    const open = w - side * 2, tall = head - sill;
    add(card(CELLS.shelf, open + 0.3, tall + 0.25, [0, (head + sill) / 2, hz - deep], "#ffffff"));
    add(put(box(open, 0.04, deep), "#b88a62", [0, sill + 0.02, hz - deep / 2]), put(box(open, 0.05, deep), "#5a3e44", [0, head, hz - deep / 2]));
    for (const s of [-1, 1]) add(put(box(0.05, tall, deep), "#7a5044", [s * open / 2, (head + sill) / 2, hz - deep / 2]));
    for (let i = 0; i <= 17; i++) if (i < 7 || i > 10) add(put(new THREE.BoxGeometry(0.016, tall, 0.016), "#6a6472", [-open / 2 + open * i / 17, (head + sill) / 2, hz - 0.03]));
    for (const y of [0.25, 0.5, 0.75]) for (const s of [-1, 1]) add(put(new THREE.BoxGeometry(open * 0.355, 0.016, 0.016), "#6a6472", [s * open * 0.322, sill + tall * y, hz - 0.03]));
    add(put(box(open + 0.5, 0.07, 0.42), "#b98658", [0, sill + 0.02, hz + 0.16], [0, 0, 0], "#8a5a42"), put(box(open + 0.5, 0.12, 0.04), "#94634a", [0, sill - 0.07, hz + 0.35]));
    for (const s of [-1, 1]) add(put(box(0.07, 0.42, 0.07), wood, [s * 1.5, sill - 0.2, hz + 0.16], [0.6, 0, 0]));
    for (const [i, jx] of [-1.62, -1.3, -0.98, 1.0, 1.32, 1.64].entries()) add(wrapped(CELLS.jar, 0.115, 0.26 + (i % 2) * 0.05, [jx, sill + 0.19 + (i % 2) * 0.025, hz + 0.17]), put(new THREE.CylinderGeometry(0.1, 0.122, 0.06, 9), ["#c98a9a", "#6fa8b8", "#9a86b8"][i % 3]!, [jx, sill + 0.35 + (i % 2) * 0.05, hz + 0.17]));
    for (let i = 0; i < 9; i++) { const long = 0.42 + ((i * 7) % 4) * 0.09, [cx, cy] = CELLS.sachets, sx = -open / 2 + 0.17 + i * (open - 0.34) / 8; if (i === 4) continue; add(card([cx + (i % 5) * 48, cy, 48, 192], 0.17, long, [sx, head - 0.02 - long / 2, hz + 0.03 + (i % 2) * 0.03], "#fff6ec", [0.03, (i % 3 - 1) * 0.12, 0])); }
    // The bulb
    add(put(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4), "#40343c", [0, 2.5, hz + 0.36]), put(tube(0.045, 0.07, 7), "#5a4a50", [0, 2.3, hz + 0.36]));
    for (const q of [-1, 1]) add(...wedge(q * hx, top, hz, -hz, 0.2, paintB, q));
    add(put(box(w, 0.22, 0.08), paintB, [0, top + 0.1, -hz + 0.03]));
    // Signs: over the window, on the sides, and one nobody listens to
    add(put(box(2.9, 0.56, 0.06), wood, [0, 2.64, hz + 0.09]), card(CELLS.sign, 2.8, 0.5, [0, 2.64, hz + 0.125]));
    add(card(CELLS.price, 1.5, 0.64, [hx + 0.02, 1.95, 0.35], "#ffffff", [0, HALF, 0.02]), card(CELLS.price, 1.5, 0.64, [-hx - 0.02, 1.95, 0.2], "#ffffff", [0, -HALF, -0.03]), card(CELLS.bawal, 0.8, 0.36, [0.55, 0.62, hz + 0.03], "#ffffff", [0, 0, -0.05]), card(CELLS.ice, 1.3, 0.62, [0.05, 1.95, -hz - 0.03], "#ffffff", [0, Math.PI, 0.03]));
    // Back door, and the roof
    add(card(CELLS.door, 0.8, 1.85, [-1.55, 0.925, -hz - 0.02], "#b98a6a", [0, Math.PI, 0]));
    add(...yero(-hx - 0.55, hx + 0.55, -hz - 0.6, hz + 0.75, 3.2, 2.98, "#8fb0b4", 1));
    for (const [tx, tz, r] of [[-1.5, -0.9, 0.3], [1.7, 0.5, 0.26], [0.4, -1.1, 0.24]] as const) add(put(new THREE.TorusGeometry(r, 0.085, 6, 12).rotateX(HALF + 0.045), "#4b4450", [tx, 3.17 - (tz + hz + 0.6) * 0.045 + 0.07, tz]));
    // Empty bottles in a case, a stool's worth of clutter tight against the wall
    add(put(box(0.52, 0.3, 0.2), "#9c6f80", [-1.75, 0.15, hz + 0.13]));
    for (let i = 0; i < 4; i++) add(put(tube(0.04, 0.3, 6, 0.018), ["#7fa890", "#a8c4c8"][i % 2]!, [-1.94 + i * 0.125, 0.2, hz + 0.13]));
    add(...plant(1.98, hz + 0.18, 0.95, 1));
    // The ice box, on the north side
    add(put(box(1.5, 0.66, 0.78), "#a8d4e2", [0, 0.4, -hz - 0.43], [0, 0, 0], "#5f94b4"), put(box(1.56, 0.1, 0.84), "#f2f6f4", [0, 0.76, -hz - 0.43]), put(box(1.52, 0.09, 0.8), "#6f8fa4", [0, 0.045, -hz - 0.43]), card(CELLS.ice, 1.1, 0.42, [0, 0.42, -hz - 0.83], "#ffffff", [0, Math.PI, 0]));
    const boxes: Box[] = [{ x0: x - hx, x1: x + hx, y0: 0, y1: 3, z0: z - hz, z1: z + hz }, { x0: x - hx - 0.55, x1: x + hx + 0.55, y0: 2.95, y1: 3.12, z0: z - hz - 0.6, z1: z + hz + 0.75 }];
    return { parts, boxes, lamps: [{ at: new THREE.Vector3(x, 2.2, z + hz + 0.42), color: new THREE.Color(0.95, 0.52, 0.2), reach: 2.6 }] };
}

/** Colors of a house. `plain` ones have a little less on their walls, so that phones can draw the whole street. */
export interface HouseLook { low: string; high: string; wood: string; roof: string; door: string; walls: "planks" | "plaster"; plain: boolean }
const FIRST: HouseLook = { low: "#a9b8a4", high: "#ecd3b4", wood: "#7a5548", roof: "#b98672", door: "#7fa3a8", walls: "planks", plain: false };
export function house(x: number, z: number, w: number, d: number, s: number, look = FIRST): { parts: G; boxes: Box[] } {
    const parts: G = [], hx = w / 2, hz = d / 2, add = (...g: G) => { for (const one of g) parts.push(one.translate(x, 0, z)); };
    const { low, high, wood, plain } = look, cut = plain ? 1 : 2, upper = CELLS[look.walls], trim = "#f0e2c8", band = 1.45, front = s * hz;
    const lowTop = 4.05, highTop = 4.42, face: At = [0, s > 0 ? 0 : Math.PI, 0], back: At = [0, s > 0 ? Math.PI : 0, 0];
    // Below plaster, above boards, a beam between
    for (const [ww, at, turn, bare] of [[w, [0, 0, front], face, 0], [w, [0, 0, -front], back, 1], [d, [-hx, 0, 0], [0, -HALF, 0], 1], [d, [hx, 0, 0], [0, HALF, 0], 0]] as [number, At, At, number][]) {
        add(...cover(bare ? CELLS.block : CELLS.plaster, ww, band, 1.45, [at[0], band / 2, at[2]], bare ? "#b9aca6" : low, turn, cut), ...cover(upper, ww, lowTop - band, 2.1, [at[0], (lowTop + band) / 2, at[2]], high, turn, 2));
    }
    add(put(box(w + 0.1, 0.14, 0.1), wood, [0, band, -front * 1.004]), put(box(w / 2 - 0.6, 0.14, 0.1), wood, [-w / 4 - 0.18, band, front * 1.004]), put(box(w / 2 - 0.9, 0.14, 0.1), wood, [w / 4 + 0.47, band, front * 1.004]));
    for (const q of [-1, 1]) add(put(box(0.1, 0.14, d + 0.1), wood, [q * (hx + 0.02), band, 0]), put(box(0.17, lowTop - 0.05, 0.17), trim, [q * hx, (lowTop - 0.05) / 2, front]), put(box(0.17, highTop - 0.05, 0.17), trim, [q * hx, (highTop - 0.05) / 2, -front]));
    for (const q of [-1, 1]) add(...wedge(q * hx, lowTop, front, -front, highTop + 0.06 - lowTop, high, q));
    add(put(box(w, highTop - lowTop + 0.05, 0.08), high, [0, (highTop + lowTop) / 2, -front]));
    // Where the plaster has come off
    add(card([CELLS.block[0], CELLS.block[1], 256, 128], 1.3, 0.62, [w * 0.33, 0.42, front + s * 0.015], "#b8a49c", face), put(box(1.05, 0.05, 0.02), low, [w * 0.33 - 0.1, 0.75, front + s * 0.01], [0, 0, 0.05]));
    // The door with its step and a number; windows with somebody home
    const dx = w * 0.02;
    add(card(CELLS.door, 1.15, 2.2, [dx, 1.22, front + s * 0.03], look.door, face), put(box(1.4, 0.13, 0.13), trim, [dx, 2.38, front + s * 0.06]), put(box(0.13, 2.3, 0.13), trim, [dx - 0.64, 1.15, front + s * 0.06]), put(box(0.13, 2.3, 0.13), trim, [dx + 0.64, 1.15, front + s * 0.06]), put(new THREE.IcosahedronGeometry(0.045, 0), "#c9a878", [dx + 0.42, 1.15, front + s * 0.08]), put(box(1.6, 0.12, 0.3), "#b3a49c", [dx, 0.06, front + s * 0.15]));
    add(...cover(CELLS.yero, 1.9, 0.5, 1.9, [dx, 2.72, front + s * 0.24], look.roof, [s * (-HALF + 0.45), 0, 0], 2), put(box(1.9, 0.04, 0.5), "#7a5a60", [dx, 2.68, front + s * 0.24], [s * 0.45, 0, 0]));
    const windows = w > 7 ? [-0.31, 0.32] : [0.32];
    for (const k of windows) add(...windowAt(w * k, 2.42, front, 1.75, 1.15, s, trim, true, plain ? 0.35 : 0.19));
    add(...windowAt(-w * 0.26, 2.4, -front, 1.3, 1, -s, wood, false), card(CELLS.door, 0.95, 2, [w * 0.18, 1, -front - s * 0.03], "#a8876c", back));
    // Laundry on a window's bars, a meter with its pipe, a drain from the gutter
    for (const [i, c] of ["#8fb0cc", "#efe6da", "#b79cc4"].entries()) add(put(new THREE.PlaneGeometry(0.36, 0.44, 2, 3), c, [w * windows[0]! - 0.5 + i * 0.46, 1.98 - (i % 2) * 0.04, front + s * 0.17], [0, s > 0 ? 0 : Math.PI, (i - 1) * 0.05]));
    add(put(box(0.24, 0.32, 0.12), "#a3a0ac", [w * 0.155, 1.85, front + s * 0.06]), put(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 10).rotateX(HALF), "#dfe6e4", [w * 0.155, 1.89, front + s * 0.13]), put(tube(0.022, 2.4, 5), "#8d8894", [w * 0.155, 2, front + s * 0.05]));
    add(put(tube(0.05, 3.85, 6), "#8f9a98", [-hx + 0.3, 0, front + s * 0.07]), put(box(w + 0.7, 0.09, 0.12), "#8f9a98", [0, lowTop - 0.14, front + s * 0.4]));
    // Plants along the wall
    for (const [k, size, kind] of plain ? [[-0.43, 1.25, 1], [0.2, 1.1, 0]] as const : [[-0.44, 1.35, 1], [-0.385, 1.05, 0], [-0.32, 1.2, 2], [-0.255, 0.95, 0], [-0.17, 1.1, 1], [0.21, 1.15, 0], [0.265, 1, 2], [0.43, 1.3, 0]] as const) add(...plant(w * k, front + s * 0.19, size, kind));
    add(put(box(2.4, 0.1, 0.24), "#94705c", [w * -0.33, 0.05, front + s * 0.16]));
    // The roof: low enough that the camera keeps its room, with what always ends up on one
    const z0 = s > 0 ? -hz - 0.4 : -hz - 0.5, z1 = s > 0 ? hz + 0.5 : hz + 0.4;
    add(...yero(-hx - 0.4, hx + 0.4, z0, z1, highTop + 0.1, lowTop, look.roof, s));
    for (let i = 0; i <= Math.round(w / 1.3); i++) add(put(box(0.08, 0.1, 0.44), wood, [-hx + 0.05 + i * (w - 0.1) / Math.round(w / 1.3), lowTop - 0.1, front + s * 0.22]));
    for (const [tx, tz] of [[-w * 0.3, -0.5], [w * 0.22, 1.2], [w * 0.38, -1.8]] as const) add(put(new THREE.TorusGeometry(0.33, 0.1, 6, 12).rotateX(HALF), "#4b4450", [tx, 4.45 - tz * s * 0.037, tz]));
    const ax = -w * 0.15, mast = 1.5;
    add(put(tube(0.03, mast, 5), "#8d8894", [ax, 4.2, -1]), put(box(0.9, 0.025, 0.025), "#8d8894", [ax, 4.2 + mast * 0.93, -1]), ...[-0.4, -0.2, 0, 0.2, 0.4].map((k) => put(box(0.02, 0.02, 0.62 - Math.abs(k) * 0.5), "#8d8894", [ax + k, 4.2 + mast * 0.93, -1])));
    return { parts, boxes: [{ x0: x - hx, x1: x + hx, y0: 0, y1: 4.2, z0: z - hz, z1: z + hz }, { x0: x - hx - 0.4, x1: x + hx + 0.4, y0: 3.95, y1: 4.25, z0: z + z0, z1: z + z1 }, { x0: x + dx - 0.95, x1: x + dx + 0.95, y0: 2.58, y1: 2.75, z0: z + Math.min(front, front + s * 0.48), z1: z + Math.max(front, front + s * 0.48) }] };
}

/** Fills the gap between the top of a side wall and a leaning roof. `side` is -1 for the left wall. */
function wedge(x: number, y: number, low: number, high: number, rise: number, tint: string, side: number): G {
    const g = new THREE.BufferGeometry(), a = [x, y, low], b = [x, y, high], c = [x, y + rise, high], flip = (high > low) === (side > 0);
    g.setAttribute("position", new THREE.Float32BufferAttribute(flip ? [...a, ...c, ...b] : [...a, ...b, ...c], 3));
    g.computeVertexNormals();
    return [put(g, tint, [0, 0, 0], [0, 0, 0], tint)];
}

/** A line that hangs between two points; `flags` puts banderitas on it. */
export function hang(a: At, b: At, sag: number, flags: boolean): G {
    const all: G = [], n = 10, at = (t: number): At => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) {
        const p = new THREE.Vector3(...at(i / n)), q = new THREE.Vector3(...at((i + 1) / n)), g = new THREE.CylinderGeometry(flags ? 0.012 : 0.02, flags ? 0.012 : 0.02, p.distanceTo(q), 3, 1, true);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
        all.push(solid(part(g, "#4a3c4c", {}, "#4a3c4c")));
    }
    if (!flags) return all;
    // Faded party colors: nothing as bright as what the game wants you to see
    const colors = ["#d9a0b0", "#9cc4cc", "#eadcc4", "#a9c08e", "#b4a2cc"], long = Math.hypot(b[0] - a[0], b[2] - a[2]), many = Math.round(long / 0.5), way = Math.atan2(b[0] - a[0], b[2] - a[2]) + HALF;
    for (let i = 1; i < many; i++) {
        const [x, y, z] = at(i / many), shape = new THREE.BufferGeometry();
        // Seen from both sides
        shape.setAttribute("position", new THREE.Float32BufferAttribute([-0.17, 0, 0, 0, -0.36, 0.05, 0.17, 0, 0, 0.17, 0, 0, 0, -0.36, 0.05, -0.17, 0, 0], 3));
        shape.computeVertexNormals();
        all.push(put(shape, colors[i % colors.length]!, [x, y, z], [Math.sin(i * 1.7) * 0.25, way, 0], colors[i % colors.length]!));
    }
    return all;
}
export const mast = (x: number, y: number, z: number, h: number): G => [put(tube(0.05, h, 6), "#7d6a68", [x, y, z]), put(box(0.5, 0.06, 0.06), "#7d6a68", [x, y + h - 0.2, z]), ...[-0.2, 0.2].map((k) => put(tube(0.03, 0.09, 5), "#d8dcd8", [x + k, y + h - 0.18, z]))];
