// One big sheet of small paintings (signs, windows, roofs, shelves), made in code. One sheet for the whole street means
// one draw call for the whole street.
import * as THREE from "three";
import { canvasTexture, part, random } from "../paint.js";

const SIZE = 1024;
export type Cell = readonly [x: number, y: number, w: number, h: number];
export const CELLS = {
    plain: [4, 4, 24, 24], shelf: [0, 64, 512, 256], sign: [512, 64, 512, 128], price: [512, 208, 256, 112], bawal: [768, 208, 256, 112],
    yero: [0, 352, 256, 256], block: [256, 352, 256, 256], planks: [512, 352, 256, 256], window: [768, 352, 256, 256],
    door: [768, 640, 160, 320], sachets: [0, 640, 240, 192], ice: [256, 640, 256, 128], plaster: [256, 784, 240, 224], jar: [512, 640, 96, 128],
    route: [512, 784, 256, 40], toda: [512, 832, 192, 48], plate: [512, 888, 128, 44], load: [512, 936, 250, 80], fishball: [768, 960, 252, 62],
} as const satisfies Record<string, Cell>;

type C2 = CanvasRenderingContext2D;
const rgba = (r: number, g: number, b: number, a: number) => `rgba(${r},${g},${b},${a})`;
/** Loose strokes over a patch, so that nothing looks printed. */
function brush(c: C2, [x, y, w, h]: Cell, many: number, colors: string[], long: number, wide: number, tilt = 0): void {
    c.lineCap = "round";
    for (let i = 0; i < many; i++) {
        const px = x + random() * w, py = y + random() * h, a = tilt + (random() - 0.5) * 0.5, l = long * (0.5 + random());
        c.strokeStyle = colors[Math.floor(random() * colors.length)]!;
        c.lineWidth = wide * (0.4 + random());
        c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.5 - 2, px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke();
    }
}
function inCell(c: C2, cell: Cell, draw: (w: number, h: number) => void): void {
    const [x, y, w, h] = cell;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); draw(w, h); c.restore();
}
/** Hand-painted letters: each a little off. */
function letters(c: C2, text: string, x: number, y: number, size: number, color: string, wide?: number): void {
    c.font = `900 ${size}px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif`;
    c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = color;
    const all = c.measureText(text).width, k = wide ? Math.min(1, wide / all) : 1;
    let at = x - all * k / 2;
    for (const ch of text) { const w = c.measureText(ch).width * k; c.save(); c.translate(at + w / 2, y + (random() - 0.5) * size * 0.07); c.rotate((random() - 0.5) * 0.07); c.scale(k, 1); c.textAlign = "center"; c.fillText(ch, 0, 0); c.restore(); at += w; }
}

const GOODS = ["#6fa8b8", "#c98a9a", "#8fae72", "#d9b98a", "#9a86b8", "#e8dcc4", "#b8785a", "#5f8f8a"];

export const atlas = canvasTexture(SIZE, SIZE, (c) => {
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, SIZE, SIZE);
    // Shelves in the store, lit by one warm bulb
    inCell(c, CELLS.shelf, (w, h) => {
        c.fillStyle = "#6a4238"; c.fillRect(0, 0, w, h);
        const g = c.createRadialGradient(w * 0.5, 40, 10, w * 0.5, 60, w * 0.55);
        g.addColorStop(0, "#ffd79a"); g.addColorStop(0.45, "#c98a5e"); g.addColorStop(1, "#6a4238");
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let row = 0; row < 3; row++) {
            const floor = 84 + row * 80;
            for (let x = 8; x < w - 20;) {
                const wide = 14 + random() * 20, tall = 28 + random() * 32, can = random() < 0.45, color = GOODS[Math.floor(random() * GOODS.length)]!;
                c.fillStyle = color;
                if (random() < 0.9) {
                    c.fillRect(x, floor - tall, wide, tall);
                    c.fillStyle = rgba(255, 246, 226, 0.75); c.fillRect(x + 2, floor - tall * 0.68, wide - 4, tall * 0.3);
                    c.fillStyle = rgba(255, 240, 210, 0.35); c.fillRect(x + 2, floor - tall, 4, tall);
                    c.fillStyle = rgba(50, 20, 40, 0.28); c.fillRect(x + wide - 5, floor - tall, 5, tall);
                    if (can) { c.fillStyle = "#e6ddd2"; c.fillRect(x, floor - tall, wide, 4); }
                }
                x += wide + 3 + random() * 5;
            }
            c.fillStyle = "#8a5a40"; c.fillRect(0, floor, w, 9); c.fillStyle = rgba(40, 15, 35, 0.4); c.fillRect(0, floor + 9, w, 9);
        }
        brush(c, [0, 0, w, h], 90, [rgba(255, 225, 170, 0.1), rgba(60, 25, 50, 0.12)], 46, 8);
        const dark = c.createLinearGradient(0, 0, 0, h); dark.addColorStop(0, rgba(45, 20, 45, 0.55)); dark.addColorStop(0.22, rgba(45, 20, 45, 0)); c.fillStyle = dark; c.fillRect(0, 0, w, h);
    });
    inCell(c, CELLS.sign, (w, h) => {
        c.fillStyle = "#f3e6cc"; c.fillRect(0, 0, w, h);
        brush(c, [0, 0, w, h], 60, [rgba(205, 170, 130, 0.22), rgba(255, 255, 250, 0.35)], 70, 12);
        c.strokeStyle = "#2f7f7a"; c.lineWidth = 7; c.strokeRect(9, 9, w - 18, h - 18);
        letters(c, "ALING NENA", w / 2, 50, 58, "#23605f", w - 60); letters(c, "SARI-SARI STORE", w / 2, 98, 30, "#a8583c", w - 120);
        brush(c, [0, 0, w, h], 26, [rgba(120, 80, 60, 0.12)], 36, 7, 1.4);
    });
    inCell(c, CELLS.price, (w, h) => { c.fillStyle = "#8fc0c0"; c.fillRect(0, 0, w, h); brush(c, [0, 0, w, h], 40, [rgba(255, 255, 255, 0.14), rgba(40, 80, 90, 0.12)], 60, 10); letters(c, "MAY LOAD DITO", w / 2, 38, 34, "#fbf6e6", w - 30); letters(c, "suka · uling · yelo", w / 2, 80, 22, "#2c5560", w - 50); });
    inCell(c, CELLS.bawal, (w, h) => { c.fillStyle = "#e9dcc2"; c.fillRect(0, 0, w, h); brush(c, [0, 0, w, h], 40, [rgba(190, 150, 110, 0.2)], 50, 9); letters(c, "UTANG?", w / 2, 36, 38, "#7a4a6a"); letters(c, "BUKAS NA LANG", w / 2, 80, 26, "#4a3a4a", w - 40); });
    inCell(c, CELLS.ice, (w, h) => { c.fillStyle = "#d8eff4"; c.fillRect(0, 0, w, h); brush(c, [0, 0, w, h], 50, [rgba(120, 190, 215, 0.28), rgba(255, 255, 255, 0.4)], 50, 10); letters(c, "ICE TUBIG", w / 2, 50, 44, "#2f78a4", w - 30); letters(c, "ice candy · yelo", w / 2, 96, 24, "#5a8fa8"); });
    // Roof sheets: waves, seams, rust running down
    inCell(c, CELLS.yero, (w, h) => {
        for (let x = 0; x < w; x++) { const v = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 2 * 8); const l = Math.round(150 + v * 90); c.fillStyle = `rgb(${l},${l - 6},${l - 8})`; c.fillRect(x, 0, 1, h); }
        for (let i = 0; i < 26; i++) { const x = random() * w, y = random() * h * 0.8, l = 20 + random() * 90, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, rgba(150, 78, 46, 0.5)); g.addColorStop(1, rgba(150, 78, 46, 0)); c.fillStyle = g; c.fillRect(x, y, 4 + random() * 12, l); }
        c.fillStyle = rgba(130, 66, 44, 0.45); c.fillRect(0, h - 14, w, 14); c.fillStyle = rgba(40, 20, 50, 0.35); c.fillRect(0, 0, w, 5);
        brush(c, [0, 0, w, h], 70, [rgba(255, 235, 210, 0.13), rgba(90, 50, 70, 0.12)], 50, 7, Math.PI / 2);
    });
    inCell(c, CELLS.block, (w, h) => {
        c.fillStyle = "#cfc6c0"; c.fillRect(0, 0, w, h);
        for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) { const x = i * 128 + (r % 2 ? 64 : 0), l = 205 + random() * 38; c.fillStyle = `rgb(${l},${l - 6},${l - 10})`; c.fillRect(x + 3, r * 64 + 3, 122, 58); c.fillStyle = rgba(255, 250, 240, 0.4); c.fillRect(x + 3, r * 64 + 3, 122, 4); c.fillStyle = rgba(70, 45, 70, 0.22); c.fillRect(x + 3, r * 64 + 55, 122, 6); }
        brush(c, [0, 0, w, h], 160, [rgba(255, 248, 235, 0.16), rgba(90, 65, 80, 0.13)], 26, 6);
    });
    inCell(c, CELLS.planks, (w, h) => {
        for (let r = 0; r < 8; r++) {
            const l = 214 + random() * 34; c.fillStyle = `rgb(${l},${l - 5},${l - 12})`; c.fillRect(0, r * 32, w, 32);
            c.fillStyle = rgba(255, 250, 235, 0.5); c.fillRect(0, r * 32 + 1, w, 3); c.fillStyle = rgba(60, 30, 60, 0.4); c.fillRect(0, r * 32 + 27, w, 5);
            const seam = random() * w; c.fillStyle = rgba(60, 30, 60, 0.35); c.fillRect(seam, r * 32, 2, 32);
        }
        brush(c, [0, 0, w, h], 150, [rgba(255, 245, 225, 0.16), rgba(110, 70, 80, 0.14)], 60, 4);
    });
    // A window with curtains and somebody's lamp on inside
    inCell(c, CELLS.window, (w, h) => {
        c.fillStyle = "#4a3040"; c.fillRect(0, 0, w, h);
        const g = c.createRadialGradient(w * 0.56, h * 0.42, 8, w * 0.5, h * 0.5, w * 0.62); g.addColorStop(0, "#ffe2a4"); g.addColorStop(0.5, "#d9945c"); g.addColorStop(1, "#5a3644"); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (const s of [1, -1]) { c.save(); c.translate(s > 0 ? 0 : w, 0); c.scale(s, 1); for (let i = 4; i >= 0; i--) { const x = i * 18; c.fillStyle = i % 2 ? "#c3aed0" : "#e4d8e4"; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 20, 0); c.quadraticCurveTo(x + 18, h * 0.55, x * 0.62 + 16, h); c.lineTo(x * 0.62 - 2, h); c.quadraticCurveTo(x, h * 0.55, x, 0); c.fill(); } c.restore(); }
        brush(c, [0, 0, w, h], 60, [rgba(255, 230, 180, 0.12), rgba(70, 30, 70, 0.12)], 50, 8, 1.4);
    });
    inCell(c, CELLS.door, (w, h) => {
        c.fillStyle = "#e8ddd0"; c.fillRect(0, 0, w, h);
        for (const [x, y, ww, hh] of [[18, 22, 54, 118], [88, 22, 54, 118], [18, 164, 54, 130], [88, 164, 54, 130]] as const) { c.fillStyle = rgba(60, 30, 55, 0.42); c.fillRect(x, y, ww, hh); c.fillStyle = rgba(255, 246, 230, 0.55); c.fillRect(x + 4, y + 5, ww - 4, hh - 5); c.fillStyle = rgba(150, 115, 110, 0.35); c.fillRect(x + 8, y + 10, ww - 14, hh - 16); }
        brush(c, [0, 0, w, h], 90, [rgba(255, 245, 230, 0.15), rgba(90, 50, 60, 0.16)], 60, 5, Math.PI / 2);
    });
    // Strips of sachets that hang from the store's window
    inCell(c, CELLS.sachets, () => {
        for (let s = 0; s < 5; s++) for (let r = 0; r < 6; r++) { const x = s * 48, y = r * 32, color = GOODS[(s * 3 + 1) % GOODS.length]!; c.fillStyle = color; c.fillRect(x, y, 48, 32); c.fillStyle = rgba(255, 250, 235, 0.72); c.beginPath(); c.ellipse(x + 24, y + 17, 14, 8, -0.2, 0, 7); c.fill(); c.fillStyle = rgba(255, 255, 255, 0.4); c.fillRect(x, y, 48, 4); c.fillStyle = rgba(50, 20, 50, 0.4); c.fillRect(x, y + 29, 48, 3); }
    });
    inCell(c, CELLS.jar, (w, h) => { c.fillStyle = "#e6f0ee"; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = GOODS[i % GOODS.length]!; c.beginPath(); c.arc(random() * w, 34 + random() * (h - 34), 8, 0, 7); c.fill(); c.fillStyle = rgba(255, 255, 255, 0.5); c.beginPath(); c.arc(random() * w, 34 + random() * (h - 34), 2.5, 0, 7); c.fill(); } c.fillStyle = rgba(255, 255, 255, 0.45); c.fillRect(8, 0, 9, h); });
    inCell(c, CELLS.plaster, (w, h) => { c.fillStyle = "#efe9e2"; c.fillRect(0, 0, w, h); brush(c, [0, 0, w, h], 190, [rgba(255, 252, 244, 0.25), rgba(140, 105, 110, 0.12), rgba(120, 90, 70, 0.1)], 46, 9, 0.4); const g = c.createLinearGradient(0, h * 0.55, 0, h); g.addColorStop(0, rgba(110, 75, 80, 0)); g.addColorStop(1, rgba(110, 75, 80, 0.32)); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    // Jeepney and tricycle signs, all our own
    const board = (cell: Cell, back: string, text: string, size: number, color: string) => inCell(c, cell, (w, h) => { c.fillStyle = back; c.fillRect(0, 0, w, h); letters(c, text, w / 2, h / 2 + 1, size, color, w - 14); });
    board(CELLS.route, "#f3e6cc", "KALYE UNO · PALENGKE", 26, "#23605f"); board(CELLS.toda, "#f3e6cc", "KALYE TODA", 32, "#7a4a6a"); board(CELLS.plate, "#f4f2ea", "TBU 123", 32, "#3a4a58");
    board(CELLS.load, "#5f9488", "LOAD DITO", 46, "#fbf6e6");
    // The cart's sign. No dice here, so that everything painted after it stays as it was
    inCell(c, CELLS.fishball, (w, h) => { c.fillStyle = "#f3e8d2"; c.fillRect(0, 0, w, h); c.strokeStyle = "#c48a9e"; c.lineWidth = 5; c.strokeRect(5, 5, w - 10, h - 10); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#3f6f72"; c.font = "900 30px system-ui, sans-serif"; c.fillText("FISHBALL", w / 2, 25, w - 30); c.fillStyle = "#9a5f78"; c.font = "800 15px system-ui, sans-serif"; c.fillText("KIKIAM · SAMALAMIG", w / 2, 47, w - 40); });
});
atlas.anisotropy = 4;

type At = [number, number, number];
/** Moves a flat shape's picture coordinates into one cell of the sheet. */
function into(g: THREE.BufferGeometry, [x, y, w, h]: Cell): THREE.BufferGeometry {
    const uv = g.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 1.5 + uv.getX(i) * (w - 3)) / SIZE, 1 - (y + 1.5 + (1 - uv.getY(i)) * (h - 3)) / SIZE);
    return g;
}
const tinted = (g: THREE.BufferGeometry, tint: string) => { const c = new THREE.Color(tint), n = g.attributes.position!.count, colors = new Float32Array(n * 3); for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(colors, 3)); return g; };
const placed = (g: THREE.BufferGeometry, at: At, turn: At) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));

/** A painting from the sheet on a flat board. It looks along +z until it's turned. `at` is its middle. */
export function card(cell: Cell, w: number, h: number, at: At, tint = "#ffffff", turn: At = [0, 0, 0], split = 1): THREE.BufferGeometry {
    return placed(tinted(into(new THREE.PlaneGeometry(w, h, split, split).toNonIndexed(), cell), tint), at, turn);
}

/** A big surface covered with one painting again and again. Its pieces are small, so light and shadow can fall on it. */
export function cover(cell: Cell, w: number, h: number, tile: number, at: At, tint: string, turn: At = [0, 0, 0], pieces = 2): THREE.BufferGeometry[] {
    const all: THREE.BufferGeometry[] = [], m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
    for (let x = 0; x < w - 0.01; x += tile) for (let y = 0; y < h - 0.01; y += tile) {
        const ww = Math.min(tile, w - x), hh = Math.min(tile, h - y), g = new THREE.PlaneGeometry(ww, hh, pieces, pieces).toNonIndexed(), uv = g.attributes.uv!;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ww / tile, uv.getY(i) * hh / tile);
        all.push(tinted(into(g, cell), tint).translate(x + ww / 2 - w / 2, y + hh / 2 - h / 2, 0).applyMatrix4(m));
    }
    return all;
}

let white = new Float32Array(0);
/** A plain painted shape, for the same sheet. */
export function solid(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const n = g.attributes.position!.count;
    if (white.length < n * 2) { white = new Float32Array(n * 4); for (let i = 0; i < white.length; i += 2) { white[i] = (CELLS.plain[0] + 12) / SIZE; white[i + 1] = 1 - (CELLS.plain[1] + 12) / SIZE; } }
    g.setAttribute("uv", new THREE.BufferAttribute(white.subarray(0, n * 2), 2)); // shared by all of them: nobody changes it
    return g;
}
/** A round thing with a picture wrapped round it. */
export const wrapped = (cell: Cell, r: number, h: number, at: At, sides = 9) => placed(tinted(into(new THREE.CylinderGeometry(r, r, h, sides, 1, true).toNonIndexed(), cell), "#ffffff"), at, [0, 0, 0]);
export const put = (shape: THREE.BufferGeometry, color: string, at: At, turn: At = [0, 0, 0], low?: string) => solid(part(shape, color, { at, turn }, low));
