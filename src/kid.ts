// One kid on the street, played by a person or a bot. The Taya is a kid too. Part of the match.
import { command, dev, simulate, Simulated, Vec3, withOwnership, type i32 } from "@purrnet/cheetah";
import { Controls } from "./controls.js";
import { Phase, Round } from "./round.js";
import { Job } from "./street.js";
import { HEAD_START, MOST_PLAYERS, QUICK_WAIT, ROUND_TIME } from "./tuning.js";

export const enum Role { Kid = 0, Taya = 1, Minion = 2 }
export const enum Mode { Free = 0, Burning = 1, Home = 2 }
export const enum Hold { Nothing = 0, Ice = 1, Suka = 2, Chicken = 3, Water = 4, Uling = 5, Slipper = 6 }
/** The Taya's second button. Hagis: throw chili powder. Amoy: smell who is near. */
export const enum Power { Hagis = 0, Amoy = 1 }
/** What the one button does right now. The page shows it on the button. */
export const enum Can { Nothing = 0, Take = 4, Throw = 5, Knock = 6, Grab = 7, Pick = 8, Call = 9, Dash = 10, Work = 11, Share = 12, Hide = 13, Check = 14, Mess = 15, Slipper = 16, Bang = 17, Close = 18 }

export class Kid extends Simulated {
    seat: i32 = 0;
    bot = true; // nobody plays it: a bot does, or it waits
    taken = false; // a person's page owns it. Until they press a button in the menu it's still a bot
    playing = false; // on the street now. The others are hidden, as if they were home
    picked = false; // the next Taya: the song is about to show it
    since: i32 = 1; // rounds since they were the Taya
    nick = "";
    look: i32 = -1; // which of the five kids they chose, 0 to 4. -1: the page picks one by seat
    role: Role = Role.Kid;
    mode: Mode = Mode.Free;
    hold: Hold = Hold.Nothing;
    can: Can = Can.Nothing;

    tags: i32 = 0;
    burn = 0; // seconds left while burning
    sting = 0; // seconds left with burnt lips: one more touch and they're caught
    boost = 0; // running faster after a touch
    rest = 0; // a hunter who just touched someone
    hot = 0; // caught just now: too hot to help
    cool = 0; // from 0 to 1 while a friend cools them down
    helps = false; // cooling a friend down right now
    safe = 0; // can't be tagged
    stun = 0;
    slow = 0;
    slip = 0;
    dash = 0;
    wait = 0; // until the button works again
    call = 0; // above 0 while "Tulong!" shows
    dry = 0; // above 0: a puddle can't trip them again yet

    // The errand in front of them, and whether they're busy with it
    job: i32 = -1;
    busy = false;
    pace = 0; // a bot's time until its next step
    hitShow: i32 = 0; // counts good steps, for the page
    missShow: i32 = 0;

    // Jumping through something: from here to there
    hop = 0;
    hopTime = 1;
    // All quick jumps share one breath, whatever they go through. Without it a jump still works, but slowly
    breath: i32 = 2;
    push = 0; // seconds of pushing into something without breath
    corner = 0; // seconds of running faster after slipping round a corner
    cornerWait = 0;
    watched = false; // the Taya close by saw them a moment ago
    calm = 0; // seconds since the last jump, until one comes back
    leap = false; // a bot that may use a jump now
    tiredShow: i32 = 0; // counts "Napagod!", for the page
    hopFrom = Vec3.zero;
    hopTo = Vec3.zero;

    hidden = false; // inside a drum
    outAt = Vec3.zero; // where they climb out again
    rustle = 0; // until running through grass makes a noise again

    facing = Vec3.forward;
    moved = Vec3.zero; // how fast they really went, last tick
    run = Vec3.zero; // their own speed, which takes a moment to build up and to stop

    // The Taya's tricks, see tricks.ts
    power: Power = Power.Hagis; // chosen on the role card, and kept for the next time
    castWait = 0; // until the power works again
    wind = 0; // winding up to throw
    sniff = 0;
    mess = 0; // spoiling an errand
    chase = 0; // seconds of this chase without a touch: "gigil"
    unseen = 0; // seconds since they saw anyone
    steady = 0; // can't stumble again yet

    // The Tropa's tricks
    smelt = 0; // the Taya sees them through walls
    drink = 0; // from 0 to 1: cooling their own lips at the water
    clean = 0; // leaves no footprints
    fan = 0; // seconds of fanning, for the beat
    beat: i32 = 0; // the last beat they tried
    fanned = 0; // seconds won with it
    hush = 0; // until they call for help again
    bangs = false; // banging on a gate
    crawl = 0; // seconds in the hole in the fence

    target: i32 = -1; // with a slipper in hand: the seat of the Taya it would hit now
    goods: i32 = 1; // which bottle they carry, see Errand.goods

    // What they want to do this tick, from their player or the bot
    wish = Vec3.zero;
    aim = Vec3.zero; // where a person playing the Taya looks. Zero: face where you run
    act = false;
    cast = false; // the second button
    step = false;
    slipUp = false;
    sakto = false;

    // The bot's plan
    plan = Vec3.zero; // where it's going
    next = Vec3.zero; // the next corner on the way
    think: i32 = 0; // ticks until it looks for the way again
    kept: i32 = 0; // how many of those times it kept to the same corner
    chosen: i32 = -1; // the errand it picked
    fear = 0; // seconds it goes on running after it last saw a hunter
    prey: i32 = -1; // the seat it hunts
    lost = 0; // seconds since it saw them
    tired = 0; // how long this chase has been going
    bored = 0; // after a long chase it leaves them alone for a while
    detour = 0;
    quiet = false; // walks, because the Taya is near
    traced: i32 = 0; // how often it followed the footprints of this one
    side = 1;
    here: i32 = 0; // the street their page has ready. See Round.allHere()

    hunts(): boolean {
        return this.role !== Role.Kid;
    }

    /** From the menu into the game, with a name. */
    @command @withOwnership enter(nick: string) {
        this.nick = nick.slice(0, 12).trim();
        if (this.bot) Round.enter(this);
    }

    /** Back to the menu, for playing alone. In a room the page leaves the room instead. */
    @command @withOwnership quit() {
        this.bot = true;
        this.nick = "";
        this.look = -1;
    }

    /**
     * Chooses what they look like, while everybody waits at the store. -1: any. If another person is that kid already,
     * they get one that is free, unless they are `sure`. The match decides it, so two who come at once never both get it.
     */
    @command @withOwnership dress(look: i32, sure: boolean) {
        if (Round.phase !== Phase.Lobby || look < -1 || look > 4) return;
        if (sure || look < 0) {
            this.look = look;
            return;
        }
        // The next one that the fewest others are. With more than five people that can still be a second one
        let best: i32 = look, least: i32 = 99;
        for (let i: i32 = 0; i < 5; i++) {
            const base: i32 = (look + i) % 5;
            let others: i32 = 0;
            for (const k of Kid.findAll()) if (k !== this && !k.bot && k.look === base) others += 1;
            if (others < least) {
                least = others;
                best = base;
            }
        }
        this.look = best;
    }

    /** The Taya's second button, chosen on the role card. Not once the hunt is on. */
    @command @withOwnership choosePower(power: i32) {
        if (power < 0 || power > 1 || (Round.phase === Phase.Play && this.role === Role.Taya && Round.clock < ROUND_TIME - HEAD_START)) return;
        this.power = power as Power;
    }

    /** The leader starts the round. */
    @command @withOwnership go() {
        if (Round.phase === Phase.Lobby && Round.leader === this.seat && !Round.strangers && Round.players() >= 2) Round.call();
    }

    /** Quick Play: strangers meet here, so nobody leads and the round starts by itself. */
    @command @withOwnership strangers() {
        if (Round.leader !== this.seat || Round.phase !== Phase.Lobby || Round.strangers) return;
        Round.strangers = true;
        Round.wait = QUICK_WAIT;
    }

    /** Their page has made this street and loaded the song: they are ready for it. */
    @command @withOwnership arrive(sign: i32) {
        this.here = sign;
    }

    /** The leader wants bots until there are so many players. 0: no bots. */
    @command @withOwnership bots(upTo: i32) {
        if (Round.leader === this.seat && !Round.strangers && Round.phase === Phase.Lobby && !Round.called && (upTo === 0 || (upTo >= 2 && upTo <= MOST_PLAYERS))) Round.fillTo = upTo;
    }

    /** The leader wants so many Tayas. 0: as many as is best. */
    @command @withOwnership tayas(count: i32) {
        if (Round.leader === this.seat && !Round.strangers && Round.phase === Phase.Lobby && !Round.called && count >= 0 && count <= 3) Round.tayaPick = count;
    }

    /** For playing alone: the round starts again at once, with this player on that side. */
    @command @withOwnership choose(taya: boolean) {
        if (this.bot || Round.phase !== Phase.Play || Round.people() !== 1) return;
        Round.asked = this.seat;
        Round.askedTaya = taya;
        Round.restart = true;
    }

    /** For tests, only while developing: how many bots play while nobody does, and a new round at once. */
    @dev @command @withOwnership demo(size: i32) {
        Round.demoSize = size;
        Round.restart = true;
    }

    /** For tests, only while developing: so many Tayas for the bots that play while nobody does. */
    @dev @command @withOwnership demoTayas(count: i32) {
        Round.tayaPick = count;
    }

    /** For tests, only while developing: a bot plays this kid too, so whole rounds can run by themselves. */
    @dev @command @withOwnership auto(on: boolean) {
        this.bot = on;
        this.aim = Vec3.zero;
    }

    /** For tests, only while developing: puts this kid somewhere, and makes hunters wait or this kid burn. */
    @dev @command @withOwnership put(x: number, z: number, wait: number, burn: boolean) {
        this.position = new Vec3(x, 0, z);
        for (const k of Kid.findAll()) if (k.role === Role.Taya && k !== this) k.stun = wait;
        if (burn) {
            this.mode = Mode.Burning;
            this.burn = 25;
        }
    }

    /** For tests, only while developing: climbs into the drum beside them. */
    @dev @command @withOwnership hide() {
        if (this.mode === Mode.Free && !this.hidden) Round.climbIn(this);
    }

    /** For tests, only while developing: everything on this kid's list is done. */
    @dev @command @withOwnership clearList() {
        Round.finishAll(this);
    }

    /** For tests, only while developing: this kid's first errand becomes this one, begun or at its last part, and they stand there. */
    @dev @command @withOwnership task(job: i32, last: boolean) {
        Round.give(this, job as Job, last);
    }

    /** For tests, only while developing: the errands are done, or only this one is left on the street. */
    @dev @command @withOwnership ending(last: boolean) {
        if (last) for (const k of Kid.findAll()) if (k !== this && k.role === Role.Kid && k.playing) k.role = Role.Minion;
        if (!last) Round.done = Round.needed;
    }

    /** For tests, only while developing: something in their hands, burnt lips, or a long chase. */
    @dev @command @withOwnership state(sting: number, chase: number, wait: number) {
        this.sting = sting;
        this.chase = chase;
        this.castWait = wait;
    }

    @simulate read(controls: Controls) {
        if (this.bot) return;
        const want = new Vec3(controls.move.x, 0, -controls.move.y);
        this.wish = want.lengthSq() > 1 ? want.normalized() : want;
        this.aim = this.hunts() ? new Vec3(controls.look.x, 0, -controls.look.y) : Vec3.zero;
        this.act = controls.act;
        this.cast = controls.power;
        this.step = controls.step;
        this.slipUp = controls.slip;
        this.sakto = controls.sakto;
    }
}
