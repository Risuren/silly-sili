// How the kids move. Every pose is worked out from where the legs are in their stride and then blended, so nothing
// ever snaps from one movement to the next. Hair, tails and bags follow a moment later.
import * as THREE from "three";
import { Bone, BONES, Face, FACES, type Sculpt } from "./cast.js";
import { bent, legAt, onGround, STYLE } from "./gait.js";

/** Only for show, on the page where you choose a kid. */
export const enum Joy { None = 0, Wave = 1, Cheer = 2 }

/** What the match says a kid is doing right now. */
export interface Doing {
    speed: number; hunter: boolean; burning: boolean; calling: boolean; helping: boolean; busy: boolean; carrying: boolean; dashing: boolean;
    hop: number; // 0 to 1 while jumping through something, below 0 when not
    slipping: boolean; stunned: boolean; seat: number; turning: number; frozen: boolean; scared: boolean; joy: Joy;
}

/** How each kid is by nature: the face at rest, how far the lids are open above and below, and how far the arms hang from the body. */
const NATURE = [
    { calm: [[Face.Smile, 0.8]], up: 0.62, low: 0.5, out: 0.1 }, { calm: [[Face.Smile, 0.6]], up: 0.4, low: 0.44, out: 0.17 }, { calm: [[Face.Smirk, 0.65]], up: 0.17, low: 0.5, out: 0.07 },
    { calm: [[Face.Smirk, 0.6], [Face.Smile, 0.35]], up: 0.42, low: 0.42, out: 0.13 }, { calm: [[Face.Smile, 0.75]], up: 0.58, low: 0.46, out: 0.1 },
] as const;
const COUNT = BONES, TAU = Math.PI * 2;
const { sin, cos, max, min, abs } = Math;
/** A push that starts and ends softly. */
const bump = (x: number) => { const s = max(0, sin(x)); return s * s * (3 - 2 * s); };

class Spring {
    at = 0; private go = 0;
    /** Follows with a bounce. `stiff` is how fast, `calm` how soon it stops swinging. */
    to(goal: number, dt: number, stiff: number, calm: number): number {
        for (let left = min(dt, 0.08); left > 0; left -= 0.012) { const d = min(left, 0.012); this.go += ((goal - this.at) * stiff - this.go * calm) * d; this.at += this.go * d; }
        return this.at;
    }
}

const WAYS = ["run", "burn", "call", "help", "busy", "carry", "hunt", "dash", "hop", "slip", "stun", "wave", "cheer"] as const;
type Way = typeof WAYS[number];

export class Mover {
    stride = 0;
    steps = 0;
    private readonly now = new Float32Array(COUNT * 3);
    private readonly weight = Object.fromEntries(WAYS.map((w) => [w, 0])) as Record<Way, number>;
    private readonly tail = [new Spring(), new Spring(), new Spring(), new Spring()];
    private readonly top = [new Spring(), new Spring()];
    private readonly land = new Spring();
    private readonly headLag = [new Spring(), new Spring()];
    private wasUp = 0; private hopped = 0; private airborne = false; private pace = 0; private slowPace = 0; private readonly push = new Spring();
    lift = 0; // how high the whole kid is off the ground
    squash = 1;
    readonly faces: number[] = new Array(FACES).fill(0);
    private readonly hem = [new Spring(), new Spring(), new Spring(), new Spring()];
    private readonly cuff = [new Spring(), new Spring()];
    private readonly knot = [new Spring(), new Spring()];
    private shut = 0; private grip = 0.35;
    private readonly gaze = [0, 0];
    private thigh = 0.24; private shin = 0.23; private sole = 0.07; private hip = 0.55; private base = 0;
    private readonly mood: number;

    /** Another kid's body: other legs, another nature. */
    fit(base: number, s: Sculpt): void { this.base = base; this.thigh = s.thigh; this.shin = s.shin; this.sole = s.sole; this.hip = s.hip; }

    constructor(private readonly bones: THREE.Bone[]) { this.mood = Math.random() * 100; }

    /** Turns one bone toward this pose, by `w`. */
    private set(b: number, x: number, y: number, z: number, w: number): void {
        const n = this.now, i = b * 3;
        n[i]! += (x - n[i]!) * w; n[i + 1]! += (y - n[i + 1]!) * w; n[i + 2]! += (z - n[i + 2]!) * w;
    }

    update(time: number, dt: number, d: Doing): void {
        const w = this.weight, t = time + this.mood, still = d.burning || d.hop >= 0;
        const ease = (key: Way, on: boolean, up: number, down = up) => { w[key] += ((on ? 1 : 0) - w[key]) * (1 - Math.exp(-dt * (on ? up : down))); };
        ease("run", d.speed > 0.6 && !still, 14, 9);
        ease("burn", d.burning, 7); ease("call", d.calling && d.burning, 12); ease("help", d.helping, 10); ease("busy", d.busy, 9); ease("carry", d.carrying, 10);
        ease("hunt", d.hunter, 6); ease("dash", d.dashing, 26, 8); ease("hop", d.hop >= 0, 30, 13); ease("slip", d.slipping, 16, 8); ease("stun", d.stunned, 10, 6);
        ease("wave", d.joy === Joy.Wave, 9, 6); ease("cheer", d.joy === Joy.Cheer, 12, 6);
        const moving = d.speed > 0.6 && !still;
        this.pace += (min(1, d.speed / 6) - this.pace) * (1 - Math.exp(-dt * 11));
        const pace = this.pace;
        const tempo = d.hunter ? 3.5 + d.speed * 1.75 : (4.2 + d.speed * 1.95) * (this.base === 1 ? 1.17 : 1); // short legs, quicker steps
        this.stride += dt * (moving ? tempo : 2.2);
        if (moving) this.steps = Math.floor(this.stride / Math.PI);
        const p = this.stride;
        // Pushing off and braking: the body leans before the feet have caught up
        const push = this.push.to(d.hop >= 0 || d.burning ? 0 : min(1, d.speed / 6) - this.slowPace, dt, 90, 11);
        this.slowPace += (min(1, d.speed / 6) - this.slowPace) * (1 - Math.exp(-dt * 5));

        // ---- Standing: breathing, the weight going from one foot to the other, looking around
        const lazy = sin(t * 0.7) * 2.2, shift = lazy / Math.sqrt(1 + lazy * lazy) * 1.25, // the weight stays on one foot for a while
             breath = sin(t * 2.1);
        const glance = soften(sin(t * 0.43) + 0.6 * sin(t * 0.97 + 2)) * 0.45;
        this.now.fill(0);
        this.set(Bone.Hips, 0, shift * 0.09, shift * 0.062, 1);
        this.set(Bone.Chest, 0.03 + breath * 0.034, -shift * 0.05 + glance * 0.22, -shift * 0.1, 1);
        this.set(Bone.Head, -0.02 - breath * 0.02, glance * 0.85, shift * 0.075, 1);
        for (const s of [-1, 1]) {
            const L = s < 0 ? 0 : 1;
            this.set(Bone.ArmL + L, 0.06 + sin(t * 1.05 + s) * 0.04, 0, s * (0.13 + breath * 0.018), 1);
            this.set(Bone.ForeL + L, -0.28 - sin(t * 1.05 + s + 0.6) * 0.05, 0, 0, 1);
            this.set(Bone.HandL + L, -0.08, 0, -s * 0.06, 1);
            const rest = max(0, shift * s); // the leg without weight bends a little
            this.set(Bone.ThighL + L, -0.06 - rest * 0.16, s * 0.12, s * 0.05 - shift * 0.1, 1);
            this.set(Bone.ShinL + L, 0.08 + rest * 0.3, 0, 0, 1);
            this.set(Bone.FootL + L, -0.02 - rest * 0.14, 0, -s * 0.03, 1);
        }

        // Everyone stands in a way of their own
        const slowly = sin(t * 0.31), sometimes = max(0, min(1, slowly * 3 - 0.4));
        if (this.base === 0) { const up = max(0, sin(t * 1.9)) * 0.22; for (const L of [0, 1]) this.add(Bone.FootL + L, up, 0, 0); this.add(Bone.Chest, -up * 0.2, 0, 0); this.set(Bone.ArmL, -0.2, 0, -0.2, sometimes); this.set(Bone.ForeL, -1.15, 0, 0.55, sometimes); } // on the toes, fiddling with the shirt
        else if (this.base === 1) { this.add(Bone.Chest, -0.07, 0, 0); this.add(Bone.Head, 0.06, 0, 0); this.set(Bone.ArmR, -0.34, 0, 0.34, sometimes); this.set(Bone.ForeR, -1.2 + sin(t * 7) * 0.05, 0, -0.62 + sin(t * 7 + 1) * 0.12, sometimes); } // belly out, and sometimes scratching it
        else if (this.base === 2) { this.add(Bone.Chest, 0.13, 0, 0); this.add(Bone.Head, -0.06, 0, 0.06); this.add(Bone.Hips, -0.05, 0, 0); this.set(Bone.ArmR, -2.35, 0, 0.75, sometimes); this.set(Bone.ForeR, -1.7, 0, -0.75 + sin(t * 6) * 0.07, sometimes); } // slouching, a hand in the hair
        else if (this.base === 3) { this.set(Bone.ArmR, 0.32, 0, 0.95 + breath * 0.02, 1); this.set(Bone.ForeR, -0.35, 0, -1.65, 1); this.set(Bone.HandR, 0, 0, 0.5, 1); this.add(Bone.Hips, 0, 0, 0.05); this.add(Bone.Head, 0, 0, 0.05); } // hand on the hip
        else { this.set(Bone.ArmL, 0.38, 0, -0.1, 0.9); this.set(Bone.ArmR, 0.38, 0, 0.1, 0.9); this.set(Bone.ForeL, -0.1, 0, 0.7, 0.9); this.set(Bone.ForeR, -0.1, 0, -0.7, 0.9); this.add(Bone.Chest, 0, sin(t * 1.3) * 0.1, 0); this.add(Bone.Head, 0, -sin(t * 1.3 - 0.4) * 0.07, 0.04); } // hands behind the back, turning a little

        // ---- Running. The feet lead (art/gait.ts), the hips carry the weight over them, and everything above answers later
        const run = w.run, style = STYLE[this.base]!, ground = onGround(pace), middle = ground * Math.PI; // `middle`: the weight is right above the right foot
        const over = cos(p - middle), later = (by: number) => cos(p - middle - by), forward = cos(p + 0.2), press = cos(2 * (p - middle)); // `press` is 1 when a foot carries everything
        const step = min((this.thigh + this.shin) * 0.66, d.speed * ground * TAU / tempo / 2 / (d.hunter ? 1.12 : 1.04)) * (0.35 + 0.65 * min(1, pace * 2));
        const bounce = (0.052 * pace - 0.012) * style.bounce, reachable = Math.sqrt((0.985 * (this.thigh + this.shin)) ** 2 - (0.86 * step) ** 2);
        const hipsUp = min((this.thigh + this.shin) * 0.955, reachable + 0.02) - bounce * (0.45 + press);
        const pitch = 0.05 + 0.09 * pace, roll = over * (0.05 + 0.05 * pace) * style.waddle;
        const turnHips = -forward * 0.27 * (0.4 + 0.6 * pace) * style.twist;
        this.set(Bone.Hips, pitch, turnHips, roll, run);
        this.set(Bone.Chest, 0.05 + 0.13 * pace + cos(2 * (p - middle) - 0.7) * 0.06 * pace, -turnHips + cos(p - 0.05) * 0.40 * (0.35 + 0.65 * pace) * style.twist, -later(0.35) * (0.09 + 0.07 * pace) * style.waddle, run);
        this.set(Bone.Head, -0.15 * pace - cos(2 * (p - middle) - 1.3) * 0.055 * pace, -cos(p - 0.15) * 0.27 * (0.35 + 0.65 * pace), later(0.75) * 0.075 * style.waddle, run);
        for (const s of [-1, 1]) {
            const L = s < 0 ? 0 : 1, at = p / TAU + (s > 0 ? 0 : 0.5), leg = legAt(at - Math.floor(at), pace, step, hipsUp, this.thigh, this.shin, style), fold = max(0, leg.knee - 0.6);
            // Seen from behind: feet land under the body, one before the other, and the heels flick outward
            const narrow = -s * (0.045 + 0.03 * pace) * (this.base === 1 ? 0.35 : 1), loose = min(1, leg.air * 5);
            this.set(Bone.ThighL + L, leg.thigh - pitch, -turnHips * 0.8 - s * fold * 0.17 * style.kick, narrow - roll - over * 0.05 + s * loose * 0.05, run);
            this.set(Bone.ShinL + L, leg.knee, 0, -s * fold * 0.05, run);
            this.set(Bone.FootL + L, leg.foot, 0, s * loose * 0.12, run);
            // Arms: the elbow is driven back and out, the fist comes up in front of the chest, the wrist arrives last
            const a = p + (s > 0 ? 0 : Math.PI), swing = cos(a - 0.12), lag = cos(a - 0.7), behind = max(0, swing), front = max(0, -swing);
            this.set(Bone.ArmL + L, 0.12 + (swing * (0.4 + 0.72 * pace) + behind * 0.2 * pace) * (0.8 + 0.2 * style.elbow), -s * front * 0.3 * pace, s * (0.13 + (0.12 + behind * 0.2 - front * 0.03) * pace * style.flare), run);
            this.set(Bone.ForeL + L, -(0.4 + 1.0 * pace) * style.elbow + lag * 0.45 * pace, 0, -s * (0.1 + front * 0.6) * pace, run);
            this.set(Bone.HandL + L, cos(a - 1.3) * 0.42, 0, -s * 0.12 + s * sin(a - 0.6) * 0.12, run);
        }
        this.add(Bone.Hips, push * 0.16, 0, 0); this.add(Bone.Chest, push * 0.34, 0, 0); this.add(Bone.Head, -push * 0.3, 0, 0);
        for (const L of [0, 1]) { this.add(Bone.ThighL + L, -push * 0.16, 0, 0); this.add(Bone.ArmL + L, push * 0.75, 0, (L ? 1 : -1) * abs(push) * 0.3); this.add(Bone.ForeL + L, -max(0, -push) * 0.5, 0, 0); } // stopping throws the arms forward

        // ---- The Taya: low, elbows out, fingers ready
        const prowl = w.hunt * (1 - w.dash);
        this.add(Bone.Chest, 0.12 * prowl, 0, 0); this.add(Bone.Head, -0.12 * prowl, 0, 0);
        for (const s of [-1, 1]) {
            const L = s < 0 ? 0 : 1, sway = cos(p + (s > 0 ? 0 : Math.PI) - 0.3) * run + sin(t * 2.3 + s * 1.3) * 0.16 * (1 - run);
            this.set(Bone.ArmL + L, -0.62 + sway * 0.55, 0, s * (0.42 + sway * 0.12), prowl * 0.85);
            this.set(Bone.ForeL + L, -1.05 + sway * 0.22, 0, -s * 0.35, prowl * 0.85);
            this.set(Bone.HandL + L, -0.25 + sin(t * 6 + s) * 0.14, 0, -s * 0.15, prowl);
        }

        // ---- What the hands do
        const pat = sin(time * 9);
        this.set(Bone.Chest, 0.24 + pat * 0.02, 0, 0, w.busy); this.set(Bone.Head, 0.16, sin(t * 1.7) * 0.1, 0, w.busy);
        this.set(Bone.Chest, 0.2, sin(time * 5) * 0.06, 0, w.help);
        for (const s of [-1, 1]) {
            const L = s < 0 ? 0 : 1, turn = sin(time * 8.5 + (s > 0 ? 0 : 1.9)), wave = sin(time * 12 + s * 0.8);
            this.set(Bone.ArmL + L, -0.78 + turn * 0.24, 0, s * 0.1, w.busy); this.set(Bone.ForeL + L, -1.0 + sin(time * 8.5 - 0.7 + (s > 0 ? 0 : 1.9)) * 0.3, 0, -s * 0.3, w.busy); this.set(Bone.HandL + L, turn * 0.3, 0, 0, w.busy);
            this.set(Bone.ArmL + L, -0.6 + cos(2 * p) * 0.05 * run, 0, s * 0.1, w.carry); this.set(Bone.ForeL + L, -1.12 + cos(2 * p - 0.6) * 0.09 * run, 0, -s * 0.42, w.carry); this.set(Bone.HandL + L, -0.2, 0, -s * 0.3, w.carry);
            this.set(Bone.ArmL + L, -1.25 + wave * 0.16, 0, s * 0.16, w.help); this.set(Bone.ForeL + L, -0.5 + sin(time * 12 + s * 0.8 - 0.8) * 0.3, 0, -s * 0.2, w.help); this.set(Bone.HandL + L, sin(time * 12 + s * 0.8 - 1.5) * 0.6, 0, 0, w.help);
        }

        // ---- Glad to be looked at: one hand up, or both and bouncing
        const wag = sin(time * 11), jig = sin(time * 9);
        this.set(Bone.ArmR, -2.7, 0, 0.5 + wag * 0.08, w.wave); this.set(Bone.ForeR, -0.35, 0, sin(time * 11 - 0.6) * 0.5, w.wave); this.set(Bone.HandR, 0, 0, sin(time * 11 - 1.3) * 0.5, w.wave);
        this.add(Bone.Chest, 0, 0, -0.07 * w.wave); this.add(Bone.Head, 0, 0, 0.12 * w.wave);
        for (const s of [-1, 1]) { const L = s < 0 ? 0 : 1; this.set(Bone.ArmL + L, -2.6 + jig * 0.22, 0, s * (0.45 + jig * 0.1), w.cheer); this.set(Bone.ForeL + L, -0.45 - sin(time * 9 - 0.7) * 0.35, 0, 0, w.cheer); this.set(Bone.HandL + L, sin(time * 9 - 1.3) * 0.3, 0, 0, w.cheer); }
        this.add(Bone.Chest, -0.08 * w.cheer, 0, sin(time * 4.5) * 0.09 * w.cheer); this.add(Bone.Head, -0.08 * w.cheer, 0, -sin(time * 4.5 - 0.4) * 0.1 * w.cheer);

        // ---- Naanghang: hopping from foot to foot, one hand fanning the open mouth
        const b = time * 8.2 + d.seat, burn = w.burn, call = w.call;
        this.set(Bone.Hips, 0.16, sin(b) * 0.16, sin(b) * 0.1, burn); this.set(Bone.Chest, 0.2 + sin(b * 2) * 0.05, -sin(b - 0.4) * 0.2, -sin(b - 0.3) * 0.13, burn);
        this.set(Bone.Head, -0.32 + sin(b * 2 - 0.7) * 0.07 + sin(time * 2.2) * 0.12, sin(time * 3.1) * 0.3, sin(b - 0.7) * 0.14, burn);
        for (const s of [-1, 1]) {
            const L = s < 0 ? 0 : 1, up = bump(b + (s > 0 ? 0 : Math.PI));
            this.set(Bone.ThighL + L, -0.22 - up * 0.75, s * 0.1, s * 0.07, burn); this.set(Bone.ShinL + L, 0.35 + up * 0.9, 0, 0, burn); this.set(Bone.FootL + L, -0.13 + up * 0.35, 0, 0, burn);
        }
        const fan = sin(time * 25), after = sin(time * 25 - 0.9);
        this.set(Bone.ArmR, -1.0 + fan * 0.06, 0, 0.42 + fan * 0.05, burn); this.set(Bone.ForeR, -1.95 + fan * 0.13, 0, -0.72 + fan * 0.12, burn); this.set(Bone.HandR, after * 0.75, 0, -0.2, burn);
        this.set(Bone.ArmL, -0.3, 0, -0.5 + sin(b) * 0.08, burn); this.set(Bone.ForeL, -1.5, 0, 0.75, burn); this.set(Bone.HandL, 0, 0, 0.3, burn);
        for (const s of [-1, 1]) { const L = s < 0 ? 0 : 1, sweep = sin(time * 9 + s * 0.5); this.set(Bone.ArmL + L, -2.75, 0, s * (0.42 + sweep * 0.24), burn * call); this.set(Bone.ForeL + L, -0.3, 0, s * sin(time * 9 + s * 0.5 - 0.8) * 0.45, burn * call); this.set(Bone.HandL + L, 0, 0, s * sin(time * 9 + s * 0.5 - 1.6) * 0.5, burn * call); }

        // ---- Jumping through: tuck, fly, reach for the ground
        if (d.hop >= 0) this.hopped = d.hop;
        const h = this.hopped, tuck = sin(min(1, h * 1.15) * Math.PI), jump = w.hop;
        this.set(Bone.Hips, 0.1 + tuck * 0.42, 0, tuck * 0.2, jump); this.set(Bone.Chest, 0.12 + tuck * 0.34 - h * 0.1, 0.16 * tuck, -tuck * 0.12, jump); this.set(Bone.Head, -0.28 * tuck, 0, 0, jump);
        this.set(Bone.ThighL, -0.5 - tuck * 1.15 + h * 0.25, 0, -0.12, jump); this.set(Bone.ShinL, 0.45 + tuck * 1.05 - h * 0.3, 0, 0, jump); this.set(Bone.FootL, 0.3 * tuck, 0, 0, jump);
        this.set(Bone.ThighR, 0.55 - h * 1.25 - tuck * 0.5, 0, 0.25 * tuck, jump); this.set(Bone.ShinR, 0.5 + tuck * 1.1 - h * 0.3, 0, 0, jump); this.set(Bone.FootR, 0.5 * tuck, 0, 0, jump);
        this.set(Bone.ArmR, -0.9 + h * 1.2, 0, 0.5, jump); this.set(Bone.ForeR, -0.35, 0, 0, jump); this.set(Bone.ArmL, -1.9 + h * 1.6, 0, -0.75 * tuck - 0.2, jump); this.set(Bone.ForeL, -0.5, 0, 0, jump);

        // ---- The Taya's lunge: the whole body behind one hand
        const dash = w.dash;
        this.set(Bone.Hips, 0.35, -0.3, 0, dash); this.set(Bone.Chest, 0.42, -0.42, 0, dash); this.set(Bone.Head, -0.6, 0.5, 0, dash);
        this.set(Bone.ArmR, -2.05, 0, 0.1, dash); this.set(Bone.ForeR, -0.12, 0, 0, dash); this.set(Bone.HandR, -0.4, 0, 0, dash);
        this.set(Bone.ArmL, 0.95, 0, -0.35, dash); this.set(Bone.ForeL, -0.45, 0, 0, dash);
        this.set(Bone.ThighL, -1.05, 0, 0, dash); this.set(Bone.ShinL, 0.75, 0, 0, dash); this.set(Bone.ThighR, 0.75, 0, 0, dash); this.set(Bone.ShinR, 0.35, 0, 0, dash); this.set(Bone.FootR, 0.6, 0, 0, dash);

        // ---- Slipping on a puddle, and dizzy
        for (const s of [-1, 1]) {
            const L = s < 0 ? 0 : 1, mad = time * 17 + s * 1.7;
            this.set(Bone.ArmL + L, -1.7 + sin(mad) * 0.7, 0, s * (0.9 + cos(mad) * 0.4), w.slip); this.set(Bone.ForeL + L, -0.5 + sin(mad - 0.8) * 0.4, 0, 0, w.slip);
            this.set(Bone.ThighL + L, -1.0 + sin(mad) * 0.45, 0, s * 0.25, w.slip); this.set(Bone.ShinL + L, 0.6 + cos(mad) * 0.4, 0, 0, w.slip);
            this.set(Bone.ArmL + L, 0.1 + sin(time * 4 + s) * 0.1, 0, s * 0.3, w.stun * 0.8); this.set(Bone.ForeL + L, -0.35, 0, 0, w.stun * 0.8);
        }
        this.set(Bone.Chest, 0.22 + sin(time * 4.4) * 0.1, 0, cos(time * 4.4) * 0.14, w.stun * 0.9); this.set(Bone.Head, 0.25 + sin(time * 4.4 - 0.8) * 0.2, 0, cos(time * 4.4 - 0.8) * 0.28, w.stun * 0.9);

        // ---- Leaning into a turn, the head already looking where they go
        const lean = max(-0.32, min(0.32, -d.turning * 0.075)) * run;
        this.add(Bone.Hips, 0, 0, lean * 0.6); this.add(Bone.Chest, 0, 0, lean * 0.5); this.add(Bone.Head, 0, max(-0.5, min(0.5, d.turning * 0.09)) * run, -lean * 0.5);

        // ---- Landing: knees give, then push back up
        if (this.airborne && d.hop < 0) this.land.at = 0.75;
        this.airborne = d.hop >= 0;
        const give = max(0, this.land.to(0, dt, 190, 17)) * (1 - w.hop);
        for (const L of [0, 1]) { this.add(Bone.ThighL + L, -give * 0.75, 0, 0); this.add(Bone.ShinL + L, give * 1.35, 0, 0); this.add(Bone.FootL + L, -give * 0.6, 0, 0); this.add(Bone.ArmL + L, give * 0.5, 0, (L ? 1 : -1) * give * 0.4); }
        this.add(Bone.Chest, give * 0.4, 0, 0);

        // ---- The hips are as high as the longer leg lets them be: feet stay on the ground
        const n = this.now, tip = n[Bone.Hips * 3]!;
        let high = 0;
        for (const L of [0, 1]) { const a = n[(Bone.ThighL + L) * 3]! + tip, k = a + n[(Bone.ShinL + L) * 3]!, f = k + n[(Bone.FootL + L) * 3]!; high = max(high, 0.02 + cos(a) * this.thigh + cos(k) * this.shin + this.sole * max(0.4, cos(f)) + max(0, sin(f)) * 0.13 + max(0, -sin(f)) * 0.06); }
        const flight = burn * 0.05 * abs(sin(b)) + w.cheer * (1 - w.hop) * 0.1 * abs(sin(time * 9)), feet = run * (1 - w.dash) * (1 - w.slip) * (1 - w.stun) * (1 - w.hop);
        const hips = this.bones[Bone.Hips]!;
        const standing = high + (this.hip - high) * w.hop * 0.6, floor = standing + (hipsUp + this.sole + 0.02 - give * 0.12 - standing) * feet;
        hips.position.set(shift * 0.036 * (1 - run) + over * (0.018 + 0.012 * pace) * style.waddle * run, floor + flight, 0);
        this.lift = flight;
        const up = hips.position.y, rise = dt > 0 ? (up - this.wasUp) / max(dt, 0.004) : 0;
        this.wasUp = up;
        this.squash = 1 - press * 0.026 * pace * run - give * 0.1 + jump * tuck * 0.05;

        // ---- What hangs loose comes after
        const drag = pace * run, side = max(-1, min(1, d.turning * 0.12));
        const topX = this.top[0]!.to(-drag * 0.16 - rise * 0.05, dt, 210, 13), topZ = this.top[1]!.to(side * 0.3, dt, 180, 12);
        this.set(Bone.Hair, topX, 0, topZ, 1);
        this.set(Bone.Tail, this.tail[0]!.to(drag * 0.55 + rise * 0.16, dt, 120, 8), 0, this.tail[2]!.to(side * 0.7 + later(0.4) * 0.34 * run, dt, 100, 7), 1);
        this.set(Bone.Knot, this.knot[0]!.to(drag * 0.95 + rise * 0.2 + sin(p * 2) * 0.12 * run, dt, 150, 8), 0, this.knot[1]!.to(side * 0.8 + later(0.4) * 0.42 * run, dt, 130, 7), 1);
        // Clothes: the knees push the front of the shirt, the wind takes the back, and the hem swings out when the kid drops
        const fl = -n[Bone.ThighL * 3]! - tip, fr = -n[Bone.ThighR * 3]! - tip, flutter = sin(p * 2 + 0.7) * 0.05 * run + sin(time * 13 + this.mood) * 0.03 * drag, drop = max(-0.25, min(0.35, -rise * 0.09));
        this.set(Bone.HemF, this.hem[0]!.to(-max(0, max(fl, fr) - 0.1) * 0.66 - drop * 0.5 + drag * 0.1, dt, 230, 13), 0, 0, 1);
        this.set(Bone.HemB, this.hem[1]!.to(drag * 0.24 + max(0, -min(fl, fr) - 0.2) * 0.3 + drop * 0.6 + flutter, dt, 150, 8), 0, 0, 1);
        this.set(Bone.HemL, drag * 0.08, 0, this.hem[2]!.to(-max(0, drop) * 0.7 + side * 0.28 + later(0.5) * 0.17 * run, dt, 170, 9), 1);
        this.set(Bone.HemR, drag * 0.08, 0, this.hem[3]!.to(max(0, drop) * 0.7 + side * 0.28 + later(0.5) * 0.17 * run, dt, 170, 9), 1);
        for (const L of [0, 1]) this.set(Bone.ShortL + L, this.cuff[L]!.to(max(-0.5, min(0.5, -(n[(Bone.ThighL + L) * 3]! + tip) * 0.3)) + drag * 0.08, dt, 210, 10) + max(0, n[(Bone.ShinL + L) * 3]! - 0.5) * 0.24 * run, 0, (L ? 1 : -1) * max(0, drop) * 0.4, 1);
        const fist = burn > 0.3 ? 0.12 : d.dashing ? -0.25 : d.hunter ? 0.45 : d.busy || d.carrying ? 0.75 : d.helping || d.calling || d.joy ? 0.05 : run > 0.5 ? 0.95 : 0.32;
        this.grip += (fist - this.grip) * (1 - Math.exp(-dt * 12));
        this.set(Bone.GripL, 0, 0, this.grip, 1); this.set(Bone.GripR, 0, 0, -this.grip, 1);
        const nature = NATURE[this.base]!;
        for (const L of [0, 1]) this.add(Bone.ArmL + L, 0, 0, (L ? 1 : -1) * nature.out * (1 - w.burn));
        this.add(Bone.Head, this.headLag[0]!.to(-rise * 0.03, dt, 160, 15), 0, this.headLag[1]!.to(side * 0.08, dt, 120, 13));

        // ---- The face: which feelings, how strong. They slide into one another
        const f = FEEL.fill(0), quick = 1 - Math.exp(-dt * 30), beat = t * 0.31 % 1, blink = beat < 0.035 || (beat > 0.06 && beat < 0.085 && Math.floor(t * 0.31) % 3 === 0);
        let lid = 0;
        if (d.stunned) { f[Face.Frown] = 0.9; f[Face.Worry] = 0.7; lid = 0.35; }
        else if (d.slipping) { f[Face.Laugh] = 0.95; f[Face.Worry] = 1; lid = -0.2; }
        else if (burn > 0.3) {
            const howl = 0.5 + 0.5 * sin(time * 2.6), pant = 0.5 + 0.5 * sin(time * 13);
            f[Face.Worry] = 1; if (d.calling) { f[Face.Laugh] = 0.75 + 0.25 * pant; lid = -0.1; } else { f[Face.Oh] = (0.55 + 0.45 * pant) * (1 - howl * 0.8); f[Face.Laugh] = howl * 0.75; lid = howl > 0.7 ? 1 : 0.05; }
        }
        else if (d.dashing) { f[Face.Laugh] = 0.8; f[Face.Angry] = 1; }
        else if (d.hop >= 0) { f[Face.Oh] = 0.75; lid = -0.15; }
        else if (d.scared) { f[Face.Grit] = 0.55 + 0.3 * sin(t * 1.3); f[Face.Oh] = 0.2; f[Face.Worry] = 0.9; lid = -0.2; }
        else if (d.frozen) { f[Face.Grit] = 0.85 + 0.1 * sin(time * 31); f[Face.Worry] = 0.7; }
        else if (d.hunter) { const grin = 0.5 + 0.5 * sin(t * 0.8); f[Face.Smirk] = 0.7 * (1 - grin * 0.7); f[Face.Grit] = grin * 0.45 * run; f[Face.Smile] = grin * 0.5; f[Face.Angry] = 0.85; }
        else if (d.helping) { f[Face.Oh] = 0.35 + 0.2 * sin(time * 6); f[Face.Worry] = 0.8; }
        else if (d.busy) { f[Face.Smirk] = 0.4; f[Face.Angry] = 0.35; lid = 0.1; }
        else if (d.joy) { f[Face.Laugh] = d.joy === Joy.Cheer ? 0.95 : 0.6; f[Face.Smile] = 0.6; lid = 0.05; }
        else if (run > 0.5) { f[Face.Smile] = 0.55; f[Face.Laugh] = 0.16 + 0.12 * sin(2 * p); lid = -0.05; }
        else { for (const [face, much] of nature.calm) f[face] = much * (0.8 + 0.2 * sin(t * 0.37)); const w2 = max(0, sin(t * 0.23) - 0.75) * 4; f[Face.Laugh] = w2 * 0.35; }
        for (let i = 0; i < FACES; i++) this.faces[i]! += (f[i]! - this.faces[i]!) * (1 - Math.exp(-dt * 11));
        this.shut += ((blink ? 1 : lid) - this.shut) * quick;
        // The eyes jump from one thing to the next, like real ones
        const look = Math.floor(t * 0.9), pick = (k: number) => { const q = sin(look * 12.9898 + k * 78.233) * 43758.5453; return q - Math.floor(q) - 0.5; };
        const lookX = run > 0.5 ? max(-0.35, min(0.35, d.turning * 0.09)) : pick(1) * 0.55, lookY = d.busy ? 0.3 : burn > 0.3 ? -0.12 : pick(2) * 0.2;
        this.gaze[0]! += (lookX - this.gaze[0]!) * quick; this.gaze[1]! += (lookY - this.gaze[1]!) * quick;
        const s0 = max(0, this.shut), meet = nature.low * 0.55, wide = min(0, this.shut);
        for (const L of [0, 1]) {
            this.set(Bone.EyeL + L, this.gaze[1]!, this.gaze[0]!, 0, 1);
            this.set(Bone.LidUL + L, s0 * (nature.up + meet) + wide * 0.9 + this.gaze[1]! * 0.35 * (1 - s0) + this.faces[Face.Angry]! * 0.1, 0, 0, 1);
            this.set(Bone.LidLL + L, -s0 * (nature.low - meet) - (this.faces[Face.Smile]! * 0.08 + this.faces[Face.Laugh]! * 0.14) * (1 - s0) - wide * 0.4, 0, 0, 1);
        }

        for (let i = 0; i < COUNT; i++) { const b_ = this.bones[i]!, lidded = i >= Bone.LidUL && i <= Bone.LidLR; b_.rotation.set(n[i * 3]!, n[i * 3 + 1]!, lidded ? b_.userData.slant as number : n[i * 3 + 2]!); }
        if (d.frozen) { this.stride -= dt * 0.6 * d.speed; }
        if (this.stride > TAU * 1000) this.stride -= TAU * 1000;
    }

    private add(b: number, x: number, y: number, z: number): void { const n = this.now, i = b * 3; n[i]! += x; n[i + 1]! += y; n[i + 2]! += z; }
}

const FEEL = new Float32Array(FACES);
const soften = (x: number) => x / (1 + abs(x) * 0.6);
