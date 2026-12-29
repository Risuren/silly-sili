// What stands in the vacant lot and on the court: hollow-block walls, cogon, tarps, washing, rocks, a fishball cart, a
// truck, and the drum to hide in. layouts.ts says where they stand and how big they are; everything here stays inside
// that. Middles are at 0, 0. No strong red or yellow: those say "danger" and "go there".
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { card, CELLS, cover, put, solid } from "./atlas.js";
import { box, tube } from "./corner.js";
import type { Box } from "./dusk.js";
import { across } from "./things.js";
import { Prop } from "../street.js";

type G = THREE.BufferGeometry[];
type At = [number, number, number];
const HALF = Math.PI / 2, { sin, cos, abs, floor, sqrt } = Math, phone = matchMedia("(pointer: coarse)").matches;
const many = (n: number, make: (i: number) => THREE.BufferGeometry | G): G => Array.from({ length: n }, (_, i) => make(i)).flat();
const lathe = (line: [number, number][], sides = 16) => new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const pipe = (points: At[], r: number, sides = 5, steps = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides);
/** Always the same "random" numbers for the same thing. */
const dice = (seed: number) => { let s = seed * 7919 + 17; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
/** Changes the colors of a finished shape, point by point. */
function shaded(g: THREE.BufferGeometry, by: (x: number, y: number, z: number, up: number, c: THREE.Color) => void): THREE.BufferGeometry {
    const p = g.attributes.position!, n = g.attributes.normal!, colors = g.attributes.color!, c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { c.fromBufferAttribute(colors as THREE.BufferAttribute, i); by(p.getX(i), p.getY(i), p.getZ(i), n.getY(i), c); colors.setXYZ(i, c.r, c.g, c.b); }
    return g;
}
/** The same cloth or leaf seen from behind. */
const back = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const b = g.clone();
    for (const [name, a] of Object.entries(b.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const one = a.getComponent(i, k); a.setComponent(i, k, a.getComponent(i + 1, k)); a.setComponent(i + 1, k, one); if (name === "normal") for (let j = 0; j < 3; j++) a.setComponent(i + j, k, -a.getComponent(i + j, k)); }
    return b;
};

/** What of a thing throws a shadow. Round and thin things are smaller than the box you bump into. */
export function casts(kind: Prop, hx: number, hz: number, h: number): Box[] | null {
    const one = (x: number, z: number, y0: number, y1: number, mx = 0, mz = 0): Box => ({ x0: mx - x, x1: mx + x, y0, y1, z0: mz - z, z1: mz + z }), long = hx > hz;
    switch (kind) {
        case Prop.Wall: return [one(hx - 0.02, hz - 0.02, 0, h - 0.5)];
        case Prop.Cogon: return [one(hx * 0.8, hz * 0.8, 0, h * 0.45)];
        case Prop.Tarp: case Prop.Laundry: return [one(long ? hx : 0.015, long ? 0.015 : hz, 0.25, h)];
        case Prop.Drum: return [one(0.33, 0.33, 0, h - 0.05)];
        case Prop.Rock: return [one(hx * 0.62, hz * 0.62, 0, h * 0.72)];
        case Prop.Cart: return [one(hx - 0.03, hz * 0.78, 0.35, 1.22), one(hx - 0.02, hz - 0.02, h - 0.08, h - 0.02)];
        case Prop.Truck: return long ? [one(hx * 0.66, hz - 0.06, 0.6, h - 0.3, -hx * 0.32), one(hx * 0.26, hz * 0.88, 0.5, 2, hx * 0.7)] : [one(hx - 0.06, hz * 0.66, 0.6, h - 0.3, 0, hz * 0.32), one(hx * 0.88, hz * 0.26, 0.5, 2, 0, -hz * 0.7)];
        default: return null;
    }
}

/** A wall of hollow blocks that nobody finished: posts, iron sticking out, the last row half laid, some plaster tried on. */
export function wall(w: number, d: number, h: number, which: number): G {
    const turned = d > w, W = turned ? d : w, D = turned ? w : d, top = h - 0.5, r = dice(which + Math.round(W * 10)), all: G = [], add = (...g: G) => all.push(...g), n = Math.max(1, Math.round(W / 3)), grey = "#cfc6c6";
    add(put(box(W - 0.02, 0.05, D - 0.02), "#cdc3c0", [0, top - 0.02, 0]));
    for (const s of [-1, 1]) add(...cover(CELLS.block, W, top, 1.35, [0, top / 2, s * (D / 2 - 0.005)], grey, [0, s > 0 ? 0 : Math.PI, 0]), ...cover(CELLS.block, D, top, 1.35, [s * (W / 2 - 0.005), top / 2, 0], grey, [0, s * HALF, 0]));
    // Posts with their iron
    for (let i = 0; i <= n; i++) {
        const x = (i / n - 0.5) * (W - 0.3), big = i === 0 || i === n;
        add(put(box(0.3, top + (big ? 0.12 : 0.05), D + 0.03, 1.5), "#bbb0b1", [x, (top + 0.1) / 2, 0], [0, 0, 0], "#8d808a"));
        for (const a of [-1, 1]) for (const b of [-1, 1]) add(put(pipe([[x + a * 0.08, top, b * D * 0.27], [x + a * 0.08, top + 0.25, b * D * 0.27], [x + a * 0.09 + (r() - 0.5) * 0.14, h - 0.02 - r() * 0.12, b * D * 0.27 + (r() - 0.5) * 0.08]], 0.014, 4, 3), "#9a6a52", [0, 0, 0]));
    }
    // The next row, as far as somebody got
    const row = floor(W / 0.42), from = floor(r() * row * 0.4), to = from + Math.ceil(row * (0.3 + r() * 0.35));
    for (let i = from; i < Math.min(row, to); i++) { const x = -W / 2 + (i + 0.5) * W / row; if (abs(((x / (W - 0.3) + 0.5) * n + 0.5) % 1 - 0.5) * (W - 0.3) / n < 0.36) continue; add(put(new THREE.BoxGeometry(0.39, 0.2, D * 0.62), ["#d6cdca", "#c6bbbd", "#cfc3bd"][i % 3]!, [x, top + 0.11, 0], [0, (r() - 0.5) * 0.08, 0], "#a3969c"), ...[-1, 1].map((q) => put(new THREE.PlaneGeometry(0.13, D * 0.34).rotateX(-HALF), "#5c4e5c", [x + q * 0.09, top + 0.215, 0]))); }
    // Plaster on a part of it, with a rough edge, and mortar that ran down
    if (W > 2) for (const s of [-1, 1]) {
        const wide = Math.min(W * 0.55, 1.2 + r() * 1.8), mid = (r() - 0.5) * (W - wide - 0.7), face = s > 0 ? 0 : Math.PI, z = s * (D / 2 + 0.004), parts = 6;
        for (let i = 0; i < parts; i++) { const tall = 0.75 + 0.75 * sin((i + 0.6) / parts * Math.PI) + r() * 0.2; add(card([CELLS.plaster[0] + 20 + i * 30, CELLS.plaster[1], 40, 224], wide / parts + 0.002, tall, [mid + ((i + 0.5) / parts - 0.5) * wide, tall / 2 + 0.02, z], "#ddd2cc", [0, face, 0], 2)); }
        for (let i = 0; i < 5; i++) add(put(new THREE.BoxGeometry(0.07 + r() * 0.08, 0.05 + r() * 0.05, 0.03), "#d8cec9", [(r() - 0.5) * (W - 0.5), 0.45 * (1 + floor(r() * 5)), z]));
    }
    return across(all, turned);
}

/** Tall cogon grass, high enough to crouch in, with pale plumes. All of it is one shape. */
export function cogon(w: number, d: number, h: number, seed: number): G {
    const r = dice(seed + 3), places: number[] = [], normals: number[] = [], colors: number[] = [], low = new THREE.Color("#4c5f42"), c = new THREE.Color();
    const greens = ["#93a45e", "#a9b06a", "#7f9656", "#bdb878", "#8a9c62"].map((x) => new THREE.Color(x)), plume = new THREE.Color("#dcc7a2"), pale = new THREE.Color("#cdb48e");
    const corner = (p: THREE.Vector3, way: THREE.Vector3, color: THREE.Color) => { places.push(p.x, p.y, p.z); normals.push(way.x, way.y, way.z); colors.push(color.r, color.g, color.b); };
    /** A bent ribbon that gets thin at its end, with both its sides. */
    const blade = (x: number, z: number, way: number, tall: number, out: number, wide: number, color: THREE.Color, foot: THREE.Color, steps: number) => {
        const dx = cos(way), dz = sin(way), light = new THREE.Vector3(dx * 0.35, 0.9, dz * 0.35).normalize(), line: [THREE.Vector3, THREE.Vector3, THREE.Color][] = [];
        for (let i = 0; i <= steps; i++) { const t = i / steps, o = out * t * t, y = tall * (t - 0.12 * t * t * (out / tall) * 2), half = wide * (1 - t ** 1.6) + 0.004, at = new THREE.Vector3(x + dx * o, Math.max(0, y), z + dz * o), side = new THREE.Vector3(-dz * half, 0, dx * half); line.push([at.clone().sub(side), at.clone().add(side), foot.clone().lerp(color, Math.min(1, t * 1.35))]); }
        for (let i = 0; i < steps; i++) { const [a, b, k] = line[i]!, [e, f, l] = line[i + 1]!; for (const [p, q] of [[a, k], [b, k], [e, l], [b, k], [f, l], [e, l], [b, k], [a, k], [e, l], [f, l], [b, k], [e, l]] as const) corner(p, light, q); }
    };
    const tufts = Math.round(w * d * (phone ? 2.4 : 3.5)), nx = Math.max(1, Math.round(sqrt(tufts * w / d))), nz = Math.ceil(tufts / nx);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = ((i + 0.2 + r() * 0.6) / nx - 0.5) * (w - 0.1), z = ((j + 0.2 + r() * 0.6) / nz - 0.5) * (d - 0.1), n = phone ? 5 : 6, turn = r() * 6;
        for (let k = 0; k < n; k++) { const a = turn + k * 2.4, inner = k < n / 2, tall = h * (inner ? 0.8 + r() * 0.24 : 0.5 + r() * 0.3); c.copy(greens[floor(r() * 5)]!); const from = 0.05 + r() * 0.2; blade(x + cos(a) * from, z + sin(a) * from, a + (r() - 0.5) * 1.6, tall, (inner ? 0.1 : 0.32) + r() * 0.2, 0.05 + r() * 0.03, c, low, 2); }
        if (r() < 0.38) { // a stem with a soft pale plume that nods
            const a = r() * 6.28, tall = h * (0.9 + r() * 0.12), dx = cos(a), dz = sin(a), up = new THREE.Vector3(0.3, 0.9, 0.1).normalize();
            blade(x, z, a, tall, 0.14, 0.009, greens[3]!, low, 2);
            for (let k = 0; k < (phone ? 3 : 5); k++) { const q = a + (k - 2) * 1.3, o = 0.022, foot = new THREE.Vector3(x + dx * 0.09, tall - 0.3 + k * 0.03, z + dz * 0.09), end = new THREE.Vector3(x + dx * (0.2 + k * 0.012) + cos(q) * 0.03, tall + 0.1 - k * 0.035, z + dz * (0.2 + k * 0.012) + sin(q) * 0.03), mid = foot.clone().lerp(end, 0.45), side = new THREE.Vector3(cos(q) * o, 0, sin(q) * o); for (const t of [side, side.clone().negate()]) for (const p of [foot, mid.clone().add(t), end, mid.clone().add(t), foot, end]) corner(p, up, k % 2 ? plume : pale); }
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(places, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    // Trodden, darker ground below, so you can't look through at the bottom
    return [solid(g), put(new THREE.CircleGeometry(0.5, 26).rotateX(-HALF).scale(w * 0.98, 1, d * 0.98), "#8b7f58", [0, 0.022, 0], [0, 0, 0], "#8b7f58")];
}

/** A hanging cloth, `w` wide, `h` high, from y = 0 down, both its sides. `fold` is how deep the folds are, `print` its pattern. */
function hanging(w: number, h: number, color: string, low: string, fold: number, seed: number, print: (u: number, v: number, c: THREE.Color) => void, sag = 0): G {
    const g = new THREE.PlaneGeometry(w, h, Math.ceil(w * (phone ? 4 : 6)), phone ? 3 : 5).translate(0, -h / 2, 0), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = -p.getY(i) / h; p.setXYZ(i, x * (1 - 0.03 * sin(v * 3)), p.getY(i) - sag * (1 - (2 * x / w) ** 2) * (1 - v * 0.6) + v * v * 0.05 * sin(x * 5 + seed), (sin(x * 8 + seed + v) * 0.6 + sin(x * 17 + seed * 2 - v * 2) * 0.3) * fold * (0.35 + v * 0.8)); }
    g.computeVertexNormals();
    const one = shaded(put(g, color, [0, 0, 0], [0, 0, 0], low), (x, y, _z, _up, c) => { print(x / w + 0.5, -y / h, c); c.multiplyScalar(0.92 + 0.12 * cos(x * 8 + seed - y / h)); });
    return [one, back(one)];
}
const bamboo = (x: number, h: number): G => [put(new THREE.CylinderGeometry(0.045, 0.062, h, 7, 3), "#b98f62", [x, h / 2, 0], [0, 0, 0], "#7a5a4a"), ...many(4, (i) => put(tube(0.066 - i * 0.004, 0.025, 7), "#8f6c4c", [x, 0.35 + i * h * 0.24, 0])), put(lathe([[0.2, 0], [0.18, 0.07], [0.09, 0.1], [0.001, 0.1]], 8), "#b3a6a2", [x, 0, 0], [0, 0, 0], "#8a7d84")];

/** A blue trapal between two bamboo posts, with a patch, folds and rope. */
export function tarp(w: number, d: number, h: number, which: number): G {
    const turned = d > w, W = turned ? d : w, all: G = [...bamboo(-W / 2 + 0.05, h + 0.1), ...bamboo(W / 2 - 0.05, h + 0.1)], [main, low, line] = [["#5f93b8", "#3d6688", "#a9c8d8"], ["#6a9c94", "#446f6c", "#b9d6cc"]][which % 2] as [string, string, string], pale = new THREE.Color(line);
    all.push(...hanging(W - 0.16, h - 0.2, main, low, 0.05, which, (u, v, c) => { if (v < 0.06 || v > 0.94 || u < 0.02 || u > 0.98) c.lerp(pale, 0.55); }, 0.09).map((g) => g.translate(0, h, 0)));
    // Creases from how it was folded in the shop, the patch, and the knots
    for (const s of [-1, 1]) all.push(put(new THREE.PlaneGeometry(0.5, 0.42, 2, 2), "#8fb2c0", [W * 0.2, h * 0.42, s * 0.07], [0, s > 0 ? 0 : Math.PI, 0.12], "#6d93a4"), ...many(4, (i) => put(box(0.045, 0.012, 0.012), "#efe6d6", [W * 0.2 + (i % 2 - 0.5) * 0.42, h * 0.42 + (floor(i / 2) - 0.5) * 0.34, s * 0.076], [0, 0, 0.8])),
        ...[h - 0.08, h * 0.5, 0.3].map((y) => put(pipe([[s * (W / 2 - 0.05), y + 0.05, 0.06], [s * (W / 2 - 0.1), y, 0.02], [s * (W / 2 - 0.2), y - 0.02, 0]], 0.012, 4, 3), "#e9dfcc", [0, 0, 0])));
    all.push(put(pipe([[-W / 2, h + 0.06, 0], [0, h - 0.06, 0], [W / 2, h + 0.06, 0]], 0.012, 4, 8), "#e9dfcc", [0, 0, 0]));
    return across(all, turned);
}

/** A full line of washing: blankets and towels, close enough together that nobody sees through. */
export function washing(w: number, d: number, h: number, which: number): G {
    const turned = d > w, W = turned ? d : w, n = Math.max(2, Math.round((W - 0.2) / 1.05)), wide = (W - 0.2) / n, r = dice(which + 5), all: G = [...bamboo(-W / 2 + 0.05, h + 0.2), ...bamboo(W / 2 - 0.05, h + 0.2)], cloths: [string, string, string][] = [["#efe9de", "#c3b8bd", "#8fb0c8"], ["#9dbbd2", "#6f8dac", "#f0ebe0"], ["#dcb0b8", "#ac8494", "#f3e6e2"], ["#b0c8a6", "#7f9a80", "#f0ead8"], ["#c2b4d8", "#8f82ac", "#efe8ee"], ["#e2cfae", "#b09a86", "#a88f9a"]];
    all.push(put(pipe([[-W / 2, h + 0.14, 0], [0, h + 0.1, 0], [W / 2, h + 0.14, 0]], 0.012, 4, 8), "#ece4d6", [0, 0, 0]));
    for (let i = 0; i < n; i++) {
        const [main, low, line] = cloths[floor(r() * 6)]!, extra = new THREE.Color(line), kind = floor(r() * 4), x = (i + 0.5) * wide - (W - 0.2) / 2, tall = h - 0.22 - r() * 0.3;
        all.push(...hanging(wide + 0.05, tall, main, low, 0.05, i * 2 + which, (u, v, c) => { if (kind === 0 && floor(v * 9) % 3 === 1 || kind === 1 && v > 0.78 && v < 0.94 || kind === 2 && (floor(u * 6) + floor(v * 8)) % 2 === 0) c.lerp(extra, kind === 2 ? 0.4 : 0.75); }, 0.02).map((g) => g.translate(x, h + 0.11, (i % 2 - 0.5) * 0.05)), ...[-1, 1].map((s) => put(new THREE.BoxGeometry(0.035, 0.1, 0.07), ["#c98fa0", "#8fb4c4", "#a7c09a"][(i + s + 1) % 3]!, [x + s * wide * 0.36, h + 0.1, 0])));
    }
    return across(all, turned);
}

/** The drum you can hide in: green, dented, its lid pushed aside so there is a way in. */
export function hideout(h: number, which: number): G {
    const lines: [number, number][] = [[0.001, 0], [0.44, 0], [0.46, 0.03], [0.46, 0.05], [0.445, 0.07]];
    for (const y of [0.36, 0.74]) lines.push([0.445, y - 0.04], [0.485, y - 0.015], [0.485, y + 0.015], [0.445, y + 0.04]);
    lines.push([0.445, h - 0.09], [0.48, h - 0.06], [0.48, h - 0.02], [0.44, h - 0.01], [0.42, h - 0.12]);
    const lid = lathe([[0.001, 0.05], [0.4, 0.05], [0.44, 0.075], [0.485, 0.07], [0.49, 0.0], [0.47, -0.02], [0.001, -0.02]], 18), a = which * 1.05;
    return [
        shaded(put(lathe(lines, phone ? 13 : 20), "#5a9a88", [0, 0, 0], [0, a, 0], "#33625e"), (x, y, z, _up, c) => { const worn = sin(x * 9 + y * 5) * sin(z * 8 - y * 7); if (worn > 0.55) c.lerp(new THREE.Color("#a8765c"), 0.6); c.multiplyScalar(0.96 + 0.08 * sin(y * 40)); }),
        put(new THREE.CircleGeometry(0.43, 18).rotateX(-HALF), "#1f2a30", [0, h - 0.1, 0], [0, 0, 0], "#1f2a30"),
        put(lid, "#74b0a0", [cos(a) * 0.15, h + 0.07, sin(a) * 0.15], [sin(a) * 0.2, 0, -cos(a) * 0.2], "#4a8078"), put(pipe([[-0.1, 0, 0], [-0.07, 0.06, 0], [0.07, 0.06, 0], [0.1, 0, 0]], 0.014, 5, 6), "#c9c2c0", [cos(a) * 0.15, h + 0.13, sin(a) * 0.15], [0, 0, -cos(a) * 0.2]),
        ...many(2, (i) => put(box(0.05, 0.03, 0.18), "#d3ddd4", [cos(a + 2 + i * 2.6) * 0.47, 0.55, sin(a + 2 + i * 2.6) * 0.47], [0, -a - 2 - i * 2.6, 0])),
    ];
}

/** An old boulder with moss on its back, small ones at its foot and grass around it. */
export function rock(w: number, d: number, h: number, which: number): G {
    const r = dice(which + 11), moss = new THREE.Color("#8a9a62"), pale = new THREE.Color("#c9bfb8"), v = new THREE.Vector3();
    const stone = (detail: number, sx: number, sy: number, sz: number, at: At, seed: number) => {
        const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position!;
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i);
            let k = 1 + 0.07 * sin(v.x * 4 + seed) * sin(v.y * 5 + seed * 2) + 0.05 * sin(v.z * 7 + seed * 3 + v.x * 3);
            for (let f = 0; f < 6; f++) { const a = seed + f * 2.1, up = sin(f * 1.7 + seed) * 0.6, q = sqrt(1 - up * up), over = (v.x * cos(a) * q + v.y * up + v.z * sin(a) * q) * k - 0.8; if (over > 0) k -= over * 0.8; } // broken flat in places
            if (v.y < 0.1) { const wider = 1 + (0.1 - v.y) * 0.32; v.x *= wider; v.z *= wider; }
            p.setXYZ(i, v.x * k * sx, Math.max(-0.5 * sy, v.y * k * sy), v.z * k * sz);
        }
        g.deleteAttribute("normal"); g.deleteAttribute("uv");
        const whole = mergeVertices(g); whole.computeVertexNormals();
        return shaded(put(whole, "#aaa1a2", at, [0, 0, 0], "#6f6572"), (x, y, z, up, c) => { const spot = sin(x * 5 + seed) + sin(z * 6 + y * 3); if (up > 0.45 && spot > -0.3) c.lerp(moss, Math.min(0.75, (up - 0.45) * 2)); else if (spot > 1.2) c.lerp(pale, 0.45); });
    };
    const all: G = [stone(4, w * 0.47, h * 0.7, d * 0.47, [0, h * 0.33, 0], which)];
    for (let i = 0; i < 4; i++) { const a = which + i * 1.9 + r(), s = 0.16 + r() * 0.16; all.push(stone(2, s * 1.2, s * 0.85, s, [cos(a) * (w / 2 - s * 0.9), s * 0.3, sin(a) * (d / 2 - s * 0.9)], i + which)); }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, tall = 0.16 + r() * 0.22; all.push(put(new THREE.ConeGeometry(0.022, tall, 3, 1, true), ["#93a45e", "#7f9656", "#b2b070"][i % 3]!, [cos(a) * w * 0.46, tall / 2, sin(a) * d * 0.46], [(r() - 0.5) * 0.7, a, (r() - 0.5) * 0.7], "#56683f")); }
    return all;
}

const wheel = (r: number, wide: number, x: number, z: number): G => [put(lathe([[r * 0.6, -wide / 2], [r * 0.95, -wide / 2], [r, -wide * 0.32], [r, wide * 0.32], [r * 0.95, wide / 2], [r * 0.6, wide / 2]], phone ? 12 : 18).rotateX(HALF), "#3d3640", [x, r, z]), put(new THREE.CylinderGeometry(r * 0.62, r * 0.62, wide * 0.8, 14).rotateX(HALF), "#bdb8c0", [x, r, z]), put(new THREE.CylinderGeometry(r * 0.2, r * 0.24, wide + 0.04, 8).rotateX(HALF), "#7d7684", [x, r, z]), ...many(6, (i) => put(new THREE.CylinderGeometry(r * 0.06, r * 0.06, wide * 0.86, 5).rotateX(HALF), "#6f6876", [x + cos(i * 1.047) * r * 0.42, r + sin(i * 1.047) * r * 0.42, z]))];

/** The fishball cart: a painted box on bicycle wheels, a pan, sauces, cold drinks, and a striped roof. */
export function cart(w: number, d: number, h: number): G {
    const turned = d > w, W = turned ? d : w, D = turned ? w : d, all: G = [], add = (...g: G) => all.push(...g), hx = W / 2, hz = D * 0.4, wood = "#9c7458", top = 1.28;
    add(put(box(W - 0.1, 0.82, hz * 2 - 0.04), "#5b4a52", [0, 0.82, 0]));
    for (const s of [-1, 1]) {
        const face = s > 0 ? 0 : Math.PI;
        add(...cover(CELLS.planks, W - 0.08, 0.82, 1.2, [0, 0.82, s * hz], "#8fbdb0", [0, face, 0]), card(CELLS.fishball, W * 0.48, W * 0.12, [W * 0.19, 0.86, s * (hz + 0.012)], "#ffffff", [0, face, 0], 2), ...cover(CELLS.planks, hz * 2, 0.82, 1.2, [s * (hx - 0.04), 0.82, 0], "#86b2a6", [0, s * HALF, 0]));
        for (const y of [0.45, 1.19]) add(put(box(W - 0.02, 0.07, 0.05), "#efe4d0", [0, y, s * (hz + 0.01)], [0, 0, 0], "#c4b2a4"));
        for (const x of [-1, 1]) add(put(box(0.08, 0.86, 0.08), wood, [x * (hx - 0.05), 0.82, s * hz]), put(box(0.055, h - top, 0.055), "#e6dccb", [x * (hx - 0.12), (h + top) / 2, s * (hz - 0.03)], [0, 0, 0], "#a89a94"), put(box(0.07, 0.42, 0.07), wood, [hx - 0.2, 0.21, s * (hz - 0.05)]));
        // Big thin wheels with spokes
        const x = -W * 0.18, z = s * (hz + 0.09);
        add(put(new THREE.TorusGeometry(0.4, 0.035, 5, phone ? 14 : 20), "#3d3640", [x, 0.435, z]), put(new THREE.TorusGeometry(0.355, 0.014, 3, phone ? 14 : 20), "#c9c4c8", [x, 0.435, z]), put(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8).rotateX(HALF), "#a8a2a8", [x, 0.435, z]), ...many(8, (i) => put(new THREE.CylinderGeometry(0.007, 0.007, 0.72, 3), "#d8d3d6", [x, 0.435, z], [0, 0, i * Math.PI / 8])));
    }
    add(put(box(W, 0.06, D * 0.86), "#d9b98e", [0, top - 0.03, 0], [0, 0, 0], "#a98468"), ...[-1, 1].map((s) => put(box(W, 0.05, 0.04), "#b89070", [0, top + 0.02, s * D * 0.42])));
    // The pan full of fishballs, hot on its burner, and sticks in a can
    add(put(tube(0.2, 0.08, 12), "#6d6470", [-W * 0.27, top, 0]), put(lathe([[0.001, 0.02], [0.18, 0.03], [0.34, 0.15], [0.37, 0.16], [0.33, 0.13], [0.001, 0.1]], 18), "#5a525e", [-W * 0.27, top + 0.06, 0], [0, 0, 0], "#3f3844"), put(new THREE.CircleGeometry(0.3, 16).rotateX(-HALF), "#c08a4c", [-W * 0.27, top + 0.18, 0], [0, 0, 0], "#c08a4c"));
    for (let i = 0; i < 22; i++) { const q = sqrt((i + 0.5) / 22) * 0.26; add(put(new THREE.IcosahedronGeometry(0.046, phone ? 0 : 1), ["#efdcb8", "#e2bd88", "#e8caa0"][i % 3]!, [-W * 0.27 + cos(i * 2.4) * q, top + 0.2, sin(i * 2.4) * q], [0, 0, 0], "#c49460")); }
    for (const s of [-1, 1]) add(put(pipe([[0.35 * s, 0.2, 0], [0.42 * s, 0.24, 0], [0.42 * s, 0.24, 0.08], [0.35 * s, 0.2, 0.08]], 0.014, 4, 5), "#4f4854", [-W * 0.27, top, -0.04]));
    add(put(lathe([[0.07, 0], [0.08, 0.17], [0.07, 0.17], [0.06, 0.02]], 10), "#9fb8c8", [-W * 0.05, top, D * 0.25]), ...many(9, (i) => put(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3), "#e6cfa0", [-W * 0.05 + cos(i * 2.4) * 0.03, top + 0.2, D * 0.25 + sin(i * 2.4) * 0.03], [sin(i) * 0.12, 0, cos(i) * 0.12])));
    // Three jars of sauce, three jugs of samalamig
    ["#8a4f3c", "#c89a6a", "#6a4438"].forEach((c, i) => add(put(lathe([[0.001, 0], [0.075, 0], [0.08, 0.02], [0.08, 0.13], [0.06, 0.16], [0.001, 0.16]], 12), c, [-W * 0.05 + i * 0.19, top, -D * 0.22]), put(tube(0.066, 0.03, 10), "#efe6da", [-W * 0.05 + i * 0.19, top + 0.155, -D * 0.22])));
    [["#e2a9b8", "#b87a92"], ["#a9d0a0", "#74a07c"], ["#caa27c", "#8f6a58"]].forEach(([c, low], i) => { const x = W * (0.13 + i * 0.13), z = D * 0.06 * (i % 2 ? -1 : 1); add(put(lathe([[0.001, 0], [0.13, 0], [0.145, 0.03], [0.145, 0.34], [0.12, 0.38], [0.001, 0.38]], 14), c!, [x, top, z], [0, 0, 0], low), put(lathe([[0.15, 0], [0.15, 0.03], [0.05, 0.06], [0.03, 0.1], [0.001, 0.1]], 14), "#f0ece6", [x, top + 0.38, z]), put(box(0.03, 0.03, 0.08), "#f0ece6", [x, top + 0.08, z + 0.17]), ...many(3, (k) => put(new THREE.BoxGeometry(0.06, 0.05, 0.012), "#f6f4f2", [x + (k - 1) * 0.07, top + 0.27 + (k % 2) * 0.04, z + 0.143], [0, 0, k]))); });
    add(...many(5, (i) => put(lathe([[0.03, 0], [0.042, 0.1], [0.036, 0.1], [0.026, 0.01]], 8), "#f0ece6", [W * 0.41, top + i * 0.022, D * 0.24])));
    // Roof: stripes, a wavy edge, and handles to push it with
    const n = 9;
    for (let i = 0; i < n; i++) { const c = i % 2 ? "#f1e7d8" : "#c48a9e", low = i % 2 ? "#cfc0b8" : "#96647e", x = (i + 0.5) * W / n - W / 2; for (const s of [-1, 1]) add(put(new THREE.BoxGeometry(W / n, 0.035, D / 2 + 0.02, 1, 1, 3), c, [x, h + 0.0, s * D * 0.25], [s * 0.13, 0, 0], low), put(new THREE.CylinderGeometry(W / n / 2, W / n / 2, 0.02, 7, 1, false, 0, Math.PI).rotateX(HALF).rotateZ(-HALF).scale(1, 1.1, 1), c, [x, h - 0.07, s * (D / 2)], [0, 0, 0], low)); }
    for (const s of [-1, 1]) add(put(pipe([[hx - 0.1, 0.98, s * hz * 0.7], [hx - 0.02, 1.0, s * hz * 0.7], [hx + 0.01, 1.0, s * hz * 0.6]], 0.024, 6, 5), "#8a6450", [0, 0, 0]));
    add(put(new THREE.CylinderGeometry(0.024, 0.024, hz * 1.24, 6).rotateX(HALF), "#8a6450", [hx + 0.01, 1.0, 0]));
    return across(all, turned);
}

/** A delivery truck with a canvas over its load. Its nose is at +x (or at -z when it stands the other way). */
export function truck(w: number, d: number, h: number): G {
    const turned = d > w, W = turned ? d : w, D = turned ? w : d, all: G = [], add = (...g: G) => all.push(...g), hx = W / 2, hz = D / 2, main = "#6f96ac", dark = "#48687f", chrome = "#d3d6da", back0 = -hx + 0.05, bed = hx - 1.75, long = bed - back0, mid = (bed + back0) / 2, deck = 0.95;
    add(put(box(W - 0.3, 0.2, D * 0.42), "#4a424e", [0, 0.62, 0]), put(box(long, 0.1, D - 0.1), "#8a6650", [mid, deck - 0.05, 0]));
    // The load: sides of boards, and a canvas on hoops, laced with rope
    for (const s of [-1, 1]) {
        const face = s > 0 ? 0 : Math.PI, z = s * (hz - 0.06);
        add(...cover(CELLS.planks, long, 0.62, 1.24, [mid, deck + 0.31, z], "#c4a27e", [0, face, 0]), put(box(long, 0.62, 0.05), "#8a6650", [mid, deck + 0.31, z - s * 0.04]), put(box(long + 0.04, 0.07, 0.07), main, [mid, deck + 0.63, z]), put(box(long + 0.04, 0.07, 0.07), main, [mid, deck + 0.02, z]));
        for (let i = 0; i < 5; i++) add(put(box(0.09, 0.7, 0.06), main, [back0 + 0.05 + i * (long - 0.1) / 4, deck + 0.31, z + s * 0.012], [0, 0, 0], dark));
    }
    const steps = phone ? 8 : 12, ribs = phone ? 9 : 14, canvas = new THREE.PlaneGeometry(1, 1, ribs, steps), p = canvas.attributes.position!, foot = deck + 0.55, rise = h - 0.04 - foot;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, a = (0.5 - p.getY(i)) * Math.PI, dip = 0.035 * (1 - abs(cos(u * Math.PI * 4))), k = 1 - dip; p.setXYZ(i, back0 + u * long, foot + Math.sign(sin(a)) * abs(sin(a)) ** 0.55 * rise * k, -Math.sign(cos(a)) * abs(cos(a)) ** 0.42 * (hz - 0.02) * k); }
    canvas.computeVertexNormals();
    const sheet = put(canvas, "#a3ab8c", [0, 0, 0], [0, 0, 0], "#6f7a68"), flip = sheet.attributes.normal!.getY(floor(sheet.attributes.normal!.count / 2)) < 0;
    add(shaded(flip ? back(sheet) : sheet, (x, y, z, _up, c) => { c.multiplyScalar(0.93 + 0.09 * sin(x * 5 + z * 2) * sin(y * 4 + x)); if (abs(x - mid - 0.5) < 0.3 && abs(z) > hz * 0.8 && y < foot + 0.7) c.lerp(new THREE.Color("#c2b494"), 0.5); }));
    for (const x of [back0 + 0.01, bed - 0.01]) { const line = new THREE.Shape(); for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, z = -Math.sign(cos(a)) * abs(cos(a)) ** 0.42 * (hz - 0.04), y = foot + abs(sin(a)) ** 0.55 * (rise - 0.03); if (i) line.lineTo(z, y); else line.moveTo(z, y); } const end = put(new THREE.ShapeGeometry(line, 3), x < 0 ? "#79806c" : "#8f9880", [x, 0, 0], [0, x < 0 ? -HALF : HALF, 0], "#59604f"); add(end); }
    add(put(box(0.06, 0.62, D - 0.16), "#9c7a60", [back0, deck + 0.31, 0]), put(box(0.03, 1.0, 0.5), "#5c6256", [back0 - 0.012, foot + 0.55, 0.3], [0, 0, 0], "#4c5248"), card(CELLS.plate, 0.5, 0.17, [back0 - 0.045, deck + 0.25, -0.5], "#ffffff", [0, -HALF, 0]));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(put(pipe([[back0 + 0.3 + i * (long - 0.6) / 3, foot + 0.3, s * (hz + 0.0)], [back0 + 0.4 + i * (long - 0.6) / 3, foot + 0.05, s * (hz + 0.005)], [back0 + 0.3 + i * (long - 0.6) / 3, deck + 0.02, s * (hz - 0.01)]], 0.012, 4, 3), "#e9dfcc", [0, 0, 0]));
    // Cab: one rounded outline pulled across, windows let in, lamps, bumper, mirrors
    const cx = bed + 0.08, line = new THREE.Shape(([[cx, 0.62], [hx - 0.06, 0.62], [hx - 0.04, 0.9], [hx - 0.08, 1.32], [hx - 0.34, 2.12], [hx - 0.46, 2.24], [cx + 0.1, 2.26], [cx, 2.16]] as [number, number][]).map(([x, y]) => new THREE.Vector2(x, y))), cw = D * 0.92;
    add(put(new THREE.ExtrudeGeometry(line, { depth: cw - 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2, steps: 2 }).translate(0, 0, -(cw - 0.08) / 2), main, [0, 0, 0], [0, 0, 0], dark));
    const lean = Math.atan2(0.26, 0.8), glass = "#a9c8d4", deep = "#5f7f94";
    add(put(new THREE.PlaneGeometry(cw - 0.24, 0.66, 3, 2).rotateX(-lean).rotateY(HALF), glass, [hx - 0.172, 1.74, 0], [0, 0, 0], deep));
    for (const s of [-1, 1]) {
        const z = s * (cw / 2 + 0.006), face = s > 0 ? 0 : Math.PI;
        add(put(new THREE.PlaneGeometry(0.74, 0.56, 2, 2), glass, [cx + 0.6, 1.74, z], [0, face, 0], deep), ...[[0, 0.3, 0.8, 0.035], [0, -0.3, 0.8, 0.035], [-0.385, 0, 0.035, 0.6], [0.385, 0, 0.035, 0.6]].map(([x, y, a, b]) => put(box(a!, b!, 0.02), "#e6ddd0", [cx + 0.6 + x!, 1.74 + y!, z])), put(box(1.0, 0.05, 0.02), "#efe4d0", [cx + 0.68, 1.3, z]), put(box(0.14, 0.035, 0.035), chrome, [cx + 0.35, 1.2, z + s * 0.01]), ...[cx + 0.16, cx + 1.06].map((x) => put(box(0.012, 0.62, 0.012), dark, [x, 0.98, z])));
        add(put(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14).rotateZ(HALF), chrome, [hx - 0.04, 0.95, s * cw * 0.36]), put(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 12).rotateZ(HALF), "#ffeebf", [hx - 0.03, 0.95, s * cw * 0.36], [0, 0, 0], "#ffeebf"), put(box(0.05, 0.3, 0.14), "#4a424e", [hx - 0.32, 1.72, s * (hz - 0.05)]), put(pipe([[hx - 0.3, 1.5, s * cw * 0.48], [hx - 0.26, 1.56, s * (hz - 0.05)], [hx - 0.32, 1.7, s * (hz - 0.05)]], 0.014, 4, 4), "#4a424e", [0, 0, 0]));
        add(...wheel(0.46, 0.3, hx - 0.82, s * (hz - 0.2)), ...wheel(0.46, 0.34, -hx * 0.5, s * (hz - 0.22)), put(new THREE.CylinderGeometry(0.56, 0.56, 0.34, 12, 1, true, 0, Math.PI).rotateX(HALF).rotateZ(HALF), dark, [hx - 0.82, 0.47, s * (hz - 0.19)]), put(box(0.03, 0.34, 0.36), "#4a424e", [-hx * 0.5 - 0.6, 0.5, s * (hz - 0.22)]));
    }
    add(put(box(0.14, 0.2, D * 0.94), chrome, [hx - 0.07, 0.55, 0], [0, 0, 0], "#8e96a0"), ...many(5, (i) => put(box(0.02, 0.03, cw * 0.46), "#4f5a68", [hx - 0.022 - i * 0.003, 0.84 + i * 0.075, 0])), put(box(0.04, 0.16, cw * 0.7), "#efe4d0", [hx - 0.41, 2.13, 0], [0, 0, 0.3]), put(box(0.025, 0.68, 0.035), "#e6ddd0", [hx - 0.168, 1.74, 0], [0, 0, lean]));
    add(put(box(0.7, 0.34, 0.3), "#8d8a92", [-0.1, 0.58, hz - 0.22]), put(new THREE.CylinderGeometry(0.17, 0.17, 0.8, 10).rotateZ(HALF), "#9aa0a6", [0.0, 0.58, -hz + 0.24]));
    return turned ? all.map((g) => g.rotateY(HALF)) : all;
}

/** Leaves under a tree, all in one shape. */
export function dryLeaves(which: number): THREE.BufferGeometry {
    const r = dice(which + 23), g = new THREE.CircleGeometry(1, 6).rotateX(-HALF).toNonIndexed(), n = 60, places = new Float32Array(n * g.attributes.position!.count * 3), colors = new Float32Array(places.length), normals = new Float32Array(places.length), from = g.attributes.position!, v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (let i = 0, k = 0; i < n; i++) { const a = r() * 6.28, far = 0.9 + r() ** 0.6 * 3.2, turn = r() * 6; c.set(["#857a4e", "#8f6650", "#6f7450", "#94785c"][i % 4]!); for (let j = 0; j < from.count; j++, k += 3) { v.fromBufferAttribute(from, j).multiply(new THREE.Vector3(0.085, 1, 0.042)).applyAxisAngle(up, turn); places.set([v.x + cos(a) * far, 0.018 + i % 3 * 0.003, v.z + sin(a) * far], k); normals.set([0, 1, 0], k); colors.set([c.r, c.g, c.b], k); } }
    const all = new THREE.BufferGeometry();
    all.setAttribute("position", new THREE.BufferAttribute(places, 3)); all.setAttribute("normal", new THREE.BufferAttribute(normals, 3)); all.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return solid(all);
}
