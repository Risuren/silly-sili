// "Who are you?": the five kids wait in front of Aling Nena's store, and you tap the one you want to be.
// They are not in the match, only on this page. They move with the same bodies and the same steps as in a round.
import * as THREE from "three";
import { Vec3 } from "@purrnet/cheetah";
import { NAMES } from "./art/cast.js";
import { Joy, type Doing } from "./art/moves.js";
import { kidModel, showKid } from "./figures.js";
import { Hold, Mode, Role, type Kid } from "./kid.js";
import { onPhone, page } from "./screen.js";
import type { Sparks } from "./sparks.js";

const X = 0.5, Z = 1.9; // the store's window side
/** Where each stands, from there: across, toward the camera. On an upright phone they make two rows. */
const WIDE = [[-2.75, 1.45], [-1.5, 1.1], [-0.25, 1.5], [1.0, 1.1], [2.2, 1.4]] as const;
const TALL = [[-1.26, 0.55], [-0.62, 2.15], [0.0, 0.55], [0.62, 2.15], [1.26, 0.55]] as const;
const FORWARD = 0.55; // the chosen one steps out of the row
const HOP = 0.55, HEIGHTS = [1.62, 1.55, 1.86, 1.55, 1.64];

/** What showKid wants to know of a kid. */
type Actor = Kid & { joy: Doing["joy"] };
interface One { kid: Actor; model: THREE.Object3D; x: number; z: number; joyful: number; next: number; glance: number; turn: number; button: HTMLElement }

export class Lineup {
    private readonly all: One[] = [];
    private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    private readonly spot = new THREE.Vector3();
    private on = false;
    private since = 0;
    private chosen = -1;
    private readonly eye = new THREE.Vector3(); private readonly aim = new THREE.Vector3();

    constructor(private readonly scene: THREE.Scene, private readonly canvas: HTMLElement) {
        this.ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd23d", transparent: true, depthWrite: false }));
        this.ring.visible = false;
        scene.add(this.ring);
    }

    /** Only once somebody opens it: five more bodies are not free on a slow phone. */
    private make(): void {
        document.querySelectorAll<HTMLElement>("#pick .kids button").forEach((button, i) => {
            const model = kidModel();
            this.scene.add(model);
            const kid = {
                seat: 100 + i, look: i, nick: NAMES[i]!, mode: Mode.Free, role: Role.Kid, isOwner: false, bot: false, facing: new Vec3(0, 0, 1), moved: new Vec3(0, 0, 0), hold: Hold.Nothing, hop: 0, hopTime: HOP,
                call: 0, wind: 0, helps: false, busy: false, bangs: false, mess: 0, dash: 0, slip: 0, stun: 0, slow: 0, boost: 0, sting: 0, safe: 0, cool: 0, burn: 0, goods: 0, target: -1, joy: Joy.None,
            } as unknown as Actor;
            const one: One = { kid, model, x: 0, z: 0, joyful: 0, next: 0, glance: 0, turn: 0, button };
            button.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") this.greet(one, Joy.Wave, 1.4); });
            button.addEventListener("focus", () => this.greet(one, Joy.Wave, 1.4));
            this.all.push(one);
        });
    }

    private greet(one: One, joy: Joy, time: number): void { if (one.kid.joy === Joy.Cheer) return; one.kid.joy = joy; one.joyful = time; }

    private open(): void {
        if (!this.all.length) this.make();
        this.since = 0;
        // They come running from both sides
        this.all.forEach((one, i) => { const [x, z] = (page.tall ? TALL : WIDE)[i]!, side = i < 2 ? -1 : i > 2 ? 1 : i === this.chosen ? 1 : -1; one.x = X + x + side * (2.6 + i % 2 * 0.7); one.z = Z + z + 0.2; one.kid.joy = Joy.None; one.next = 1.6 + i * 1.3 + Math.random() * 2; });
    }

    /** Every frame. While they are there it also holds the camera, and says true. `set` is which of the clothes the chosen one gets. */
    update(on: boolean, chosen: number, set: number, time: number, dt: number, camera: THREE.PerspectiveCamera, sparks: Sparks): boolean {
        if (on !== this.on) {
            this.on = on;
            this.chosen = chosen;
            if (on) this.open();
            for (const one of this.all) one.model.visible = on;
            this.ring.visible = false;
        }
        if (!on) return false;
        this.since += dt;
        if (chosen !== this.chosen) {
            this.chosen = chosen;
            const one = this.all[chosen];
            if (one) { one.kid.hop = HOP; one.kid.joy = Joy.Cheer; one.joyful = 1.9; one.glance = 0; }
            // The others look at who it is
            this.all.forEach((o, i) => { if (i !== chosen && one) { o.glance = 1.5; o.turn = Math.sign(one.x - o.x) * 0.75; if (Math.random() < 0.4) this.greet(o, Joy.Wave, 1.2); } });
        }

        // It slides in from the side, then only breathes. Not further back: there the porch across the street begins
        const tall = page.tall, calm = 1 - Math.exp(-this.since * 2.4), drift = Math.sin(time * 0.35) * 0.09;
        if (tall) { this.eye.set(X + drift + (calm - 1) * 0.6, 2.85, Z + 4.8); this.aim.set(X, 0.62, Z + 1.15); }
        else { this.eye.set(X - 0.5 + drift + (calm - 1) * 0.9, 1.15, Z + 5.1); this.aim.set(X - 0.27, 0.98, Z); }
        camera.fov = tall ? THREE.MathUtils.clamp(2 * Math.atan(0.39 / camera.aspect) * 180 / Math.PI, 56, 82) : Math.min(62, 2 * Math.atan((onPhone ? 1.04 : 0.96) / Math.max(1.2, camera.aspect)) * 180 / Math.PI);
        camera.position.copy(this.eye);
        camera.lookAt(this.aim);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();

        const places = tall ? TALL : WIDE, box = this.canvas;
        this.all.forEach((one, i) => {
            const { kid, model } = one, picked = i === chosen, place = places[i]!;
            const toX = X + place[0], toZ = Z + place[1] + (picked ? FORWARD * (tall ? 0.45 : 1) : 0), dx = toX - one.x, dz = toZ - one.z, far = Math.hypot(dx, dz);
            const speed = far < 0.02 ? 0 : Math.min(5, 0.5 + far * 4.5), step = Math.min(far, speed * dt);
            if (far > 0) { one.x += dx / far * step; one.z += dz / far * step; }
            kid.moved = far > 0.05 ? new Vec3(dx / far * speed, 0, dz / far * speed) : Vec3.zero;
            // Something to do now and then, each at another moment
            if (far < 0.05 && (one.next -= dt) < 0) {
                one.next = 5 + Math.random() * 6;
                const what = Math.random();
                if (what < 0.4) this.greet(one, Joy.Wave, 1.7); else if (what < 0.65) { one.glance = 1.6; one.turn = Math.random() < 0.5 ? 0.8 : -0.8; } else if (what < 0.85) kid.hop = HOP; else this.greet(one, Joy.Cheer, 1.3);
            }
            kid.hop = Math.max(0, kid.hop - dt);
            if ((one.joyful -= dt) <= 0) kid.joy = Joy.None;
            one.glance -= dt;
            const front = Math.atan2(camera.position.x - one.x, camera.position.z - one.z) + (one.glance > 0 ? one.turn : 0), way = far > 0.9 ? Math.atan2(dx, dz) : front;
            kid.facing = new Vec3(Math.sin(way), 0, Math.cos(way));
            kid.seat = 100 + i + (picked && set ? 5 : 0); // looks.ts: the next five wear the other clothes
            model.position.set(one.x, 0, one.z);
            model.rotation.y = way;
            showKid(kid, model, time, dt, sparks);
            if (picked) {
                this.ring.visible = true;
                this.ring.position.set(one.x, 0.04, one.z);
                this.ring.scale.setScalar(1 + Math.sin(time * 4) * 0.05);
            }
            // The button lies over the place where the kid stands: from above the head to the feet
            const at = (y: number) => { const p = this.spot.set(toX, y, toZ).project(camera); return [(p.x + 1) / 2 * box.clientWidth / page.z, (1 - p.y) / 2 * box.clientHeight / page.z] as const; };
            const [x, top] = at(HEIGHTS[i]!), [, foot] = at(0), high = foot - top, wide = Math.max(58, high * 0.52);
            const style = `translate(${(x - wide / 2).toFixed(1)}px, ${top.toFixed(1)}px)`;
            if (one.button.style.transform !== style) one.button.style.transform = style;
            const w = `${wide.toFixed(0)}px`, h = `${high.toFixed(0)}px`;
            if (one.button.style.width !== w) one.button.style.width = w;
            if (one.button.style.height !== h) one.button.style.height = h;
        });
        if (chosen < 0) this.ring.visible = false;
        return true;
    }
}
