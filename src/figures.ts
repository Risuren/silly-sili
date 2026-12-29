// The kids on the street: one bending body each, with its outline and its shadow. Who they are is in art/cast.ts,
// how they move in art/moves.ts. This file makes them do what the match says.
import * as THREE from "three";
import { Bone, BONES, sculpt, WARDROBE } from "./art/cast.js";
import { slipper } from "./art/errands.js";
import { sunAt } from "./art/light.js";
import { Joy, Mover } from "./art/moves.js";
import { graphics } from "./art/quality.js";
import { coat, groundFor, inked, pressed, type Coat } from "./art/toon.js";
import { Hold, Mode, Role, type Kid } from "./kid.js";
import { lookOf } from "./looks.js";
import { join, paint } from "./paint.js";
import { BAG, BOTTLE, BOTTLES, BUCKET, ULING, CHICKEN, footShadow } from "./scenery.js";
import type { Sparks } from "./sparks.js";

const NEAR = matchMedia("(pointer: coarse)").matches ? 5 : 7.5; // closer than this a kid is drawn with a moving face and every finger
const SIZE = 1.1;

/** Which of the five a kid is, and which set of clothes: see looks.ts. */
export const whoIs = lookOf;

const ringShape = new THREE.RingGeometry(0.62, 0.72, 28).rotateX(-Math.PI / 2).translate(0, 0.05, 0);
const mine = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7 }), danger = new THREE.MeshBasicMaterial({ color: "#ff3a22", transparent: true, opacity: 0.7 });
const SLIPPER = join(slipper("#4aa6dc", "#ffd23d").map((g) => g.scale(1.5, 1.5, 1.5)));
const THINGS = [null, BAG, BOTTLE, CHICKEN, BUCKET, ULING, SLIPPER];
const ink = inked("#2a1a2e", 0.0048, 0), hunterInk = inked("#a01408", 0.0085, 1), minionInk = inked("#a01408", 0.006, 0.6), held = paint({ scale: 0.9, rim: 0.25 });

interface Parts { look: THREE.Group; rig: THREE.Skeleton; who: number; head: THREE.SkinnedMesh; body: THREE.SkinnedMesh; edges: THREE.SkinnedMesh[]; cast: THREE.SkinnedMesh; dark: { value: number }; bones: THREE.Bone[]; mover: Mover; coat: Coat; thing: THREE.Mesh; ring: THREE.Mesh; lit: number; hot: number; cold: number; slowed: number; turn: number; tilt: number; away: number; readonly stride: number; readonly steps: number }

export function kidModel(): THREE.Object3D {
    const root = new THREE.Group(), look = new THREE.Group(), bones = Array.from({ length: BONES }, () => new THREE.Bone()), { material, look: paintjob } = coat(), shadow = pressed();
    look.add(bones[0]!);
    const rig = new THREE.Skeleton(bones), empty = new THREE.BufferGeometry(); // showKid gives each its body
    const layer = (m: THREE.ShaderMaterial): THREE.SkinnedMesh => {
        const mesh: THREE.SkinnedMesh = new THREE.SkinnedMesh(empty, m);
        mesh.bind(rig, new THREE.Matrix4());
        mesh.frustumCulled = false; // a bent body reaches outside its still shape; whole kids are skipped in showKid
        mesh.visible = false;
        look.add(mesh);
        return mesh;
    };
    const head = layer(material), body = layer(material), headEdge = layer(ink), bodyEdge = layer(ink), cast = layer(shadow);
    body.onBeforeRender = (_r, _s, camera) => { (root.userData.parts as Parts).away = camera.position.distanceTo(root.position); };
    cast.onBeforeRender = (renderer, _s, camera) => groundFor(shadow, renderer, camera);
    const thing = new THREE.Mesh(BAG, held), ring = new THREE.Mesh(ringShape, mine);
    look.rotation.order = "YXZ";
    look.add(thing);
    root.add(look, footShadow(), ring);
    const mover = new Mover(bones);
    head.morphTargetInfluences = headEdge.morphTargetInfluences = mover.faces;
    root.userData.parts = {
        look, rig, who: -1, head, body, edges: [headEdge, bodyEdge], cast, dark: shadow.uniforms.dark as { value: number }, bones, mover, coat: paintjob, thing, ring, lit: 1, hot: 0, cold: 0, slowed: 0, turn: 0, tilt: 0, away: 5,
        get stride() { return mover.stride; }, get steps() { return mover.steps; },
    } satisfies Parts;
    return root;
}

const FIRE = [new THREE.Color("#ff5a14"), new THREE.Color("#ff9a24"), new THREE.Color("#ffd860")];
const WATER = [new THREE.Color("#5cc8ff"), new THREE.Color("#b8f0ff")];
const DUST = new THREE.Color("#8a7a68"), HOT = new THREE.Color("#ff6a40"), COLD = new THREE.Color("#8ad0ff");
const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
const wobble = (by: number) => (Math.random() - 0.5) * by;

/** Makes a kid's model match what the game says about it. Runs every frame. */
export function showKid(kid: Kid, model: THREE.Object3D, time: number, dt: number, sparks: Sparks): void {
    const m = model.userData.parts as Parts;
    model.visible = kid.mode !== Mode.Home;
    if (!model.visible) return;
    const joy = (kid as { joy?: Joy }).joy; // only the ones in lineup.ts have it
    const burning = kid.mode === Mode.Burning, hunter = kid.role !== Role.Kid, taya = kid.role === Role.Taya;
    const { base, set } = whoIs(kid), shape = sculpt(base), near = graphics.faces && m.away < NEAR, edge = taya ? hunterInk : hunter ? minionInk : ink;
    if (!shape) return; // still loading
    if (m.who !== base * 10 + set) { // somebody else's body: its bones, its clothes
        m.who = base * 10 + set;
        shape.rest.forEach((r, i) => { const b = m.bones[i]!; if (r.up >= 0) m.bones[r.up]!.add(b); b.position.copy(r.at); b.userData.slant = shape.slant[i]!; m.rig.boneInverses[i]!.copy(shape.inverse[i]!); });
        m.cast.geometry = shape.far;
        m.coat.wear(WARDROBE[base]![set]!);
        m.mover.fit(base, shape);
    }
    m.head.geometry = m.edges[0]!.geometry = shape.head;
    m.body.geometry = m.edges[1]!.geometry = near ? shape.body : shape.far;
    const lined = graphics.outlines || hunter;
    m.body.visible = true; m.edges[1]!.visible = lined;
    m.head.visible = near; m.edges[0]!.visible = near && lined;
    m.edges[0]!.material = m.edges[1]!.material = edge;
    m.coat.taya.value = taya ? 1 : hunter ? 0.6 : 0;
    m.ring.visible = (kid.isOwner && !kid.bot) || taya;
    m.ring.material = taya ? danger : mine;

    // Hot, frozen or in the shade: colors slide over, they don't switch
    const ease = (rate: number) => 1 - Math.exp(-dt * rate), { x, z } = model.position;
    m.hot += ((burning ? 0.42 + Math.sin(time * 6) * 0.12 : kid.sting > 0 || (kid.role === Role.Kid && kid.tags > 0) ? 0.16 : 0) - m.hot) * ease(9);
    m.cold += ((kid.slow > 0 ? 0.55 : 0) - m.cold) * ease(9);
    m.coat.tint.copy(m.cold > m.hot ? COLD : HOT);
    m.coat.tinted.value = Math.max(m.hot, m.cold);
    m.coat.glow.setRGB(m.hot * 0.16, m.hot * 0.03, 0);
    m.lit += (sunAt(x, z) - m.lit) * ease(12);
    m.coat.lit.value = 0.25 + 0.75 * m.lit;
    m.dark.value = 0.42 * m.lit;
    m.cast.visible = graphics.shadows && m.lit > 0.08;

    // The body turns softly, and says how fast it is turning: the lean and the hair come from that
    const speed = Math.hypot(kid.moved.x, kid.moved.z), hopping = kid.hop > 0, through = hopping ? 1 - kid.hop / kid.hopTime : -1;
    const facing = Math.atan2(kid.facing.x, kid.facing.z), off = Math.atan2(Math.sin(facing - m.turn), Math.cos(facing - m.turn));
    m.turn += off * ease(14);
    const twist = Math.atan2(Math.sin(m.turn - facing), Math.cos(m.turn - facing));
    m.tilt += (off * 14 - m.tilt) * ease(10);
    m.mover.update(time, dt, {
        speed, hunter, burning, calling: kid.call > 0 || kid.wind > 0, helping: kid.helps, busy: kid.busy || kid.bangs || kid.mess > 0, carrying: kid.hold !== Hold.Nothing, dashing: kid.dash > 0, hop: through,
        slipping: kid.slip > 0, stunned: kid.stun > 0 && !hopping, seat: kid.seat, turning: m.tilt, frozen: kid.slow > 0, scared: kid.boost > 0, joy: joy ?? Joy.None,
    });
    const moving = speed > 0.6 && !hopping && !burning;
    const size = SIZE * (taya ? 1.08 : 1), tall = m.mover.squash, broad = 1 / Math.sqrt(tall);
    m.look.scale.set(size * broad, size * tall, size * broad);
    m.look.position.y = hopping ? Math.sin(through * Math.PI) * (joy !== undefined ? 0.3 : hunter ? 0.75 : 0.95) : 0;
    m.look.rotation.set(kid.slip > 0 ? -0.9 : 0, kid.slip > 0 ? time * 9 : twist, 0);
    m.look.visible = kid.safe <= 0 || Math.sin(time * 25) > -0.3;
    const thing = kid.hold === Hold.Suka ? BOTTLES[kid.goods]! : THINGS[kid.hold];
    m.thing.visible = !!thing;
    if (thing) {
        const hips = m.bones[Bone.Hips]!.position, sway = Math.sin(m.mover.stride * 2 - 0.6) * 0.02;
        m.thing.geometry = thing;
        m.thing.position.set(0, hips.y + (kid.hold === Hold.Chicken ? -0.08 : 0.1) + sway, 0.42);
        m.thing.rotation.set(0, 0, kid.hold === Hold.Chicken ? Math.sin(time * 16) * 0.2 : Math.sin(m.mover.stride - 0.5) * 0.07);
    }

    // Sparks. `often` a second, whatever the frame rate.
    const emit = (often: number, make: () => void) => { for (let n = often * dt; n > 0; n--) if (n >= 1 || Math.random() < n) make(); };
    if (burning) { // little puffs of fire from the mouth
        const f = kid.facing;
        emit(11, () => sparks.add(x + f.x * 0.45 + wobble(0.15), 1.1, z + f.z * 0.45 + wobble(0.15), f.x * 1.6 + wobble(0.8), 0.9, f.z * 1.6 + wobble(0.8), any(FIRE), 0.55, 0.55, -2.5));
    }
    else if (kid.sting > 0) emit(5, () => sparks.add(x + kid.facing.x * 0.4, 1.15, z + kid.facing.z * 0.4, kid.facing.x + wobble(0.5), 1, kid.facing.z + wobble(0.5), any(FIRE), 0.35, 0.5, -2.5)); // burnt lips
    if (kid.cool > 0) emit(60, () => sparks.add(x + wobble(0.4), 1.9, z + wobble(0.4), wobble(0.5), -0.5, wobble(0.5), any(WATER), 0.4, 0.5, 7));
    if (kid.slow > m.slowed + 1) for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, fast = 2 + Math.random() * 3; sparks.add(x, 1.2, z, Math.cos(a) * fast, 2 + Math.random() * 2, Math.sin(a) * fast, any(WATER), 0.4, 0.7, 10); }
    m.slowed = kid.slow;
    if (kid.slow > 0 || kid.safe > 0) emit(16, () => sparks.add(x + wobble(0.6), 1.3, z + wobble(0.6), 0, 0, 0, any(WATER), 0.25, 0.6, 6));
    if (moving && speed > 4) emit(kid.dash > 0 || kid.boost > 0 ? 34 : 10, () => sparks.add(x + wobble(0.4), 0.1, z + wobble(0.4), wobble(0.6), 0.5, wobble(0.6), DUST, 0.45, 0.5, 0));
}

/** Where a kid's steps are, for the camera and the sound of running. */
export const strideOf = (model: THREE.Object3D | null | undefined) => (model?.userData.parts as Parts | undefined) ?? { stride: 0, steps: 0 };
