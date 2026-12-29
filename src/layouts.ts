// What can stand in the vacant lot and on the court. Each side is cut in 8 plots, and every round each plot gets one of the
// layouts below, turned around at random. Part of the match.
//
// To add one: stay within 5 of the middle in x and 4.4 in z, so that the paths around it stay free and any two plots fit
// together. Give the bots a point on both sides of every window and at every corner they have to walk around.
import { Simulated, type i32 } from "@purrnet/cheetah";
import { Prop, Street } from "./street.js";

/** How good a place is to run round and round in. */
export const enum Kind { Strong = 0, Middle = 1, Small = 2, Open = 3 }

export class Layouts extends Simulated {
    // The plot being built: its middle, and which way round it stands (1 or -1)
    static x = 0;
    static z = 0;
    static flipX = 1;
    static flipZ = 1;
    // A free spot in it where a drum to hide in can stand
    static drumX = 0;
    static drumZ = 0;

    static many(kind: Kind): i32 {
        return kind === Kind.Strong ? 2 : kind === Kind.Middle ? 7 : kind === Kind.Small ? 6 : 2;
    }

    static build(kind: Kind, nr: i32, x: number, z: number, flipX: number, flipZ: number) {
        Layouts.x = x;
        Layouts.z = z;
        Layouts.flipX = flipX;
        Layouts.flipZ = flipZ;
        if (kind === Kind.Strong) Layouts.strong(nr);
        else if (kind === Kind.Middle) Layouts.middle(nr);
        else if (kind === Kind.Small) Layouts.small(nr);
        else Layouts.open(nr);
    }

    // ---- Building blocks, in the plot's own measures

    /** Something solid that nobody sees over. */
    static wall(kind: Prop, x0: number, x1: number, z0: number, z1: number) {
        Street.stand(kind, Layouts.x + Layouts.flipX * (x0 + x1) / 2, Layouts.z + Layouts.flipZ * (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, true, false, false);
    }

    /** Something solid you can see over. */
    static low(kind: Prop, x0: number, x1: number, z0: number, z1: number) {
        Street.stand(kind, Layouts.x + Layouts.flipX * (x0 + x1) / 2, Layouts.z + Layouts.flipZ * (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, false, false, false);
    }

    /** Something to jump through: a window, or a jeepney. */
    static jump(kind: Prop, x0: number, x1: number, z0: number, z1: number) {
        Street.stand(kind, Layouts.x + Layouts.flipX * (x0 + x1) / 2, Layouts.z + Layouts.flipZ * (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, kind === Prop.Jeepney, true, false);
    }

    /** Something you walk through, but nobody sees through. */
    static soft(kind: Prop, x0: number, x1: number, z0: number, z1: number) {
        Street.stand(kind, Layouts.x + Layouts.flipX * (x0 + x1) / 2, Layouts.z + Layouts.flipZ * (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, true, false, true);
    }

    /** Crates at x, z that fall to downX, downZ. */
    static crate(yero: boolean, x: number, z: number, downX: number, downZ: number, halfX: number, halfZ: number) {
        Street.crate(yero, Layouts.x + Layouts.flipX * x, Layouts.z + Layouts.flipZ * z, Layouts.x + Layouts.flipX * downX, Layouts.z + Layouts.flipZ * downZ, halfX, halfZ, true);
    }

    static point(x: number, z: number) {
        Street.point(Layouts.x + Layouts.flipX * x, Layouts.z + Layouts.flipZ * z);
    }

    static drum(x: number, z: number) {
        Layouts.drumX = Layouts.x + Layouts.flipX * x;
        Layouts.drumZ = Layouts.z + Layouts.flipZ * z;
    }

    // ---- Strong: good for a long chase. One on each side

    static strong(nr: i32) {
        if (nr === 0) {
            // A house nobody finished: two doors, a window, a wall inside, and crates that close one door
            Layouts.wall(Prop.Wall, -4.5, -1, -4, -3.5);
            Layouts.jump(Prop.Gap, -1, 1, -4, -3.5);
            Layouts.wall(Prop.Wall, 1, 4.5, -4, -3.5);
            Layouts.wall(Prop.Wall, 4, 4.5, -3.5, 3.5);
            Layouts.wall(Prop.Wall, -4.5, 0.4, 3.5, 4);
            Layouts.wall(Prop.Wall, 2.4, 4.5, 3.5, 4);
            Layouts.wall(Prop.Wall, -4.5, -4, -3.5, 0.2);
            Layouts.wall(Prop.Wall, -4.5, -4, 2.3, 3.5);
            Layouts.wall(Prop.Wall, -1.2, 4, -0.5, 0);
            Layouts.crate(false, 3.2, 2.7, 1.4, 3, 1.3, 0.6);
            Layouts.point(0, -5.1);
            Layouts.point(0, -2.2);
            Layouts.point(-2.6, -0.8);
            Layouts.point(-2.6, 1.3);
            Layouts.point(-5.5, 1.3);
            Layouts.point(1.4, 1.5);
            Layouts.point(1.4, 5.1);
            Layouts.drum(3.1, -2.7);
            return;
        }
        // A locked bodega with a wall on each side, one with a window
        Layouts.wall(Prop.Shed, -1.6, 2.6, -2.2, 1.8);
        Layouts.wall(Prop.Fence, -4.8, -3.8, -0.4, 0.1);
        Layouts.jump(Prop.Gap, -3.8, -1.6, -0.4, 0.1);
        Layouts.wall(Prop.Fence, 1.2, 1.7, 1.8, 4.2);
        Layouts.jump(Prop.Gap, 2.6, 4.6, -1.6, -1.1);
        Layouts.wall(Prop.Fence, 4.6, 5, -4, 1);
        Layouts.crate(true, 4.9, 2.6, 3.5, 2.2, 1.4, 0.6);
        Layouts.point(-2.7, -1.9);
        Layouts.point(-2.7, 1.6);
        Layouts.point(-0.4, 3);
        Layouts.point(3.5, -3);
        Layouts.point(3.4, 0.6);
        Layouts.point(3.1, 3.4);
        Layouts.point(3.1, 5.2);
        Layouts.point(-5.6, -1.7);
        Layouts.point(1.4, 5);
        Layouts.soft(Prop.Cogon, -4.8, -2.2, 2.4, 4.4);
        Layouts.drum(-4.2, -3.2);
    }

    // ---- Middle: a window and crates

    static middle(nr: i32) {
        const yero = Math.random() < 0.5;
        if (nr === 0) {
            // A long wall
            Layouts.wall(Prop.Fence, -4.2, -1.5, -0.7, -0.2);
            Layouts.jump(Prop.Gap, -1.5, 0.5, -0.7, -0.2);
            Layouts.wall(Prop.Fence, 0.5, 3.2, -0.7, -0.2);
            Layouts.crate(yero, 3.8, -0.45, 5, -0.45, 1.5, 0.6);
            Layouts.wall(Prop.Blocks, -4.4, -1.4, 2.2, 4.2);
            Layouts.soft(Prop.Cogon, 1.6, 4.8, -4.4, -2.2);
            Layouts.point(-0.5, -2.4);
            Layouts.point(-0.5, 1.3);
            Layouts.point(-5.1, -0.45);
            Layouts.drum(2.6, 3.4);
        } else if (nr === 1) {
            // A corner
            Layouts.wall(Prop.Wall, -4.6, -1.6, -3.4, -2.9);
            Layouts.jump(Prop.Gap, -1.6, 0.4, -3.4, -2.9);
            Layouts.wall(Prop.Wall, 0.4, 3.6, -3.4, -2.9);
            Layouts.wall(Prop.Wall, 3.1, 3.6, -2.9, 2.2);
            Layouts.crate(yero, 3.35, 2.8, 3.35, 4, 0.6, 1.5);
            Layouts.wall(Prop.Blocks, -2.6, 0.2, 0.2, 2.4);
            Layouts.soft(Prop.Cogon, -4.8, -1.4, 3, 4.5);
            Layouts.point(-0.6, -4.7);
            Layouts.point(-0.6, -1.4);
            Layouts.point(1.5, 0.6);
            Layouts.point(-3.9, 0.6);
            Layouts.point(-1, 3.4);
            Layouts.point(5, 0);
            Layouts.drum(1.8, -1.8);
        } else if (nr === 2) {
            // A T: whoever chases has to guess the side
            Layouts.wall(Prop.Fence, -4.6, -3.4, -2.2, -1.7);
            Layouts.jump(Prop.Gap, -3.4, -1.4, -2.2, -1.7);
            Layouts.wall(Prop.Fence, -1.4, 1.4, -2.2, -1.7);
            Layouts.jump(Prop.Gap, 1.4, 3.4, -2.2, -1.7);
            Layouts.wall(Prop.Fence, 3.4, 4.6, -2.2, -1.7);
            Layouts.wall(Prop.Fence, -0.25, 0.25, -1.7, 2);
            Layouts.crate(yero, 0, 2.6, 0, 3.8, 0.6, 1.5);
            Layouts.wall(Prop.Blocks, 2, 4.6, 1.6, 3.9);
            Layouts.soft(Prop.Cogon, -4.8, -1.4, 1.8, 4.4);
            Layouts.point(-2.4, -3.6);
            Layouts.point(2.4, -3.6);
            Layouts.point(-2.4, 0);
            Layouts.point(1.9, 0);
            Layouts.point(5.4, 0);
            Layouts.point(-5.4, -1.9);
            Layouts.point(5.4, -1.9);
            Layouts.drum(-4.6, 0.6);
        } else if (nr === 3) {
            // Two short walls with a lane between them
            Layouts.wall(Prop.Wall, -4.4, -1.8, -2.4, -1.9);
            Layouts.jump(Prop.Gap, -1.8, 0.2, -2.4, -1.9);
            Layouts.wall(Prop.Wall, 0.2, 1.6, -2.4, -1.9);
            Layouts.wall(Prop.Wall, -1.8, 0.4, 1.7, 2.2);
            Layouts.jump(Prop.Gap, 0.4, 2.4, 1.7, 2.2);
            Layouts.wall(Prop.Wall, 2.4, 4.4, 1.7, 2.2);
            Layouts.crate(yero, 2.2, -2.15, 3.2, -1.4, 1.5, 0.6);
            Layouts.wall(Prop.Blocks, -4.9, -2.9, 1, 3.6);
            Layouts.soft(Prop.Cogon, 2, 4.9, 2.8, 4.5);
            Layouts.soft(Prop.Cogon, -4.8, -2.2, -4.4, -2.9);
            Layouts.point(-0.8, -3.8);
            Layouts.point(-0.8, -0.3);
            Layouts.point(1.4, 0.2);
            Layouts.point(1.4, 3.6);
            Layouts.point(-2, 0.1);
            Layouts.drum(4.2, -3.6);
        } else if (nr === 4) {
            // A parked jeepney with hollow blocks at its nose
            Layouts.jump(Prop.Jeepney, -4.6, 1.4, -1.6, 0.6);
            Layouts.wall(Prop.Blocks, 1.4, 3, -1.5, 0.5);
            Layouts.crate(yero, 3.6, -0.5, 4.7, -0.5, 1.5, 0.6);
            Layouts.wall(Prop.Fence, -3.6, 0.4, 3.2, 3.7);
            Layouts.soft(Prop.Cogon, -4.8, -2.6, -4.4, -2.4);
            Layouts.soft(Prop.Cogon, 1.2, 4.8, -4.4, -2.6);
            Layouts.point(-1.6, -3);
            Layouts.point(-1.6, 1.9);
            Layouts.point(-5.5, -0.5);
            Layouts.point(1.4, 3.2);
            Layouts.point(2.4, 1.9);
            Layouts.drum(3.4, 3.4);
        } else if (nr === 5) {
            // A cross: four corners, two windows
            Layouts.wall(Prop.Fence, -4.6, -3.2, -0.25, 0.25);
            Layouts.jump(Prop.Gap, -3.2, -1.2, -0.25, 0.25);
            Layouts.wall(Prop.Fence, -1.2, 3, -0.25, 0.25);
            Layouts.wall(Prop.Fence, -0.25, 0.25, -4, -0.25);
            Layouts.wall(Prop.Fence, -0.25, 0.25, 0.25, 1);
            Layouts.jump(Prop.Gap, -0.25, 0.25, 1, 3);
            Layouts.wall(Prop.Fence, -0.25, 0.25, 3, 4);
            Layouts.crate(yero, 3.6, 0, 4.7, 0, 1.5, 0.6);
            Layouts.wall(Prop.Blocks, 1.8, 4.4, -4.3, -2.4);
            Layouts.soft(Prop.Cogon, 1.4, 4.8, 1.8, 4.4);
            Layouts.point(-2.2, -1.8);
            Layouts.point(-2.2, 1.9);
            Layouts.point(1.8, 2);
            Layouts.point(1.2, -1.5);
            Layouts.point(5.6, -1.6);
            Layouts.point(0, -5);
            Layouts.point(0, 5);
            Layouts.point(-5.5, 0);
            Layouts.drum(-3.8, -3);
        } else {
            // An old truck, and a low wall to jump between it and the hollow blocks
            Layouts.wall(Prop.Truck, -4.8, 1, -2.6, 0);
            Layouts.jump(Prop.Gap, 1, 3, -1.5, -1);
            Layouts.wall(Prop.Blocks, 3, 4.8, -2.4, 0);
            Layouts.wall(Prop.Fence, -2.2, -1.7, 0, 2.2);
            Layouts.crate(yero, -1.95, 2.8, -1.95, 4, 0.6, 1.5);
            Layouts.soft(Prop.Cogon, -4.8, -2.9, 2.4, 4.4);
            Layouts.soft(Prop.Cogon, 0, 2.8, 2.4, 4.4);
            Layouts.point(2, -3.4);
            Layouts.point(2, 1);
            Layouts.point(-0.2, 1.8);
            Layouts.point(-3.6, 1.6);
            Layouts.point(-5.5, -1.2);
            Layouts.drum(4, 2.4);
        }
    }

    // ---- Small: something to go round once

    static small(nr: i32) {
        const yero = Math.random() < 0.5;
        if (nr === 0) {
            // A tree with a bench around the corner
            Layouts.wall(Prop.Tree, -1.8, -0.2, -1.6, 0);
            Layouts.wall(Prop.Blocks, -4.6, -1.8, -1.6, -0.2);
            Layouts.soft(Prop.Cogon, -4.8, -1.6, -4.4, -2);
            Layouts.jump(Prop.Gap, -0.2, 1.8, -1.1, -0.6);
            Layouts.wall(Prop.Fence, 1.8, 2.3, -2.6, 0.9);
            Layouts.low(Prop.Bench, -2.6, 0.2, 2.4, 3.5);
            Layouts.point(0.8, -2.5);
            Layouts.point(0.8, 0.9);
            Layouts.point(-3, 0.9);
            Layouts.point(3.5, -0.8);
            Layouts.drum(3.6, 2.8);
        } else if (nr === 1) {
            // A tricycle and a cart with things to eat
            Layouts.wall(Prop.Tricycle, -4, -1.4, -2.6, -0.8);
            Layouts.jump(Prop.Gap, -1.4, 0.6, -2, -1.5);
            Layouts.wall(Prop.Cart, 0.6, 3.2, -2.6, -0.8);
            Layouts.soft(Prop.Tarp, -2.8, 2.6, 2.3, 2.6);
            Layouts.soft(Prop.Cogon, -4.9, -1.8, -0.6, 1.8);
            Layouts.point(-0.4, -3.4);
            Layouts.point(-0.4, 0.3);
            Layouts.point(4.4, -1.7);
            Layouts.drum(3.8, 1.4);
        } else if (nr === 2) {
            // Tall grass around big stones
            Layouts.soft(Prop.Cogon, -4.8, 0.6, -3.8, 0.2);
            Layouts.wall(Prop.Rock, 0.6, 3.2, -2.8, -0.4);
            Layouts.wall(Prop.Rock, -4.4, -2, 1.4, 3.6);
            Layouts.crate(yero, -1.4, 2.4, -0.2, 2.4, 1.5, 0.6);
            Layouts.soft(Prop.Cogon, 1.6, 4.8, 1.2, 4.2);
            Layouts.point(-2, -1.6);
            Layouts.point(0.4, 1.1);
            Layouts.point(4.4, -0.4);
            Layouts.drum(3.8, -3);
        } else if (nr === 3) {
            // Hollow blocks in piles, with a gap to jump
            Layouts.wall(Prop.Blocks, -4.6, -2, -3.2, -1);
            Layouts.wall(Prop.Blocks, 0, 1.7, -3.4, 0.6);
            Layouts.jump(Prop.Gap, -2, 0, -2.4, -1.9);
            Layouts.wall(Prop.Blocks, -3.6, -0.6, 1.8, 3.8);
            Layouts.soft(Prop.Cogon, 1.6, 4.8, -4.4, -2.6);
            Layouts.crate(yero, 2.2, -1.4, 3.4, -1.4, 1.5, 0.6);
            Layouts.point(-1, -3.7);
            Layouts.point(-1, 0.4);
            Layouts.point(0.9, 2);
            Layouts.point(-3.8, 0.4);
            Layouts.drum(3.6, 2.8);
        } else if (nr === 4) {
            // Laundry on two lines, and a low wall
            Layouts.soft(Prop.Laundry, -4.4, 1.4, -2.9, -2.6);
            Layouts.soft(Prop.Laundry, -1.4, 4.4, -0.1, 0.2);
            Layouts.wall(Prop.Fence, -3.8, -1.6, 2.2, 2.7);
            Layouts.jump(Prop.Gap, -1.6, 0.4, 2.2, 2.7);
            Layouts.wall(Prop.Fence, 0.4, 2.4, 2.2, 2.7);
            Layouts.wall(Prop.Blocks, 2.4, 4.6, 1.5, 3.6);
            Layouts.point(-0.6, 1.2);
            Layouts.point(-0.6, 3.9);
            Layouts.point(-0.6, -1.4);
            Layouts.drum(3.9, -3.2);
        } else {
            // A parked tricycle behind a tarpaulin
            Layouts.wall(Prop.Tricycle, -1.4, 1.2, -1, 0.8);
            Layouts.soft(Prop.Tarp, -4.6, -1.4, -0.2, 0.1);
            Layouts.wall(Prop.Fence, 1.2, 1.7, -3.6, 0.6);
            Layouts.crate(yero, 1.45, 1.2, 1.45, 2.4, 0.6, 1.5);
            Layouts.soft(Prop.Cogon, 2.4, 4.9, -4.3, 0.4);
            Layouts.wall(Prop.Blocks, -2.6, -0.4, 2.8, 4.2);
            Layouts.point(0, -2.2);
            Layouts.point(-0.4, 1.8);
            Layouts.point(-3, 1.6);
            Layouts.point(2.8, 1.2);
            Layouts.drum(-4, -2);
        }
    }

    // ---- Open: crossing it should feel brave. One on each side

    static open(nr: i32) {
        if (nr === 0) {
            Layouts.low(Prop.Bench, -1.4, 1.4, -0.6, 0.5);
            Layouts.drum(3.6, 2.6);
        } else {
            Layouts.soft(Prop.Cogon, -4.6, -1.8, -3.8, -1.4);
            Layouts.wall(Prop.Tree, 2.6, 4, 1.6, 3);
            Layouts.drum(-3.4, 2.6);
        }
    }
}
