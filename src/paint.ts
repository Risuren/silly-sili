// The painted look: one material for almost everything, with brush strokes, soft color changes and a glowing edge.
// Colors live in the shapes themselves (vertex colors), so a whole table of props is one draw call.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** A small picture made with code, so there is nothing to download. */
export function canvasTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext("2d")!);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 2; // sharper at low angles; more costs phones time
    return texture;
}

// Always the same "random" numbers, so everyone sees the same strokes
let seed = 7;
export const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Grey brush strokes that repeat without a seam. The material multiplies colors by it. */
const strokes = canvasTexture(256, 256, (c) => {
    c.fillStyle = "#808080";
    c.fillRect(0, 0, 256, 256);
    c.lineCap = "round";
    for (let i = 0; i < 900; i++) {
        const x = random() * 256, y = random() * 256, long = 14 + random() * 34, tilt = -0.5 + random() * 0.5;
        const shade = random() < 0.5 ? 60 : 200;
        c.strokeStyle = `rgba(${shade},${shade},${shade},${0.05 + random() * 0.12})`;
        c.lineWidth = 3 + random() * 9;
        for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
            c.beginPath();
            c.moveTo(x + ox, y + oy);
            c.lineTo(x + ox + Math.cos(tilt) * long, y + oy + Math.sin(tilt) * long);
            c.stroke();
        }
    }
});
strokes.colorSpace = THREE.NoColorSpace;
strokes.wrapS = strokes.wrapT = THREE.RepeatWrapping;

export interface PaintOptions {
    map?: THREE.Texture;
    /** How big the strokes are: lower is bigger. */
    scale?: number;
    /** How strongly the edges glow. */
    rim?: number;
    transparent?: boolean;
    opacity?: number;
}

export function paint({ map, scale = 0.22, rim = 0.5, transparent = false, opacity = 1 }: PaintOptions = {}): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({ vertexColors: !map, map: map ?? null, transparent, opacity });
    material.onBeforeCompile = (shader) => {
        shader.uniforms.strokes = { value: strokes };
        shader.uniforms.strokeScale = { value: scale };
        shader.uniforms.rim = { value: rim };
        shader.vertexShader = shader.vertexShader
            .replace("#include <common>", "#include <common>\nuniform float strokeScale;\nvarying vec2 vStroke;")
            .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStroke = (position.xz + position.y * vec2(0.83, 0.61)) * strokeScale;");
        shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", "#include <common>\nuniform sampler2D strokes;\nuniform float rim;\nvarying vec2 vStroke;")
            .replace("#include <color_fragment>", `#include <color_fragment>
                diffuseColor.rgb *= 0.55 + 0.9 * texture2D(strokes, vStroke).r;`)
            .replace("#include <opaque_fragment>", `
                float edge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
                outgoingLight += edge * rim * (diffuseColor.rgb * 0.7 + vec3(0.05, 0.07, 0.16));
                #include <opaque_fragment>`);
    };
    return material;
}

export interface Place { at?: [number, number, number]; turn?: [number, number, number]; size?: [number, number, number] | number }

/**
 * Gives a shape its painted colors: `color` at the top, sliding to a cooler, darker `low` at the bottom, as if light
 * came from above. Then moves it into place.
 */
export function part(shape: THREE.BufferGeometry, color: string, place: Place = {}, low?: string): THREE.BufferGeometry {
    const index = shape.index?.array, from = shape.attributes.position!.array, ways = shape.attributes.normal!.array, count = index ? index.length : from.length / 3;
    const { top, bottom } = toned(color, low), size = place.size ?? 1;
    const m = whole.compose(
        new THREE.Vector3(...(place.at ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(place.turn ?? [0, 0, 0]))),
        typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size)).elements, n = turned.getNormalMatrix(whole).elements;
    const at = new Float32Array(count * 3), normal = new Float32Array(count * 3), colors = new Float32Array(count * 3);
    let min = Infinity, max = -Infinity;
    for (let i = 1; i < from.length; i += 3) { const y = from[i]!; if (y < min) min = y; if (y > max) max = y; }
    const tall = Math.max(0.0001, max - min);
    for (let i = 0; i < count; i++) {
        const j = (index ? index[i]! : i) * 3, k = i * 3, x = from[j]!, y = from[j + 1]!, z = from[j + 2]!, a = ways[j]!, b = ways[j + 1]!, c = ways[j + 2]!;
        at[k] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!; at[k + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!; at[k + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
        const u = n[0]! * a + n[3]! * b + n[6]! * c, v = n[1]! * a + n[4]! * b + n[7]! * c, w = n[2]! * a + n[5]! * b + n[8]! * c, long = Math.sqrt(u * u + v * v + w * w) || 1;
        normal[k] = u / long; normal[k + 1] = v / long; normal[k + 2] = w / long;
        const up = Math.sqrt((y - min) / tall);
        colors[k] = bottom.r + (top.r - bottom.r) * up; colors[k + 1] = bottom.g + (top.g - bottom.g) * up; colors[k + 2] = bottom.b + (top.b - bottom.b) * up;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
}
const whole = new THREE.Matrix4(), turned = new THREE.Matrix3(), tones = new Map<string, { top: THREE.Color; bottom: THREE.Color }>();
/** The two colors a part slides between, a little greyer and warmer than they were asked for. */
function toned(color: string, low?: string): { top: THREE.Color; bottom: THREE.Color } {
    const key = `${color} ${low}`, ready = tones.get(key);
    if (ready) return ready;
    const top = new THREE.Color(color), bottom = low ? new THREE.Color(low) : top.clone().multiplyScalar(0.72).lerp(new THREE.Color("#5a4a8a"), 0.2);
    for (const c of [top, bottom]) { const grey = c.r * 0.3 + c.g * 0.6 + c.b * 0.1; c.lerp(new THREE.Color(grey, grey * 0.95, grey * 0.9), 0.14); c.lerp(new THREE.Color("#ffe8d0"), 0.035); }
    const made = { top, bottom };
    tones.set(key, made);
    return made;
}

/** Many parts as one shape. */
export const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts);

/** A round shape from its outline: pairs of [radius, height], bottom to top. */
export const lathe = (outline: [number, number][], sides = 16) => new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), sides);

/** A soft round glow, for lamps, shadows and particles. */
export const glow = canvasTexture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
});

export function halo(color: string, size: number, opacity: number): THREE.Sprite {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sprite.scale.setScalar(size);
    return sprite;
}

/**
 * Works out the light on something that never moves, once, and keeps it in its colors. Drawing it then costs almost
 * nothing, however many lights there are. The sums are the ones Three.js does for a Lambert material.
 */
export function bake(g: THREE.BufferGeometry, lights: THREE.Light[]): THREE.BufferGeometry {
    const p = g.attributes.position!, n = g.attributes.normal!;
    if (!g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    const colors = g.attributes.color!;
    const at = new THREE.Vector3(), face = new THREE.Vector3(), to = new THREE.Vector3(), sum = new THREE.Color(), one = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
        at.fromBufferAttribute(p, i);
        face.fromBufferAttribute(n, i).normalize();
        sum.setRGB(0, 0, 0);
        for (const light of lights) {
            let power = light.intensity / Math.PI;
            one.copy(light.color);
            if (light instanceof THREE.HemisphereLight) one.lerpColors(light.groundColor, light.color, face.y * 0.5 + 0.5);
            else if (light instanceof THREE.PointLight) {
                const away = to.copy(light.position).sub(at).length();
                const fade = Math.max(0, 1 - (away / light.distance) ** 4);
                power *= Math.max(0, face.dot(to.normalize())) * Math.max(away, 0.1) ** -light.decay * fade * fade;
            } else power *= Math.max(0, face.dot(to.copy(light.position).normalize()));
            sum.r += one.r * power; sum.g += one.g * power; sum.b += one.b * power;
        }
        colors.setXYZ(i, colors.getX(i) * sum.r, colors.getY(i) * sum.g, colors.getZ(i) * sum.b);
    }
    return g;
}

/** The material for baked things: their colors, a picture if they have one, and the brush strokes. */
/** Where small things open up, so that they never hide your kid: x, y, z of the kid, and how wide the hole is there. 0: nowhere. */
export const opening = { value: new THREE.Vector4() };
const OPEN = `
    if (opening.w > 0.0) {
        vec3 there = vAt - cameraPosition, kid = opening.xyz - cameraPosition;
        float far = length(kid), along = dot(there, kid) / far, aside = length(there - kid * (along / far)), wide = opening.w * along / far;
        // In front of the kid, and right before the lens. The edge is grainy instead of glassy: that costs nothing
        float gone = max((1.0 - smoothstep(wide * 0.7, wide, aside)) * (1.0 - smoothstep(far - 1.0, far - 0.45, along)), 1.0 - smoothstep(1.3, 2.4, length(there)));
        if (gone > 0.02 + 0.96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
    }`;

export function baked(map: THREE.Texture | null = null, scale = 0.22, opens = false): THREE.MeshBasicMaterial {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, map });
    material.customProgramCacheKey = () => `baked ${opens}`;
    material.onBeforeCompile = (shader) => {
        if (opens) {
            shader.uniforms.opening = opening;
            shader.vertexShader = shader.vertexShader.replace("#include <common>", "varying vec3 vAt;\n#include <common>").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
            shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "uniform vec4 opening;\nvarying vec3 vAt;\n#include <common>").replace("#include <color_fragment>", `${OPEN}\n#include <color_fragment>`);
        }
        shader.uniforms.strokes = { value: strokes };
        shader.uniforms.strokeScale = { value: scale };
        shader.vertexShader = shader.vertexShader
            .replace("#include <common>", "#include <common>\nuniform float strokeScale;\nvarying vec2 vStroke;")
            .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStroke = (position.xz + position.y * vec2(0.83, 0.61)) * strokeScale;");
        shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", "#include <common>\nuniform sampler2D strokes;\nvarying vec2 vStroke;")
            .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(strokes, vStroke).r;");
    };
    return material;
}
