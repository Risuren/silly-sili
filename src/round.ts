// The rules of the round. Every device runs this file the same way, tick by tick. It never draws or plays a sound.
import { after, Events, Match, on, Quat, simulate, Simulated, Vec3, type i32, type PlayerID } from "@purrnet/cheetah";
import { Bots } from "./bots.js";
import { Can, Hold, Kid, Mode, Role } from "./kid.js";
import { Block, Crate, Errand, Fall, Fly, Ice, Job, Noise, Slipper, Stage, Street } from "./street.js";
import { Tricks } from "./tricks.js";
import {
    APART, BODY, BOOST, BOOST_TIME, BREAK_TIME, BURN_SPEED, BURN_TIME, CHECK_REACH, CHECK_WAIT, CLOSE_REACH, DASH_SPEED, DASH_TIME, DONE_BLUR, DROP_OFF,
    CARD_TIME, FILL_TO, FUMBLE, GRAB_REACH, GRIP, GUARD_REACH, GUARD_SLOW, HEAD_START, HELP_REACH, HELP_TIME, HIDE_REACH, HOME_TIME, MOST_PLAYERS, QUICK_AGAIN, QUICK_LATE, WATER_REACH, WATER_TIME, WATER_TIME_ALONE,
    BREATH, BREATH_BACK, HOP_KID, HOP_TAYA, HOP_TIRED, CORNER_FAST, PUSH_TIME, HOT_TIME, ICE_MOST, ICE_REACH, ICE_REFILL, ICE_START, JOB_REACH, KID_SPEED, KNOCK_REACH, KNOCK_STUN, LEAD_TIME, LEFT_TIME, LOAD_TIME,
    MINION_SPEED, NIGHT_BOOST, NOISE_CLANG, NOISE_CLIP_MISS, NOISE_CLUCK, NOISE_DONE, NOISE_DRUM, NOISE_GRASS, NOISE_KNOCK, NOISE_PUMP, NOISE_PUMP_MISS, NOISE_SHOUT, NOISE_SMALL, NOISE_SMOKE,
    PICK_TIME, RESULT_TIME, ROUND_TIME, RUSTLE_TIME, SAFE_TIME, REST_BURN, REST_SPEED, REST_STING, SHARE_REACH, SHORT_TIME, SLIP_TIME, SLOW_TIME, STEP_WAIT, STING_SAFE, STING_TIME, TAGS_TO_TURN,
    CLEAN_TIME, HAGIS_SLOW, HAGIS_WIDE, HAGIS_BEND, DASH_AIM, LOUD, SLIPPERS, TRIP_AGAIN, TRIP_LATE, TRIP_TIME, TAG_REACH, TAYA_SPEED, THROW_SPEED, THROW_TIME, TICK_TIME, TOUCHED_TIME, WATER_SPEED,
} from "./tuning.js";

/** Lobby: run around until the leader starts. Chant: the song that shows who the Taya is. */
export const enum Phase { Play = 0, KidsWin = 1, TayaWins = 2, Lobby = 3, Chant = 4 }

export class Round extends Simulated {
    static phase: Phase = Phase.Play;
    static clock = 0;
    static number: i32 = 0;
    static done: i32 = 0; // errands finished
    static home: i32 = 0;
    static useA = false; // the gates that may be banged open now. Any of them means: time to go home
    static useB = false;
    static openA = false; // and the open ones
    static openB = false;
    static ice: i32 = 0; // bags in the ice box
    static melt = 0; // seconds until the next bag
    static song = 0; // how long the song takes, in seconds
    static restart = true;
    static called = false; // the leader pressed start: the song begins when everybody has the street in front of them
    static hold = 0; // how much longer it waits for the slowest
    static demo = true; // nobody has left the menu yet: bots play behind it
    static demoSize: i32 = FILL_TO;
    static leader: i32 = -1; // the seat that may start
    static fillTo: i32 = FILL_TO; // bots join until there are this many. 0: no bots
    static tayaPick: i32 = 0; // how many Tayas the leader wants. 0: as many as is best for the number of players

    // What depends on how many play. See scale()
    static tayas: i32 = 1;
    static each: i32 = 4; // errands each kid gets
    static total: i32 = 16; // all of them together
    static needed: i32 = 13; // how many must be done
    static homeNeeded: i32 = 2;
    static pace = 1; // times the Taya's speed
    static dashWait = 6;
    static small = false; // one or two kids: water helps them when nobody can

    static asked: i32 = -1; // the seat that asked to change sides
    static askedTaya = false;
    static strangers = false; // Quick Play: see Kid.strangers()
    static wait = 0; // seconds until it starts by itself
    static waiting: PlayerID[] = [];
    static left: PlayerID[] = [];

    // Counted for the result screen and for tests
    static tagged: i32 = 0;
    static saved: i32 = 0;
    static stung: i32 = 0; // first touches
    static iceHits: i32 = 0;
    static turned: i32 = 0;
    static knocked: i32 = 0;
    static kickedIn: i32 = 0;
    static hops: i32 = 0;
    static slips: i32 = 0;
    static alarms: i32 = 0;
    static passed: i32 = 0; // errands that went to someone else
    static hides: i32 = 0; // into a drum
    static checks: i32 = 0; // drums the Taya looked into
    static found: i32 = 0; // with someone in it

    @on(Events.Started) static start() {
        for (let i: i32 = 0; i < MOST_PLAYERS; i++) Kid.spawn({ seat: i, mode: Mode.Home, position: new Vec3(i * 2 - 9, 0, 5) });
        for (let i: i32 = 0; i < SLIPPERS; i++) Slipper.spawn({ nr: i });
    }

    @on(Events.PlayerJoined) static join(e: Events.PlayerJoined) {
        Round.waiting.push(e.player);
    }

    @on(Events.PlayerLeft) static leave(e: Events.PlayerLeft) {
        Round.left.push(e.player);
    }

    /** Gives people a kid, and a bot the kid of someone who left. One of each a tick keeps this simple. */
    @simulate static seats() {
        if (Round.left.length > 0) {
            const gone = Round.left[0];
            Round.left.splice(0, 1);
            for (let i: i32 = Round.waiting.length - 1; i >= 0; i--) if (Round.waiting[i] === gone) Round.waiting.splice(i, 1);
            for (const k of Kid.findAll()) {
                if (!k.taken || k.owner !== gone) continue;
                k.bot = true;
                k.taken = false;
                k.nick = "";
                k.look = -1;
                k.aim = Vec3.zero;
                k.removeOwnership();
            }
            return;
        }
        if (Round.waiting.length === 0) return;
        const player = Round.waiting[0];
        let seat: Kid | null = null;
        for (const k of Kid.findAll()) {
            if (k.taken && k.owner === player) { // they came back
                Round.waiting.splice(0, 1);
                return;
            }
            if (k.taken) continue;
            // They're still in the menu: a kid who isn't playing will do
            if (seat === null || (seat.playing && !k.playing)) seat = k;
        }
        if (seat !== null) { // with every seat taken they wait. The page tells them it is full
            Round.waiting.splice(0, 1);
            seat.taken = true;
            seat.giveOwnership(player);
        }
    }

    @simulate @after(() => Round.seats) static flow() {
        if (Match.tick < 3) return; // what was made at the start can be found only now
        const people = Round.people();
        let led = false;
        for (const k of Kid.findAll()) if (k.seat === Round.leader && !k.bot) led = true;
        if (!led) {
            Round.leader = -1;
            for (const k of Kid.findAll()) if (!k.bot && (Round.leader < 0 || k.seat < Round.leader)) Round.leader = k.seat;
        }
        if (people === 0) {
            // Everybody went back to the menu: bots play on behind it
            if (!Round.demo && Round.phase !== Phase.Play) Round.restart = true;
            Round.demo = true;
        }
        if (Round.restart) {
            if (Round.demo) for (const k of Kid.findAll()) k.playing = k.seat < Round.demoSize;
            if (Round.number > 0) Street.lay();
            Round.draw();
            Round.begin();
            return;
        }
        if (Round.phase === Phase.Lobby) {
            Round.gather(people);
            if (Round.strangers && !Round.called) {
                Round.wait = people >= MOST_PLAYERS ? 0 : Math.max(0, Round.wait - Match.deltaTime);
                if (Round.wait <= 0 && Round.players() >= 2) Round.call();
            }
            if (!Round.called) return;
            Round.hold -= Match.deltaTime;
            if (Round.players() < 2) Round.called = false;
            else if (Round.hold <= 0 || Round.allHere()) Round.sing();
            return;
        }
        Round.clock -= Match.deltaTime;
        if (Round.phase === Phase.Chant) {
            // The finger has landed: now they are what they are
            if (Round.clock <= CARD_TIME) for (const k of Kid.findAll()) if (k.picked) k.role = Role.Taya;
            if (Round.clock <= 0) Round.begin();
            return;
        }
        if (Round.phase !== Phase.Play) {
            if (Round.clock > 0) return;
            if (Round.demo) Round.restart = true;
            else Round.meet();
            return;
        }

        if (!Round.uwi()) {
            // Errands finished: both gates can be banged open. Time nearly up: only one, so finishing them is worth it.
            if (Round.done >= Round.needed) {
                Round.useA = true;
                Round.useB = true;
                Round.clock = HOME_TIME;
            } else if (Round.clock <= SHORT_TIME) {
                Round.useA = Math.random() < 0.5;
                Round.useB = !Round.useA;
            }
        }

        if (Round.ice < ICE_MOST) {
            Round.melt -= Match.deltaTime;
            if (Round.melt <= 0) {
                Round.ice += 1;
                Round.melt = ICE_REFILL;
            }
        }

        // With nobody of them left on the street, the round is over
        let free: i32 = 0;
        for (const k of Kid.findAll()) if (k.role === Role.Kid && k.mode !== Mode.Home) free += 1;
        if (free > 0 && Round.clock > 0) return;
        Round.phase = Round.home >= Round.homeNeeded ? Phase.KidsWin : Phase.TayaWins;
        Round.clock = RESULT_TIME;
    }

    /** Time to go home. */
    static uwi(): boolean {
        return Round.useA || Round.useB;
    }

    /** The leader wants to begin. */
    static call() {
        if (Round.called) return;
        Round.called = true;
        Round.hold = LOAD_TIME;
    }

    /** Has everybody's page made this street, and loaded the song? */
    static allHere(): boolean {
        for (const k of Kid.findAll()) if (!k.bot && k.here !== Street.sign) return false;
        return true;
    }

    /** How many people are out of the menu. */
    static people(): i32 {
        let n: i32 = 0;
        for (const k of Kid.findAll()) if (!k.bot) n += 1;
        return n;
    }

    /** How many are on the street, with bots. */
    static players(): i32 {
        let n: i32 = 0;
        for (const k of Kid.findAll()) if (k.playing) n += 1;
        return n;
    }

    /** Someone pressed a button in the menu. In the middle of a round they take over from a bot, if there is one. */
    static enter(me: Kid) {
        me.bot = false;
        me.since = 1;
        if (Round.demo) {
            Round.demo = false;
            Round.fillTo = FILL_TO;
            Round.tayaPick = 0;
            Round.strangers = false;
            Round.meet();
            return;
        }
        if (Round.strangers && Round.phase === Phase.Lobby) Round.wait = Math.max(Round.wait, QUICK_LATE);
        if (me.playing || (Round.phase !== Phase.Play && Round.phase !== Phase.Chant)) return;
        let best: Kid | null = null;
        let least = 99;
        for (const k of Kid.findAll()) {
            if (!k.playing || k.taken || !k.bot || k.mode === Mode.Home || k.role === Role.Taya || k.picked) continue;
            // The nicest one is free, with no touches yet
            const cost = k.tags * 2 + (k.role === Role.Kid ? 0 : 20) + (k.mode === Mode.Burning ? 9 : 0) + (k.sting > 0 ? 1 : 0) + (k.prey >= 0 ? 1 : 0);
            if (cost < least) {
                least = cost;
                best = k;
            }
        }
        if (best === null) return; // they watch, and are in for the next round
        const player = me.owner;
        const nick = me.nick;
        const look = me.look;
        me.bot = true;
        me.taken = false;
        me.nick = "";
        me.look = -1;
        me.removeOwnership();
        best.bot = false;
        best.taken = true;
        best.nick = nick;
        best.look = look;
        best.power = me.power;
        best.since = 1;
        best.busy = false;
        best.safe = Math.max(best.safe, SAFE_TIME);
        best.giveOwnership(player);
        if (Round.leader === me.seat) Round.leader = best.seat;
    }

    /** Everybody meets at the store, before the first round and after each one. */
    static meet() {
        Round.phase = Phase.Lobby;
        Round.called = false;
        Round.wait = QUICK_AGAIN;
        Round.clock = 0;
        Round.clear();
        Street.lay(); // now nobody sees it change
        for (const k of Kid.findAll()) {
            k.playing = false; // gather() brings back who stays
            k.mode = Mode.Home;
            k.role = Role.Kid;
            k.picked = false;
        }
    }

    /** In the lobby: people are on the street, and bots up to the number the leader chose. */
    static gather(people: i32) {
        let bots: i32 = Math.max(0, Round.fillTo - people);
        let place: i32 = 0;
        for (const k of Kid.findAll()) {
            let stays = !k.bot;
            if (k.bot && bots > 0) {
                bots -= 1;
                stays = true;
            }
            if (stays && !k.playing) {
                k.playing = true;
                k.role = Role.Kid;
                Round.fresh(k);
                k.position = Round.spot(place);
                k.plan = k.position;
                k.facing = Vec3.forward;
                k.snap();
            } else if (!stays && k.playing) {
                k.playing = false;
                k.mode = Mode.Home;
            }
            if (stays) place += 1;
        }
    }

    /** Where the kids stand at first: two rows in front of the store. */
    static spot(place: i32): Vec3 {
        const row: i32 = place < 5 ? 0 : 1;
        return new Vec3((place - row * 5) * 2.4 - 3.6, 0, (place % 2 === 0 ? 5.2 : 4.4) - row * 1.5);
    }

    /** How many Tayas are best for so many players. */
    static advised(total: i32): i32 {
        return total >= 8 ? 2 : 1;
    }

    /** The fewest a leader may choose. One can't watch nine, and the song can count only eight out. */
    static fewest(total: i32): i32 {
        return total >= 10 ? 2 : 1;
    }

    /** And the most. At least three of the Tropa must be left. */
    static most(total: i32): i32 {
        return total >= 8 ? 3 : total >= 5 ? 2 : 1;
    }

    /** How many there will be: what the leader chose, if it can be done with so many players. */
    static tayasFor(total: i32): i32 {
        if (Round.tayaPick <= 0) return Round.advised(total);
        return Math.max(Round.fewest(total), Math.min(Round.most(total), Round.tayaPick));
    }

    /** Sets everything that depends on how many play. */
    static scale(total: i32) {
        Round.tayas = Round.tayasFor(total);
        const kids: i32 = total - Round.tayas;
        Round.each = total >= 3 && total <= 5 ? 5 : 4;
        Round.total = kids * Round.each;
        // About five of six, a little less in the sizes that are hard for the kids
        Round.needed = kids === 1 ? 3 : total === 3 ? 6 : total === 4 ? 11 : total === 5 ? 13 : total === 6 ? 14 : total === 7 ? 16 : total === 8 ? 13 : total === 9 ? 14 : 15;
        Round.homeNeeded = kids >= 5 ? 3 : kids >= 3 ? 2 : 1;
        Round.pace = total <= 2 ? 0.8 : total === 3 ? 0.8 : total === 4 ? 0.95 : total === 5 ? 1 : total === 6 ? 1.03
            : total === 7 ? 1.04 : total === 8 ? 0.89 : total === 9 ? 0.89 : 0.89;
        Round.dashWait = total === 6 ? 5 : total === 7 ? 4 : 6;
        Round.small = kids <= 2;
        if (Round.tayas !== Round.advised(total)) Round.rescale(total);
    }

    /** The leader wants more or fewer Tayas than is best: other numbers keep it fair. */
    static rescale(total: i32) {
        if (Round.tayas < Round.advised(total)) {
            // One Taya for a crowd
            Round.needed = total === 8 ? 25 : 29;
            Round.homeNeeded = 4;
            Round.pace = 1.08;
            Round.dashWait = 3;
            return;
        }
        Round.needed = total === 5 ? 8 : total === 6 ? 10 : total === 7 ? 15 : total === 8 ? 11 : total === 9 ? 13 : 15;
        Round.homeNeeded = total === 9 || total === 10 ? 3 : 2;
        Round.pace = total === 5 ? 0.77 : total === 6 ? 0.79 : total === 7 ? 0.87 : total === 8 ? 0.79 : total === 9 ? 0.79 : 0.8;
        Round.dashWait = 8;
    }

    /** Draws the Tayas. Nearly pure luck: a little likelier the longer you wait, less so right after your turn, and a person counts double. */
    static draw() {
        const total = Round.players();
        Round.scale(total);
        for (const k of Kid.findAll()) k.picked = k.playing && Round.askedTaya && k.seat === Round.asked;
        let left: i32 = Round.tayas;
        for (const k of Kid.findAll()) if (k.picked) left -= 1;
        while (left > 0) {
            left -= 1;
            let all = 0;
            for (const k of Kid.findAll()) all += Round.chance(k, total);
            let ball = Math.random() * all;
            let last: Kid | null = null;
            for (const k of Kid.findAll()) {
                const c = Round.chance(k, total);
                if (c <= 0) continue;
                if (last === null || ball > 0) last = k;
                ball -= c;
            }
            if (last !== null) last.picked = true;
        }
        for (const k of Kid.findAll()) if (k.playing) k.since = k.picked ? 0 : k.since + 1;
        Round.asked = -1;
        Round.askedTaya = false;
    }

    static chance(k: Kid, total: i32): number {
        if (!k.playing || k.picked || k.seat === Round.asked) return 0;
        const luck = k.since === 0 && total >= 3 ? 0.4 : 1 + Math.min(k.since, 6) * 0.15;
        return luck * (k.bot ? 1 : 2);
    }

    /** Who stands where in the ring, in any order: the seats would put the same kids side by side each time. */
    static mix(total: i32): i32[] {
        const seats: i32[] = [];
        for (const k of Kid.findAll()) if (k.playing) seats.push(k.seat);
        // Tayas side by side can happen, but seldom: then it is mixed once more
        for (let again: i32 = 0; again < 2; again++) {
            for (let i: i32 = total - 1; i > 0; i--) {
                const j: i32 = Math.floor(Math.random() * (i + 1)) as i32, seat: i32 = seats[i];
                seats[i] = seats[j];
                seats[j] = seat;
            }
            let beside = false;
            for (let i: i32 = 0; i < total; i++) if (Round.isPicked(seats[i]) && Round.isPicked(seats[(i + 1) % total])) beside = true;
            if (!beside) break;
        }
        return seats;
    }

    static isPicked(seat: i32): boolean {
        for (const k of Kid.findAll()) if (k.seat === seat) return k.picked;
        return false;
    }

    /** The song. Who the Taya is, is drawn now; the page counts so that exactly they are left. */
    static sing() {
        Round.draw();
        Round.clear();
        const total = Round.players();
        const places = Round.mix(total);
        for (const k of Kid.findAll()) {
            if (!k.playing) continue;
            let place: i32 = 0;
            for (let i: i32 = 0; i < total; i++) if (places[i] === k.seat) place = i;
            Round.fresh(k);
            k.role = Role.Kid;
            const turn = place / total * 6.28319;
            const out = new Vec3(Math.sin(turn), 0, Math.cos(turn));
            k.position = Street.ring.add(out.scale(1.4 + total * 0.16));
            k.facing = out.scale(-1);
            k.rotation = Quat.lookRotation(k.facing);
            k.snap();
        }
        Round.phase = Phase.Chant;
        Round.called = false;
        // One song for one or two kids to pick, two songs for more. The page's chant.ts counts the same way
        const kids: i32 = total - Round.tayas;
        Round.song = (kids <= 2 ? 14 : 28) * TICK_TIME + Math.min(kids, 4) * PICK_TIME + LEFT_TIME;
        Round.clock = LEAD_TIME + Round.song + CARD_TIME;
    }

    /** The round begins: the kids at the store, the Tayas far away with their eyes covered. */
    static begin() {
        Round.restart = false;
        Round.called = false;
        Round.number += 1;
        Round.clear();
        let place: i32 = 0;
        let hunters: i32 = 0; // Tayas placed so far: one in the east, one in the west, and a third beside the first
        for (const k of Kid.findAll()) {
            Round.fresh(k);
            k.role = k.picked ? Role.Taya : Role.Kid;
            if (!k.playing) {
                k.mode = Mode.Home;
                continue;
            }
            if (k.picked) {
                k.stun = HEAD_START;
                const west = hunters === 1;
                k.position = new Vec3(west ? -44 : 44, 0, hunters === 2 ? 2 : 0);
                k.facing = west ? Vec3.right : Vec3.left;
                hunters += 1;
            } else {
                k.position = Round.spot(place);
                k.facing = Vec3.right;
                place += 1;
            }
            k.picked = false;
            k.plan = k.position;
            k.snap();
        }
        Round.deal();
        Tricks.begin();
        Round.phase = Phase.Play;
        Round.clock = ROUND_TIME;
    }

    /** Gives every kid their own list: the suka, one long errand, and quick ones, far apart from each other. */
    static deal() {
        const used: i32[] = []; // how many are sent to each place
        for (let i: i32 = 0; i < Street.placeJob.length; i++) used.push(0);
        let id: i32 = 0;
        for (const k of Kid.findAll()) {
            if (!k.playing || k.role !== Role.Kid) continue;
            const mine: i32[] = [];
            for (let n: i32 = 0; n < Round.each; n++) {
                let best = -9999;
                let pick: i32 = -1;
                for (let p: i32 = 0; p < Street.placeJob.length; p++) {
                    const job: i32 = Street.placeJob[p];
                    const kind: i32 = job === Job.Suka ? 0 : job === Job.Igib || job === Job.Manok || job === Job.Ihaw ? 1 : 2;
                    if (kind !== Math.min(n, 2) || used[p] >= (kind === 0 ? 9 : job === Job.Manok ? 1 : kind === 1 ? 3 : 2)) continue;
                    let near = APART;
                    let twice = false;
                    for (const m of mine) {
                        if (Street.placeJob[m] === job) twice = true;
                        if (m !== mine[0]) near = Math.min(near, Round.spotOf(p).distance(Round.spotOf(m)));
                    }
                    if (twice) continue;
                    const score = near * 2 - used[p] * 5 + Math.random() * 14;
                    if (score > best) {
                        best = score;
                        pick = p;
                    }
                }
                if (pick < 0) continue;
                mine.push(pick);
                used[pick] += 1;
                const e = Round.errand(id);
                id += 1;
                if (e === null) continue;
                e.seat = k.seat;
                e.place = pick;
                e.job = Street.placeJob[pick] as Job;
                // Something else to buy each time, for 2 to 5 coins
                e.goods = Math.floor(Math.random() * 4) as i32;
                const tens: i32 = 1 + (Math.floor(Math.random() * 2) as i32);
                const fives: i32 = Math.floor(Math.random() * 2) as i32;
                const ones: i32 = 1 + (Math.floor(Math.random() * 2) as i32);
                e.price = tens * 10 + fives * 5 + ones;
                e.start = new Vec3(Street.placeX[pick], 0, Street.placeZ[pick]);
                e.goal = e.job === Job.Suka ? Street.door(k.seat) : new Vec3(Street.goalX[pick], 0, Street.goalZ[pick]);
                e.position = e.start;
                e.snap();
            }
        }
    }

    static finishAll(k: Kid) {
        for (const e of Errand.findAll()) if (e.seat === k.seat && e.stage !== Stage.Done) Round.finish(e);
    }

    /** For tests: see Kid.task. */
    static give(k: Kid, job: Job, last: boolean) {
        for (const h of Kid.findAll()) if (h.hunts()) h.stun = 300;
        Round.drop(k);
        k.busy = false;
        k.wait = 0;
        for (const e of Errand.findAll()) {
            if (e.seat !== k.seat) continue;
            for (let p: i32 = 0; p < Street.placeJob.length; p++) {
                if (Street.placeJob[p] !== job) continue;
                e.place = p;
                e.job = job;
                e.start = new Vec3(Street.placeX[p], 0, Street.placeZ[p]);
                e.goal = job === Job.Suka ? Street.door(k.seat) : new Vec3(Street.goalX[p], 0, Street.goalZ[p]);
                e.position = last ? e.goal : e.start;
                e.stage = last ? Stage.Last : Stage.Work;
                e.hits = 0;
                e.holder = -1;
                e.snap();
                k.position = Street.free(e.position.x, e.position.z + 0.8, 0.5);
                return;
            }
        }
    }

    /** Where a place is. For the grill that's the grill, not the store. */
    static spotOf(p: i32): Vec3 {
        if (Street.placeJob[p] === Job.Ihaw) return new Vec3(Street.goalX[p], 0, Street.goalZ[p]);
        return new Vec3(Street.placeX[p], 0, Street.placeZ[p]);
    }

    /** How many errands someone still has. */
    static unfinished(seat: i32): i32 {
        let n: i32 = 0;
        for (const e of Errand.findAll()) if (e.seat === seat && e.stage !== Stage.Done) n += 1;
        return n;
    }

    /** "Pasalo": what a lost kid hasn't finished goes to whoever has the least left, as far as it was. */
    static handOver(from: Kid) {
        for (const e of Errand.findAll()) {
            if (e.seat !== from.seat || e.stage === Stage.Done) continue;
            let to: Kid | null = null;
            let least: i32 = 99;
            for (const k of Kid.findAll()) {
                if (!k.playing || k === from || k.role !== Role.Kid || k.mode === Mode.Home) continue;
                const left = Round.unfinished(k.seat);
                if (left < least) {
                    least = left;
                    to = k;
                }
            }
            if (to === null) return;
            e.seat = to.seat;
            Round.passed += 1;
        }
    }

    /** A friend beside me who has more than one left, when mine are done. */
    static busyFriend(k: Kid): Kid | null {
        if (Round.unfinished(k.seat) > 0) return null;
        for (const f of Kid.findAll())
            if (f !== k && f.role === Role.Kid && f.mode === Mode.Free && !f.hidden && f.position.distance(k.position) < SHARE_REACH && Round.spare(f) !== null && Round.unfinished(f.seat) > 1) return f;
        return null;
    }

    /** An errand they haven't begun. */
    static spare(k: Kid): Errand | null {
        for (const e of Errand.findAll()) if (e.seat === k.seat && e.stage === Stage.Work && e.hits === 0 && e.holder < 0 && e.id !== k.job) return e;
        return null;
    }

    /** A kid as new. */
    static fresh(k: Kid) {
        k.mode = Mode.Free;
        k.hold = Hold.Nothing;
        k.tags = 0;
        k.burn = 0;
        k.safe = 0;
        k.stun = 0;
        k.slow = 0;
        k.slip = 0;
        k.dash = 0;
        k.wait = 0;
        k.call = 0;
        k.cool = 0;
        k.sting = 0;
        k.boost = 0;
        k.rest = 0;
        k.hot = 0;
        k.helps = false;
        k.aim = Vec3.zero;
        k.dry = 0;
        k.job = -1;
        k.busy = false;
        k.hop = 0;
        k.breath = BREATH;
        k.calm = 0;
        k.push = 0;
        k.corner = 0;
        k.cornerWait = 0;
        k.watched = false;
        k.leap = false;
        k.hidden = false;
        k.rustle = 0;
        k.run = Vec3.zero;
        k.moved = Vec3.zero;
        k.think = 0;
        k.chosen = -1;
        k.prey = -1;
        k.lost = 0;
        k.tired = 0;
        k.bored = 0;
        k.detour = 0;
        k.kept = 0;
        k.fear = 0;
        Tricks.fresh(k);
    }

    /** The street as new. */
    static clear() {
        for (const e of Errand.findAll()) {
            e.seat = -1;
            e.stage = Stage.Work;
            e.hits = 0;
            e.holder = -1;
            e.run = 0;
            e.rest = 0;
            e.alarm = 0;
            e.snap();
        }
        for (const c of Crate.findAll()) {
            c.state = Fall.Up;
            c.kicked = 0;
        }
        for (const i of Ice.findAll()) i.destroy();
        for (const n of Noise.findAll()) n.destroy();
        Round.done = 0;
        Round.home = 0;
        Tricks.clear();
        Round.useA = false;
        Round.useB = false;
        Round.openA = false;
        Round.openB = false;
        Round.ice = ICE_START;
        Round.melt = ICE_REFILL;
        Round.tagged = 0;
        Round.saved = 0;
        Round.stung = 0;
        Round.iceHits = 0;
        Round.turned = 0;
        Round.knocked = 0;
        Round.kickedIn = 0;
        Round.hops = 0;
        Round.slips = 0;
        Round.alarms = 0;
        Round.passed = 0;
        Round.hides = 0;
        Round.checks = 0;
        Round.found = 0;
    }

    static errand(id: i32): Errand | null {
        for (const e of Errand.findAll()) if (e.id === id) return e;
        return null;
    }

    /** Lets go of what a kid carries. A bottle stays where it falls; a chicken runs. */
    static drop(k: Kid) {
        if (k.hold === Hold.Slipper) Tricks.letGo(k);
        for (const e of Errand.findAll()) {
            if (e.holder !== k.seat) continue;
            e.holder = -1;
            e.position = new Vec3(k.position.x, 0, k.position.z);
            if (e.job === Job.Manok) {
                e.stage = Stage.Work;
                e.bolt(k.position.sub(k.facing));
            }
        }
        k.hold = Hold.Nothing;
    }

    static finish(e: Errand) {
        e.stage = Stage.Done;
        e.holder = -1;
        Round.done += 1;
        // The Taya learns about where they are
        Noise.make(Street.free(e.position.x + (Math.random() - 0.5) * 2 * DONE_BLUR, e.position.z + (Math.random() - 0.5) * 2 * DONE_BLUR, 0.5), NOISE_DONE);
        if (e.job === Job.Suka) Round.ice = Math.min(ICE_MOST, Round.ice + 1); // a customer gets a bag of ice for the street
    }

    static save(k: Kid) {
        k.mode = Mode.Free;
        k.burn = 0;
        k.cool = 0;
        k.safe = SAFE_TIME;
        k.sting = 0; // but whoever was caught once is caught by one touch from now on: see marked()
        k.wait = 0;
        k.clean = CLEAN_TIME;
        Round.saved += 1;
    }

    /** One touch is enough: burnt lips, or caught before in this round. Water only helps the first. */
    static marked(k: Kid): boolean {
        return k.sting > 0 || k.tags > 0;
    }

    static turn(k: Kid) {
        k.mode = Mode.Free;
        k.role = Role.Minion;
        k.stun = 2;
        k.think = 0;
        Round.turned += 1;
        Round.handOver(k);
    }

    /** Decides what the button would do for everyone now. The page shows the same answer on the button. */
    @simulate @after(() => Bots.plan) @after(() => Kid.prototype.read) static choices() {
        for (const k of Kid.findAll()) {
            const before: i32 = k.job;
            // Walking off, being tagged or finishing it puts the errand down. What's done stays done.
            if (k.wish.lengthSq() > 0.1 || k.mode !== Mode.Free || k.hunts() || Round.phase !== Phase.Play) k.busy = false;
            if (k.wish.lengthSq() > 0.1 || k.mode !== Mode.Free || k.hunts() || Round.phase !== Phase.Play) k.bangs = false;
            k.job = -1;
            k.can = Can.Nothing;
            k.target = -1;
            if (k.mode === Mode.Home || Round.phase !== Phase.Play) continue;
            if (k.hunts()) {
                // Right at a drum the button looks into it, and at an errand it spoils it, unless there's someone to dash at
                k.can = Can.Dash;
                if (k.dash > 0 || k.hop > 0 || k.wind > 0 || Tricks.rooted(k)) continue;
                if (Tricks.hole === 1 && k.position.distance(Tricks.holeAt) < CLOSE_REACH) k.can = Can.Close;
                else if (Round.preyNear(k)) continue;
                else if (Street.drum(k.position, CHECK_REACH) !== null) k.can = Can.Check;
                else if (k.role === Role.Taya && k.chase <= 0 && Tricks.spoil(k) !== null) k.can = Can.Mess;
                continue;
            }
            if (k.mode === Mode.Burning) {
                k.can = Can.Call;
                continue;
            }
            if (k.hop > 0) continue;
            if (k.hidden) {
                k.busy = false;
                k.can = Can.Hide; // out again
                continue;
            }

            // A slipper in hand and a Taya close by: that comes before everything else the button can do
            k.target = k.hold === Hold.Slipper ? Tricks.aimAt(k) : -1;
            if (k.target >= 0 && !k.busy) {
                k.can = Can.Throw;
                continue;
            }

            for (const c of Crate.findAll())
                if (c.state === Fall.Up && c.position.distance(k.position) < KNOCK_REACH) k.can = Can.Knock;
            if (k.can !== Can.Nothing && !k.busy) continue;
            if (Tricks.gateHere(k) > 0) {
                k.busy = false;
                k.can = Can.Bang;
                continue;
            }

            if (Round.light(k)) {
                let near = 99;
                for (const e of Errand.findAll()) {
                    if (e.seat !== k.seat || e.stage === Stage.Done || e.holder >= 0 || (e.block > 0 && e.stage !== Stage.Carry)) continue;
                    const away = e.position.distance(k.position);
                    if (away >= near) continue;
                    if (e.job === Job.Manok && e.stage === Stage.Work) {
                        if (away < 2.8) {
                            near = away;
                            k.can = Can.Grab;
                            k.job = -1;
                        }
                    } else if (e.stage === Stage.Carry) {
                        if (away < JOB_REACH) {
                            near = away;
                            k.can = Can.Pick;
                            k.job = -1;
                        }
                    } else if (away < JOB_REACH) {
                        near = away;
                        k.job = e.id;
                        k.can = Can.Work;
                    }
                }
                if (k.job !== before) k.busy = false;
                if (k.job < 0) k.busy = false;
                if (k.can !== Can.Nothing) continue;
            } else k.busy = false;
            if (!Round.uwi() && Round.busyFriend(k) !== null) {
                k.can = Can.Share;
                continue;
            }
            if (k.hold === Hold.Nothing && Round.ice > 0 && k.position.distance(Street.iceAt) < ICE_REACH) k.can = Can.Take;
            else if (k.hold === Hold.Nothing && Tricks.slipper(k.position) !== null) k.can = Can.Slipper;
            else if (Round.light(k) && Street.drum(k.position, HIDE_REACH) !== null) k.can = Can.Hide;
            else if (k.hold === Hold.Ice || k.hold === Hold.Slipper) k.can = Can.Throw;
        }
    }

    /** Nothing in their hands that an errand needs both of them for. */
    static light(k: Kid): boolean {
        return k.hold === Hold.Nothing || k.hold === Hold.Ice || k.hold === Hold.Slipper;
    }

    /** A dash turns toward whoever is close in front, so it doesn't shoot past someone who turned. */
    static aimDash(h: Kid) {
        let near = DASH_AIM;
        let aim = h.facing;
        for (const k of Kid.findAll()) {
            if (k.role !== Role.Kid || k.mode !== Mode.Free || k.hidden || k.safe > 0) continue;
            const to = k.position.add(k.moved.scale(DASH_TIME)).sub(h.position);
            const away = to.length();
            if (away >= near || away < 0.1 || to.dot(h.facing) < away * 0.5 || !Street.sees(h.position, k.position)) continue;
            near = away;
            aim = to.normalized();
        }
        h.facing = aim;
    }

    /** Someone a hunter could dash at. */
    static preyNear(h: Kid): boolean {
        for (const k of Kid.findAll()) if (k.role === Role.Kid && k.mode === Mode.Free && !k.hidden && k.position.distance(h.position) < 4) return true;
        return false;
    }

    /** What a press does, and the steps of the errand games. */
    @simulate @after(() => Round.choices) static presses() {
        if (Round.phase !== Phase.Play) return;
        const dt = Match.deltaTime;
        for (const k of Kid.findAll()) {
            k.wait = Math.max(0, k.wait - dt);
            k.call = Math.max(0, k.call - dt);
            if (k.mode === Mode.Home) continue;

            if (k.cast) Tricks.usePower(k);
            const e = Round.errand(k.job);
            if (e !== null && k.busy && k.wait <= 0 && (k.step || k.slipUp)) {
                Round.step(k, e);
                continue;
            }
            if (!k.act || k.wait > 0 || k.stun > 0 || k.slip > 0) continue;

            if (k.can === Can.Dash) {
                if (k.hop > 0 || k.rest > 0 || k.wind > 0 || Tricks.rooted(k)) continue;
                k.dash = DASH_TIME;
                Round.aimDash(k);
                k.wait = Round.dashWait;
            } else if (k.can === Can.Check) {
                if (k.rest <= 0) Round.check(k);
            } else if (k.can === Can.Mess) {
                if (k.rest <= 0) Tricks.startMess(k);
            } else if (k.can === Can.Close) {
                if (k.rest <= 0) Tricks.close(k);
            } else if (k.can === Can.Bang) {
                k.bangs = !k.bangs;
                k.wait = 0.3;
            } else if (k.can === Can.Slipper) {
                Tricks.takeSlipper(k);
            } else if (k.can === Can.Hide) {
                if (k.hidden) Round.climbOut(k);
                else Round.climbIn(k);
            } else if (k.can === Can.Call) {
                Tricks.fanning(k);
                k.wait = 0.15;
            } else if (e !== null) {
                k.busy = !k.busy;
                k.wait = 0.2;
                k.pace = 0.8;
                if (k.busy && e.stage === Stage.Work && e.job === Job.Suka) Noise.make(e.position, NOISE_SHOUT); // "Pabili po!"
            }
            else if (k.can === Can.Share) {
                const friend = Round.busyFriend(k);
                const spare = friend !== null ? Round.spare(friend) : null;
                if (spare !== null) {
                    spare.seat = k.seat;
                    k.hitShow += 1;
                    k.wait = 0.5;
                    Round.passed += 1;
                }
            }
            else if (k.can === Can.Take) {
                Round.ice -= 1;
                k.hold = Hold.Ice;
                k.wait = 0.4;
            } else if (k.can === Can.Throw) Round.throwIce(k);
            else if (k.can === Can.Knock) Round.knock(k);
            else if (k.can === Can.Pick || k.can === Can.Grab) Round.pick(k);
        }
    }

    /** One step of an errand's game: a stroke of the pump, a shirt on the line, the right bottle. Or a mistake. */
    static step(k: Kid, e: Errand) {
        if (!k.step) {
            k.missShow += 1;
            k.wait = FUMBLE;
            Noise.make(k.position, e.job === Job.Igib ? NOISE_PUMP_MISS : e.job === Job.Sampay ? NOISE_CLIP_MISS : e.job === Job.Suka ? NOISE_SHOUT : e.job === Job.Tsinelas ? NOISE_CLANG : NOISE_SMALL);
            return;
        }
        k.hitShow += 1;
        k.wait = STEP_WAIT;
        e.touched = TOUCHED_TIME;
        e.hits += k.sakto ? 2 : 1; // "Sakto!": perfect, and nobody hears it
        if (!k.sakto) {
            if (e.job === Job.Igib && e.stage === Stage.Work && e.hits % 2 === 0) Noise.make(e.position, NOISE_PUMP);
            if (e.job === Job.Ihaw && e.stage === Stage.Last && e.hits % 3 === 0) Noise.make(e.position, NOISE_SMOKE);
        }
        if (e.hits < e.needs()) return;
        k.busy = false;
        if (e.stage === Stage.Last || !e.carries()) {
            Round.finish(e);
            return;
        }
        // The bottle or the full bucket goes into empty hands, or waits there
        e.stage = Stage.Carry;
        if (k.hold === Hold.Nothing || k.hold === Hold.Slipper) {
            if (k.hold === Hold.Slipper) Tricks.letGo(k);
            Round.carry(k, e);
        }
        k.wait = 0.4;
    }

    static carry(k: Kid, e: Errand) {
        e.holder = k.seat;
        k.hold = e.job === Job.Manok ? Hold.Chicken : e.job === Job.Igib ? Hold.Water : e.job === Job.Ihaw ? Hold.Uling : Hold.Suka;
        k.goods = e.goods;
        e.cluck = 2;
    }

    /** Picks up the bottle, or makes a grab for the chicken. */
    static pick(k: Kid) {
        let found: Errand | null = null;
        let near = 2.8;
        for (const e of Errand.findAll()) {
            if (e.seat !== k.seat || e.holder >= 0 || e.stage !== (e.job === Job.Manok ? Stage.Work : Stage.Carry)) continue;
            const away = e.position.distance(k.position);
            if (away < near) {
                near = away;
                found = e;
            }
        }
        if (found === null) return;
        k.wait = 0.5;
        if (found.job === Job.Manok && near > GRAB_REACH) {
            k.missShow += 1;
            found.bolt(k.position);
            Noise.make(found.position, NOISE_CLUCK);
            return;
        }
        // One thing at a time: a bag of ice goes back to the box
        if (k.hold === Hold.Ice) Round.ice = Math.min(ICE_MOST, Round.ice + 1);
        if (k.hold === Hold.Slipper) Tricks.letGo(k);
        k.hitShow += 1;
        Round.carry(k, found);
    }

    /** Throws the bag of ice. It bends a little toward whoever is in front: the Taya, or a friend who burns. A slipper finds the Taya by itself. */
    static throwIce(k: Kid) {
        if (k.hold === Hold.Slipper) {
            Tricks.throwSlipper(k);
            return;
        }
        let aim = k.facing;
        let best = 0.72;
        for (const t of Kid.findAll()) {
            if (t === k || t.mode === Mode.Home || !(t.hunts() || t.mode === Mode.Burning || t.sting > 0)) continue;
            const gap = t.position.distance(k.position);
            if (gap > 13) continue;
            const to = t.position.add(t.moved.scale(gap / THROW_SPEED)).sub(k.position);
            if (to.lengthSq() < 0.01) continue;
            const straight = to.normalized().dot(k.facing);
            if (straight > best) {
                best = straight;
                aim = to.normalized();
            }
        }
        Ice.spawn({ kind: Fly.Ice, from: k.seat, position: k.position.add(aim.scale(0.6)), speed: aim.scale(THROW_SPEED), left: THROW_TIME });
        k.hold = Hold.Nothing;
        k.facing = aim;
        k.wait = 0.5;
    }

    static knock(k: Kid) {
        for (const c of Crate.findAll()) {
            if (c.state !== Fall.Up || c.position.distance(k.position) >= KNOCK_REACH) continue;
            c.state = Fall.Down;
            Round.knocked += 1;
            Noise.make(c.position, NOISE_KNOCK);
            for (const h of Kid.findAll()) {
                if (!h.hunts()) continue;
                const close = Street.out(h.position, BODY + 0.35, c.downX, c.downZ, c.halfX, c.halfZ);
                if (close.distance(h.position) < 0.001) continue;
                h.stun = KNOCK_STUN;
                h.dash = 0;
            }
            k.wait = 0.4;
            return;
        }
    }

    /** Moves everyone. */
    @simulate @after(() => Round.presses) static move() {
        if (Round.phase !== Phase.Play && Round.phase !== Phase.Lobby) return;
        const dt = Match.deltaTime;
        const night = Round.uwi();
        for (const k of Kid.findAll()) {
            k.safe = Math.max(0, k.safe - dt);
            if (k.mode === Mode.Free) k.sting = Math.max(0, k.sting - dt);
            k.boost = Math.max(0, k.boost - dt);
            k.rest = Math.max(0, k.rest - dt);
            k.hot = Math.max(0, k.hot - dt);
            k.stun = Math.max(0, k.stun - dt);
            k.slow = Math.max(0, k.slow - dt);
            k.slip = Math.max(0, k.slip - dt);
            k.dash = Math.max(0, k.dash - dt);
            k.dry = Math.max(0, k.dry - dt);
            k.push = Math.max(0, k.push - dt * 0.5);
            Tricks.corner(k, dt);
            if (k.breath < BREATH) {
                k.calm += dt;
                if (k.calm >= BREATH_BACK) {
                    k.breath += 1;
                    k.calm = 0;
                }
            }
            k.rustle = Math.max(0, k.rustle - dt);
            if (k.mode === Mode.Home) continue;
            if (k.hidden) {
                // Running gets them out of the drum too
                if (Round.phase !== Phase.Play || k.wish.lengthSq() > 0.25) Round.climbOut(k);
                k.moved = Vec3.zero;
                k.run = Vec3.zero;
                continue;
            }
            const from = k.position;

            if (k.hop > 0) {
                k.hop = Math.max(0, k.hop - dt);
                const t = 1 - k.hop / k.hopTime;
                k.position = k.hopFrom.add(k.hopTo.sub(k.hopFrom).scale(t));
                k.moved = Vec3.zero;
                continue;
            }

            const burning = k.mode === Mode.Burning;
            if (k.aim.lengthSq() > 0.5) {
                if (k.stun <= 0 && k.slip <= 0) k.facing = k.aim.normalized();
            } else if (k.wish.lengthSq() > 0.02 && k.stun <= 0 && k.slip <= 0) k.facing = k.wish.normalized();
            k.rotation = Quat.lookRotation(k.facing);

            let speed = KID_SPEED;
            if (k.role === Role.Taya) speed = TAYA_SPEED * Round.pace * (night ? NIGHT_BOOST : 1) * Tricks.gigil(k) * (k.wind > 0 ? HAGIS_SLOW : 1);
            else if (k.role === Role.Minion) speed = MINION_SPEED;
            else if (burning) speed = BURN_SPEED;
            if (k.slow > 0) speed *= 0.5;
            if (k.rest > 0) speed *= REST_SPEED;
            if (k.boost > 0) speed *= BOOST;
            else if (k.corner > 0) speed *= CORNER_FAST;
            if (k.hold === Hold.Chicken) speed *= 0.94; // it kicks
            if (k.hold === Hold.Water) speed *= WATER_SPEED;

            // Speed builds up and dies down over a few ticks, so running has some weight but answers at once
            k.run = k.run.add(k.wish.scale(speed).sub(k.run).scale(GRIP));
            if (k.stun > 0 || Tricks.rooted(k)) k.run = Vec3.zero;
            else if (k.slip > 0) k.run = k.facing.scale(3.5);
            else if (k.dash > 0) k.run = k.facing.scale(DASH_SPEED);
            const going = k.run.lengthSq() > 0.5;
            const step = k.run.scale(dt);

            const want = new Vec3(from.x + step.x, 0, from.z + step.z);
            let at = want;

            // Something to jump through or over, right where they're running?
            if (going && !burning && k.slip <= 0 && k.stun <= 0) {
                for (const o of Block.findAll())
                    if (o.jump && k.hop <= 0) Round.tryHop(k, want, o.position.x, o.position.z, o.halfX, o.halfZ);
                if (!k.hunts()) {
                    for (const c of Crate.findAll())
                        if (c.state === Fall.Down && k.hop <= 0) Round.tryHop(k, want, c.downX, c.downZ, c.halfX, c.halfZ);
                }
                if (k.hop > 0) continue;
            }

            // Friends don't stand inside each other
            for (const o of Kid.findAll()) {
                if (o === k || o.mode === Mode.Home || o.hidden || o.hunts() !== k.hunts()) continue;
                const gap = at.sub(o.position);
                const close = gap.length();
                if (close < 0.8) at = at.add((close > 0.01 ? gap.scale(1 / close) : new Vec3(k.seat - o.seat, 0, 0).normalized()).scale(2 * dt));
            }
            at = Street.free(at.x, at.z, BODY);
            for (const c of Crate.findAll()) {
                if (c.state === Fall.Up) at = Street.out(at, BODY, c.position.x, c.position.z, 0.5, 0.5);
                else if (c.state === Fall.Down) {
                    const clear = Street.out(at, BODY, c.downX, c.downZ, c.halfX, c.halfZ);
                    if (k.hunts() && going && clear.distance(at) > 0.001) {
                        c.kicked += dt;
                        if (c.kicked >= BREAK_TIME) {
                            c.state = Fall.Broken;
                            k.chase = 0;
                            Round.kickedIn += 1;
                        }
                    }
                    at = clear;
                }
            }
            at = Street.free(at.x, at.z, BODY);

            // A bot that is pushing against something walks around it for a moment
            if (k.bot && going && k.detour <= 0 && at.distance(from) < step.length() * 0.4) {
                k.detour = 0.5;
                k.side = Math.random() < 0.5 ? 1 : -1;
                k.think = 0;
            }
            k.moved = at.sub(from).scale(1 / dt);
            k.position = at;
            // Running shakes the tall grass. Walking softly doesn't
            if (k.role === Role.Kid && k.rustle <= 0 && k.moved.length() > LOUD && Street.inGrass(at)) {
                k.rustle = RUSTLE_TIME;
                Noise.make(at, NOISE_GRASS);
            }
        }
    }

    /** Starts a jump when someone runs into the long side of a box. */
    static tryHop(k: Kid, want: Vec3, cx: number, cz: number, halfX: number, halfZ: number) {
        if (Math.abs(want.x - cx) > halfX + BODY || Math.abs(want.z - cz) > halfZ + BODY) return;
        const heading = k.dash > 0 ? k.facing : k.wish.normalized();
        let to = want;
        if (halfX > halfZ) {
            const side = k.position.z > cz ? 1 : -1;
            if (heading.z * side > -0.5 || Math.abs(k.position.x - cx) > halfX) return;
            to = new Vec3(Math.min(cx + halfX - 0.3, Math.max(cx - halfX + 0.3, want.x)), 0, cz - side * (halfZ + BODY + 0.1));
        } else {
            const side = k.position.x > cx ? 1 : -1;
            if (heading.x * side > -0.5 || Math.abs(k.position.z - cz) > halfZ) return;
            to = new Vec3(cx - side * (halfX + BODY + 0.1), 0, Math.min(cz + halfZ - 0.3, Math.max(cz - halfZ + 0.3, want.z)));
        }
        const quick = !k.hunts() && k.breath > 0;
        if (!quick && !k.hunts()) {
            if (k.bot) return;
            k.push += Match.deltaTime;
            if (k.push < PUSH_TIME) return;
            k.push = 0;
        }
        if (quick) {
            k.breath -= 1;
            if (k.breath === 0) k.tiredShow += 1;
        }
        k.calm = 0;
        k.hopFrom = k.position;
        k.hopTo = to;
        k.hopTime = quick ? HOP_KID : k.hunts() ? HOP_TAYA : HOP_TIRED;
        k.hop = k.hopTime;
        k.dash = 0;
        Round.hops += 1;
    }

    /** Tags, burning, flying ice, puddles, and getting home. */
    @simulate @after(() => Round.move) static rules() {
        if (Round.phase !== Phase.Play) return;
        const dt = Match.deltaTime;
        Tricks.tick(dt);

        for (const h of Kid.findAll()) {
            if (!h.hunts() || h.rest > 0 || h.stun > 0 || h.hop > 0 || h.slip > 0) continue;
            for (const k of Kid.findAll()) {
                if (k.role !== Role.Kid || k.mode !== Mode.Free || k.safe > 0 || k.hidden) continue;
                if (k.position.distance(h.position) > TAG_REACH) continue;
                if (!Round.marked(k)) {
                    Round.sting(k, h);
                    break;
                }
                Round.caught(k, h);
                break;
            }
            // The puddle at a finished poso
            for (const e of Errand.findAll()) {
                if (e.job !== Job.Igib || e.stage !== Stage.Done || h.dry > 0) continue;
                if (h.position.distance(e.start) > 4 || h.moved.length() < 2) continue;
                h.slip = SLIP_TIME;
                h.dry = 7;
                h.dash = 0;
                Round.slips += 1;
            }
        }

        for (const k of Kid.findAll()) k.helps = false;
        for (const k of Kid.findAll()) {
            if (k.role !== Role.Kid) continue;
            if (k.mode === Mode.Burning) {
                Round.cool(k, dt);
                if (k.mode === Mode.Burning && k.burn <= 0) Round.turn(k);
            } else if (k.mode === Mode.Free) {
                if ((Round.openA && k.position.distance(Street.gateA) < 2) || (Round.openB && k.position.distance(Street.gateB) < 2)) Round.goHome(k);
            }
        }

        for (const i of Ice.findAll()) {
            i.left -= dt;
            if (i.kind === Fly.Slipper) for (const t of Kid.findAll()) if (t.seat === i.to) i.speed = t.position.sub(i.position).normalized().scale(THROW_SPEED);
            if (i.kind === Fly.Powder) {
                // Bends after whoever is close ahead, so a small turn doesn't make it miss
                let near = 7;
                let turn = i.speed;
                for (const t of Kid.findAll()) {
                    if (t.role !== Role.Kid || t.mode !== Mode.Free || t.safe > 0 || t.hidden) continue;
                    const gap = t.position.sub(i.position);
                    const away = gap.length();
                    if (away >= near || away < 0.1 || gap.dot(i.speed) < away * i.speed.length() * 0.5) continue;
                    near = away;
                    turn = gap.scale(i.speed.length() / away);
                }
                i.speed = i.speed.add(turn.sub(i.speed).scale(HAGIS_BEND)).normalized().scale(i.speed.length());
            }
            const to = i.position.add(i.speed.scale(dt));
            let over = i.left <= 0;
            for (const o of Block.findAll())
                if (i.kind !== Fly.Slipper && o.tall && !o.soft && Street.meets(i.position, to, o.position.x, o.position.z, o.halfX, o.halfZ)) over = true;
            i.position = to;
            for (const t of Kid.findAll()) {
                if (over || t.seat === i.from || t.mode === Mode.Home || t.position.distance(to) > (i.kind === Fly.Powder ? HAGIS_WIDE : 1.2)) continue;
                if (i.kind === Fly.Powder) {
                    if (t.role !== Role.Kid || t.mode !== Mode.Free || t.safe > 0 || t.hidden) continue;
                    Tricks.powder(t, i.from);
                    over = true;
                } else if (i.kind === Fly.Slipper) {
                    if (!t.hunts()) continue;
                    if (t.steady <= 0) {
                        t.stun = Math.max(t.stun, TRIP_TIME);
                        t.steady = TRIP_AGAIN;
                        t.dash = 0;
                        t.wait = Math.max(t.wait, TRIP_TIME + TRIP_LATE);
                        Tricks.trips += 1;
                    }
                    over = true;
                } else if (t.hunts()) {
                    t.slow = SLOW_TIME;
                    t.dash = 0;
                    Round.iceHits += 1;
                    over = true;
                } else if (t.mode === Mode.Burning && t.hot <= 0) {
                    Round.save(t);
                    over = true;
                } else if (t.mode === Mode.Free && t.sting > 0 && !t.hidden) {
                    t.sting = 0;
                    t.hitShow += 1;
                    Tricks.iced += 1;
                    over = true;
                }
            }
            if (!over) continue;
            for (const s of Slipper.findAll()) {
                if (i.kind !== Fly.Slipper || s.nr !== i.slipper) continue;
                s.flying = false;
                s.position = Street.free(i.position.x, i.position.z, 0.5);
                s.snap();
            }
            i.destroy();
        }
        for (const n of Noise.findAll()) {
            n.left -= dt;
            if (n.left <= 0) n.destroy();
        }
        Round.things(dt);
    }

    static goHome(k: Kid) {
        Round.drop(k);
        k.mode = Mode.Home;
        k.bangs = false;
        Round.home += 1;
    }

    /** The second touch, or found in a drum. */
    static caught(k: Kid, h: Kid) {
        Round.drop(k);
        k.tags += 1;
        k.wait = 0.5;
        k.stun = 0;
        k.hop = 0;
        h.rest = REST_BURN;
        h.dash = 0;
        h.chase = 0;
        Round.tagged += 1;
        if (k.tags >= TAGS_TO_TURN) {
            Round.turn(k);
            return;
        }
        k.mode = Mode.Burning;
        k.burn = BURN_TIME;
        k.cool = 0;
        k.fan = 0;
        k.beat = 0;
        k.fanned = 0;
        k.hush = 0;
        k.hot = HOT_TIME;
        k.boost = 0;
        k.wait = 0;
        k.run = Vec3.zero;
        const away = k.position.sub(h.position);
        if (away.lengthSq() > 0.01) k.facing = away.normalized();
    }

    /** Into the drum. They sit in its middle, where nobody can touch them. */
    static climbIn(k: Kid) {
        const drum = Street.drum(k.position, HIDE_REACH);
        if (drum === null) return;
        k.outAt = k.position;
        k.position = new Vec3(drum.position.x, 0, drum.position.z);
        k.snap();
        k.hidden = true;
        k.wait = 0.5;
        k.run = Vec3.zero;
        k.moved = Vec3.zero;
        Round.hides += 1;
        Noise.make(k.position, NOISE_DRUM);
    }

    static climbOut(k: Kid) {
        k.hidden = false;
        k.position = Street.free(k.outAt.x, k.outAt.z, BODY);
        k.snap();
        k.wait = 0.5;
        Noise.make(k.position, NOISE_DRUM);
    }

    /** The Taya looks into a drum. Whoever sits in it is caught at once, burnt lips or not. */
    static check(h: Kid) {
        const drum = Street.drum(h.position, CHECK_REACH);
        h.wait = CHECK_WAIT;
        if (drum === null) return;
        Round.checks += 1;
        Noise.make(drum.position, NOISE_DRUM);
        for (const k of Kid.findAll()) {
            if (!k.hidden || k.position.distance(drum.position) > 0.3) continue;
            Round.climbOut(k);
            Round.found += 1;
            Round.caught(k, h);
        }
    }

    /** The first touch: burnt lips, and a burst of speed to get away. Whoever they were helping has to wait. */
    static sting(k: Kid, h: Kid) {
        h.rest = REST_STING;
        h.dash = 0;
        h.chase = 0;
        Round.burnLips(k);
    }

    static burnLips(k: Kid) {
        k.sting = STING_TIME;
        k.safe = STING_SAFE;
        k.boost = BOOST_TIME;
        k.busy = false;
        k.bangs = false;
        k.drink = 0;
        Round.stung += 1;
        for (const f of Kid.findAll()) if (f.mode === Mode.Burning && f.position.distance(k.position) < 3) f.cool = 0;
    }

    /** A burning kid: "Tubig-tubig, malamig!" A friend beside them for a moment saves them. */
    static cool(k: Kid, dt: number) {
        let guarded = false;
        let friend: Kid | null = null;
        let near = HELP_REACH;
        for (const o of Kid.findAll()) {
            if (o === k || o.mode !== Mode.Free || o.hidden) continue;
            const away = o.position.distance(k.position);
            if (o.hunts()) guarded = guarded || away < GUARD_REACH;
            else if (away < near && o.hop <= 0) {
                near = away;
                friend = o;
            }
        }
        k.burn -= dt * (guarded ? GUARD_SLOW : 1);
        if ((friend === null && Round.water(k.position).distance(k.position) >= WATER_REACH) || k.hot > 0) {
            k.cool = Math.max(0, k.cool - dt);
            return;
        }
        if (friend !== null) friend.helps = true;
        k.cool += dt / (friend !== null ? HELP_TIME : Round.small ? WATER_TIME : WATER_TIME_ALONE);
        if (k.cool >= 1) Round.save(k);
    }

    /** The nearest water: a pump, a drum, or the ice box. */
    static water(from: Vec3): Vec3 {
        let best = Street.iceAt;
        for (let p: i32 = 0; p < Street.placeJob.length; p++) {
            const at = new Vec3(Street.placeX[p], 0, Street.placeZ[p]);
            if (Street.placeJob[p] !== Job.Igib) continue;
            if (at.distance(from) < best.distance(from)) best = at;
            const drum = new Vec3(Street.goalX[p], 0, Street.goalZ[p]);
            if (drum.distance(from) < best.distance(from)) best = drum;
        }
        return best;
    }

    /** The bottle and the chicken. */
    static things(dt: number) {
        for (const e of Errand.findAll()) {
            if (e.seat < 0) continue;
            let carrier: Kid | null = null;
            for (const k of Kid.findAll()) if (e.holder >= 0 && k.seat === e.holder) carrier = k;
            if (carrier !== null) {
                e.position = carrier.position.add(carrier.facing.scale(0.45));
                if (e.job === Job.Manok) {
                    e.cluck -= dt;
                    if (e.cluck <= 0) {
                        e.cluck = 2.5;
                        Noise.make(e.position, NOISE_CLUCK);
                    }
                }
                if (carrier.position.distance(e.goal) < DROP_OFF) {
                    carrier.hold = Hold.Nothing;
                    carrier.hitShow += 1;
                    e.position = e.goal;
                    if (e.job === Job.Suka) Round.finish(e);
                    else {
                        e.stage = Stage.Last;
                        e.holder = -1;
                        e.hits = 0;
                    }
                }
                continue;
            }
            if (e.job !== Job.Manok || e.stage === Stage.Last) continue;

            if (e.run > 0) {
                e.run -= dt;
                if (e.run <= 0) e.rest = 1.2;
            } else if (e.rest > 0) {
                e.rest -= dt; // out of breath: now's the time
                continue;
            } else if (e.stage === Stage.Work) {
                for (const k of Kid.findAll()) {
                    if (k.mode === Mode.Home || k.position.distance(e.position) > 4.2) continue;
                    e.bolt(k.position);
                    break;
                }
            }
            if (Math.random() < 0.02) e.way = new Vec3(Math.random() - 0.5, 0, Math.random() - 0.5).normalized();
            e.walk(dt);

            // Safe at home it pays you back: it screams when the Taya is near
            e.alarm = Math.max(0, e.alarm - dt);
            if (e.stage !== Stage.Done || e.alarm > 0) continue;
            for (const h of Kid.findAll()) {
                if (!h.hunts() || h.position.distance(e.position) > 9) continue;
                e.alarm = 3;
                Round.alarms += 1;
                break;
            }
        }
    }
}
