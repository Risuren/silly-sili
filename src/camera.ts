// The camera. A kid is seen from behind and sees round corners; the Taya looks through their own eyes, so walls hide you.
import * as THREE from "three";
import { Vec2 } from "@purrnet/cheetah";
import { HEIGHT, SLIM } from "./scenery.js";
import { Prop, type Block } from "./street.js";
import { STREET_X, STREET_Z } from "./tuning.js";

const FAR = 6.6; // how far behind the kid
const EYE = 1.5; // the height it looks at
const STEP = 0.07, SIDE = 1.2, AHEAD = 1.4; // it also feels for walls to the left and right, in radians: a little when still, far ahead where the view is turning
const BEND = 2; // how soon a wall to the side starts to count
const LEAD = 0.4; // how far ahead it feels, in seconds of turning
const IN = 22, OUT = 1.6, MOST = 45; // how fast it slides in and out, and the most metres a second
const WAIT = 1.2; // how long it stays close after a wall, in seconds, so gaps and corners don't pump it in and out
const TURN = 2.3; // how fast the view swings round by itself, in radians a second

/** What the camera needs to know about the kid it shows. */
export interface Watched { x: number; z: number; speed: number; top: number; eyes: number; stride: number; dash: number; slip: number }

export class Follow {
    yaw = 0;
    private pitch = 0.36;
    private tilt = 0.06; // the Taya's own up and down
    private readonly at = new THREE.Vector3(0, EYE, 6);
    away = FAR; // how far it is now: up close the page hides your kid, who would fill the view
    private looked = 0;
    private swing = 0;
    private wide = 0;
    private wasEyes = false;
    private yawWas = 0;
    private turning = 0; // radians a second, smoothed
    private near = 0; // seconds until it may go out again
    private up = 0;
    private readonly close: Block[] = [];

    /** Turns the view, in radians. */
    look(yaw: number, pitch: number): void {
        this.yaw -= yaw;
        this.pitch = THREE.MathUtils.clamp(this.pitch + pitch, 0.05, 1.1);
        this.tilt = THREE.MathUtils.clamp(this.tilt + pitch, -0.6, 0.7);
        this.looked = 1;
    }

    /** Looks the way something faces. */
    behind(x: number, z: number): void { this.yaw = Math.atan2(-x, -z); this.pitch = 0.36; this.tilt = 0.06; }

    /** A push on the stick, turned into a direction on the street. */
    onStreet(move: Vec2): Vec2 {
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
        return new Vec2(move.x * c - move.y * s, move.x * s + move.y * c);
    }

    /** `free` is true when nothing else turns the view: no mouse, no second thumb. Then it follows by itself. */
    update(camera: THREE.PerspectiveCamera, base: number, who: Watched | null, move: Vec2, free: boolean, blocks: Block[], dt: number): void {
        const ease = (rate: number) => 1 - Math.exp(-dt * rate);
        this.looked = Math.max(0, this.looked - dt);
        this.swing += ((free && this.looked === 0 ? move.x : 0) - this.swing) * ease(9);
        this.yaw -= this.swing * TURN * dt;
        if (!who) return;

        const eyes = who.eyes > 0, height = eyes ? who.eyes : EYE;
        // A new round, a new side, or home: don't fly across the street
        if (eyes !== this.wasEyes || Math.hypot(who.x - this.at.x, who.z - this.at.z) > 12) this.at.set(who.x, height, who.z);
        this.wasEyes = eyes;
        const k = ease(eyes ? 40 : 18);
        this.at.set(this.at.x + (who.x - this.at.x) * k, height, this.at.z + (who.z - this.at.z) * k);

        // A slightly wider view at full speed makes running feel fast
        this.wide += ((who.dash > 0 ? 12 : 5 * Math.min(1, who.speed / who.top)) - this.wide) * ease(6);
        camera.fov = base + this.wide;
        camera.updateProjectionMatrix();

        const pitch = eyes ? this.tilt : this.pitch;
        const flat = Math.cos(pitch), dx = Math.sin(this.yaw) * flat, dz = Math.cos(this.yaw) * flat, dy = Math.sin(pitch);
        if (eyes) {
            const bob = who.speed > 1 ? Math.sin(who.stride * 2) * 0.035 : 0;
            camera.position.set(this.at.x, height + bob, this.at.z);
            camera.lookAt(this.at.x - dx, height + bob - dy, this.at.z - dz);
            if (who.slip > 0) camera.rotateZ(Math.sin(who.slip * 6) * 0.35);
            return;
        }
        // Walls are solid: it slides in along the same line, never tilting. It feels ahead where the view is turning, so it's
        // already close when a wall comes, and doesn't jump. The further to the side a wall is, the less it counts.
        const turned = Math.atan2(Math.sin(this.yaw - this.yawWas), Math.cos(this.yaw - this.yawWas)) / Math.max(dt, 0.004);
        this.yawWas = this.yaw;
        this.turning += (turned - this.turning) * ease(Math.abs(turned) > Math.abs(this.turning) ? 30 : 5);
        this.close.length = 0; // only what is in reach: this runs every frame, also on a slow phone
        for (const b of blocks) if (!b.soft && !SLIM.has(b.kind) && b.kind !== Prop.Gap && Math.abs(b.position.x - this.at.x) < b.halfX + FAR + 0.3 && Math.abs(b.position.z - this.at.z) < b.halfZ + FAR + 0.3) this.close.push(b); // not grass and cloth, or small things: those open up
        const wall = this.free(dx, dy, dz);
        let room = wall;
        for (const way of [-1, 1]) {
            const reach = Math.min(AHEAD, SIDE + Math.max(0, this.turning * way) * LEAD);
            for (let side = STEP; side < reach; side += STEP) {
                const hit = this.free(Math.sin(this.yaw + side * way) * flat, dy, Math.cos(this.yaw + side * way) * flat);
                room = Math.min(room, hit + (FAR - hit) * (side / reach) ** BEND);
            }
        }
        this.near = room < this.away - 0.02 ? WAIT : Math.max(0, this.near - dt);
        // In is quick but never a jump, out is slow
        if (room < this.away) this.away -= Math.min((this.away - room) * ease(IN), MOST * dt);
        else if (this.near === 0) this.away += (room - this.away) * ease(OUT);
        this.away = Math.min(wall, this.away);
        // Up close it also rises a little, so you look over your kid's head. The angle stays the same.
        const up = this.up += ((1 - this.away / FAR) * 0.8 - this.up) * ease(10);
        camera.position.set(this.at.x + dx * this.away, this.at.y + up + dy * this.away, this.at.z + dz * this.away);
        camera.lookAt(this.at.x, this.at.y + up, this.at.z);
    }

    /** How far the camera can go this way before something solid. It may look over low things. */
    private free(dx: number, dy: number, dz: number): number {
        const x = this.at.x, z = this.at.z, gap = 0.28; // keeps the wall out of the lens
        let room = FAR;
        for (const b of this.close) {
            const hit = enters(x, z, dx, dz, b.position.x - b.halfX - gap, b.position.x + b.halfX + gap, b.position.z - b.halfZ - gap, b.position.z + b.halfZ + gap);
            if (hit < room && EYE + dy * hit < HEIGHT[b.kind]! + 0.35) room = hit;
        }
        const edge = Math.min((Math.sign(dx) * (STREET_X - 0.3) - x) / (dx || 1e-6), (Math.sign(dz) * (STREET_Z - 0.3) - z) / (dz || 1e-6));
        if (edge < room && EYE + dy * edge < 2.5) room = edge;
        return Math.max(0.3, room);
    }
}

/** How far along a line a box starts, or Infinity if the line misses it. */
function enters(x: number, z: number, dx: number, dz: number, x0: number, x1: number, z0: number, z1: number): number {
    const ax = (x0 - x) / (dx || 1e-6), bx = (x1 - x) / (dx || 1e-6), az = (z0 - z) / (dz || 1e-6), bz = (z1 - z) / (dz || 1e-6);
    const start = Math.max(Math.min(ax, bx), Math.min(az, bz)), end = Math.min(Math.max(ax, bx), Math.max(az, bz));
    return end < Math.max(0, start) ? Infinity : Math.max(0, start);
}
