// The five kids of the barkada, sculpted in Blender and packed into one small file each (art/kids). This file reads
// them, and says which clothes each one wears. Our own designs.
import * as THREE from "three";

export const NAMES = ["Totoy", "Buboy", "Kulas", "Inday", "Maya"] as const;
const FILES = [new URL("./kids/totoy.bin", import.meta.url), new URL("./kids/buboy.bin", import.meta.url), new URL("./kids/kulas.bin", import.meta.url), new URL("./kids/inday.bin", import.meta.url), new URL("./kids/maya.bin", import.meta.url)];

export const enum Bone {
    Hips = 0, Chest = 1, Head = 2, Hair = 3, ArmL = 4, ArmR = 5, ForeL = 6, ForeR = 7, HandL = 8, HandR = 9, ThighL = 10, ThighR = 11, ShinL = 12, ShinR = 13, FootL = 14, FootR = 15,
    EyeL = 16, EyeR = 17, LidUL = 18, LidUR = 19, LidLL = 20, LidLR = 21, Tail = 22, HemF = 23, HemB = 24, HemL = 25, HemR = 26, ShortL = 27, ShortR = 28, Knot = 29, GripL = 30, GripR = 31,
}
export const BONES = 32;
/** The faces a kid can pull. Any mix of them works. */
export const enum Face { Smile = 0, Laugh = 1, Grit = 2, Oh = 3, Frown = 4, Smirk = 5, Angry = 6, Worry = 7 }
export const FACES = 8;

export interface Sculpt {
    hand: THREE.BufferGeometry; slant: number[]; head: THREE.BufferGeometry; body: THREE.BufferGeometry; far: THREE.BufferGeometry;
    rest: { up: number; at: THREE.Vector3 }[]; inverse: THREE.Matrix4[];
    thigh: number; shin: number; sole: number; hip: number;
}
interface Header { bones: { up: number; at: [number, number, number]; turn: number }[]; meshes: Shape[] }

type Shape = Record<string, [number, number]> & { count: number; mor?: [number, number][]; mno?: [number, number][] };
/** One body out of a packed file. `start` is where its numbers begin. */
export function shapeOf(data: ArrayBuffer, start: number, m: Shape): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const floats = (at: [number, number], big: boolean, scale: number) => { const raw = big ? new Int16Array(data, start + at[0], at[1]) : new Int8Array(data, start + at[0], at[1]), out = new Float32Array(at[1]); for (let i = 0; i < out.length; i++) out[i] = raw[i]! * scale; return out; };
    g.setAttribute("position", new THREE.BufferAttribute(floats(m.pos!, true, 2.2 / 32767), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(floats(m.nor!, false, 1 / 127), 3));
    g.setAttribute("paint", new THREE.BufferAttribute(new Uint8Array(data, start + m.col![0], m.col![1]), 4, true));
    g.setAttribute("part", new THREE.BufferAttribute(new Float32Array(new Uint8Array(data, start + m.part![0], m.part![1])), 1));
    g.setAttribute("rest", new THREE.BufferAttribute(floats(m.rest!, true, 1.5 / 32767), 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(data, start + m.skin![0], m.skin![1]), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(data, start + m.weight![0], m.weight![1]), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, start + m.index![0], m.index![1]), 1));
    if (m.mor) {
        g.morphTargetsRelative = true;
        g.morphAttributes.position = m.mor.map((at) => new THREE.BufferAttribute(floats(at, true, 0.25 / 32767), 3));
        g.morphAttributes.normal = m.mno!.map((at) => new THREE.BufferAttribute(floats(at, false, 2 / 127), 3));
    }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 3);
    return g;
}

function read(data: ArrayBuffer): Sculpt {
    const long = new DataView(data).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, long))) as Header, start = 8 + long;
    const world = head.bones.map((b) => new THREE.Matrix4().compose(new THREE.Vector3(...b.at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), b.turn), new THREE.Vector3(1, 1, 1)));
    const shapes = head.meshes.map((m) => shapeOf(data, start, m));
    const p = new THREE.Vector3(), rest = head.bones.map((b, i) => ({ up: b.up, at: b.up < 0 ? new THREE.Vector3(...b.at) : p.setFromMatrixPosition(world[i]!).clone().applyMatrix4(world[b.up]!.clone().invert()) }));
    const at = (b: Bone) => new THREE.Vector3(...head.bones[b]!.at);
    // The lids keep their slant: undo it in the still pose, so that turning them around x closes the eye
    return { hand: shapes[3]!, slant: head.bones.map((b) => b.turn), head: shapes[0]!, body: shapes[1]!, far: shapes[2]!, rest, inverse: world.map((m) => m.clone().invert()), thigh: at(Bone.ThighR).y - at(Bone.ShinR).y, shin: at(Bone.ShinR).y - at(Bone.FootR).y, sole: at(Bone.FootR).y, hip: at(Bone.Hips).y };
}

const ready: (Sculpt | undefined)[] = [];
export const sculpt = (base: number): Sculpt | undefined => ready[base];
/** Loads while the menu shows. */
export const loaded = Promise.all(FILES.map(async (file, i) => { const answer = await fetch(file); if (!answer.ok) throw new Error(`Could not load ${NAMES[i]}: ${answer.status}`); ready[i] = read(await answer.arrayBuffer()); }));

/** Colors by part: skin, hair, shirt, its hem, shorts, their hem, soles, straps, hair tie. No red and no strong yellow: red is the Taya. */
export interface Clothes { colors: string[]; print: Print; ink: string }
export const enum Print { Plain = 0, Bands = 1, Number = 2, Star = 3, Chest = 4 }
const SKIN = ["#cd9160", "#e0ae80", "#b67c57", "#c68c60", "#dba67b"], HAIR = ["#4a322b", "#3d2c2a", "#38303a", "#503026", "#5e3a2c"];
const wear = (base: number, shirt: string, trim: string, shorts: string, cuff: string, shoe: string, strap: string, tie: string, print: Print, ink: string): Clothes => ({ colors: [SKIN[base]!, HAIR[base]!, shirt, trim, shorts, cuff, shoe, strap, tie], print, ink });
/** Two sets for each kid: the second is for the second player with the same kid. */
export const WARDROBE: Clothes[][] = [
    [wear(0, "#f1ebde", "#3f8fc4", "#3f7a68", "#e9efe4", "#3f8fc4", "#f1ece0", "#5cc4b4", Print.Plain, "#3f8fc4"), wear(0, "#8fc4dc", "#f4f1e8", "#6a5a86", "#cfc4e4", "#6a5a86", "#f4f1e8", "#5cc4b4", Print.Chest, "#f4f1e8")],
    [wear(1, "#4f9fae", "#2f6d80", "#9a8a70", "#7c6b54", "#6a5a4c", "#d8c8a8", "#5cc4b4", Print.Star, "#eef4ee"), wear(1, "#8a9a5c", "#e6ead0", "#4a5470", "#6c7896", "#4a5470", "#e6ead0", "#5cc4b4", Print.Bands, "#e6ead0")],
    [wear(2, "#4a68b0", "#eef0f4", "#3b4058", "#eef0f4", "#33405e", "#e4e8ee", "#5cc4b4", Print.Number, "#eef0f4"), wear(2, "#e9ebee", "#5a7a5e", "#47604c", "#e9ebee", "#47604c", "#e4e8ee", "#5cc4b4", Print.Number, "#47604c")],
    [wear(3, "#a98bd0", "#f3ecf4", "#5b7eb4", "#a9c2e4", "#8f7ac0", "#efe8f4", "#8f7ac0", Print.Bands, "#f3ecf4"), wear(3, "#5cb4a0", "#f0f6ee", "#7a6a8c", "#b0a2c2", "#7a6a8c", "#f0f6ee", "#8f7ac0", Print.Chest, "#f0f6ee")],
    [wear(4, "#e79ab4", "#fbeff0", "#6a5f96", "#8a80b8", "#4fb3a4", "#f3ecf4", "#5cc4b4", Print.Star, "#fbeff0"), wear(4, "#a4c8e4", "#f6f4f8", "#c07a9c", "#e6b8cc", "#c07a9c", "#f6f4f8", "#c07a9c", Print.Bands, "#f6f4f8")],
];
