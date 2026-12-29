// The light of late afternoon. Everything that is drawn reads its sun and its colors from here.
import * as THREE from "three";

/** Points to the sun: low in the west, so shadows are long. */
export const SUN = new THREE.Vector3(-13, 11, 8);
export const TO_SUN = SUN.clone().normalize();
export const SUN_COLOR = "#ffc98c";
export const SKY_COLOR = "#dcc4dc"; // what the shade is lit with from above
export const GROUND_COLOR = "#7d6072"; // and from below
export const HAZE = "#e3b79d"; // far things fade into this
export const SHADE = "#4f3b63"; // shadows are purple, never black

/** How much of the sun reaches a spot on the ground: 1 is all of it. The ground fills this in when it is painted. */
export const shade = { light: new Uint8ClampedArray(0), wide: 0, deep: 0, halfX: 1, halfZ: 1 };
export function sunAt(x: number, z: number): number {
    const i = Math.round((x + shade.halfX) / (2 * shade.halfX) * shade.wide), j = Math.round((z + shade.halfZ) / (2 * shade.halfZ) * shade.deep);
    if (i < 0 || j < 0 || i >= shade.wide || j >= shade.deep) return 1;
    return shade.light[j * shade.wide + i]! / 255;
}
