// The tricks of both sides: what the Taya can do besides running and touching, what the Tropa has against it, and
// how a round ends. Part of the match. round.ts calls these; the numbers are in tuning.ts.
import { Match, Simulated, Vec3, type i32 } from "@purrnet/cheetah";
import { Hold, Kid, Mode, Power, Role } from "./kid.js";
import { Round } from "./round.js";
import { Errand, Fly, Ice, Job, Noise, Slipper, Stage, Street } from "./street.js";
import {
    AMOY_FAR, AMOY_FAR_DUSK, AMOY_SHOW, AMOY_SHOW_DUSK, AMOY_TIME, AMOY_WAIT, SHARED_WAIT, BANG_MORE, BANG_REACH, BANG_TIME, BROKEN_WAIT, CALL_WAIT, CORNER_AGAIN, CORNER_NEAR, CORNER_TIME, LOUD, CHASE_LOST,
    CHASE_SIGHT, CRAWL_REACH, CRAWL_TIME, DRINK_TIME, FAN_BEAT, FAN_GAIN, FAN_GOOD, FAN_MOST, GIGIL_FAST, GIGIL_FASTER, GIGIL_ONE, GIGIL_TWO,
    HAGIS_FAR, HAGIS_FAR_DUSK, HAGIS_SPEED, HAGIS_WAIT, HAGIS_AIM, HAGIS_SLOWS, HAGIS_WIND, MESS_AGAIN, MESS_BLOCK, MESS_REACH, MESS_TIME, NANAY_TIME, NOISE_BANG, NOISE_DRINK,
    NOISE_MESS, NOISE_POWER, SLIPPER_FAR, SLIPPER_REACH, STING_TIME, THROW_SPEED, THROW_TIME, WATER_REACH,
} from "./tuning.js";

export class Tricks extends Simulated {
    static bangA = 0; // how far each gate is, from 0 to 1
    static bangB = 0;
    static knock = 0; // until the next bang is heard
    static hole: i32 = 0; // the hole in the fence. 0: not there, 1: open, 2: the Taya closed it
    static holeAt = Vec3.zero;

    // Counted for tests
    static gigils: i32 = 0;
    static messes: i32 = 0;
    static throws: i32 = 0;
    static powders: i32 = 0; // throws that hit
    static sniffs: i32 = 0;
    static smelled: i32 = 0;
    static drinks: i32 = 0;
    static iced: i32 = 0; // burnt lips cooled by a friend's ice
    static fans: i32 = 0;
    static trips: i32 = 0;
    static corners: i32 = 0;
    static banged: i32 = 0; // gates opened
    static holes: i32 = 0;
    static crawls: i32 = 0;
    static closed: i32 = 0;

    /** A kid as new. */
    static fresh(k: Kid) {
        k.chase = 0;
        k.unseen = 0;
        k.cast = false;
        k.castWait = 0;
        k.wind = 0;
        k.sniff = 0;
        k.mess = 0;
        k.smelt = 0;
        k.drink = 0;
        k.clean = 0;
        k.fan = 0;
        k.beat = 0;
        k.fanned = 0;
        k.hush = 0;
        k.steady = 0;
        k.target = -1;
        k.bangs = false;
        k.crawl = 0;
        k.quiet = false;
        k.traced = 0;
    }

    /** The street as new. */
    static clear() {
        for (const e of Errand.findAll()) {
            e.touched = 0;
            e.block = 0;
            e.messed = 0;
        }
        for (const s of Slipper.findAll()) {
            s.holder = -1;
            s.flying = false;
        }
        Tricks.bangA = 0;
        Tricks.bangB = 0;
        Tricks.knock = 0;
        Tricks.hole = 0;
        Tricks.gigils = 0;
        Tricks.messes = 0;
        Tricks.throws = 0;
        Tricks.powders = 0;
        Tricks.sniffs = 0;
        Tricks.smelled = 0;
        Tricks.drinks = 0;
        Tricks.iced = 0;
        Tricks.fans = 0;
        Tricks.trips = 0;
        Tricks.corners = 0;
        Tricks.banged = 0;
        Tricks.holes = 0;
        Tricks.crawls = 0;
        Tricks.closed = 0;
    }

    /** The round begins: the slippers lie somewhere, one on each side, and a bot that is the Taya picks its power. */
    static begin() {
        for (const s of Slipper.findAll()) {
            const west = s.nr % 2 === 0 ? -1 : 1;
            for (let tries: i32 = 0; tries < 40; tries++) {
                const p: i32 = Math.floor(Math.random() * Street.pointX.length) as i32;
                const x = Street.pointX[p];
                if (x * west < 4 || Math.abs(x) > 44) continue;
                s.position = Street.free(x, Street.pointZ[p], 0.5);
                break;
            }
            s.snap();
        }
        for (const k of Kid.findAll()) if (k.bot) k.power = Math.random() < 0.5 ? Power.Hagis : Power.Amoy;
    }

    /** From sunset on, with half of the errands done, the Taya's power is stronger. */
    static dusk(): boolean {
        return Round.done * 2 >= Round.needed;
    }

    // ---- The Taya

    /** How much faster a long chase makes the Taya. */
    static gigil(k: Kid): number {
        return k.chase >= GIGIL_TWO ? GIGIL_FASTER : k.chase >= GIGIL_ONE ? GIGIL_FAST : 1;
    }

    /** Hands and feet are busy: no running, or no dash. */
    static rooted(k: Kid): boolean {
        return k.sniff > 0 || k.mess > 0;
    }

    /** An errand right here that somebody began and that can be spoiled. */
    static spoil(h: Kid): Errand | null {
        for (const e of Errand.findAll()) {
            if (e.seat < 0 || e.hits <= 0 || e.messed > 0 || e.holder >= 0 || (e.stage !== Stage.Work && e.stage !== Stage.Last)) continue;
            if (e.position.distance(h.position) < MESS_REACH) return e;
        }
        return null;
    }

    static startMess(h: Kid) {
        h.mess = MESS_TIME;
        h.wait = MESS_TIME;
        Noise.make(h.position, NOISE_MESS);
    }

    /** The second button: winds up to throw chili powder, or begins to sniff. */
    static usePower(h: Kid) {
        if (h.role !== Role.Taya || h.castWait > 0 || h.wind > 0 || Tricks.rooted(h)) return;
        if (h.stun > 0 || h.slip > 0 || h.hop > 0 || h.rest > 0 || h.dash > 0) return;
        if (h.power === Power.Hagis) h.wind = HAGIS_WIND;
        else h.sniff = AMOY_TIME;
    }

    /** The powder flies where the Taya looks, and bends a little toward someone who is nearly there. */
    static throwPowder(h: Kid) {
        const far = Tricks.dusk() ? HAGIS_FAR_DUSK : HAGIS_FAR;
        let aim = h.facing;
        let best = HAGIS_AIM;
        for (const k of Kid.findAll()) {
            if (k.role !== Role.Kid || k.mode !== Mode.Free || k.hidden) continue;
            const gap = k.position.distance(h.position);
            if (gap > far + 1 || gap < 0.1) continue;
            const to = k.position.add(k.moved.scale(gap / HAGIS_SPEED)).sub(h.position);
            if (to.lengthSq() < 0.01) continue;
            const straight = to.normalized().dot(h.facing);
            if (straight <= best || !Street.sees(h.position, k.position)) continue;
            best = straight;
            aim = to.normalized();
        }
        Ice.spawn({ kind: Fly.Powder, from: h.seat, position: h.position.add(aim.scale(0.5)), speed: aim.scale(HAGIS_SPEED), left: far / HAGIS_SPEED });
        h.castWait = Round.tayas > 1 ? HAGIS_WAIT * SHARED_WAIT : HAGIS_WAIT;
        Tricks.throws += 1;
        Noise.make(h.position, NOISE_POWER);
    }

    /** The powder counts as a first touch. Whoever is marked already is slowed down: catching takes a hand. */
    static powder(k: Kid, from: i32) {
        Tricks.powders += 1;
        for (const h of Kid.findAll()) if (h.seat === from) h.chase = 0;
        if (!Round.marked(k)) {
            Round.burnLips(k);
            k.boost = 0; // the burst of speed is for a touch by hand
            return;
        }
        if (k.sting > 0) k.sting = STING_TIME;
        k.slow = HAGIS_SLOWS;
    }

    static smell(h: Kid) {
        const far = Tricks.dusk() ? AMOY_FAR_DUSK : AMOY_FAR;
        h.castWait = Round.tayas > 1 ? AMOY_WAIT * SHARED_WAIT : AMOY_WAIT;
        Tricks.sniffs += 1;
        for (const k of Kid.findAll()) {
            if (k.role !== Role.Kid || k.mode !== Mode.Free || k.hidden || k.position.distance(h.position) > far) continue; // a drum keeps the smell in
            k.smelt = Tricks.dusk() ? AMOY_SHOW_DUSK : AMOY_SHOW;
            Tricks.smelled += 1;
        }
    }

    static hunter(h: Kid, dt: number) {
        h.castWait = Math.max(0, h.castWait - dt);
        h.steady = Math.max(0, h.steady - dt);
        if (h.stun > 0 || h.slip > 0) {
            // Something stopped them halfway
            if (h.wind > 0 || h.sniff > 0) h.castWait = BROKEN_WAIT;
            h.wind = 0;
            h.sniff = 0;
            h.mess = 0;
        }
        if (h.wind > 0) {
            h.wind = Math.max(0, h.wind - dt);
            if (h.wind <= 0) Tricks.throwPowder(h);
        }
        if (h.sniff > 0) {
            h.sniff = Math.max(0, h.sniff - dt);
            if (h.sniff <= 0) Tricks.smell(h);
        }
        if (h.mess > 0) {
            h.mess = Math.max(0, h.mess - dt);
            if (h.mess <= 0) {
                Tricks.messes += 1;
                for (const e of Errand.findAll()) {
                    if (e.seat < 0 || e.holder >= 0 || (e.stage !== Stage.Work && e.stage !== Stage.Last) || (e.job === Job.Manok && e.stage === Stage.Work)) continue;
                    if (e.position.distance(h.position) >= MESS_REACH + 0.3) continue;
                    e.hits = Math.floor(e.hits * 2 / 3) as i32;
                    e.block = MESS_BLOCK;
                    e.messed = MESS_AGAIN;
                }
            }
        }
        // A chase: someone close in front, in sight. Looked at a few times a second
        if (h.role !== Role.Taya || (Match.tick + h.seat) % 5 !== 0) return;
        let sees = false;
        for (const k of Kid.findAll()) {
            if (sees || k.role !== Role.Kid || k.mode !== Mode.Free || k.hidden) continue;
            const to = k.position.sub(h.position);
            const away = to.length();
            if (away > CHASE_SIGHT || (away > 2 && to.dot(h.facing) < away * 0.3)) continue;
            sees = Street.sees(h.position, k.position);
        }
        const was = Tricks.gigil(h);
        if (sees) {
            h.unseen = 0;
            h.chase += dt * 5;
        } else if (h.chase > 0) {
            h.unseen += dt * 5;
            if (h.unseen >= CHASE_LOST) h.chase = 0;
        }
        if (was === 1 && Tricks.gigil(h) > 1) Tricks.gigils += 1;
    }

    // ---- The Tropa

    static slipper(at: Vec3): Slipper | null {
        for (const s of Slipper.findAll()) if (s.holder < 0 && !s.flying && s.position.distance(at) < SLIPPER_REACH) return s;
        return null;
    }

    static takeSlipper(k: Kid) {
        const s = Tricks.slipper(k.position);
        if (s === null) return;
        s.holder = k.seat;
        k.hold = Hold.Slipper;
        k.hitShow += 1;
        k.wait = 0.4;
    }

    /** Round a corner and out of sight of a Taya close behind: a little faster for a moment. Looked at a few times a second. */
    static corner(k: Kid, dt: number) {
        k.corner = Math.max(0, k.corner - dt);
        k.cornerWait = Math.max(0, k.cornerWait - dt);
        if ((Match.tick + k.seat) % 4 !== 0) return;
        let close = false;
        let seen = false;
        if (k.role === Role.Kid && k.mode === Mode.Free && !k.hidden && k.hop <= 0) for (const h of Kid.findAll()) {
            if (h.role !== Role.Taya || h.position.distance(k.position) > CORNER_NEAR) continue;
            close = true;
            if (!seen) seen = Street.sees(h.position, k.position);
        }
        if (close && !seen && k.watched && k.cornerWait <= 0 && k.moved.length() > LOUD) {
            k.corner = CORNER_TIME;
            k.cornerWait = CORNER_AGAIN;
            Tricks.corners += 1;
        }
        k.watched = seen;
    }

    /** The Taya a slipper would hit from here: the closest one in reach and in sight, wherever you look. -1 if there is none. */
    static aimAt(k: Kid): i32 {
        let near = SLIPPER_FAR;
        let seat: i32 = -1;
        for (const t of Kid.findAll()) {
            if (!t.hunts() || t.mode === Mode.Home || t.steady > 0) continue;
            const away = t.position.distance(k.position);
            if (away >= near || !Street.sees(k.position, t.position)) continue;
            near = away;
            seat = t.seat;
        }
        return seat;
    }

    /** It flies at the Taya by itself, and you run on. Without a Taya in reach you keep it. */
    static throwSlipper(k: Kid) {
        if (k.target < 0) return;
        for (const s of Slipper.findAll()) {
            if (s.holder !== k.seat) continue;
            s.holder = -1;
            s.flying = true;
            Ice.spawn({ kind: Fly.Slipper, slipper: s.nr, from: k.seat, to: k.target, position: k.position, speed: k.facing.scale(THROW_SPEED), left: THROW_TIME * 2 });
        }
        k.hold = Hold.Nothing;
        k.target = -1;
        k.wait = 0.5;
    }

    /** Lets go of a slipper: it stays where they stand. */
    static letGo(k: Kid) {
        for (const s of Slipper.findAll()) {
            if (s.holder !== k.seat) continue;
            s.holder = -1;
            s.position = Street.free(k.position.x, k.position.z, 0.4);
            s.snap();
        }
    }

    /** A caught kid fans their mouth. On the beat it wins a little time, and now and then they call for help. */
    static fanning(k: Kid) {
        const near: i32 = Math.round(k.fan / FAN_BEAT) as i32;
        if (k.hush <= 0) {
            k.call = 1.6;
            k.hush = CALL_WAIT;
        }
        if (near === k.beat) return; // one try for each beat
        k.beat = near;
        if (Math.abs(k.fan - near * FAN_BEAT) > FAN_GOOD) {
            k.missShow += 1;
            return;
        }
        k.hitShow += 1;
        if (k.fanned >= FAN_MOST) return;
        k.fanned += FAN_GAIN;
        k.burn += FAN_GAIN;
        Tricks.fans += 1;
    }

    static kid(k: Kid, dt: number) {
        k.smelt = Math.max(0, k.smelt - dt);
        k.clean = Math.max(0, k.clean - dt);
        k.hush = Math.max(0, k.hush - dt);
        if (k.mode === Mode.Burning) k.fan += dt;
        const still = k.wish.lengthSq() < 0.02 && k.moved.lengthSq() < 1;

        // Burnt lips: standing still at water
        if (k.mode === Mode.Free && k.sting > 0 && still && !k.busy && !k.hidden && Round.water(k.position).distance(k.position) < WATER_REACH) {
            const before = k.drink;
            k.drink += dt / DRINK_TIME;
            if (Math.floor(before * 4) !== Math.floor(k.drink * 4)) Noise.make(k.position, NOISE_DRINK);
            if (k.drink >= 1) {
                k.drink = 0;
                k.sting = 0;
                k.hitShow += 1;
                Tricks.drinks += 1;
            }
        } else k.drink = k.sting > 0 ? Math.max(0, k.drink - dt / 4) : 0;

        // The hole in the fence
        if (Tricks.hole === 1 && k.mode === Mode.Free && still && k.position.distance(Tricks.holeAt) < CRAWL_REACH) {
            k.crawl += dt;
            if (k.crawl >= CRAWL_TIME) {
                Tricks.crawls += 1;
                Round.goHome(k);
            }
        } else k.crawl = 0;
    }

    // ---- The end

    /** A closed gate that may be opened, right here. 0: none, 1: gate A, 2: gate B. */
    static gateHere(k: Kid): i32 {
        if (Round.useA && !Round.openA && k.position.distance(Street.gateA) < BANG_REACH) return 1;
        if (Round.useB && !Round.openB && k.position.distance(Street.gateB) < BANG_REACH) return 2;
        return 0;
    }

    static gates(dt: number) {
        let a = 0;
        let b = 0;
        for (const k of Kid.findAll()) {
            if (!k.bangs || k.mode !== Mode.Free) continue;
            const gate = Tricks.gateHere(k);
            if (gate === 1) a += a > 0 ? BANG_MORE : 1;
            if (gate === 2) b += b > 0 ? BANG_MORE : 1;
        }
        Tricks.knock -= dt;
        if (a + b > 0 && Tricks.knock <= 0) {
            Tricks.knock = 1;
            if (a > 0) Noise.make(Street.gateA, NOISE_BANG);
            if (b > 0) Noise.make(Street.gateB, NOISE_BANG);
        }
        Tricks.bangA = Math.min(1, Tricks.bangA + a * dt / BANG_TIME);
        Tricks.bangB = Math.min(1, Tricks.bangB + b * dt / BANG_TIME);
        const before = Round.openA || Round.openB;
        if (Tricks.bangA >= 1 && !Round.openA) {
            Round.openA = true;
            Tricks.banged += 1;
        }
        if (Tricks.bangB >= 1 && !Round.openB) {
            Round.openB = true;
            Tricks.banged += 1;
        }
        if (!before && (Round.openA || Round.openB)) Round.clock = NANAY_TIME;
    }

    /** With one of three or more left, a hole opens in the fence, not beside a hunter. */
    static lastOne() {
        if (Tricks.hole !== 0 || Round.small) return;
        let left: i32 = 0;
        for (const k of Kid.findAll()) if (k.role === Role.Kid && k.mode !== Mode.Home) left += 1;
        if (left !== 1) return;
        const first: i32 = Math.floor(Math.random() * 8) as i32;
        for (let i: i32 = 0; i < 8; i++) {
            const n: i32 = (first + i) % 8;
            const x = n % 2 === 0 ? 1 : -1;
            const z = n % 4 < 2 ? 1 : -1;
            const at = n < 4 ? new Vec3(x * 34.5, 0, z * 28.2) : new Vec3(x * 47.2, 0, z * 14.5);
            let near = 99;
            for (const h of Kid.findAll()) if (h.hunts() && h.mode !== Mode.Home) near = Math.min(near, h.position.distance(at));
            if (near < 16 && i < 7) continue;
            Tricks.holeAt = at;
            Tricks.hole = 1;
            Tricks.holes += 1;
            return;
        }
    }

    static close(h: Kid) {
        Tricks.hole = 2;
        Tricks.closed += 1;
        h.wait = 1;
        Noise.make(h.position, NOISE_MESS);
    }

    /** Every tick of a round, before the touches. */
    static tick(dt: number) {
        for (const e of Errand.findAll()) {
            e.touched = Math.max(0, e.touched - dt);
            e.block = Math.max(0, e.block - dt);
            e.messed = Math.max(0, e.messed - dt);
        }
        for (const k of Kid.findAll()) {
            if (!k.playing || k.mode === Mode.Home) continue;
            if (k.hunts()) Tricks.hunter(k, dt);
            else Tricks.kid(k, dt);
        }
        Tricks.gates(dt);
        Tricks.lastOne();
    }
}
