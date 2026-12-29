// The Taya's own two hands, as the Taya sees them. Open and loose when walking, closed fists that pump when running,
// and reaching out with spread fingers when somebody is close. Every finger has its own joints and its own timing.
import * as THREE from "three";
import { loaded, shapeOf, WARDROBE } from "./cast.js";
import { TO_SUN } from "./light.js";
import { coat, inked, type Coat } from "./toon.js";

/** What the hands need to know. `near` is 0 to 1: how close somebody is. `side` and `rise` say where they are on the screen, -1 to 1. */
export interface Doing { speed: number; stride: number; near: number; side: number; rise: number; lunge: number; caught: number; hop: boolean; slip: boolean; turn: number; narrow: number; lit: number; taya: boolean }

const { sin, cos, max, min, PI } = Math;
const soft = (from: number, to: number, x: number) => { const k = max(0, min(1, (x - from) / (to - from))); return k * k * (3 - 2 * k); };
const FINGERS = 5, THUMB = 4, SMALL = 0.7; // drawn smaller and nearer, which looks the same but stays out of the walls

/** One way to hold a hand: where the wrist is, how the hand is turned, how bent each finger is (0 straight, 1 a fist), how far they are spread. */
interface Pose { x: number; y: number; z: number; pitch: number; yaw: number; roll: number; bend: number[]; tips: number; spread: number; thumb: number }
const KEYS = ["x", "y", "z", "pitch", "yaw", "roll", "tips", "spread", "thumb"] as const;
const pose = (x: number, y: number, z: number, pitch: number, yaw: number, roll: number, bend: number[], tips: number, spread: number, thumb: number): Pose => ({ x, y, z, pitch, yaw, roll, bend, tips, spread, thumb });

/** Follows a goal like something with weight: a little late, and a little too far. */
class Weight {
    at = NaN; private go = 0;
    to(goal: number, dt: number, stiff: number, calm: number): number {
        if (Number.isNaN(this.at)) this.at = goal;
        for (let left = min(dt, 0.08); left > 0; left -= 0.01) { const d = min(left, 0.01); this.go += ((goal - this.at) * stiff - this.go * calm) * d; this.at += this.go * d; }
        return this.at;
    }
}

class Hand {
    readonly group = new THREE.Group();
    private readonly bones: THREE.Bone[];
    private readonly still: THREE.Quaternion[];
    private readonly feel = Object.fromEntries([...KEYS, "lagPitch", "lagRoll"].map((k) => [k, new Weight()])) as Record<string, Weight>;
    private readonly fingers = Array.from({ length: FINGERS }, () => new Weight());
    private wasY = 0; private wasX = 0;
    thick = 1; small = 1;

    constructor(shape: Hands["shape"], readonly side: number, skin: THREE.Material, edge: THREE.Material) {
        this.bones = shape!.bones.map(() => new THREE.Bone());
        this.still = shape!.bones.map((b) => b.turn);
        shape!.bones.forEach((b, i) => { const one = this.bones[i]!; if (b.up >= 0) this.bones[b.up]!.add(one); else this.group.add(one); one.position.copy(b.at); one.quaternion.copy(b.turn); });
        const rig = new THREE.Skeleton(this.bones, shape!.inverse);
        for (const m of [skin, edge]) { const mesh = new THREE.SkinnedMesh(shape!.skin, m); mesh.bind(rig, new THREE.Matrix4()); mesh.frustumCulled = false; this.group.add(mesh); }
    }

    update(to: Pose, dt: number, quick: number, time: number): void {
        const f = this.feel, v = {} as Record<typeof KEYS[number], number>;
        for (const k of KEYS) v[k] = f[k]!.to(to[k], dt, 260 * quick, 25 * Math.sqrt(quick));
        // The hand hangs on the wrist: it comes after the arm
        const goY = dt > 0 ? (v.y - this.wasY) / max(dt, 0.004) : 0, goX = dt > 0 ? (v.x - this.wasX) / max(dt, 0.004) : 0;
        this.wasY = v.y; this.wasX = v.x;
        const pitch = v.pitch + f.lagPitch!.to(max(-0.45, min(0.45, -goY * 0.2)), dt, 150, 15), roll = v.roll + f.lagRoll!.to(max(-0.3, min(0.3, goX * 0.16)), dt, 130, 13);
        const wrist = AT.set(v.x, v.y, v.z), size = SMALL * this.small;
        this.group.scale.set(this.side * size * this.thick, size * this.thick, size);
        this.group.position.set(this.side * v.x * SMALL, v.y * SMALL, v.z * SMALL);
        this.bones[1]!.quaternion.setFromEuler(TURN.set(pitch, v.yaw, roll, "YXZ"));
        // The forearm points from the elbow, which stays low beside the body, to the wrist
        const elbow = ELBOW.set(0.30 + v.x * 0.35, -0.50 + v.y * 0.25, min(0.02, v.z + 0.42)).sub(wrist), long = elbow.length();
        this.bones[0]!.quaternion.setFromUnitVectors(BACK, elbow.normalize()).multiply(SPIN.setFromAxisAngle(BACK, roll * 0.45));
        this.bones[0]!.scale.z = max(1, long / 0.40);
        for (let i = 0; i < FINGERS; i++) {
            const thumb = i === THUMB, bend = this.fingers[i]!.to(thumb ? v.thumb : to.bend[i]!, dt, (330 - i * 38) * quick, (27 - i) * Math.sqrt(quick)), alive = sin(time * 2.1 + i * 0.9 + this.side) * 0.028, k = bend + alive;
            const one = 2 + i * 3, joints = [k * 1.42, k * (1.18 + v.tips * 0.62), k * (0.55 + v.tips * 0.75)], apart = [0.30, 0.085, -0.135, -0.38, 0][i]! * (v.spread * (1 - min(1, max(0, k)) * 0.9) * 0.85 - 0.72);
            if (thumb) { // open it bends a little; in a fist it lies across the outside of the fingers
                const shut = soft(0.25, 1, k), loose = min(k, 0.4);
                for (let j = 0; j < 3; j++) this.bones[one + j]!.quaternion.copy(this.still[one + j]!).multiply(SPIN.setFromEuler(TURN.set(-[0.60, 0.92, 1.2][j]! * loose, 0, 0, "YXZ")).slerp(ACROSS[j]!, shut));
                continue;
            }
            for (let j = 0; j < 3; j++) this.bones[one + j]!.quaternion.copy(this.still[one + j]!).multiply(SPIN.setFromEuler(TURN.set(-joints[j]!, j ? 0 : apart, 0, "YXZ")));
        }
    }
}
const AT = new THREE.Vector3(), ELBOW = new THREE.Vector3(), BACK = new THREE.Vector3(0, 0, 1), SPIN = new THREE.Quaternion(), TURN = new THREE.Euler();
/** The thumb of a fist, joint by joint. */
const ACROSS = [[-0.333, 0.50, 0.40], [-0.778, 0, 0], [-0.936, 0, 0]].map(([x, y, z]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ")));

/** How the two hands are held. Everything is for the right hand; the left is its mirror. */
function mix(a: Pose, b: Pose, k: number): Pose {
    if (k <= 0.001) return a;
    const out = { ...a, bend: a.bend.map((x, i) => x + (b.bend[i]! - x) * k) };
    for (const key of KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
    return out;
}

export class Hands {
    readonly group = new THREE.Group();
    shape?: { skin: THREE.BufferGeometry; bones: { up: number; at: THREE.Vector3; turn: THREE.Quaternion }[]; inverse: THREE.Matrix4[] };
    private hands: Hand[] = [];
    private looks: Coat[] = [];
    private time = 0; private run = 0; private near = 0; private lunge = 0; private grab = 0; private beat = 0;
    private readonly sway = new Weight(); private readonly drop = new Weight();
    private worn = ""; private lit = 1; private readonly sun = new THREE.Vector3(0, 1, 0);

    constructor() { void Promise.all([loaded, this.load()]).then(() => this.build()); }

    private async load(): Promise<void> {
        const answer = await fetch(new URL("./kids/hand.bin", import.meta.url));
        if (!answer.ok) throw new Error(`Could not load the hands: ${answer.status}`);
        const data = await answer.arrayBuffer(), long = new DataView(data).getUint32(4, true);
        const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, long))) as { bones: { up: number; at: [number, number, number]; turn: [number, number, number, number] }[]; mesh: Parameters<typeof shapeOf>[2] };
        const world = head.bones.map((b) => new THREE.Matrix4().compose(new THREE.Vector3(...b.at), new THREE.Quaternion(...b.turn), new THREE.Vector3(1, 1, 1))), here = new THREE.Matrix4();
        const bones = head.bones.map((b, i) => { const at = new THREE.Vector3(), turn = new THREE.Quaternion(); here.copy(world[i]!); if (b.up >= 0) here.premultiply(world[b.up]!.clone().invert()); here.decompose(at, turn, new THREE.Vector3()); return { up: b.up, at, turn }; });
        this.shape = { skin: shapeOf(data, 8 + long, head.mesh), bones, inverse: world.map((m) => m.clone().invert()) };
    }

    private build(): void {
        for (const side of [-1, 1]) {
            const { material, look } = coat(), edge = inked("#3a1a22", 0.0042, 0.6);
            material.defines = { BARE: "" }; edge.defines = { BARE: "" }; // these bones are not the kids' bones
            look.taya.value = 0.6; material.uniforms.sun!.value = this.sun;
            const hand = new Hand(this.shape, side, material, edge);
            hand.group.userData.edge = edge;
            this.hands.push(hand); this.looks.push(look); this.group.add(hand.group);
        }
        this.worn = "";
    }

    /** The skin of the kid who is the Taya now. */
    wear(base: number, set: number): void {
        if (this.worn === `${base} ${set}` || this.looks.length === 0) return;
        this.worn = `${base} ${set}`;
        const clothes = WARDROBE[base]![set]!, skin = new THREE.Color(clothes.colors[0]!).lerp(new THREE.Color("#a8786a"), 0.22); // this close, and in the shade of their own body
        for (const look of this.looks) look.wear({ ...clothes, colors: [`#${skin.getHexString()}`, ...clothes.colors.slice(1)] });
        const thick = base === 1 ? 1.14 : base === 2 ? 0.96 : 1;
        for (const h of this.hands) h.thick = thick;
    }

    update(d: Doing, dt: number): void {
        if (this.hands.length === 0) return;
        const to = (at: number, goal: number, rate: number) => at + (goal - at) * (1 - Math.exp(-dt * rate));
        this.time += dt;
        const t = this.time, free = d.hop || d.slip ? 0 : 1;
        this.run = to(this.run, soft(3.2, 5.0, d.speed), 8);
        this.near = to(this.near, d.near * free, d.near > this.near ? 9 : 5);
        this.lunge = to(this.lunge, d.lunge, d.lunge > this.lunge ? 38 : 9);
        this.grab = to(this.grab, d.caught, d.caught > this.grab ? 40 : 7);
        this.lit = to(this.lit, d.lit, 10);
        this.beat += dt * (3.4 + min(d.speed, 7) * 0.75);
        const sway = this.sway.to(max(-1, min(1, d.turn * 0.16)), dt, 90, 13), drop = this.drop.to(d.hop ? 1 : 0, dt, 160, 17), walk = min(1, d.speed / 2.5) * (1 - this.run);

        // The light on them comes mostly from above the left shoulder, whichever way the kid looks, so that their shape always reads
        this.sun.set(-0.55, 0.70, 0.42).applyQuaternion(this.group.getWorldQuaternion(SPIN)).addScaledVector(TO_SUN, 0.4).normalize();

        this.hands.forEach((h, i) => {
            const s = h.side, own = s > 0 ? 0 : PI, p = d.stride + own, idle = t * 1.7 + (s > 0 ? 0 : 1.1);
            // Open: loose, fingers bent as if around a ball, going up and down a little
            const step = sin(p) * walk, float = sin(idle);
            const open = pose(0.228, -0.222 + float * 0.010 + step * 0.022, -0.50 - cos(p) * 0.02 * walk, 0.92 + sin(idle - 0.7) * 0.05, 0.30, 0.34 + step * 0.05,
                [0.30, 0.34, 0.40, 0.47].map((b, k) => b + sin(idle - 0.4 - k * 0.35) * 0.045), 0.35, 0.75, 0.16 + float * 0.04);
            // Fists: they come up from below across the view, and drop away again
            const up = sin(p), high = 0.5 + 0.5 * up, across = 0.5 + 0.5 * sin(p - 0.55);
            const fist = pose(0.235 - across * 0.085, -0.335 + high * 0.195, -0.40 - high * 0.085, 0.94 - high * 0.18 + cos(p) * 0.10, 0.34 + across * 0.14, -0.50 + across * 0.14, [1, 1, 1, 1], 1, 0, 1);
            // Reaching: one hand further than the other, taking turns, fingers opening wide as it goes out
            const out = 0.5 + 0.5 * sin(this.beat + own), wide = soft(0.15, 0.85, out);
            const reach = pose(0.165 - out * 0.035 + d.side * s * 0.06, -0.165 + out * 0.055 + d.rise * 0.05, -0.50 - out * 0.20, 0.98 - out * 0.10, 0.16 + d.side * s * -0.18, 0.12,
                [0.36, 0.33, 0.36, 0.42].map((b) => b * (1 - wide * 1.12)), 0.5, 0.7 + wide * 0.75, 0.22 - wide * 0.34);
            // The lunge: everything into the right hand, the left stays behind for balance
            const leap = s > 0 ? pose(0.050 + d.side * 0.05, -0.100, -0.80, 0.86, 0.14 - d.side * 0.16, 0.0, [-0.06, -0.08, -0.06, -0.02], 0.4, 1.55, -0.16) : pose(0.29, -0.27, -0.40, 0.55, 0.35, 0.5, [0.45, 0.5, 0.55, 0.6], 0.5, 0.9, 0.2);
            const edge = pose(0.17, -0.19, -0.47, 0.18, 0.12, 0.05, [0.14, 0.12, 0.14, 0.18], 0.8, 0.9, 0.05); // hands on what they climb over

            let now = mix(open, fist, this.run * (1 - this.near));
            now = mix(now, reach, this.near);
            now = mix(now, leap, this.lunge);
            now = mix(now, edge, max(0, min(1, drop)));
            if (d.slip) now = mix(now, pose(0.24 + sin(t * 17 + i) * 0.05, -0.08 + cos(t * 15 + i * 2) * 0.09, -0.46, 0.9, 0, -0.4 + sin(t * 13 + i) * 0.4, [0, 0, 0.05, 0.1], 0.4, 1.5, -0.1), 0.9);
            if (this.grab > 0.01) now = mix(now, { ...now, bend: [0.86, 0.9, 0.92, 0.95], tips: 0.8, spread: 0.1, thumb: 0.75 }, this.grab); // caught one: the hand closes
            const tight = 1 - d.narrow; // an upright phone: a little lower and smaller, so that the street stays in view
            now.x = now.x * (d.narrow + tight * 0.12) + tight * 0.012; now.y -= tight * 0.075; now.z -= tight * 0.07;
            now.x += sway * 0.05 * s; now.roll += sway * 0.12 * s; now.y -= Math.abs(sway) * 0.012;
            h.small = 1 - tight * 0.32;
            h.update(now, dt, this.lunge > 0.05 || d.slip ? 2.4 : 1 + this.run * 0.9, t);

            const look = this.looks[i]!, banded = d.taya && s > 0 ? 1 : 0.6; // only the Taya wears the one on the arm
            look.lit.value = 0.42 + 0.34 * this.lit; look.taya.value = banded;
            ((h.group.userData.edge as THREE.ShaderMaterial).uniforms.taya!).value = banded;
        });
    }
}
