// Moving and looking. Phone: the left half is a stick, the right half turns the view. PC: WASD, and the mouse looks.
import { Vec2 } from "@purrnet/cheetah";
import { onPhone, page, pointOf } from "./screen.js";
import { WALK } from "./tuning.js";

const HALF = 0.6; // pushed less far than this is walking, further is running at full speed: a thumb is never exactly at the edge
/** Chrome on Windows sometimes reports one huge step of the mouse that no hand made: that turned the view half round. Such a step is left out. */
const MOST = 160;
function steps(e: PointerEvent): { x: number; y: number } {
    const real = (s: PointerEvent) => Math.abs(s.movementX) <= MOST && Math.abs(s.movementY) <= MOST;
    if (real(e)) return { x: e.movementX, y: e.movementY };
    // A slow frame puts many small steps together: those count
    const sum = { x: 0, y: 0 };
    for (const s of e.getCoalescedEvents?.() ?? []) if (real(s)) { sum.x += s.movementX; sum.y += s.movementY; }
    return sum;
}

const REACH = 48; // how far the thumb moves for full speed, in pixels

/** How fast the view turns, from 0.2 to 2. Chosen in the settings and remembered. A thumb starts slower than a mouse. */
export const camera = { speed: onPhone ? 0.7 : 1 };
try { const kept = Number(localStorage.getItem("anghang.camera")); if (kept >= 0.2 && kept <= 2) camera.speed = kept; } catch { /* a private window */ }
export function setCamera(speed: number): void { camera.speed = speed; try { localStorage.setItem("anghang.camera", String(speed)); } catch { /* then until the page closes */ } }

/** `turned`: how far a thumb has turned the view so far, in radians. */
export const touch = { move: Vec2.zero, onStick: false, turned: 0 };

export function setUpTouch(canvas: HTMLElement, onAct: () => void, onPower: () => void, onLook: (yaw: number, pitch: number) => void, onKey: () => void): void {
    const stick = document.querySelector<HTMLElement>("#stick")!;
    const knob = stick.querySelector<HTMLElement>("i")!;
    const act = document.querySelector<HTMLButtonElement>("#act")!;
    let finger = -1, x0 = 0, y0 = 0;
    let looker = -1, lookX = 0, lookY = 0;

    canvas.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse") {
            // Click to look around with the mouse; Esc gives it back. Not in the menu or at the end: the mouse is needed there
            if (e.button === 2) { if (document.pointerLockElement === canvas) onPower(); return; }
            if (document.pointerLockElement === canvas) onAct();
            else if (document.body.dataset.at !== "menu" && !document.body.classList.contains("over")) canvas.requestPointerLock?.()?.catch?.(() => {});
            return;
        }
        canvas.setPointerCapture(e.pointerId);
        const p = pointOf(e);
        if (p.x > page.w / 2) {
            if (looker !== -1) return;
            looker = e.pointerId;
            lookX = p.x;
            lookY = p.y;
            return;
        }
        if (finger !== -1) return;
        finger = e.pointerId;
        x0 = p.x;
        y0 = p.y;
        stick.style.left = `${x0}px`;
        stick.style.top = `${y0}px`;
        stick.classList.add("held");
        knob.style.transform = "";
    });
    canvas.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse") {
            if (document.pointerLockElement !== canvas) return;
            const step = steps(e);
            onLook(step.x * 0.0024 * camera.speed, step.y * 0.0018 * camera.speed);
        } else if (e.pointerId === looker) {
            const p = pointOf(e);
            onLook((p.x - lookX) * 0.007 * camera.speed, (p.y - lookY) * 0.004 * camera.speed);
            touch.turned += Math.abs(p.x - lookX) * 0.007 * camera.speed;
            lookX = p.x;
            lookY = p.y;
        } else if (e.pointerId === finger) {
            const p = pointOf(e);
            let x = (p.x - x0) / REACH, y = (p.y - y0) / REACH;
            const length = Math.hypot(x, y);
            if (length > 1) { x /= length; y /= length; }
            touch.onStick = length >= 0.15;
            const fast = length < HALF ? WALK : 1, now = Math.min(1, length) || 1;
            touch.move = touch.onStick ? new Vec2(x / now * fast, -y / now * fast) : Vec2.zero;
            stick.classList.toggle("soft", touch.onStick && fast < 1);
            knob.style.transform = `translate(${x * REACH}px, ${y * REACH}px)`;
        }
    });
    const lift = (e: PointerEvent) => {
        if (e.pointerId === looker) looker = -1;
        if (e.pointerId !== finger) return;
        finger = -1;
        touch.onStick = false;
        touch.move = Vec2.zero;
        stick.classList.remove("held");
        stick.style.left = stick.style.top = knob.style.transform = "";
    };
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);

    const held = new Set<string>();
    const keys = () => {
        const on = (...codes: string[]) => codes.some((c) => held.has(c)) ? 1 : 0;
        const x = on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft"), y = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown");
        if (!touch.onStick) touch.move = new Vec2(x, y);
    };
    addEventListener("keydown", (e) => { if (!e.repeat) onKey(); held.add(e.code); keys(); });
    addEventListener("keyup", (e) => { held.delete(e.code); keys(); });
    addEventListener("blur", () => { held.clear(); keys(); });

    act.addEventListener("pointerdown", (e) => { e.preventDefault(); onAct(); });
    document.querySelector("#power")!.addEventListener("pointerdown", (e) => { e.preventDefault(); onPower(); });
    // iPhones still zoom on a double tap or pinch unless these are stopped
    for (const kind of ["gesturestart", "dblclick", "contextmenu"]) document.addEventListener(kind, (e) => e.preventDefault());
}
