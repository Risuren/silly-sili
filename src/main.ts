// The page: draws the match with Three.js, reads the touch stick and shows the HUD. It never decides who wins.
import * as THREE from "three";
import { Vec2, Vec3 } from "@purrnet/cheetah";
import { Simulation } from "@purrnet/three";
import { game } from "./game/game.js"; // written by the build
import { GROUND_COLOR, HAZE, SKY_COLOR, SUN, SUN_COLOR } from "./art/light.js";
import { graphics, onGraphics } from "./art/quality.js";
import { Follow } from "./camera.js";
import { Chant } from "./chant.js";
import { Controls } from "./controls.js";
import { kidModel, showKid, strideOf } from "./figures.js";
import { hear } from "./ears.js";
import { Hud, jobName, nextStop } from "./hud.js";
import { setUpIcons } from "./icons.js";
import { addInvite } from "./invite.js";
import { Kid, Mode, Role } from "./kid.js";
import { teach } from "./lesson.js";
import { Lineup } from "./lineup.js";
import { dealLooks } from "./looks.js";
import { StreetMap } from "./map.js";
import { Menu } from "./menu.js";
import { PROJECT_KEY } from "./online.js";
import { Powers } from "./powers.js";
import { Phase, Round } from "./round.js";
import { Scenery } from "./scenery.js";
import { onPhone, setUpScreen, testing } from "./screen.js";
import "./settings.js";
import { Signs } from "./signs.js";
import { hearing, loadSounds, rhyme, songReady, sounds, unlockSound } from "./sound.js";
import { Sparks } from "./sparks.js";
import { Block, Crate, Errand, Fly, Ice, Noise, Prop, Slipper, Stage, Street } from "./street.js";
import { Tasks } from "./tasks.js";
import { setUpTouch, touch } from "./touch.js";
import { Tricks } from "./tricks.js";
import { Trail } from "./trail.js";
import { opening, paint } from "./paint.js";
import { Way } from "./way.js";
import { FAN_BEAT, GIGIL_ONE, KID_SPEED, LOUD } from "./tuning.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>("#game");
setUpIcons();
setUpScreen();

// ---- The scene. No real shadows and few lights, so phones can keep up.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !onPhone, powerPreference: "high-performance" });
const sharpest = () => Math.min(devicePixelRatio, onPhone ? 1.5 : 2) * graphics.sharp;
let sharpness = sharpest();
renderer.setPixelRatio(sharpness);
onGraphics(() => { sharpness = sharpest(); slowSeconds = before = 0; renderer.setPixelRatio(sharpness); }); // chosen in the settings
const scene = new THREE.Scene();
scene.background = new THREE.Color(HAZE);
const fog = scene.fog = new THREE.Fog(HAZE, 28, 90);
const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 120);
const sky = new THREE.HemisphereLight(SKY_COLOR, GROUND_COLOR, 2.3);
const sun = new THREE.DirectionalLight(SUN_COLOR, 3);
sun.position.copy(SUN);
const sparks = new Sparks();
sparks.points.renderOrder = 2;
scene.add(sky, sun, sparks.points);

// ---- The match
const sim = await Simulation.load(game, { scene, canvas, projectKey: PROJECT_KEY, ...(import.meta.env.DEV ? { desyncCheck: location.search.includes("desync"), timeTravel: { keepSeconds: 2 } } : {}) });
addInvite(sim);
sim.models(Kid, kidModel);
let place: Scenery | null = null, blocks: Block[] = [], crates: Crate[] = [], errands: Errand[] = [];

// ---- The street. Each round has another one, so what is drawn is thrown away and made again
let shown = 0, told = 0, coming = 0, since = 0;
function newStreet(now: number): void {
    const sign = Street.sign;
    if (sign === shown || sign === 0) return;
    // Everything the match has put there must have arrived
    const all = sim.entities(Block) as Block[], falling = sim.entities(Crate) as Crate[];
    if (all.length + falling.length !== Street.things || [...all, ...falling].some((b) => b.lot !== 0 && b.lot !== sign)) return;
    // Online, a guess about the other players can still change it: wait until it stays the same
    if (coming !== sign) { coming = sign; since = now; }
    if (sim.status.room && now - since < 250) return;
    // Making it takes a moment, more on a phone: say so first, and begin when that's on the screen
    if (shown !== 0 && !Round.demo && told !== sign) { told = sign; hud.shout("A NEW STREET!", now, 3); return; }
    shown = sign;
    // Copied, because they don't change during a round and outlive the match
    blocks = all.map((b) => ({ kind: b.kind, tall: b.tall, jump: b.jump, soft: b.soft, nr: b.nr, halfX: b.halfX, halfZ: b.halfZ, position: new Vec3(b.position.x, 0, b.position.z) }) as Block).sort((a, b) => a.nr - b.nr);
    crates = [...falling].sort((a, b) => a.nr - b.nr);
    errands = sim.entities(Errand) as Errand[];
    place?.dispose();
    place = new Scenery(scene, blocks, crates, errands);
}

const LEAF = new THREE.Color("#b8b878");

const input = new Controls();
const view = new Follow(), map = new StreetMap($<HTMLCanvasElement>("#map")), hud = new Hud(sim, camera, canvas), tasks = new Tasks(), way = new Way(), powers = new Powers(), signs = new Signs(scene), trail = new Trail(scene, camera, paint({ scale: 0.9, rim: 0.25 }));
const locked = () => document.pointerLockElement === canvas;
const lock = () => { if (!onPhone) canvas.requestPointerLock?.()?.catch?.(() => {}); };
setUpTouch(canvas, () => {
    unlockSound();
    input.act = true;
    sim.setInput(input); // remembered until the next tick, even if this press is very short
    input.act = false;
}, () => {
    unlockSound();
    input.power = true;
    sim.setInput(input);
    input.power = false;
}, (yaw, pitch) => view.look(yaw, pitch), () => { if (relock && !tasks.open) { relock = false; lock(); } });
for (const kind of ["pointerdown", "pointerup", "keydown"]) addEventListener(kind, unlockSound); // a phone may allow it only when the finger lifts
$("#side").addEventListener("click", (e) => {
    (e.currentTarget as HTMLElement).blur();
    const me = (sim.entities(Kid) as Kid[]).find((k) => k.isOwner);
    me?.choose(me.role === Role.Kid);
});

// ---- The menu, the lobby and the song
const menu = new Menu(sim, () => { unlockSound(); lock(); }), chant = new Chant(scene), lineup = new Lineup(scene, canvas);
const singing = () => Round.phase === Phase.Chant;
setTimeout(() => void loadSounds(), 1200); // the menu first
// The mouse is busy looking around, so changing sides has a key too (see `testing`). Only when playing alone: it starts the round again.
addEventListener("keydown", (e) => { if (testing && e.code === "KeyT" && !e.repeat && menu.inside && !sim.status.room) $("#side").click(); });
let tip = 0; // seconds that the mouse was held
let relock = false; // the mouse was let go for an errand: take it back afterwards

// ---- The song waits until this page can show and play it
let calm = 0, lobbySign = 0, lobbyAt = 0, tellAt = 0;
function arrive(now: number, me: Kid, frameTime: number): void {
    if (Round.phase !== Phase.Lobby || me.here === Street.sign) return;
    if (lobbySign !== Street.sign) { lobbySign = Street.sign; lobbyAt = now; calm = 0; }
    // The first frames of a new street are slow ones
    if (shown !== Street.sign) { calm = 0; lobbyAt = Math.max(lobbyAt, now - 3000); }
    else calm = frameTime < 150 ? calm + 1 : Math.max(0, calm - 2);
    if (now < tellAt || !(calm >= 6 && songReady()) && now - lobbyAt < 6000) return;
    tellAt = now + 500;
    me.arrive(Street.sign);
}

// ---- What changed since the last frame: sounds and big words
const seen = { round: -1, done: 0, tagged: 0, saved: 0, stung: 0, stings: false, alarms: 0, hits: 0, misses: 0, tired: 0, open: false, role: -1, steps: 0, mine: new Map<number, boolean>(), slung: 0, slinger: -1, powders: 0, trips: 0, banged: 0, gigil: false, smelt: false, drink: 0, hole: 0, beat: 0, nanay: 99, power: 0, steps5: new Map<number, number>(), doing: new Map<number, string>(), blocked: new Set<number>() };
const more = (key: "done" | "tagged" | "saved" | "stung" | "alarms" | "hits" | "misses" | "tired" | "trips" | "banged" | "powders", now: number) => { const up = now > seen[key]; seen[key] = now; return up; };

function react(now: number, me: Kid | undefined): void {
    if (me && Round.phase === Phase.Lobby && seen.role !== -2) view.behind(1, 0);
    if (me && (Round.phase === Phase.Lobby || singing())) seen.role = -2; // will start with everyone else
    if (Round.number < 1 || seen.role === -2 && Round.phase !== Phase.Play) return; // nobody is in their place yet
    if (!me) { seen.role = -1; seen.round = Round.number; return; } // behind the menu: no sounds
    if (seen.round !== Round.number || seen.role < 0) {
        seen.round = Round.number;
        seen.open = false;
        Object.assign(seen, { done: Round.done, tagged: Round.tagged, saved: Round.saved, stung: Round.stung, stings: false, alarms: Round.alarms, tired: me.tiredShow, trips: Tricks.trips, powders: Tricks.powders, banged: Tricks.banged, gigil: false, smelt: false, drink: 0, hole: 0, nanay: 99 });
        seen.blocked.clear();
        seen.mine = new Map(errands.filter((e) => e.seat === me.seat).map((e) => [e.id, e.stage === Stage.Done]));
        const late = seen.role === -1 && !!sim.status.room;
        seen.role = me.role;
        if (late) view.behind(me.facing.x, me.facing.z);
        else view.behind(me.role === Role.Taya && me.position.x > 0 ? -1 : 1, 0);
        if (me.playing && late) hud.shout("You take over from a bot!", now);
        else if (me.playing && me.role === Role.Kid) hud.shout("Do the errands!", now);
        return;
    }
    if (me && me.role !== seen.role) {
        seen.role = me.role;
        if (me.role === Role.Minion) hud.shout("You're on the Taya's side now!", now);
    }
    if (me) {
        if (more("hits", me.hitShow)) sounds.good();
        if (more("misses", me.missShow)) sounds.bad();
        if (more("tired", me.tiredShow)) { sounds.bad(); hud.shout("NAPAGOD! Run around", now, 2); }
    }
    if (more("done", Round.done)) {
        sounds.done();
    }
    // My own list: something finished, or something handed over
    for (const e of me ? errands : []) {
        const mine = e.seat === me!.seat, done = e.stage === Stage.Done, was = seen.mine.get(e.id);
        if (mine && done && was === false && Round.done < Round.needed) hud.shout("Errand done!", now, 1.6);
        if (mine && was === undefined && !done) hud.shout(`New errand for you: ${jobName(e).toLowerCase()}`, now, 2.6);
        if (mine) seen.mine.set(e.id, done); else seen.mine.delete(e.id);
    }
    if (more("tagged", Round.tagged)) { sounds.tag(); if (me?.mode === Mode.Burning) hud.shout("ANG ANGHANG!", now, 1.8); }
    if (more("stung", Round.stung)) { sounds.sting(); if (me?.rest && me.rest > 0.5) hud.shout("NAPASO! One more touch!", now, 1.6); }
    const stings = !!me && me.sting > 0 && me.mode === Mode.Free;
    if (stings && !seen.stings && me.boost > 0) hud.shout("NAPASO! RUN!", now, 1.6);
    seen.stings = stings;
    if (more("saved", Round.saved)) sounds.saved();
    if (more("alarms", Round.alarms)) sounds.chicken();
    const open = Round.uwi();
    if (open && !seen.open) { sounds.home(); hud.shout("UWI NA! Bang on a gate", now, 3.5); }
    seen.open = open;
}

/** The tricks of both sides: what you hear, and what is said in big words. */
function tricks(now: number, me: Kid, kids: Kid[], noises: Noise[]): void {
    const at = sim.modelOf(me)?.position, hunter = me.role !== Role.Kid;
    if (!at || Round.phase !== Phase.Play) return;
    const near = (p: { x: number; z: number }, far: number) => Math.max(0, 1 - Math.hypot(p.x - at.x, p.z - at.z) / far);
    let closest = 0;
    for (const k of kids) {
        const p = k.playing ? sim.modelOf(k)?.position : null;
        if (!p || k.mode === Mode.Home) continue;
        // The moment someone begins or ends something
        const doing = k.wind > 0 ? "wind" : k.sniff > 0 ? "sniff" : k.mess > 0 ? "mess" : "", was = seen.doing.get(k.seat) ?? "", loud = k === me ? 1 : near(p, 26);
        if (doing !== was) {
            seen.doing.set(k.seat, doing);
            const from = k === me ? undefined : p;
            if (doing === "wind") sounds.windUp(loud);
            if (doing === "sniff") sounds.sniff(from);
            if (doing === "mess") sounds.spoil(loud);
            if (was === "wind" && k.stun <= 0) sounds.chili(from);
        }
        if (!hunter && k.role === Role.Taya && k.stun <= 1.5) closest = Math.max(closest, near(p, 24));
        // The Taya hears someone run close by. Walking is quiet
        const steps = strideOf(sim.modelOf(k)).steps;
        if (hunter && k.role === Role.Kid && steps !== seen.steps5.get(k.seat) && Math.hypot(k.moved.x, k.moved.z) > LOUD && near(p, 12) > 0) sounds.runs(p);
        seen.steps5.set(k.seat, steps);
    }
    if (!hunter && me.mode !== Mode.Home) rhyme(closest);

    if (more("powders", Tricks.powders)) sounds.chiliHit();
    for (const f of sim.entities(Ice) as Ice[]) if (f.kind === Fly.Slipper && now - seen.slung > 1500) { seen.slung = now; seen.slinger = f.from; sounds.tsinelas(f.position); }
    if (more("trips", Tricks.trips)) { 
        sounds.slap();
        if (hunter && me.stun > 0) { sounds.crash(); hit = 1; hud.shout("NATISOD! You were hit by a slipper", now, 2.2); }
        else if (seen.slinger === me.seat) hud.shout("SAPUL! Now run!", now, 1.6);
    }
    if (more("banged", Tricks.banged)) { sounds.nanay(); hud.shout("A GATE IS OPEN! Nanay is counting", now, 3); }
    for (const n of noises) if (n.reach > 50 && n.reach < 100 && n.left > 2.3 && now - seen.beat > 500) { seen.beat = now; sounds.gate(n.position); }
    // Gigil: everybody close hears it, the Taya reads it
    const angry = kids.some((k) => k.role === Role.Taya && k.chase >= GIGIL_ONE && (k === me || near(sim.modelOf(k)?.position ?? k.position, 26) > 0));
    if (angry && !seen.gigil) { sounds.gigil(); if (hunter ? me.chase >= GIGIL_ONE : closest > 0) hud.shout(hunter ? "GIGIL! You run faster" : "GIGIL! The Taya runs faster", now, 1.8); }
    seen.gigil = angry;
    const smelt = !hunter && me.smelt > 0;
    if (smelt && !seen.smelt) { sounds.smelled(); hud.shout("NAAMOY KA! The Taya sees you. Move!", now, 2); }
    seen.smelt = smelt;
    if (Math.floor(me.drink * 4) !== seen.drink) { seen.drink = Math.floor(me.drink * 4); if (seen.drink) sounds.gulp(); }
    if (me.mode === Mode.Burning) { const beat = Math.floor(me.fan / FAN_BEAT + 0.02); if (beat !== seen.power) { seen.power = beat; sounds.fanBeat(); } }
    if (Tricks.hole !== seen.hole) {
        seen.hole = Tricks.hole;
        if (Tricks.hole === 1) { sounds.fence(hunter ? undefined : Tricks.holeAt); hud.shout(hunter ? "ONE LEFT! Find the hole in the fence" : me.mode === Mode.Home ? "One friend left..." : "YOU'RE THE LAST! Run to the hole", now, 3); }
        if (Tricks.hole === 2) { sounds.crash(); hud.shout("The hole is closed!", now, 2); }
    }
    // Nanay counts the last ten seconds
    const left = Math.ceil(Round.clock);
    if (Round.uwi() && left <= 10 && left !== seen.nanay && left > 0) { sounds.tick(); hud.shout(`${left}`, now, 0.9); }
    seen.nanay = left;
    // The Taya spoiled something of mine
    for (const e of errands) {
        const now2 = e.block > 0;
        if (now2 && !seen.blocked.has(e.id) && e.seat === me.seat && !hunter) { sounds.bad(); hud.shout(`GINULO! ${jobName(e).toLowerCase()} is spoiled`, now, 2.2); }
        if (now2) seen.blocked.add(e.id); else seen.blocked.delete(e.id);
    }
}

// ---- Every frame
let hit = 0; // goes from 1 to 0 after a slipper: the Taya's view wobbles
let last = performance.now(), frames = 0, slowest = 0, counted = last;

// If a phone can't keep up, draw fewer pixels. If that doesn't help, put them back: something else is slow.
let slowSeconds = 0, before = 0;
function tuneSharpness(fps: number): void {
    if (before < 0 || document.hidden) return;
    if (before > 0 && fps < before * 1.08) {
        sharpness /= 0.8;
        before = -1;
        renderer.setPixelRatio(sharpness);
        return;
    }
    before = 0;
    slowSeconds = fps < 48 ? slowSeconds + 1 : 0;
    if (slowSeconds < 3 || sharpness < 0.9) return;
    slowSeconds = 0;
    before = fps;
    sharpness *= 0.8;
    renderer.setPixelRatio(sharpness);
}

let base = 55, wasOver = false;
function resize(): void {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x === width && size.y === height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    base = width < height ? 72 : 55; // a phone held upright sees a taller view
}

renderer.setAnimationLoop((now) => {
    if ((window as { hand?: boolean }).hand) return; // a test is stepping the match itself
    const frameTime = now - last;
    last = now;
    resize();
    const dt = Math.min(0.1, frameTime / 1000);
    input.move = menu.picking ? Vec2.zero : view.onStreet(touch.move); // choosing who you are: your kid waits
    input.look = view.onStreet(new Vec2(0, 1));
    input.step = tasks.step;
    input.slip = tasks.slip;
    input.sakto = tasks.sakto;
    sim.setInput(input);
    sim.frame();

    newStreet(now);
    const there = sim.entities(Errand) as Errand[];
    if (there.length === 0) { menu.update(now, []); renderer.render(scene, camera); return; } // between two matches
    if (there[0] !== errands[0]) { errands = there; crates = (sim.entities(Crate) as Crate[]).slice().sort((a, b) => a.nr - b.nr); place?.renew(errands, crates); }
    const time = now / 1000, kids = sim.entities(Kid) as Kid[], noises = sim.entities(Noise) as Noise[];
    dealLooks(kids);
    const me = menu.update(now, kids);
    if (me) arrive(now, me, frameTime);
    // The end of a round has buttons: the mouse is needed
    const over = !!me && (Round.phase === Phase.KidsWin || Round.phase === Phase.TayaWins);
    if (over && !wasOver && locked()) document.exitPointerLock();
    wasOver = over;
    react(now, me);
    powers.update(now, me);
    if (me && seen.role >= 0) tricks(now, me, kids, noises);
    let mine: THREE.Vector3 | null = null;
    for (const k of kids) {
        const model = sim.modelOf(k);
        if (!model) continue;
        if (menu.picking || k.hidden) { model.visible = false; if (k === me) mine = model.position; continue; } // in a drum: nothing may give them away
        showKid(k, model, time, dt, sparks);
        // Tall grass moves where someone runs
        if (k.mode === Mode.Free && Math.hypot(k.moved.x, k.moved.z) > 3.5 && blocks.some((b) => b.kind === Prop.Cogon && Math.abs(b.position.x - model.position.x) < b.halfX && Math.abs(b.position.z - model.position.z) < b.halfZ))
            for (let i = 0; i < 2; i++) sparks.add(model.position.x + (Math.random() - 0.5) * 1.2, 1.2 + Math.random() * 0.8, model.position.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3, LEAF, 0.35, 0.6, 5);
        if (k === me && !singing()) { mine = model.position; if (k.role !== Role.Kid || view.away < 1.25) model.visible = false; } // you look out of the Taya's eyes, or the camera is right behind your head
    }
    let watched = me;
    // Safe at home: watch a friend who's still out there
    if (me?.mode === Mode.Home && Round.phase !== Phase.Lobby) {
        const friend = kids.find((k) => k.role === Role.Kid && k.mode !== Mode.Home);
        mine = (friend && sim.modelOf(friend)?.position) ?? mine;
        watched = friend ?? me;
    }
    const hunter = !!me && me.role !== Role.Kid && !singing(), legs = strideOf(watched && sim.modelOf(watched));
    // The mouse is let go while an errand's game is open, and taken back after it
    tasks.update(me, errands, dt);
    if (relock && over) relock = false;
    if (tasks.open && locked()) { relock = true; document.exitPointerLock(); }
    else if (relock && !tasks.open && $("#pause").hidden && $("#settings").hidden) { relock = false; lock(); }
    // How to look around, and for the first seconds after that: how to get the mouse back
    if (locked() && me && !singing()) tip += dt;
    const hint = $("#hint"), words = locked() ? "Press ESC to get your mouse back" : "Click the street to look around with the mouse";
    if (hint.textContent !== words) hint.textContent = words;
    hint.style.display = onPhone || (locked() && tip > 5) || tasks.open || !me || singing() || over || !$("#pause").hidden ? "none" : "block";
    view.update(camera, base, mine && watched ? { x: mine.x, z: mine.z, speed: Math.hypot(watched.moved.x, watched.moved.z), top: KID_SPEED, eyes: hunter ? (me.role === Role.Taya ? 1.55 : 1.05) : 0, stride: legs.stride, dash: watched.dash, slip: watched.slip } : null,
        touch.move, !touch.onStick && !locked() && !tasks.open, blocks, dt); // with the stick the view never turns by itself
    if (hit > 0) {
        hit = Math.max(0, hit - dt / 1.6);
        const soft = hit * hit;
        camera.rotateZ(Math.sin(time * 9) * 0.16 * soft);
        camera.rotateX(-0.22 * soft);
    }
    // Small things open up in front of your kid, and of the ring during the song. The Taya's own eyes see everything as it is
    if (mine && !hunter) opening.value.set(mine.x, 0.8, mine.z, 1.25);
    else if (me && singing()) { const ring = kids.filter((k) => k.playing); opening.value.set(ring.reduce((s, k) => s + k.position.x, 0) / ring.length, 0.5, ring.reduce((s, k) => s + k.position.z, 0) / ring.length, 5); }
    else opening.value.w = 0;
    // The song has its own camera; behind the menu it drifts over the street
    if (lineup.update(menu.picking, menu.chosen, menu.clothes, time, dt, camera, sparks)) opening.value.w = 0;
    else if (!chant.update(kids, me, (k) => sim.modelOf(k), camera, base, dt) && !me) {
        const t = time * 0.045;
        camera.fov = base;
        camera.updateProjectionMatrix();
        camera.position.set(Math.sin(t) * 24, 13, 17 + Math.cos(t) * 5);
        camera.lookAt(Math.sin(t + 0.5) * 12, 0, -3);
    }
    camera.updateMatrixWorld();
    // Dusty air: the Taya can't see the whole street at once
    fog.near = hunter ? 10 : 30;
    fog.far = hunter ? 42 : 110;
    trail.update(kids, singing() ? undefined : me, (k) => sim.modelOf(k)?.position, legs.stride, dt);
    if (legs.steps !== seen.steps) { seen.steps = legs.steps; if (me && me.mode === Mode.Free && !singing()) sounds.step(); }
    hear(me, kids, errands, blocks, crates, (k) => sim.modelOf(k), camera, dt);
    const stop = nextStop(me, kids, errands);
    place?.update(time, dt, sim.entities(Ice) as Ice[], noises, mine, hunter, stop, way.toward(now, mine, stop, blocks, crates));
    signs.update(time, dt, singing() ? undefined : me, kids, errands, sim.entities(Slipper) as Slipper[], sim.entities(Ice) as Ice[], blocks, (k) => sim.modelOf(k), sparks);
    sparks.update(dt, renderer.domElement.height, camera.fov);

    // Not while the Taya counts, an errand is open, or you burn
    teach(!!me && me.playing && Round.phase === Phase.Play && me.mode === Mode.Free && !me.busy && me.stun <= 0 && !me.hidden && !!$("#pause").hidden && !!$("#settings").hidden, dt);
    hud.show(now, me, kids, errands, noises, chant.safe);
    map.draw(now, blocks, errands, kids, noises, sim.entities(Slipper) as Slipper[], me, view.yaw);
    renderer.render(scene, camera);

    frames += 1;
    slowest = Math.max(slowest, frameTime);
    if (now - counted > 1000) {
        const s = sim.status, fps = frames * 1000 / (now - counted);
        $("#stats").textContent = `${Math.round(fps)} fps · worst ${Math.round(slowest)} ms${s.room ? ` · room ${s.room} · ping ${Math.round(s.ping)} ms` : " · playing alone"} · ${renderer.info.render.calls} draws, ${Math.round(renderer.info.render.triangles / 1000)}k triangles, x${sharpness.toFixed(1)}`;
        tuneSharpness(fps);
        frames = 0;
        slowest = 0;
        counted = now;
    }
});

// Lets a test read the match. Only on the dev server.
if (import.meta.env.DEV) Object.assign(window, { sim, Kid, Round, Tricks, Block, Crate, Errand, Ice, Noise, Slipper, Street, Vec3, view, renderer, scene, camera, touch, tasks, menu, hud, hearing, page: { get blocks() { return blocks; }, get shown() { return shown; } } });
