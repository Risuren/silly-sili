// What the bots do. Good enough for one person to judge the game alone, and no smarter. Part of the match.
import { after, Match, simulate, Simulated, Vec3, type i32 } from "@purrnet/cheetah";
import { Can, Hold, Kid, Mode, Power, Role } from "./kid.js";
import { Phase, Round } from "./round.js";
import { Errand, Fall, Crate, Job, Noise, Slipper, Stage, Street } from "./street.js";
import { Tricks } from "./tricks.js";
import { CHASE_SIGHT, FAN_BEAT, GRAB_REACH, HAGIS_FAR, LEAP_LEAVE, LEAP_NEAR, LOUD, WALK, WATER_REACH } from "./tuning.js";

export class Bots extends Simulated {
    @simulate @after(() => Round.flow) static plan() {
        if (Round.phase !== Phase.Play && Round.phase !== Phase.Lobby) return;
        for (const me of Kid.findAll()) {
            if (!me.bot || me.mode === Mode.Home) continue;
            me.act = false;
            me.cast = false;
            me.quiet = false;
            me.step = false;
            const leapt = me.leap;
            me.leap = false;
            me.slipUp = false;
            me.sakto = false;
            let stay = false;
            if (Round.phase === Phase.Lobby) stay = Bots.idle(me);
            else if (me.hunts()) Bots.hunt(me);
            else if (me.mode === Mode.Burning) Bots.burn(me);
            else stay = Bots.kid(me, leapt);

            // Walk there, looking for the way again a few times a second
            me.think -= 1;
            if (me.think <= 0 || me.position.distance(me.next) < 0.3) {
                const kid = me.leap; // on their way they go round things. Jumps are for a Taya right behind them
                // A hunter who has begun to go around something goes on that way. Otherwise the two dance on the spot
                me.kept += 1;
                if (!me.hunts() || me.kept > 6 || me.detour > 0 || me.position.distance(me.next) < 0.6
                    || Street.clear(me.position, me.plan, false) || !Street.clear(me.position, me.next, false)) {
                    me.next = Street.toward(me.position, me.plan, kid);
                    me.kept = 0;
                }
                me.think = 8;
            }
            const to = me.next.sub(me.position);
            const flat = new Vec3(to.x, 0, to.z);
            let wish = !stay && flat.lengthSq() > 0.01 ? flat.normalized() : Vec3.zero;
            if (me.detour > 0) {
                me.detour -= Match.deltaTime;
                if (!stay && me.detour > 0) wish = new Vec3(wish.z * me.side + wish.x * 0.3, 0, -wish.x * me.side + wish.z * 0.3).normalized();
            }
            me.wish = me.quiet ? wish.scale(WALK) : wish;
        }
    }

    /** Goes somewhere new: look for the way at once. */
    static go(me: Kid, to: Vec3) {
        if (to.distance(me.plan) > 2.5) me.think = Math.min(me.think, 1);
        me.plan = to;
    }

    /** In the lobby: runs somewhere near the store, stands a while, runs again. */
    static idle(me: Kid): boolean {
        if (me.position.distance(me.plan) > 0.6 && Math.random() > 0.005) return false;
        if (Math.random() < 0.02) Bots.go(me, Street.free(Math.random() * 22 - 11, Math.random() * 11 - 5.5, 0.6));
        return me.position.distance(me.plan) <= 0.6;
    }

    // ---- The Taya and the minions

    static hunt(me: Kid) {
        const dt = Match.deltaTime;
        let seen: Kid | null = null;
        let near = 99;
        me.bored = Math.max(0, me.bored - dt);
        for (const k of Kid.findAll()) {
            if (k.role !== Role.Kid || k.mode !== Mode.Free || k.safe > 0 || k.hidden) continue;
            let away = k.position.distance(me.position);
            if (away > (me.bored > 0 ? 5 : 15) || (away > 3 && !Street.sees(me.position, k.position))) continue;
            if (k.seat === me.prey) away -= 4; // sticks with one
            if (Round.marked(k)) away -= 3; // nearly caught
            for (const o of Kid.findAll()) // another hunter is on them already
                if (o !== me && o.role === Role.Taya && o.prey === k.seat && o.position.distance(k.position) < k.position.distance(me.position)) away += 7;
            away += k.tags * 3; // leaves the ones it already got for later, so nobody is picked on
            if (away < near) {
                near = away;
                seen = k;
            }
        }
        // Saw them climb into a drum just now: look into it, unless someone else is very close
        if (me.prey >= 0 && me.lost > 1.8 && near > 4) for (const k of Kid.findAll()) {
            if (k.seat !== me.prey || !k.hidden) continue;
            Bots.go(me, k.position);
            me.lost = 2.5;
            me.act = me.can === Can.Check;
            return;
        }
        if (seen !== null) {
            if (seen.seat !== me.prey) me.tired = 0;
            me.traced = 0;
            me.prey = seen.seat;
            me.lost = 2.5;
            me.tired += dt;
            // Gigil makes a long chase worth it, but only right behind them
            if (me.tired > (seen.position.distance(me.position) < 7 ? 26 : 13) && near > 3) {
                // This one is too good. Off to guard something else.
                me.tired = 0;
                me.bored = 6;
                me.lost = 0;
                me.prey = -1;
                Bots.guard(me);
                return;
            }
            const away = seen.position.distance(me.position);
            const ahead = seen.position.add(seen.moved.scale(Math.min(0.5, away * 0.06)));
            Bots.go(me, Street.free(ahead.x, ahead.z, 0.5));
            const straight = me.facing.dot(seen.position.sub(me.position).normalized());
            me.act = me.can === Can.Dash && away > 1.8 && away < 3.6 && straight > 0.9 && Math.random() < 0.06; // not the moment it can: a person needs a moment too
            // Powder marks them from a little further away, or slows them down
            me.cast = me.power === Power.Hagis && !Round.marked(seen) && away > 3.5 && away < HAGIS_FAR - 1.5 && straight > 0.92 && Math.random() < 0.1;
            return;
        }
        // The hole in the fence, when it comes past it
        if (Tricks.hole === 1 && Tricks.holeAt.distance(me.position) < 11 && Street.sees(me.position, Tricks.holeAt)) {
            Bots.go(me, Tricks.holeAt);
            me.act = me.can === Can.Close;
            return;
        }
        // Someone it smelled
        for (const k of Kid.findAll()) {
            if (k.smelt <= 0 || k.role !== Role.Kid || k.position.distance(me.position) >= near) continue;
            near = k.position.distance(me.position);
            Bots.go(me, k.position);
            me.prey = k.seat;
            me.lost = 3;
        }
        if (near < 99) return;
        // Happens to pass a drum
        if (me.can === Can.Check && Math.random() < 0.02) me.act = true;
        if (me.lost > 0) {
            // Still running to where it last saw them
            me.lost -= dt;
            if (me.position.distance(me.plan) > 1.2) return;
        }
        // Footprints lead on from there, if they ran
        if (me.prey >= 0 && me.traced < 3) for (const k of Kid.findAll()) {
            if (k.seat !== me.prey || k.role !== Role.Kid || k.mode !== Mode.Free || k.hidden || k.clean > 0) continue;
            if (k.moved.length() < LOUD || k.position.distance(me.position) > CHASE_SIGHT) continue;
            me.traced += 1;
            me.lost = 1.5;
            Bots.go(me, k.position);
            return;
        }
        me.prey = -1;
        me.tired = 0;
        if (me.can === Can.Mess && Math.random() < 0.1) me.act = true;
        if (me.power === Power.Amoy && me.castWait <= 0 && Math.random() < 0.01) me.cast = true;

        // A noise is worth a look
        let heard: Noise | null = null;
        let freshest = 1.2;
        for (const n of Noise.findAll()) {
            if (n.left > freshest && n.position.distance(me.position) < n.reach) {
                freshest = n.left;
                heard = n;
            }
        }
        if (heard !== null) {
            Bots.go(me, heard.position);
            me.lost = 0;
            return;
        }
        if (me.position.distance(me.plan) > 1.6 && Math.random() > 0.001) return;
        Bots.guard(me);
    }

    /** Nothing to go on: guard something. A gate at the end, otherwise an errand nobody has finished. */
    static guard(me: Kid) {
        if (Round.uwi()) {
            const a = Round.useA && (!Round.useB || Math.random() < 0.5);
            const gate = a ? Street.gateA : Street.gateB;
            Bots.go(me, Street.free(gate.x * (0.6 + Math.random() * 0.25), gate.z * (0.75 + Math.random() * 0.2), 0.6));
            return;
        }
        let pick: Errand | null = null;
        let best = -1;
        for (const e of Errand.findAll()) {
            if (e.seat < 0 || e.stage === Stage.Done) continue;
            const score = Math.random() + (e.touched > 0 ? 0.6 : e.hits > 0 ? 0.35 : 0);
            if (score > best) {
                best = score;
                pick = e;
            }
        }
        if (pick !== null) Bots.go(me, Street.free(pick.position.x + Math.random() * 4 - 2, pick.position.z + Math.random() * 3 - 1.5, 0.6));
    }

    // ---- A kid on fire

    static burn(me: Kid) {
        // Fans in rhythm, about every other beat, and shuffles to the nearest friend
        let friend: Kid | null = null;
        let near = 999;
        for (const k of Kid.findAll()) {
            if (k === me || k.hunts() || k.mode !== Mode.Free) continue;
            const away = k.position.distance(me.position);
            if (away < near) {
                near = away;
                friend = k;
            }
        }
        const water = Round.water(me.position);
        if (water.distance(me.position) < (Round.small ? near : near - 8)) Bots.go(me, water);
        else if (friend !== null) Bots.go(me, friend.position);
        me.act = Math.abs(me.fan - Math.round(me.fan / FAN_BEAT) * FAN_BEAT) < 0.05 && Math.random() < 0.25;
    }

    // ---- A kid. Says true to stand still.

    static kid(me: Kid, leapt: boolean): boolean {
        let hunter: Kid | null = null;
        let danger = 99;
        for (const h of Kid.findAll()) {
            if (!h.hunts()) continue;
            let away = h.position.distance(me.position);
            if (h.stun > 1 || h.rest > 0.5 || h.hop > 0.8) away += 3;
            if (away > 4 && !Street.sees(me.position, h.position)) continue;
            if (away < danger) {
                danger = away;
                hunter = h;
            }
        }
        // Round the obstacle first. A jump is kept for when the Taya is close, and then it's not given up halfway
        me.leap = hunter !== null && me.breath > 0 && danger < (leapt ? LEAP_LEAVE : LEAP_NEAR);
        // It winds up to throw: step aside
        if (hunter !== null && hunter.wind > 0 && danger < 11 && me.detour <= 0 && Math.random() < 0.06) {
            me.side = Math.random() < 0.5 ? 1 : -1;
            me.detour = 0.7;
        }
        let friend: Kid | null = null;
        let friendAway = 99;
        for (const f of Kid.findAll()) {
            if (f === me || f.role !== Role.Kid || f.mode !== Mode.Burning) continue;
            const away = f.position.distance(me.position);
            if (away < friendAway) {
                friendAway = away;
                friend = f;
            }
        }

        // A friend right here: save them, unless a hunter stands guard
        let guard = 99;
        if (friend !== null) for (const h of Kid.findAll()) if (h.hunts() && h.stun < 1.5) guard = Math.min(guard, h.position.distance(friend.position));
        if (friend !== null && friendAway < 8) {
            if (me.can === Can.Throw && friend.hot <= 0 && friendAway > 2.5 && Street.sees(me.position, friend.position)) {
                me.facing = friend.position.sub(me.position).normalized();
                me.act = true;
            }
            if (friendAway + 1 < guard || friendAway < 2.2) {
                Bots.go(me, friend.position);
                return friendAway < 1.2;
            }
        }

        // Nearly home beats running away
        let gate = Bots.gate(me);
        let open = Round.uwi();
        if (Tricks.hole === 1 && (!open || me.position.distance(Tricks.holeAt) < me.position.distance(gate))) {
            gate = Tricks.holeAt;
            open = true;
        }
        const hole = gate.distance(Tricks.holeAt) < 0.1;
        const way = open && (hole || (Round.openA && gate.distance(Street.gateA) < 0.1) || (Round.openB && gate.distance(Street.gateB) < 0.1)); // nothing to bang on first
        if (way && me.position.distance(gate) < 9 && (hunter === null || me.position.distance(gate) < hunter.position.distance(gate))) {
            Bots.go(me, gate);
            return hole && me.position.distance(gate) < 0.8; // lying still to crawl through
        }

        const brave = me.busy ? 7 : 9; // a busy kid notices late
        if (hunter !== null && danger < brave && me.safe < 1) {
            Bots.flee(me, hunter, danger);
            me.fear = 2;
            return false;
        }
        // Smelled: away from here
        if (me.smelt > 0) me.fear = Math.max(me.fear, 1);
        // Out of sight is not gone: runs on to where it was going, and catches its breath there
        if (hunter === null && me.fear > 0) {
            me.fear -= Match.deltaTime;
            return me.position.distance(me.plan) < 0.6;
        }
        // The rhyme is close, but nobody is in sight: quietly now
        if (hunter === null) for (const h of Kid.findAll()) if (h.role === Role.Taya && h.position.distance(me.position) < 13) me.quiet = true;

        if (!Round.light(me)) {
            for (const e of Errand.findAll()) if (e.holder === me.seat) Bots.go(me, e.goal);
            return false;
        }

        if (friend !== null && (guard > 7 || friend.burn < 8)) {
            // Only the nearest one goes, or everyone would
            let first = true;
            for (const k of Kid.findAll()) {
                if (k === me || k.role !== Role.Kid || k.mode !== Mode.Free) continue;
                if (k.position.distance(friend.position) < friendAway) first = false;
            }
            if (first) {
                Bots.go(me, friend.position);
                return false;
            }
        }

        if (open) {
            Bots.go(me, gate);
            if (me.can === Can.Bang) {
                me.act = !me.bangs && me.wait <= 0;
                return true;
            }
            return me.position.distance(gate) < 0.8;
        }
        // Burnt lips and water close by
        if (me.sting > 12) {
            const water = Round.water(me.position);
            const away = water.distance(me.position);
            if (away < (me.plan.distance(water) < 0.5 ? 20 : 11)) { // once on its way it goes on
                Bots.go(me, water);
                return away < WATER_REACH - 0.6;
            }
        }
        // A slipper on the way
        if (me.can === Can.Slipper) me.act = true;
        if (me.hold === Hold.Nothing && me.job < 0) for (const s of Slipper.findAll()) {
            if (s.holder >= 0 || s.flying || s.position.distance(me.position) > 9) continue;
            // Only one that is close and right there, but once on its way it goes on
            if (me.plan.distance(s.position) > 0.5 && (s.position.distance(me.position) > 7 || !Street.clear(me.position, s.position, true))) continue;
            let shared = false; // next to a friend the button takes over an errand instead
            if (Round.unfinished(me.seat) === 0) for (const k of Kid.findAll()) if (k !== me && k.role === Role.Kid && k.position.distance(s.position) < 5) shared = true;
            if (shared) continue;
            Bots.go(me, s.position);
            return false;
        }
        // A friend with burnt lips, and nothing to fear: they can have the ice
        if (me.hold === Hold.Ice && me.can === Can.Throw) for (const k of Kid.findAll()) {
            if (k === me || k.role !== Role.Kid || k.mode !== Mode.Free || k.sting < 12 || k.hidden) continue;
            const away = k.position.distance(me.position);
            if (away < 2 || away > 7 || !Street.sees(me.position, k.position)) continue;
            me.facing = k.position.sub(me.position).normalized();
            me.act = true;
        }
        // Passing the ice box with empty hands: take one along
        if (me.can === Can.Take && Round.ice > 1) me.act = true;
        if (me.hold === Hold.Nothing && Round.ice > 1 && me.job < 0 && me.position.distance(Street.iceAt) < 9) {
            Bots.go(me, Street.iceAt);
            return false;
        }
        return Bots.errand(me);
    }

    /** The open gate to run for: near me, and not near a hunter. */
    static gate(me: Kid): Vec3 {
        if (!Round.useB) return Street.gateA;
        if (!Round.useA) return Street.gateB;
        // The one that is further open is worth a walk
        let a = me.position.distance(Street.gateA) - Tricks.bangA * 40;
        let b = me.position.distance(Street.gateB) - Tricks.bangB * 40;
        for (const h of Kid.findAll()) {
            if (!h.hunts()) continue;
            a += Math.max(0, 25 - h.position.distance(Street.gateA));
            b += Math.max(0, 25 - h.position.distance(Street.gateB));
        }
        return a < b ? Street.gateA : Street.gateB;
    }

    /** Runs to the corner that is best to reach and worst for the hunter, using what's on the way. */
    static flee(me: Kid, hunter: Kid, danger: number) {
        const to = hunter.position.sub(me.position).normalized();
        if (me.can === Can.Knock && danger < 5) {
            // Only when the crates would land between us
            for (const c of Crate.findAll()) {
                if (c.state !== Fall.Up || c.position.distance(me.position) > 2.5) continue;
                const lies = new Vec3(c.downX, 0, c.downZ);
                if (lies.sub(me.position).dot(to) > -0.6) me.act = true;
            }
        } else if (me.can === Can.Throw && danger < 5.5 && (me.hold === Hold.Slipper ? me.target >= 0 : hunter.slow <= 0 && Street.sees(me.position, hunter.position))) {
            if (me.hold === Hold.Ice) me.facing = to;
            me.act = true;
        }

        if (me.think > 1 && me.position.distance(me.plan) > 0.8) return;
        const n: i32 = Street.pointX.length;
        let best = -9999;
        let pick = me.position.sub(to.scale(4));
        let turn = pick;
        if (Street.nearAt.length > n) {
            // Where can I be before the hunter is, on foot? The further it is for them, the better
            const sooner: number[] = [];
            const theirs = Street.ways(hunter.position, false, sooner);
            for (let i: i32 = 0; i < n; i++) sooner.push(Math.min(60, theirs[i]) * 0.85 - 0.8);
            const mine = Street.ways(me.position, me.leap, sooner);
            for (let i: i32 = 0; i < n; i++) {
                const first: i32 = Math.round(mine[n + i]);
                if (first < 0 || mine[i] < 2 || mine[i] > 30) continue;
                const p = new Vec3(Street.pointX[i], 0, Street.pointZ[i]);
                let score = Math.min(40, theirs[i]) - mine[i] * 0.8;
                if (p.distance(me.plan) < 1) score += 5; // no dithering
                if (score + 4 <= best) continue;
                if (!Street.sees(hunter.position, p)) score += 4;
                if (score > best) {
                    best = score;
                    pick = p;
                    turn = new Vec3(Street.pointX[first], 0, Street.pointZ[first]);
                }
            }
        }
        me.plan = pick;
        me.next = turn;
        me.think = 12;
    }

    /** Picks one of its own errands, walks there and does it, not perfectly. */
    static errand(me: Kid): boolean {
        let mine: Errand | null = null;
        for (const e of Errand.findAll()) if (e.id === me.chosen && e.seat === me.seat && e.stage !== Stage.Done && e.holder < 0 && e.block <= 0) mine = e;
        if (mine === null) {
            let best = 999;
            for (const e of Errand.findAll()) {
                if (e.seat !== me.seat || e.stage === Stage.Done || e.holder >= 0) continue;
                let cost = e.position.distance(me.position) + Math.random() * 14 - (e.hits > 0 || e.stage !== Stage.Work ? 12 : 0);
                for (const h of Kid.findAll()) if (h.hunts() && h.position.distance(e.position) < 9) cost += 20;
                if (e.block > 0) cost += 25;
                if (cost < best) {
                    best = cost;
                    mine = e;
                }
            }
        }
        if (mine === null) {
            me.busy = false;
            return Bots.help(me);
        }
        if (me.busy && me.job !== mine.id) me.busy = false;
        me.chosen = mine.id;
        const away = mine.position.distance(me.position);

        if (mine.job === Job.Manok && mine.stage === Stage.Work) {
            Bots.go(me, mine.position);
            me.act = me.can === Can.Grab && away < GRAB_REACH && Math.random() < 0.2;
            return false;
        }
        if (mine.stage === Stage.Carry) {
            Bots.go(me, mine.position);
            me.act = me.can === Can.Pick;
            return away < 0.8;
        }
        // Around the thing, not on top of it, so two can share it
        const spot = Street.free(mine.position.x + (me.seat % 3 - 1) * 0.9, mine.position.z + 0.7, 0.55);
        Bots.go(me, spot);
        if (me.job === mine.id && me.position.distance(spot) < 0.5) {
            // About as fast as a person at the small game, with a mistake now and then
            if (!me.busy) me.act = true;
            else {
                me.pace -= Match.deltaTime;
                if (me.pace <= 0) {
                    me.pace = Bots.pace(mine) * (0.7 + Math.random() * 0.6);
                    if (Math.random() < 0.08) me.slipUp = true;
                    else me.step = true;
                }
            }
        }
        return me.position.distance(spot) < 0.5;
    }

    /** Seconds for one step of a small game. */
    static pace(e: Errand): number {
        if (e.stage === Stage.Last) return e.job === Job.Ihaw ? 1.8 : 2.4;
        switch (e.job) {
            case Job.Igib: return 1;
            case Job.Sampay: return 2.2;
            case Job.Walis: return 2;
            case Job.Hugas: return 2.1;
            case Job.Load: return 4.2;
            case Job.Kuryente: return 1.6;
            case Job.Tsinelas: return 2.8;
            default: return 5;
        }
    }

    /** All its own are done: takes one over from whoever has the most left. */
    static help(me: Kid): boolean {
        let friend: Kid | null = null;
        let most: i32 = 1;
        for (const k of Kid.findAll()) {
            if (k === me || k.role !== Role.Kid || k.mode !== Mode.Free || Round.spare(k) === null) continue;
            const left = Round.unfinished(k.seat);
            if (left > most) {
                most = left;
                friend = k;
            }
        }
        if (friend === null) return true;
        Bots.go(me, friend.position);
        me.act = me.can === Can.Share;
        return me.can === Can.Share;
    }
}
