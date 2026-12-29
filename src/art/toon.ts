// How the kids are painted: soft clay with warm light on one side and purple shade on the other, cloth with its own
// weave and prints, a thin outline, and a real shadow that runs along on the ground.
import * as THREE from "three";
import type { Clothes } from "./cast.js";
import { SHADE, TO_SUN } from "./light.js";

const BEND = `
    #include <beginnormal_vertex>
    #include <morphinstance_vertex>
    #include <morphnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <morphtarget_vertex>
    #include <skinning_vertex>`;
/** The bandanas are part of every kid. The Taya wears both (1), a kid the Taya turned only the one on the forehead (0.6). */
/** Skin on the upper arms and legs is drawn a little further back than it is, so that it never shows through the clothes over it. */
const UNDER = `
float under(float part) {
#ifdef BARE
    return 0.0;
#else
    if (part < 0.5 || part > 1.5) return 0.0;
    vec4 arm = step(3.5, skinIndex) * step(skinIndex, vec4(5.5)), leg = step(9.5, skinIndex) * step(skinIndex, vec4(13.5)) + step(26.5, skinIndex) * step(skinIndex, vec4(28.5));
    return dot(arm, skinWeight) * 0.036 + dot(leg, skinWeight) * 0.045;
#endif
}
`;
const HIDE = `if ((part > 9.5 && part < 10.5 && taya < 0.5) || (part > 12.5 && taya < 0.9)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`;

const VERTEX = `
#include <common>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
${UNDER}
attribute vec4 paint; attribute float part; attribute vec3 rest; uniform float taya;
varying vec4 vPaint; varying vec3 vNormalW; varying vec3 vView; varying float vPart; varying vec3 vRest;
void main() {
    vPaint = paint; vPart = part; vRest = rest;
    ${BEND}
    vNormalW = normalize(mat3(modelMatrix) * objectNormal);
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    vView = cameraPosition - world.xyz;
    vec4 mvPosition = viewMatrix * world;
    mvPosition.xyz *= 1.0 + under(part) / max(0.3, -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    ${HIDE}
    #include <fog_vertex>
}`;

const FRAGMENT = `
#include <common>
#include <fog_pars_fragment>
uniform vec3 sun; uniform vec3 tint; uniform float tinted; uniform vec3 glow; uniform float lit; uniform vec3 colors[11]; uniform vec3 inkColor; uniform int design;
varying vec4 vPaint; varying vec3 vNormalW; varying vec3 vView; varying float vPart; varying vec3 vRest;
float bar(vec2 p, vec2 at, vec2 half_) { vec2 q = abs(p - at) - half_; return max(q.x, q.y); }
/** What is printed on the shirt. Below 0 is inside the print. */
float printed(vec3 r) {
    vec2 p = vec2(r.x, r.y);
    if (design == 1) return min(min(abs(r.y - 0.34), abs(r.y - 0.53)), abs(r.y - 0.72)) - 0.034;
    if (design == 4) return abs(r.y - 0.60) - 0.095;
    if (design == 2) { p.x *= r.z > 0.0 ? 1.0 : -1.0; float w = 0.032; return min(min(min(bar(p, vec2(0.0, 0.70), vec2(0.11, w)), bar(p, vec2(-0.08, 0.61), vec2(w, 0.11))), min(bar(p, vec2(0.0, 0.52), vec2(0.11, w)), bar(p, vec2(0.08, 0.43), vec2(w, 0.11)))), bar(p, vec2(0.0, 0.34), vec2(0.11, w))); }
    if (design == 3 && r.z > 0.0) { vec2 q = p - vec2(0.0, 0.56); float a = atan(q.x, q.y), s = 6.2831853 / 5.0; a = mod(a + s * 0.5, s) - s * 0.5; vec2 e = length(q) * vec2(cos(a), abs(sin(a))); return e.x * 0.6 + e.y * 0.95 - 0.105; }
    return 1.0;
}
void main() {
    int k = int(vPart + 0.5);
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0), v = normalize(vView);
    vec3 paint = vPaint.rgb * 2.0, base = vPaint.rgb;
    if (k == 3) { float d = printed(vRest), soft = fwidth(d) + 0.002; paint *= mix(inkColor, colors[3], smoothstep(-soft, soft, d)); base = paint; }
    else if (k >= 1 && k <= 9) base = colors[k] * paint;
    else if (k == 10 || k == 13) base = vec3(0.93, 0.13, 0.08) * vPaint.rgb;
    bool cloth = (k >= 3 && k <= 6) || k == 10 || k == 13;
    base = pow(max(base, 0.0), vec3(2.2));
    base = mix(base, tint * (0.35 + dot(base, vec3(0.3, 0.5, 0.2))), k == 11 || k == 12 ? tinted * 0.3 : tinted);
    float skin = k == 1 ? 1.0 : 0.0, hair = k == 2 ? 1.0 : 0.0, eye = k == 11 ? 1.0 : 0.0;
    // Light: the sun wraps around, the sky fills in from above, the warm street from below. Corners stay darker
    float ao = mix(0.35, 1.0, pow(vPaint.a, 1.25)), facing = dot(n, sun);
    float wrap = smoothstep(cloth ? -0.45 : -0.35, 0.95, facing) * lit * mix(0.55, 1.0, ao);
    vec3 ambient = mix(vec3(0.50, 0.35, 0.37), vec3(0.72, 0.63, 0.82), n.y * 0.5 + 0.5) * ao;
    vec3 light = ambient + vec3(1.02, 0.74, 0.42) * wrap;
#ifdef BARE
    light *= mix(vec3(0.52, 0.42, 0.50), vec3(1.0), smoothstep(-0.05, 0.75, dot(n, v))); // so close by, every finger has to look round
#endif
    light += skin * vec3(0.30, 0.06, 0.01) * (smoothstep(-0.55, 0.15, facing) * (1.0 - smoothstep(0.0, 0.7, facing))) * lit; // light goes a little way into skin
    vec3 color = base * mix(light, vec3(1.05), eye * 0.45);
    vec3 h = normalize(sun + v); float nh = clamp(dot(n, h), 0.0, 1.0), edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
    color += edge * (0.25 + 0.75 * clamp(facing + 0.5, 0.0, 1.0)) * (0.45 + 0.55 * lit) * ao * (base * (cloth ? 0.75 : 0.45) + vec3(0.13, 0.08, 0.06));
    color += (hair * pow(nh, 26.0) * 0.17 + skin * pow(nh, 18.0) * 0.06 + (k == 11 || k == 12 ? pow(nh, 90.0) * 0.5 : 0.0)) * vec3(1.0, 0.86, 0.68) * (0.35 + 0.65 * lit);
    gl_FragColor = vec4(color + glow, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
}`;

const fog = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog) as Record<string, THREE.IUniform>;
const raw = (hex: string) => { const c = new THREE.Color(hex).getHex(); return new THREE.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); };

/** What changes from kid to kid: the clothes, hot, frozen, standing in the shade, being the Taya. */
export interface Coat { tint: THREE.Color; tinted: { value: number }; glow: THREE.Color; lit: { value: number }; taya: { value: number }; wear: (clothes: Clothes) => void }
export function coat(): { material: THREE.ShaderMaterial; look: Coat } {
    const colors = Array.from({ length: 11 }, () => new THREE.Vector3(1, 1, 1)), inkColor = new THREE.Vector3(1, 1, 1), design = { value: 0 };
    const look: Coat = {
        tint: new THREE.Color("#ffffff"), tinted: { value: 0 }, glow: new THREE.Color(0), lit: { value: 1 }, taya: { value: 0 },
        wear(c) { c.colors.forEach((hex, i) => colors[i + 1]!.copy(raw(hex))); inkColor.copy(raw(c.ink)); design.value = c.print; },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: true, side: THREE.DoubleSide, uniforms: { ...fog(), sun: { value: TO_SUN }, tint: { value: look.tint }, tinted: look.tinted, glow: { value: look.glow }, lit: look.lit, taya: look.taya, colors: { value: colors }, inkColor: { value: inkColor }, design } });
    return { material, look };
}

/** The outline: the same shape a little fatter, seen from the inside. It keeps nearly the same thickness on the screen. */
export const inked = (color: string, wide: number, taya: number) => new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: true, uniforms: { ...fog(), ink: { value: new THREE.Color(color) }, wide: { value: wide }, taya: { value: taya } },
    vertexShader: `
        #include <common>
        #include <fog_pars_vertex>
        #include <morphtarget_pars_vertex>
        #include <skinning_pars_vertex>
${UNDER}
        attribute vec4 paint; attribute float part; uniform float wide; uniform float taya;
        void main() {
            ${BEND}
            float far = -(modelViewMatrix * vec4(transformed, 1.0)).z;
            transformed += normalize(objectNormal) * wide * clamp(far * 0.18, 0.45, 3.2);
            vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
#ifdef BARE
            mvPosition.xyz *= 1.0 + 0.006 / max(0.1, -mvPosition.z); // so close to the eye, a line between the fingers is welcome
#else
            mvPosition.xyz *= 1.0 + (0.022 + under(part)) / max(0.3, -mvPosition.z); // a little behind, so that no line shows inside a face
#endif
            gl_Position = projectionMatrix * mvPosition;
            if (part > 10.5 && part < 12.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // no lines around eyes and teeth
            ${HIDE}
            #include <fog_vertex>
        }`,
    fragmentShader: `
        #include <common>
        #include <fog_pars_fragment>
        uniform vec3 ink;
        void main() {
            gl_FragColor = vec4(ink, 1.0);
            #include <colorspace_fragment>
            #include <fog_fragment>
        }`,
});
/** Its shadow: the same shape pressed flat on the ground, away from the sun. */
export const pressed = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, depthFunc: THREE.LessDepth,
    uniforms: { slant: { value: new THREE.Vector2(TO_SUN.x / TO_SUN.y, TO_SUN.z / TO_SUN.y) }, shade: { value: new THREE.Color(SHADE) }, dark: { value: 0.4 }, ground: { value: new THREE.Vector4() }, screen: { value: new THREE.Vector4() } },
    vertexShader: `
        #include <common>
        #include <skinning_pars_vertex>
${UNDER}
        uniform vec2 slant; varying float vUp;
        void main() {
            #include <skinbase_vertex>
            #include <begin_vertex>
            #include <skinning_vertex>
            vec4 world = modelMatrix * vec4(transformed, 1.0);
            vUp = world.y;
            world.xz -= slant * max(0.0, world.y);
            world.y = 0.03;
            gl_Position = projectionMatrix * viewMatrix * world;
        }`,
    fragmentShader: `
        uniform vec3 shade; uniform float dark; uniform highp vec4 ground; uniform highp vec4 screen; varying float vUp;
        void main() {
            // The depth of the ground at this very pixel: arms, legs and body then land on one another only once
            highp vec2 at = (gl_FragCoord.xy - screen.xy) / screen.zw * 2.0 - 1.0;
            gl_FragDepth = clamp(-(ground.x * at.x + ground.y * at.y + ground.w) / ground.z * 0.5 + 0.5, 0.0, 1.0);
            gl_FragColor = vec4(shade, dark * (1.0 - 0.35 * clamp(vUp / 2.0, 0.0, 1.0)));
            #include <colorspace_fragment>
        }`,
});

const turned = new THREE.Matrix4();
/** Tells a shadow where the ground is on the screen. Call it right before the shadow is drawn. */
export function groundFor(material: THREE.ShaderMaterial, renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    turned.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert().transpose();
    (material.uniforms.ground!.value as THREE.Vector4).set(0, 1, 0, -0.03).applyMatrix4(turned);
    renderer.getCurrentViewport(material.uniforms.screen!.value as THREE.Vector4);
    material.uniformsNeedUpdate = true;
}
