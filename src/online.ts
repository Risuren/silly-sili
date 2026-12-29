// Quick Play: finds a room with other people in it, or puts a new one on the list. PurrNet's lobby service keeps that
// list; the match itself runs in an ordinary room. Everything here may fail: then you simply play with bots.
import { Session } from "@purrnet/cheetah";
import { MOST_PLAYERS } from "./tuning.js";

/** The PUBLIC key of the PurrNet project (pk_pub_...). It comes from the file .env: see .env.example. Never put a secret key (sk_...) there. */
export const PROJECT_KEY: string = import.meta.env.VITE_PURRNET_KEY ?? "";

const SITE = "https://purrnet.dev/api/lobby";
/** Only pages of the same build can play together, so they have a list of their own. The built file's name has its hash. */
const BUILD = new URL(import.meta.url).pathname.split("/").pop()!.slice(0, 60);

interface Listed { id: string; playerCount: number; maxPlayers: number; createdAt: number | string; metadata?: Record<string, string> }
interface Seat { id: string; token: string; since: number }

let session = "", seat: Seat | null = null, beat = 0;

async function ask<T>(method: string, path: string, body?: unknown, token = seat?.token, last = false): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${PROJECT_KEY}`, "X-Purr-Scope": import.meta.env.DEV ? "development" : "production", "X-Purr-Lobby-Compatibility": BUILD };
    if (session) headers["X-Player-Session"] = session;
    if (token) headers["X-Player-Token"] = token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const answer = await fetch(SITE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), keepalive: last, signal: last ? undefined : AbortSignal.timeout(6000) });
    if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${(await answer.text()).slice(0, 200)}`);
    return await answer.json() as T;
}

/** A player nobody has to sign up for: a random number this browser keeps. */
async function signIn(): Promise<void> {
    if (session) return;
    let id = "";
    try { id = localStorage.getItem("player") ?? ""; } catch { /* a private window */ }
    if (!id) {
        id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
        try { localStorage.setItem("player", id); } catch { /* the same */ }
    }
    session = (await ask<{ sessionToken: string }>("POST", "/auth", { provider: "system-uuid", credentials: { deviceId: id, displayName: "Player" } })).sessionToken;
}

const age = (l: { createdAt: number | string }) => typeof l.createdAt === "number" ? l.createdAt : Date.parse(l.createdAt);
/** Rooms with people and a free seat, the fullest first. */
async function rooms(): Promise<Listed[]> {
    const { lobbies } = await ask<{ lobbies: Listed[] }>("GET", "");
    return lobbies.filter((l) => l.metadata?.room && l.playerCount > 0 && l.playerCount < MOST_PLAYERS && l.id !== seat?.id).sort((a, b) => b.playerCount - a.playerCount || age(a) - age(b));
}

function sit(id: string, token: string, since: number): void {
    seat = { id, token, since };
    clearInterval(beat);
    // The service forgets who says nothing for 30 seconds
    beat = window.setInterval(() => void ask("GET", `/${id}`).catch((e: Error) => { if (/ (403|404) /.test(e.message)) stopBeat(); }), 10000);
}
function stopBeat(): void { clearInterval(beat); seat = null; }

/** Off the list: this player left the room. */
export function leaveList(closing = false): void {
    const was = seat;
    stopBeat();
    if (was) void ask("POST", `/${was.id}/leave`, undefined, was.token, closing).catch(() => { /* it forgets us by itself */ });
}
addEventListener("pagehide", () => leaveList(true));

/** Tries to get into one of these rooms. */
async function into(list: Listed[]): Promise<boolean> {
    for (const l of list.slice(0, 3)) {
        try {
            const { playerToken } = await ask<{ playerToken: string }>("POST", `/${l.id}/join`);
            sit(l.id, playerToken, age(l));
            if ((await Session.join(l.metadata!.room!)).ok) return true;
        } catch (e) { console.warn("Quick Play:", (e as Error).message); }
        leaveList();
    }
    return false;
}

/** Into a room with others, or into a new one that others can find. False: neither worked. */
export async function findRoom(): Promise<boolean> {
    if (!PROJECT_KEY) return false;
    try {
        await signIn().catch((e) => { session = ""; throw e; });
        if (await into(await rooms())) return true;
        const opened = await Session.open();
        if (!opened.ok) return false;
        const made = await ask<{ id: string; playerToken: string; createdAt: number | string }>("POST", "", { name: "Quick Play", maxPlayers: MOST_PLAYERS, visibility: "public", metadata: { room: opened.room } }, "");
        sit(made.id, made.playerToken, age(made));
        return true;
    } catch (e) {
        console.warn("Quick Play:", (e as Error).message);
        return !!Session.room; // in a room that isn't listed: still good for a round with bots
    }
}

/** Two who press at the same moment each make a room. Whoever is alone in the newer one moves to the older. */
export async function moveOver(): Promise<boolean> {
    if (!seat) return false;
    const { since, id } = seat;
    const older = (await rooms().catch(() => [])).filter((l) => age(l) < since || (age(l) === since && l.id < id));
    if (!older.length || seat?.id !== id) return false;
    leaveList();
    return into(older);
}
