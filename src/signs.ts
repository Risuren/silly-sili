// What the tricks look like on the street: outlines seen through walls, the red glow in front of the Taya,
// slippers, the hole in the fence, and the powder. It only shows what the match says; the rules are in tricks.ts.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { dishes, drum, grill, laundry, loadStand, pump, slipper, slipperRoof, sweeping, wirePole } from "./art/errands.js";
import { graphics } from "./art/quality.js";
import { coop } from "./art/things.js";
import { Hold, Mode, Role, type Kid } from "./kid.js";
import { canvasTexture, join, paint } from "./paint.js";
import { Phase, Round } from "./round.js";
import { BOTTLE, ULING } from "./scenery.js";
import type { Sparks } from "./sparks.js";
import { Fly, Job, Prop, Stage, type Block, type Errand, type Ice, type Slipper } from "./street.js";
import { Tricks } from "./tricks.js";
import { GIGIL_ONE, SLIPPER_FAR } from "./tuning.js";

const DUST = new THREE.Color("#e8c79a");
const PUFF = new THREE.Color("#dfefff");
const RED = new THREE.Color("#ff2a14"), YELLOW = new THREE.Color("#ffd23d");
const POWDER = [new THREE.Color("#ff5a14"), new THREE.Color("#e2341d"), new THREE.Color("#ff9a24")];
const SLIPPER = join(slipper("#4aa6dc", "#ffd23d").map((g) => g.scale(1.9, 1.9, 1.9)));
const MOST = 12; // outlines of one shape
const GLOW = 5.5; // how far in front of the Taya the ground turns red

/** Only the shape: thrown together from its big parts, without colors. Nobody misses a bolt in an outline, and a slow phone does notice it. */
function bare(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const size = (g: THREE.BufferGeometry) => { if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere!.radius; }, most = Math.max(...parts.map(size));
    const count = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position!.count) / 3;
    return mergeGeometries(parts.filter((g) => size(g) > most * (count(g) > 60 ? 0.3 : 0.12)).map((g) => {
        const whole = g.index ? g.toNonIndexed() : g, just = new THREE.BufferGeometry();
        just.setAttribute("position", whole.attributes.position!.clone());
        just.setAttribute("normal", whole.attributes.normal!.clone());
        return just;
    }));
}

/** A dim shape with bright edges, drawn on top of everything. One draw call for all places of one kind. */
const OUTLINE = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `attribute vec4 tint; varying vec4 vTint; varying vec3 vN, vP;
        void main() { vTint = tint; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vP = -p.xyz; vN = normalMatrix * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec4 vTint; varying vec3 vN, vP;
        void main() { float edge = 1.0 - abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(vTint.rgb, vTint.a * (0.3 + 0.7 * edge * edge)); }`,
});

/** What stands for each errand: at its place, or where it ends. */
const shapeOf = (job: Job, last: boolean): THREE.BufferGeometry[] => {
    if (last) return job === Job.Igib ? drum() : job === Job.Ihaw ? grill() : coop(2, 1.6);
    switch (job) {
        case Job.Igib: return pump();
        case Job.Sampay: return laundry();
        case Job.Suka: return [BOTTLE.clone().scale(2.2, 2.2, 2.2).translate(-0.3, 1.1, -0.5)];
        case Job.Ihaw: return [ULING.clone().scale(1.6, 1.6, 1.6).translate(0.5, 1.1, -0.5)];
        case Job.Walis: return sweeping();
        case Job.Hugas: return dishes();
        case Job.Load: return loadStand();
        case Job.Kuryente: return wirePole();
        default: return slipperRoof();
    }
};

interface Shape { mesh: THREE.InstancedMesh; tint: THREE.InstancedBufferAttribute; used: number }

export class Signs {
    private readonly shapes = new Map<number, Shape>();
    private readonly ghosts = new Map<number, { mesh: THREE.SkinnedMesh; look: THREE.MeshBasicMaterial }>(); // friends and prey, by seat
    private readonly glows: THREE.Mesh[] = [];
    private readonly slippers: THREE.Mesh[];
    private readonly thrown: THREE.Mesh;
    private readonly hole: THREE.Mesh;
    private readonly ring: THREE.Mesh; // how far a slipper reaches
    private readonly at = new THREE.Matrix4();

    constructor(private readonly scene: THREE.Scene) {
        const fan = canvasTexture(128, 128, (c) => {
            // Bright at the Taya's feet (the bottom), wide and faint further on
            const g = c.createRadialGradient(64, 128, 4, 64, 128, 122);
            g.addColorStop(0, "#ffffff"); g.addColorStop(0.55, "#ffffff99"); g.addColorStop(1, "#ffffff00");
            c.clearRect(0, 0, 128, 128);
            c.fillStyle = g;
            c.beginPath(); c.moveTo(56, 128); c.lineTo(6, 14); c.quadraticCurveTo(64, -10, 122, 14); c.lineTo(72, 128); c.closePath(); c.fill();
        });
        for (let i = 0; i < 2; i++) {
            const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.05, 0.5), new THREE.MeshBasicMaterial({ map: fan, color: "#ff2410", transparent: true, opacity: 0.62, depthWrite: false }));
            glow.visible = false;
            this.glows.push(glow);
            scene.add(glow);
        }
        const rubber = paint({ scale: 0.9, rim: 0.25 });
        this.slippers = [0, 1].map(() => new THREE.Mesh(SLIPPER, rubber));
        this.thrown = new THREE.Mesh(SLIPPER, rubber);
        for (const m of [...this.slippers, this.thrown]) { m.visible = false; scene.add(m); }
        this.ring = new THREE.Mesh(new THREE.RingGeometry(SLIPPER_FAR - 0.16, SLIPPER_FAR, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        this.ring.visible = false;
        scene.add(this.ring);
        // A dark hole with torn edges, a bit in front of the fence
        const torn = new THREE.Shape();
        for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, r = i % 2 ? 0.86 : 1.08; torn[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r * 1.15); }
        this.hole = new THREE.Mesh(new THREE.ShapeGeometry(torn), new THREE.MeshBasicMaterial({ color: "#140c14", side: THREE.DoubleSide }));
        this.hole.visible = false;
        scene.add(this.hole);
    }

    private outline(job: Job, last: boolean, x: number, z: number, color: THREE.Color, strong: number): void {
        const key = job * 2 + (last ? 1 : 0);
        let shape = this.shapes.get(key);
        if (!shape) {
            const mesh = new THREE.InstancedMesh(bare(shapeOf(job, last)), OUTLINE, MOST), tint = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
            mesh.geometry.setAttribute("tint", tint);
            mesh.frustumCulled = false;
            mesh.renderOrder = 8;
            this.shapes.set(key, shape = { mesh, tint, used: 0 });
            this.scene.add(mesh);
        }
        if (shape.used >= MOST) return;
        shape.mesh.setMatrixAt(shape.used, this.at.makeTranslation(x, 0, z));
        shape.tint.setXYZW(shape.used++, color.r, color.g, color.b, strong);
    }

    /** A kid seen through walls: their own body, in one color. */
    private ghost(k: Kid, model: THREE.Object3D | null | undefined, color: string, strong: number): void {
        const parts = model?.userData.parts as { look: THREE.Group; rig: THREE.Skeleton; cast: THREE.SkinnedMesh } | undefined;
        if (!parts || !model!.visible) return;
        let ghost = this.ghosts.get(k.seat);
        if (!ghost || ghost.mesh.parent !== parts.look) {
            ghost?.mesh.removeFromParent();
            const look = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }), mesh = new THREE.SkinnedMesh(parts.cast.geometry, look);
            mesh.bind(parts.rig, new THREE.Matrix4());
            mesh.frustumCulled = false;
            mesh.renderOrder = 9;
            parts.look.add(mesh);
            this.ghosts.set(k.seat, ghost = { mesh, look });
        }
        ghost.mesh.geometry = parts.cast.geometry;
        ghost.mesh.visible = true;
        ghost.look.color.set(color);
        ghost.look.opacity = strong;
    }

    update(time: number, dt: number, me: Kid | undefined, kids: Kid[], errands: Errand[], slips: Slipper[], flying: Ice[], blocks: Block[], modelOf: (k: Kid) => THREE.Object3D | null | undefined, sparks: Sparks): void {
        const playing = Round.phase === Phase.Play, hunter = !!me && me.role !== Role.Kid, eye = me && modelOf(me)?.position;
        for (const s of this.shapes.values()) s.used = 0;
        for (const g of this.ghosts.values()) g.mesh.visible = false;

        // The Taya sees unfinished errands in red, brighter where someone worked just now. The Tropa sees its own in yellow
        if (me && eye && playing && !Round.uwi() && (hunter || me.mode === Mode.Free) && !me.busy) {
            const seen = new Set<string>();
            for (const e of errands) {
                if (e.seat < 0 || e.stage === Stage.Done || e.stage === Stage.Carry || e.holder >= 0 || (!hunter && e.seat !== me.seat)) continue;
                if (e.job === Job.Manok && e.stage === Stage.Work) continue; // a chicken has to be found
                const last = e.stage === Stage.Last, place = `${e.job}${last}${e.position.x.toFixed(0)},${e.position.z.toFixed(0)}`, far = Math.hypot(e.position.x - eye.x, e.position.z - eye.z);
                if (far < (hunter ? 5 : 8) || (!graphics.details && far > 34 && e.touched <= 0) || (seen.has(place) && e.touched <= 0)) continue;
                seen.add(place);
                const near = Math.max(0, 1 - far / 60), strong = !hunter ? 0.5 + near * 0.35 : e.touched > 0 ? 0.8 + Math.sin(time * 8) * 0.2 : 0.4 + near * 0.3;
                this.outline(e.job, last, e.position.x, e.position.z, hunter ? RED : YELLOW, strong);
            }
        }
        for (const s of this.shapes.values()) {
            s.mesh.count = s.used;
            s.mesh.visible = s.used > 0;
            if (s.used) s.mesh.instanceMatrix.needsUpdate = s.tint.needsUpdate = true;
        }

        const glows = [...this.glows];
        for (const k of kids) {
            const model = modelOf(k), p = model?.position;
            if (!p || !k.playing || !playing || k.mode === Mode.Home) continue;
            if (hunter && k.smelt > 0) this.ghost(k, model, "#ff7a2a", Math.min(0.75, k.smelt));
            if (me && !hunter && k !== me && k.role === Role.Kid && k.mode === Mode.Burning) this.ghost(k, model, "#4ab4ff", 0.5 + Math.sin(time * 5) * 0.15);
            // A burst round the corner: dust at their heels
            if (k.corner > 0 && Math.random() < 30 * dt) sparks.add(p.x - k.facing.x * 0.3, 0.12, p.z - k.facing.z * 0.3, -k.facing.x * 1.2, 0.9, -k.facing.z * 1.2, DUST, 0.75, 0.4, 2);
            // Out of breath: little puffs, so the Taya can tell too
            if (k.role === Role.Kid && k.mode === Mode.Free && k.breath === 0 && Math.random() < 9 * dt) sparks.add(p.x + k.facing.x * 0.35, 1.45, p.z + k.facing.z * 0.35, k.facing.x * 0.9, 0.5, k.facing.z * 0.9, PUFF, 0.5, 0.45, 0);
            if (k.role !== Role.Taya) continue;
            // Where the Taya looks, for everybody else. A wall stops it
            const glow = glows.pop(), dx = k.facing.x, dz = k.facing.z;
            if (glow && k !== me && k.stun <= 0) {
                glow.visible = true;
                glow.position.set(p.x, 0, p.z);
                glow.rotation.y = Math.atan2(dx, dz);
                glow.scale.set(1, 1, Math.max(0.8, reach(p.x, p.z, dx, dz, blocks)));
            } else if (glow) glow.visible = false;
            if (k === me) continue;
            // Hit by a slipper: stars go round their head until they are up again
            if (k.stun > 0 && k.steady > 0) for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.094; sparks.add(p.x + Math.cos(a) * 0.55, 2.15, p.z + Math.sin(a) * 0.55, 0, 0, 0, YELLOW, 0.75, 0.12, 0); }
            const many = (often: number) => Math.random() < often * dt;
            if (k.chase >= GIGIL_ONE && many(26)) sparks.add(p.x + (Math.random() - 0.5) * 0.7, 1.6 + Math.random() * 0.5, p.z + (Math.random() - 0.5) * 0.7, 0, 1.6, 0, POWDER[2]!, 0.55, 0.6, -2);
            if (k.wind > 0 && many(70)) { const a = Math.random() * 6.283; sparks.add(p.x + Math.cos(a) * 0.8, 1.9 + Math.random() * 0.5, p.z + Math.sin(a) * 0.8, -Math.cos(a) * 2, 0, -Math.sin(a) * 2, POWDER[0]!, 0.6, 0.35, 0); }
            if (k.sniff > 0 && many(40)) { const a = Math.random() * 6.283; sparks.add(p.x + Math.cos(a) * 2.6, 0.5 + Math.random(), p.z + Math.sin(a) * 2.6, -Math.cos(a) * 5, 0.8, -Math.sin(a) * 5, POWDER[2]!, 0.5, 0.5, 0); }
        }
        for (const glow of glows) glow.visible = false;

        this.slippers.forEach((mesh, i) => {
            const s = slips[i];
            mesh.visible = !!s && playing && s.holder < 0 && !s.flying;
            if (s && mesh.visible) { mesh.position.set(s.position.x, 0.12 + Math.sin(time * 3 + i) * 0.05, s.position.z); mesh.rotation.y = time * 1.2 + i; }
        });
        this.thrown.visible = false;
        for (const f of flying) {
            if (f.kind === Fly.Slipper) { this.thrown.visible = true; this.thrown.position.set(f.position.x, 0.8, f.position.z); this.thrown.rotation.set(time * 16, 0, 0); }
            if (f.kind === Fly.Powder) for (let i = 0; i < 3; i++) sparks.add(f.position.x + (Math.random() - 0.5) * 1.1, 0.8 + Math.random() * 0.9, f.position.z + (Math.random() - 0.5) * 1.1, f.speed.x * 0.12, 0.3, f.speed.z * 0.12, POWDER[i % 2]!, 0.7, 0.6, 0.6);
        }

        // The ring around you, only with a slipper in hand. Yellow and strong: somebody is in it, throw!
        this.ring.visible = !!me && !!eye && playing && me.hold === Hold.Slipper && me.mode === Mode.Free;
        if (this.ring.visible) {
            const look = this.ring.material as THREE.MeshBasicMaterial, now = me!.target >= 0;
            this.ring.position.set(eye!.x, 0.07, eye!.z);
            look.color.set(now ? "#ffd23d" : "#ffffff");
            look.opacity = now ? 0.75 + Math.sin(time * 12) * 0.25 : 0.4;
        }

        this.hole.visible = playing && Tricks.hole === 1;
        if (this.hole.visible) {
            const h = Tricks.holeAt, side = Math.abs(h.x) > 40;
            this.hole.position.set(side ? Math.sign(h.x) * 47.75 : h.x, 0.02, side ? h.z : Math.sign(h.z) * 28.75);
            this.hole.rotation.y = side ? Math.PI / 2 : 0;
        }
    }
}


/** How far the glow goes this way before something solid. */
function reach(x: number, z: number, dx: number, dz: number, blocks: Block[]): number {
    let far = GLOW;
    for (const b of blocks) {
        if (b.soft || !b.tall || b.kind === Prop.Tree) continue;
        const ax = (b.position.x - b.halfX - x) / (dx || 1e-6), bx = (b.position.x + b.halfX - x) / (dx || 1e-6), az = (b.position.z - b.halfZ - z) / (dz || 1e-6), bz = (b.position.z + b.halfZ - z) / (dz || 1e-6);
        const from = Math.max(Math.min(ax, bx), Math.min(az, bz)), to = Math.min(Math.max(ax, bx), Math.max(az, bz));
        if (to >= Math.max(0, from)) far = Math.min(far, Math.max(0, from));
    }
    return far;
}
