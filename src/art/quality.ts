// How rich the picture is. The full look is the default; players with a slow phone can choose a lighter one in the
// settings. Nothing here changes the match: everybody sees as far, and the same dangers, on every level.

export interface Graphics {
    /** How many pixels are drawn, as a part of the full number. */
    sharp: number;
    /** Kids close by with a moving face and every finger, or the simpler body always. */
    faces: boolean;
    /** The dark line around the Tropa. The Taya's red one always stays: it is a warning. */
    outlines: boolean;
    /** The kids' long shadows. The round one under their feet always stays. */
    shadows: boolean;
    /** Small things on the street also far away, or only close by. */
    details: boolean;
    /** All sparks and dust, or half. */
    sparks: boolean;
}
export type Level = "full" | "medium" | "light";
export const LEVELS: Record<Level, Graphics> = {
    full: { sharp: 1, faces: true, outlines: true, shadows: true, details: true, sparks: true },
    medium: { sharp: 0.8, faces: true, outlines: true, shadows: false, details: false, sparks: true },
    light: { sharp: 0.6, faces: false, outlines: false, shadows: false, details: false, sparks: false },
};

const KEY = "anghang.graphics";
const listeners: (() => void)[] = [];

function saved(): Graphics {
    const now = { ...LEVELS.full };
    try {
        const old = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
        for (const k of Object.keys(now) as (keyof Graphics)[]) if (typeof old[k] === typeof now[k]) (now as Record<string, unknown>)[k] = old[k];
    } catch { /* no memory in this browser, or something strange in it: the full look */ }
    now.sharp = Math.max(0.5, Math.min(1, now.sharp || 1));
    return now;
}

/** What is chosen now. Read it every frame; change it with `setGraphics`. */
export const graphics: Graphics = saved();

export function setGraphics(change: Partial<Graphics>): void {
    Object.assign(graphics, change);
    try { localStorage.setItem(KEY, JSON.stringify(graphics)); } catch { /* then it lasts until the page closes */ }
    for (const tell of listeners) tell();
}
export const onGraphics = (tell: () => void): void => { listeners.push(tell); };

/** The level that is chosen, or nothing when somebody mixed their own. */
export const level = (): Level | undefined => (Object.keys(LEVELS) as Level[]).find((l) => (Object.keys(graphics) as (keyof Graphics)[]).every((k) => LEVELS[l][k] === graphics[k]));
