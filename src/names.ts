// What we call people on the page.
import type { Kid } from "./kid.js";
import { lookOf } from "./looks.js";

/** The side that isn't the Taya. One place, so it's easy to change. */
export const TEAM = "Tropa";

/** The name they typed, or a bot's own, which goes with how it looks. */
export const nameOf = (k: Kid) => k.nick || lookOf(k).name;
