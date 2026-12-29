// The street. On the full look it is one shape, drawn in one go. On the lighter levels it is drawn in pieces: the ones
// behind you are skipped, and small things (nails, leaves, bottle caps) are only drawn close by. The pieces are windows
// into the same shape, so they cost no extra memory.
import * as THREE from "three";
import { graphics } from "./quality.js";

export const SMALL = 0.2; // meters: what counts as a small thing
const SIDE = 24, CLOSE = 14; // how big a piece is, and how close a small thing has to be

export class Pieces {
    readonly group = new THREE.Group();
    private readonly whole: THREE.Mesh;
    private readonly pieces: { mesh: THREE.Mesh; small: boolean }[] = [];

    /** `colors` are those of each part, with the light on them. */
    constructor(parts: THREE.BufferGeometry[], colors: Float32Array[], material: THREE.Material) {
        const piles = new Map<string, { small: boolean; from: number[]; ball: THREE.Sphere }>();
        parts.forEach((g, i) => {
            if (!g.boundingSphere) g.computeBoundingSphere();
            const ball = g.boundingSphere!, small = (g.userData as { small?: boolean }).small ?? ball.radius < SMALL, key = `${Math.floor(ball.center.x / SIDE)} ${Math.floor(ball.center.z / SIDE)} ${small}`, pile = piles.get(key);
            if (pile) { pile.from.push(i); pile.ball.union(ball); }
            else piles.set(key, { small, from: [i], ball: ball.clone() });
        });
        // What belongs together lies next to each other. Without normals: the light is in the colors already
        const count = parts.reduce((sum, g) => sum + g.attributes.position!.count, 0), whole = new THREE.BufferGeometry();
        for (const [name, size] of [["position", 3], ["color", 3], ["uv", 2]] as const) {
            const all = new Float32Array(count * size);
            let at = 0;
            for (const { from } of piles.values()) for (const i of from) { const one = name === "color" ? colors[i]! : parts[i]!.attributes[name]!.array as Float32Array; all.set(one, at); at += one.length; }
            whole.setAttribute(name, new THREE.BufferAttribute(all, size));
        }
        const still = (g: THREE.BufferGeometry) => { const mesh = new THREE.Mesh(g, material); mesh.matrixAutoUpdate = false; this.group.add(mesh); return mesh; };
        this.whole = still(whole);
        let first = 0;
        for (const { small, from, ball } of piles.values()) {
            const g = new THREE.BufferGeometry(), count = from.reduce((sum, i) => sum + parts[i]!.attributes.position!.count, 0);
            for (const [name, a] of Object.entries(whole.attributes)) g.setAttribute(name, a);
            g.setDrawRange(first, count);
            g.boundingSphere = ball;
            first += count;
            this.pieces.push({ mesh: still(g), small });
        }
    }

    update(me: { x: number; z: number } | null): void {
        this.whole.visible = graphics.details;
        for (const { mesh, small } of this.pieces) {
            const { center, radius } = mesh.geometry.boundingSphere!;
            mesh.visible = !graphics.details && (!small || !!me && Math.hypot(center.x - me.x, center.z - me.z) < CLOSE + radius * 0.5);
        }
    }
}

/** Many parts as two shapes: the big ones and the small ones. Copies of these are quick to move and to light. */
export function bundled(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
    const heaps: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], []];
    for (const g of parts) { if (!g.boundingSphere) g.computeBoundingSphere(); heaps[g.boundingSphere!.radius < SMALL ? 1 : 0].push(g); }
    return heaps.flatMap((heap, i) => {
        if (heap.length === 0) return [];
        const count = heap.reduce((sum, g) => sum + g.attributes.position!.count, 0), whole = new THREE.BufferGeometry();
        for (const [name, size] of [["position", 3], ["normal", 3], ["color", 3], ["uv", 2]] as const) {
            const all = new Float32Array(count * size);
            let at = 0;
            for (const g of heap) { const one = g.attributes[name]!.array as Float32Array; all.set(one, at); at += one.length; }
            whole.setAttribute(name, new THREE.BufferAttribute(all, size));
        }
        whole.userData.small = i === 1;
        whole.computeBoundingSphere(); whole.computeBoundingBox();
        return [whole];
    });
}
/** The same shapes at another place. Only where the points are is new; all the rest is shared. */
export const placedAt = (parts: THREE.BufferGeometry[], x: number, z: number): THREE.BufferGeometry[] => parts.map((g) => {
    const copy = new THREE.BufferGeometry(), at = (g.attributes.position!.array as Float32Array).slice();
    for (let i = 0; i < at.length; i += 3) { at[i]! += x; at[i + 2]! += z; }
    for (const name of ["normal", "color", "uv"]) copy.setAttribute(name, g.attributes[name]!);
    copy.setAttribute("position", new THREE.BufferAttribute(at, 3));
    copy.userData.small = g.userData.small as boolean;
    copy.boundingSphere = g.boundingSphere!.clone(); copy.boundingSphere.center.x += x; copy.boundingSphere.center.z += z;
    copy.boundingBox = g.boundingBox!.clone(); copy.boundingBox.min.x += x; copy.boundingBox.max.x += x; copy.boundingBox.min.z += z; copy.boundingBox.max.z += z;
    return copy;
});
