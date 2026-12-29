// The first round on a phone: two see-through thumbs show how to move and how to look, until the player has done both.
// It only draws: nothing here can be touched, and the game goes on.
import { onPhone } from "./screen.js";
import { touch } from "./touch.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const MOVED = 1.2, LOOKED = 1.2, BOTH = 0.8; // enough to call it done: seconds of running, radians of turning, seconds of both at once
const LAST = 12; // the last hint goes by itself after so many seconds
const box = $("#teach"), left = $("#teach .left"), right = $("#teach .right"), words = $("#teach p");

let taught = !onPhone, moved = 0, looked = 0, both = 0, shown = 0, before = 0, recent = 0;
try { taught ||= localStorage.getItem("anghang.taught") === "1"; } catch { /* a private window */ }
const keep = (value: string) => { try { localStorage.setItem("anghang.taught", value); } catch { /* then until the page closes */ } };

/** The far errands' signs wait, so the thumbs can be read. */
function show(on: boolean): void { box.classList.toggle("on", on); document.body.classList.toggle("teaching", on); }

/** Each frame. `on`: the player can run and look now. */
export function teach(on: boolean, dt: number): void {
    const turn = touch.turned - before;
    before = touch.turned;
    if (taught) return;
    show(on);
    if (!on) return;
    if (touch.onStick) moved += dt;
    looked += turn;
    recent = turn > 0 ? 0.25 : recent - dt; // a thumb never turns the view in every single frame
    const canMove = moved > MOVED, canLook = looked > LOOKED, last = canMove && canLook;
    if (last) { shown += dt; if (touch.onStick && recent > 0) both += dt; }
    left.classList.toggle("learnt", canMove && !last);
    right.classList.toggle("learnt", canLook && !last);
    words.classList.toggle("on", last);
    if (last && (both > BOTH || shown > LAST)) { taught = true; show(false); keep("1"); }
}

$("#again2").addEventListener("click", (e) => {
    (e.currentTarget as HTMLElement).blur();
    taught = false;
    moved = looked = both = shown = 0;
    keep("0");
    $("#again2 span").textContent = "OK, in your next round!";
});
