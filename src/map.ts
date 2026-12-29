// The small map in the corner. North (up) is the eskinita's side. Drawn ten times a second, which is plenty.
import { Hold, Mode, Role, type Kid } from "./kid.js";
import { Round } from "./round.js";
import { STREET_X, STREET_Z } from "./tuning.js";
import { Job, Noise, Prop, Stage, Street, type Block, type Errand, type Slipper } from "./street.js";
import { Tricks } from "./tricks.js";

const SCALE = 3; // pixels for one street unit
const X = (x: number) => (x + STREET_X) * SCALE, Z = (z: number) => (z + STREET_Z) * SCALE;

export class StreetMap {
    private readonly c: CanvasRenderingContext2D;
    private base: HTMLCanvasElement | null = null;
    private drawn: Block[] | null = null; // what the base shows
    private hunter = false;
    private next = 0;

    constructor(private readonly canvas: HTMLCanvasElement) {
        canvas.width = STREET_X * 2 * SCALE;
        canvas.height = STREET_Z * 2 * SCALE;
        this.c = canvas.getContext("2d")!;
    }

    /** What doesn't change during a round, drawn once. The Taya's map doesn't tell where someone could hide. */
    private street(blocks: Block[], hunter: boolean): HTMLCanvasElement {
        const base = document.createElement("canvas");
        base.width = this.canvas.width;
        base.height = this.canvas.height;
        const c = base.getContext("2d")!;
        c.fillStyle = "#e8d5ab";
        c.fillRect(0, 0, base.width, base.height);
        c.strokeStyle = "#2a1720";
        c.lineWidth = 1.5;
        for (const b of blocks) {
            if (hunter && (b.soft || b.kind === Prop.Drum)) continue;
            c.fillStyle = b.kind === Prop.Cogon ? "#8fae6a" : b.soft ? "#9fb8c4" : b.kind === Prop.Drum ? "#4aa6dc" : b.jump ? "#fff6e2" : b.kind === Prop.Store ? "#1c7a74" : b.tall ? "#a88a66" : "#c0a278";
            const x = X(b.position.x - b.halfX), y = Z(b.position.z - b.halfZ), w = Math.max(4, b.halfX * 2 * SCALE), h = Math.max(4, b.halfZ * 2 * SCALE);
            c.fillRect(x, y, w, h);
            if (b.tall && !b.soft && w > 6 && h > 6) c.strokeRect(x, y, w, h);
        }
        return base;
    }

    draw(now: number, blocks: Block[], errands: Errand[], kids: Kid[], noises: Noise[], slippers: Slipper[], me: Kid | undefined, yaw: number): void {
        if (now < this.next || blocks.length === 0) return;
        this.next = now + 100;
        const c = this.c, hunter = !!me && me.role !== Role.Kid;
        if (!this.base || this.drawn !== blocks || this.hunter !== hunter) this.base = this.street(blocks, hunter);
        this.drawn = blocks;
        this.hunter = hunter;
        c.clearRect(0, 0, this.canvas.width, this.canvas.height);
        c.drawImage(this.base, 0, 0);
        const dot = (x: number, z: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.arc(X(x), Z(z), r, 0, 7); c.fill(); c.strokeStyle = "#2a1720"; c.lineWidth = 2.5; c.stroke(); };

        if (!Round.uwi()) for (const e of errands) {
            if (e.seat < 0 || e.stage === Stage.Done || e.holder >= 0) continue;
            // You see your own. The Taya sees every place with work left, but has to find the chicken and what lies around
            if (hunter ? e.stage === Stage.Carry || (e.job === Job.Manok && e.stage === Stage.Work) : e.seat !== me?.seat) continue;
            const hot = hunter && e.touched > 0; // someone was here just now
            dot(e.position.x, e.position.z, hot && now % 500 < 250 ? 12 : 8, hot ? "#ff3a22" : "#4aa6dc");
        }
        dot(Street.iceAt.x, Street.iceAt.z, 5, Round.ice > 0 ? "#a8ecff" : "#55606a");
        if (Round.useA) dot(Street.gateA.x, Street.gateA.z, Round.openA ? 13 : 9, "#ffc928");
        if (Round.useB) dot(Street.gateB.x, Street.gateB.z, Round.openB ? 13 : 9, "#ffc928");
        if (!hunter && Tricks.hole === 1) dot(Tricks.holeAt.x, Tricks.holeAt.z, now % 400 < 200 ? 13 : 9, "#ffc928");
        if (!hunter) for (const s of slippers) if (s.holder < 0 && !s.flying) dot(s.position.x, s.position.z, 5, "#ffd23d");
        const alarm = errands.some((e) => e.alarm > 0);
        for (const k of kids) {
            if (k === me || k.mode === Mode.Home) continue;
            if (k.role !== Role.Kid) { if (hunter || alarm) dot(k.position.x, k.position.z, 9, "#ff3a22"); }
            else if (hunter) { if (k.smelt > 0) dot(k.position.x, k.position.z, 9, "#ff8a2a"); } // the Taya has to look for them, or smell them
            else if (k.mode === Mode.Burning) dot(k.position.x, k.position.z, now % 400 < 200 ? 11 : 7, "#ff8a2a");
            else dot(k.position.x, k.position.z, 6, k.hold === Hold.Ice ? "#a8ecff" : "#7ce07c");
        }
        if (hunter && me) for (const n of noises) {
            if (Math.hypot(n.position.x - me.position.x, n.position.z - me.position.z) > n.reach) continue;
            c.strokeStyle = "#e2341d";
            c.lineWidth = 5;
            c.beginPath();
            c.arc(X(n.position.x), Z(n.position.z), 6 + (2.4 - n.left) * 12, 0, 7);
            c.stroke();
        }
        if (me && me.mode !== Mode.Home) {
            c.save();
            c.translate(X(me.position.x), Z(me.position.z));
            c.rotate(-yaw);
            c.fillStyle = "#ffffff";
            c.beginPath();
            c.moveTo(0, -15); c.lineTo(10, 10); c.lineTo(0, 5); c.lineTo(-10, 10);
            c.closePath();
            c.fill();
            c.strokeStyle = "#2a1720";
            c.lineWidth = 3;
            c.stroke();
            c.restore();
        }
    }
}
