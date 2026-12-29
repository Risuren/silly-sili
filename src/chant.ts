// The song at the start. The match has already drawn the Taya; this counts the others out, so that they are left.
import * as THREE from "three";
import { address, icon } from "./icons.js";
import { Role, type Kid } from "./kid.js";
import { faceImage, lookOf } from "./looks.js";
import { nameOf, TEAM } from "./names.js";
import { Phase, Round } from "./round.js";
import { sounds } from "./sound.js";
import { Street } from "./street.js";
import { CARD_TIME, LEAD_TIME, PICK_TIME, TICK_TIME } from "./tuning.js";

// The words, a syllable for each tick of the finger. Each line picks one kid (two at once in a big group).
const LINES = [[["SI", "LI"], ["SI", "LI"], ["MA", "ANG", "HANG"]], [["TU", "BIG"], ["TU", "BIG"], ["MA", "LA", "MIG"]]];
const LINE = 7; // syllables in a line

/** The whole count, worked out before it starts: which kids each tick points at, and who is safe after it. */
interface Tick { at: number[]; safe: number[]; start: number; rest: number }

/** How many kids are picked after each of the lines. Never on the first line if there are too few to pick. */
function picks(kids: number): number[] {
    if (kids <= 1) return [0, 1];
    if (kids === 2) return [1, 1];
    if (kids === 3) return [0, 1, 1, 1];
    return [0, 1, 2, 3].map((line) => 1 + (kids - 4 > line ? 1 : 0));
}

/**
 * A true count: one kid a tick, round and round, and who is safe steps out. It looks for the place to start from which
 * exactly the Tayas are left. In a big group a second finger points along, and it may stand closer or further. Where it
 * begins is luck too (`seed`), or one could learn to read it.
 */
export function count(n: number, tayas: number[], seed = 1): Tick[] {
    const luck = lucky(seed), starts = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(luck() * (i + 1)); [starts[i], starts[j]] = [starts[j]!, starts[i]!]; }
    let lines = picks(n - tayas.length);
    const go = (line: number, ring: number[], from: number): { at: number[]; safe: number[] }[] | null => {
        if (line === lines.length) return [];
        const want = lines[line]!, m = ring.length;
        const gaps = want < 2 ? [0] : Array.from({ length: m - 1 }, (_, i) => i + 1).sort((a, b) => Math.abs(a - m / 2) - Math.abs(b - m / 2));
        for (const gap of gaps) {
            const ticks = Array.from({ length: LINE }, (_, i) => ({ at: (want < 2 ? [0] : [0, gap]).map((g) => ring[(from + i + g) % m]!), safe: [] as number[] }));
            const end = ticks[LINE - 1]!;
            if (want > 0) {
                if (end.at.some((k) => tayas.includes(k))) continue;
                end.safe = end.at;
            }
            const left = ring.filter((k) => !end.safe.includes(k));
            // The next line starts with the next one who is still in the ring
            let next = (from + LINE) % m;
            while (end.safe.includes(ring[next]!)) next = (next + 1) % m;
            const rest = go(line + 1, left, left.indexOf(ring[next]!));
            if (rest) return [...ticks, ...rest];
        }
        return null;
    };
    const all = Array.from({ length: n }, (_, i) => i);
    let found: { at: number[]; safe: number[] }[] | null = null;
    // The Tayas may stand so that no start works: then the lines share out the kids another way
    for (let share = 0; share < lines.length && !found; share++) {
        for (const from of starts) if (!found) found = go(0, all, from);
        lines = [...lines.slice(1), lines[0]!];
    }
    // Still none, as with 2 Tayas in 6 or 3 in 8: any way to share them out, a line that picks nobody too
    const shares = (left: number, most: number): number[][] => most === 0 ? (left ? [] : [[]]) : [1, 2, 0].filter((n) => n <= left).flatMap((n) => shares(left - n, most - 1).map((rest) => [n, ...rest]));
    if (!found) for (const other of shares(n - tayas.length, lines.length)) {
        lines = other;
        for (const from of starts) if (!found) found = go(0, all, from);
        if (found) break;
    }
    let start = 0;
    return (found ?? []).map((t) => {
        const tick = { ...t, start, rest: TICK_TIME + (t.safe.length ? PICK_TIME : 0) };
        start += tick.rest;
        return tick;
    });
}

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** The pointing hand, as a picture: from above and far away that reads better than a small body. The finger points up. */
function picture(): THREE.Texture {
    const canvas = document.createElement("canvas"), texture = new THREE.CanvasTexture(canvas), image = new Image();
    canvas.width = canvas.height = 256;
    texture.colorSpace = THREE.SRGBColorSpace;
    image.onload = () => { canvas.getContext("2d")!.drawImage(image, 0, 0, 256, 256); texture.needsUpdate = true; };
    image.src = address("point");
    return texture;
}
const HAND = 1.25, LEANS = [0.3, -0.3, 0, 0.65, -0.65, 1, -1, 1.35, -1.35]; // how big it is, and how far it may lean from the straight way out

/** Always the same for the same number, so every screen shows the same count. */
function lucky(seed: number): () => number {
    return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Chant {
    /** The seats that are safe already. Their names turn blue. */
    readonly safe = new Set<number>();
    private readonly hands: { hand: THREE.Sprite; spot: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; shown: number }[];
    private ticks: Tick[] = [];
    private ring: Kid[] = [];
    private now = -1;
    private sung = -1; // the line the voices are singing
    private readonly out = new Map<THREE.Object3D, number>(); // how far each safe kid has stepped back
    private card = false;
    private before = Infinity;
    private ready = false; // the clock the page sees glides from the old number to the new one: wait for it
    private readonly words = $("#words"); private readonly role = $("#role");

    constructor(scene: THREE.Scene) {
        const map = picture();
        const circle = new THREE.RingGeometry(0.55, 0.85, 32).rotateX(-Math.PI / 2);
        this.hands = [0, 1, 2].map(() => { // the third only for a third Taya, at the end
            const hand = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false })), spot = new THREE.Mesh(circle, new THREE.MeshBasicMaterial({ color: "#ffe03c", transparent: true, opacity: 0.9, depthWrite: false }));
            hand.renderOrder = 5; // over the wires
            hand.visible = spot.visible = false;
            scene.add(hand, spot);
            return { hand, spot, shown: 0 };
        });
    }

    private end(): void {
        for (const h of this.hands) h.hand.visible = h.spot.visible = false;
        for (const model of this.out.keys()) for (const part of model.children) part.position.z = 0;
        this.out.clear();
        this.safe.clear();
        this.ticks = [];
        this.now = this.sung = -1;
        if (this.card) { this.card = false; this.role.className = ""; }
    }

    /** Every frame. While the song is on it also holds the camera, and says true. */
    update(kids: Kid[], me: Kid | undefined, model: (k: Kid) => THREE.Object3D | null | undefined, camera: THREE.PerspectiveCamera, base: number, dt: number): boolean {
        if (Round.phase !== Phase.Chant) { this.ready = false; this.before = Infinity; }
        else {
            // While it glides it goes up; the real one only goes down
            if (this.before < Infinity && Round.clock <= this.before && (Round.clock > CARD_TIME + 1 || kids.some((k) => k.role === Role.Taya))) this.ready = true;
            this.before = Round.clock;
        }
        if (!me || Round.phase !== Phase.Chant) { if (this.ticks.length) this.end(); return false; }
        const c = Street.ring;
        const taya = (k: Kid) => k.picked || k.role === Role.Taya;
        if (!this.ticks.length) {
            this.ring = kids.filter((k) => k.playing).sort((a, b) => Math.atan2(a.position.x - c.x, a.position.z - c.z) - Math.atan2(b.position.x - c.x, b.position.z - c.z));
            this.ticks = count(this.ring.length, this.ring.map((k, i) => taya(k) ? i : -1).filter((i) => i >= 0), Street.sign + Round.number);
        }
        const n = this.ring.length, last = this.ticks.at(-1), gone = this.ready ? Round.song + CARD_TIME - Round.clock : -LEAD_TIME;
        // From above, a little to the south. Further away on a phone held upright, which sees less to the sides.
        const back = Math.max(1, 1.15 / camera.aspect), wide = 0.75 + n * 0.05;
        camera.fov = base;
        camera.updateProjectionMatrix();
        camera.position.set(c.x, 6.6 * back * wide, c.z + 5.6 * wide);
        camera.lookAt(c.x, 0.5, c.z);
        camera.updateMatrix();
        // A breath before the first word: the line is there to read, and nobody points yet
        if (gone < 0) {
            if (this.now !== -2) { this.now = -2; this.write(-2); }
            return true;
        }
        const over = !last || gone >= last.start + last.rest; // only the Taya is left
        let i = this.now < 0 ? 0 : Math.min(this.now, this.ticks.length - 1);
        while (i < this.ticks.length - 1 && gone >= this.ticks[i + 1]!.start) i++;
        const tick = this.ticks[i];
        const mark = over ? this.ticks.length : i;
        if (mark !== this.now) {
            // A slow machine or a late guest may skip some: who is safe is counted from the start
            this.now = mark;
            for (const t of this.ticks.slice(0, over ? undefined : i + 1)) for (const k of t.safe) this.safe.add(this.ring[k]!.seat);
            if (over) sounds.siliAll(); else if (tick!.safe.length) sounds.safe(); else if (this.sung !== Math.floor(i / LINE)) sounds.clap(i % LINE === 0); // the song has its own claps
            // The voices sing a whole line at once. Somebody who comes late hears the rest of it
            const nr = Math.floor(i / LINE), first = this.ticks[nr * LINE]!;
            if (!over && nr !== this.sung && sounds.line(nr, gone - first.start)) this.sung = nr;
            this.write(over ? -1 : i);
        }
        // The fingers: on the kids of this tick, or on who is left
        const at = over ? this.ring.filter(taya) : tick!.at.map((k) => this.ring[k]!);
        // Each hand lies close to its own kid, on the side of the middle, and the finger ends just before them
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1), goal = new THREE.Vector3(), size = HAND;
        const flat = (x: number, z: number) => [x * right.x + 0.8 * right.y + z * right.z, x * up.x + 0.8 * up.y + z * up.z] as const; // as the camera sees it
        const middle = flat(c.x, c.z), bodies = this.ring.map((k) => flat(k.position.x, k.position.z)), laid: (readonly [number, number])[] = [];
        this.hands.forEach((h, j) => {
            const kid = at[j];
            h.hand.visible = h.spot.visible = !!kid;
            if (!kid) { h.shown = 0; return; }
            const [kx, ky] = flat(kid.position.x, kid.position.z), out = Math.atan2(ky - middle[1], kx - middle[0]);
            // The way with the most room: clear of the other hands and of the others' bodies
            let angle = out, best = -Infinity, far = 0;
            for (const lean of LEANS) {
                const x = Math.cos(out + lean), y = Math.sin(out + lean), off = 1 / Math.hypot(x / 0.5, y / (y < 0 ? 1.3 : 1.0)) + size / 2, hx = kx - x * off, hy = ky - y * off; // past the body, and the name above the head
                let room = 1;
                for (const [ox, oy] of laid) room = Math.min(room, Math.hypot(ox - hx, oy - hy) / size);
                this.ring.forEach((k, i) => { if (k !== kid) room = Math.min(room, Math.hypot(bodies[i]![0] - hx, bodies[i]![1] - hy) / (size * 0.85)); });
                const score = room - Math.abs(lean) * 0.12;
                if (score > best) { best = score; angle = out + lean; far = off; }
            }
            const x = Math.cos(angle), y = Math.sin(angle);
            laid.push([kx - x * far, ky - y * far]);
            const tap = over ? 0.1 * (1 + Math.sin(gone * 9 + j)) : Math.max(0, 1 - (gone - tick!.start) / 0.12) * 0.14;
            goal.set(kid.position.x, 0.8, kid.position.z).addScaledVector(right, -x * (far + tap)).addScaledVector(up, -y * (far + tap));
            const fresh = h.shown === 0, ease = fresh ? 1 : 1 - Math.exp(-dt * 26), turn = angle - Math.PI / 2, m = h.hand.material;
            h.hand.position.lerp(goal, ease);
            m.rotation += Math.atan2(Math.sin(turn - m.rotation), Math.cos(turn - m.rotation)) * ease;
            h.shown = Math.min(1, h.shown + dt * 7 + 0.01);
            h.hand.scale.setScalar(size * (0.6 + 0.4 * h.shown));
            h.spot.position.set(kid.position.x, 0.06, kid.position.z);
            h.spot.material.color.set(over ? "#ff3a22" : tick!.safe.length ? "#4ab4ff" : "#ffe03c");
            h.spot.scale.setScalar(over ? 1.25 + Math.sin(gone * 12) * 0.12 : tick!.safe.length ? 1.25 : 1);
        });
        // Who is safe steps back out of the ring
        for (const k of this.ring) {
            const m = this.safe.has(k.seat) ? model(k) : null;
            if (!m) continue;
            const z = (this.out.get(m) ?? 0) + (-0.75 - (this.out.get(m) ?? 0)) * (1 - Math.exp(-dt * 7));
            this.out.set(m, z);
            for (const part of m.children) part.position.z = z;
        }

        const card = Round.clock <= CARD_TIME - 0.1 && kids.some((k) => k.role === Role.Taya);
        if (card && !this.card) {
            const mine = taya(me), others = kids.filter((k) => k.playing && k.role === Role.Taya && k !== me).map(nameOf);
            this.role.className = mine ? "on taya" : "on";
            const team = kids.filter((k) => k.playing && k.role === Role.Kid), faces = document.createElement("div"), side = document.createElement("h1"), job = document.createElement("p"), chips = document.createElement("div");
            faces.className = `faces${team.length > 5 ? " many" : ""}`;
            faces.append(...(mine ? [me] : team).map((k) => faceImage(lookOf(k).base)));
            if (mine) faces.insertAdjacentHTML("beforeend", icon("taya", 84));
            side.textContent = mine ? "TAYA" : TEAM.toUpperCase();
            job.innerHTML = mine ? "Touch them <b>twice</b> to catch them. Stop their errands!" : "Do your errands. Save your friends. <b>Get home!</b>";
            chips.className = "chips";
            const chip = (name: string, text: string, red = false) => { const el = document.createElement("span"); el.className = red ? "chip red" : "chip"; el.innerHTML = icon(name, 20); el.append(text); chips.append(el); };
            if (!mine) { chip("star", `The ${TEAM} needs ${Round.needed} errands`); chip("home", `${Round.homeNeeded} of you must get home`); }
            if (others.length) chip("taya", mine ? `With you: ${others.join(", ")}` : `${others.join(", ").replace(/, ([^,]*)$/, " and $1")} ${others.length > 1 ? "are" : "is"} the Taya`, !mine);
            this.role.replaceChildren(faces, side, job, chips);
        }
        this.card = card;
        return true;
    }

    /** The line being sung, with this syllable lit. -1: the shout at the end. -2: the first line, not begun yet. */
    private write(i: number): void {
        const span = (text: string, name: string) => { const el = document.createElement("span"); el.textContent = text; el.className = name; return el; };
        if (i === -1) { this.words.replaceChildren(span("SILI!", "now")); return; }
        let s = 0;
        this.words.replaceChildren(...LINES[Math.floor(Math.max(0, i) / LINE) % 2]!.map((word) => {
            const el = document.createElement("div");
            word.forEach((part, j) => { if (j) el.append("-"); el.append(span(part, s++ === i % LINE ? "now" : "")); });
            return el;
        }));
    }
}
