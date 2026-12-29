// One leg's way through a step. The foot lands, stays where it is while the kid passes over it, rolls off the toes, kicks
// up behind, and swings through to land again. The knee and hip are then worked out from where the foot is.
const { sin, cos, max, min, sqrt, acos, atan2 } = Math;
const smooth = (x: number) => { const k = max(0, min(1, x)); return k * k * (3 - 2 * k); };

/** How a kid runs. 1 is ordinary. */
export interface Style { kick: number; knee: number; waddle: number; twist: number; bounce: number; elbow: number; flare: number }
export const STYLE: readonly Style[] = [
    { kick: 1.0, knee: 1.15, waddle: 0.9, twist: 1.1, bounce: 1.2, elbow: 1.05, flare: 1.0 }, // Totoy: small quick bouncy steps
    { kick: 0.72, knee: 0.8, waddle: 1.75, twist: 1.15, bounce: 0.85, elbow: 0.85, flare: 1.7 }, // Buboy: rolls from side to side
    { kick: 1.1, knee: 0.9, waddle: 0.9, twist: 0.95, bounce: 0.95, elbow: 0.62, flare: 0.9 }, // Kulas: long and loose
    { kick: 0.95, knee: 1.1, waddle: 1.05, twist: 1.15, bounce: 1.0, elbow: 1.12, flare: 1.25 }, // Inday: strong arms
    { kick: 1.2, knee: 1.0, waddle: 1.1, twist: 1.0, bounce: 1.15, elbow: 0.95, flare: 1.1 }, // Maya: light, heels high
];

/** The part of a step that the foot is on the ground: longer when walking. */
export const onGround = (pace: number) => 0.6 - 0.33 * pace;

// The foot in the air: moment, forward, up, and how far the toes point down
const AIR = [[0, 0, 0, 0], [0.22, -1.42, 0.46, 1.5], [0.46, -0.42, 0.43, 1.1], [0.68, 0.6, 0.3, 0.25], [0.87, 1.06, 0.1, -0.3], [1, 0, 0, 0]] as const;
const TOES = 0.105; // from ankle to the ball of the foot
const foot = { z: 0, y: 0, tip: 0 };

/** Where the foot is at `at` (0 to 1, 0 is landing), in units of the body. `step` is half the way it travels on the ground, `leg` its length. */
function footAt(at: number, pace: number, step: number, leg: number, style: Style): typeof foot {
    const ground = onGround(pace), off = 0.35 + 0.75 * pace;
    if (at < ground) {
        const s = at / ground, roll = smooth((s - 0.5) / 0.5) * off, heel = (1 - smooth(s / 0.22)) * -0.18 * pace;
        foot.z = step * (0.86 - 2 * s) + (1 - cos(roll)) * TOES; foot.y = sin(roll) * TOES; foot.tip = roll + heel;
        return foot;
    }
    const u = (at - ground) / (1 - ground), first = [-1.14 * step + (1 - cos(off)) * TOES, sin(off) * TOES, off], last = [0.86 * step, 0, -0.18 * pace], high = leg * (0.22 + 0.78 * pace);
    const key = (i: number, k: number): number => i === 0 ? first[k]! : i === AIR.length - 1 ? last[k]! : k === 0 ? AIR[i]![1] * step : k === 1 ? AIR[i]![2] * high * (i < 3 ? style.kick : style.knee) : AIR[i]![3] * (0.3 + 0.7 * pace);
    let i = 0; while (i < AIR.length - 2 && u > AIR[i + 1]![0]) i++;
    const a = AIR[i]![0], long = AIR[i + 1]![0] - a, x = (u - a) / long, back = -2 * step * (1 - ground) / ground; // it leaves and meets the ground at the ground's own speed
    const slope = (j: number, k: number): number => j === 0 || j === AIR.length - 1 ? (k === 0 ? back : k === 1 ? (j ? -0.35 * leg : 0.55 * leg) : 0) : (key(j + 1, k) - key(j - 1, k)) / (AIR[j + 1]![0] - AIR[j - 1]![0]);
    const mix = (k: number) => { const xx = x * x, xxx = xx * x; return key(i, k) * (2 * xxx - 3 * xx + 1) + slope(i, k) * long * (xxx - 2 * xx + x) + key(i + 1, k) * (3 * xx - 2 * xxx) + slope(i + 1, k) * long * (xxx - xx); };
    foot.z = mix(0); foot.y = max(0, mix(1)); foot.tip = mix(2);
    return foot;
}

export const bent = { thigh: 0, knee: 0, foot: 0, air: 0 };
/** Thigh, knee and ankle that put the foot there. `hips` is how high the hip joint is above the ankle's lowest point. */
export function legAt(at: number, pace: number, step: number, hips: number, thigh: number, shin: number, style: Style): typeof bent {
    const f = footAt(at, pace, step, thigh + shin, style), down = hips - f.y, far = sqrt(f.z * f.z + down * down), full = (thigh + shin) * 0.985, least = (thigh + shin) * 0.42, near = 0.05, bend = 0.035,
        most = (far + full - sqrt((far - full) ** 2 + bend * bend)) / 2, // never quite straight, and gets there softly: a leg that locks looks like a twitch
       
        long = (most + least + sqrt((most - least) ** 2 + near * near)) / 2; // never folds tighter than a real knee, and gets there softly
    const top = acos(max(-1, min(1, (thigh * thigh + long * long - shin * shin) / (2 * thigh * long)))), knee = Math.PI - acos(max(-1, min(1, (thigh * thigh + shin * shin - long * long) / (2 * thigh * shin))));
    bent.thigh = -atan2(f.z, down) - top; bent.knee = knee; bent.foot = f.tip - bent.thigh - knee; bent.air = f.y;
    return bent;
}
