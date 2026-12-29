// The way for the yellow arrow: round the houses, not through them. Uses the points the match worked out for the bots.
import { Fall, Street, type Block, type Crate } from "./street.js";
import { LINK_REACH } from "./tuning.js";

type Spot = { x: number; z: number };
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export class Way {
    private next = 0;
    private last: Spot | null = null;
    private from: Spot | null = null;

    /** The next corner on the way from `me` to `goal`. Looks again five times a second. */
    toward(now: number, me: Spot | null, goal: Spot | null, blocks: Block[], crates: Crate[]): Spot | null {
        if (!me || !goal) return this.last = null;
        if (this.last && now < this.next && this.from === goal) return this.last;
        this.next = now + 200;
        this.from = goal;
        return this.last = this.find(me, goal, blocks, crates);
    }

    private find(me: Spot, goal: Spot, blocks: Block[], crates: Crate[]): Spot {
        const boxes = blocks.filter((b) => !b.jump && !b.soft).map((b) => [b.position.x, b.position.z, b.halfX, b.halfZ]);
        for (const c of crates) if (c.state === Fall.Up) boxes.push([c.position.x, c.position.z, 0.5, 0.5]);
        const clear = (a: Spot, b: Spot, wide: number) => !boxes.some(([x, z, halfX, halfZ]) => {
            let start = 0, end = 1;
            for (const [p, q, middle, half] of [[a.x, b.x, x!, halfX! + wide], [a.z, b.z, z!, halfZ! + wide]] as const) {
                const d = q - p;
                if (Math.abs(d) < 1e-4) { if (Math.abs(p - middle) >= half) return false; continue; }
                const one = (middle - half - p) / d, two = (middle + half - p) / d;
                start = Math.max(start, Math.min(one, two));
                end = Math.min(end, Math.max(one, two));
            }
            return start < end;
        });
        if (clear(me, goal, 0.3)) return goal;
        const n = Street.pointX.length, points = Array.from({ length: n }, (_, i) => ({ x: Street.pointX[i]!, z: Street.pointZ[i]! }));
        const near = Street.near, at = Street.nearAt;
        if (at.length <= n) return goal; // a new street: its ways aren't worked out yet
        // From the goal over the points, the same way the bots do it
        const left = points.map((p) => far(p, goal) < LINK_REACH && clear(p, goal, 0.4) ? far(p, goal) : Infinity), open = new Set(points.keys());
        while (open.size) {
            let here = -1;
            for (const i of open) if (here < 0 || left[i]! < left[here]!) here = i;
            if (left[here] === Infinity) break;
            open.delete(here);
            for (let k = at[here]!; k < at[here + 1]!; k++) {
                const b = near[k]! % 1024;
                left[b] = Math.min(left[b]!, left[here]! + 0.4 + far(points[here]!, points[b]!));
            }
        }
        // A corner you're already standing on doesn't help: look past it
        const all = points.map((p, i) => ({ p, away: far(me, p) + left[i]! })).filter(({ p, away }) => away < Infinity && far(me, p) >= 1.2).sort((a, b) => a.away - b.away);
        return all.find(({ p }) => clear(me, p, 0.3))?.p ?? goal;
    }
}
