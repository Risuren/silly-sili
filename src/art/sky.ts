// The evening sky: a painted dome that is always as far away as the page can draw.
import * as THREE from "three";
import { canvasTexture, random } from "../paint.js";
import { HAZE, TO_SUN } from "./light.js";

export function sky(): THREE.Mesh {
    const W = 2048, H = 512, sun = (Math.atan2(TO_SUN.x, -TO_SUN.z) / (Math.PI * 2) + 1) % 1 * W;
    const map = canvasTexture(W, H, (c) => {
        const g = c.createLinearGradient(0, H, 0, 0); // bottom is the horizon, top is straight up
        for (const [at, color] of [[0, HAZE], [0.13, HAZE], [0.27, "#f3c795"], [0.4, "#eeab8f"], [0.54, "#cf96a4"], [0.7, "#a088b4"], [1, "#6f75ab"]] as const) g.addColorStop(at, color);
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (const x of [sun - W, sun, sun + W]) { const r = c.createRadialGradient(x, H * 0.42, 6, x, H * 0.55, 380); r.addColorStop(0, "rgba(255,240,196,.95)"); r.addColorStop(0.12, "rgba(255,222,160,.7)"); r.addColorStop(1, "rgba(255,190,130,0)"); c.fillStyle = r; c.fillRect(0, 0, W, H); }
        // Long clouds, lit from below
        c.lineCap = "round";
        for (let i = 0; i < 30; i++) {
            const x = random() * W, y = H * (0.2 + random() * 0.5), long = 90 + random() * 240;
            for (let k = 0; k < 26; k++) { const px = x + (random() - 0.5) * long, py = y + (random() - 0.5) * 34 * (1 - Math.abs(px - x) / long), low = py > y; c.strokeStyle = low ? "rgba(255,214,170,.17)" : "rgba(140,108,162,.14)"; c.lineWidth = 5 + random() * 13; for (const o of [-W, 0, W]) { c.beginPath(); c.moveTo(px + o, py); c.lineTo(px + o + 24 + random() * 50, py + random() * 2 - 1); c.stroke(); } }
        }
        // Roofs and coconut trees of the next barangay, pale in the haze
        c.fillStyle = "rgba(190,138,132,.5)";
        for (let x = 0; x < W;) { const w = 16 + random() * 30, h = 52 + random() * 34; c.beginPath(); c.moveTo(x, H); c.lineTo(x, H - h); c.lineTo(x + w * 0.5, H - h - 10 - random() * 8); c.lineTo(x + w, H - h); c.lineTo(x + w, H); c.fill(); x += w - 1; }
        c.strokeStyle = c.fillStyle = "rgba(172,120,126,.62)";
        for (let i = 0; i < 26; i++) {
            const x = random() * W, h = 95 + random() * 38, bend = (random() - 0.5) * 9;
            c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x, H - h / 2, x + bend, H - h); c.stroke();
            for (let k = 0; k < 8; k++) { const a = -0.35 + k / 7 * 3.84, r = 9 + random() * 4, dx = Math.cos(a), dy = Math.sin(a) * 2.2; c.beginPath(); c.moveTo(x + bend, H - h); c.quadraticCurveTo(x + bend + dx * r * 0.6, H - h - dy * r * 0.6 - 7, x + bend + dx * r, H - h - dy * r * 0.55 + 9); c.quadraticCurveTo(x + bend + dx * r * 0.5, H - h - dy * r * 0.5, x + bend, H - h + 2); c.fill(); }
        }
    });
    map.wrapS = THREE.RepeatWrapping;
    const material = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: map } },
        vertexShader: "varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }",
        fragmentShader: `uniform sampler2D map; varying vec3 vWay;
            void main() {
                vec3 w = normalize(vWay);
                float x = atan(w.x, -w.z) / 6.2831853, up = clamp(asin(clamp(w.y, -1.0, 1.0)) / 1.5707963, 0.0, 1.0);
                gl_FragColor = textureGrad(map, vec2(x, pow(up, 0.5)), vec2(dFdx(w.x) * 0.16, 0.0), vec2(0.0, dFdy(w.y) * 0.5));
                #include <colorspace_fragment>
            }`,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    return mesh;
}
