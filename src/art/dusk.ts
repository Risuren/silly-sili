// Works out the light on the street once, before the game starts: sun, long shadows, purple shade, dark corners and the
// warm lamp in the store. Drawing it afterwards costs almost nothing.
import * as THREE from "three";
import { TO_SUN } from "./light.js";

/** Something that throws a shadow. */
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface Lamp { at: THREE.Vector3; color: THREE.Color; reach: number }

/** Does anything stand between here and the sun? */
export function hidden(x: number, y: number, z: number, boxes: Box[], dx = TO_SUN.x, dy = TO_SUN.y, dz = TO_SUN.z): boolean {
    for (const b of boxes) {
        const ax = (b.x0 - x) / dx, bx = (b.x1 - x) / dx, ay = (b.y0 - y) / dy, by = (b.y1 - y) / dy, az = (b.z0 - z) / dz, bz = (b.z1 - z) / dz;
        const start = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)), end = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
        if (end > Math.max(0.02, start)) return true;
    }
    return false;
}

const LX = -TO_SUN.x / TO_SUN.y, LZ = -TO_SUN.z / TO_SUN.y;
const nameOf = (b: Box) => `${b.x0} ${b.x1} ${b.y0} ${b.y1} ${b.z0} ${b.z1}`;
const known = new WeakMap<THREE.BufferGeometry, { by: string; colors: Float32Array }>();

/**
 * The colors of each part with the light on it. Most of the street stays the same from round to round, so a part is
 * only worked out again when the things that can throw a shadow on it have changed.
 */
export function lit(parts: THREE.BufferGeometry[], boxes: Box[], lamps: Lamp[]): Float32Array[] {
    // Everything on one ray of the sun meets the ground at one point. So each box and each part gets the piece of ground
    // that its rays can meet, and only boxes that share some with a part matter to it.
    const casts = boxes.map((box) => {
        const pad = 0.4 + box.y1 * 0.35, xs = [box.x0 + LX * box.y0, box.x0 + LX * box.y1, box.x1 + LX * box.y0, box.x1 + LX * box.y1], zs = [box.z0 + LZ * box.y0, box.z0 + LZ * box.y1, box.z1 + LZ * box.y0, box.z1 + LZ * box.y1];
        return { box, name: nameOf(box), x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad };
    });
    return parts.map((g) => {
        if (!g.boundingBox) g.computeBoundingBox();
        const { min, max } = g.boundingBox!, x0 = min.x + Math.min(LX * min.y, LX * max.y), x1 = max.x + Math.max(LX * min.y, LX * max.y), z0 = min.z + Math.min(LZ * min.y, LZ * max.y), z1 = max.z + Math.max(LZ * min.y, LZ * max.y);
        const some = casts.filter((c) => c.x0 <= x1 && c.x1 >= x0 && c.z0 <= z1 && c.z1 >= z0 && c.box.y1 > min.y - 0.1), by = some.map((c) => c.name).join(), old = known.get(g);
        if (old?.by === by) return old.colors;
        const colors = light(g, some.map((c) => c.box), lamps);
        known.set(g, { by, colors });
        return colors;
    });
}

function light(g: THREE.BufferGeometry, boxes: Box[], lamps: Lamp[]): Float32Array {
    const p = g.attributes.position!.array, n = g.attributes.normal!.array, c = g.attributes.color!.array, out = new Float32Array(c.length), suns = new Float32Array(p.length / 3), to = new THREE.Vector3();
    for (let i = 0; i < p.length; i += 3) {
        const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!, nx = n[i]!, ny = n[i + 1]!, nz = n[i + 2]!;
        const face = nx * TO_SUN.x + ny * TO_SUN.y + nz * TO_SUN.z, ox = x + nx * 0.05, oy = y + ny * 0.05, oz = z + nz * 0.05;
        // Triangles share their corners, and the same corner was mostly just looked at
        let sun = 0, twin = i - 3;
        while (twin >= 0 && twin >= i - 33 && !(p[twin] === x && p[twin + 1] === y && p[twin + 2] === z && n[twin] === nx && n[twin + 1] === ny)) twin -= 3;
        if (twin >= 0 && twin >= i - 33) sun = suns[twin / 3]!;
        else if (face > 0) {
            const see = (k: number) => hidden(ox, oy, oz, boxes, TO_SUN.x + k, TO_SUN.y - k * 0.5, TO_SUN.z - k) ? 0 : 1, one = see(-0.035), two = see(0.035);
            sun = one === two ? one : (one + two + see(0)) / 3; // only the edge of a shadow needs a third look
        }
        suns[i / 3] = sun;
        const up = ny * 0.5 + 0.5, corner = Math.abs(ny) < 0.5 ? 0.74 + 0.26 * Math.min(1, y / 0.9) : 1;
        sun *= Math.max(0, face);
        let r = (0.45 + 0.27 * up) * corner + 1.02 * sun, gr = (0.34 + 0.26 * up) * corner + 0.74 * sun, b = (0.44 + 0.31 * up) * corner + 0.43 * sun;
        for (const l of lamps) { const far = to.set(l.at.x - x, l.at.y - y, l.at.z - z).length(), k = Math.max(0, 1 - far / l.reach) ** 2 * (0.35 + 0.65 * Math.max(0, (to.x * nx + to.y * ny + to.z * nz) / Math.max(far, 0.01))); r += l.color.r * k; gr += l.color.g * k; b += l.color.b * k; }
        out[i] = c[i]! * r; out[i + 1] = c[i + 1]! * gr; out[i + 2] = c[i + 2]! * b;
    }
    return out;
}
