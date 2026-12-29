// Who looks like whom. Five kids and two sets of clothes for each. What a player chose is in the match (`Kid.look`); the
// others get what's left, always in the order of the seats, so every screen shows the same.
import type { Kid } from "./kid.js";

export const FACES = [new URL("./art/faces/totoy.webp", import.meta.url), new URL("./art/faces/buboy.webp", import.meta.url), new URL("./art/faces/kulas.webp", import.meta.url), new URL("./art/faces/inday.webp", import.meta.url), new URL("./art/faces/maya.webp", import.meta.url)].map(String);
/** A picture of one of the five. */
export const faceImage = (base: number) => { const img = new Image(); img.src = FACES[base]!; img.alt = ""; img.draggable = false; return img; };

export interface Look { base: number; set: number; name: string }
// A kid without a typed name is called after how they look: the first name goes with the first clothes, the second with the others
const CALLED = [["Totoy", "Dodong"], ["Buboy", "Popoy"], ["Kulas", "Junjun"], ["Inday", "Nene"], ["Maya", "Maymay"]];
/** The color of the shirt, to tell two of the same kid apart. */
export const SHIRTS = [["white", "light blue"], ["teal", "green"], ["blue", "white"], ["purple", "green"], ["pink", "light blue"]] as const;
const dealt = new Map<number, Look>();
let was = "";

/** Every frame, before the kids are drawn. */
export function dealLooks(kids: Kid[]): void {
    const now = kids.map((k) => `${k.seat}${k.playing ? "p" : "-"}${k.look}${k.nick}`).join("\n");
    if (now === was) return;
    was = now;
    const used = [0, 0, 0, 0, 0], all = [...kids].sort((a, b) => Number(b.playing) - Number(a.playing) || a.seat - b.seat);
    // No two alike, also when somebody typed one of these names
    const taken = new Set(kids.map((k) => k.nick.trim().toLowerCase()).filter(Boolean));
    const give = (k: Kid, base: number) => {
        const set = used[base]!++ % 2, first = CALLED[base]![set]!;
        let name = k.nick || first;
        if (!k.nick) { for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${first} ${i}`; taken.add(name.toLowerCase()); }
        dealt.set(k.seat, { base, set, name });
    };
    for (const k of all) if (k.look >= 0) give(k, k.look % 5);
    for (const k of all) if (k.look < 0) {
        let base = k.seat % 5;
        for (let i = 1; i < 5; i++) { const other = (k.seat + i) % 5; if (used[other]! < used[base]!) base = other; }
        give(k, base);
    }
}

/** Which of the five a kid is, and which set of clothes. */
export const lookOf = (kid: Kid): Look => dealt.get(kid.seat) ?? { base: kid.look >= 0 ? kid.look % 5 : kid.seat % 5, set: Math.floor(kid.seat / 5) % 2, name: kid.nick || CALLED[kid.seat % 5]![0]! };
