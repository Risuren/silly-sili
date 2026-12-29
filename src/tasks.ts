// The errands' small games: pump, pour, hang the clothes, pay, sweep, scrub, type, join wires, throw a stone, fan the grill.
// Played with a finger or the mouse. The page shows them; the match only counts the steps that went well.
import { GOODS, setIcon } from "./icons.js";
import type { Kid } from "./kid.js";
import { Round } from "./round.js";
import { boxOf, onPhone, pointOf } from "./screen.js";
import { sounds } from "./sound.js";
import { Job, Stage, type Errand } from "./street.js";

const W = 340, H = 230;
const TITLE = ["Pump water", "Hang laundry", "Buy suka", "", "Buy charcoal", "Sweep leaves", "Wash dishes", "Send load", "Fix wires", "Get the slipper"];
const ICON = ["igib", "sampay", "suka", "manok", "uling", "walis", "hugas", "load", "kuryente", "tsinelas"];
const CLOTHES = ["#4aa6dc", "#ffc928", "#e07a9a", "#4f9d4a", "#a88ad8", "#f08a2c"];
const SHELF = [["TOYO", "#4a2a1c", "#b0442c"], ["SUKA", "#efe2b0", "#e2341d"], ["PATIS", "#c87a2c", "#1c7a74"], ["MANTIKA", "#f0c848", "#4f9d4a"], ["ULING", "#3d3742", ""]] as const;
const WIRE = ["#e2341d", "#ffc928", "#4aa6dc", "#4f9d4a"];
// Each wire has a shape too, for who can't tell the colors apart: square, triangle, circle, star
const SHAPE = ["M-7-7h14v14h-14z", "M0-9 9 7h-18z", "M0-8a8 8 0 1 0 .1 0z", "M0-9l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"].map((d) => new Path2D(d));
const RING = { x: 272, y: 118, r: 50 }; // where the leaves go
const BEAT = 0.8; // seconds between two perfect strokes of the pump
const COOL = 0.5, HOT = 0.78; // the grill is right between these

const INK = "#2a1720";
const each = (from: number, to: number, draw: (i: number) => string) => Array.from({ length: to - from + 1 }, (_, i) => draw(from + i)).join("");
const BRICKS = each(-3, 7, (row) => `M-300 ${row * 46}h940${each(-4, 6, (i) => `M${40 + i * 90 + (row & 1) * 45} ${row * 46 - 46}v46`)}`);
const PLANKS = each(-3, 7, (i) => `M-300 ${i * 46 + 4}h940`), TILES = each(-3, 7, (i) => `M-300 ${i * 46}h940`) + each(-5, 11, (i) => `M${i * 57}-200v630`);
const STRAP = "M-14 0C2-10 14-9 24-10M-14 0C2 8 12 12 22 11";

type Point = { x: number; y: number };
type Bit = Point & { left: number };

export class Tasks {
    /** True while the game should be told about a step, until it has counted it. */
    step = false;
    slip = false;
    /** The step was perfect: it counts for two and is silent. */
    sakto = false;
    private readonly box = document.querySelector<HTMLElement>("#task")!;
    private readonly title = document.querySelector<HTMLElement>("#task .hd b")!;
    private readonly part = document.querySelector<HTMLElement>("#task .n")!;
    private readonly pic = document.querySelector<HTMLElement>("#task .hd i")!;
    private readonly how = document.querySelector<HTMLElement>("#task .ft span")!;
    private readonly canvas = document.querySelector<HTMLCanvasElement>("#task canvas")!;
    private readonly c: CanvasRenderingContext2D;
    private errand: Errand | null = null;
    private fit = { scale: 1, left: 0, top: 0, dots: 1 }; // how the drawing sits in its box
    private readonly paths = new Map<string, Path2D>();
    private counted = 0;
    private missed = 0;
    private since = 0;
    private held: Point | null = null; // where the finger is while it holds something
    private grip: Point = { x: 0, y: 0 };
    private handle = 0; // the pump's handle or the coop's door: 0 open, 1 done
    private low = false;
    private shelf: number[] = [];
    private coins: number[] = [];
    private bits: Bit[] = []; // leaves, or spots of dirt
    private got = 0; // leaves swept or spots cleaned
    private typed = "";
    private began = 0; // when this number's first key was pressed
    private wire = -1; // the one being pulled
    private joined = new Set<number>();
    private panel = -1;
    private level = 0; // the grill's heat, or the water poured
    private steady = 0; // seconds the grill has been just right
    private flash = 0; // above 0: good. Below: bad.
    private said = "";

    constructor() {
        this.c = this.canvas.getContext("2d")!;
        new ResizeObserver(() => this.size()).observe(this.canvas);
        for (const font of ["20px \"Carter One\"", "700 20px Sansita"]) void document.fonts.load(font, "A₱"); // a canvas doesn't ask for them by itself
        this.canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); this.canvas.setPointerCapture(e.pointerId); this.down(this.at(e)); });
        this.canvas.addEventListener("pointermove", (e) => { if (this.held) this.drag(this.at(e)); });
        for (const kind of ["pointerup", "pointercancel"] as const) this.canvas.addEventListener(kind, () => this.up());
    }

    get open(): boolean { return this.errand !== null; }

    private at(e: PointerEvent): Point {
        const r = boxOf(this.canvas), p = pointOf(e), { scale, left, top } = this.fit, full = this.canvas.clientWidth / r.width;
        return { x: ((p.x - r.left) * full - left) / scale, y: ((p.y - r.top) * full - top) / scale };
    }

    /** The drawing is 340 by 230, below the name and above the hint. What's behind it goes on to the edges. */
    private size(): void {
        const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
        if (!w || !h) return;
        const dots = Math.min(devicePixelRatio * (onPhone ? 1 : 1.2), 2), scale = Math.min(w / W, (h - 74) / H);
        this.canvas.width = Math.round(w * dots);
        this.canvas.height = Math.round(h * dots);
        this.fit = { scale, dots, left: (w - W * scale) / 2, top: 38 + (h - 74 - H * scale) / 2 };
    }

    private good(perfect = false): void { this.step = true; this.sakto = perfect; this.since = 0; }
    private bad(why: string): void { this.slip = true; this.since = 0; this.said = why; this.flash = -1; }

    /** Every frame: opens, closes and draws the game for the errand this player is busy with. */
    update(me: Kid | undefined, errands: Errand[], dt: number): void {
        const now = me?.busy ? errands.find((e) => e.id === me.job) ?? null : null;
        if (now !== this.errand) {
            this.errand = now;
            this.box.classList.toggle("on", !!now);
            this.counted = me?.hitShow ?? 0;
            this.missed = me?.missShow ?? 0;
            if (now) this.start(now);
        }
        if (!me || !now) return;
        this.since += dt;
        if (me.hitShow !== this.counted) { this.counted = me.hitShow; this.step = false; this.flash = 1; this.coins = []; this.typed = ""; }
        if (me.missShow !== this.missed) { this.missed = me.missShow; this.slip = false; }
        if (this.since > 1) this.step = this.slip = false;
        this.flash *= Math.exp(-dt * 5);
        this.run(now, dt);
        const text = this.flash < -0.05 ? this.said : this.words(now);
        if (this.how.textContent !== text) this.how.textContent = text;
        this.box.classList.toggle("bad", this.flash < -0.1);
        this.box.classList.toggle("good", this.flash > 0.1);
        this.box.classList.toggle("sakto1", this.flash > 0.1 && this.sakto);
        const part = `${Math.min(now.hits + (now.job === Job.Load ? 1 : 0), now.needs())} of ${now.needs()}`;
        if (this.part.textContent !== part) this.part.textContent = part;
        this.draw(now);
    }

    /** A fresh game. What was done before stays done. */
    private start(e: Errand): void {
        this.held = null;
        this.step = this.slip = this.sakto = this.low = false;
        this.handle = this.flash = this.level = this.steady = 0;
        this.coins = [];
        this.said = this.typed = "";
        this.wire = this.panel = -1;
        this.got = e.hits;
        this.shelf = [0, 2, 3, e.job === Job.Ihaw ? 4 : 1].sort(() => Math.random() - 0.5);
        this.bits = [];
        const last = e.stage === Stage.Last;
        this.title.textContent = !last ? e.job === Job.Suka ? `Buy ${this.goods(e)}` : TITLE[e.job]! : e.job === Job.Igib ? "Fill the drum" : e.job === Job.Ihaw ? "Fan the grill" : "Close the coop";
        setIcon(this.pic, last && e.job === Job.Ihaw ? "ihaw" : e.job === Job.Suka ? this.goods(e) : ICON[e.job]!, 28);
        this.size();
        if (e.job === Job.Walis) for (let i = e.hits; i < e.needs(); i++) this.bits.push({ x: 30 + (i % 3) * 68 + Math.random() * 22, y: i < 3 ? 40 + Math.random() * 40 : 135 + Math.random() * 55, left: 1 });
        if (e.job === Job.Hugas) for (let i = e.hits; i < e.needs(); i++) {
            const a = i * 2.1 + 0.6, x = i % 2 ? 246 : 94;
            this.bits.push({ x: x + Math.cos(a) * 34, y: 112 + Math.sin(a) * 34, left: 1 });
        }
    }

    private words(e: Errand): string {
        if (e.stage === Stage.Last) {
            if (e.job === Job.Igib) return "Hold to pour. Let go between the green lines";
            if (e.job === Job.Ihaw) return this.level > HOT ? "Too hot! Slow down" : "Swipe left and right. Keep it in the green";
            return e.hits === 0 ? "Drag the door shut" : "Now pull the latch down";
        }
        switch (e.job) {
            case Job.Igib: return "Push the handle down when the ring is green";
            case Job.Sampay: return "Drag it to the gap that matches";
            case Job.Suka: return e.hits === 0 ? `Tap the bottle that says ${this.goods(e).toUpperCase()}` : `Tap coins until you have exactly ₱${e.price}`;
            case Job.Ihaw: return "Tap the bag that says ULING";
            case Job.Walis: return "Sweep every leaf into the yellow ring";
            case Job.Hugas: return "Scrub every spot off the plates";
            case Job.Load: return "Type the number on the sign";
            case Job.Kuryente: return "Join the same color and the same shape";
            default: return "Tap when the stone is in the green";
        }
    }

    /** What to buy, by its name. */
    private goods(e: Errand): string { return e.job === Job.Ihaw ? "uling" : GOODS[e.goods]!; }
    /** Which gap the next piece of laundry belongs in: a fixed mix, so it's the same line when you come back. */
    private gap(e: Errand, i: number): number { return (i * 5 + e.id) % 6; }
    private gapX(i: number): number { return 36 + i * 53.6; }
    /** The number to type. */
    private number(e: Errand): string { return String(1000 + (e.id * 7919 + e.hits * 3571 + Round.number * 1237) % 9000); }
    /** Which wire ends up at place `i` on the right side. */
    private end(e: Errand, i: number): number { return (i * 3 + e.id + Math.floor(e.hits / 4) * 2 + 1) % 4; }
    private aim(): number { return 170 + Math.sin(performance.now() / 1000 * 2.7) * 138; }
    /** Green for a moment every beat. */
    private beat(): number { const t = performance.now() / 1000 % BEAT / BEAT; return Math.min(t, 1 - t) * BEAT; }

    // ---- What happens by itself

    private run(e: Errand, dt: number): void {
        if (e.job === Job.Walis || e.job === Job.Hugas) {
            // Two at once is perfect
            if (!this.step && this.got > e.hits) this.good(this.got - e.hits > 1);
            return;
        }
        if (e.job === Job.Kuryente && this.panel !== Math.floor(e.hits / 4)) {
            this.panel = Math.floor(e.hits / 4);
            this.joined = new Set(Array.from({ length: e.hits % 4 }, (_, i) => i));
        }
        if (e.job === Job.Igib && e.stage === Stage.Work) {
            if (!this.held) this.handle = Math.max(0, this.handle - dt * 5);
            if (this.handle < 0.25) this.low = false;
        }
        if (e.stage !== Stage.Last || this.step || this.slip) return;
        if (e.job === Job.Igib && this.held) {
            this.level += dt * 0.55;
            if (this.level > 1) { this.level = 0; this.held = null; this.bad("Spilled! Pour again"); }
        }
        if (e.job === Job.Ihaw) {
            this.level = Math.max(0, this.level - dt * 0.26);
            this.steady = this.level > COOL && this.level < HOT ? this.steady + dt : Math.max(0, this.steady - dt * 0.5);
            if (this.steady > 1.1) { this.steady = 0; this.good(); }
            if (this.level > 0.98) { this.level = 0.62; this.steady = 0; this.bad("Burnt! Fan it slower"); }
        }
    }

    // ---- The finger

    private down(p: Point): void {
        const e = this.errand;
        if (!e || this.slip) return;
        if (e.job === Job.Walis || e.job === Job.Hugas) { this.held = this.grip = p; return; }
        if (e.stage === Stage.Last && e.job === Job.Ihaw) { this.held = this.grip = p; return; }
        if (this.step) return;
        if (e.stage === Stage.Last) {
            this.held = p;
            this.grip = { x: this.handle, y: this.handle };
            return;
        }
        if (e.job === Job.Igib) {
            if (p.x < 200) { this.held = p; this.grip = { x: 0, y: this.handle }; }
        } else if (e.job === Job.Sampay) {
            if (p.y > 125) this.held = p;
        } else if (e.job === Job.Ihaw || e.job === Job.Suka && e.hits === 0) {
            const pick = this.shelf[Math.floor((p.x - 10) / 80)];
            if (pick === undefined) return;
            if (pick === (e.job === Job.Ihaw ? 4 : e.goods)) this.good(); else this.bad(`That's ${SHELF[pick]![0].toLowerCase()}, not ${this.goods(e)}!`);
        } else if (e.job === Job.Suka) {
            const i = [62, 170, 278].findIndex((x) => Math.hypot(p.x - x, p.y - 166) < 46);
            if (i < 0) return;
            this.coins.push([10, 5, 1][i]!);
            sounds.coin();
            const sum = this.coins.reduce((a, b) => a + b, 0);
            if (sum === e.price) this.good();
            else if (sum > e.price) { this.coins = []; this.bad("Too much! Try again"); }
        } else if (e.job === Job.Load) {
            const col = Math.floor((p.x - 179) / 51), row = Math.floor((p.y - 7) / 54);
            if (col < 0 || col > 2 || row < 0 || row > 3 || (row === 3 && col !== 1)) return;
            const key = row === 3 ? "0" : String(row * 3 + col + 1), want = this.number(e);
            if (this.typed === "") this.began = performance.now();
            if (want[this.typed.length] !== key) { this.typed = ""; this.bad("Wrong number! Start it again"); return; }
            this.typed += key;
            sounds.coin();
            if (this.typed === want) this.good(performance.now() - this.began < 1300);
        } else if (e.job === Job.Kuryente) {
            const i = Math.round((p.y - 40) / 50);
            if (p.x < 125 && i >= 0 && i < 4 && !this.joined.has(i)) { this.held = p; this.wire = i; }
        } else {
            const off = Math.abs(this.aim() - 170);
            if (off < 34) this.good(off < 9); else this.bad("Clang! It hit the roof");
        }
    }

    private drag(p: Point): void {
        const e = this.errand, from = this.held;
        if (!e || !from) return;
        if (e.job === Job.Walis || e.job === Job.Hugas) {
            const dx = p.x - from.x, dy = p.y - from.y, long = Math.hypot(dx, dy);
            for (const b of this.bits) {
                if (b.left <= 0 || Math.hypot(b.x - p.x, b.y - p.y) > 32) continue;
                if (e.job === Job.Hugas) b.left -= long / 170;
                else {
                    // The broom slides over them a little, so it takes a few strokes
                    b.x = Math.max(16, Math.min(W - 16, b.x + dx * 0.8));
                    b.y = Math.max(14, Math.min(H - 14, b.y + dy * 0.8));
                    if (Math.hypot(b.x - RING.x, b.y - RING.y) < RING.r - 6) b.left = 0;
                }
                if (b.left <= 0) this.got++;
            }
            this.held = p;
            return;
        }
        if (e.stage === Stage.Last) {
            if (e.job === Job.Ihaw) { this.level = Math.min(1, this.level + Math.abs(p.x - from.x) / 900); this.held = p; }
            else if (e.job === Job.Manok && !this.step) {
                const pulled = e.hits === 0 ? p.x - from.x : p.y - from.y;
                this.handle = Math.max(0, Math.min(1, this.grip.x + pulled / (e.hits === 0 ? 130 : 70)));
                if (this.handle > 0.97) { this.handle = 0; this.held = null; this.good(); }
            }
            return;
        }
        if (e.job === Job.Sampay || e.job === Job.Kuryente) { this.held = p; return; }
        if (e.job !== Job.Igib) return;
        this.handle = Math.max(0, Math.min(1, this.grip.y + (p.y - from.y) / 75));
        if (this.handle > 0.85 && !this.low) { this.low = true; this.good(this.beat() < 0.1); }
        if (this.handle < 0.25) this.low = false;
    }

    private up(): void {
        const e = this.errand, p = this.held;
        this.held = null;
        if (!e || !p || this.step || this.slip) return;
        if (e.stage === Stage.Last) {
            if (e.job !== Job.Igib || this.level < 0.68) return;
            if (this.level > 0.9) this.bad("Too much! Pour again");
            else this.good(Math.abs(this.level - 0.79) < 0.035);
            this.level = 0;
        } else if (e.job === Job.Sampay && p.y <= 125) {
            const near = Math.round((p.x - 36) / 53.6);
            if (near === this.gap(e, e.hits)) this.good(Math.abs(p.x - this.gapX(near)) < 4);
            else this.bad("Wrong gap! Match the color");
        } else if (e.job === Job.Kuryente && p.x > 230) {
            const i = Math.round((p.y - 40) / 50);
            if (i < 0 || i > 3) return;
            if (this.end(e, i) === this.wire) { this.joined.add(this.wire); this.good(); }
            else this.bad("Bzzt! Wrong color");
        }
    }

    // ---- Drawing. The same dark line around everything, flat colors, and yellow with an arrow where the finger goes

    /** A shape written like in an SVG. */
    private path(d: string, color: string, width = 2.8, line = INK): void {
        let p = this.paths.get(d);
        if (!p) this.paths.set(d, p = new Path2D(d));
        const c = this.c;
        if (color) { c.fillStyle = color; c.fill(p); }
        if (width) { c.strokeStyle = line; c.lineWidth = width; c.lineJoin = c.lineCap = "round"; c.stroke(p); }
    }
    private rect(x: number, y: number, w: number, h: number, color: string, r = 4, width = 2.8): void { const c = this.c; c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); if (width) { c.strokeStyle = INK; c.lineWidth = width; c.stroke(); } }
    private disc(x: number, y: number, r: number, color: string, width = 2.8, line = INK): void { const c = this.c; c.beginPath(); c.arc(x, y, r, 0, 7); if (color) { c.fillStyle = color; c.fill(); } if (width) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); } }
    private line(points: number[], color: string, width: number, edge = true): void {
        const c = this.c;
        c.lineCap = c.lineJoin = "round"; c.beginPath();
        for (let i = 0; i < points.length; i += 2) if (i) c.lineTo(points[i]!, points[i + 1]!); else c.moveTo(points[i]!, points[i + 1]!);
        if (edge) { c.strokeStyle = INK; c.lineWidth = width + 5; c.stroke(); }
        c.strokeStyle = color; c.lineWidth = width; c.stroke();
    }
    private text(words: string, x: number, y: number, size: number, color: string): void {
        this.c.fillStyle = color;
        this.c.font = `${size}px "Carter One", Sansita, sans-serif`; // Sansita has the peso sign
        this.c.textAlign = "center";
        this.c.fillText(words, x, y);
    }
    private place(x: number, y: number, turn: number, draw: () => void): void { const c = this.c; c.save(); c.translate(x, y); c.rotate(turn); draw(); c.restore(); }
    /** Put your finger here, and pull this way: 0 down, then a quarter turn each. */
    private hold(x: number, y: number, turn: number | null, now: number, r = 19): void {
        const c = this.c, big = r + (this.held ? 2 : 0);
        if (!this.held) { c.setLineDash([7, 6]); this.disc(x, y, r + 7 + Math.sin(now * 6) * 1.5, "", 2.5, "#fff6e2"); c.setLineDash([]); }
        this.disc(x, y, big, "#ffc928", 3);
        if (turn !== null) this.place(x, y, turn, () => this.path("M-4-10h8v9h7L0 11-11-1h7z", INK, 0));
    }

    // What is behind
    private wall(color = "#8fae98", gaps = "#7a9a86"): void { this.c.fillStyle = color; this.c.fillRect(-300, -200, 940, 630); this.path(BRICKS, "", 2.5, gaps); }
    private ground(y = 196, color = "#b79a72"): void { this.c.fillStyle = color; this.c.fillRect(-300, y, 940, 300); this.path(`M-300 ${y}h940`, "", 2.8); }
    private planks(color: string): void { this.c.fillStyle = color; this.c.fillRect(-300, -200, 940, 630); this.path(PLANKS, "", 3, "#2a103848"); }
    private sky(): void { const c = this.c, g = c.createLinearGradient(0, -40, 0, 270); g.addColorStop(0, "#8f7fb8"); g.addColorStop(0.55, "#e79a86"); g.addColorStop(1, "#ffc98a"); c.fillStyle = g; c.fillRect(-300, -200, 940, 630); }

    private draw(e: Errand): void {
        const now = performance.now() / 1000, { scale, left, top, dots } = this.fit;
        this.c.setTransform(scale * dots, 0, 0, scale * dots, left * dots, top * dots);
        if (e.stage === Stage.Last) {
            if (e.job === Job.Igib) this.drum(now); else if (e.job === Job.Ihaw) this.grill(e, now); else this.coop(e, now);
            return;
        }
        switch (e.job) {
            case Job.Igib: this.pump(e, now); break;
            case Job.Sampay: this.laundry(e, now); break;
            case Job.Walis: this.leaves(now); break;
            case Job.Hugas: this.plates(); break;
            case Job.Load: this.keys(e); break;
            case Job.Kuryente: this.wires(e, now); break;
            case Job.Tsinelas: this.roof(e); break;
            default: if (e.job === Job.Ihaw || e.hits === 0) this.shop(e); else this.pay(e);
        }
    }

    private pump(e: Errand, now: number): void {
        const c = this.c, beat = this.beat(), green = beat < 0.1;
        this.wall(); this.ground();
        // The beat: the ring closes on the spot where the handle should be
        this.disc(62, 127, 26 + beat * 46, "", green ? 7 : 3.5, green ? "#5fd35a" : "#fff6e2c0");
        this.rect(172, 72, 38, 130, "#2c7d62", 5); this.path("M178 78h6v118h-6z", "#ffffff40", 0);
        this.rect(162, 58, 58, 20, "#1d5c49", 5); this.path("M208 92h44v26h-16v-9h-28z", "#2c7d62"); this.rect(158, 196, 66, 12, "#1d5c49");
        // The handle turns around the top of the pump
        const a = -0.5 + this.handle * 0.95, x = 168 - Math.cos(a) * 118, y = 76 + Math.sin(a) * 118;
        this.line([180, 72, x, y], "#e2341d", 11);
        this.hold(x, y, this.low ? Math.PI : 0, now);
        if (this.flash > 0.08) { c.fillStyle = "#9fe3ff"; c.fillRect(239, 119, 9, 70); }
        this.path("M206 148h74l-10 62h-54z", "#3b86c4"); this.path("M212 154h62l-8 50h-46z", "#123a58", 1.5);
        const full = Math.min(1, e.hits / e.needs());
        c.save(); c.clip(new Path2D("M213 155h60l-8 48h-44z")); c.fillStyle = "#7fd2f5"; c.fillRect(205, 203 - 46 * full + Math.sin(now * 8) * 1.2, 80, 70); c.restore();
        this.path("M209 150q34-52 68 0", "", 2.5, "#d6dde0");
    }

    private drum(now: number): void {
        const c = this.c, top = 60, tall = 150;
        this.wall(); this.ground(206);
        this.rect(128, 54, 124, 162, "#2f6fae", 8); this.rect(137, top, 106, tall, "#123a58", 4, 2);
        c.fillStyle = "#7fd2f5"; c.fillRect(138, top + tall * (1 - this.level) + Math.sin(now * 9) * 1.5, 104, tall * this.level - 1);
        c.fillStyle = "#5fd35a60"; c.fillRect(128, top + tall * 0.1, 124, tall * 0.22);
        this.path("M120 75h140M120 108h140", "", 4, "#5fd35a");
        this.text("DITO", 190, 97, 15, "#fff6e2");
        const pouring = !!this.held && !this.step && !this.slip;
        if (pouring) { c.fillStyle = "#9fe3ff"; c.fillRect(157, 34, 12, top + tall * (1 - this.level) - 34); }
        this.place(116, 34, pouring ? 1.1 : 0.1, () => { this.path("M-32-26h64l-9 52h-46z", "#3b86c4"); this.path("M-29-23h58l-2 8h-54z", "#9fe3ff", 0); });
        this.hold(66, 92, 0, now);
    }

    private grill(e: Errand, now: number): void {
        const c = this.c, x = 20, w = 300;
        this.wall("#d8a07a", "#c48c68"); this.ground(188, "#9a7f6a");
        this.line([82, 150, 74, 190], "#5b5262", 6); this.line([212, 150, 220, 190], "#5b5262", 6); this.rect(62, 104, 170, 44, "#5b5262", 6);
        c.globalAlpha = 0.35 + this.level * 0.65; this.rect(68, 98, 158, 12, "#ff7a2a", 0, 0); c.globalAlpha = 1;
        for (let i = 0; i < 4; i++) { this.line([84 + i * 42, 62, 84 + i * 42, 120], "#d8b07a", 3); this.rect(73 + i * 42, 68, 22, 32, e.hits > i * 3.5 ? "#8a3f20" : "#e08a6a", 7); }
        for (let i = 0; i < 5; i++) { const t = (now * 0.5 + i / 5) % 1; c.globalAlpha = (1 - t) * this.level * 0.6; this.disc(90 + i * 28 + Math.sin(now * 2 + i) * 8, 62 - t * 60, 8 + t * 12, "#fff6e2", 0); }
        c.globalAlpha = 1;
        // Too cold, right, too hot
        this.rect(x, 196, w, 20, "#4a86ad", 4, 0); this.rect(x + w * COOL, 196, w * (HOT - COOL), 20, "#5fd35a", 0, 0); this.rect(x + w * HOT, 196, w * (1 - HOT), 20, "#e2341d", 4, 0);
        this.rect(x, 196, w, 20, "#0000");
        this.text("LAMIG", 62, 211, 12, "#fff6e2"); this.text("TAMA", 212, 211, 12, INK); this.text("SUNOG", 288, 211, 12, "#fff6e2");
        const at = x + w * this.level;
        this.path(`M${at - 9} 186h18l-9 13z`, "#ffc928"); this.rect(at - 4, 196, 8, 20, "#fff6e2", 2, 2);
        // The fan follows the finger
        const fx = Math.max(40, Math.min(300, this.held?.x ?? 272));
        this.place(fx, 112, this.held ? Math.sin(fx / 14) * 0.25 : 0.2 + Math.sin(now * 4) * 0.1, () => { this.line([0, 14, 0, 56], "#a8683a", 7); this.path("M0 24-36-20Q0-52 36-20z", "#f0cf7a"); this.path("M0 22-24-26M0 22-9-34M0 22 9-34M0 22 24-26", "", 2.5, "#b98d3a"); });
        if (this.steady > 0) { c.strokeStyle = "#5fd35a"; c.lineWidth = 6; c.beginPath(); c.arc(306, 30, 17, -1.57, -1.57 + this.steady / 1.1 * 6.28); c.stroke(); }
    }

    private coop(e: Errand, now: number): void {
        this.wall(); this.ground();
        this.rect(138, 44, 176, 156, "#a8683a", 3); this.path("M120 48 140 20h172l20 28z", "#c9463a"); this.path("M150 22l-10 25M178 22l-6 25M206 22l-2 25M234 22l2 25M262 22l6 25M290 22l10 25", "", 2.5, "#2a172080");
        this.rect(170, 68, 116, 132, "#3c2430", 2);
        // Who's inside
        this.place(0, Math.abs(Math.sin(now * 5)) * -5, 0, () => {
            this.path("M206 146c-6 26 8 44 28 44s34-16 31-37l9-5-8-5c0-14-8-20-17-20-11 0-14 8-17 19-8 9-15 10-26 4z", "#fff6e2"); this.path("M240 122c-3-11 5-11 9-5 3-6 11-4 9 6z", "#e2341d", 2);
            this.path("M266 140l12 5-12 6z", "#f08a2c", 2); this.disc(254, 138, 3.5, INK, 0); this.path("M222 166q12 10 22 0", "", 2.5);
        });
        const shut = e.hits > 0 ? 1 : this.handle, dx = 40 + shut * 128;
        this.rect(dx, 68, 118, 132, "#c98b54", 2);
        for (let i = 1; i < 4; i++) this.line([dx + i * 29.5, 74, dx + i * 29.5, 194], "#2a172080", 3, false);
        this.line([dx + 10, 190, dx + 108, 78], "#a8683a", 6);
        if (e.hits === 0) this.hold(dx + 59, 134, -Math.PI / 2, now);
        else { const y = 92 + this.handle * 70; this.rect(272, 72, 24, 120, "#5b5262", 5); this.rect(256, y - 7, 56, 14, "#8d8794"); this.hold(284, y, 0, now, 16); }
    }

    private cloth(kind: number, x: number, y: number, color: string, line = INK, width = 2.8): void {
        this.place(x, y, 0, () => {
            this.path(kind % 3 === 0 ? "M-12 0h24l13 15-9 8-4-4v29h-24v-29l-4 4-9-8z" : kind % 3 === 1 ? "M-15 0h30l5 42h-15l-5-24-5 24h-15z" : "M-18 0h36v52h-36z", color, width, line);
            if (kind % 3 === 2 && line === INK) this.path("M-16 41h32", "", 4, "#fff6e2");
        });
    }

    private laundry(e: Errand, now: number): void {
        const c = this.c, next = this.gap(e, e.hits);
        this.sky(); this.path("M-300 300V170l80-14 100-10 40-2 80-10 60 14 50-20 80 18 60-14 50 14 90-18 110 20 140-6v158z", "#6a4b72", 0);
        for (const [w, color] of [[5, INK], [2, "#fff6e2"]] as const) this.path("M-300-10Q-100 20 0 26q170 22 340 0q80-10 300-46", "", w, color);
        for (let i = 0; i < 6; i++) {
            const slot = this.gap(e, i), x = this.gapX(slot), hung = i < e.hits, y = (slot === 0 || slot === 5 ? 33 : 37) + (hung ? Math.sin(now * 2 + slot) * 1.5 : 0);
            if (hung) { this.cloth(i, x, y, CLOTHES[i]!); for (const side of [-9, 9]) this.rect(x + side - 3, y - 8, 6, 15, "#ffc928", 2, 1.8); continue; }
            c.setLineDash([6, 5]);
            c.globalAlpha = slot === next ? 0.8 + Math.sin(now * 6) * 0.2 : 0.55;
            this.cloth(i, x, y, slot === next ? "#ffc92844" : "#0000", slot === next ? "#ffc928" : "#fff6e2", slot === next ? 4 : 2.4);
            c.globalAlpha = 1;
            c.setLineDash([]);
        }
        this.path("M104 184h132l-12 42h-108z", "#e07a9a"); for (let i = 0; i < 5; i++) this.path(`M${122 + i * 22} 196h8v22h-8z`, "#2a103840", 0); this.rect(98, 174, 144, 15, "#c45c80", 6);
        if (e.hits < 6 && !this.step) {
            const p = this.held ?? { x: W / 2, y: 146 + Math.sin(now * 5) * 3 };
            this.cloth(e.hits, p.x, p.y - 26, CLOTHES[e.hits]!);
            if (!this.held) this.hold(p.x, p.y, Math.PI, now, 11);
        }
    }

    private shop(e: Errand): void {
        this.planks("#8a5a3a"); this.rect(-300, 20, 940, 8, "#a8683a", 0);
        this.shelf.forEach((kind, i) => {
            const x = 50 + i * 80, [name, color, cap] = SHELF[kind]!;
            this.place(x, 0, 0, () => {
                if (kind === 4) { this.path("M-28 74h56l5 106h-66z", color); this.path("M-22 76c-6-12-2-22 6-22l16 8 16-8c8 0 12 10 6 22z", "#5b5262"); }
                else { this.path("M-9 46h18v26q17 6 17 26v82h-52V98q0-20 17-26z", color); this.path("M-20 100h6v72h-6z", "#ffffff55", 0); this.rect(-11, 36, 22, 14, cap, 3); }
                this.rect(-32, 112, 64, 34, "#fff6e2", 2, 2); this.text(name, 0, 134, name.length > 5 ? 12.5 : 16, INK);
            });
        });
        this.rect(-300, 180, 940, 16, "#a8683a", 0);
        this.text(`“Pabili po ng ${this.goods(e)}!”`, W / 2, 217, 16, "#fff6e2");
    }

    private pay(e: Errand): void {
        const sum = this.coins.reduce((a, b) => a + b, 0), price = e.price;
        this.planks("#1c7a74"); this.rect(28, 14, 284, 88, "#fff6e2"); this.path("M34 20h272v76h-272z", "", 2, "#1c7a74");
        this.text(`${this.goods(e).toUpperCase()} ₱${price}`, 104, 52, e.goods === 3 ? 18 : 22, "#e2341d"); this.text(`₱${sum} na`, 238, 52, 22, "#1c7a74");
        this.text(`+ ₱${price - sum}`, 104, 82, 18, INK);
        this.coins.forEach((v, i) => this.coin(238 + (i - (this.coins.length - 1) / 2) * Math.min(27, 118 / this.coins.length), 76, 12, v));
        [10, 5, 1].forEach((v, i) => this.coin(62 + i * 108, 166, 42, v));
    }

    private leaves(now: number): void {
        const c = this.c;
        c.fillStyle = "#c2a883"; c.fillRect(-300, -200, 940, 630);
        this.path("M-300 74h420M190 74h450M96-80v154M250 74v156M40 74v90M-300 164h550M130 164v136M-120 74v90M430-80v154", "", 3, "#a48b68");
        c.fillStyle = "#ffc92833"; c.beginPath(); c.arc(RING.x, RING.y, RING.r, 0, 7); c.fill();
        this.disc(RING.x, RING.y, RING.r + Math.sin(now * 5) * 1.5, "", 8); c.setLineDash([14, 9]); this.disc(RING.x, RING.y, RING.r + Math.sin(now * 5) * 1.5, "", 4.5, "#ffc928"); c.setLineDash([]);
        for (let i = 0; i < this.got; i++) this.leaf(RING.x + Math.cos(i * 2.4) * 20, RING.y + Math.sin(i * 2.4) * 20, i);
        this.bits.forEach((b, i) => { if (b.left > 0) this.leaf(b.x, b.y, i); });
        const p = this.held ?? { x: 30, y: 116 + Math.sin(now * 4) * 5 };
        this.place(p.x, p.y - 18, -0.55, () => { this.line([0, -14, 0, -140], "#a8683a", 7); this.path("M-13-14h26l12 46q-25 10-50 0z", "#f0cf5a"); this.path("M-7 2l-7 30M0 2v33M7 2l7 30", "", 3, "#b98d3a"); this.rect(-15, -18, 30, 12, "#e2341d", 3, 2); });
    }

    private leaf(x: number, y: number, i: number): void {
        this.place(x, y, i * 1.3, () => { this.path("M-17 0Q0-17 17 0 0 17-17 0z", ["#d8703a", "#b9482c", "#e0a43c", "#8a9a3c"][i % 4]!); this.path("M-22 0H11", "", 2); });
    }

    private plates(): void {
        const c = this.c;
        c.fillStyle = "#6fb0b8"; c.fillRect(-300, -200, 940, 630); this.path(TILES, "", 3, "#5d9ca6");
        for (const x of [94, 246]) { this.disc(x, 112, 78, "#fff6e2"); this.disc(x, 112, 68, "", 4, "#4aa6dc"); this.disc(x, 112, 50, "", 3, "#d9cfba"); }
        for (const b of this.bits) if (b.left > 0) {
            c.globalAlpha = 0.25 + b.left * 0.75;
            this.place(b.x, b.y, 0, () => this.path("M-15-3c2-14 14-15 19-9 12-3 16 8 9 14 3 11-10 15-15 9-10 5-18-5-13-14z", "#8a4f24", 2));
            c.globalAlpha = 1;
        }
        const p = this.held ?? { x: 170, y: 200 };
        for (let i = 0; i < 5; i++) if (this.held) this.disc(p.x + Math.cos(i * 1.3 + p.x / 9) * 32, p.y + Math.sin(i * 1.3 + p.y / 9) * 26, 5 + i % 3 * 2, "#ffffffd9", 1.5);
        this.place(p.x, p.y, -0.24, () => { this.rect(-31, -20, 62, 40, "#ffc928", 6); this.rect(-31, -20, 62, 14, "#4f9d4a", 5); });
    }

    private keys(e: Errand): void {
        const want = this.number(e);
        this.planks("#c9b48a");
        this.rect(10, 14, 158, 122, "#fff6e2", 2); this.path("M11.500 15.500h155v34h-155z", "#e2341d", 0); this.text("LOAD DITO", 89, 40, 23, "#fff6e2");
        [...want].forEach((n, i) => { this.text(n, 38 + i * 34, 98, 42, i < this.typed.length ? "#4f9d4a" : INK); if (i === this.typed.length) this.path(`M${27 + i * 34} 107h22`, "", 6, "#ffc928"); });
        this.text(`${Math.min(e.hits + 1, e.needs())} of ${e.needs()}`, 89, 128, 14, "#8a5a3a");
        this.rect(22, 154, 136, 58, "#1c3a34", 6); this.text(`${this.typed}${this.typed.length < 4 ? "_" : ""}`, 90, 194, 34, "#a6f08a");
        for (let i = 0; i < 10; i++) {
            const n = (i + 1) % 10, x = 182 + (i === 9 ? 1 : i % 3) * 51, y = 10 + Math.floor(i / 3) * 54;
            this.rect(x, y, 46, 48, "#fff6e2", 7); this.path(`M${x + 3} ${y + 41}h40v5h-40z`, "#2a103833", 0); this.text(String(n), x + 23, y + 35, 28, INK);
        }
    }

    private wires(e: Errand, now: number): void {
        const c = this.c, curve = (y0: number, x: number, y: number, color: string) => { for (const [w, k] of [[16, INK], [11, color]] as const) { c.strokeStyle = k; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(46, y0); c.bezierCurveTo(46 + (x - 46) / 2, y0, 46 + (x - 46) / 2, y, x, y); c.stroke(); } };
        c.fillStyle = "#8d8794"; c.fillRect(-300, -200, 940, 630); this.rect(8, 10, 44, 210, "#4b444e", 5); this.rect(288, 10, 44, 210, "#4b444e", 5);
        const mark = (x: number, y: number, kind: number) => this.place(x, y, 0, () => { c.fillStyle = WIRE[kind]!; c.fill(SHAPE[kind]!); c.strokeStyle = "#fff6e2"; c.lineWidth = 2; c.stroke(SHAPE[kind]!); });
        for (let i = 0; i < 4; i++) {
            const y = 40 + i * 50, end = this.end(e, i);
            this.line([294, y, 260, y], WIRE[end]!, 11);
            if (this.joined.has(end)) curve(40 + end * 50, 262, y, WIRE[end]!); else this.disc(256, y, 8, "#e0b04c", 2);
            mark(311, y, end); mark(29, y, i);
        }
        for (let i = 0; i < 4; i++) {
            if (this.joined.has(i)) continue;
            const mine = this.held && this.wire === i, pulled = mine ? this.held! : { x: 84, y: 40 + i * 50 };
            curve(40 + i * 50, pulled.x, pulled.y, WIRE[i]!); this.disc(pulled.x + 5, pulled.y, 9 + (this.held ? 0 : Math.sin(now * 6 + i) * 1.5), "#e0b04c", 2);
        }
        if (this.flash < -0.3) for (let i = 0; i < 7; i++) this.line([285, 115, 285 + Math.cos(i * 0.9 + now * 30) * 50, 115 + Math.sin(i * 0.9 + now * 30) * 50], "#fff6a0", 3, false);
    }

    private roof(e: Errand): void {
        const shake = this.flash > 0.1 ? Math.sin(performance.now() / 20) * 4 : 0;
        this.sky(); this.path("M-300 164h940v300h-940z", "#b79a72"); this.rect(66, 112, 208, 52, "#e6d2a6", 0); this.rect(146, 130, 48, 34, "#5b7a8a", 0);
        this.path("M40 118 84 58h172l44 60z", "#b0644a"); this.path("M62 116l24-56M89 116l17-56M116 116l12-56M143 116l6-56M170 116V60M197 116l-6-56M224 116l-12-56M251 116l-17-56M278 116l-24-56", "", 3, "#7d4232");
        // It slides nearer to the edge with every hit
        this.place(204 + shake, 76 + e.hits / e.needs() * 36, 0.3 + shake * 0.03, () => { this.path("M-36 2c0-14 24-16 42-13 20 2 32 6 30 15s-24 11-42 10c-18 0-30-3-30-12z", "#4aa6dc"); this.path(STRAP, "", 9); this.path(STRAP, "", 4, "#ffc928"); });
        if (Math.abs(this.flash) > 0.15) this.disc(180 - this.flash * 20, 50 - Math.abs(this.flash) * 10, 9, "#8d8794");
        this.rect(26, 184, 288, 30, "#c9543a", 4, 0); this.rect(136, 184, 68, 30, "#5fd35a", 0, 0); this.rect(160, 184, 20, 30, "#d8ffb0", 0, 0); this.rect(26, 184, 288, 30, "#0000");
        this.disc(this.aim(), 199, 17, "#fff6e2"); this.disc(this.aim(), 199, 9, "#8d8794", 2);
    }

    private coin(x: number, y: number, r: number, value: number): void {
        this.disc(x, y, r, value === 10 ? "#c98b34" : "#9aa3aa"); this.disc(x, y, r * 0.76, value === 10 ? "#f2dfa4" : "#e6ebee", r > 20 ? 2 : 1.2);
        this.text(`₱${value}`, x, y + r * 0.26, r * 0.72, INK);
    }
}
