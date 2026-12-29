// What only the Taya sees: dusty footprints that running kids leave for a few seconds, and the Taya's own hands.
import * as THREE from "three";
import { Mode, Role, type Kid } from "./kid.js";
import { Hands } from "./art/hands.js";
import { sunAt } from "./art/light.js";
import { whoIs } from "./figures.js";
import { LOUD } from "./tuning.js";

const MOST = 240, LASTS = 9;
const REACH_FROM = 5.2, REACH_FULL = 2.8; // meters: the hands start to reach, and reach fully
const smooth = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

export class Trail {
    private readonly mesh: THREE.InstancedMesh;
    private readonly prints = Array.from({ length: MOST }, () => ({ x: 0, z: 0, turn: 0, age: 99 }));
    private readonly last = new Map<number, { x: number; z: number; foot: number }>();
    private next = 0;
    private readonly hands = new Hands();
    private yaw = 0; private rested = 0; private caught = 0;

    constructor(scene: THREE.Scene, private readonly camera: THREE.Camera, _skin?: THREE.Material) {
        this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.17, 10).scale(0.65, 1.2, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff6a2a", transparent: true, opacity: 0.85, depthWrite: false }), MOST);
        this.mesh.frustumCulled = false;
        this.mesh.position.y = 0.04;
        scene.add(this.mesh, camera);
        camera.add(this.hands.group);
    }

    update(kids: Kid[], me: Kid | undefined, at: (k: Kid) => THREE.Vector3 | undefined, stride: number, dt: number): void {
        const hunter = !!me && me.role !== Role.Kid;
        for (const k of kids) {
            const p = at(k);
            if (!p || k.role !== Role.Kid || k.mode !== Mode.Free || k.hop > 0 || k.clean > 0) continue; // just rescued: no footprints
            const was = this.last.get(k.seat) ?? { x: p.x, z: p.z, foot: 1 };
            this.last.set(k.seat, was);
            const gone = Math.hypot(p.x - was.x, p.z - was.z);
            if (gone < 0.85) continue;
            const turn = Math.atan2(p.x - was.x, p.z - was.z);
            Object.assign(was, { x: p.x, z: p.z, foot: -was.foot });
            if (gone > 4 || Math.hypot(k.moved.x, k.moved.z) < LOUD) continue; // walking softly leaves nothing
            Object.assign(this.prints[this.next]!, { x: p.x + Math.cos(turn) * 0.14 * was.foot, z: p.z - Math.sin(turn) * 0.14 * was.foot, turn, age: 0 });
            this.next = (this.next + 1) % MOST;
        }
        this.mesh.visible = hunter;
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        this.prints.forEach((f, i) => {
            f.age += dt;
            const size = f.age > LASTS ? 0 : Math.min(1, (LASTS - f.age) / 3);
            if (hunter) this.mesh.setMatrixAt(i, m.compose(new THREE.Vector3(f.x, 0, f.z), q.setFromAxisAngle(up, f.turn), new THREE.Vector3(size, 1, size)));
        });
        this.mesh.instanceMatrix.needsUpdate = hunter;

        this.hands.group.visible = hunter && (me.stun <= 0.01 || me.steady > 0) && me.mode === Mode.Free;
        if (hunter) this.own(kids, me, at, stride, dt);
    }

    /** The Taya's own hands: how fast they go, and who is close enough to reach for. */
    private own(kids: Kid[], me: Kid, at: (k: Kid) => THREE.Vector3 | undefined, stride: number, dt: number): void {
        const camera = this.camera as THREE.PerspectiveCamera, eye = camera.position, ahead = camera.getWorldDirection(new THREE.Vector3()), flat = Math.hypot(ahead.x, ahead.z) || 1, ax = ahead.x / flat, az = ahead.z / flat;
        let near = 0, side = 0;
        for (const k of kids) {
            const p = at(k);
            if (!p || k.role !== Role.Kid || k.mode !== Mode.Free || k.safe > 0) continue;
            const dx = p.x - eye.x, dz = p.z - eye.z, far = Math.hypot(dx, dz), front = (dx * ax + dz * az) / (far || 1);
            const close = smooth((REACH_FROM - far) / (REACH_FROM - REACH_FULL)) * smooth((front - 0.6) / 0.25);
            if (close > near) { near = close; side = Math.max(-1, Math.min(1, (dz * ax - dx * az) / (far || 1) * 2)); }
        }
        const yaw = Math.atan2(ax, az), turned = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) / Math.max(dt, 0.004);
        this.yaw = yaw;
        if (me.rest > this.rested + 0.05) this.caught = 0.32; // touched someone just now
        this.rested = me.rest; this.caught = Math.max(0, this.caught - dt);
        const { base, set } = whoIs(me);
        this.hands.wear(base, set);
        this.hands.update({ speed: Math.hypot(me.moved.x, me.moved.z), stride, near: me.wind > 0 || me.mess > 0 ? Math.max(near, 0.85) : near, side, rise: 0, lunge: me.dash > 0 || (me.wind > 0 && me.wind < 0.12) ? 1 : 0, caught: this.caught > 0 ? 1 : 0, hop: me.hop > 0, slip: me.slip > 0, turn: Math.max(-8, Math.min(8, turned)), narrow: Math.min(1, (camera.aspect || 1) * 1.05), lit: sunAt(eye.x, eye.z), taya: me.role === Role.Taya }, dt);
    }
}
