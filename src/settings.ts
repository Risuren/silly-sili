// The settings: how fast the view turns, how loud it is, and how rich the picture is. Opened with the gear in the menu, or from the menu button during a round. What
// the choices do is in art/quality.ts; this is only the panel.
import "./settings.css";
import { graphics, level, LEVELS, onGraphics, setGraphics, type Graphics, type Level } from "./art/quality.js";
import { icon } from "./icons.js";
import { mute, muted, setVolume, sounds, volume } from "./sound.js";
import { camera, setCamera } from "./touch.js";

const NAMES: [Level, string, string][] = [["full", "Full", "The best look"], ["medium", "Medium", "A bit faster"], ["light", "Light", "For slow phones"]];
const SHARP: [number, string][] = [[1, "Sharp"], [0.8, "Softer"], [0.6, "Softest"]];
const SWITCHES: [Exclude<keyof Graphics, "sharp">, string][] = [["faces", "Moving faces up close"], ["outlines", "Dark outlines"], ["shadows", "Long shadows of the kids"], ["details", "Small details far away"], ["sparks", "All sparks and dust"]];

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const panel = $("#settings");
export const showSettings = (on: boolean): void => { panel.hidden = !on; if (on) for (const again of volumes) again(); if (on && document.pointerLockElement) document.exitPointerLock(); };

const button = (into: string, name: string, why: string, press: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<i>${icon("check", 20)}</i>${name}${why && `<small>${why}</small>`}`;
    b.addEventListener("click", () => { press(); b.blur(); });
    $(`#settings ${into}`).append(b);
    return b;
};
const levels = NAMES.map(([id, name, why]) => ({ id, b: button(".levels", name, why, () => setGraphics(LEVELS[id])) }));
const sharps = SHARP.map(([value, name]) => ({ value, b: button(".sharps", name, "", () => setGraphics({ sharp: value })) }));
const switches = SWITCHES.map(([key, name]) => {
    const row = document.createElement("label");
    row.className = "switch";
    row.innerHTML = `<input type="checkbox" /><em></em><span>${name}</span>`;
    const tick = row.querySelector("input")!;
    tick.addEventListener("change", () => { setGraphics({ [key]: tick.checked }); tick.blur(); });
    $("#settings .switches").append(row);
    return { key, tick };
});

function mark(): void {
    const now = level();
    for (const { id, b } of levels) b.setAttribute("aria-pressed", String(id === now));
    for (const { value, b } of sharps) b.setAttribute("aria-pressed", String(value === graphics.sharp));
    for (const { key, tick } of switches) tick.checked = graphics[key];
    $("#settings p").textContent = now ? "If the game feels slow, try Medium or Light." : "Your own mix.";
}
onGraphics(mark);
mark();

/** A slider in percent. It shows its number and fills up; `set` hears every step, `done` only when it is let go. */
function slider(id: string, start: number, set: (value: number) => void, done?: () => void): () => void {
    const bar = $<HTMLInputElement>(id), number = bar.nextElementSibling!;
    const show = () => { number.textContent = `${bar.value}%`; bar.style.setProperty("--at", `${(Number(bar.value) - Number(bar.min)) / (Number(bar.max) - Number(bar.min)) * 100}%`); };
    bar.value = String(Math.round(start * 100));
    bar.addEventListener("input", () => { set(Number(bar.value) / 100); show(); });
    bar.addEventListener("change", () => { bar.blur(); done?.(); });
    show();
    return () => { show(); if (muted()) number.textContent = "off"; };
}
/** Whoever moves a volume wants to hear it, also when all sound was off. */
function loud(kind: "music" | "effects", value: number): void {
    setVolume(kind, value);
    if (!muted()) return;
    mute(false);
    $("#sound").innerHTML = icon("sound", 34);
    for (const again of volumes) again();
}
slider("#speed", camera.speed, setCamera);
const volumes = [slider("#music", volume("music"), (v) => loud("music", v)), slider("#effects", volume("effects"), (v) => loud("effects", v), () => sounds.good())];

$("#done").addEventListener("click", () => showSettings(false));
for (const id of ["#setting", "#setting2"]) $(id).addEventListener("click", (e) => { (e.currentTarget as HTMLElement).blur(); showSettings(true); });
panel.addEventListener("click", (e) => { if (e.target === panel) showSettings(false); });
addEventListener("keydown", (e) => { if (panel.hidden) return; if (e.code === "Escape") showSettings(false); if (e.code === "Space") e.stopPropagation(); }, true);
