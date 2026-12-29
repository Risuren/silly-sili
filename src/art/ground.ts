// The ground, painted once on a big sheet: a patched concrete road, dirt, grass, chalk, and every long shadow of the afternoon.
import * as THREE from "three";
import { baked, canvasTexture, random } from "../paint.js";
import type { Box } from "./dusk.js";
import { shade, TO_SUN } from "./light.js";

const HALF_X = 49, HALF_Z = 30;
type C2 = CanvasRenderingContext2D;
const phone = matchMedia("(pointer: coarse)").matches;

/** The outline around some points. */
function hull(points: [number, number][]): [number, number][] {
    points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list: [number, number][]) => { const out: [number, number][] = []; for (const p of list) { while (out.length > 1) { const a = out[out.length - 2]!, b = out[out.length - 1]!; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; out.pop(); } out.push(p); } out.pop(); return out; };
    return [...half(points), ...half([...points].reverse())];
}

function strokes(c: C2, x0: number, x1: number, z0: number, z1: number, many: number, colors: string[], long: number, wide: number, tilt = 0): void {
    c.save(); c.beginPath(); c.rect(x0, z0, x1 - x0, z1 - z0); c.clip(); c.lineCap = "round";
    for (let i = 0; i < many; i++) {
        const x = x0 + random() * (x1 - x0), z = z0 + random() * (z1 - z0), a = tilt + (random() - 0.5) * 0.7, l = long * (0.4 + random());
        c.strokeStyle = colors[Math.floor(random() * colors.length)]!; c.lineWidth = wide * (0.4 + random());
        c.beginPath(); c.moveTo(x, z); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5, z + Math.sin(a) * l * 0.5 + 0.08, x + Math.cos(a) * l, z + Math.sin(a) * l); c.stroke();
    }
    c.restore();
}
/** A shaky line, as if drawn by hand. */
function hand(c: C2, points: [number, number][], color: string, wide: number, shake = 0.05): void {
    c.strokeStyle = color; c.lineCap = "round"; c.lineWidth = wide; c.beginPath();
    points.forEach(([x, z], i) => { const last = points[i - 1]; if (!last) { c.moveTo(x, z); return; } const n = Math.max(1, Math.ceil(Math.hypot(x - last[0], z - last[1]) / 0.5)); for (let k = 1; k <= n; k++) c.lineTo(last[0] + (x - last[0]) * k / n + (random() - 0.5) * shake, last[1] + (z - last[1]) * k / n + (random() - 0.5) * shake); });
    c.stroke();
}
function crack(c: C2, x: number, z: number, way: number, long: number): void {
    const points: [number, number][] = [[x, z]];
    for (let l = 0; l < long; l += 0.35) { way += (random() - 0.5) * 1.1; x += Math.cos(way) * 0.35; z += Math.sin(way) * 0.35; points.push([x, z]); }
    hand(c, points, "rgba(70,50,66,.5)", 0.05); hand(c, points.map(([a, b]) => [a + 0.03, b + 0.04]), "rgba(255,236,214,.22)", 0.035);
}

function paintGround(c: C2): void {
    const flat = (x0: number, x1: number, z0: number, z1: number, color: string) => { c.fillStyle = color; c.fillRect(x0, z0, x1 - x0, z1 - z0); };
    const dirt = ["rgba(222,184,140,.28)", "rgba(140,100,80,.22)", "rgba(200,150,108,.26)", "rgba(170,140,96,.2)"], grass = ["rgba(132,142,82,.5)", "rgba(160,160,92,.42)", "rgba(104,120,76,.45)"], stone = ["rgba(255,236,216,.13)", "rgba(110,86,104,.12)", "rgba(200,176,166,.16)"];
    flat(-HALF_X, HALF_X, -HALF_Z, HALF_Z, "#b08e72");
    // The vacant lot, the back yards, the eskinita, the road, the court
    flat(-49, -21, -30, 30, "#b3906e"); strokes(c, -49, -21, -30, 30, 900, dirt, 1.8, 0.5); strokes(c, -49, -21, -30, 30, 800, grass, 0.7, 0.22, 1.2);
    flat(-21, 21, 7, 30, "#ab9170"); strokes(c, -21, 21, 7, 30, 600, dirt, 1.6, 0.45); strokes(c, -21, 21, 15, 30, 520, grass, 0.6, 0.2, 1.2);
    flat(-21, 21, -30, -7, "#ad968a"); strokes(c, -21, 21, -30, -7, 700, stone, 1.8, 0.5);
    flat(21, 49, -30, 30, "#86a096"); strokes(c, 21, 49, -30, 30, 900, ["rgba(180,205,190,.16)", "rgba(70,90,96,.14)", "rgba(200,190,160,.12)"], 2.2, 0.55);
    flat(-21.5, 21.5, -7, 7, "#b3a29c"); strokes(c, -21.5, 21.5, -7, 7, 900, stone, 2.4, 0.55);
    // Slabs, each a little different, and newer patches
    for (let i = 0; i < 9; i++) for (const s of [0, 1]) flat(-21.5 + i * 4.8, -21.5 + (i + 1) * 4.8, s ? 0 : -5.9, s ? 5.9 : 0, `rgba(${random() < 0.5 ? "255,232,208" : "92,70,92"},${(0.03 + random() * 0.07).toFixed(3)})`);
    for (const [x, z, w, d] of [[-7, 1.2, 2.6, 1.7], [6.8, -4.9, 2.1, 1.5], [14, 3.1, 3, 1.4], [-15, -4, 2.2, 1.6]] as const) { flat(x, x + w, z, z + d, "rgba(96,80,96,.3)"); strokes(c, x, x + w, z, z + d, 16, ["rgba(70,56,76,.25)", "rgba(180,160,160,.2)"], 1, 0.3); }
    for (let i = 1; i < 9; i++) hand(c, [[-21.5 + i * 4.8, -5.9], [-21.5 + i * 4.8, 5.9]], "rgba(80,58,76,.5)", 0.07, 0.03);
    hand(c, [[-21.5, 0], [21.5, 0]], "rgba(80,58,76,.42)", 0.06, 0.03);
    strokes(c, -21, 21, -4.2, -2.6, 110, ["rgba(80,62,80,.09)"], 4, 0.5); strokes(c, -21, 21, 2.4, 4, 110, ["rgba(80,62,80,.09)"], 4, 0.5);
    // The step along both rows of houses, with a gutter
    for (const s of [-1, 1]) { const a = s < 0 ? -7.05 : 6.05; flat(-21.5, 21.5, a, a + 1, "#c4b1a3"); strokes(c, -21.5, 21.5, a, a + 1, 200, ["rgba(255,240,220,.2)", "rgba(120,92,104,.16)"], 1.2, 0.25); for (let x = -21; x < 21; x += 1.6) hand(c, [[x, a], [x, a + 1]], "rgba(100,76,90,.3)", 0.04, 0.02); hand(c, [[-21.5, s * 5.95], [21.5, s * 5.95]], "rgba(70,50,72,.6)", 0.12, 0.03); hand(c, [[-21.5, s * 5.8], [21.5, s * 5.8]], "rgba(255,238,214,.28)", 0.06, 0.03); }
    for (const [x, z, a, l] of [[-3.5, 4.6, 0.4, 2.8], [3.6, 2.9, -0.5, 2.4], [8, -0.8, 2.5, 3], [-9.5, -1.5, 0.2, 3.4], [-13, 5, -0.8, 2], [17, -2, 1.7, 3], [3.2, -4.3, 0.3, 2.2]] as const) crack(c, x, z, a, l);
    // Weeds where nobody steps, dirt blown to the edges
    for (const z of [-5.95, 5.95, -7.02, 6.98]) for (let i = 0; i < 26; i++) { const x = -21 + random() * 42; strokes(c, x, x + 0.6, z - 0.14, z + 0.14, 7, grass, 0.2, 0.05, -1.5); }
    strokes(c, -22.5, -19.5, -7, 7, 90, dirt, 1.2, 0.4); strokes(c, 20.4, 22, -7, 7, 40, dirt, 1, 0.3);
    // Damp patch by the ice box, and a warm pool of light under the store's bulb
    c.fillStyle = "rgba(84,70,96,.3)"; for (const [x, z, a, b] of [[0.7, -3, 1.2, 0.5], [1.7, -3.4, 0.7, 0.3]] as const) { c.beginPath(); c.ellipse(x, z, a, b, 0.2, 0, 7); c.fill(); }
    // Chalk: piko, and a crooked sun some kid left
    const chalk = "rgba(250,244,236,.82)";
    for (let i = 0; i < 6; i++) { const x = 5.4 + i * 0.9; if (i === 2 || i === 4) { for (const z of [-2.55, -1.7]) hand(c, [[x, z], [x + 0.82, z], [x + 0.82, z + 0.82], [x, z + 0.82], [x, z]], chalk, 0.055, 0.035); } else hand(c, [[x, -2.12], [x + 0.82, -2.12], [x + 0.82, -1.3], [x, -1.3], [x, -2.12]], chalk, 0.055, 0.035); }
    hand(c, Array.from({ length: 15 }, (_, i) => [-5.2 + Math.cos(i / 14 * 6.28) * 0.42, 3.9 + Math.sin(i / 14 * 6.28) * 0.42]), "rgba(226,240,246,.6)", 0.05); for (let i = 0; i < 8; i++) hand(c, [[-5.2 + Math.cos(i * 0.785) * 0.56, 3.9 + Math.sin(i * 0.785) * 0.56], [-5.2 + Math.cos(i * 0.785) * 0.8, 3.9 + Math.sin(i * 0.785) * 0.8]], "rgba(226,240,246,.6)", 0.05);
    // The court's lines
    const line = "rgba(240,240,228,.75)"; hand(c, [[22, 0], [47.4, 0]], line, 0.14, 0.03); hand(c, [[34, -9], [34, 9]], line, 0.14, 0.03); hand(c, Array.from({ length: 33 }, (_, i) => [34 + Math.cos(i / 32 * 6.283) * 2.4, Math.sin(i / 32 * 6.283) * 2.4]), line, 0.14, 0.02);
}

const across = phone ? 2048 : 4096, down = Math.round(across * HALF_Z / HALF_X);
/** The floor of every street. The graphics card lays the shadows of this round over the painting, once: see `lay`. */
function makeFloor() {
    const painting = canvasTexture(across, down, (c) => { c.setTransform(across / HALF_X / 2, 0, 0, down / HALF_Z / 2, across / 2, down / 2); paintGround(c); });
    const shadows = document.createElement("canvas"); shadows.width = 1176; shadows.height = 720;
    const veil = new THREE.CanvasTexture(shadows);
    for (const t of [painting, veil]) { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; }
    const sheet = new THREE.WebGLRenderTarget(across, down, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: phone ? 4 : 8 });
    // Paint times shadow, then a warm wash over all of it, then the pool of light under the store's bulb
    const lay = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { painting: { value: painting }, veil: { value: veil } },
        vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `precision highp float; uniform sampler2D painting; uniform sampler2D veil; varying vec2 at;
            void main() {
                vec3 c = texture2D(painting, at).rgb * texture2D(veil, at).rgb;
                vec3 d = mix(sqrt(c), ((16.0 * c - 12.0) * c + 4.0) * c, step(c, vec3(0.25)));
                c = mix(c, c + vec3(1.0, 0.537, 0.02) * (d - c), 0.4);
                vec2 p = vec2(at.x - 0.5, 0.5 - at.y) * vec2(${2 * HALF_X}.0, ${2 * HALF_Z}.0);
                if (p.y > 1.9 && p.y < 6.9 && abs(p.x) < 4.0) c += vec3(0.47, 0.282, 0.094) * 0.55 * max(0.0, 1.0 - length(p - vec2(0.0, 2.6)) / 3.4);
                c = min(c, 1.0);
                gl_FragColor = vec4(mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, step(c, vec3(0.04045))), 1.0); // the sheet stores it as paint again
            }`,
    });
    const table = new THREE.Scene(), eye = new THREE.Camera(), page = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lay);
    page.frustumCulled = false; table.add(page);
    const shape = new THREE.PlaneGeometry(HALF_X * 2, HALF_Z * 2).rotateX(-Math.PI / 2);
    shape.setAttribute("color", new THREE.BufferAttribute(new Float32Array(12).fill(1.04), 3));
    const mesh = new THREE.Mesh(shape, baked(sheet.texture, 0.42)), made = { mesh, shadows, veil, fresh: true };
    let watched = false;
    mesh.onBeforeRender = (renderer) => {
        if (!watched) { watched = true; renderer.domElement.addEventListener("webglcontextrestored", () => { made.fresh = true; }); } // a phone can take the picture away in the background
        if (!made.fresh) return;
        made.fresh = false;
        const target = renderer.getRenderTarget();
        renderer.setRenderTarget(sheet); renderer.render(table, eye); renderer.setRenderTarget(target);
    };
    return made;
}
let floor: ReturnType<typeof makeFloor> | null = null;

/** The ground with the shadows of these boxes and trees. Always the same mesh: a new street only gets new shadows. */
export function ground(boxes: Box[], trees: { x: number; z: number }[]): THREE.Mesh {
    floor ??= makeFloor();
    // Shadows first, small and blurry: the kids ask this one whether they stand in the sun
    const wide = 588, deep = 360, small = document.createElement("canvas"), lx = -TO_SUN.x / TO_SUN.y, lz = -TO_SUN.z / TO_SUN.y;
    small.width = wide; small.height = deep;
    const s = small.getContext("2d", { willReadFrequently: true })!;
    s.fillStyle = "#fff"; s.fillRect(0, 0, wide, deep); s.setTransform(wide / HALF_X / 2, 0, 0, deep / HALF_Z / 2, wide / 2, deep / 2); s.fillStyle = "#000";
    for (const b of boxes) {
        const points: [number, number][] = [];
        for (const y of [b.y0, b.y1]) for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) points.push([x + lx * y, z + lz * y]);
        s.beginPath(); hull(points).forEach(([x, z], i) => i ? s.lineTo(x, z) : s.moveTo(x, z)); s.fill();
    }
    for (const t of trees) for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * 2.3; s.beginPath(); s.ellipse(t.x + lx * 4.3 + Math.cos(a) * r * 1.25, t.z + lz * 4.3 + Math.sin(a) * r, 0.42, 0.3, a, 0, 7); s.fill(); }
    const soft = document.createElement("canvas"); soft.width = wide; soft.height = deep;
    const sc = soft.getContext("2d", { willReadFrequently: true })!; sc.fillStyle = "#fff"; sc.fillRect(0, 0, wide, deep);
    for (let i = 0; i < 9; i++) { sc.globalAlpha = 1 / (i + 1); sc.drawImage(small, (i % 3 - 1) * 0.9, (Math.floor(i / 3) - 1) * 0.9); }
    const picture = sc.getImageData(0, 0, wide, deep), d = picture.data;
    Object.assign(shade, { light: new Uint8ClampedArray(wide * deep), wide, deep, halfX: HALF_X, halfZ: HALF_Z });
    const low = [122, 98, 146];
    for (let i = 0; i < wide * deep; i++) { const v = d[i * 4]!; shade.light[i] = v; for (let k = 0; k < 3; k++) d[i * 4 + k] = low[k]! + (255 - low[k]!) * v / 255; }
    sc.globalAlpha = 1; sc.putImageData(picture, 0, 0);

    const c = floor.shadows.getContext("2d")!, w = floor.shadows.width, h = floor.shadows.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.imageSmoothingQuality = "high"; c.drawImage(soft, 0, 0, w, h);
    // A soft dark edge where things stand
    c.setTransform(w / HALF_X / 2, 0, 0, h / HALF_Z / 2, w / 2, h / 2); c.globalCompositeOperation = "multiply"; c.fillStyle = "rgb(242,240,245)";
    for (const b of boxes) if (b.y0 < 0.5) for (let i = 1; i < 6; i++) { const o = i * 0.11; c.fillRect(b.x0 - o, b.z0 - o, b.x1 - b.x0 + o * 2, b.z1 - b.z0 + o * 2); }
    floor.veil.needsUpdate = true; floor.fresh = true;
    return floor.mesh;
}
