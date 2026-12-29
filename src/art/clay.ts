// Makes smooth shapes that can bend: tubes, balls and locks of hair, each tied to the bones that move it.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type P3 = [number, number, number];
/** One ring of a tube: where, how wide, how deep. */
export type Ring = [x: number, y: number, z: number, wide: number, deep?: number];
/** Which bones move a point: one, or two and how much the second one does. */
export type Tie = number | ((x: number, y: number, z: number) => [number, number, number]);
export type Tint = string | ((x: number, y: number, z: number) => THREE.Color);
/** Skin glows a bit red at the edge of the light, hair shines, cloth does neither. */
export const enum Stuff { Cloth = 0, Skin = 1, Hair = 2, Flat = 3 }

export const soft = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
/** Bends from one bone to the next around a height. */
export const joint = (upper: number, lower: number, y: number, reach: number): Tie => (_x, at) => [upper, lower, 1 - soft(y - reach, y + reach, at)];

// Kids far away, and shadows, are made with fewer sides
let detail = 1;
export const setDetail = (to: number) => { detail = to; };
export const near = () => detail === 1;
const few = (n: number, least: number) => Math.max(least, Math.round(n * detail));

export class Clay {
    private readonly parts: THREE.BufferGeometry[] = [];

    /** `crisp` gives each little face one color, for clean stripes. `edge` is how thick its outline is. */
    add(shape: THREE.BufferGeometry, tint: Tint, tie: Tie, stuff: Stuff = Stuff.Cloth, { crisp = false, edge = 1 } = {}): this {
        if (!shape.attributes.normal) shape.computeVertexNormals();
        const g = crisp && shape.index ? shape.toNonIndexed() : shape, p = g.attributes.position!, n = p.count;
        if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
        const colors = new Float32Array(n * 3), looks = new Float32Array(n * 2), index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
        const plain = typeof tint === "string" ? new THREE.Color(tint) : null;
        for (let i = 0; i < n; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = i - i % 3;
            const c = plain ?? (crisp ? (tint as Exclude<Tint, string>)((p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3, (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3) : (tint as Exclude<Tint, string>)(x, y, z));
            colors.set([c.r, c.g, c.b], i * 3);
            looks.set([stuff, edge], i * 2);
            const [a, b, w] = typeof tie === "number" ? [tie, 0, 0] : tie(x, y, z);
            index.set([a, b, 0, 0], i * 4);
            weight.set([1 - w, w, 0, 0], i * 4);
        }
        g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        g.setAttribute("looks", new THREE.BufferAttribute(looks, 2));
        g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
        g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
        if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
        this.parts.push(g);
        return this;
    }

    done(): THREE.BufferGeometry { return mergeGeometries(this.parts); }
}

/** A grid of points as a surface that closes round. `rings` go from one end to the other. */
export function skinOf(rings: P3[][], uv?: (ring: number, side: number) => [number, number]): THREE.BufferGeometry {
    const sides = rings[0]!.length, at: number[] = [], uvs: number[] = [], index: number[] = [];
    rings.forEach((ring, r) => ring.forEach((p, s) => { at.push(...p); uvs.push(...(uv?.(r, s) ?? [s / sides, r / rings.length])); }));
    for (let r = 0; r + 1 < rings.length; r++) for (let s = 0; s < sides; s++) {
        const a = r * sides + s, b = r * sides + (s + 1) % sides, c = a + sides, d = b + sides;
        index.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
}

/** A tube through rings, with round ends where asked. Its rings stand square to the way it goes. */
export function tube(rings: Ring[], wanted = 10, start = true, end = true): THREE.BufferGeometry {
    const sides = few(wanted, 4);
    const mid = rings.map(([x, y, z]) => new THREE.Vector3(x, y, z)), all: P3[][] = [];
    const go = mid.map((_, i) => mid[Math.min(mid.length - 1, i + 1)]!.clone().sub(mid[Math.max(0, i - 1)]!).normalize());
    let side = Math.abs(go[0]!.x) > 0.8 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const ring = (i: number, size: number, out: number) => {
        const [, , , wide, deep = wide] = rings[i]!, w = side.clone().addScaledVector(go[i]!, -side.dot(go[i]!)).normalize(), d = new THREE.Vector3().crossVectors(go[i]!, w);
        side = w;
        all.push(Array.from({ length: sides }, (_, s) => {
            const a = s / sides * Math.PI * 2;
            return mid[i]!.clone().addScaledVector(go[i]!, out * Math.min(wide, deep)).addScaledVector(w, Math.cos(a) * wide * size).addScaledVector(d, Math.sin(a) * deep * size).toArray() as P3;
        }));
    };
    const last = rings.length - 1;
    if (start) { ring(0, 0.02, -0.85); if (near()) ring(0, 0.62, -0.62); }
    for (let i = 0; i <= last; i++) ring(i, 1, 0);
    if (end) { if (near()) ring(last, 0.62, 0.62); ring(last, 0.02, 0.85); }
    return skinOf(all);
}

export const ball = (at: P3, size: P3 | number, wide = 10, high = 7, turn: P3 = [0, 0, 0]) => {
    const [x, y, z] = typeof size === "number" ? [size, size, size] : size;
    const g = new THREE.SphereGeometry(1, few(wide, 5), few(high, 4)).scale(x, y, z).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at);
    return g;
};

/** A lock of hair or a ribbon: a curve through three points that ends in a tip. `flat` below 1 makes it thin. */
export function lock(a: P3, b: P3, c: P3, wide: number, flat = 0.6, wanted = 5, tip = 0.12, sides = 7): THREE.BufferGeometry {
    const steps = few(wanted, 3);
    const rings: Ring[] = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps, u = 1 - t, r = wide * (tip + (1 - tip) * Math.sin(Math.PI * Math.min(1, 0.28 + t * 0.74)) ** 0.8);
        rings.push([0, 1, 2].map((k) => u * u * a[k]! + 2 * u * t * b[k]! + t * t * c[k]!).concat(r, r * flat) as unknown as Ring);
    }
    return tube(rings, sides);
}
