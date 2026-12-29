// What stands around on the street: jeepneys, tricycles, trees, benches, fences, coops. Each stays inside the box that
// the match knows, so what you see is what you bump into. Middles are at 0, 0; `long` runs along x.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { card, CELLS, cover, put } from "./atlas.js";
import { box, tube } from "./corner.js";

type G = THREE.BufferGeometry[];
type At = [number, number, number];
const phone = matchMedia("(pointer: coarse)").matches;
const HALF = Math.PI / 2, YELLOW = "#f4d23c";
const wheel = (r: number, wide: number, x: number, z: number): G => [put(new THREE.CylinderGeometry(r, r, wide, 12).rotateX(HALF), "#3a343e", [x, r, z]), put(new THREE.CylinderGeometry(r * 0.52, r * 0.52, wide + 0.03, 8).rotateX(HALF), "#c9c6cc", [x, r, z]), put(new THREE.CylinderGeometry(r * 0.16, r * 0.16, wide + 0.07, 6).rotateX(HALF), "#7d7684", [x, r, z])];
/** Turns what was made along x, for things that stand the other way. */
export const across = (g: G, turned: boolean): G => turned ? g.map((one) => one.rotateY(HALF)) : g;
/** A number that is different everywhere but always the same at one place. */
export const pick = (x: number, z: number, n: number) => Math.abs(Math.round(x * 7.3 + z * 3.1)) % n;

/** A jeepney: open sides you can dive through (the yellow rail says so), chrome nose, roof rack. */
export function jeepney(w: number, d: number, which: number): G {
    const all: G = [], add = (...g: G) => all.push(...g), hz = d / 2, hx = w / 2;
    const [main, trim, dark] = [["#4f93a8", "#f0e6d0", "#33667c"], ["#8f78b8", "#f0e6d0", "#5f4c88"]][which % 2] as [string, string, string], chrome = "#d5dade";
    const cabin = hx - 1.55, back = -hx + 0.08; // the nose is at +x
    add(put(box(w - 0.3, 0.14, d - 0.3), "#4a424e", [0, 0.42, 0]));
    for (const s of [-1, 1]) {
        const z = s * (hz - 0.05);
        add(put(box(cabin - back, 0.62, 0.09), main, [(cabin + back) / 2, 0.8, z], [0, 0, 0], dark), put(box(cabin - back, 0.1, 0.1), trim, [(cabin + back) / 2, 0.72, z + s * 0.004]), put(box(cabin - back, 0.07, 0.1), chrome, [(cabin + back) / 2, 0.53, z + s * 0.004]));
        add(put(box(cabin - back, 0.11, 0.13), YELLOW, [(cabin + back) / 2, 1.15, z], [0, 0, 0], YELLOW)); // jump here
        for (let i = 0; i < 6; i++) add(put(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 4).rotateX(HALF), ["#e7b7a0", "#f0e6d0", "#a9d0c4"][i % 3]!, [back + 0.45 + i * (cabin - back - 0.9) / 5, 0.91, z + s * 0.045]));
        for (let i = 0; i < 5; i++) add(put(box(0.07, 0.9, 0.07), chrome, [back + 0.04 + i * (cabin - back) / 4, 1.62, z]));
        add(put(box(cabin - back + 0.1, 0.16, 0.05), trim, [(cabin + back) / 2, 1.98, z]));
        for (let i = 0; i < 9; i++) add(put(new THREE.ConeGeometry(0.1, 0.13, 3, 1, true).rotateX(Math.PI), i % 2 ? main : trim, [back + 0.25 + i * (cabin - back - 0.5) / 8, 1.87, z + s * 0.03]));
        add(put(box(cabin - back - 0.3, 0.1, 0.42), "#a8606a", [(cabin + back) / 2 - 0.1, 0.83, s * (hz - 0.36)]));
        add(...wheel(0.42, 0.24, -hx + 1.15, s * (hz - 0.13)), ...wheel(0.42, 0.24, hx - 0.85, s * (hz - 0.13)));
        // Nose: mudguard, lamp, mirror, a little horse on top
        add(put(new THREE.CylinderGeometry(0.52, 0.52, 0.26, 10, 1, true, 0, Math.PI).rotateX(HALF).rotateZ(HALF), dark, [hx - 0.85, 0.44, s * (hz - 0.14)]), put(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 10).rotateZ(HALF), chrome, [hx - 0.09, 0.92, s * (hz - 0.38)]), put(new THREE.CylinderGeometry(0.105, 0.105, 0.13, 10).rotateZ(HALF), "#ffeebf", [hx - 0.075, 0.92, s * (hz - 0.38)], [0, 0, 0], "#ffeebf"));
        add(put(box(0.04, 0.2, 0.13), chrome, [cabin + 0.15, 1.5, s * (hz - 0.07)]), put(box(0.22, 0.05, 0.05), chrome, [cabin + 0.1, 1.38, s * (hz - 0.07)]));
    }
    add(put(box(1.4, 0.5, d * 0.62), main, [hx - 0.82, 0.86, 0], [0, 0, 0], dark), put(box(1.38, 0.07, d * 0.5), trim, [hx - 0.82, 1.13, 0]), put(box(0.06, 0.44, d * 0.5), chrome, [hx - 0.1, 0.86, 0], [0, 0, 0], "#8e96a0"));
    for (let i = 0; i < 6; i++) add(put(box(0.08, 0.36, 0.03), "#6f7784", [hx - 0.085, 0.86, (i - 2.5) * d * 0.075]));
    add(put(box(0.12, 0.16, d - 0.24), chrome, [hx - 0.07, 0.5, 0]), put(box(0.2, 0.08, 0.05), chrome, [hx - 0.45, 1.24, 0]), put(new THREE.ConeGeometry(0.06, 0.2, 5), chrome, [hx - 0.38, 1.32, 0], [0, 0, -0.5]));
    // Windscreen, dashboard, front bench
    add(put(box(0.06, 0.62, 0.06), chrome, [cabin + 0.03, 1.5, 0]), put(box(0.03, 0.58, d - 0.24), "#a9c8d4", [cabin + 0.02, 1.5, 0], [0, 0, 0], "#6f8fa4"), put(box(0.09, 0.08, d - 0.14), dark, [cabin + 0.03, 1.2, 0]), put(box(0.09, 0.2, d - 0.14), main, [cabin + 0.05, 1.9, 0]), card(CELLS.route, d - 0.3, 0.17, [cabin + 0.105, 1.9, 0], "#ffffff", [0, HALF, 0]));
    add(put(box(cabin - back + 0.5, 0.09, d - 0.02), trim, [(cabin + back) / 2 + 0.15, 2.09, 0]), put(box(cabin - back + 0.4, 0.05, d - 0.2), main, [(cabin + back) / 2 + 0.15, 2.15, 0]));
    for (const s of [-1, 1]) add(put(box(2.6, 0.035, 0.035), chrome, [-0.7, 2.29, s * 0.72]), ...[-1, 0, 1].map((i) => put(box(0.035, 0.14, 0.035), chrome, [-0.7 + i * 1.25, 2.22, s * 0.72])));
    add(put(new THREE.CylinderGeometry(0.2, 0.22, 0.9, 7).rotateZ(HALF), "#d9c6a2", [-1.1, 2.33, 0.2], [0, 0.25, 0], "#a88f70"), put(box(0.6, 0.2, 0.5), "#a88a66", [0.1, 2.27, -0.2], [0, 0.2, 0]));
    add(put(box(0.07, 0.1, d - 0.3), chrome, [back - 0.02, 0.45, 0]), card(CELLS.plate, 0.5, 0.17, [back - 0.075, 0.6, 0.45], "#ffffff", [0, -HALF, 0]));
    return all;
}

/** A motorbike with a sidecar under one roof. */
export function tricycle(w: number, d: number, which: number): G {
    const all: G = [], add = (...g: G) => all.push(...g), main = ["#4fa08c", "#5f86c0", "#b080b4"][which % 3]!, trim = "#f0e6d0", chrome = "#cfd3d8", hz = d / 2, hx = w / 2;
    // Sidecar at the back of the box, bike at the front
    const cz = -hz + 0.56, bz = hz - 0.32;
    add(put(box(1.5, 0.52, 1.02), main, [-0.1, 0.62, cz], [0, 0, 0], "#33545e"), put(box(1.52, 0.07, 1.05), trim, [-0.1, 0.9, cz]), put(box(1.15, 0.1, 0.7), "#6b4f5c", [-0.2, 0.86, cz]), put(box(0.1, 0.6, 0.9), "#6b4f5c", [-0.75, 1.15, cz]));
    add(put(new THREE.CylinderGeometry(0.28, 0.28, 1.0, 8, 1, false, 0, Math.PI).rotateX(HALF).rotateZ(-HALF), main, [0.62, 0.62, cz], [0, 0, 0], "#33545e"), put(box(0.03, 0.5, 0.9), "#a9c8d4", [0.6, 1.3, cz], [0, 0, 0.12], "#6f8fa4"));
    for (const x of [-0.82, 0.62]) for (const z of [cz - 0.47, cz + 0.47]) add(put(tube(0.025, 0.95, 5), chrome, [x, 0.88, z]));
    add(put(box(1.75, 0.07, d - 0.2), trim, [-0.08, 1.79, 0]), put(box(1.6, 0.04, d - 0.4), main, [-0.08, 1.83, 0]), card(CELLS.toda, 0.95, 0.2, [0.81, 1.68, cz], "#ffffff", [0, HALF, 0]), put(box(0.03, 0.24, 1.0), trim, [0.79, 1.68, cz]));
    for (let i = 0; i < 7; i++) add(put(new THREE.ConeGeometry(0.09, 0.12, 3, 1, true).rotateX(Math.PI), i % 2 ? main : trim, [-0.8 + i * 0.25, 1.7, -hz + 0.12]));
    add(...wheel(0.27, 0.12, -0.15, -hz + 0.1), ...wheel(0.31, 0.12, -hx + 0.4, bz), ...wheel(0.31, 0.12, hx - 0.4, bz));
    // The bike: tank, seat, engine, fork, handlebar, lamp
    const tank = new THREE.SphereGeometry(1, 9, 7).scale(0.32, 0.15, 0.14);
    add(put(tank, main, [0.2, 0.86, bz], [0, 0, 0.12], "#33545e"), put(box(0.72, 0.1, 0.22), "#4a3a44", [-0.4, 0.86, bz]), put(box(0.34, 0.3, 0.22), "#8a8490", [0.05, 0.52, bz]), put(box(1.3, 0.06, 0.06), "#4a424e", [-0.1, 0.72, bz]), put(tube(0.035, 0.75, 6), chrome, [-0.85, 0.3, bz + 0.13], [0, 0, 1.45]));
    add(put(tube(0.032, 0.85, 6), chrome, [hx - 0.4, 0.31, bz], [0, 0, 0.32]), put(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 5).rotateX(HALF), "#4a424e", [hx - 0.68, 1.16, bz]), put(new THREE.CylinderGeometry(0.1, 0.08, 0.12, 9).rotateZ(-HALF), chrome, [hx - 0.52, 0.98, bz]), put(box(0.4, 0.04, 0.16), main, [hx - 0.4, 0.66, bz]));
    return all;
}

/** A mango tree: roots, a bending trunk, branches, and leaves in heaps, darker below. A ring of stones holds the soil. */
export function tree(r: number, which: number): G {
    const all: G = [], add = (...g: G) => all.push(...g), bark = "#8d6a56", deep = "#5c4450", turn = which * 1.3;
    const ring = 14;
    for (let i = 0; i < ring; i++) { const a = i / ring * Math.PI * 2; add(put(new THREE.IcosahedronGeometry(1, 1).scale(0.2, 0.17 + (i % 3) * 0.02, 0.14), i % 2 ? "#cfc5bc" : "#b9aeb0", [Math.cos(a) * r * 0.98, 0.13, Math.sin(a) * r * 0.98], [0, -a + HALF, 0], "#8f8492")); }
    add(put(new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.12, 14), "#8a6a5a", [0, 0.1, 0]));
    const trunk = new THREE.CylinderGeometry(0.27, 0.46, 3.1, 9, 6), p = trunk.attributes.position!;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3.1 + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.16 * Math.sin(a * 4 + y * 3) * (1 - y * 0.6) + 0.35 * Math.max(0, 0.18 - y) / 0.18; p.setXYZ(i, p.getX(i) * k + Math.sin(y * 2.6) * 0.14, p.getY(i), p.getZ(i) * k + Math.sin(y * 3.4 + 1) * 0.1); }
    trunk.computeVertexNormals();
    add(put(trunk, bark, [0, 1.6, 0], [0, turn, 0], deep));
    for (let i = 0; i < 4; i++) { const a = turn + i * 1.62; add(put(tube(0.13, 1.7, 6, 0.06), bark, [Math.cos(a) * 0.1, 2.75, Math.sin(a) * 0.1], [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85], deep)); }
    const green = ["#86a65a", "#769a54", "#93b063"];
    for (const [i, [a, out, y, size]] of ([[0, 0, 5.35, 1.35], [0, 1.25, 4.55, 1.2], [1.25, 1.35, 4.3, 1.15], [2.5, 1.25, 4.6, 1.2], [3.8, 1.35, 4.25, 1.2], [5.05, 1.3, 4.5, 1.15], [0.7, 0.75, 5.15, 0.95], [3.2, 0.8, 5.2, 0.95]] as const).entries()) {
        const ball = new THREE.IcosahedronGeometry(1, 2); ball.deleteAttribute("normal"); ball.deleteAttribute("uv");
        const leaf = mergeVertices(ball), q = leaf.attributes.position!, v = new THREE.Vector3();
        for (let k = 0; k < q.count; k++) { v.fromBufferAttribute(q, k); const bump = 1 + 0.13 * Math.sin(v.x * 7 + i) * Math.sin(v.y * 8 + i * 2) + 0.09 * Math.sin(v.z * 11 + i); v.multiplyScalar(bump); q.setXYZ(k, v.x * size, v.y * size * 0.78, v.z * size); }
        leaf.computeVertexNormals();
        add(put(leaf, green[i % 3]!, [Math.cos(a + turn) * out, y, Math.sin(a + turn) * out], [0, i, 0], "#4b6350"));
    }
    // Loose leaves around the edge, and mangoes
    for (let i = 0; i < 46; i++) { const a = i * 2.4, up = Math.sin(i * 1.7), far = 2.25 - Math.abs(up) * 0.75; add(put(new THREE.PlaneGeometry(0.17, 0.42), green[(i + 1) % 3]!, [Math.cos(a) * far, 4.55 + up * 1.05, Math.sin(a) * far], [0.9 + up, -a, i], "#5f7a4e"), put(new THREE.PlaneGeometry(0.17, 0.42).rotateY(Math.PI), green[i % 3]!, [Math.cos(a) * far, 4.55 + up * 1.05, Math.sin(a) * far], [0.9 + up, -a, i], "#5f7a4e")); }
    for (let i = 0; i < 6; i++) { const a = turn + i * 1.05; add(put(tube(0.01, 0.3, 3), "#6b7a4a", [Math.cos(a) * 1.35, 3.42, Math.sin(a) * 1.35]), put(new THREE.IcosahedronGeometry(1, 1).scale(0.09, 0.13, 0.08), "#b9b45c", [Math.cos(a) * 1.35, 3.33, Math.sin(a) * 1.35], [0, 0, 0.2], "#8a9a50")); }
    return all;
}

/** A bamboo papag: slats on a frame, a checkers board left on top. */
export function bench(w: number, d: number): G {
    const all: G = [], n = Math.round(w / 0.14), cane = ["#d2ad78", "#c49c68", "#dcbb88"];
    for (let i = 0; i < n; i++) all.push(put(new THREE.CylinderGeometry(0.056, 0.056, d - 0.06, 6).rotateX(HALF), cane[i % 3]!, [-w / 2 + (i + 0.5) * w / n, 0.72, (i % 2 - 0.5) * 0.03], [0, 0, 0], "#94704f"));
    for (const s of [-1, 1]) {
        all.push(put(new THREE.CylinderGeometry(0.055, 0.055, w - 0.1, 6).rotateZ(HALF), "#a87f56", [0, 0.62, s * (d / 2 - 0.16)]), put(new THREE.CylinderGeometry(0.04, 0.04, w - 0.3, 5).rotateZ(HALF), "#a87f56", [0, 0.22, s * (d / 2 - 0.16)]));
        for (const x of [-1, 1]) all.push(put(tube(0.065, 0.66, 7), "#b78d60", [x * (w / 2 - 0.16), 0, s * (d / 2 - 0.16)], [0, 0, 0], "#7a5a4c"), ...[0.2, 0.45].map((y) => put(tube(0.072, 0.025, 7), "#8a6448", [x * (w / 2 - 0.16), y, s * (d / 2 - 0.16)])));
    }
    all.push(put(box(0.52, 0.04, 0.52), "#8a5f4c", [w * 0.12, 0.8, 0], [0, 0.3, 0]));
    for (let i = 0; i < 8; i++) all.push(put(box(0.11, 0.012, 0.11), "#efe2c8", new THREE.Vector3((i % 4 - 1.5) * 0.12, 0, (Math.floor(i / 4) * 2 - 1.5 + i % 2) * 0.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.3).add(new THREE.Vector3(w * 0.12, 0.826, 0)).toArray() as At, [0, 0.3, 0]));
    return all;
}

/** A chicken house on legs with wire, a sloping roof and a little ladder. */
export function coop(w: number, d: number): G {
    const all: G = [], add = (...g: G) => all.push(...g), wood = "#a87c5a", hx = w / 2, hz = d / 2;
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(put(box(0.1, 1, 0.1), wood, [x * (hx - 0.05), 0.5, z * (hz - 0.05)], [0, 0, 0], "#74544a"));
    add(put(box(w, 0.08, d), "#c0976a", [0, 0.28, 0]), ...cover(CELLS.planks, w, 0.7, 1.1, [0, 0.66, hz], "#d8b486"), ...cover(CELLS.planks, d, 0.7, 1.1, [hx, 0.66, 0], "#d8b486", [0, HALF, 0]), ...cover(CELLS.planks, d, 0.7, 1.1, [-hx, 0.66, 0], "#d8b486", [0, -HALF, 0]), put(box(w - 0.1, 0.7, 0.04), "#4c3640", [0, 0.66, -hz + 0.3]));
    for (let i = 0; i <= 14; i++) if (i < 5 || i > 9) add(put(box(0.014, 0.7, 0.014), "#8f8a98", [-hx + 0.1 + i * (w - 0.2) / 14, 0.66, -hz + 0.03]));
    for (const y of [0.45, 0.65, 0.85]) for (const s of [-1, 1]) add(put(box(w * 0.3, 0.014, 0.014), "#8f8a98", [s * w * 0.33, y, -hz + 0.03]));
    add(...[-1, 1].map((s) => put(box(0.07, 0.7, 0.07), wood, [s * w * 0.17, 0.66, -hz + 0.03])), put(new THREE.IcosahedronGeometry(1, 1).scale(0.32, 0.08, 0.16), "#e2c27e", [0, 0.35, -hz + 0.16]));
    add(...cover(CELLS.yero, w + 0.3, d + 0.28, 1.4, [0, 1.12, 0], "#8fb0a4", [-HALF + 0.1, 0, 0]), put(box(w + 0.3, 0.04, d + 0.28), "#6f7a80", [0, 1.09, 0], [0.1, 0, 0]));
    return all;
}

/** A box without its bottom and without the side across from `front` (0 +x, 1 -x, 4 +z, 5 -z are left out). A phone also skips the narrow ends. */
const open = (w: number, h: number, d: number, back: number): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(w, h, d), all = g.index!.array, ends = back < 2 ? [4, 5] : [0, 1], keep: number[] = [];
    for (let side = 0; side < 6; side++) if (side !== 3 && side !== back && !(phone && ends.includes(side))) for (let i = 0; i < 6; i++) keep.push(all[side * 6 + i]!);
    return g.setIndex(keep);
};
/** Hollow blocks in a pile, laid like a mason would, some missing on top; bags of cement lean on them. */
export function blocks(w: number, d: number, h: number): G {
    const turned = d > w, W = turned ? d : w, D = turned ? w : d, all: G = [], rows = Math.round(h / 0.22), nx = Math.max(2, Math.round(W / 0.62)), nz = Math.max(1, Math.round(D / 0.7));
    all.push(put(box(W - 0.1, h - 0.04, D - 0.1), "#7d7280", [0, h / 2 - 0.02, 0]));
    // Only the sides of a block that can be seen: not its back or its bottom
    const one = (x: number, y: number, z: number, i: number, face: number, long: number) => all.push(put(open(face ? 0.1 : long - 0.03, 0.2, face ? long - 0.03 : 0.1, face ? (x < 0 ? 0 : 1) : (z < 0 ? 4 : 5)), ["#cdc6c4", "#bdb5b8", "#d6cdc6"][i % 3]!, [x, y, z], [0, 0, 0], "#9a909c"));
    for (let r = 0; r < rows; r++) {
        const y = (r + 0.5) * h / rows, shift = r % 2 ? 0.25 : -0.25;
        for (const s of [-1, 1]) {
            for (let i = 0; i < nx; i++) one((i + 0.5 + (i === 0 || i === nx - 1 ? 0 : shift * 0.6)) * W / nx - W / 2, y, s * (D / 2 - 0.05), r * 5 + i, 0, W / nx);
            for (let i = 0; i < nz; i++) one(s * (W / 2 - 0.05), y, (i + 0.5) * D / nz - D / 2, r * 3 + i * 2, 1, D / nz);
        }
    }
    // The top layer shows the holes
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz * 2; k++) { const x = (i + 0.5) * W / nx - W / 2, z = (k + 0.5) * D / nz / 2 - D / 2; all.push(put(new THREE.BoxGeometry(W / nx - 0.03, 0.06, D / nz / 2 - 0.03), ["#d9d2cc", "#cac2c2"][(i + k) % 2]!, [x, h - 0.02, z])); for (const q of [-1, 1]) all.push(put(new THREE.PlaneGeometry(0.14, 0.12).rotateX(-HALF), "#5a4c5c", [x + q * 0.13, h + 0.014, z], [0, 0, 0], "#5a4c5c")); }
    return across(all, turned);
}

/** Boards nailed together. `h` is its height. */
export function fence(w: number, d: number, h: number): G {
    const turned = d > w, W = turned ? d : w, all: G = [], n = Math.max(2, Math.round(W / 0.3)), tones = ["#b8946c", "#a88460", "#c4a27c", "#a98f74"];
    for (let i = 0; i < n; i++) { const tall = h - 0.05 - ((i * 5) % 4) * 0.04, wide = W / n - 0.015; for (const y of [0]) all.push(put(new THREE.BoxGeometry(wide, tall, 0.09, 1, 2, 1), tones[(i * 3) % 4]!, [-W / 2 + (i + 0.5) * W / n, tall / 2 + y, 0], [0, 0, ((i * 7) % 3 - 1) * 0.006], "#7c5f58")); }
    for (const y of h > 1 ? [0.45, h - 0.45] : [h * 0.5]) for (const s of [-1, 1]) all.push(put(box(W, 0.13, 0.08), "#8c6a52", [0, y, s * 0.09]));
    for (const s of [-1, 1]) all.push(put(box(0.16, h + 0.06, 0.3), "#7d5e4e", [s * (W / 2 - 0.09), (h + 0.06) / 2, 0]));
    return across(all, turned);
}
/** The low spot in a fence: the yellow board means jump here. */
export function gap(w: number, d: number): G {
    const turned = d > w, W = turned ? d : w, D = turned ? w : d;
    return [...fence(w, d, 0.68), ...across([put(box(W, 0.12, D + 0.1), YELLOW, [0, 0.74, 0], [0, 0, 0], YELLOW), ...[-1, 1].map((s) => put(box(0.1, 0.13, D + 0.12), "#d9b22e", [s * W * 0.3, 0.74, 0], [0, 0, 0], "#d9b22e"))], turned)];
}

/** A shed of old boards and yero with a padlocked door and tools leaning on it. */
export function shed(w: number, d: number, h: number): G {
    const all: G = [], add = (...g: G) => all.push(...g), hx = w / 2, hz = d / 2, wall = "#c0b4a4", wood = "#7d5e50";
    for (const [ww, at, turn] of [[w, [0, h / 2, hz], [0, 0, 0]], [w, [0, h / 2, -hz], [0, Math.PI, 0]], [d, [hx, h / 2, 0], [0, HALF, 0]], [d, [-hx, h / 2, 0], [0, -HALF, 0]]] as [number, At, At][]) add(...cover(CELLS.planks, ww, h, 1.7, at, wall, turn));
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(put(box(0.14, h, 0.14), wood, [x * hx, h / 2, z * hz]));
    for (const s of [-1, 1]) add(...cover(CELLS.yero, 1.2, 0.9, 1.2, [s * 0.4, 0.5, s * (hz + 0.02)], "#b0a49a", [0, s > 0 ? 0 : Math.PI, 0.03]));
    add(card(CELLS.door, 0.95, 2, [-w * 0.2, 1.0, hz + 0.045], "#9a8a8c"), put(box(0.12, 0.14, 0.05), "#c9b06a", [-w * 0.2 + 0.4, 1.05, hz + 0.07]), ...cover(CELLS.yero, w + 0.6, d + 0.6, 1.6, [0, h + 0.1, 0], "#a88f8a", [-HALF + 0.05, 0, 0]), put(box(w + 0.6, 0.05, d + 0.6), "#75636c", [0, h + 0.06, 0], [0.05, 0, 0]));
    add(put(new THREE.TorusGeometry(0.32, 0.1, 6, 12).rotateX(HALF), "#4b4450", [0.5, h + 0.18, 0.2]), put(tube(0.022, 1.7, 5), "#a87f56", [w * 0.28, 0.05, hz + 0.16], [-0.08, 0, 0.06]), put(box(0.24, 0.3, 0.03), "#8d8a98", [w * 0.28, 0.17, hz + 0.17]));
    return all;
}

/** Wooden fruit crates, one on the other. */
export function crate(w: number, h: number, d: number, tone: number): G {
    const all: G = [put(box(w - 0.08, h - 0.06, d - 0.08), "#8a5230", [0, h / 2, 0])], colors = ["#eda04e", "#e08a3c", "#e6964a"], n = 4;
    for (let i = 0; i < n; i++) { const y = (i + 0.5) * h / n; for (const s of [-1, 1]) all.push(put(new THREE.BoxGeometry(w, h / n - 0.035, 0.05), colors[(i + tone) % 3]!, [0, y, s * (d / 2 - 0.02)], [0, 0, 0], "#c07434"), put(new THREE.BoxGeometry(0.05, h / n - 0.035, d - 0.02), colors[(i + tone + 1) % 3]!, [s * (w / 2 - 0.02), y, 0], [0, 0, 0], "#c07434")); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) all.push(put(box(0.09, h, 0.09), "#b0642a", [x * (w / 2 - 0.035), h / 2, z * (d / 2 - 0.035)]));
    for (let i = 0; i < 4; i++) all.push(put(box(w / 4 - 0.03, 0.04, d), colors[(i + tone) % 3]!, [(i - 1.5) * w / 4, h - 0.01, 0]));
    return all;
}
