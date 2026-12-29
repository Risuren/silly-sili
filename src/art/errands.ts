// Everything the errands use, painted like the rest of the street: the pump, the laundry, the grill, the chicken.
// They stand around 0, 0 with the kid in front of them (+z), just as big and in the same places as the match thinks.
// No strong red or yellow here: those say "danger" and "go there".
import * as THREE from "three";
import { join } from "../paint.js";
import { card, CELLS, cover, put } from "./atlas.js";
import { box, tube } from "./corner.js";

type G = THREE.BufferGeometry[];
type At = [number, number, number];
const HALF = Math.PI / 2, { sin, cos } = Math;
const many = (n: number, make: (i: number) => THREE.BufferGeometry | G): G => Array.from({ length: n }, (_, i) => make(i)).flat();
const ball = (x: number, y: number, z: number, wide = 10, high = 7) => new THREE.SphereGeometry(1, wide, high).scale(x, y, z);
/** Something turned on a wheel: a list of [how wide, how high]. */
const lathe = (line: [number, number][], sides = 14) => new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const hoop = (r: number, thick: number, sides = 16) => new THREE.TorusGeometry(r, thick, 5, sides).rotateX(HALF);
/** A bent pipe or a wire through some points. */
const pipe = (points: At[], r: number, sides = 6, steps = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides);
const moved = (g: G, x: number, y: number, z: number, turn = 0) => g.map((one) => one.rotateY(turn).translate(x, y, z));

/** A plastic pail. */
const pail = (color: string, low: string, water = true): G => [
    put(lathe([[0.001, 0], [0.205, 0], [0.225, 0.05], [0.265, 0.33], [0.29, 0.345], [0.285, 0.375], [0.25, 0.37], [0.235, 0.3], [0.001, 0.3]], 16), color, [0, 0, 0], [0, 0, 0], low),
    put(hoop(0.25, 0.012), low, [0, 0.24, 0]), ...(water ? [put(new THREE.CircleGeometry(0.245, 16).rotateX(-HALF), "#bfe2ea", [0, 0.325, 0], [0, 0, 0], "#bfe2ea"), put(new THREE.CircleGeometry(0.1, 8).rotateX(-HALF), "#e6f4f4", [0.07, 0.329, 0.05], [0, 0, 0], "#e6f4f4")] : []),
];
/** A wide washing basin. */
const batya = (r: number, h: number, color: string, low: string, inside: string): G => [
    put(lathe([[0.001, 0], [r * 0.72, 0], [r * 0.78, h * 0.12], [r * 0.95, h * 0.9], [r, h * 0.92], [r, h], [r * 0.92, h], [r * 0.86, h * 0.82], [0.001, h * 0.82]], 20), color, [0, 0, 0], [0, 0, 0], low),
    put(new THREE.CircleGeometry(r * 0.88, 20).rotateX(-HALF), inside, [0, h * 0.86, 0], [0, 0, 0], inside), put(hoop(r * 0.87, 0.014, 20), low, [0, h * 0.5, 0]),
];
const suds = (n: number, r: number, y: number): G => many(n, (i) => { const size = 0.035 + ((i * 7) % 5) * 0.013, far = Math.sqrt((i + 0.6) / n); return put(ball(size * 1.25, size * 0.8, size * 1.25, 6, 4), i % 4 ? "#f6f4f2" : "#e4eef4", [cos(i * 2.4) * r * far, y + (1 - far) * 0.03, sin(i * 2.4) * r * far], [0, 0, 0], "#d4e0e8"); });
/** Wet cloth thrown on a heap: a ball with deep folds. */
const crumple = (r: number, i: number): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(1, 12, 7), p = g.attributes.position!;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = r * (0.86 + 0.2 * Math.abs(sin(x * 4 + z * 3 + i * 2)) - 0.16 * Math.abs(cos(z * 5 - y * 4 + i))); p.setXYZ(k, x * f * 1.25, y * f * 0.62, z * f * 1.1); }
    g.computeVertexNormals();
    return g;
};

/** The street pump: worn green iron on a wet slab. Its handle moves, so scenery.ts holds that one: see `handle`. */
export const pump = (): G => [
    put(lathe([[1.02, 0], [1, 0.12], [0.95, 0.16], [0.001, 0.16]], 22), "#c4bdb8", [0, 0, 0], [0, 0, 0], "#94888e"), put(new THREE.CircleGeometry(0.6, 14).rotateX(-HALF).scale(1, 1, 0.8), "#8f8a94", [0.05, 0.166, 0.48], [0, 0, 0], "#8f8a94"),
    put(lathe([[0.27, 0], [0.27, 0.06], [0.17, 0.1], [0.14, 0.2], [0.135, 0.72], [0.17, 0.76], [0.18, 0.84], [0.19, 1.2], [0.23, 1.24], [0.23, 1.3], [0.12, 1.36], [0.05, 1.38], [0.001, 1.38]], 12), "#5a9484", [0, 0.14, 0], [0, 0, 0], "#365f5a"),
    ...many(4, (i) => put(tube(0.026, 0.05, 6), "#8a7a74", [cos(i * HALF + 0.8) * 0.21, 0.18, sin(i * HALF + 0.8) * 0.21])), ...many(5, (i) => put(ball(0.035 + i % 2 * 0.02, 0.06, 0.012, 6, 4), "#9a6a50", [cos(i * 2.2) * 0.135, 0.42 + i * 0.09, sin(i * 2.2) * 0.135], [0, -i * 2.2 + HALF, 0])),
    put(pipe([[0, 1.12, 0.12], [0, 1.14, 0.34], [0, 1.1, 0.52], [0, 0.98, 0.6]], 0.066, 9), "#5a9484", [0, 0, 0], [0, 0, 0], "#3a6862"), put(hoop(0.072, 0.018, 10), "#3f6c64", [0, 0.985, 0.6], [0.3, 0, 0]),
    ...[-1, 1].map((s) => put(box(0.03, 0.24, 0.1), "#4a7f74", [s * 0.075, 1.46, 0])), put(tube(0.022, 0.2, 7).rotateZ(HALF), "#8d8a92", [0.1, 1.45, 0]), put(tube(0.024, 0.22, 6), "#8d8a92", [0, 1.42, 0.05]),
    ...moved(pail("#6f9fc4", "#4a7599"), 0, 0.17, 0.66, 0.4), put(pipe([[-0.27, 0.52, 0.66], [-0.2, 0.4, 0.92], [0, 0.35, 0.985], [0.2, 0.4, 0.92], [0.27, 0.52, 0.66]], 0.011, 4), "#a29ca4", [0, 0, 0]),
];
/** The pump's handle, from where it turns toward the back. */
export const handle = (): THREE.BufferGeometry => join([put(pipe([[0, 0, 0.12], [0, 0.02, -0.2], [0, 0.0, -0.6], [0, -0.05, -0.98]], 0.036, 8), "#6f8f88", [0, 0, 0], [0, 0, 0], "#48665f"), put(ball(0.055, 0.055, 0.1), "#a5825e", [0, -0.045, -0.93], [0, 0, 0], "#7c5c48")]);

const LEAF = ["#b98a4c", "#a8704a", "#c2a05c", "#8f9458", "#96684e"];
/** Broom, a woven bin and a heap of mango leaves. */
export const sweeping = (): G => [
    ...moved([put(lathe([[0.001, 0], [0.2, 0], [0.24, 0.1], [0.29, 0.62], [0.3, 0.66], [0.27, 0.66], [0.24, 0.5], [0.001, 0.45]], 14), "#c9a878", [0, 0, 0], [0, 0, 0], "#8d6a52"), ...many(4, (i) => put(hoop(0.222 + i * 0.02, 0.016, 14), i % 2 ? "#a88460" : "#dcc094", [0, 0.1 + i * 0.16, 0])), ...many(8, (i) => put(ball(0.1, 0.02, 0.06, 6, 4), LEAF[i % 5]!, [cos(i * 2.4) * 0.14, 0.6 + (i % 3) * 0.03, sin(i * 2.4) * 0.14], [0.4, i, 0.3]))], -0.25, 0, -1.0),
    ...many(26, (i) => put(new THREE.CylinderGeometry(0.007, 0.003, 0.62, 3), ["#d6b57c", "#bf9a62", "#e0c592"][i % 3]!, [0.24 + cos(i * 2.4) * 0.018 * Math.sqrt(i) * 0.9, 0.31, -0.86 + sin(i * 2.4) * 0.016 * Math.sqrt(i)], [sin(i * 2.4) * -0.03 * Math.sqrt(i), 0, cos(i * 2.4) * 0.035 * Math.sqrt(i) + 0.08], "#8c6a48")),
    ...[0.5, 0.56].map((y) => put(hoop(0.066, 0.016, 10), "#7d9aa4", [0.21, y, -0.865])), put(tube(0.026, 1.15, 7), "#b08a62", [0.215, 0.5, -0.87], [-0.05, 0, 0.13], "#8a664c"),
    ...many(34, (i) => { const r = 0.12 + Math.sqrt(i) * 0.24, a = i * 2.4, leaf = new THREE.PlaneGeometry(0.3, 0.12, 4, 2), p = leaf.attributes.position!; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 0.15; p.setY(k, p.getY(k) * (1 - u * u * 0.92)); p.setZ(k, u * u * 0.045 + Math.abs(p.getY(k)) * 0.35); } return put(leaf.rotateX(-HALF), LEAF[i % 5]!, [cos(a) * r, 0.035 + Math.max(0, 0.12 - r * 0.12) + (i % 4) * 0.008, sin(a) * r], [((i * 7) % 5 - 2) * 0.1, i * 1.7, ((i * 3) % 5 - 2) * 0.1], LEAF[(i + 1) % 5]!); }),
];

/** Dishes in a tub of suds, a clean pile on a stool. */
export const dishes = (): G => [
    ...moved([...batya(0.76, 0.42, "#7fb0c8", "#4f7f9c", "#d3e6ec"), ...suds(48, 0.62, 0.365), ...many(3, (i) => put(lathe([[0.001, 0], [0.13, 0.01], [0.25, 0.05], [0.26, 0.06], [0.001, 0.03]], 14), ["#f4efe6", "#e8d3cf", "#dfe9e2"][i]!, [-0.28 + i * 0.27, 0.42, 0.1 - i * 0.16], [1.0, i * 0.9, 0.35], "#cfc6c4"))], 0, 0, -0.7),
    ...moved([put(box(0.8, 0.05, 0.56), "#c09468", [0, 0.33, 0], [0, 0, 0], "#94694e"), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => put(box(0.07, 0.31, 0.07), "#a47a56", [x * 0.33, 0.155, z * 0.21], [0, 0, 0], "#765444"))), put(box(0.62, 0.05, 0.04), "#94694e", [0, 0.16, 0.21]),
        ...many(6, (i) => [put(lathe([[0.001, 0], [0.13, 0], [0.155, 0.02], [0.262, 0.05], [0.27, 0.06], [0.25, 0.062], [0.001, 0.028]], 14), i % 2 ? "#f6f1e8" : "#ece6e2", [-0.12 + (i % 2) * 0.012, 0.36 + i * 0.036, 0], [0, i, 0], "#c9bfc4"), ...(i === 5 ? [put(hoop(0.215, 0.007, 20), "#7fa8b4", [-0.108, 0.585, 0])] : [])]),
        ...[0, 1].map((i) => put(lathe([[0.001, 0], [0.055, 0], [0.066, 0.13], [0.06, 0.13], [0.05, 0.02], [0.001, 0.02]], 12), ["#9fc4c0", "#d9a8a4"][i]!, [0.27, 0.355, -0.1 + i * 0.19])), put(box(0.14, 0.05, 0.09), "#a8b878", [0.06 + 0.2, 0.38, 0.22], [0, 0.4, 0], "#7f9460")], 1.2, 0, -0.7),
    put(new THREE.CircleGeometry(0.5, 12).rotateX(-HALF).scale(1.3, 1, 0.7), "#a79ca4", [0.3, 0.036, -0.1], [0, 0, 0], "#a79ca4"),
];

/** The board that sells load. */
export const loadStand = (): G => [
    ...[-0.66, 0.66].flatMap((x) => [put(box(0.1, 2.2, 0.1), "#a07c62", [x, 1.1, -0.76], [0, 0, 0], "#73534a"), put(box(0.16, 0.12, 0.44), "#8a6656", [x, 0.06, -0.76])]),
    put(box(1.5, 1.04, 0.06), "#8a6656", [0, 1.55, -0.745]), ...cover(CELLS.plaster, 1.4, 0.94, 0.94, [0, 1.55, -0.712], "#f6ecd8"), card(CELLS.load, 1.36, 0.42, [0, 1.79, -0.704]), card(CELLS.price, 0.62, 0.27, [-0.33, 1.38, -0.702], "#ffffff", [0, 0, 0.02]),
    // A telephone, painted by hand
    ...moved([put(box(0.24, 0.4, 0.03), "#4a5470", [0, 0, 0], [0, 0, 0], "#3a4058"), put(box(0.19, 0.24, 0.012), "#a8d4cc", [0, 0.04, 0.018], [0, 0, 0], "#7fb4b0"), ...many(6, (i) => put(box(0.045, 0.026, 0.012), "#e8e2d4", [(i % 3 - 1) * 0.062, -0.115 - Math.floor(i / 3) * 0.04, 0.018]))], 0.36, 1.37, -0.69),
    ...cover(CELLS.yero, 1.8, 0.62, 0.9, [0, 2.3, -0.7], "#8fb0a4", [-HALF + 0.25, 0, 0]), put(box(1.8, 0.03, 0.62), "#6f7a80", [0, 2.275, -0.7], [0.25, 0, 0]), put(box(1.3, 0.05, 0.3), "#b98f68", [0, 0.98, -0.6], [0, 0, 0], "#8a6656"),
    ...[-0.4, -0.22, 0.3].map((x, i) => put(lathe([[0.001, 0], [0.06, 0], [0.062, 0.13], [0.05, 0.15], [0.001, 0.15]], 10), ["#c4a0b0", "#9ab8a8", "#a8b8d0"][i]!, [x, 1.005, -0.58])),
];

/** The pole with the wires that somebody always has to fix. */
export const wirePole = (): G => [
    put(new THREE.CylinderGeometry(0.115, 0.165, 5.2, 9, 5), "#a08878", [0, 2.6, -0.8], [0, 0, 0], "#6f5a5a"), ...[1.0, 2.4, 3.6].map((y) => put(hoop(0.155 - y * 0.008, 0.014, 10), "#7f7a84", [0, y, -0.8])),
    ...[4.7, 4.25].flatMap((y, k) => [put(box(1.6 - k * 0.5, 0.1, 0.1), "#8a7062", [0, y, -0.7], [0, 0, 0], "#695450"), ...[-1, 1].map((s) => put(lathe([[0.001, 0], [0.05, 0], [0.03, 0.04], [0.055, 0.07], [0.03, 0.1], [0.045, 0.13], [0.001, 0.15]], 8), "#d8dcdc", [s * (0.68 - k * 0.24), y + 0.05, -0.7]))]),
    put(tube(0.16, 0.5, 10), "#9aa4a8", [0.32, 3.2, -0.78], [0, 0, 0], "#737c88"), put(box(0.3, 0.06, 0.08), "#7f7a84", [0.16, 3.45, -0.78]),
    // The box, its door hanging open
    put(box(0.8, 1, 0.26), "#93a3a6", [0, 1.4, -0.62], [0, 0, 0], "#6c7a86"), put(box(0.68, 0.86, 0.02), "#4c4a58", [0, 1.4, -0.485], [0, 0, 0], "#3c3848"), put(box(0.035, 0.98, 0.62), "#a4b2b2", [-0.42, 1.4, -0.22], [0, -0.35, 0], "#7c8a92"), put(box(0.86, 0.05, 0.34), "#7a8890", [0, 1.92, -0.6]),
    ...many(3, (i) => [put(box(0.13, 0.13, 0.07), "#d9d2c6", [-0.2 + i * 0.2, 1.68, -0.45], [0, 0, 0], "#a8a0a4"), put(box(0.13, 0.13, 0.07), "#d9d2c6", [-0.2 + i * 0.2, 1.1, -0.45], [0, 0, 0], "#a8a0a4"), put(pipe([[-0.2 + i * 0.2, 1.64, -0.41], [-0.24 + i * 0.22, 1.5, -0.33], [-0.16 + i * 0.17, 1.3, -0.35], [-0.2 + i * 0.2, 1.12, -0.41]], 0.022, 6), ["#b8705f", "#c9b475", "#6f9cc4"][i]!, [0, 0, 0])]),
    put(pipe([[0.3, 1.9, -0.62], [0.32, 2.6, -0.68], [0.3, 3.2, -0.72]], 0.03, 6), "#4c4654", [0, 0, 0]), ...many(3, (i) => put(pipe([[0.3, 3.7, -0.76], [0.5 - i * 0.4, 4.1 + i * 0.05, -0.55], [0.68 * (i - 1), 4.85, -0.7]], 0.014, 4), "#4c4654", [0, 0, 0])),
];

/** One rubber slipper, its toes toward +z. */
export const slipper = (sole: string, strap: string): G => {
    const line = new THREE.Shape(); line.moveTo(0, -0.27); line.bezierCurveTo(0.12, -0.28, 0.1, -0.1, 0.09, 0); line.bezierCurveTo(0.14, 0.12, 0.13, 0.27, 0.02, 0.28); line.bezierCurveTo(-0.12, 0.28, -0.12, 0.12, -0.085, 0); line.bezierCurveTo(-0.1, -0.1, -0.12, -0.28, 0, -0.27);
    const cut = (h: number, k: number) => new THREE.ExtrudeGeometry(line, { depth: h, bevelEnabled: false, curveSegments: 7 }).scale(k, k, 1).rotateX(HALF).translate(0, h, 0);
    return [put(cut(0.035, 1), sole, [0, 0, 0]), put(cut(0.014, 0.94), "#efe8dc", [0, 0.034, 0]), ...[-1, 1].map((s) => put(pipe([[0, 0.05, 0.15], [s * 0.05, 0.1, 0.07], [s * 0.095, 0.04, -0.04]], 0.013, 5), strap, [0, 0, 0]))];
};
/** A low roof with somebody's slipper on it. */
export const slipperRoof = (): G => [
    ...[-0.9, 0.9].flatMap((x) => [-0.6, -1.5].map((z) => put(tube(0.06, z < -1 ? 2.4 : 2.12, 7), "#b08a66", [x, 0, z], [0, 0, 0], "#7a5a4c"))), ...[-0.6, -1.5].map((z) => put(box(2.1, 0.09, 0.07), "#946f58", [0, z < -1 ? 2.32 : 2.12, z])),
    ...cover(CELLS.yero, 2.4, 1.5, 1.2, [0, 2.31, -1.05], "#b0a094", [-HALF + 0.22, 0, 0]), put(box(2.4, 0.03, 1.5), "#75636c", [0, 2.28, -1.05], [0.22, 0, 0]),
    ...slipper("#6f9cc4", "#d6e4ea").map((g) => g.rotateY(0.5).rotateX(0.22).translate(0.2, 2.31, -0.9)), put(new THREE.TorusGeometry(0.17, 0.06, 6, 12).rotateX(HALF + 0.22), "#5a5360", [-0.62, 2.42, -1.2]), put(ball(0.13, 0.12, 0.13), "#b89a90", [0.75, 2.45, -1.35]),
    ...moved([put(box(0.9, 0.05, 0.3), "#c09468", [0, 0.42, 0], [0, 0, 0], "#94694e"), ...[-1, 1].map((s) => put(box(0.05, 0.42, 0.26), "#94694e", [s * 0.36, 0.21, 0]))], -0.1, 0, -1.35), ...slipper("#6f9cc4", "#d6e4ea").map((g) => g.rotateY(-0.4).translate(-0.3, 0.44, -1.34)),
];

/** Half an oil drum full of coals, with sticks of barbecue on it. */
export const grill = (): G => {
    const bowl = new THREE.CylinderGeometry(0.31, 0.31, 1.3, 14, 1, true, 0, Math.PI).rotateX(HALF).rotateZ(-HALF).rotateY(HALF), all: G = [];
    all.push(put(bowl, "#6a5f66", [0, 0.97, -0.6], [0, 0, 0], "#463c48"), ...[-1, 1].map((s) => put(new THREE.CircleGeometry(0.31, 12, Math.PI, Math.PI).rotateY(HALF), "#5d525c", [s * 0.65, 0.97, -0.6])), put(box(1.24, 0.04, 0.5), "#5a3a38", [0, 0.88, -0.6]));
    for (let i = 0; i < 30; i++) all.push(put(new THREE.IcosahedronGeometry(0.055 + (i % 4) * 0.008, 0), ["#4a3e44", "#c8653a", "#e08a4a", "#6a4a48"][i % 4]!, [((i * 0.618) % 1 - 0.5) * 1.15, 0.91, -0.6 + ((i * 0.379) % 1 - 0.5) * 0.42], [i, i * 2, 0]));
    for (const s of [-1, 1]) all.push(put(box(1.34, 0.035, 0.035), "#8a828a", [0, 0.98, -0.6 + s * 0.3]), ...[-1, 1].map((x) => put(tube(0.03, 0.84, 6), "#5d525c", [x * 0.62, 0, -0.6 + s * 0.34], [s * -0.1, 0, x * 0.03])));
    for (let i = 0; i < 12; i++) all.push(put(box(0.012, 0.012, 0.6), "#a09aa0", [-0.58 + i * 0.105, 0.99, -0.6]));
    for (let i = 0; i < 5; i++) { const x = -0.46 + i * 0.23; all.push(put(tube(0.009, 0.72, 4).translate(0, -0.36, 0).rotateX(HALF), "#dcc094", [x, 1.03, -0.5]), ...many(4, (k) => put(ball(0.052, 0.036, 0.055, 7, 5), ["#a8623e", "#8f4c34", "#b87048"][(i + k) % 3]!, [x + ((i + k) % 2 - 0.5) * 0.012, 1.035, -0.78 + k * 0.1], [0, i + k, 0], "#6a3a30"))); }
    // Sauce and a fan
    all.push(put(box(0.36, 0.035, 0.44), "#b98f68", [0.88, 0.86, -0.6], [0, 0, 0], "#8a6656"), put(lathe([[0.001, 0], [0.07, 0], [0.09, 0.09], [0.08, 0.09], [0.06, 0.02], [0.001, 0.02]], 12), "#e6dccc", [0.86, 0.88, -0.68]), put(new THREE.CircleGeometry(0.075, 12).rotateX(-HALF), "#8a4a34", [0.86, 0.95, -0.68]), put(new THREE.CircleGeometry(0.15, 12).rotateX(-HALF + 0.12), "#d6b882", [0.9, 0.9, -0.48], [0, 0.5, 0], "#b0906a"), put(tube(0.013, 0.2, 5).rotateX(HALF), "#a07c5a", [0.9, 0.89, -0.37]));
    return all;
};

/** The water drum with a dipper floating in it. */
export const drum = (): G => moved([
    put(lathe([[0.43, 0], [0.445, 0.03], [0.43, 0.07], [0.43, 0.32], [0.452, 0.35], [0.43, 0.38], [0.43, 0.67], [0.452, 0.7], [0.43, 0.73], [0.43, 1.0], [0.452, 1.03], [0.44, 1.06], [0.405, 1.05], [0.4, 0.9]], 18), "#5f88b4", [0, 0, 0], [0, 0, 0], "#44618c"),
    put(new THREE.CircleGeometry(0.405, 18).rotateX(-HALF), "#b4d8e2", [0, 0.99, 0], [0, 0, 0], "#b4d8e2"), put(new THREE.RingGeometry(0.12, 0.15, 16).rotateX(-HALF), "#d8eef0", [-0.1, 0.995, 0.08], [0, 0, 0], "#d8eef0"),
    put(lathe([[0.001, 0], [0.08, 0], [0.1, 0.1], [0.088, 0.1], [0.07, 0.015], [0.001, 0.015]], 12), "#d08f9c", [0.1, 0.97, -0.1], [0.15, 0, 0.1]), put(box(0.2, 0.018, 0.04), "#d08f9c", [0.27, 1.07, -0.1], [0, 0.2, 0.1]),
    ...many(4, (i) => put(ball(0.05 + (i % 2) * 0.03, 0.1, 0.01, 6, 4), "#8a6a68", [sin(i * 1.9) * 0.435, 0.14 + i * 0.17, cos(i * 1.9) * 0.435], [0, i * 1.9, 0])),
], 0.9, 0, -0.4);

/** Poles and line for the laundry, seven meters long, and the basin the clothes come from. The clothes: `sheet`. */
export const laundry = (): G => [
    ...[-1, 1].flatMap((s) => [put(new THREE.CylinderGeometry(0.06, 0.085, 2.62, 8, 3), "#b08a66", [s * 3.5, 1.31, -0.6], [0, 0, 0], "#765648"), ...[0.7, 1.5, 2.1].map((y) => put(hoop(0.076, 0.012, 9), "#8a6650", [s * 3.5, y, -0.6])), put(box(0.07, 0.07, 0.7), "#94705a", [s * 3.5, 2.5, -0.6]), put(lathe([[0.24, 0], [0.22, 0.1], [0.12, 0.13], [0.001, 0.13]], 10), "#b8aeaa", [s * 3.5, 0, -0.6]), ...many(3, (i) => put(hoop(0.075, 0.009, 8), "#e2d8c6", [s * 3.5, 2.44 + i * 0.02, -0.6]))]),
    put(tube(0.013, 7, 5).translate(0, -3.5, 0).rotateZ(HALF), "#e6dccb", [0, 2.5, -0.6]),
    ...moved([...batya(0.52, 0.4, "#c990a2", "#94647e", "#c9d8de"), ...many(7, (i) => put(crumple(0.23, i), ["#efe8dc", "#9db8d0", "#d8b0b0", "#b4c8a8"][i % 4]!, [cos(i * 2.4) * 0.1 * Math.sqrt(i), 0.45 - i * 0.014, sin(i * 2.4) * 0.1 * Math.sqrt(i)], [(i % 3 - 1) * 0.3, i * 2, 0], "#a090a0"))], 1.1, 0, 0),
];
/** One wet piece of washing. It hangs from y = 0, with soft folds and a hem that isn't straight. */
export const sheet = (): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(1.05, 1.9, 12, 9).translate(0, -0.95, 0), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = -p.getY(i) / 1.9, pin = Math.min(1, Math.abs(Math.abs(x) - 0.44) * 2.4); p.setXYZ(i, x * (1 - 0.05 * sin(y * Math.PI)), p.getY(i) - pin * (1 - y) * 0.06 - y * y * 0.05 * cos(x * 7), (sin(x * 13 + y * 1.3) * 0.045 + sin(x * 6 - 1) * 0.03) * (0.25 + y)); }
    g.computeVertexNormals();
    const out = put(g, "#ffffff", [0, 0, 0]), c = out.attributes.color!, q = out.attributes.position!;
    for (let i = 0; i < c.count; i++) { const x = q.getX(i), y = -q.getY(i) / 1.9, k = 0.86 + 0.14 * cos(x * 13 + y * 1.3) - (y > 0.93 ? 0.12 : 0) - y * 0.05; c.setXYZ(i, k, k * 0.985, k * 1.01); }
    return out;
};
/** Clothes by order on the line. */
export const WASHING = ["#efe8dc", "#9ab8d4", "#dcaeb0", "#dccfa4", "#ece6e0", "#aec8a6"];

/** The way home: two posts, a beam with the street's name, and little flags. */
export const gate = (x: number, z: number): G => moved([
    ...[-1, 1].flatMap((s) => [...[0, 1].flatMap((k) => cover(CELLS.block, 0.5, 2.9, 1.45, [s * 1.7, 1.45, (k ? -1 : 1) * 0.252], "#d8ccc0", [0, k ? Math.PI : 0, 0])), put(box(0.49, 2.9, 0.49), "#c4b6b0", [s * 1.7, 1.45, 0], [0, 0, 0], "#94848c"), put(box(0.62, 0.14, 0.62), "#d6cabe", [s * 1.7, 2.95, 0]), put(box(0.6, 0.24, 0.6), "#a5959a", [s * 1.7, 0.12, 0])]),
    put(box(3.9, 0.42, 0.3), "#5f9488", [0, 3.2, 0], [0, 0, 0], "#47726c"), ...[0, 1].map((k) => card(CELLS.route, 2.3, 0.34, [0, 3.2, k ? -0.157 : 0.157], "#ffffff", [0, k ? Math.PI : 0, 0])), put(box(4.1, 0.07, 0.42), "#8a6656", [0, 3.44, 0]),
    ...many(9, (i) => put(new THREE.CircleGeometry(0.13, 3, -HALF).scale(1, 1.3, 1), ["#8fb8b0", "#c8a0b4", "#e2d6c0", "#a0a8cc"][i % 4]!, [-1.3 + i * 0.325, 2.87, 0.12])),
], x, 0, z);

/** The wall around the street, and the basketball hoop at its far end. */
export const surround = (): G => {
    const all: G = [], X = 48, Z = 29;
    for (const [long, at, turn] of [[2 * X, [0, 1.1, -Z + 0.0], 0], [2 * X, [0, 1.1, Z], Math.PI], [2 * Z, [-X, 1.1, 0], HALF], [2 * Z, [X, 1.1, 0], -HALF]] as [number, At, number][]) {
        all.push(...cover(CELLS.block, long, 2.2, 2.2, at, "#c9b8ae", [0, turn, 0], 1));
        const along = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn), inward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn), n = Math.round(long / 8);
        all.push(put(new THREE.BoxGeometry(long + 0.8, 0.12, 0.9, 24, 1, 1), "#b09c98", [at[0] - inward.x * 0.35, 2.24, at[2] - inward.z * 0.35], [0, turn, 0]));
        for (let i = 0; i <= n; i++) { const k = (i / n - 0.5) * long; all.push(put(box(0.42, 2.3, 0.16), "#c2b0a8", [at[0] + along.x * k + inward.x * 0.03, 1.15, at[2] + along.z * k + inward.z * 0.03], [0, turn, 0], "#8f7d84")); }
    }
    for (const [x, z, w, d] of [[-48.42, 0, 0.8, 59], [48.42, 0, 0.8, 59], [0, 29.42, 97.6, 0.8], [0, -29.42, 97.6, 0.8]] as const) all.push(put(new THREE.BoxGeometry(w, 2.16, d), "#a8968f", [x, 1.08, z]));
    all.push(put(tube(0.1, 3.7, 9), "#7d7884", [47.5, 0, 0], [0, 0, 0], "#5c5664"), put(box(0.5, 0.08, 0.08), "#7d7884", [47.25, 3.3, 0]), ...cover(CELLS.planks, 1.8, 1.15, 1.15, [46.98, 3.35, 0], "#f0e8dc", [0, -HALF, 0]), put(box(0.06, 1.15, 1.8), "#b8a89c", [47.02, 3.35, 0]));
    for (const [y, z, h, w] of [[3.02, 0, 0.04, 0.62], [3.46, 0, 0.04, 0.62], [3.24, 0.3, 0.44, 0.04], [3.24, -0.3, 0.44, 0.04], [2.8, 0, 0.04, 1.76], [3.9, 0, 0.04, 1.76], [3.35, 0.87, 1.1, 0.04], [3.35, -0.87, 1.1, 0.04]] as const) all.push(put(box(0.012, h, w), "#5f8f98", [46.966, y, z]));
    all.push(put(new THREE.TorusGeometry(0.29, 0.025, 6, 18).rotateX(HALF), "#c4785a", [46.64, 3, 0]), ...many(14, (i) => { const a = i / 14 * Math.PI * 2; return put(pipe([[46.64 + cos(a) * 0.28, 3, sin(a) * 0.28], [46.64 + cos(a + 0.3) * 0.21, 2.8, sin(a + 0.3) * 0.21], [46.64 + cos(a + 0.1) * 0.16, 2.58, sin(a + 0.1) * 0.16]], 0.008, 3, 4), "#efe8dc", [0, 0, 0]); }));
    return all;
};

/** What casts a shadow at each kind of place: half width, height, half depth, and where. */
export const SHADE: Record<string, readonly (readonly [w: number, h: number, d: number, x: number, z: number])[]> = {
    pump: [[0.19, 1.5, 0.19, 0, 0], [0.24, 0.5, 0.24, 0, 0.66]], sweeping: [[0.24, 0.65, 0.24, -0.25, -1]], dishes: [[0.62, 0.4, 0.62, 0, -0.7], [0.4, 0.55, 0.26, 1.2, -0.7]], loadStand: [[0.75, 2.3, 0.12, 0, -0.74]],
    wirePole: [[0.4, 1.9, 0.14, 0, -0.62], [0.14, 5.2, 0.14, 0, -0.8]], grill: [[0.65, 1, 0.3, 0, -0.6]], drum: [[0.38, 1.05, 0.38, 0.9, -0.4]], laundry: [[0.42, 0.4, 0.42, 1.1, 0], [0.08, 2.6, 0.08, -3.5, -0.6], [0.08, 2.6, 0.08, 3.5, -0.6]],
};

// ---- Things that are carried or run about. They keep their size: hands and the match count on it
/** A native hen: golden, with dark tail feathers. */
export const CHICKEN = ((): THREE.BufferGeometry => {
    const gold = "#d59a5c", dark = "#a86a42", all: G = [];
    all.push(put(ball(0.235, 0.23, 0.34, 14, 10), gold, [0, 0.42, -0.02], [-0.12, 0, 0], "#8f5a3e"), put(lathe([[0.001, 0], [0.18, 0.02], [0.15, 0.14], [0.1, 0.26], [0.085, 0.34], [0.001, 0.36]], 12), "#e2ae6c", [0, 0.46, 0.14], [0.32, 0, 0], gold));
    all.push(put(ball(0.105, 0.11, 0.115, 12, 8), "#e8b878", [0, 0.8, 0.27]), put(new THREE.ConeGeometry(0.04, 0.13, 7).rotateX(HALF + 0.15), "#d8ac64", [0, 0.785, 0.41]), ...[-1, 1].flatMap((s) => [put(ball(0.02, 0.026, 0.026, 7, 5), "#2e2430", [s * 0.09, 0.825, 0.315]), put(ball(0.02, 0.045, 0.025, 6, 5), "#b8584c", [s * 0.03, 0.71, 0.36])]));
    for (let i = 0; i < 4; i++) all.push(put(ball(0.018, 0.05 - Math.abs(i - 1.3) * 0.008, 0.035, 7, 5), "#b8584c", [0, 0.925 - Math.abs(i - 1.2) * 0.016, 0.34 - i * 0.045]));
    for (const s of [-1, 1]) { all.push(put(ball(0.05, 0.15, 0.23, 10, 7), dark, [s * 0.22, 0.46, -0.05], [-0.25, 0, s * 0.12], "#744638")); for (let i = 0; i < 4; i++) all.push(put(ball(0.022, 0.045, 0.14, 6, 5), i % 2 ? "#8a5840" : "#c08850", [s * 0.245, 0.4 + i * 0.045, -0.16 - i * 0.012], [-0.3, 0, 0])); }
    for (let i = 0; i < 9; i++) { const a = (i - 4) / 4; all.push(put(ball(0.022, 0.2 - Math.abs(a) * 0.05, 0.055, 7, 6).translate(0, 0.15, 0), ["#4a3a44", "#6a4a48", "#3c3a48"][i % 3]!, [a * 0.05, 0.52, -0.27], [-0.85 + Math.abs(a) * 0.12, 0, -a * 0.5], "#7a4e40")); }
    for (const s of [-1, 1]) { all.push(put(ball(0.075, 0.1, 0.085, 8, 6), gold, [s * 0.1, 0.25, 0.01], [0, 0, 0], dark), put(tube(0.018, 0.2, 5), "#d0a064", [s * 0.1, 0.01, 0.02])); for (const t of [-0.5, 0, 0.5, Math.PI]) all.push(put(tube(0.013, t > 3 ? 0.06 : 0.11, 4).rotateX(HALF).rotateY(t), "#d0a064", [s * 0.1, 0.014, 0.02])); }
    return join(all);
})();
/** An old bottle with a paper label. What is in it, the stripes on the label and the cap have their own colors. */
const bottle = (inside: string, dark: string, stripe: string, cap: string) => join([
    put(lathe([[0.001, 0], [0.1, 0], [0.11, 0.02], [0.11, 0.27], [0.095, 0.33], [0.048, 0.39], [0.042, 0.48], [0.05, 0.49], [0.05, 0.51], [0.001, 0.51]], 14), inside, [0, 0, 0], [0, 0, 0], dark), put(tube(0.113, 0.13, 14), "#f2ebdc", [0, 0.09, 0]), put(tube(0.1145, 0.028, 14), stripe, [0, 0.17, 0]), put(tube(0.1145, 0.014, 14), stripe, [0, 0.11, 0]), put(lathe([[0.056, 0], [0.056, 0.055], [0.04, 0.065], [0.001, 0.065]], 10), cap, [0, 0.49, 0]), put(ball(0.012, 0.12, 0.008, 5, 5), "#fbf6e6", [0.045, 0.27, 0.095]),
]);
/** From the store: toyo, suka, patis, mantika. The same order as Errand.goods. */
export const BOTTLES = [bottle("#5a3c30", "#38241f", "#b0564a", "#b0442c"), bottle("#e2d9b8", "#b8a878", "#5f9488", "#6f8fae"), bottle("#c08a50", "#8a5a34", "#4a8f8a", "#c9a44a"), bottle("#e8c860", "#b8923a", "#6a9d5a", "#5f9d5a")];
export const BOTTLE = BOTTLES[1]!;
export const BUCKET = join([...pail("#6f9fc4", "#4a7599"), put(pipe([[-0.285, 0.34, 0], [-0.25, 0.27, 0.18], [0, 0.2, 0.3], [0.25, 0.27, 0.18], [0.285, 0.34, 0]], 0.012, 5), "#a29ca4", [0, 0, 0]), put(tube(0.024, 0.12, 6).translate(0, -0.06, 0).rotateZ(HALF), "#e6dccb", [0, 0.2, 0.3])]);
/** Ice water in a tied plastic bag. */
export const BAG = join([
    put(lathe([[0.001, 0], [0.1, 0.012], [0.155, 0.07], [0.168, 0.16], [0.14, 0.26], [0.07, 0.325], [0.028, 0.35], [0.03, 0.37], [0.001, 0.37]], 12), "#bfe0ea", [0, 0, 0], [0, 0, 0], "#7fb4d0"), ...many(5, (i) => put(new THREE.BoxGeometry(0.075, 0.075, 0.075), "#eef8fa", [cos(i * 2.5) * 0.09, 0.1 + i * 0.03, sin(i * 2.5) * 0.09], [i, i * 2, 0], "#c0e0ea")),
    put(hoop(0.032, 0.012, 8), "#d6a0ac", [0, 0.355, 0]), ...many(5, (i) => put(new THREE.ConeGeometry(0.035, 0.12, 4).rotateX(Math.PI).scale(1, 1, 0.35), "#e2f2f4", [cos(i * 1.26) * 0.03, 0.42, sin(i * 1.26) * 0.03], [sin(i * 1.26) * 0.4, -i * 1.26, -cos(i * 1.26) * 0.4])), put(ball(0.02, 0.07, 0.01, 5, 5), "#ffffff", [0.07, 0.2, 0.14]),
]);
/** Charcoal in a paper bag that has seen better days. */
export const ULING = join([
    put(lathe([[0.001, 0], [0.16, 0.005], [0.19, 0.06], [0.195, 0.2], [0.17, 0.3], [0.185, 0.34], [0.16, 0.35], [0.14, 0.3], [0.001, 0.29]], 11), "#a88c74", [0, 0, 0], [0, 0, 0], "#74605c"), ...many(9, (i) => put(new THREE.IcosahedronGeometry(0.052 + (i % 3) * 0.012, 0), i % 3 ? "#4a424c" : "#6a626c", [cos(i * 2.4) * 0.036 * Math.sqrt(i), 0.34 + (i % 2) * 0.025, sin(i * 2.4) * 0.036 * Math.sqrt(i)], [i, i, 0], "#332c38")),
    ...many(4, (i) => put(ball(0.04, 0.05, 0.012, 6, 4), "#6f5c5a", [sin(i * 1.7) * 0.19, 0.1 + i * 0.035, cos(i * 1.7) * 0.19], [0, i * 1.7, 0])),
]);
/** A sheet of roof iron with real waves. */
const iron = (w: number, h: number, color: string, low: string): THREE.BufferGeometry => {
    const waves = 7, g = new THREE.PlaneGeometry(w, h, waves * 6, 4), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) p.setZ(i, sin((p.getX(i) / w + 0.5) * waves * Math.PI * 2) * 0.028);
    g.computeVertexNormals();
    const back = g.clone(), n = back.index!; for (let i = 0; i < n.count; i += 3) { const a = n.getX(i); n.setX(i, n.getX(i + 1)); n.setX(i + 1, a); }
    back.computeVertexNormals();
    return join([put(g, color, [0, 0, 0], [0, 0, 0], low), put(back.translate(0, 0, -0.012), low, [0, 0, 0])]);
};
export const YERO = join([
    iron(0.95, 2.3, "#e8a86a", "#a8663a").rotateX(-0.14).translate(0, 1.13, 0.1), iron(0.95, 2.1, "#d8965a", "#9a5c3a").rotateY(0.12).rotateX(-0.14).translate(0.05, 1.03, -0.12), iron(0.8, 1.7, "#e09a5c", "#a8663a").rotateY(-0.1).rotateX(-0.1).rotateZ(0.05).translate(-0.06, 0.86, 0.24),
    ...[-1, 1].flatMap((s) => [put(box(0.09, 0.09, 0.8), "#a07c62", [s * 0.36, 0.05, 0]), put(box(0.07, 1.5, 0.07), "#8a6656", [s * 0.38, 0.75, -0.34], [0.12, 0, 0])]), put(box(0.86, 0.07, 0.07), "#8a6656", [0, 1.2, -0.29]),
]);
export const ironHeap = (i: number): THREE.BufferGeometry => iron(1.1, 1.2, i % 2 ? "#e8a86a" : "#d8965a", "#a05e38").rotateX(-HALF);
