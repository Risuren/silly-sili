// The shape of the screen: how big the page is, which layout fits, full screen, and sideways.
// An iPhone lets no page go full screen or turn the phone, so there the page turns itself: held upright, it's drawn sideways.
import { icon } from "./icons.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
/** A finger, not a mouse. */
export const onPhone = matchMedia("(pointer: coarse)").matches;
/** The page as it's laid out: `z` is how much the signs are scaled, `turned` means drawn sideways on an upright phone. */
export const page = { w: innerWidth, h: innerHeight, z: 1, tall: false, turned: false };
let sideways = false; // wanted: does nothing while the phone itself shows the page sideways
let size = { w: innerWidth, h: innerHeight }; // of the screen, without what the keyboard takes

/** Where a finger is on the page, also when the page is drawn sideways. */
export const pointOf = (e: { clientX: number; clientY: number }) => page.turned ? { x: e.clientY, y: size.w - e.clientX } : { x: e.clientX, y: e.clientY };
/** Where an element is on the page, in the same way. */
export function boxOf(el: Element): { left: number; top: number; width: number; height: number } {
    const r = el.getBoundingClientRect();
    return page.turned ? { left: r.top, top: size.w - r.right, width: r.height, height: r.width } : r;
}

// Typing, and a moment after: until the keyboard is gone, and the tap that ended it has landed on its button
let field: HTMLInputElement | null = null, ended = 0;
const typing = () => {
    const now = document.activeElement;
    if (now instanceof HTMLInputElement && now.type === "text") { field = now; ended = 0; } else if (field) { ended ||= performance.now(); if (performance.now() - ended > 450) field = null; }
    return !!field;
};
const clamp = (x: number, least: number, most: number) => Math.min(most, Math.max(least, x));

function lay(): void {
    const body = document.body;
    // The keyboard makes the window lower, which looks like another screen. While typing only a new width counts: the phone was turned
    if (!onPhone || !typing() || Math.abs(innerWidth - size.w) > 60) size = { w: innerWidth, h: innerHeight };
    page.turned = sideways && size.h > size.w;
    page.w = page.turned ? size.h : size.w;
    page.h = page.turned ? size.w : size.h;
    page.tall = onPhone && page.h > page.w;
    page.z = !onPhone ? clamp(Math.min(page.w / 1180, page.h / 680), 0.55, 1.5) : page.tall ? clamp(Math.min(page.w / 375, page.h / 640), 0.75, 1.4) : clamp(Math.min(page.w / 720, page.h / 360), 0.7, 1.5);
    const kept = page.turned || (onPhone && typing());
    body.style.width = kept ? `${page.w}px` : "";
    body.style.height = kept ? `${page.h}px` : "";
    lift();
    body.classList.toggle("turned", page.turned);
    body.classList.toggle("pc", !onPhone);
    body.classList.toggle("tall", page.tall);
    body.classList.toggle("wide", onPhone && !page.tall);
    body.style.setProperty("--z", page.z.toFixed(3));
    $("#fullname").textContent = sideways || document.fullscreenElement ? "Leave full screen" : onPhone ? "Full screen, sideways" : "Full screen";
}

/** Only for trying things out: add ?test to the address, and the menu in a round can change sides. Players never see that. */
export const testing = new URLSearchParams(location.search).has("test");

/** Moves the page up, so the keyboard doesn't cover what is typed. On a turned page the keyboard comes from the side. */
function lift(): void {
    const body = document.body, seen = window.visualViewport;
    const move = (up: number) => { body.style.transform = `${up ? `translateY(${-up}px) ` : ""}${page.turned ? `translateX(${size.w}px) rotate(90deg)` : ""}`; };
    move(0);
    if (!onPhone || !typing() || !seen || !field?.isConnected || !field.offsetParent) return;
    const box = field.getBoundingClientRect(), room = seen.offsetTop + Math.min(seen.height, innerHeight);
    const end = (field.closest(".sheet") ?? field).getBoundingClientRect().bottom; // its button too, where there is room
    move(Math.max(0, Math.min(end + 14 - room, box.top - seen.offsetTop - 6)));
}

const canFull = () => document.fullscreenEnabled && !!document.documentElement.requestFullscreen;

/** The button: full screen and sideways, as far as this phone allows. Pressed again, back to normal. */
async function toggle(): Promise<void> {
    if (document.fullscreenElement || sideways) {
        sideways = false;
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        lay();
        return;
    }
    if (canFull()) await document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    if (onPhone) {
        const turn = screen.orientation as unknown as { lock?: (to: string) => Promise<void> } | undefined;
        try { if (!turn?.lock) throw new Error("no lock"); await turn.lock("landscape"); }
        catch { /* then the page turns itself */ }
        sideways = true; // also when the lock worked: some phones drop it later
    }
    lay();
}

export function setUpScreen(): void {
    const card = $("#turn"), close = () => { card.hidden = true; };
    for (const b of document.querySelectorAll<HTMLElement>("[data-full]")) b.addEventListener("click", () => { b.blur(); close(); void toggle(); });
    $("#upright").addEventListener("click", close);
    for (const kind of ["resize", "orientationchange", "focusin", "focusout"]) addEventListener(kind, () => { lay(); if (!page.tall) close(); });
    window.visualViewport?.addEventListener("resize", lift);
    addEventListener("focusout", () => setTimeout(lay, 500));
    // The phone's own back button leaves full screen
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) sideways = false; lay(); });
    lay();
    if (!canFull()) {
        $("#turnname").innerHTML = "TURN THE GAME<small>then hold your phone sideways</small>";
        const home = (navigator as { standalone?: boolean }).standalone;
        if (home === false) $("#tip").innerHTML = `${icon("full", 30)}<span><b>Want full screen on iPhone?</b> Tap Share, then “Add to Home Screen”, and open the game from there.</span>`;
    }
    // Once each visit, on a phone held upright
    let told = false;
    try { told = !!sessionStorage.getItem("turn"); sessionStorage.setItem("turn", "1"); } catch { /* a private window */ }
    card.hidden = told || !page.tall;
}
