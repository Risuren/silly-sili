// The street: what stands on it, what can fall over, the errands, and the way around for bots. Part of the match.
// The middle always stays the same; the plots on both sides come from layouts.ts, new for every round.
import { Events, Match, on, simulate, Simulated, Vec3, type i32 } from "@purrnet/cheetah";
import { Kind, Layouts } from "./layouts.js";
import { BODY, CHICKEN_SPEED, CLIPS, FANS, LATCHES, LEAVES, LINK_REACH, LINKS_A_TICK, LOADS, NOISE_TIME, PLATES, POURS, PUMPS, SHOUTS, STONES, WIRES } from "./tuning.js";

export const enum Prop {
    House = 0, Store = 1, Jeepney = 2, Fence = 3, Gap = 4, Tree = 5, Tricycle = 6, Bench = 7, Shed = 8, Blocks = 9, Wall = 10, Coop = 11,
    Cogon = 12, Tarp = 13, Laundry = 14, Drum = 15, Rock = 16, Cart = 17, Truck = 18,
}
/** Suka is everybody's. Igib, Manok and Ihaw are long ones, the rest are quick. */
export const enum Job { Igib = 0, Sampay = 1, Suka = 2, Manok = 3, Ihaw = 4, Walis = 5, Hugas = 6, Load = 7, Kuryente = 8, Tsinelas = 9 }
/** Work: the small game at `start`. Carry: bring it to `goal`. Last: another small game there. */
export const enum Stage { Work = 0, Carry = 1, Done = 2, Last = 3 }
export const enum Fall { Up = 0, Down = 1, Broken = 2 }

/** Something solid. A `jump` one can be jumped through: kids are quick at it, the Taya is slow. */
export class Block extends Simulated {
    kind: Prop = Prop.House; // what the page draws there
    halfX = 1;
    halfZ = 1;
    tall = true; // nobody sees over it
    jump = false;
    soft = false; // grass or cloth: you walk through it, but nobody sees through it
    nr: i32 = 0; // counts everything in the order it was put there
    lot: i32 = 0; // the Street.sign of the round it belongs to. 0: it always stands there
}

/** Stacked crates or a leaning yero sheet. Knocked down once, it closes the way until the Taya kicks through. */
export class Crate extends Simulated {
    yero = false;
    state: Fall = Fall.Up;
    kicked = 0; // seconds of kicking so far
    // Where it lies once it has fallen
    downX = 0;
    downZ = 0;
    halfX = 1;
    halfZ = 1;
    nr: i32 = 0;
    lot: i32 = 0;
}

/** One errand of one player. It's also the thing they carry: the bottle of suka or the chicken. */
export class Errand extends Simulated {
    id: i32 = 0;
    seat: i32 = -1; // whose it is. Below 0: not in this round
    place: i32 = -1; // where, in Street.placeX and placeZ
    job: Job = Job.Igib;
    stage: Stage = Stage.Work;
    hits: i32 = 0; // steps done so far: kept when you leave
    holder: i32 = -1; // the seat carrying it
    start = Vec3.zero;
    goal = Vec3.zero; // the door or the coop it's brought to

    // The chicken's
    way = Vec3.forward;
    run = 0;
    rest = 0;
    cluck = 0;
    alarm = 0; // above 0 while it warns about the Taya

    touched = 0; // seconds until the Taya no longer sees that someone worked here
    block = 0; // the Taya spoiled it: nobody can work here for so long
    messed = 0; // and it can't be spoiled again before this
    goods: i32 = 1; // what to buy at the store: 0 toyo, 1 suka, 2 patis, 3 mantika
    price: i32 = 12;

    needs(): i32 {
        if (this.stage === Stage.Last) return this.job === Job.Igib ? POURS : this.job === Job.Ihaw ? FANS : LATCHES;
        switch (this.job) {
            case Job.Igib: return PUMPS;
            case Job.Sampay: return CLIPS;
            case Job.Suka: return SHOUTS;
            case Job.Walis: return LEAVES;
            case Job.Hugas: return PLATES;
            case Job.Load: return LOADS;
            case Job.Kuryente: return WIRES;
            case Job.Tsinelas: return STONES;
            default: return 1;
        }
    }

    /** Is there something to carry in it? */
    carries(): boolean {
        return this.job <= Job.Ihaw && this.job !== Job.Sampay;
    }

    /** Runs from someone, with a bit of its own mind. */
    bolt(from: Vec3) {
        const away = this.position.sub(from);
        const flat = new Vec3(away.x + Math.random() * 2 - 1, 0, away.z + Math.random() * 2 - 1);
        this.way = flat.lengthSq() > 0.01 ? flat.normalized() : Vec3.right;
        this.run = 1.1;
        this.rest = 0;
    }

    /** One step along `way`, turning back at walls. */
    walk(dt: number) {
        const speed = this.run > 0 ? CHICKEN_SPEED : 1.1;
        const to = this.position.add(this.way.scale(speed * dt));
        const next = Street.free(to.x, to.z, 0.35);
        if (next.distance(to) > 0.01) {
            const wall = next.sub(to).normalized();
            const into = this.way.dot(wall);
            if (into < 0) {
                const back = this.way.sub(wall.scale(into * 2));
                this.way = new Vec3(back.x + Math.random() * 0.6 - 0.3, 0, back.z + Math.random() * 0.6 - 0.3).normalized();
            }
        }
        this.position = next;
    }
}

/** A sound someone made: the Taya sees it as a ring on the ground. */
export class Noise extends Simulated {
    reach = 10;
    left = 2.4;

    static make(at: Vec3, reach: number) {
        Noise.spawn({ position: new Vec3(at.x, 0, at.z), reach: reach, left: NOISE_TIME });
    }
}

/** A slipper to throw at the Taya's feet. It can be picked up again where it fell. */
export class Slipper extends Simulated {
    nr: i32 = 0;
    holder: i32 = -1; // the seat carrying it
    flying = false;
}

export const enum Fly { Ice = 0, Slipper = 1, Powder = 2 }

/** Something thrown: a bag of ice tubig, a slipper, or the Taya's chili powder. */
export class Ice extends Simulated {
    kind: Fly = Fly.Ice;
    slipper: i32 = -1; // which one
    from: i32 = 0; // the seat that threw it
    to: i32 = -1; // a slipper follows this seat until it hits
    speed = Vec3.zero;
    left = 1;
}

/** Puts everything on the street, a part of it new for every round, and answers "is the way free?" for everybody. */
export class Street extends Simulated {
    // The gates and the errands' places are picked with each new street
    static gateA = new Vec3(-44, 0, 28.1);
    static gateB = new Vec3(44, 0, -28.1);
    static iceAt = new Vec3(0, 0, -2.9);
    static ring = new Vec3(6.4, 0, -1.4); // an open spot by the store, for the song

    static sign: i32 = 0; // which street this is: another number, another street
    static things: i32 = 0; // blocks and crates on it. The page waits until it has them all
    static made: i32 = 0;
    static always: i32 = 0; // how many of them always stand there

    // Where each kind of errand can be done. Two people can use the same place at once
    static placeJob: i32[] = [];
    static placeX: number[] = [];
    static placeZ: number[] = [];
    static goalX: number[] = []; // where it's brought to
    static goalZ: number[] = [];
    // The plots of the side being built: their middle, how many errands they have, and on which side the next one goes
    static plotX: number[] = [];
    static plotZ: number[] = [];
    static plotUse: i32[] = [];
    static plotTurn: i32[] = [];

    // Points the bots walk between, and for each the ones it reaches in a straight line
    static pointX: number[] = [];
    static pointZ: number[] = [];
    static near: i32[] = []; // the point's number, + 1024 if the Taya can go there too, with nothing to jump through
    static nearAt: i32[] = []; // where each point's part of `near` begins. One more at the end
    static rest: i32 = 0; // ticks until what was put there can be found

    @on(Events.Started) static build() {
        // Houses along the north side, with two alleys and a gap in a fence between them. Behind them: the eskinita.
        Street.box(Prop.House, -21, -12, -16, -7);
        Street.box(Prop.House, -9, 3, -16, -7);
        Street.box(Prop.House, 6, 12.5, -16, -7);
        Street.box(Prop.House, 14.5, 21, -16, -7);
        Street.box(Prop.House, -21, -9, -25, -20);
        Street.box(Prop.House, -6, 4, -25, -20);
        Street.box(Prop.House, 7, 21, -25, -20);
        Street.jumpBox(Prop.Gap, -9, -6, -22.75, -22.25);
        Street.jumpBox(Prop.Gap, 12.5, 14.5, -11.75, -11.25);
        // Houses along the south side, and the back yards behind them
        Street.box(Prop.House, -21, -14, 7, 15);
        Street.box(Prop.House, -11, -2, 7, 15);
        Street.box(Prop.House, 0, 8, 7, 15);
        Street.box(Prop.House, 11, 21, 7, 15);
        Street.jumpBox(Prop.Gap, -2, 0, 10.75, 11.25);
        Street.box(Prop.Fence, 3.75, 4.25, 15, 17.2);
        Street.jumpBox(Prop.Gap, 3.75, 4.25, 17.2, 19.4);
        Street.box(Prop.Fence, 3.75, 4.25, 19.4, 23.5);
        Street.loop(-8, 23, false);
        Street.loop(16.5, 25.2, false);
        Street.box(Prop.Blocks, -19, -17, 23.5, 26);
        Street.lowBox(Prop.Coop, 11, 13, 20.6, 22.2);
        // Main street
        Street.box(Prop.Store, -2.4, 2.4, -1.9, 1.9);
        Street.jumpBox(Prop.Jeepney, -17, -11, 1.9, 4.1);
        Street.box(Prop.Tricycle, 11.6, 14.2, -3.9, -2.1);
        Street.box(Prop.Tree, 9.2, 10.8, 2.2, 3.8);
        Street.lowBox(Prop.Bench, -8.6, -5.8, -4.6, -3.4);
        // Somebody is building: two piles of hollow blocks on the road, each with a low wall to jump over
        Street.box(Prop.Blocks, -8.2, -6.8, -0.9, 1.3);
        Street.jumpBox(Prop.Gap, -7.75, -7.25, 1.3, 3.3);
        Street.box(Prop.Blocks, 16.4, 17.8, -2.4, -0.2);
        Street.jumpBox(Prop.Gap, 16.85, 17.35, -0.2, 1.8);
        // Laundry across the narrow lanes: you can run through it, not see through it
        Street.put(Prop.Laundry, -15.3, -15, -19.7, -16.3, true, false, true);
        Street.put(Prop.Laundry, 7.6, 7.9, -19.7, -16.3, true, false, true);
        Street.put(Prop.Laundry, 0.4, 0.7, -28.7, -25.3, true, false, true);

        // Knocked over with the button, once a round each
        Street.crate(false, -11.5, -11, -10.5, -11, 1.5, 0.6, false);
        Street.crate(true, 3.5, -11, 4.5, -11, 1.5, 0.6, false);
        Street.crate(false, -13.5, 11, -12.5, 11, 1.5, 0.6, false);
        Street.crate(true, 10.5, 11, 9.5, 11, 1.5, 0.6, false);
        Street.crate(false, -4, -16.5, -4, -18, 0.6, 2, false);
        Street.crate(true, 16, -16.5, 16, -18, 0.6, 2, false);
        Street.crate(true, 4.6, -21, 5.5, -21, 1.5, 0.6, false);
        Street.crate(false, -17.8, 6.5, -17.8, 5.5, 0.6, 1.5, false);

        for (let i: i32 = 0; i < 32; i++) Errand.spawn({ id: i });
        Street.always = Street.things;
        Street.lay();
    }

    /** A new street: other plots in the lot and on the court, other gates, other places for the errands. */
    static lay() {
        for (const b of Block.findAll()) if (b.lot !== 0) b.destroy();
        for (const c of Crate.findAll()) if (c.lot !== 0) c.destroy();
        Street.sign = 1 + Math.floor(Math.random() * 2000000000) as i32;
        Street.things = Street.always;
        Street.placeJob.length = 0;
        Street.placeX.length = 0;
        Street.placeZ.length = 0;
        Street.goalX.length = 0;
        Street.goalZ.length = 0;
        Street.pointX.length = 0;
        Street.pointZ.length = 0;
        Street.near.length = 0;
        Street.nearAt.length = 0;
        Street.rest = 2;

        const pair: i32 = Math.floor(Math.random() * 3) as i32;
        Street.gateA = pair === 0 ? new Vec3(-44, 0, 28.1) : pair === 1 ? new Vec3(-44, 0, -28.1) : new Vec3(-25, 0, -28.1);
        Street.gateB = pair === 0 ? new Vec3(44, 0, -28.1) : pair === 1 ? new Vec3(44, 0, 28.1) : new Vec3(25, 0, 28.1);

        // The places in the middle. Suka and uling come from the store's window
        Street.place(Job.Suka, 0, 2.7, 0, 0); // brought to each one's own door
        Street.place(Job.Sampay, -16, 19, 0, 0);
        Street.place(Job.Sampay, 16, 19, 0, 0);
        Street.place(Job.Walis, 0, 26.5, 0, 0);
        Street.place(Job.Hugas, 7, 17, 0, 0);
        Street.place(Job.Load, -18.5, -5.9, 0, 0);
        Street.place(Job.Kuryente, -13, -18, 0, 0);
        Street.place(Job.Tsinelas, 10, -18, 0, 0);
        Street.points();

        // The vacant lot
        Street.side(-1);
        Street.placeAt(Job.Igib, -5, -6.2);
        Street.placeAt(Job.Manok, 12, 19.6);
        Street.placeAt(Job.Ihaw, 0, 0);
        Street.placeAt(Job.Ihaw, 0, 0);
        Street.placeAt(Job.Sampay, 0, 0);
        Street.placeAt(Job.Walis, 0, 0);
        Street.placeAt(Job.Hugas, 0, 0);
        Street.placeAt(Job.Load, 0, 0);
        Street.placeAt(Job.Kuryente, 0, 0);
        Street.placeAt(Job.Tsinelas, 0, 0);
        // The court
        Street.side(1);
        Street.placeAt(Job.Igib, 4, 6.2);
        Street.placeAt(Job.Igib, 9.2, -6.2);
        Street.placeAt(Job.Manok, 12, 19.6);
        Street.placeAt(Job.Ihaw, 0, 0);
        Street.placeAt(Job.Walis, 0, 0);
        Street.placeAt(Job.Hugas, 0, 0);
        Street.placeAt(Job.Load, 0, 0);
        Street.placeAt(Job.Kuryente, 0, 0);
        Street.placeAt(Job.Tsinelas, 0, 0);
    }

    /** Eight plots on one side: 1 strong place, 3 middle, 3 small and 1 nearly empty, in any order. */
    static side(west: number) {
        const kinds: i32[] = [];
        for (let i: i32 = 0; i < 8; i++) kinds.push(i < 1 ? Kind.Strong : i < 4 ? Kind.Middle : i < 7 ? Kind.Small : Kind.Open);
        for (let i: i32 = 7; i > 0; i--) {
            const other: i32 = Math.floor(Math.random() * (i + 1)) as i32;
            const kept = kinds[i];
            kinds[i] = kinds[other];
            kinds[other] = kept;
        }
        // Each kind goes through its layouts from a random one on, so no layout comes twice on a side
        const next: i32[] = [];
        for (let k: i32 = 0; k < 4; k++) next.push(Math.floor(Math.random() * Layouts.many(k as Kind)) as i32);
        const second: i32 = Math.floor(Math.random() * 3) as i32; // which of the small ones gets the other drum
        let small: i32 = 0;
        Street.plotX.length = 0;
        Street.plotZ.length = 0;
        Street.plotUse.length = 0;
        Street.plotTurn.length = 0;
        for (let i: i32 = 0; i < 8; i++) {
            const row: i32 = i >> 1;
            const outer = i % 2 === 0;
            const x = west * (outer ? 41.25 : 27.75);
            const z = -21.75 + row * 14.5;
            const kind = kinds[i];
            const nr: i32 = next[kind] % Layouts.many(kind as Kind);
            next[kind] += 1;
            Layouts.build(kind as Kind, nr, x, z, Math.random() < 0.5 ? 1 : -1, Math.random() < 0.5 ? 1 : -1);
            let drum = kind === Kind.Strong;
            if (kind === Kind.Small) {
                drum = small === second;
                small += 1;
            }
            if (drum) Street.stand(Prop.Drum, Layouts.drumX, Layouts.drumZ, 0.5, 0.5, false, false, false);
            Street.plotX.push(x);
            Street.plotZ.push(z);
            Street.plotUse.push(0);
            Street.plotTurn.push(Math.random() < 0.5 ? 1 : -1);
        }
        // The paths between the plots
        for (let row: i32 = 0; row < 5; row++) {
            const z = row === 0 ? -27.7 : row === 4 ? 27.7 : -29 + row * 14.5;
            Street.point(west * 47.1, z);
            Street.point(west * 41.25, z);
            Street.point(west * 34.5, z);
            Street.point(west * 27.75, z);
            Street.point(west * 21.9, z);
            if (row === 4) continue;
            Street.point(west * 47.1, z === -27.7 ? -21.75 : z + 7.25);
            Street.point(west * 34.5, z === -27.7 ? -21.75 : z + 7.25);
            Street.point(west * 21.9, z === -27.7 ? -21.75 : z + 7.25);
        }
    }

    /** Puts an errand on the path south of a plot, a plot without one first. For the grill that's where it stands. */
    static placeAt(job: Job, goalX: number, goalZ: number) {
        let pick: i32 = 0;
        let best = 99;
        for (let i: i32 = 0; i < Street.plotX.length; i++) {
            const score = Street.plotUse[i] + Math.random() * 0.9;
            if (score >= best) continue;
            best = score;
            pick = i;
        }
        const turn: i32 = Street.plotTurn[pick];
        Street.plotUse[pick] += 1;
        Street.plotTurn[pick] = -turn;
        // Not close to the outer wall: the camera needs room there
        const wide = Math.abs(Street.plotX[pick]) > 34 && turn * Street.plotX[pick] > 0 ? 1.6 : 3.4;
        const x = Street.plotX[pick] + turn * wide;
        const z = Street.plotZ[pick] + 5.7;
        if (job === Job.Ihaw) Street.place(job, 0, 2.7, x, z);
        else Street.place(job, x, z, goalX, goalZ);
    }

    /** Something in a plot, from its middle and half its size. */
    static stand(kind: Prop, x: number, z: number, halfX: number, halfZ: number, tall: boolean, jump: boolean, soft: boolean) {
        Street.made += 1;
        Street.things += 1;
        Block.spawn({ kind: kind, position: new Vec3(x, 0, z), halfX: halfX, halfZ: halfZ, tall: tall, jump: jump, soft: soft, nr: Street.made, lot: Street.sign });
    }

    static put(kind: Prop, x0: number, x1: number, z0: number, z1: number, tall: boolean, jump: boolean, soft: boolean) {
        Street.made += 1;
        Street.things += 1;
        Block.spawn({ kind: kind, position: new Vec3((x0 + x1) / 2, 0, (z0 + z1) / 2), halfX: (x1 - x0) / 2, halfZ: (z1 - z0) / 2, tall: tall, jump: jump, soft: soft, nr: Street.made });
    }

    static box(kind: Prop, x0: number, x1: number, z0: number, z1: number) {
        Street.put(kind, x0, x1, z0, z1, true, false, false);
    }

    static lowBox(kind: Prop, x0: number, x1: number, z0: number, z1: number) {
        Street.put(kind, x0, x1, z0, z1, false, false, false);
    }

    static jumpBox(kind: Prop, x0: number, x1: number, z0: number, z1: number) {
        Street.put(kind, x0, x1, z0, z1, kind === Prop.Jeepney, true, false);
    }

    static crate(yero: boolean, x: number, z: number, downX: number, downZ: number, halfX: number, halfZ: number, plot: boolean) {
        Street.made += 1;
        Street.things += 1;
        Crate.spawn({ yero: yero, position: new Vec3(x, 0, z), downX: downX, downZ: downZ, halfX: halfX, halfZ: halfZ, nr: Street.made, lot: plot ? Street.sign : 0 });
    }

    /** A wall with a window in the middle and crates at one end: a place to run round and round. */
    static loop(x: number, z: number, along: boolean) {
        if (along) {
            Street.box(Prop.Fence, x - 0.25, x + 0.25, z - 3.5, z - 1);
            Street.jumpBox(Prop.Gap, x - 0.25, x + 0.25, z - 1, z + 1);
            Street.box(Prop.Fence, x - 0.25, x + 0.25, z + 1, z + 3.5);
            Street.crate(false, x, z + 4.1, x, z + 5.3, 0.6, 1.5, false);
        } else {
            Street.box(Prop.Fence, x - 3.5, x - 1, z - 0.25, z + 0.25);
            Street.jumpBox(Prop.Gap, x - 1, x + 1, z - 0.25, z + 0.25);
            Street.box(Prop.Fence, x + 1, x + 3.5, z - 0.25, z + 0.25);
            Street.crate(true, x + 4.1, z, x + 5.3, z, 1.5, 0.6, false);
        }
    }

    /** The bots' points around one: both ends and both sides of the window. */
    static around(x: number, z: number, along: boolean) {
        if (along) {
            Street.point(x, z - 4.9); Street.point(x, z + 7.6); Street.point(x - 2, z); Street.point(x + 2, z);
        } else {
            Street.point(x - 4.9, z); Street.point(x + 7.6, z); Street.point(x, z - 2); Street.point(x, z + 2);
        }
    }

    static place(job: Job, x: number, z: number, goalX: number, goalZ: number) {
        Street.placeJob.push(job);
        Street.placeX.push(x);
        Street.placeZ.push(z);
        Street.goalX.push(goalX);
        Street.goalZ.push(goalZ);
    }

    /** Each one's own house. */
    static door(seat: i32): Vec3 {
        const n: i32 = seat % 8;
        if (n === 0) return new Vec3(-16.5, 0, -6.2);
        if (n === 1) return new Vec3(16, 0, 6.2);
        if (n === 2) return new Vec3(-15, 0, -19.1);
        if (n === 3) return new Vec3(13, 0, -19.1);
        if (n === 4) return new Vec3(-17.5, 0, 15.9);
        if (n === 5) return new Vec3(18, 0, 15.9);
        if (n === 6) return new Vec3(-1, 0, -19.1);
        return new Vec3(-7, 0, 15.9);
    }

    static point(x: number, z: number) {
        Street.pointX.push(x);
        Street.pointZ.push(z);
    }

    static points() {
        // Main street
        Street.point(-19, -5.5); Street.point(-19.2, 0); Street.point(-19.5, 5.5); Street.point(-10, -5.6);
        Street.point(-10, 0); Street.point(-12, 5.6); Street.point(-9, 5.6); Street.point(-4, 0);
        Street.point(-4, -5.6); Street.point(-4, 5); Street.point(4, 0); Street.point(5, -5.6);
        Street.point(4, 5); Street.point(-1, 6); Street.point(8, -1); Street.point(9, 5.6);
        Street.point(13.5, -5.6); Street.point(14, 0); Street.point(13, 5.6); Street.point(19, -5.5);
        Street.point(19, 0); Street.point(15.6, 1); Street.point(-5.7, 2.3); Street.point(19, 5.5);
        // Alleys, the eskinita, and the lane behind its houses
        Street.point(-10, -18); Street.point(-7.5, -18); Street.point(5, -18); Street.point(13.5, -18);
        Street.point(-4, -18.8); Street.point(16, -18.8); Street.point(-7.5, -27);
        Street.point(5.5, -27);
        // The back yards
        Street.around(-8, 23, false);
        Street.point(11.6, 25.2); Street.point(16.5, 23.2); Street.point(16.5, 27.2);
        Street.point(-12, 17); Street.point(-1, 17); Street.point(2.6, 18.3); Street.point(5.4, 18.3);
        Street.point(9, 17); Street.point(16, 20.7); Street.point(-15, 27.5); Street.point(2, 26); Street.point(9, 24);
    }

    /** Works out which points reach each other, some each tick: all at once would be felt as a hitch. */
    @simulate static links() {
        if (Street.rest > 0) {
            Street.rest -= 1; // what was put there now can only be found later
            return;
        }
        const n: i32 = Street.pointX.length;
        if (Street.nearAt.length > n) return;
        for (let many: i32 = 0; many < LINKS_A_TICK && Street.nearAt.length <= n; many++) {
            const a: i32 = Street.nearAt.length;
            Street.nearAt.push(Street.near.length);
            if (a === n) return;
            const from = new Vec3(Street.pointX[a], 0, Street.pointZ[a]);
            for (let b: i32 = 0; b < n; b++) {
                if (b === a) continue;
                const to = new Vec3(Street.pointX[b], 0, Street.pointZ[b]);
                if (from.distance(to) > LINK_REACH || !Street.room(from, to, true, 0.62)) continue;
                Street.near.push(Street.room(from, to, false, 0.62) ? b + 1024 : b);
            }
        }
    }

    /** Whether a straight line meets a box. */
    static meets(a: Vec3, b: Vec3, cx: number, cz: number, halfX: number, halfZ: number): boolean {
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        let start = 0;
        let end = 1;
        if (Math.abs(dx) < 0.0001) {
            if (Math.abs(a.x - cx) >= halfX) return false;
        } else {
            const one = (cx - halfX - a.x) / dx;
            const two = (cx + halfX - a.x) / dx;
            start = Math.max(start, Math.min(one, two));
            end = Math.min(end, Math.max(one, two));
        }
        if (Math.abs(dz) < 0.0001) {
            if (Math.abs(a.z - cz) >= halfZ) return false;
        } else {
            const one = (cz - halfZ - a.z) / dz;
            const two = (cz + halfZ - a.z) / dz;
            start = Math.max(start, Math.min(one, two));
            end = Math.min(end, Math.max(one, two));
        }
        return start < end;
    }

    /** Can someone walk straight from a to b? Kids count the things they can jump through as open. */
    static clear(a: Vec3, b: Vec3, kid: boolean): boolean {
        return Street.room(a, b, kid, BODY - 0.06);
    }

    /** The same, for something this wide. */
    static room(a: Vec3, b: Vec3, kid: boolean, wide: number): boolean {
        const steep = a.distance(b) * 0.55;
        for (const o of Block.findAll()) {
            if (o.soft) continue;
            // Jumping takes running straight at it: along it, or at its very end, they'd only slide past
            if (o.jump && kid && Street.through(a, b, o, steep)) continue;
            if (Street.meets(a, b, o.position.x, o.position.z, o.halfX + wide, o.halfZ + wide)) return false;
        }
        for (const c of Crate.findAll()) {
            if (Street.meets(a, b, c.position.x, c.position.z, 0.5 + wide, 0.5 + wide)) return false;
        }
        return true;
    }

    /** Whether running from a to b would jump through this window, both ways. */
    static through(a: Vec3, b: Vec3, o: Block, steep: number): boolean {
        const wide = o.halfX > o.halfZ;
        const along = wide ? b.x - a.x : b.z - a.z;
        const across = wide ? b.z - a.z : b.x - a.x;
        if (Math.abs(across) <= steep) return false;
        const from = wide ? a.x - o.position.x : a.z - o.position.z;
        const away = wide ? o.position.z - a.z : o.position.x - a.x;
        const deep = (wide ? o.halfZ : o.halfX) + BODY;
        const half = (wide ? o.halfX : o.halfZ) - 0.1;
        const one = Math.min(1, Math.max(0, (away - deep) / across));
        const two = Math.min(1, Math.max(0, (away + deep) / across));
        return Math.abs(from + along * one) < half && Math.abs(from + along * two) < half;
    }

    /** Can someone at a see b? Finished laundry hides what's behind it. */
    static sees(a: Vec3, b: Vec3): boolean {
        for (const o of Block.findAll()) {
            if (o.tall && Street.meets(a, b, o.position.x, o.position.z, o.halfX, o.halfZ)) return false;
        }
        for (const e of Errand.findAll()) {
            if (e.job !== Job.Sampay || e.stage !== Stage.Done) continue;
            if (Street.meets(a, b, e.start.x, e.start.z - 0.6, 3.4, 0.15)) return false;
        }
        return true;
    }

    /** The nearest free place to x, z for something this wide. Crates are not looked at here. */
    static free(x: number, z: number, wide: number): Vec3 {
        let at = new Vec3(Math.min(47.9 - wide, Math.max(wide - 47.9, x)), 0, Math.min(28.9 - wide, Math.max(wide - 28.9, z)));
        for (const o of Block.findAll()) if (!o.soft) at = Street.out(at, wide, o.position.x, o.position.z, o.halfX, o.halfZ);
        return at;
    }

    /** Out of a box by the nearest way. */
    static out(at: Vec3, wide: number, cx: number, cz: number, halfX: number, halfZ: number): Vec3 {
        const nearX = Math.min(cx + halfX, Math.max(cx - halfX, at.x));
        const nearZ = Math.min(cz + halfZ, Math.max(cz - halfZ, at.z));
        const dx = at.x - nearX;
        const dz = at.z - nearZ;
        const away = Math.sqrt(dx * dx + dz * dz);
        if (away >= wide) return at;
        if (away > 0.0001) return new Vec3(nearX + dx / away * wide, 0, nearZ + dz / away * wide);
        const right = cx + halfX + wide - at.x;
        const left = at.x - cx + halfX + wide;
        const front = cz + halfZ + wide - at.z;
        const back = at.z - cz + halfZ + wide;
        const least = Math.min(Math.min(right, left), Math.min(front, back));
        if (least === right) return new Vec3(at.x + right, 0, at.z);
        if (least === left) return new Vec3(at.x - left, 0, at.z);
        if (least === front) return new Vec3(at.x, 0, at.z + front);
        return new Vec3(at.x, 0, at.z - back);
    }

    /** Where to walk next to get from one place to another: the shortest way over the points, looked for from the goal. */
    static toward(from: Vec3, to: Vec3, kid: boolean): Vec3 {
        const n: i32 = Street.pointX.length;
        if (Street.clear(from, to, kid) || Street.nearAt.length <= n) return to;
        const left: number[] = []; // how far it is from each point to the goal
        const done: boolean[] = [];
        let ends: i32 = 0;
        for (let i: i32 = 0; i < n; i++) {
            const p = new Vec3(Street.pointX[i], 0, Street.pointZ[i]);
            const far = p.distance(to);
            const sees = far < LINK_REACH && Street.room(p, to, kid, 0.55);
            left.push(sees ? far : 9999);
            done.push(false);
            if (sees) ends += 1;
        }
        if (ends === 0) { // it stands close to something: a little less room will do
            for (let i: i32 = 0; i < n; i++) {
                const p = new Vec3(Street.pointX[i], 0, Street.pointZ[i]);
                const far = p.distance(to);
                if (far < LINK_REACH && Street.clear(p, to, kid)) left[i] = far;
            }
        }
        // Points are settled from the goal outward. As soon as no other one can beat the best that can be reached from here, stop
        let best = 9000;
        let pick = to;
        for (let step: i32 = 0; step < n; step++) {
            let at: i32 = -1;
            let least = best;
            for (let i: i32 = 0; i < n; i++) {
                if (done[i] || left[i] >= least) continue;
                least = left[i];
                at = i;
            }
            if (at < 0) break;
            done[at] = true;
            const here = new Vec3(Street.pointX[at], 0, Street.pointZ[at]);
            const away = here.distance(from);
            if (away < LINK_REACH && least + away < best && Street.clear(from, here, kid)) {
                best = least + away;
                pick = here;
            }
            for (let k: i32 = Street.nearAt[at]; k < Street.nearAt[at + 1]; k++) {
                const both: i32 = Street.near[k];
                if (both < 1024 && !kid) continue;
                const b: i32 = both % 1024;
                if (done[b]) continue;
                const far = least + 0.4 + here.distance(new Vec3(Street.pointX[b], 0, Street.pointZ[b]));
                if (far < left[b]) left[b] = far;
            }
        }
        return pick;
    }

    /** How far it is on foot from here to each point, and after those, for each point the one to walk to first. Points where
     *  `limit` says someone else is sooner are not walked through. */
    static ways(from: Vec3, kid: boolean, limit: number[]): number[] {
        const n: i32 = Street.pointX.length;
        const done: boolean[] = [];
        const free = limit.length === 0;
        const far: number[] = [];
        const first: i32[] = [];
        for (let i: i32 = 0; i < n; i++) {
            const p = new Vec3(Street.pointX[i], 0, Street.pointZ[i]);
            const away = p.distance(from);
            const open = away < LINK_REACH && (free || away < limit[i]) && Street.clear(from, p, kid);
            far.push(open ? away : 9999);
            first.push(open ? i : -1);
            done.push(false);
        }
        for (let step: i32 = 0; step < n; step++) {
            let at: i32 = -1;
            let least = 60;
            for (let i: i32 = 0; i < n; i++) {
                if (done[i] || far[i] >= least) continue;
                least = far[i];
                at = i;
            }
            if (at < 0) break;
            done[at] = true;
            const x = Street.pointX[at];
            const z = Street.pointZ[at];
            for (let k: i32 = Street.nearAt[at]; k < Street.nearAt[at + 1]; k++) {
                const both: i32 = Street.near[k];
                if (both < 1024 && !kid) continue;
                const b: i32 = both % 1024;
                if (done[b]) continue;
                const dx = Street.pointX[b] - x;
                const dz = Street.pointZ[b] - z;
                const on = least + 0.2 + Math.sqrt(dx * dx + dz * dz);
                if (on >= far[b] || (!free && on >= limit[b])) continue;
                far[b] = on;
                first[b] = first[at];
            }
        }
        for (let i: i32 = 0; i < n; i++) far.push(first[i]);
        return far;
    }

    /** Is someone here inside tall grass? */
    static inGrass(at: Vec3): boolean {
        for (const o of Block.findAll())
            if (o.kind === Prop.Cogon && Math.abs(at.x - o.position.x) < o.halfX && Math.abs(at.z - o.position.z) < o.halfZ) return true;
        return false;
    }

    /** The nearest drum to hide in, not further than this. */
    static drum(at: Vec3, reach: number): Block | null {
        let found: Block | null = null;
        let near = reach;
        for (const o of Block.findAll()) {
            if (o.kind !== Prop.Drum) continue;
            const away = o.position.distance(at);
            if (away >= near) continue;
            near = away;
            found = o;
        }
        return found;
    }
}
