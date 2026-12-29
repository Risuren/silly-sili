// Everything you hear. The files are in public/sounds (where they come from: CREDITS.md there).
// A file that is missing or not loaded yet is replaced by a short sound made with code.
type Where = { x: number; z: number } | undefined;
type Kind = "music" | "effects";

const FILES = ["chant-sili", "chant-tubig", "chant-sili-all", "chant-tubig-all", "sili-all", "step-1", "step-2", "step-3", "step-4", "taya-1", "taya-2", "taya-3", "taya-4", "good", "bad", "done", "safe", "saved", "tag", "home", "clap", "coins", "hen", "crate", "smash", "splash", "pump", "sweep", "pin",
    "gigil", "chili", "chiliHit", "sniff", "tsinelas", "slap", "gate-1", "gate-2", "fence", "sili-1", "sili-2", "sili-3", "tubig-1", "tubig-2", "tubig-3", "maanghang-1", "maanghang-2", "malamig-1", "malamig-2", "nanay-uwi", "nanay-tatlo", "nena-suka",
    "music-menu", "music-hapon", "music-chase", "music-gates", "music-win", "music-lose", "street"];
const SONG = FILES.slice(0, 5); // these first: a round starts with them
/** Each kid's own voice, in the order of looks.ts. Their own recordings are listed in public/sounds/voices.json as { "totoy": { "sili": 3 } }
 *  for the files totoy-sili-1.mp3 to -3. Without those everybody uses the shared ones. */
const CAST = ["totoy", "buboy", "kulas", "inday", "maya"], SHARED: Record<string, number> = { sili: 3, maanghang: 2, tubig: 3, malamig: 2 };
let own: Record<string, Record<string, number>> = {};
const MOST = 12; // sounds at once: more only costs a phone time
const MARGIN = 0.1; // each loop has this much extra at both ends, so that no seam is heard

let audio: AudioContext | null = null;
let master: GainNode, effects: GainNode, music: GainNode, under: GainNode;
let nextBeat = 0, playing = 0, quietUntil = 0;

// ---- What the player chose, remembered
const read = (key: string, other: string) => { try { return localStorage.getItem(key) ?? other; } catch { return other; } }; // a private window
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* then until the page closes */ } };
let silent = read("anghang.silent", "0") === "1";
const share = (key: string, usual: number) => { const v = parseFloat(read(key, "")); return v >= 0 && v <= 1 ? v : usual; };
const levels: Record<Kind, number> = { music: share("anghang.music", 0.6), effects: share("anghang.effects", 0.9) };

export const muted = (): boolean => silent;
export function mute(on: boolean): void { silent = on; keep("anghang.silent", on ? "1" : "0"); mix(); }
/** From 0 to 1. Voices follow the effects. */
export const volume = (kind: Kind): number => levels[kind];
export function setVolume(kind: Kind, value: number): void { levels[kind] = Math.min(1, Math.max(0, value)); keep(`anghang.${kind}`, String(levels[kind])); mix(); }

const slide = (gain: GainNode, to: number, seconds = 0.08) => { if (audio) gain.gain.setTargetAtTime(to, audio.currentTime, seconds); };
function mix(): void {
    if (!audio) return;
    slide(master, silent ? 0 : 1, 0.03);
    slide(effects, levels.effects ** 1.5); // an ear hears half the slider as half as loud
    slide(music, levels.music ** 1.5 * 0.75);
}

// ---- Loading: the bytes once the menu shows, made ready to play after the first touch
const bytes = new Map<string, Promise<ArrayBuffer | null>>(), ready = new Map<string, AudioBuffer>();
const taken = new Set<string>(), failed = new Set<string>();
let loading = false;
/** Can the song at the start be heard? Also true when it never will be. */
export const songReady = (): boolean => silent || !audio || SONG.every((name) => ready.has(name) || failed.has(name));
/** Called when the menu shows. A few at a time, so the game itself stays quick. */
export async function loadSounds(): Promise<void> {
    if (loading) return;
    loading = true;
    try { own = await fetch(`${import.meta.env.BASE_URL}sounds/voices.json`).then((r) => r.json()); } catch { /* only the shared voices */ }
    for (const who of Object.keys(own)) for (const [what, count] of Object.entries(own[who]!)) for (let i = 1; i <= count; i++) FILES.unshift(`${who}-${what}-${i}`);
    const line = [...SONG, ...FILES.filter((name) => !SONG.includes(name))];
    const next = async (): Promise<void> => {
        for (let name = line.shift(); name; name = line.shift()) {
            const got = fetch(`${import.meta.env.BASE_URL}sounds/${name}.mp3`).then((r) => r.ok && !r.headers.get("content-type")?.includes("html") ? r.arrayBuffer() : null).catch(() => null);
            bytes.set(name, got);
            await got;
            if (audio) await prepare(name);
        }
    };
    await Promise.all([next(), next(), next()]);
}

/** Makes one file ready to play. */
async function prepare(name: string): Promise<void> {
    const packed = bytes.get(name);
    if (!audio || !packed || taken.has(name)) return;
    taken.add(name);
    const data = await packed;
    bytes.set(name, Promise.resolve(null)); // the packed one is not needed again
    try { ready.set(name, await audio.decodeAudioData(data!)); } catch { failed.add(name); } // the made-up sound stays
}
/** Everything that has arrived so far; what comes later is prepared at once. */
async function decode(): Promise<void> { for (const name of [...bytes.keys()]) await prepare(name); }

/** Browsers allow sound only after a tap or a key. */
export function unlockSound(): void {
    if (!audio) {
        try { audio = new AudioContext(); } catch { return; }
        [master, effects, music, under] = [audio.createGain(), audio.createGain(), audio.createGain(), audio.createGain()];
        const guard = audio.createDynamicsCompressor(); // many sounds together never crackle
        guard.threshold.value = -10; guard.ratio.value = 8; guard.attack.value = 0.004; guard.release.value = 0.16;
        effects.connect(master);
        under.connect(music).connect(master);
        master.connect(guard).connect(audio.destination);
        mix();
        void loadSounds(); // no time to wait for the menu now
        void decode();
    }
    if (audio.state !== "running" && !document.hidden) void audio.resume();
}
document.addEventListener("visibilitychange", () => { if (audio) void (document.hidden ? audio.suspend() : audio.resume()); });

// ---- Where the listener is
const ear = { x: 0, z: 0, rightX: 1, rightZ: 0 };
/** Each frame: where they are, and which way is right for them. */
export function listen(x: number, z: number, rightX: number, rightZ: number): void { Object.assign(ear, { x, z, rightX, rightZ }); }

interface How { at?: Where; loud?: number; far?: number; pitch?: number; duck?: number; keep?: boolean; from?: number }
let began: { gain: GainNode; seconds: number } | null = null; // what the last play() really started
/** Plays a file. False when it can't: then the caller makes something up. `far`: from this distance on it's silent. */
function play(name: string, { at, loud = 1, far = 26, pitch = 0.05, duck = 0, keep = false, from = 0 }: How = {}): boolean {
    began = null;
    if (!audio || silent || audio.state !== "running") return true;
    const file = ready.get(name);
    if (!file) return false;
    if (playing >= MOST && !keep) return true;
    let side = 0;
    if (at) {
        const dx = at.x - ear.x, dz = at.z - ear.z, away = Math.hypot(dx, dz);
        if (away >= far) return true;
        loud *= (1 - Math.max(0, away - 2) / (far - 2)) ** 1.6;
        side = (dx * ear.rightX + dz * ear.rightZ) / Math.max(3, away) * 0.8;
    }
    const source = audio.createBufferSource(), gain = audio.createGain();
    source.buffer = file;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitch;
    gain.gain.value = loud;
    source.connect(gain);
    if (side && audio.createStereoPanner) { const pan = audio.createStereoPanner(); pan.pan.value = side; gain.connect(pan).connect(effects); } else gain.connect(effects);
    source.start(0, from);
    if (import.meta.env.DEV) heard.push(`${name}${at ? ` ${side.toFixed(1)} ${loud.toFixed(2)}` : ""} @${audio.currentTime.toFixed(1)}`);
    playing++;
    began = { gain, seconds: file.duration - from };
    source.onended = () => { playing--; };
    if (duck > 0 && loud > 0.15) quiet(duck, file.duration - from);
    return true;
}

/** The music steps back while something important is heard. */
function quiet(to: number, seconds: number): void {
    const now = audio!.currentTime;
    if (now + seconds < quietUntil) return;
    quietUntil = now + seconds;
    under.gain.cancelScheduledValues(now);
    under.gain.setTargetAtTime(to, now, 0.04);
    under.gain.setTargetAtTime(1, quietUntil, 0.35);
}

// ---- Sounds made with code, for when a file is missing
function tone(wait: number, from: number, to: number, seconds: number, loud: number, kind: OscillatorType = "sine"): void {
    if (!audio || silent || audio.state !== "running") return;
    const start = audio.currentTime + wait, wave = audio.createOscillator(), gain = audio.createGain();
    wave.type = kind;
    wave.frequency.setValueAtTime(from, start);
    wave.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(loud, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    wave.connect(gain).connect(effects);
    wave.start(start);
    wave.stop(start + seconds + 0.02);
}
const notes = (all: number[], gap: number, long: number, loud: number) => all.forEach((f, i) => tone(i * gap, f, f * 1.02, long, loud, "triangle"));

// The same one is never picked twice in a row
const lastPick = new Map<string, number>();
function pick(name: string, count: number): string {
    let i = 1 + Math.floor(Math.random() * count);
    if (count > 1 && i === lastPick.get(name)) i = i % count + 1;
    lastPick.set(name, i);
    return `${name}-${i}`;
}

/** What a kid says, `who` from 0 to 4. False when nobody has recorded it. */
function voice(what: string, who: number, how: How): boolean {
    const name = CAST[who] ?? CAST[0]!, count = own[name]?.[what];
    if (count) return play(pick(`${name}-${what}`, count), { pitch: 0, ...how });
    return !!SHARED[what] && play(pick(what, SHARED[what]!), { pitch: 0, ...how });
}

// One voice at a time. Your own lines come first, then the Taya's "Sili!", then the others, and the grown-ups before all.
// A line that has to wait is left out: said late it would be wrong. The marks on the screen still show who needs help.
const enum Turn { Friend = 1, Taya = 2, Mine = 3, Grown = 4 }
const REST = 1.5; // silence before a friend speaks again, whoever spoke last
const AGAIN: Record<string, number> = { sili: 4, tubig: 8 }, AGAIN_USUAL = 10; // seconds before friends repeat a line
const AGAIN_MINE: Record<string, number> = { sili: 2, tubig: 0 }, AGAIN_MINE_USUAL = 6;
const said = new Map<string, number>();
let talk = { until: -9, turn: 0, gain: null as GainNode | null };
/** `start` plays the line. False when there is no file for it. */
function speak(what: string, turn: Turn, start: () => boolean): boolean {
    if (!audio) return true;
    const now = audio.currentTime, mine = turn >= Turn.Mine, busy = now < talk.until;
    if (busy ? turn <= talk.turn : !mine && now < talk.until + (turn === Turn.Friend ? REST : 0)) return true;
    if (turn < Turn.Grown && now - (said.get(what) ?? -99) < (mine ? AGAIN_MINE[what] ?? AGAIN_MINE_USUAL : AGAIN[what] ?? AGAIN_USUAL)) return true;
    const cut = busy ? talk.gain : null, found = start(), line = began as { gain: GainNode; seconds: number } | null;
    if (!line || line.gain.gain.value < 0.05) return found; // too far away to count
    cut?.gain.setTargetAtTime(0, now, 0.05);
    talk = { until: now + line.seconds, turn, gain: line.gain };
    said.set(what, now);
    return found;
}
/** A kid's line, quieter when it isn't yours. */
const say = (what: string, who: number, turn: Turn, how: How) => speak(what, turn, () => voice(what, who, turn === Turn.Mine ? { duck: 0.5, ...how } : { duck: 0.75, ...how, loud: (how.loud ?? 1) * 0.65 }));

export const sounds = {
    // Hints for the player
    good: () => { if (!play("good", { loud: 0.8 })) tone(0, 520, 780, 0.09, 0.16, "triangle"); },
    bad: () => { if (!play("bad", { loud: 0.6 })) tone(0, 190, 90, 0.25, 0.22, "sawtooth"); },
    done: () => { if (!play("done", { pitch: 0, duck: 0.6 })) notes([523, 659, 784], 0.1, 0.22, 0.2); },
    saved: () => { if (!play("saved", { pitch: 0, loud: 0.7 })) notes([700, 930, 1240], 0.07, 0.15, 0.16); },
    tag: () => { if (!play("tag", { pitch: 0, loud: 0.75, duck: 0.4 })) tone(0, 900, 160, 0.4, 0.22, "sawtooth"); },
    sting: () => { if (!ready.has("sili-1")) { tone(0, 1300, 500, 0.16, 0.2, "sawtooth"); tone(0.1, 500, 900, 0.14, 0.14, "triangle"); } }, // else the Taya's own "Sili!" is heard
    home: () => { if (!play("home", { pitch: 0, duck: 0.3, keep: true })) notes([392, 392, 523], 0.22, 0.3, 0.26); },
    // The song at the start
    rhyme: (near: number) => { if (!play("clap", { loud: 0.06 + near * near * 0.7 })) tone(0, 900, 240, 0.05, 0.02 + near * near * 0.2, "square"); },
    clap: (strong: boolean) => { if (!play("clap", { loud: strong ? 0.4 : 0.22 })) { tone(0, 900, 240, 0.05, strong ? 0.3 : 0.18, "square"); tone(0.012, 1700, 500, 0.05, strong ? 0.2 : 0.12, "sawtooth"); } },
    safe: () => { if (!play("safe", { loud: 0.7 })) notes([700, 1050], 0.09, 0.2, 0.2); },
    /** Line 0 to 3 with its claps and bamboo: first two kids, then more. `late`: seconds of it that are over already. False: not loaded yet. */
    line: (nr: number, late = 0): boolean => play(`chant-${nr % 2 ? "tubig" : "sili"}${nr > 1 ? "-all" : ""}`, { pitch: 0, keep: true, from: Math.max(0, late), loud: 0.95 }),
    siliAll: () => { if (!play("sili-all", { pitch: 0, keep: true, loud: 1.2 })) tone(0, 1300, 500, 0.16, 0.2, "sawtooth"); },
    // On the street
    step: () => { if (!play(pick("step", 4), { loud: 0.5, pitch: 0.08 })) tone(0, 95 + Math.random() * 25, 50, 0.06, 0.09, "triangle"); },
    tayaStep: (at?: Where) => { play(pick("taya", 4), { at, far: 14, loud: 1.1, pitch: 0.07 }); },
    coin: () => { if (!play("coins", { loud: 0.6 })) tone(0, 1500, 1900, 0.08, 0.08, "triangle"); },
    tap: () => { if (!play("pin", { loud: 0.7 })) tone(0, 1500, 1900, 0.05, 0.08, "triangle"); },
    pump: () => { if (!play("pump")) sounds.good(); },
    sweep: () => { if (!play("sweep")) sounds.good(); },
    chicken: (at?: Where) => { if (!play("hen", { at, far: 60 })) [0, 0.14, 0.28].forEach((w) => tone(w, 900, 1500, 0.1, 0.14, "square")); },
    crash: (at?: Where) => sounds.crate(at),
    crate: (at?: Where) => { if (!play("crate", { at, far: 40 })) { tone(0, 140, 50, 0.3, 0.4, "square"); tone(0.08, 220, 60, 0.25, 0.2, "sawtooth"); } },
    smash: (at?: Where) => { if (!play("smash", { at, far: 40 })) tone(0, 140, 50, 0.3, 0.4, "square"); },
    splash: (at?: Where) => { if (!play("splash", { at })) tone(0, 900, 300, 0.15, 0.15); },
    // Voices: who says it, where, and whether it's about you (then it's louder and comes first)
    sili: (who = 0, at?: Where, mine = false) => { if (!say("sili", who, mine ? Turn.Mine : Turn.Taya, { at, far: 34, keep: true })) tone(0, 1300, 500, 0.16, 0.2, "sawtooth"); },
    help: (who = 0, at?: Where, mine = false) => { if (!say("tubig", who, mine ? Turn.Mine : Turn.Friend, { at, far: 90, keep: true })) { tone(0, 620, 880, 0.18, 0.16, "triangle"); tone(0.2, 880, 560, 0.3, 0.16, "triangle"); } },
    /** Any other line: maanghang, malamig, hala, kita, salamat, ayos, panalo, daya. Nothing is heard until there is a recording. */
    say: (what: string, who = 0, at?: Where, mine = false) => { say(what, who, mine ? Turn.Mine : Turn.Friend, { at, far: 20 }); },
    // The grown-ups. Everybody hears Nanay, from no direction
    nanayHome: () => { speak("nanay", Turn.Grown, () => play("nanay-uwi", { pitch: 0, duck: 0.35, keep: true })); },
    nena: (at?: Where) => { speak("nena", Turn.Mine, () => play("nena-suka", { at, far: 20, pitch: 0, duck: 0.5 })); },
    // Tricks
    gigil: (at?: Where) => { if (!play("gigil", { at, duck: 0.6 })) tone(0, 90, 170, 0.8, 0.15, "sawtooth"); },
    chili: (at?: Where) => { if (!play("chili", { at })) tone(0, 300, 1200, 0.3, 0.12, "sawtooth"); },
    chiliHit: (at?: Where) => { if (!play("chiliHit", { at })) tone(0, 700, 120, 0.3, 0.2, "sawtooth"); },
    sniff: (at?: Where) => { if (!play("sniff", { at, duck: 0.5 })) [0, 0.25, 0.5].forEach((w) => tone(w, 500, 1100, 0.16, 0.08, "triangle")); },
    tsinelas: (at?: Where) => { if (!play("tsinelas", { at })) tone(0, 400, 800, 0.25, 0.1, "triangle"); },
    slap: (at?: Where) => { if (!play("slap", { at, far: 34 })) tone(0, 900, 200, 0.08, 0.3, "square"); },
    gate: (at?: Where) => { if (!play(pick("gate", 2), { at, far: 60, duck: 0.6 })) tone(0, 190, 120, 0.35, 0.3, "square"); },
    /** Somebody of the Tropa runs close to the Taya. Walking makes no sound. */
    runs: (at?: Where) => { play(pick("step", 4), { at, far: 12, loud: 0.8, pitch: 0.08 }); },
    windUp: (near: number) => { if (near > 0) { tone(0, 180, 720, 0.9, 0.04 + near * 0.12, "sawtooth"); tone(0.45, 360, 1100, 0.5, 0.03 + near * 0.08, "triangle"); } },
    spoil: (near: number) => { if (near > 0) [0, 0.13, 0.26, 0.45, 0.6].forEach((w, i) => { tone(w, 260 - i * 30, 90, 0.1, 0.04 + near * 0.16, "square"); tone(w + 0.03, 900 + i * 120, 400, 0.05, 0.02 + near * 0.08, "sawtooth"); }); },
    smelled: () => { tone(0, 990, 660, 0.18, 0.2, "square"); tone(0.2, 990, 520, 0.3, 0.2, "square"); },
    gulp: () => { tone(0, 260, 420, 0.09, 0.16); tone(0.12, 240, 460, 0.1, 0.16); },
    fanBeat: () => tone(0, 420, 260, 0.08, 0.12, "triangle"),
    /** A gate is open: she counts. */
    nanay: () => { if (!speak("nanay", Turn.Grown, () => play("nanay-tatlo", { pitch: 0, duck: 0.35, keep: true }))) { tone(0, 520, 700, 0.25, 0.22, "triangle"); tone(0.28, 700, 440, 0.45, 0.22, "triangle"); } },
    tick: () => tone(0, 1100, 1000, 0.05, 0.12, "triangle"),
    fence: (at?: Where) => { if (!play("fence", { at, far: 60 })) tone(0, 200, 330, 0.4, 0.15, "sawtooth"); },
};

/** A heartbeat that gets faster and louder as danger goes from 0 (far) to 1 (right here). */
export function heartbeat(danger: number): void {
    if (!audio || audio.state !== "running" || danger <= 0) return;
    const now = audio.currentTime;
    if (now < nextBeat) return;
    tone(0, 110, 55, 0.18, 0.12 + danger * 0.45);
    tone(0.14, 85, 42, 0.18, 0.08 + danger * 0.3);
    // A phone's small speaker can't play those: a soft knock, higher up, for it
    tone(0, 460, 300, 0.06, 0.05 + danger * 0.12, "triangle");
    tone(0.14, 380, 260, 0.06, 0.03 + danger * 0.08, "triangle");
    nextBeat = now + 1.1 - danger * 0.7;
}

/** The claps of the rhyme say how close the Taya is, long before you see them. `near` goes from 0 (24 units away) to 1.
 *  Seven claps and a rest, on the beat of the round's music. */
const BEAT = 60 / 138;
let clapped = 0, tune = 0; // the last clap, and when the round's music began
export function rhyme(near: number): void {
    if (!audio || audio.state !== "running" || near <= 0) return;
    const beat = Math.floor((audio.currentTime - tune) / BEAT);
    if (beat === clapped) return;
    clapped = beat;
    if (beat % 8 !== 7) sounds.rhyme(near);
}

// ---- Music. The three parts of a round have one speed and start together, so any of them can take over on the beat.
export type Part = "none" | "menu" | "hapon" | "chase" | "gates";
const TOGETHER: Part[] = ["hapon", "chase", "gates"];
const loops = new Map<string, { source: AudioBufferSourceNode; gain: GainNode; to: number }>();
let ending = 0;

function loop(name: string, start: number): { source: AudioBufferSourceNode; gain: GainNode; to: number } | null {
    const file = ready.get(name);
    if (!audio || !file) return null;
    const source = audio.createBufferSource(), gain = audio.createGain();
    source.buffer = file;
    source.loop = true;
    source.loopStart = MARGIN;
    source.loopEnd = file.duration - MARGIN;
    gain.gain.value = 0;
    source.connect(gain).connect(name === "street" ? effects : under);
    source.start(start, MARGIN);
    const made = { source, gain, to: 0 };
    loops.set(name, made);
    return made;
}
function fade(name: string, to: number, seconds: number): void {
    const it = loops.get(name);
    if (!it || it.to === to) return;
    it.to = to;
    slide(it.gain, to, seconds);
}
function stop(name: string): void {
    const it = loops.get(name);
    if (!it) return;
    slide(it.gain, 0, 0.25);
    it.source.stop(audio!.currentTime + 1.5);
    it.source.onended = () => it.gain.disconnect();
    loops.delete(name);
}

/** Each frame: which part should be heard. Changing it is smooth. `street`: how loud the evening street is. */
export function playMusic(part: Part, street: number): void {
    if (!audio || audio.state !== "running" || !ready.has("street")) return; // the street is loaded last
    const now = audio.currentTime;
    if (now < ending) part = "none";
    if (!loops.has("street")) loop("street", now);
    fade("street", street, 0.8);
    if (part === "menu") { if (!loops.has("music-menu")) loop("music-menu", now + 0.05); fade("music-menu", 1, 0.4); } else stop("music-menu");
    if (TOGETHER.includes(part)) {
        if (!loops.has("music-hapon")) { tune = now + 0.05; for (const p of TOGETHER) loop(`music-${p}`, tune); }
        for (const p of TOGETHER) fade(`music-${p}`, p === part ? 1 : 0, p === part ? 0.12 : 0.3);
    } else for (const p of TOGETHER) stop(`music-${p}`);
}
/** The round is over: a short piece, and nothing else over it. */
export function playEnd(won: boolean): void {
    const name = won ? "music-win" : "music-lose", file = ready.get(name);
    if (!audio || !file || audio.state !== "running") return;
    ending = audio.currentTime + file.duration - 0.6;
    const source = audio.createBufferSource();
    source.buffer = file;
    source.connect(under);
    source.start();
}

// For a test: what is heard now, and what was
const heard: string[] = [];
export const hearing = () => ({ heard: heard.splice(0), context: audio, state: audio?.state, files: ready.size, of: FILES.length, playing, music: [...loops].filter(([, l]) => l.to > 0).map(([name]) => name) });
