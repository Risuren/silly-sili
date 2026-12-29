// The Taya's second button, and the choice of what it does: on the role card and while the Taya counts.
import { icon, setIcon } from "./icons.js";
import { Mode, Power, Role, type Kid } from "./kid.js";
import { Phase, Round } from "./round.js";
import { onPhone } from "./screen.js";
import { AMOY_WAIT, HAGIS_WAIT, HEAD_START, ROUND_TIME } from "./tuning.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const say = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };
export const POWERS = [
    { pic: "hagis", name: "HAGIS", what: "Throw chili powder. A hit counts as a first touch, or slows down who was touched already" },
    { pic: "amoy", name: "AMOY", what: "Stop and sniff: see everybody near, through walls" },
] as const;

export class Powers {
    private readonly box = $("#powers"); private readonly button = $("#power");
    private readonly text = $("#power b"); private readonly pic = $("#power i");
    private readonly cards: HTMLButtonElement[];
    private want: number = Power.Hagis; // what this player likes, remembered
    private asked = 0;

    constructor() {
        try { if (localStorage.getItem("anghang.power") === "1") this.want = Power.Amoy; } catch { /* a private window */ }
        this.cards = POWERS.map((p, i) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "board";
            b.innerHTML = `${onPhone ? "" : `<kbd>${i + 1}</kbd>`}<i>${icon(p.pic, 38)}</i><span>${p.name}<small>${p.what}</small></span>`;
            b.addEventListener("click", () => { b.blur(); this.pick(i); });
            this.box.querySelector("div")!.append(b);
            return b;
        });
        addEventListener("keydown", (e) => { if (!this.box.hidden && (e.code === "Digit1" || e.code === "Digit2")) this.pick(e.code === "Digit1" ? 0 : 1); });
    }

    private pick(power: number): void {
        this.want = power;
        this.asked = 0;
        try { localStorage.setItem("anghang.power", String(power)); } catch { /* the same */ }
    }

    /** Every frame. */
    update(now: number, me: Kid | undefined): void {
        const taya = !!me && me.role === Role.Taya, playing = Round.phase === Phase.Play;
        const counting = taya && playing && me.stun > 0 && Round.clock > ROUND_TIME - HEAD_START;
        const choosing = taya && (Round.phase === Phase.Chant || counting);
        this.box.hidden = !choosing;
        // Told ahead of time, so that nobody has to choose. Asked again if it got lost on the way
        if (me && me.power !== this.want && now > this.asked && (choosing || Round.phase === Phase.Lobby)) { this.asked = now + 600; me.choosePower(this.want); }
        if (choosing) this.cards.forEach((b, i) => b.setAttribute("aria-pressed", String(i === this.want)));

        const on = taya && playing && !counting && me.mode === Mode.Free;
        this.button.hidden = !on;
        if (!on) return;
        const p = POWERS[me.power]!, going = me.wind > 0 || me.sniff > 0, waits = Math.ceil(me.castWait), all = me.power === Power.Hagis ? HAGIS_WAIT : AMOY_WAIT;
        setIcon(this.pic, p.pic, 34);
        say(this.text, waits > 0 ? String(waits) : going ? "..." : p.name);
        this.button.classList.toggle("waiting", waits > 0 || going || me.stun > 0 || me.rest > 0);
        this.button.classList.toggle("number", waits > 0);
        this.button.style.setProperty("--left", `${Math.round(Math.min(1, me.castWait / all) * 100)}%`);
    }
}
