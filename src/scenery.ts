// The street as you see it. What never moves is one shape, so it costs one draw call. The store and the
// houses are in art/corner.ts, everything that stands around in art/things.ts.
import * as THREE from "three";
import { BAG, BOTTLE, BOTTLES, BUCKET, CHICKEN, dishes, drum, gate, grill, handle, ironHeap, laundry, loadStand, pump, SHADE, sheet, slipperRoof, surround, sweeping, ULING, WASHING, wirePole, YERO } from "./art/errands.js";
import { atlas, solid } from "./art/atlas.js";
import { hang, house, mast, store, type HouseLook } from "./art/corner.js";
import { lit, type Box, type Lamp } from "./art/dusk.js";
import { ground } from "./art/ground.js";
import { casts, cart, cogon, dryLeaves, hideout, rock, tarp, truck, wall, washing } from "./art/lot.js";
import { bundled, Pieces, placedAt } from "./art/pieces.js";
import { sky } from "./art/sky.js";
import { across, bench, blocks, coop, crate, fence, gap, jeepney, pick, shed, tree, tricycle } from "./art/things.js";
import { baked, glow, halo, join, paint, part } from "./paint.js";
import { Fall, Fly, Job, Noise, Prop, Stage, Street, type Block, type Crate, type Errand, type Ice } from "./street.js";
import { Round } from "./round.js";

type At = [number, number, number];
/** Big boxes are cut in pieces, so that shadows can fall across them. */
const cut = (long: number) => Math.min(9, Math.max(1, Math.round(long / 1.3)));
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z, cut(x), cut(y), cut(z));
const tube = (r: number, h: number, sides = 8) => new THREE.CylinderGeometry(r, r, h, sides).translate(0, h / 2, 0);

/** How tall things are, so the camera knows what it can see over. */
export const HEIGHT: Record<number, number> = {
    [Prop.House]: 4.2, [Prop.Store]: 3, [Prop.Jeepney]: 2.3, [Prop.Fence]: 2, [Prop.Gap]: 0.8, [Prop.Tree]: 2.5,
    [Prop.Tricycle]: 1.8, [Prop.Bench]: 0.8, [Prop.Shed]: 2.8, [Prop.Blocks]: 1.6, [Prop.Wall]: 3.2, [Prop.Coop]: 1.2,
    [Prop.Cogon]: 1.9, [Prop.Tarp]: 2.2, [Prop.Laundry]: 2.2, [Prop.Drum]: 1.15, [Prop.Rock]: 1.7, [Prop.Cart]: 2.2, [Prop.Truck]: 2.7,
};

/** Small things the camera looks past: they open up in front of your kid. Everything else is solid for it. */
export const SLIM: ReadonlySet<Prop> = new Set([Prop.Tree, Prop.Tricycle, Prop.Bench, Prop.Blocks, Prop.Coop, Prop.Drum, Prop.Rock, Prop.Cart]);

// Every house has its own color: that's how you know where you are
const HOUSES = ["#9cc4ba", "#e0b27c", "#e6c0bc", "#b3abd2", "#cbc78e", "#a0bfd8", "#e2ad8a", "#a9c69b"], LOW = ["#c9bfa8", "#a98f84", "#b7b9a6", "#a8a0a8"], ROOFS = ["#a5b0a2", "#b98672", "#93a9b8", "#a898ac"], DOORS = ["#b8806a", "#6f9a94", "#8f7fa8", "#c0a070"];
const look = (n: number): HouseLook => ({ high: HOUSES[n % 8]!, low: LOW[n % 4]!, roof: ROOFS[(n * 3 + 1) % 4]!, door: DOORS[(n + 2) % 4]!, wood: "#7a5548", walls: n % 3 === 1 ? "planks" : "plaster", plain: true });

/** What a thing looks like, with its middle at 0, 0. `which` makes two of a kind differ a little. */
function blockParts(b: Block, which: number): THREE.BufferGeometry[] {
    const w = b.halfX * 2, d = b.halfZ * 2, h = HEIGHT[b.kind]!;
    switch (b.kind) {
        case Prop.Jeepney: return jeepney(w, d, which);
        case Prop.Gap: return gap(w, d); // the yellow strip means: jump through here
        case Prop.Tree: return [...tree(b.halfX, which), dryLeaves(which)];
        case Prop.Tricycle: return tricycle(w, d, which);
        case Prop.Bench: return across(d > w ? bench(d, w) : bench(w, d), d > w);
        case Prop.Shed: return shed(w, d, h);
        case Prop.Blocks: return blocks(w, d, b.tall ? 1.8 : 0.9);
        case Prop.Coop: return coop(w, d);
        case Prop.Fence: return fence(w, d, h);
        case Prop.Wall: return wall(w, d, h, which);
        case Prop.Cogon: return cogon(w, d, h, which);
        case Prop.Tarp: return tarp(w, d, h, which);
        case Prop.Laundry: return washing(w, d, h, which);
        case Prop.Drum: return hideout(h, which);
        case Prop.Rock: return rock(w, d, h, which);
        case Prop.Cart: return cart(w, d, h);
        case Prop.Truck: return truck(w, d, h);
        default: return [part(box(w, h, d), "#9b948d", { at: [0, h / 2, 0] })];
    }
}
/** How many kinds of each there are. Few, so that most of a new street has been made before. */
const KINDS: Partial<Record<Prop, number>> = { [Prop.Tree]: 5, [Prop.Tricycle]: 3, [Prop.Wall]: 3, [Prop.Cogon]: 2, [Prop.Tarp]: 2, [Prop.Laundry]: 3, [Prop.Drum]: 4, [Prop.Rock]: 2 };

/** The house behind the store has the most on its walls. */
const FINISHED = 1;

/** What stands at each kind of place (art/errands.ts). The kid stands in front of it. */
const PROPS: Partial<Record<Job, [() => THREE.BufferGeometry[], string]>> = {
    [Job.Igib]: [pump, "pump"], [Job.Walis]: [sweeping, "sweeping"], [Job.Hugas]: [dishes, "dishes"], [Job.Load]: [loadStand, "loadStand"],
    [Job.Kuryente]: [wirePole, "wirePole"], [Job.Tsinelas]: [slipperRoof, ""], [Job.Sampay]: [laundry, "laundry"],
};
export { BAG, BOTTLE, BOTTLES, BUCKET, CHICKEN, ULING };

const stack = (w: number, h: number, d: number, tone: number, x: number, y: number, turn: number) => crate(w, h, d, tone).map((g) => g.rotateY(turn).translate(x, y, 0));
const CRATES = join([...stack(0.95, 0.8, 0.95, 0, 0, 0, 0), ...stack(0.85, 0.75, 0.85, 1, 0.04, 0.8, 0.3), ...stack(0.75, 0.7, 0.75, 2, -0.03, 1.55, -0.2)]);

/** A heap that fills the way, made for each place because their sizes differ. */
function heap(c: Crate): THREE.BufferGeometry {
    const key = `${c.yero} ${c.halfX} ${c.halfZ}`, ready = HEAPS.get(key);
    if (ready) return ready;
    const parts: THREE.BufferGeometry[] = [], wide = c.halfX > c.halfZ, long = Math.max(c.halfX, c.halfZ);
    for (let i = 0; i < 4; i++) {
        const along = (i - 1.5) / 2 * (long - 0.3), aside = i % 2 ? 0.12 : -0.12;
        if (!c.yero) { parts.push(...crate(0.8, 0.65, 0.8, i).map((g) => g.translate(0, -0.33, 0).rotateZ(0.25 * (i % 2 ? 1 : -1)).rotateY(i * 0.7).translate(wide ? along * 1.3 : aside, 0.4, wide ? aside : along * 1.3))); continue; }
        parts.push(ironHeap(i).rotateZ(0.25 * (i % 2 ? 1 : -1)).rotateY(i * 0.7).rotateX(0.35).translate(wide ? along * 1.3 : aside, 0.35 + (i % 2) * 0.2, wide ? aside : along * 1.3));
    }
    const whole = join(parts);
    HEAPS.set(key, whole);
    return whole;
}

function ring(color: string, inner: number, opacity: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    mesh.position.y = 0.05;
    return mesh;
}

/** The store and the houses stay where they are from round to round, so they are made once. */
const BUILT = new Map<string, { parts: THREE.BufferGeometry[]; boxes: Box[]; lamps: Lamp[] }>();
/** Every other thing is made once too, and then only moved to where it stands. */
const SHAPES = new Map<string, THREE.BufferGeometry[]>();
function made(key: string, make: () => THREE.BufferGeometry[]): THREE.BufferGeometry[] {
    let parts = SHAPES.get(key);
    if (!parts) SHAPES.set(key, parts = bundled(make().map((g) => g.attributes.uv ? g : solid(g)))); // most already have their place on the sheet of paintings
    return parts;
}
const size = (half: number) => Math.round(half * 100) / 50; // 2.4 and 2.4000001 are the same size
const HEAPS = new Map<string, THREE.BufferGeometry>(); // only a few sizes
const PAINT = paint({ scale: 0.5, rim: 0.1 }), STREET = baked(atlas, 0.4), OPENS = baked(atlas, 0.4, true);
/** Sky and dusty ground beyond the walls: the same for every street. */
let around: THREE.Mesh[] | null = null;
/** What the last street used. Thrown away once the new one is on the screen, so that the graphics card can go on with the same programs. */
const old: { left: number; things: { dispose(): void }[] } = { left: 0, things: [] };

/** Where errands of one kind are done. The match never moves these. */
interface Spot { place: number; job: Job; x: number; z: number; goalX: number; goalZ: number }

/** Everything on the street that isn't a kid. */
export class Scenery {
    private readonly solid = PAINT;
    private readonly mine: THREE.Object3D[] = []; // everything this street put in the scene
    private readonly crates: { crate: Crate; up: THREE.Mesh; down: THREE.Mesh; tilt: number }[];
    private readonly pumps: { spot: Spot; handle: THREE.Mesh; puddle: THREE.Mesh }[] = [];
    private readonly lines: { spot: Spot; sheets: THREE.InstancedMesh; clip: THREE.Mesh }[] = [];
    private readonly smokes: { spot: Spot; mesh: THREE.Mesh }[] = [];
    private readonly left: THREE.Mesh[] = []; // bottles, buckets and bags someone let go of
    private readonly chickens: THREE.Mesh[];
    private readonly bags: THREE.InstancedMesh;
    private readonly flying: THREE.Mesh[] = [];
    private readonly rings: THREE.Mesh[] = [];
    private readonly gates: THREE.Mesh[];
    private readonly target: THREE.Mesh;
    private readonly arrow: THREE.Mesh;
    private readonly street: Pieces;
    private readonly slim: Pieces;
    private readonly lasting: Set<THREE.Object3D>;

    constructor(private readonly scene: THREE.Scene, blocks: Block[], crates: Crate[], private errands: Errand[]) {
        const before = new Set(scene.children);
        const still = [...made("surround", surround)], done: THREE.BufferGeometry[] = [], slim: THREE.BufferGeometry[] = [], boxes: Box[] = [], lamps: Lamp[] = [], trees: { x: number; z: number }[] = [];
        let houses = 0;
        for (const b of blocks) {
            const { x, z } = b.position, n = b.kind === Prop.House ? houses++ : -1;
            if (b.kind === Prop.Store || n >= 0) {
                const id = `${b.kind} ${x} ${z} ${n}`, home = BUILT.get(id) ?? (b.kind === Prop.Store ? store(x, z, b.halfX * 2, b.halfZ * 2) : { ...house(x, z, b.halfX * 2, b.halfZ * 2, z < 0 ? 1 : -1, n === FINISHED ? undefined : look(n)), lamps: [] });
                BUILT.set(id, home);
                done.push(...home.parts); boxes.push(...home.boxes); lamps.push(...home.lamps);
                continue;
            }
            const which = b.kind === Prop.Jeepney ? (x < 0 ? 0 : 1) : pick(x, z, KINDS[b.kind as Prop] ?? 1);
            (SLIM.has(b.kind) ? slim : still).push(...placedAt(made(`${b.kind} ${size(b.halfX)} ${size(b.halfZ)} ${b.tall} ${which}`, () => blockParts(b, which)), x, z));
            if (b.kind === Prop.Tree) trees.push({ x, z });
            const own = casts(b.kind, b.halfX, b.halfZ, HEIGHT[b.kind]!);
            if (own) boxes.push(...own.map((o) => ({ x0: x + o.x0, x1: x + o.x1, y0: o.y0, y1: o.y1, z0: z + o.z0, z1: z + o.z1 })));
            else boxes.push({ x0: x - b.halfX, x1: x + b.halfX, y0: b.kind === Prop.Jeepney ? 0.4 : 0, y1: b.kind === Prop.Tree ? 3.2 : HEIGHT[b.kind]!, z0: z - b.halfZ, z1: z + b.halfZ });
        }
        // Wires and banderitas, high enough that the camera passes under them
        done.push(...made("masts", () => [...mast(2.6, 4.1, -7.6, 1.9), ...mast(-8.6, 4.1, -7.6, 1.7), ...mast(-2, 3.05, -1.3, 2), ...mast(7.4, 4.1, 7.6, 1.8), ...mast(-10.4, 4.1, 7.6, 1.8)]));
        done.push(...made("wires", () => [...hang([2.6, 5.85, -7.6], [-8.6, 5.65, -7.6], 0.5, false), ...hang([2.6, 5.85, -7.6], [-2, 4.95, -1.3], 0.35, false), ...hang([2.8, 5.8, -7.6], [7.4, 5.75, 7.6], 0.7, false), ...hang([-8.6, 5.5, -7.6], [-10.4, 5.6, 7.6], 0.35, true), ...hang([2.4, 5.6, -7.6], [7.2, 5.6, 7.6], 0.35, true)]));
        const spots: Spot[] = Array.from({ length: Street.placeJob.length }, (_, i) => ({ place: i, job: Street.placeJob[i]! as Job, x: Street.placeX[i]!, z: Street.placeZ[i]!, goalX: Street.goalX[i]!, goalZ: Street.goalZ[i]! }));
        for (const p of spots) {
            const stand = ([make, shade]: [() => THREE.BufferGeometry[], string], x: number, z: number) => {
                still.push(...placedAt(made(shade || "slipperRoof", make), x, z));
                for (const [w, h, d, sx, sz] of SHADE[shade] ?? []) boxes.push({ x0: x + sx - w, x1: x + sx + w, y0: 0, y1: h, z0: z + sz - d, z1: z + sz + d });
            }, prop = PROPS[p.job];
            if (prop) stand(prop, p.x, p.z);
            if (p.job === Job.Igib) stand([drum, "drum"], p.goalX, p.goalZ);
            if (p.job === Job.Ihaw) stand([grill, "grill"], p.goalX, p.goalZ);
        }
        // Gate posts
        for (const g of [Street.gateA, Street.gateB]) still.push(...made(`gate ${g.x} ${g.z}`, () => gate(g.x, g.z + Math.sign(g.z) * 0.5)));
        const all = [...still, ...done, ...slim], first = all.length - slim.length, floor = ground(boxes.filter((b) => b.y0 < 2.5), trees);
        around ??= [sky(), new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.08, 0), new THREE.MeshBasicMaterial({ color: "#b99a86" }))];
        const light = lit(all, boxes, lamps);
        this.street = new Pieces(all.slice(0, first), light.slice(0, first), STREET);
        this.slim = new Pieces(slim, light.slice(first), OPENS);
        scene.add(this.street.group, this.slim.group, floor, ...around);
        this.lasting = new Set([floor, ...around]);
        for (const l of lamps) { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff0c8" })), shine = halo("#ffb765", 1.5, 0.55); bulb.position.copy(l.at).setZ(l.at.z - 0.06); shine.position.copy(bulb.position); scene.add(bulb, shine); }

        const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); return o; };
        this.crates = crates.map((crate) => {
            const up = add(new THREE.Mesh(crate.yero ? YERO : CRATES, this.solid)), down = add(new THREE.Mesh(heap(crate), this.solid));
            up.position.set(crate.position.x, 0, crate.position.z);
            down.position.set(crate.downX, 0, crate.downZ);
            return { crate, up, down, tilt: 0 };
        });
        const cloth = sheet();
        for (const spot of spots) {
            const { x, z } = spot;
            if (spot.job === Job.Igib) {
                const lever = add(new THREE.Mesh(handle(), this.solid));
                lever.position.set(x, 1.45, z);
                const puddle = add(new THREE.Mesh(new THREE.CircleGeometry(4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#6fb4d8", transparent: true, opacity: 0.55, depthWrite: false })));
                puddle.position.set(x, 0.02, z);
                this.pumps.push({ spot, handle: lever, puddle });
            } else if (spot.job === Job.Sampay) {
                const sheets = add(new THREE.InstancedMesh(cloth, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 6));
                sheets.frustumCulled = false;
                WASHING.forEach((c, i) => sheets.setColorAt(i, new THREE.Color(c)));
                const clip = add(new THREE.Mesh(part(box(0.12, 0.3, 0.12), "#f4d23c", {}, "#f4d23c"), this.solid));
                this.lines.push({ spot, sheets, clip });
            } else if (spot.job === Job.Ihaw) {
                const smoke = add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.3, 8, 10, 1, true).translate(0, 5, 0), new THREE.MeshBasicMaterial({ color: "#e8e2dc", transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, fog: false })));
                smoke.position.set(spot.goalX, 0, spot.goalZ - 0.6);
                this.smokes.push({ spot, mesh: smoke });
            }
        }
        for (let i = 0; i < 10; i++) this.left.push(add(new THREE.Mesh(BOTTLE, this.solid)));
        this.chickens = [0, 1].map(() => add(new THREE.Mesh(CHICKEN, this.solid)));
        this.bags = add(new THREE.InstancedMesh(BAG, this.solid, 4));
        this.bags.frustumCulled = false;
        const m = new THREE.Matrix4();
        for (let i = 0; i < 4; i++) this.bags.setMatrixAt(i, m.makeTranslation(Street.iceAt.x - 0.5 + i * 0.33, 0.8, Street.iceAt.z + 0.5));
        for (let i = 0; i < 4; i++) this.flying.push(add(new THREE.Mesh(BAG, this.solid)));
        for (let i = 0; i < 6; i++) this.rings.push(add(ring("#ff4a2a", 0.93, 0.8)));
        this.gates = [Street.gateA, Street.gateB].map((g) => {
            const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 14, 16, 1, true).translate(0, 7, 0), new THREE.MeshBasicMaterial({ color: "#ffe28a", transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, fog: false })));
            beam.position.set(g.x, 0, g.z);
            return beam;
        });
        this.target = add(ring("#f4d23c", 0.8, 0.9));
        const shape = new THREE.Shape([[0, 0.55], [0.42, 0], [0.16, 0.06], [0.16, -0.4], [-0.16, -0.4], [-0.16, 0.06], [-0.42, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
        this.arrow = add(new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffe03c", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })));
        this.mine.push(...scene.children.filter((c) => !before.has(c)));
    }

    /** Another match on the same street, after joining or leaving a room: the things are new, their places are the same. */
    renew(errands: Errand[], crates: Crate[]): void {
        this.errands = errands;
        this.crates.forEach((c, i) => { c.crate = crates[i] ?? c.crate; });
    }

    /** Takes the street away again, also from the graphics card. Shapes made once for every street stay. */
    dispose(): void {
        const shared = new Set<unknown>([atlas, glow]), kept = new Set<unknown>([CHICKEN, ...BOTTLES, BUCKET, BAG, ULING, CRATES, YERO, PAINT, STREET, OPENS, ...HEAPS.values()]);
        old.left = 3;
        for (const o of this.mine) {
            o.removeFromParent();
            if (this.lasting.has(o)) continue;
            o.traverse((c) => {
                const mesh = c as THREE.Mesh;
                if (mesh.geometry && !kept.has(mesh.geometry)) old.things.push(mesh.geometry);
                if (mesh.material) for (const m of [mesh.material].flat()) {
                    if (kept.has(m)) continue;
                    const pictures = [(m as THREE.MeshBasicMaterial).map, ...Object.values((m as THREE.ShaderMaterial).uniforms ?? {}).map((u) => u.value as unknown)];
                    for (const t of pictures) if (t instanceof THREE.Texture && !shared.has(t)) old.things.push(t);
                    old.things.push(m);
                }
                if (c instanceof THREE.InstancedMesh) old.things.push(c);
            });
        }
        this.mine.length = 0;
    }

    /** How far the furthest kid at a place is. 1 is done: that shows for everyone. */
    private far(spot: Spot): number {
        let most = 0;
        for (const e of this.errands) if (e.seat >= 0 && e.place === spot.place) most = Math.max(most, e.stage === Stage.Done || (e.stage !== Stage.Work && spot.job === Job.Igib) ? 1 : e.stage === Stage.Work ? Math.min(0.99, e.hits / e.needs()) : 0);
        return most;
    }

    /** `goal` is where this player should go next, `corner` the first turn on the way. Hunters see noises they can hear. */
    update(time: number, dt: number, ices: Ice[], noises: Noise[], me: { x: number; z: number } | null, hunter: boolean, goal: { x: number; z: number } | null, corner: { x: number; z: number } | null): void {
        this.street.update(me); this.slim.update(me);
        if (old.things.length && --old.left <= 0) for (const thing of old.things.splice(0)) thing.dispose();
        for (const c of this.crates) {
            c.up.visible = c.crate.state === Fall.Up;
            c.down.visible = c.crate.state === Fall.Down;
            c.tilt = c.crate.state === Fall.Down ? Math.min(1, c.tilt + dt * 6) : 0;
            c.down.scale.y = 1.6 - c.tilt * 0.6;
            c.down.rotation.y = c.crate.kicked > 0 ? Math.sin(time * 40) * 0.05 : 0;
        }
        for (const p of this.pumps) {
            const mine = this.errands.filter((e) => e.seat >= 0 && e.place === p.spot.place);
            p.handle.rotation.x = 0.35 - 0.7 * Math.abs(Math.sin(mine.reduce((sum, e) => sum + e.hits, 0) * Math.PI / 2 + 0.2));
            p.puddle.visible = mine.some((e) => e.stage === Stage.Done);
        }
        const m = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
        for (const { spot, sheets, clip } of this.lines) {
            const hung = this.far(spot);
            sheets.count = Math.floor(hung * 6 + 0.001);
            for (let i = 0; i < sheets.count; i++) sheets.setMatrixAt(i, m.compose(new THREE.Vector3(spot.x - 2.85 + i * 1.14, 2.45, spot.z - 0.6), turn.setFromAxisAngle(up, Math.sin(time * 1.6 + i) * 0.12), one));
            sheets.instanceMatrix.needsUpdate = true;
            clip.visible = hung < 1;
            clip.position.set(spot.x - 3.3 + hung * 6.6, 2.5, spot.z - 0.6);
        }
        // A lit grill is seen from far
        for (const { spot, mesh } of this.smokes) {
            mesh.visible = this.errands.some((e) => e.seat >= 0 && e.place === spot.place && e.stage === Stage.Last && e.hits > 0);
            mesh.rotation.y = time * 0.6;
            mesh.scale.set(1 + Math.sin(time * 1.3) * 0.12, 1, 1 + Math.cos(time * 1.7) * 0.12);
        }
        const lying = this.errands.filter((e) => e.seat >= 0 && e.stage === Stage.Carry && e.holder < 0 && e.job !== Job.Manok);
        this.left.forEach((mesh, i) => {
            const e = lying[i];
            mesh.visible = !!e;
            if (!e) return;
            const counter = e.job !== Job.Igib && Math.hypot(e.position.x - e.start.x, e.position.z - e.start.z) < 0.3;
            mesh.geometry = e.job === Job.Igib ? BUCKET : e.job === Job.Ihaw ? ULING : BOTTLES[e.goods]!;
            mesh.position.set(e.position.x, counter ? 1.15 : 0, e.position.z - (counter ? 0.55 : 0));
        });
        const birds = this.errands.filter((e) => e.seat >= 0 && e.job === Job.Manok);
        this.chickens.forEach((mesh, i) => {
            const bird = birds[i];
            mesh.visible = !!bird && bird.holder < 0;
            if (!bird) return;
            mesh.position.set(bird.position.x, bird.run > 0 ? Math.abs(Math.sin(time * 18)) * 0.25 : 0, bird.position.z);
            mesh.rotation.y = Math.atan2(bird.way.x, bird.way.z);
            mesh.rotation.z = bird.alarm > 0 ? Math.sin(time * 40) * 0.25 : 0;
            mesh.rotation.x = bird.rest > 0 ? 0.35 + Math.sin(time * 12) * 0.2 : 0;
            mesh.scale.setScalar(1.25);
        });
        this.bags.count = Math.min(4, Round.ice);
        this.bags.visible = this.bags.count > 0;
        this.flying.forEach((mesh, i) => {
            const ice = ices[i];
            mesh.visible = !!ice && ice.kind === Fly.Ice; // slippers and powder are in signs.ts
            if (ice) { mesh.position.set(ice.position.x, 1.1, ice.position.z); mesh.rotation.x = time * 14; mesh.scale.setScalar(1.5); }
        });
        this.rings.forEach((mesh, i) => {
            const n = noises[noises.length - 1 - i];
            const heard = !!n && !!me && (hunter ? Math.hypot(n.position.x - me.x, n.position.z - me.z) < n.reach : n.left > 1.6);
            mesh.visible = heard;
            if (!n || !heard) return;
            const t = 2.4 - n.left;
            mesh.position.set(n.position.x, 0.06, n.position.z);
            // The Taya sees it through walls, and bigger from far away
            const far = Math.max(1, Math.hypot(n.position.x - me!.x, n.position.z - me!.z) / 12);
            mesh.scale.setScalar(hunter ? (1 + (t * 2.4 % 1.6) * 3) * far : 0.6 + t * 5);
            const look = mesh.material as THREE.MeshBasicMaterial;
            look.depthTest = !hunter;
            look.color.set(hunter ? "#ff4a2a" : "#fff6e0");
            look.opacity = hunter ? 0.9 : Math.max(0, 0.6 - t * 0.7);
        });
        // Dim while it still has to be banged open
        for (const [i, use, open] of [[0, Round.useA, Round.openA], [1, Round.useB, Round.openB]] as const) {
            this.gates[i]!.visible = use;
            (this.gates[i]!.material as THREE.MeshBasicMaterial).opacity = open ? 0.45 : 0.16 + Math.sin(time * 4) * 0.05;
        }
        this.target.visible = !!goal;
        if (goal) { this.target.position.set(goal.x, 0.06, goal.z); this.target.scale.setScalar(1.5 + Math.sin(time * 5) * 0.2); }
        // An arrow at your feet points there
        const x = corner && me ? corner.x - me.x : 0, z = corner && me ? corner.z - me.z : 0, far = Math.hypot(x, z);
        const show = this.arrow.visible = !!goal && !!me && far > 0.1 && Math.hypot(goal.x - me.x, goal.z - me.z) > 3.5;
        if (me && show) { this.arrow.position.set(me.x + x / far * 1.5, 0.07, me.z + z / far * 1.5); this.arrow.rotation.y = Math.atan2(x, z); this.arrow.scale.setScalar(1 + Math.sin(time * 6) * 0.08); }
    }
}

const shadowShape = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2).translate(0, 0.035, 0);
const shadowColor = new THREE.MeshBasicMaterial({ map: glow, color: "#1c1420", transparent: true, opacity: 0.5, depthWrite: false });
export const footShadow = () => new THREE.Mesh(shadowShape, shadowColor);
