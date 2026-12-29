// Fire, water drops and floating dust: all of it is one draw call.
import * as THREE from "three";
import { glow } from "./paint.js";
import { graphics } from "./art/quality.js";

const MOST = 500;

export class Sparks {
    readonly points: THREE.Points;
    private place = new Float32Array(MOST * 3);
    private tint = new Float32Array(MOST * 4);
    private size = new Float32Array(MOST);
    private speed = new Float32Array(MOST * 3);
    private life = new Float32Array(MOST);
    private span = new Float32Array(MOST).fill(1);
    private big = new Float32Array(MOST);
    private fall = new Float32Array(MOST);
    private next = 0;
    private skip = false;
    private material: THREE.ShaderMaterial;

    constructor() {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(this.place, 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute("tint", new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute("size", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
        this.material = new THREE.ShaderMaterial({
            uniforms: { map: { value: glow }, zoom: { value: 400 } },
            vertexShader: `attribute vec4 tint; attribute float size; uniform float zoom; varying vec4 vTint;
                void main() { vTint = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(size * zoom / max(0.5, -p.z), 180.0); gl_Position = projectionMatrix * p; }`,
            fragmentShader: `uniform sampler2D map; varying vec4 vTint;
                void main() { float a = texture2D(map, gl_PointCoord).a * vTint.a; gl_FragColor = vec4(vTint.rgb * a, a); }`,
            blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
        });
        this.points = new THREE.Points(g, this.material);
        this.points.frustumCulled = false;
    }

    /** One spark. `fall` pulls it down (water) or, below zero, lifts it (fire). */
    add(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color, size: number, seconds: number, fall: number): void {
        if (!graphics.sparks && (this.skip = !this.skip)) return;
        const i = this.next;
        this.next = (i + 1) % MOST;
        this.place.set([x, y, z], i * 3);
        this.speed.set([vx, vy, vz], i * 3);
        this.tint.set([color.r, color.g, color.b, 1], i * 4);
        this.big[i] = size;
        this.life[i] = this.span[i] = seconds;
        this.fall[i] = fall;
    }

    /** `height` is the picture's height in real pixels, so sparks keep their size on every screen. */
    update(dt: number, height: number, fov: number): void {
        this.material.uniforms.zoom!.value = height / (2 * Math.tan(fov * Math.PI / 360));
        for (let i = 0; i < MOST; i++) {
            const left = this.life[i] = Math.max(0, this.life[i]! - dt);
            const k = left / this.span[i]!;
            this.size[i] = left > 0 ? this.big[i]! * (0.4 + 0.6 * k) : 0;
            this.tint[i * 4 + 3] = Math.min(1, k * 1.6) * Math.min(1, (1 - k) * 8 + 0.2);
            this.speed[i * 3 + 1]! -= this.fall[i]! * dt;
            for (let a = 0; a < 3; a++) this.place[i * 3 + a]! += this.speed[i * 3 + a]! * dt;
        }
        for (const name of ["position", "tint", "size"]) this.points.geometry.attributes[name]!.needsUpdate = true;
    }
}
