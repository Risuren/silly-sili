// The main menu, the lobby's panel, who you are, and the small menu during a round. It only asks: who is in, who leads and when it starts is the match's business.
import { Session } from "@purrnet/cheetah";
import type { Simulation } from "@purrnet/three";
import { NAMES, WARDROBE } from "./art/cast.js";
import { icon } from "./icons.js";
import type { Kid } from "./kid.js";
import { faceImage, lookOf, SHIRTS } from "./looks.js";
import { nameOf } from "./names.js";
import { Phase, Round } from "./round.js";
import { onPhone } from "./screen.js";
import { mute, muted, sounds } from "./sound.js";
import { findRoom, leaveList, moveOver, PROJECT_KEY } from "./online.js";
import { MOST_PLAYERS } from "./tuning.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const say = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };
const show = (el: HTMLElement, on: boolean) => { el.hidden = !on; };

export class Menu {
    /** In the game, or on the way there. Otherwise the menu shows. */
    inside = false;
    private room = "?";
    private quick = false; // start as soon as we're in the lobby
    private busy = false;
    private strangers = false; // in a Quick Play room
    private active = Date.now(); // when this player last did something
    private seated = 0; // since when we wait for a seat
    private next = 0;
    private asked = 0;
    private names = "";
    private look = -1; // which kid I like to be, 0 to 4, kept for the next time. -1: any
    private wish = -1; // chosen here in the lobby, on purpose: then it may be the same kid as somebody else
    private any = Math.floor(Math.random() * 5); // for who never chose
    private dressed = 0; // when the match was told
    private taken = "";
    private worn = -2; // what the page shows as chosen
    private readonly name = $<HTMLInputElement>("#name"); private readonly code = $<HTMLInputElement>("#code");
    private readonly note = $("#note");

    constructor(private readonly sim: Simulation, private readonly lock: () => void) {
        try { this.name.value = localStorage.getItem("name") ?? ""; this.look = Math.max(-1, Math.min(4, parseInt(localStorage.getItem("look") ?? "-1") || 0)); } catch { /* a private window: ask again next time */ }
        this.name.addEventListener("change", () => { try { localStorage.setItem("name", this.name.value); } catch { /* the same */ } });
        // What is typed here isn't for the game
        for (const box of [this.name, this.code]) for (const kind of ["keydown", "keyup"]) box.addEventListener(kind, (e) => e.stopPropagation());
        this.code.addEventListener("keydown", (e) => { if (e.key === "Enter") void this.join(); });

        this.on("#quick", () => this.online());
        if (PROJECT_KEY) say($("#quick small"), "with players online, or bots");
        for (const kind of ["pointerdown", "pointermove", "keydown", "touchstart"]) addEventListener(kind, () => { this.active = Date.now(); }, { passive: true });
        setInterval(() => this.idle(), 5000);
        this.on("#create", () => this.create());
        this.on("#withcode", () => { show($("#codebox"), true); this.code.focus(); });
        this.on("#codeback", () => show($("#codebox"), false));
        this.on("#join", () => this.join());
        this.on("#enter", () => this.enter());
        this.on("#howto", () => show($("#how"), true));
        this.on("#howback", () => show($("#how"), false));
        this.on("#go", () => this.start());
        for (const b of ["#leave", "#quit", "#quit2"]) this.on(b, () => this.leave());
        this.on("#again", () => { this.quick = true; this.lock(); });
        this.on("#gear", () => { document.exitPointerLock?.(); show($("#pause"), true); });
        this.on("#resume", () => { show($("#pause"), false); this.lock(); });
        this.on("#bots", () => { show($("#lost"), false); this.enter(); this.quick = true; this.lock(); });
        this.on("#lostok", () => show($("#lost"), false));
        this.on("#me", () => this.choose());
        for (const b of ["#pickback", "#ready"]) this.on(b, () => this.pick(false));
        this.on("#sound", () => { mute(!muted()); this.soundButton(); });
        this.soundButton();
        $("#people").addEventListener("click", (e) => { if ((e.target as HTMLElement).closest(".me")) this.choose(); });
        NAMES.forEach((name, base) => {
            const b = document.createElement("button"), label = document.createElement("b");
            b.type = "button";
            label.textContent = name;
            b.append(label);
            b.addEventListener("click", () => { b.blur(); this.wear(base); });
            $("#pick .kids").append(b);
        });
        this.showLook();
        // A touch beside a sign closes it
        for (const box of document.querySelectorAll<HTMLElement>("#how, #codebox, #pause")) box.addEventListener("click", (e) => { if (e.target === box) show(box, false); });
        for (const [name, turn] of [["#fill", this.turnBots], ["#tayas", this.turnTayas]] as const) {
            this.on(`${name} .less`, () => turn(-1));
            this.on(`${name} .more`, () => turn(1));
        }
        addEventListener("keydown", (e) => {
            if (!this.picking) return;
            const step = e.code === "ArrowRight" || e.code === "KeyD" ? 1 : e.code === "ArrowLeft" || e.code === "KeyA" ? -1 : 0;
            if (step) { e.preventDefault(); this.wear(this.chosen < 0 ? 2 : (this.chosen + step + 5) % 5); }
            else if (e.code === "Escape" || (e.code === "Enter" && !(e.target as HTMLElement).closest?.("button"))) { e.stopImmediatePropagation(); this.pick(false); }
        });
        addEventListener("keydown", (e) => { if (e.code === "Enter" && !e.repeat && !this.picking && this.inside && Round.phase === Phase.Lobby) this.start(); });
        $("#lobby .invite").append($("#invite")); // invite.ts made it
        // What it says is long, with the whole address in it: here is the short version, with room for it
        const invited = $("#invite output");
        new MutationObserver(() => this.invited(invited.textContent ?? "")).observe(invited, { childList: true, characterData: true, subtree: true });
        Session.onDisconnected(({ message }) => {
            // Pressing Invite or Create moves us to a new room: that isn't the end of it
            if (this.busy) return;
            leaveList();
            if (this.inside && message) { say($("#lost p"), `${message} You can still play with bots.`); show($("#lost"), true); }
            this.inside = this.quick = this.strangers = false;
            document.exitPointerLock?.();
        });
    }

    private invited(text: string): void {
        const copied = text.startsWith("Link copied"), local = text.includes("this computer only");
        say($("#invited"), copied ? `Link copied! ${local ? "It works on this computer only." : "Paste it in a chat with your friends."}` : text.replace(/ It works on this computer only.*/, ""));
        show($("#invited"), !!text);
    }

    private on(button: string, act: () => unknown): void {
        $(button).addEventListener("click", (e) => { (e.currentTarget as HTMLElement).blur(); void act(); });
    }

    private tell(text: string): void { say(this.note, text); show(this.note, !!text); }
    private soundButton(): void { $("#sound").innerHTML = icon(muted() ? "quiet" : "sound", 34); }

    // ---- Who you are
    /** The kids stand in front of the store to choose from. */
    picking = false;
    private pick(on: boolean): void { this.picking = on; this.taken = "?"; show($("#pick"), on); document.body.classList.toggle("picking", on); }
    private choose(): void { document.exitPointerLock?.(); this.pick(true); }
    private inLobby = (): boolean => this.inside && Round.phase === Phase.Lobby;
    /** The kid I am now, or will be. In a lobby the match may have given me another one than I like best. */
    get chosen(): number {
        if (!this.inLobby()) return this.look;
        const given = this.mine()?.look ?? -1;
        return this.wish >= 0 ? this.wish : given >= 0 ? given : this.look;
    }
    /** Which of the two sets of clothes I get. */
    get clothes(): number {
        const mine = this.inLobby() ? this.mine() : undefined, look = mine && lookOf(mine);
        return look && look.base === this.chosen ? look.set : 0;
    }
    private wear(base: number): void {
        if (base !== this.chosen) sounds.tap();
        this.look = base;
        if (this.inLobby()) this.wish = base;
        this.dressed = 0;
        try { localStorage.setItem("look", String(base)); } catch { /* a private window */ }
        this.showLook();
    }
    private showLook(): void {
        const now = this.chosen;
        if (now === this.worn) return;
        this.worn = now;
        say($("#me b"), now >= 0 ? NAMES[now]! : "Any kid");
        if (now >= 0) $("#me .photo").replaceChildren(faceImage(now)); else $("#me .photo").innerHTML = icon("tropa", 48);
        document.querySelectorAll("#pick .kids button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === now)));
    }
    /** Tells the match who I am: once when I come in, and again when I choose. */
    private dress(now: number, mine: Kid): boolean {
        if (this.wish >= 0 && mine.look === this.wish) this.wish = -1;
        if (now <= this.dressed || (mine.look >= 0 && this.wish < 0)) return false;
        this.dressed = now + 700;
        mine.dress(this.wish >= 0 ? this.wish : this.look >= 0 ? this.look : this.any, this.wish >= 0);
        return true;
    }
    /** Two of the same kid, or another kid than you like: nobody should have to wonder why. */
    private twins(people: Kid[], mine: Kid | undefined): string {
        const names = (all: Kid[]) => all.map((k) => k === mine ? "you" : nameOf(k)).sort((a, b) => Number(b === "you") - Number(a === "you")).join(" and ").replace(/^you/, "You");
        const same = NAMES.map((_, base) => people.filter((k) => k.look === base)).filter((all) => all.length > 1).sort((a, b) => Number(b.includes(mine!)) - Number(a.includes(mine!)))[0];
        if (same) {
            const who = mine && same.includes(mine) ? mine : same[0]!, { base, set } = lookOf(who);
            return `${names(same)} are ${same.length > 2 ? "all" : "both"} ${NAMES[base]}. ${who === mine ? "You have" : `${nameOf(who)} has`} the ${SHIRTS[base]![set]} shirt.`;
        }
        const liked = mine && this.wish < 0 && mine.look >= 0 && this.look >= 0 && mine.look !== this.look && people.find((k) => k !== mine && k.look === this.look);
        return liked ? `${nameOf(liked)} is already ${NAMES[this.look]}, so you are ${NAMES[mine.look]} now. Tap “change” to choose.` : "";
    }
    /** Who else chose which kid, while the sign is open in a lobby. */
    private showTaken(others: Kid[]): void {
        const now = others.filter((k) => k.look >= 0).map((k) => `${k.look}${nameOf(k)}`).join("\n");
        if (now === this.taken) return;
        this.taken = now;
        document.querySelectorAll("#pick .kids button").forEach((b, i) => {
            b.querySelector("em")?.remove();
            const who = others.filter((k) => k.look === i).map(nameOf).join(", ");
            if (who) { const tag = document.createElement("em"); tag.textContent = who; b.append(tag); }
        });
        this.worn = -2;
    }

    // ---- What the leader sets: how many bots, and how many Tayas
    private playing = (): number => this.kids.filter((k) => k.playing).length;
    private people = (): number => this.kids.filter((k) => !k.bot).length;
    /** The numbers bots can fill up to, with these people here. 0: no bots. */
    private fills(): number[] {
        const from = Math.max(2, this.people() + 1);
        return [0, ...Array.from({ length: Math.max(0, MOST_PLAYERS + 1 - from) }, (_, i) => from + i)];
    }
    private filled = (): number => Round.fillTo > this.people() ? Round.fillTo : 0;
    private turnBots = (by: number): void => {
        const all = this.fills(), to = all[all.indexOf(this.filled()) + by];
        if (to !== undefined) this.mine()?.bots(to);
    };
    private turnTayas = (by: number): void => {
        const total = this.playing(), to = Math.max(Round.fewest(total), Math.min(Round.most(total), Round.tayasFor(total) + by));
        this.mine()?.tayas(to === Round.advised(total) ? 0 : to); // the best number stays the best when more people come
    };
    private dials(leads: boolean): void {
        const total = this.playing(), all = this.fills(), to = this.filled(), tayas = Round.tayasFor(total), best = Round.advised(total), odd = tayas !== best;
        const dial = (name: string, value: string, less: boolean, more: boolean) => {
            say($(`${name} output`), value);
            $(name).classList.toggle("fixed", !leads);
            $<HTMLButtonElement>(`${name} .less`).disabled = !less;
            $<HTMLButtonElement>(`${name} .more`).disabled = !more;
        };
        dial("#fill", to ? String(to) : "No bots", to > 0, to !== all[all.length - 1]);
        $("#fill output").classList.toggle("off", !to);
        dial("#tayas", String(tayas), tayas > Round.fewest(total), tayas < Round.most(total));
        $("#tayas").classList.toggle("odd", odd);
        say($("#tayas small"), odd ? `Best for ${total}: ${best}` : "Recommended");
    }

    private mine = (): Kid | undefined => this.kids.find((k) => k.isOwner);
    private kids: Kid[] = [];

    private enter(): void {
        this.inside = true;
        this.asked = 0;
        this.tell("");
        this.pick(false);
        this.wish = -1;
        for (const box of ["#codebox", "#how", "#lost", "#pause"]) show($(box), false);
    }

    /** Quick Play: a room with other people, or else bots at once. */
    private async online(): Promise<void> {
        if (this.busy) return;
        this.lock(); // only part of a click may do this
        if (PROJECT_KEY) {
            this.busy = true;
            this.tell("Looking for players...");
            const found = await findRoom();
            this.busy = false;
            this.active = Date.now();
            this.strangers = found;
            if (!found) this.alone();
        }
        this.enter();
        this.quick = !this.strangers;
    }

    /** Someone who went away mustn't spoil a round with strangers. */
    private idle(): void {
        if (!this.strangers || !this.inside || this.busy) return;
        if (Date.now() - this.active > 75000) { this.leave(); this.tell("You were away, so you left the match."); return; }
        // Alone in a new room: is there an older one with somebody in it?
        if (Round.phase !== Phase.Lobby || Round.called || this.people() !== 1 || this.sim.status.state !== "connected") return;
        this.busy = true;
        void moveOver().then((moved) => {
            this.busy = false;
            if (moved) this.enter();
            else if (this.sim.status.state === "offline") { this.strangers = false; this.alone(); this.enter(); this.quick = true; }
        });
    }

    private async create(): Promise<void> {
        if (this.busy) return;
        this.busy = true;
        this.tell("Making a lobby...");
        const result = await Session.open();
        this.busy = false;
        if (result.ok) this.enter();
        else { this.tell(result.message || "The lobby could not be made. Try again."); this.alone(); }
    }

    private async join(): Promise<void> {
        const code = this.code.value.trim().toUpperCase();
        if (this.busy) return;
        if (!code) { this.tell("Type your friend's code first."); return; }
        this.busy = true;
        this.tell("Joining...");
        const result = await Session.join(code);
        this.busy = false;
        if (result.ok) this.enter();
        else { this.tell(result.message || "Could not join that lobby."); this.alone(); }
    }

    /** With no match left, there'd be nothing behind the menu. */
    private alone(): void { if (this.sim.status.state === "offline") Session.start(); }

    private leave(): void {
        const room = this.sim.status.room;
        this.inside = this.quick = this.strangers = false;
        leaveList();
        document.exitPointerLock?.();
        if (location.search.includes("join=")) history.replaceState(null, "", location.pathname);
        if (room) { Session.leave(); this.alone(); }
        else this.mine()?.quit();
        this.tell("");
    }

    private leads(me: Kid | undefined): boolean { return !!me && !me.bot && Round.leader === me.seat; }

    private start(): void {
        const me = this.mine();
        if (!this.leads(me)) return;
        me!.go();
        this.lock();
    }

    /** Every frame. Says who "me" is: nobody, while the menu is open. */
    update(now: number, kids: Kid[]): Kid | undefined {
        this.kids = kids;
        const mine = this.mine(), connected = this.sim.status.state === "connected";
        const me = this.inside && mine && !mine.bot ? mine : undefined;
        if (this.inside && connected && mine && now > this.asked) {
            // Asked again if nothing came of it, but not every frame
            if (mine.bot) { this.asked = now + 700; mine.enter(this.name.value); }
            else if (Round.phase === Phase.Lobby && this.dress(now, mine)) { /* told */ }
            else if (this.strangers && !Round.strangers && Round.phase === Phase.Lobby && this.leads(mine)) { this.asked = now + 700; mine.strangers(); }
            else if (this.quick && Round.phase === Phase.Lobby && this.leads(mine)) { this.asked = now + 700; mine.go(); }
        }
        if (Round.phase === Phase.Chant || (me && Round.phase === Phase.Play)) this.quick = false;
        const at = !me ? "menu" : Round.phase === Phase.Lobby ? (this.quick || Round.called ? "wait" : "lobby") : Round.phase === Phase.Chant ? "chant" : "play";
        if (document.body.dataset.at !== at) {
            document.body.dataset.at = at;
            if (at === "lobby" || at === "menu") document.exitPointerLock?.(); // the mouse is needed for the buttons
            if (at !== "play") show($("#pause"), false);
            if (this.picking && at !== "menu" && at !== "lobby") this.pick(false);
        }
        // Every seat is taken: the match has no kid for us
        if (!this.inside || !connected || !this.sim.status.room || mine) this.seated = now;
        else if (now - this.seated > 5000 && !this.busy) { this.leave(); this.tell(`That lobby is full. ${MOST_PLAYERS} can play.`); }
        if (now < this.next) return me;
        this.next = now + 150;

        // The menu. Opened from a friend's link, there's only one thing to do.
        const room = this.sim.status.room, guest = !!room || !connected;
        show($("#choices"), !guest && !this.inside);
        show($("#guest"), guest && !this.busy && !this.inside);
        say($("#enter span"), room && connected ? "JOIN THE LOBBY" : "Joining...");
        $<HTMLButtonElement>("#enter").disabled = !(room && connected);
        for (const b of ["#quick", "#create", "#join"]) $<HTMLButtonElement>(b).disabled = this.busy;

        // The lobby
        const there = kids.filter((k) => k.playing), leads = this.leads(me);
        const persons = at === "lobby" ? there.filter((k) => !k.bot) : [], note = this.twins(persons, mine);
        const boss = kids.find((k) => k.seat === Round.leader);
        const shirt = (k: Kid) => !k.bot && persons.some((other) => other !== k && other.look === k.look) ? WARDROBE[lookOf(k).base]![lookOf(k).set]!.colors[2]! : "";
        const order = (k: Kid) => k === mine ? 0 : k.bot ? 2 : 1; // you, people, bots
        const names = [...there].sort((a, b) => order(a) - order(b)).map((k) => `${lookOf(k).base}|${shirt(k)}|${k.bot ? "bot" : k === mine ? "you" : k.seat === Round.leader ? "leader" : ""}|${nameOf(k)}`).join("\n");
        if (this.picking) {
            const others = persons.filter((k) => k !== mine), same = others.filter((k) => k.look === this.chosen);
            this.showTaken(others);
            say($("#pick p"), same.length ? `${same.map(nameOf).join(" and ")} ${same.length > 1 ? "are" : "is"} ${NAMES[this.chosen]} too. You get the ${SHIRTS[this.chosen]![this.clothes]} shirt.` : onPhone ? "Tap the kid you want to be" : "Click the kid you want to be");
            $("#pick p").classList.toggle("same", same.length > 0);
        }
        this.showLook();
        say($("#twins"), note);
        show($("#twins"), !!note);
        if (names !== this.names) {
            this.names = names;
            $("#people").replaceChildren(...names.split("\n").filter(Boolean).map((line) => {
                const [base, color, tag, ...rest] = line.split("|"), el = document.createElement("li"), name = document.createElement("b");
                name.textContent = rest.join("|");
                el.append(faceImage(Number(base)), name);
                if (color) { const dot = document.createElement("u"); dot.style.background = color; name.before(dot); } // the shirt, where two are the same kid
                if (tag === "you") { el.className = "me"; const small = document.createElement("small"); small.textContent = "change"; el.append(small); }
                else if (tag) el.insertAdjacentHTML("beforeend", icon(tag, 25));
                return el;
            }));
        }
        if (this.room !== (room ?? "")) {
            this.room = room ?? "";
            if (!room || !$("#invited").textContent!.startsWith("Opening")) show($("#invited"), false); // it was about another lobby
            const label = document.createElement(room ? "small" : "span"), code = document.createElement("b");
            label.textContent = room ? "Lobby code" : "Playing alone. Invite makes a lobby for friends.";
            code.textContent = this.room;
            $("#roomcode").replaceChildren(label, code);
        }
        say($("#howmany"), `${there.length} playing`);
        if (at === "lobby") this.dials(leads && !Round.strangers);
        show($("#lobby .dials"), !Round.strangers);
        const go = $<HTMLButtonElement>("#go");
        go.disabled = Round.strangers || !leads || there.length < 2;
        go.classList.toggle("wait", go.disabled);
        say($("#go span"), Round.strangers ? `Starts in ${Math.ceil(Round.wait)}` : !leads ? `Waiting for ${boss ? nameOf(boss) : "the leader"}` : there.length < 2 ? "Needs 2 players" : onPhone ? "START" : "START (Enter)");
        return me;
    }
}
