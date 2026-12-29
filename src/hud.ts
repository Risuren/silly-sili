// Words and markers on top of the street: errands left, what you carry, what the button does, and where to go.
import * as THREE from "three";
import type { Simulation } from "@purrnet/three";
import { Can, Hold, Kid, Mode, Role } from "./kid.js";
import { GOODS, icon, pieces, setIcon } from "./icons.js";
import { faceImage, lookOf } from "./looks.js";
import { Phase, Round } from "./round.js";
import { boxOf, onPhone, page, testing } from "./screen.js";
import { nameOf, TEAM } from "./names.js";
import { heartbeat } from "./sound.js";
import { Job, Noise, Stage, Street, type Errand } from "./street.js";
import { Tricks } from "./tricks.js";
import { BREATH, BREATH_BACK, BURN_TIME, CRAWL_REACH, CRAWL_TIME, FAN_BEAT, FAN_MOST, GIGIL_ONE, GIGIL_TWO, HEAD_START, MESS_TIME, ROUND_TIME, STING_TIME, TAGS_TO_TURN, WATER_REACH } from "./tuning.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const say = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };
/** The same, with *these words* in the color that matters. Only for our own texts, never for a player's name. */
const paint = (el: HTMLElement, text: string) => { if (el.dataset.now === text) return; el.dataset.now = text; el.innerHTML = text.replace(/\*(.+?)\*/g, "<em>$1</em>"); };
const low = (text: string) => text.toLowerCase().replace("bbq", "BBQ");

export const JOB_NAME = ["PUMP WATER", "HANG LAUNDRY", "BUY SUKA", "CATCH CHICKEN", "GRILL BBQ", "SWEEP LEAVES", "WASH DISHES", "SEND LOAD", "FIX WIRES", "GET SLIPPER"];
const BUTTON = ["", "", "", "", "TAKE ICE", "THROW ICE", "KNOCK DOWN", "GRAB!", "PICK UP", "FAN!", "DASH", "", "TAKE ONE OVER", "HIDE", "CHECK DRUM", "GULUHIN", "TAKE SLIPPER", "BANG!", "CLOSE HOLE"];
/** What to do at this errand now: it changes when the thing has been brought. */
export const jobName = (e: Errand) => e.stage === Stage.Last ? (e.job === Job.Igib ? "FILL DRUM" : e.job === Job.Ihaw ? "FAN GRILL" : "CLOSE COOP") : e.job === Job.Ihaw && e.stage === Stage.Work ? "BUY CHARCOAL" : fullName(e);
const fullName = (e: Errand) => e.job === Job.Suka ? `BUY ${GOODS[e.goods]!.toUpperCase()}` : JOB_NAME[e.job]!;
const WHERE = ["Go to the *water pump*", "Go to the *clothesline*", "Go to the store and buy *suka*", "Go and *catch the chicken*", "Go to the store and buy *charcoal*", "Go and *sweep the leaves*", "Go and *wash the dishes*", "Go to the *load sign*", "Go to the *electric post*", "Get the *slipper* off the roof"];
const HOLDING = ["", "Ice tubig", "Suka", "Chicken", "Water", "Charcoal", "Slipper"];
const PRESS = onPhone ? "Tap the button" : "Press SPACE";
// Pictures, by number: what the button does, the errands, and what is carried
const CAN_ICON = ["", "", "", "", "ice", "throw", "knock", "grab", "pick", "call", "dash", "", "share", "drum", "eye", "chili", "tsinelas", "gate", "lock"];
const JOB_ICON = ["igib", "sampay", "suka", "manok", "ihaw", "walis", "hugas", "load", "kuryente", "tsinelas"];
export const jobIcon = (e: Errand) => e.job === Job.Ihaw && e.stage !== Stage.Last && e.stage !== Stage.Done ? "uling" : e.job === Job.Suka ? GOODS[e.goods]! : JOB_ICON[e.job]!;
const HOLD_ICON = ["", "ice", "suka", "manok", "igib", "uling", "tsinelas"];

export class Hud {
    private readonly clock = $("#clock"); private readonly goal = $("#goal"); private readonly pips = $("#pips");
    private readonly banner = $("#banner"); private readonly status = $("#status"); private readonly statusText = $("#status b");
    private readonly statusIcon = $("#status i");
    private readonly act = $("#act"); private readonly carry = $("#carry"); private readonly result = $("#result");
    private readonly lips = $("#lips"); private readonly pals = $("#pals"); private readonly burnBar = $("#burn s"); private readonly burnBox = $("#burn");
    private ended = -1; private palsNow = ""; private strip = "";
    private readonly actText = $("#act b"); private readonly actIcon = $("#act i"); private readonly list = $("#list"); private readonly count = $("#count");
    private readonly rows = Array.from({ length: 8 }, () => { const el = document.createElement("div"); el.innerHTML = `<i></i><span></span><i class="tick">${icon("check", 16)}</i>`; $("#list").append(el); return el; });
    private readonly side = $("#side"); private readonly gigil = $("#gigil"); private readonly breath = $("#breath"); private readonly beat = $("#beat em");
    private readonly marks = Array.from({ length: 14 }, () => { const el = document.createElement("div"); el.className = "mark"; el.innerHTML = "<i></i><b></b>"; $("#marks").append(el); return el; });
    private readonly corner = $("#corner"); private box = { right: 0, bottom: 0, until: 0 };
    private used = 0;
    private readonly taken: [number, number, number][] = [];
    private readonly spot = new THREE.Vector3();
    private readonly head = new THREE.Vector3();
    private bannerUntil = 0;
    private safe: ReadonlySet<number> = new Set(); // who the song has counted out

    constructor(private readonly sim: Simulation, private readonly camera: THREE.PerspectiveCamera, private readonly canvas: HTMLCanvasElement) {}

    /** Big words for a moment. */
    shout(text: string, now: number, seconds = 2.6): void {
        say(this.banner, text);
        this.banner.className = `${text.length > 14 ? "long" : ""}${/NAPASO|ANGHANG|NAPAGOD/.test(text) ? " hot" : ""}`;
        this.bannerUntil = now + seconds * 1000;
    }

    show(now: number, me: Kid | undefined, kids: Kid[], errands: Errand[], noises: Noise[], safe: ReadonlySet<number>): void {
        this.safe = safe;
        const playing = Round.phase === Phase.Play, open = Round.uwi();
        const hunter = !!me && me.role !== Role.Kid, seconds = Math.max(0, Math.ceil(Round.clock));
        say(this.clock, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
        this.clock.classList.toggle("hot", playing && (open || seconds <= 60));
        const strip = `${Math.min(Round.done, Round.needed)}/${Round.needed}`;
        if (strip !== this.strip) { this.strip = strip; this.pips.innerHTML = pieces(Round.done, Round.needed); }
        const left = Math.max(0, Round.needed - Round.done);
        say(this.goal, open ? `${Round.home} of ${Round.homeNeeded} home` : hunter ? `${left} to go` : `${Round.done} of ${Round.needed}`);
        this.showPals(me, kids, hunter);

        this.banner.classList.toggle("on", now < this.bannerUntil && playing && !me?.busy);
        const over = !!me && (Round.phase === Phase.KidsWin || Round.phase === Phase.TayaWins), body = document.body.classList;
        body.toggle("shout", this.banner.classList.contains("on"));
        body.toggle("over", over);
        body.toggle("open", open);
        body.toggle("hunter", hunter);
        body.toggle("busy", !!me?.busy && playing);
        body.toggle("burning", playing && me?.mode === Mode.Burning && me.role === Role.Kid);
        this.result.classList.toggle("on", over);
        if (over) this.showEnd(me, kids, hunter);
        else this.ended = -1;

        // A long chase: the bar fills up to the first and the second push
        const chase = me && playing && me.role === Role.Taya ? me.chase : 0;
        this.gigil.style.display = chase > 5 ? "flex" : "none";
        if (chase > 5) { this.gigil.classList.toggle("hot", chase >= GIGIL_ONE); $("#gigil s").style.width = `${Math.round(Math.min(1, chase / GIGIL_TWO) * 100)}%`; }

        // Two marks for the quick jumps left: only while one is missing
        const winded = !!me && playing && me.role === Role.Kid && me.mode === Mode.Free && me.breath < BREATH;
        this.breath.style.display = winded ? "flex" : "none";
        if (winded) {
            this.breath.classList.toggle("hot", me.breath === 0);
            say($("#breath b"), me.breath ? "Quick jumps" : "Napagod! Slow jumps");
            this.breath.querySelectorAll<HTMLElement>("s").forEach((s, i) => s.style.width = `${i < me.breath ? 100 : i === me.breath ? Math.round(me.calm / BREATH_BACK * 100) : 0}%`);
        }

        const once = !!me && me.role === Role.Kid && me.tags > 0; // caught before: water doesn't help any more
        const stings = !!me && playing && (me.sting > 0 || once) && me.mode === Mode.Free;
        this.lips.style.display = stings ? "flex" : "none";
        if (stings) say($("#lips b"), once ? me.tags >= TAGS_TO_TURN - 1 ? "Last life! 1 touch" : "1 touch catches you" : `Burnt lips ${Math.ceil(me.sting)}`);
        this.showStatus(me, kids, errands, playing, open);
        this.showList(me, errands, playing && !open && !hunter);
        const counting = !!me && me.role === Role.Taya && playing && me.stun > 0 && Round.clock > ROUND_TIME - HEAD_START - 0.2;
        this.count.style.display = counting ? "grid" : "none";
        if (counting) say($("#count b"), String(Math.ceil(me.stun)));
        this.showMarks(me, kids, errands, noises, playing, open, hunter);

        const job = errands.find((e) => e.id === me?.job) ?? errands[0]!;
        const can: number = me && playing ? me.can : Can.Nothing;
        say(this.actText, me?.busy || me?.bangs ? "STOP" : can === Can.Throw && me?.hold === Hold.Slipper ? me.target >= 0 ? "THROW NOW!" : "TOO FAR" : can === Can.Work ? jobName(job) : me?.hidden ? "CLIMB OUT" : BUTTON[can] || "");
        setIcon(this.actIcon, me?.busy || me?.bangs ? "stop" : can === Can.Throw && me?.hold === Hold.Slipper ? "tsinelas" : can === Can.Work ? jobIcon(job) : CAN_ICON[can] || "", 58);
        this.act.classList.toggle("none", can === Can.Nothing && !me?.busy);
        this.act.classList.toggle("water", can === Can.Take || can === Can.Throw);
        this.act.classList.toggle("work", can === Can.Work || can === Can.Share || can === Can.Grab || can === Can.Pick || can === Can.Call || can === Can.Hide || can === Can.Slipper || can === Can.Bang);
        this.act.classList.toggle("waiting", !me || !me.busy && (can === Can.Nothing || me.wait > 0 || me.stun > 0 || (can === Can.Throw && me.hold === Hold.Slipper && me.target < 0)));
        this.act.classList.toggle("now", !!me && can === Can.Throw && me.target >= 0);
        const holding = me && playing ? me.hold === Hold.Suka ? GOODS[me.goods]!.replace(/^./, (a) => a.toUpperCase()) : HOLDING[me.hold]! : "";
        this.carry.style.display = holding ? "flex" : "none";
        say($("#carry b"), holding);
        setIcon($("#carry i"), me ? me.hold === Hold.Suka ? GOODS[me.goods]! : HOLD_ICON[me.hold]! : "");
        this.side.hidden = !testing || !!this.sim.status.room;
        say($("#side span"), (hunter ? `Play as ${TEAM}` : "Play as the Taya") + (onPhone || this.sim.status.room ? "" : " (T)"));

        // A heartbeat when the Taya is close
        let danger = 0;
        const at = me && this.sim.modelOf(me)?.position;
        if (at && playing && !hunter && me.mode === Mode.Free) for (const k of kids) {
            const them = k.role === Role.Kid ? null : this.sim.modelOf(k)?.position;
            if (them) danger = Math.max(danger, 1 - (them.distanceTo(at) - 2) / 10);
        }
        heartbeat(Math.min(1, danger));
        document.body.style.setProperty("--danger", String(Math.min(1, Math.max(0, danger)).toFixed(2)));
    }

    /** How it ended: built once, when it ends. */
    private showEnd(me: Kid | undefined, kids: Kid[], hunter: boolean): void {
        const seconds = Math.max(0, Math.ceil(Round.clock)), leads = !!me && Round.leader === me.seat;
        say($("#again em"), leads ? "AGAIN" : "NEXT ROUND");
        say($("#again small"), leads ? `or wait for the lobby: ${seconds}` : `the lobby opens in ${seconds}`);
        if (this.ended === Round.number) return;
        this.ended = Round.number;
        const kidsWin = Round.phase === Phase.KidsWin, home = !hunter && me?.mode === Mode.Home, mine = !me?.playing ? "You're in for the next round" : hunter ? (kidsWin ? "They got away from you" : me.role === Role.Minion ? "You ended up on the Taya's side" : "You're the terror of the street") : home ? "You got home!" : "You didn't get home";
        say($("#result h1"), kidsWin ? `${TEAM.toUpperCase()} WINS!` : "TAYA WINS!");
        this.result.classList.toggle("lost", !kidsWin);
        say($("#result .mine span"), mine);
        setIcon($("#result .mine i"), hunter ? "taya" : home ? "home" : me?.playing ? "chili" : "clock", 26);
        const there = kids.filter((k) => k.playing), row = $("#result .ends");
        row.className = `ends${there.length > 6 ? " many" : ""}`;
        row.replaceChildren(...there.sort((a, b) => a.role - b.role || a.seat - b.seat).map((k) => {
            const how = k.role === Role.Taya ? "taya" : k.role === Role.Kid && k.mode === Mode.Home ? "home" : "caught", el = document.createElement("div"), name = document.createElement("b");
            el.className = how;
            name.textContent = k === me ? "You" : nameOf(k);
            el.append(faceImage(lookOf(k).base));
            el.insertAdjacentHTML("beforeend", icon(how === "caught" ? "chili" : how, 28));
            el.append(name);
            return el;
        }));
        $("#result .chips").innerHTML = [["star", `${Round.done} errands`], ["chili", `${Round.tagged} caught`], ["help", `${Round.saved} saved`]].map(([name, text]) => `<span class="chip">${icon(name!, 20)}${text}</span>`).join("");
    }

    /** Your friends' faces: who burns, who is home. The Taya sees only how many are left. */
    private showPals(me: Kid | undefined, kids: Kid[], hunter: boolean): void {
        const all = kids.filter((k) => k.playing && k.role !== Role.Taya && k !== me), out = (k: Kid) => k.role !== Role.Kid || k.mode === Mode.Home;
        const now = hunter ? `T${all.length},${all.filter((k) => !out(k)).length}` : all.map((k) => `${k.seat}.${lookOf(k).base}.${k.role}.${k.mode === Mode.Burning ? "b" : k.mode === Mode.Home ? "h" : ""}`).join();
        if (now === this.palsNow) return;
        this.palsNow = now;
        this.pals.className = !hunter && all.length > 4 ? "many" : "";
        if (hunter) {
            const left = all.filter((k) => !out(k)).length;
            this.pals.innerHTML = (all.length > 5 ? `<i class="slip">${icon("tsinelas", 27)}</i>` : all.map((_, i) => `<i class="slip${i < left ? "" : " gone"}">${icon("tsinelas", 27)}</i>`).join("")) + `<b>${left} left</b>`;
            return;
        }
        this.pals.replaceChildren(...all.map((k) => {
            const el = document.createElement("div"), burns = k.role === Role.Kid && k.mode === Mode.Burning;
            el.className = `pal${burns ? " hot" : out(k) ? " away" : ""}`;
            el.append(faceImage(lookOf(k).base));
            if (burns || out(k)) el.insertAdjacentHTML("beforeend", icon(burns ? "chili" : k.role !== Role.Kid ? "taya" : "home", 22));
            return el;
        }));
    }

    /** One short line about what to do now. *Words like this* get the color. */
    private showStatus(me: Kid | undefined, kids: Kid[], errands: Errand[], playing: boolean, open: boolean): void {
        let text = "", pic = "";
        const job = errands.find((e) => e.id === me?.job) ?? errands[0]!;
        if (me && playing) {
            if (!me.playing) [pic, text] = ["eye", "You're in for the next round. Watching for now"];
            else if (me.mode === Mode.Home) [pic, text] = ["home", "Safe at home! Watch your friends"];
            else if (me.role === Role.Minion && me.stun > 0) [pic, text] = ["taya", "You joined the *Taya's* side!"];
            else if (me.role === Role.Taya && me.mess > 0) [pic, text] = ["chili", `Making a mess... ${Math.round((1 - me.mess / MESS_TIME) * 100)}%`];
            else if (me.role === Role.Taya && me.wind > 0) [pic, text] = ["hagis", "Winding up... *keep looking at them*"];
            else if (me.role === Role.Taya && me.sniff > 0) [pic, text] = ["amoy", "Sniff... sniff..."];
            else if (me.role !== Role.Kid && me.can === Can.Close) [pic, text] = ["lock", `${PRESS} to *close the hole*`];
            else if (me.role === Role.Taya && me.can === Can.Mess && me.wait <= 0) [pic, text] = ["chili", `Somebody worked here. ${PRESS} to *spoil it*`];
            else if (me.role !== Role.Kid && me.can === Can.Check && me.wait <= 0) [pic, text] = ["eye", `Someone could *hide* in there. ${PRESS}`];
            else if (me.role === Role.Minion) [pic, text] = ["taya", "Help the Taya: *touch* your friends"];
            else if (me.role === Role.Taya) [pic, text] = ["taya", me.rest > 0 ? "Shaking the sili off your hand..." : me.slip > 0 ? "Slipped on the wet ground!" : me.stun > 0 && me.steady > 0 ? `Hit by a slipper! *Getting up* ${Math.ceil(me.stun)}` : me.hop > 0 ? "Climbing through..." : me.slow > 0 ? "Cold! You're slowed" : open ? Tricks.bangA > 0 || Tricks.bangB > 0 ? "They are *banging on a gate!*" : "They're going home! *Guard the gates*" : me.chase >= GIGIL_ONE ? "*GIGIL!* You run faster until you touch someone" : "*Touch* them twice, or once if they were caught before"];
            else if (me.mode === Mode.Burning) this.showBurn(me);
            else if (me.hidden) [pic, text] = ["drum", "Shhh... nobody sees you. *Move* to climb out"];
            else if (me.crawl > 0) [pic, text] = ["gate", `Crawling through... *stay still* ${Math.round(me.crawl / CRAWL_TIME * 100)}%`];
            else if (Tricks.hole === 1 && Math.hypot(Tricks.holeAt.x - me.position.x, Tricks.holeAt.z - me.position.z) < CRAWL_REACH + 1.5) [pic, text] = ["gate", "Stop in front of the hole to *crawl through*"];
            else if (me.bangs) [pic, text] = ["gate", "Banging... the Taya *hears this*! Moving stops it"];
            else if (me.drink > 0) [pic, text] = ["water", `Cooling your lips... *stay still* ${Math.round(me.drink * 100)}%`];
            else if (me.helps) [pic, text] = ["help", "Stay close! *Tubig-tubig... malamig!*"];
            else if (me.tags > 0 && me.safe > 0) [pic, text] = ["chili", me.tags >= TAGS_TO_TURN - 1 ? "Saved, but *next time you join the Taya!*" : "Saved! But now *one touch* catches you"];
            else if (me.sting > STING_TIME - 6) [pic, text] = ["chili", "Your lips burn! *One more touch* and you're caught"];
            else if (me.hold === Hold.Suka) [pic, text] = [GOODS[me.goods]!, `Bring the ${GOODS[me.goods]} to the *yellow ring*`];
            else if (me.hold === Hold.Water) [pic, text] = ["igib", "Bucket full! Carry it to the *yellow ring*"];
            else if (me.hold === Hold.Uling) [pic, text] = ["uling", "Bring the charcoal to the *yellow ring*"];
            else if (me.hold === Hold.Chicken) [pic, text] = ["manok", "Got it! Bring it to the coop, the *yellow ring*"];
            else if (me.target >= 0 && !me.busy) [pic, text] = ["tsinelas", `${PRESS}! The slipper *hits by itself*. Keep running`];
            else if (me.can === Can.Bang) [pic, text] = ["gate", `${PRESS} to *bang the gate open*. It's loud!`];
            else if (me.job >= 0) [pic, text] = [jobIcon(job), `${PRESS}: *${low(jobName(job))}*`];
            else if (me.can === Can.Share) [pic, text] = ["share", `${PRESS} to *take over* one errand`];
            else if (me.can === Can.Grab) [pic, text] = ["grab", "Get close, then *grab* it while it rests"];
            else if (me.can === Can.Knock) [pic, text] = ["knock", `${PRESS} to *block the way*`];
            else if (Tricks.hole === 1) [pic, text] = ["gate", "You're the last one! Find the *hole in the fence*"];
            else if (open) [pic, text] = ["gate", Round.openA || Round.openB ? "A gate is *open*. Run!" : "*Run to a gate* and bang it open"];
            else if (me.can === Can.Slipper) [pic, text] = ["tsinelas", `${PRESS} to *take the slipper*`];
            else if (me.sting > 8 && me.tags === 0 && !me.busy && [Street.iceAt, ...PUMPS()].some((w) => Math.hypot(w.x - me.position.x, w.z - me.position.z) < WATER_REACH + 1)) [pic, text] = ["water", "Water! *Stand still* to cool your lips"];
            else if (me.hold === Hold.Slipper) [pic, text] = ["tsinelas", "A slipper! Throw it when the Taya is *inside your ring*"];
            else if (me.can === Can.Hide) [pic, text] = ["drum", `${PRESS} to *hide*. Not while the Taya looks!`];
            else if (kids.some((k) => k.mode === Mode.Burning && k.role === Role.Kid)) [pic, text] = ["chili", "A friend is burning! *Stand close* to them"];
            else if (me.hold === Hold.Ice) [pic, text] = ["ice", "Ice! *Throw it* at the Taya, or to a burning friend"];
            else {
                const e = nextErrand(me, errands);
                if (e) [pic, text] = [jobIcon(e), e.stage === Stage.Carry ? `Pick up the *${e.job === Job.Igib ? "bucket" : e.job === Job.Ihaw ? "charcoal" : GOODS[e.goods]}* that was left behind` : e.stage === Stage.Last ? `Now *${low(jobName(e))}*: follow the arrow` : e.job === Job.Suka ? `Go to the store and buy *${GOODS[e.goods]}*` : WHERE[e.job]!];
                else if (toHelp(me, kids, errands)) [pic, text] = ["share", "Yours are done! *Help a friend* with theirs"];
                else [pic, text] = ["help", "Yours are done! Keep your friends safe"];
            }
        }
        paint(this.statusText, text);
        setIcon(this.statusIcon, pic, 22);
        this.status.style.visibility = text ? "" : "hidden";
    }

    /** You're caught: how long you have, and what helps. */
    private showBurn(me: Kid): void {
        const cooling = me.cool > 0, fill = cooling ? me.cool : me.burn / BURN_TIME;
        this.burnBox.classList.toggle("cool", cooling);
        say($("#burn .big"), cooling ? "TUBIG-TUBIG..." : "ANG ANGHANG!");
        say($("#burn .bar b"), cooling ? "malamig!" : String(Math.ceil(me.burn)));
        this.burnBar.style.width = `${Math.round(Math.min(1, fill) * 100)}%`;
        // The ring closes in on the beat
        const part = me.fan / FAN_BEAT % 1, close = part > 0.5 ? 1 - part : part;
        this.beat.style.transform = `scale(${(1 + (part > 0.12 ? 1 - part : 0) * 1.5).toFixed(2)})`;
        this.beat.parentElement!.classList.toggle("now", close < 0.2);
        this.beat.parentElement!.style.visibility = cooling || me.fanned >= FAN_MOST ? "hidden" : "";
        paint($("#burn > span"), cooling ? "Stay there!" : me.fanned < 1.6 ? `*${onPhone ? "Tap" : "SPACE"} on the beat* to fan: it buys time` : me.hot > 0 ? "Too hot to help yet..." : Round.small ? "Shuffle to *WATER* and stay there" : "Shuffle to a friend, or to *WATER*");
    }

    /** This player's own errands, with a tick when done. */
    private showList(me: Kid | undefined, errands: Errand[], on: boolean): void {
        const all = me && on ? errands.filter((e) => e.seat === me.seat) : [];
        // Many handed over: what's left comes first, and the rest is a number
        const most = page.tall ? 4 : 6, mine = all.length > most ? all.filter((e) => e.stage !== Stage.Done).slice(0, most - 1) : all, more = all.length > most ? all.filter((e) => e.stage !== Stage.Done).length - mine.length : 0;
        const next = me && mine.length ? errands.find((e) => e.holder === me.seat) ?? nextErrand(me, errands) : null;
        this.list.style.display = mine.length ? "" : "none";
        this.rows.forEach((row, i) => {
            const e = mine[i], done = e?.stage === Stage.Done, [pic, words, tick] = row.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
            row.style.display = e || (more > 0 && i === mine.length) ? "" : "none";
            tick.style.display = done ? "" : "none";
            if (!e) { if (more > 0 && i === mine.length) { say(words, `+ ${more} more`); setIcon(pic, ""); row.className = "more"; } return; }
            const name = done ? fullName(e) : jobName(e), part = !done && (e.hits > 0 || e.stage !== Stage.Work) ? " ..." : "";
            setIcon(pic, jobIcon(e), 20);
            say(words, `${name[0]}${low(name.slice(1))}${part}`);
            row.className = done ? "done" : e === next ? "next" : "";
        });
    }

    private project(x: number, y: number, z: number): { x: number; y: number; behind: boolean } {
        const p = this.spot.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse), behind = p.z > -0.1;
        if (behind) p.z = -0.1;
        p.applyMatrix4(this.camera.projectionMatrix);
        return { x: (p.x + 1) / 2 * this.canvas.clientWidth, y: behind ? this.canvas.clientHeight : (1 - p.y) / 2 * this.canvas.clientHeight, behind };
    }

    private mark(x: number, y: number, z: number, text: string, pic: string, kind: "" | "name" | "name safe" | "next" | "hot" | "gate" | "ice"): void {
        const el = this.marks[this.used];
        if (!el) return;
        this.used++;
        const width = this.canvas.clientWidth, height = this.canvas.clientHeight, p = this.project(x, y, z);
        const tall = height > width, scale = page.z, wide = (text.length * (kind === "next" || kind === "gate" ? 5.2 : 4.2) + (pic ? 14 : 4)) * scale, near = kind.startsWith("name");
        if (near && (p.behind || p.x < 0 || p.x > width || p.y < 0 || p.y > height)) { this.used--; return; } // names stay on their heads, not on the edge
        const top = (document.body.classList.contains("burning") ? (tall ? 290 : onPhone ? 172 : 190) : tall ? 190 : onPhone ? 100 : 112) * scale; // below the line that says what to do
        let sy = THREE.MathUtils.clamp(p.y, top, height - (tall ? 236 : onPhone ? 160 : 112) * scale);
        const edge = onPhone && sy > height - 185 * scale ? 150 * scale : 20; // clear of the button
        let sx = THREE.MathUtils.clamp(p.x, 8 + wide, width - edge - wide);
        // Nothing hides behind the map and the list
        if (!tall && sy < this.box.bottom + 24 * scale && sx < this.box.right + 10 + wide) sx = this.box.right + 10 + wide;
        // One on top of another can't be read: the later one goes above, or below where there is no room
        const hits = (y: number) => this.taken.some(([x0, y0, w0]) => Math.abs(x0 - sx) < w0 + wide && Math.abs(y0 - y) < 29 * scale);
        let up = sy, down = sy;
        while (up >= top && hits(up)) up -= 10 * scale;
        while (hits(down)) down += 10 * scale;
        sy = up >= top ? up : down;
        this.taken.push([sx, sy, wide]);
        el.style.display = "flex";
        el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
        el.className = `mark ${kind}`;
        setIcon(el.firstElementChild as HTMLElement, pic);
        say(el.lastElementChild as HTMLElement, text);
    }

    /** The gates that can be used, and how far each is. */
    private showGates(): void {
        for (const [use, isOpen, part, at] of [[Round.useA, Round.openA, Tricks.bangA, Street.gateA], [Round.useB, Round.openB, Tricks.bangB, Street.gateB]] as const)
            if (use) this.mark(at.x, 3.4, at.z, isOpen ? "GATE OPEN" : part > 0 ? `GATE ${Math.floor(part * 100)}%` : "GATE", "gate", "gate");
    }

    private showMarks(me: Kid | undefined, kids: Kid[], errands: Errand[], noises: Noise[], playing: boolean, open: boolean, hunter: boolean): void {
        this.used = 0;
        this.taken.length = 0;
        if (performance.now() > this.box.until) { const r = boxOf(this.corner); this.box = { right: r.left + r.width, bottom: r.top + r.height, until: performance.now() + 1000 }; }
        const at = me && this.sim.modelOf(me)?.position;
        if (me && (Round.phase === Phase.Lobby || Round.phase === Phase.Chant)) for (const k of kids) {
            const model = k.playing ? this.sim.modelOf(k) : null;
            const p = model?.children[0]?.getWorldPosition(this.head);
            if (p) {
                const name = k === me ? "YOU" : nameOf(k), out = this.safe.has(k.seat);
                this.mark(p.x, 2.1, p.z, out ? `${name} · ${TEAM.toUpperCase()}` : name, "", out ? "name safe" : "name");
            }
        }
        if (me && at && playing && me.mode !== Mode.Home) {
            const far = (p: { x: number; z: number }) => Math.hypot(p.x - at.x, p.z - at.z);
            if (hunter) {
                for (const n of noises) if (far(n.position) < n.reach && far(n.position) > 4) this.mark(n.position.x, 1.6, n.position.z, "NOISE", "noise", "hot");
                if (open) this.showGates();
                for (const k of kids) { const p = k.smelt > 0 ? this.sim.modelOf(k)?.position : null; if (p) this.mark(p.x, 2.1, p.z, `${Math.round(far(p))}m`, "amoy", "hot"); }
            } else {
                const burning = me.mode === Mode.Burning;
                const alarm = errands.some((e) => e.alarm > 0);
                for (const k of kids) {
                    const p = this.sim.modelOf(k)?.position;
                    if (!p || k === me || k.mode === Mode.Home) continue;
                    if (k.role !== Role.Kid) { if (alarm) this.mark(p.x, 2.3, p.z, "TAYA!", "taya", "hot"); }
                    else if (k.mode === Mode.Burning && !burning) this.mark(p.x, 2.1, p.z, `${k.call > 0 ? "TULONG!" : "HELP"} ${nameOf(k)} ${Math.ceil(k.burn)}`, "chili", "hot");
                    else if (burning) this.mark(p.x, 2.1, p.z, `FRIEND ${Math.round(far(p))}m`, "help", "ice");
                }
                if (burning) { const w = [Street.iceAt, ...PUMPS()].sort((a, b) => far(a) - far(b))[0]!; this.mark(w.x, 2.4, w.z, `WATER ${Math.round(far(w))}m`, "water", "ice"); }
                if (!burning && Tricks.hole === 1) this.mark(Tricks.holeAt.x, 1.8, Tricks.holeAt.z, `HOLE ${Math.round(far(Tricks.holeAt))}m`, "gate", "gate");
                if (!burning) {
                    const goal = goalOf(me, errands);
                    if (goal) this.mark(goal.x, 2.4, goal.z, me.hold === Hold.Chicken ? "COOP" : me.hold === Hold.Uling ? "GRILL" : "DOOR", me.hold === Hold.Chicken ? "manok" : me.hold === Hold.Uling ? "ihaw" : "home", "next");
                    else if (open) this.showGates();
                    else {
                        const near = mineLeft(me, errands).filter((e) => far(e.position) > 2.5 || e.block > 0).sort((a, b) => Number(a.block > 0) - Number(b.block > 0) || far(a.position) - far(b.position));
                        const shown = new Set<string>();
                        for (const e of near) {
                            const place = `${e.position.x.toFixed(0)},${e.position.z.toFixed(0)}`; // suka and charcoal are at one window
                            if (shown.has(place) || shown.size >= 4 || me.busy) continue;
                            shown.add(place);
                            this.mark(e.position.x, e.job === Job.Manok ? 1.4 : 2.6, e.position.z, e.block > 0 ? `SPOILED ${Math.ceil(e.block)}` : `${jobName(e)} ${Math.round(far(e.position))}m`, e.block > 0 ? "lock" : jobIcon(e), e.block > 0 ? "hot" : shown.size === 1 ? "next" : "");
                        }
                        const friend = near.length || me.busy ? null : toHelp(me, kids, errands);
                        if (friend) this.mark(friend.position.x, 2.1, friend.position.z, `HELP ${nameOf(friend)}`, "share", "next");
                    }
                }
            }
        }
        for (let i = this.used; i < this.marks.length; i++) this.marks[i]!.style.display = "none";
    }
}

/** The water pumps and the drums. */
const PUMPS = () => Array.from({ length: Street.placeJob.length }, (_, i) => i).filter((i) => Street.placeJob[i] === Job.Igib).flatMap((i) => [{ x: Street.placeX[i]!, z: Street.placeZ[i]! }, { x: Street.goalX[i]!, z: Street.goalZ[i]! }]);

/** This player's errands that aren't finished. */
export const mineLeft = (me: Kid, errands: Errand[]) => errands.filter((e) => e.seat === me.seat && e.stage !== Stage.Done && e.holder < 0);

/** With your own list done: the friend with the most left, if they have one they haven't begun. */
export function toHelp(me: Kid, kids: Kid[], errands: Errand[]): Kid | null {
    if (errands.some((e) => e.seat === me.seat && e.stage !== Stage.Done)) return null;
    const left = (k: Kid) => errands.filter((e) => e.seat === k.seat && e.stage !== Stage.Done);
    return kids.filter((k) => k !== me && k.role === Role.Kid && k.mode === Mode.Free && left(k).length > 1 && left(k).some((e) => e.stage === Stage.Work && e.hits === 0 && e.holder < 0))
        .sort((a, b) => left(b).length - left(a).length)[0] ?? null;
}

/** Where a kid brings what they carry. */
export function goalOf(me: Kid | undefined, errands: Errand[]): { x: number; z: number } | null {
    return me ? errands.find((e) => e.holder === me.seat)?.goal ?? null : null;
}

/** The errand to do next: your nearest one that isn't finished. */
export function nextErrand(me: Kid, errands: Errand[]): Errand | null {
    const far = (e: Errand) => Math.hypot(e.position.x - me.position.x, e.position.z - me.position.z);
    return mineLeft(me, errands).sort((a, b) => Number(a.block > 0) - Number(b.block > 0) || far(a) - far(b))[0] ?? null; // a spoiled one last
}

/** Where the yellow arrow points: what you carry comes first, then a burning friend, the gates, and the errands. */
export function nextStop(me: Kid | undefined, kids: Kid[], errands: Errand[]): { x: number; z: number } | null {
    if (!me || me.role !== Role.Kid || me.mode !== Mode.Free || me.busy || me.bangs || Round.phase !== Phase.Play) return null;
    const near = (list: { x: number; z: number }[]) => list.sort((a, b) => Math.hypot(a.x - me.position.x, a.z - me.position.z) - Math.hypot(b.x - me.position.x, b.z - me.position.z))[0] ?? null;
    if (Tricks.hole === 1 && !Round.openA && !Round.openB) return Tricks.holeAt;
    return goalOf(me, errands) ?? near(kids.filter((k) => k.role === Role.Kid && k.mode === Mode.Burning).map((k) => k.position))
        ?? near(Round.openA || Round.openB ? [...(Round.openA ? [Street.gateA] : []), ...(Round.openB ? [Street.gateB] : []), ...(Tricks.hole === 1 ? [Tricks.holeAt] : [])] : [...(Round.useA ? [Street.gateA] : []), ...(Round.useB ? [Street.gateB] : [])]) ?? nextErrand(me, errands)?.position ?? toHelp(me, kids, errands)?.position ?? null;
}
