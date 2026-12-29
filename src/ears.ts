// What the player hears of the others, and which music fits. It only looks at the match, like the rest of the page.
// Rule: never let a sound tell what this player could not know. The Taya hears steps of the Tropa only when they run
// close by (walking is silent; see `tricks` in main.ts), and calls for help
// have no direction for the Taya.
import type * as THREE from "three";
import { strideOf } from "./figures.js";
import { Mode, Role, type Kid } from "./kid.js";
import { lookOf } from "./looks.js";
import { Phase, Round } from "./round.js";
import { listen, playEnd, playMusic, sounds, type Part } from "./sound.js";
import { Fall, Job, Stage, type Block, type Crate, type Errand } from "./street.js";
import { STING_TIME } from "./tuning.js";

interface Was { mode: Mode; sting: number; helps: boolean; call: boolean; steps: number }
const was = new Map<Kid, Was>();
let stood = new Map<Crate, Fall>();
const NEAR = 12; // the same distance at which the heartbeat starts
const HOLD = 4; // seconds the chase music stays after the danger is gone

let open = false, buying = false, served = -99; // what the grown-ups have said
let chase = 0, phase = Phase.Lobby, hits = 0, side = Role.Kid;

/** Can the Taya see them: nothing tall or grassy on the straight line between. */
function sees(a: THREE.Vector3, b: THREE.Vector3, blocks: Block[]): boolean {
    return !blocks.some((k) => {
        if (!k.tall && !k.soft) return false;
        let from = 0, to = 1;
        for (const [p, d, c, half] of [[a.x, b.x - a.x, k.position.x, k.halfX], [a.z, b.z - a.z, k.position.z, k.halfZ]] as const) {
            if (Math.abs(d) < 1e-6) { if (Math.abs(p - c) > half) return false; continue; }
            const one = (c - half - p) / d, two = (c + half - p) / d;
            from = Math.max(from, Math.min(one, two));
            to = Math.min(to, Math.max(one, two));
        }
        return from < to;
    });
}

/** Each frame, after the camera has its place. */
export function hear(me: Kid | undefined, kids: Kid[], errands: Errand[], blocks: Block[], crates: Crate[], model: (k: Kid) => THREE.Object3D | null | undefined, camera: THREE.PerspectiveCamera, dt: number): void {
    const right = camera.matrixWorld.elements, spot = me && me.mode !== Mode.Home && model(me)?.position, on = Round.phase === Phase.Play;
    listen(spot ? spot.x : camera.position.x, spot ? spot.z : camera.position.z, right[0]!, right[2]!);
    const hunter = !!me && me.role !== Role.Kid, tayas = kids.filter((k) => k.role === Role.Taya);
    const placeOf = (k: Kid) => k === me ? undefined : model(k)?.position; // their own sounds come from nowhere
    const time = performance.now() / 1000;
    let danger = false;
    const voice = (k: Kid) => lookOf(k).base;

    for (const k of kids) {
        const now: Was = { mode: k.mode, sting: k.sting, helps: k.helps, call: k.call > 0, steps: strideOf(model(k)).steps }, old = was.get(k);
        was.set(k, now);
        if (!old || !me || !on || !k.playing || phase !== Phase.Play) continue;
        const at = placeOf(k);
        if (k.role === Role.Kid) {
            const caught = now.mode === Mode.Burning && old.mode === Mode.Free, stung = now.mode === Mode.Free && now.sting > old.sting + STING_TIME * 0.3 && k.boost > 0;
            if (caught || stung) {
                // The Taya who touched them shouts
                const p = model(k)?.position, by = p && tayas.map((t) => ({ t, d: model(t)?.position.distanceTo(p) ?? 99 })).sort((a, b) => a.d - b.d)[0]?.t;
                sounds.sili(by ? voice(by) : 0, by ? placeOf(by) : at, k === me || !!by && by === me);
                if (caught) { const x = at && { x: at.x, z: at.z }; setTimeout(() => sounds.say("maanghang", voice(k), x, k === me), 850); }
            }
            if (now.helps && !old.helps) sounds.say("malamig", voice(k), at, k === me);
            if (now.mode === Mode.Free && old.mode === Mode.Burning) sounds.say("salamat", voice(k), at, k === me);
            if (now.call && !old.call) sounds.help(voice(k), hunter ? undefined : at, k === me);
        } else if (k !== me && !hunter && now.steps !== old.steps) sounds.tayaStep(at); // near enough to hear is near enough for the heartbeat
        // Danger for the music: for the Tropa what the heartbeat already says, for the Taya somebody they really see
        if (spot && at && me.mode === Mode.Free && !k.hidden && k.mode === Mode.Free && hunter !== (k.role !== Role.Kid) && Math.hypot(at.x - spot.x, at.z - spot.z) < NEAR) {
            if (!hunter) danger = true;
            else {
                const x = at.x - camera.position.x, z = at.z - camera.position.z, e = camera.matrixWorld.elements;
                if (-(x * e[8]! + z * e[10]!) > 0.7 * Math.hypot(x, z) && sees(camera.position, at as THREE.Vector3, blocks)) danger = true;
            }
        }
    }
    if (was.size > kids.length) for (const k of was.keys()) if (!kids.includes(k)) was.delete(k);

    // Crates that fall or break. The Taya isn't told where
    const stand = new Map<Crate, Fall>();
    for (const c of crates) {
        const old = stood.get(c), at = hunter ? undefined : { x: c.downX, z: c.downZ };
        stand.set(c, c.state);
        if (old === undefined || old === c.state || !me || !on) continue;
        if (c.state === Fall.Down) sounds.crate(at); else if (c.state === Fall.Broken) sounds.smash(at);
    }
    stood = stand;

    // An errand's own sound on each good step
    if (me && me.hitShow > hits && on) {
        const job = errands.find((e) => e.id === me.job)?.job;
        if (job === Job.Igib || job === Job.Hugas) sounds.pump();
        else if (job === Job.Walis) sounds.sweep();
        else if (job === Job.Sampay || job === Job.Kuryente) sounds.tap();
    }
    hits = me?.hitShow ?? 0;

    // Nanay calls when it's time to go home: it's on everybody's screen. She counts when a gate opens (main.ts)
    const opened = on && !!me && Round.uwi();
    if (opened && !open) setTimeout(() => sounds.nanayHome(), 900); // after the bells
    open = opened;
    // Aling Nena greets who buys at her window. Only they hear it. Her line is about suka, so she says nothing about the other goods
    const bottle = on && me?.busy ? errands.find((e) => e.id === me.job && e.job === Job.Suka && e.goods === 1 && e.stage === Stage.Work) : undefined;
    if (bottle && !buying && time - served > 20) { served = time; sounds.nena(bottle.position); }
    buying = !!bottle;

    const over = Round.phase === Phase.KidsWin || Round.phase === Phase.TayaWins;
    if (me && over && phase === Phase.Play) {
        const won = (Round.phase === Phase.KidsWin) === (side === Role.Kid);
        playEnd(won);
        sounds.say(won ? "panalo" : "daya", voice(me), undefined, true);
    }
    if (on && me) side = me.role;
    phase = Round.phase;
    if (danger && chase <= 0 && me) sounds.say(hunter ? "kita" : "hala", voice(me), undefined, true);
    chase = danger ? HOLD : Math.max(0, chase - dt);
    const part: Part = !me || Round.phase === Phase.Lobby || over ? "menu" : !on ? "none" : chase > 0 ? "chase" : Round.uwi() ? "gates" : "hapon";
    playMusic(part, !me ? 0.4 : on ? 1 : 0.6);
}
