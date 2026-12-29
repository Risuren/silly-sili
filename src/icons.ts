// Every small picture on the page, drawn in code: nothing to download, and sharp on any screen.
// Each one is built like a little toy: a thick dark edge around all of it, a darker side below, a face that goes from
// light to dark, and a shine. So a drawing is only a list of shapes; the edge, the side and the light come by themselves.

/** What the store sells, in the order of Errand.goods. The names of their pictures too. */
export const GOODS = ["toyo", "suka", "patis", "mantika"] as const;

const INK = "#231326", THICK = 1.9; // how far the darker side shows below the face
/** Light, middle and dark of each color. */
const TONE: Record<string, readonly [string, string, string]> = {
    white: ["#ffffff", "#f6ead2", "#c9a987"], red: ["#ff7b52", "#e8321d", "#9d1420"], yellow: ["#ffe866", "#ffbe1f", "#d9731a"], orange: ["#ffb14a", "#f47a1f", "#b8451a"],
    blue: ["#86dcff", "#2f9be8", "#1c5cab"], teal: ["#5fe0cb", "#1fa294", "#0d6668"], green: ["#a8e85a", "#4fae33", "#27701f"], brown: ["#d99a5b", "#a8622f", "#6b351c"],
    skin: ["#e8ab72", "#c47d49", "#8d4d2c"], grey: ["#d6dbe6", "#98a0b3", "#5f6680"], dark: ["#77697f", "#4a3d55", "#2e2238"], ice: ["#f2fdff", "#a9e6fa", "#5aaed6"], pink: ["#ffb8d0", "#f2719c", "#b83f70"], straw: ["#ffe9a8", "#eec15a", "#b97f2c"],
};
type Part = { d: string; tone: string; line?: number; flat?: boolean };
/** A solid shape; a thick line with round ends; and something painted on top, without an edge of its own. */
const s = (d: string, tone: string): Part => ({ d, tone });
const t = (d: string, tone: string, line = 3.4): Part => ({ d, tone, line });
const p = (d: string, tone: string, line = 0): Part => ({ d, tone, line, flat: true });
const shine = (d: string, line = 1.7): Part => p(d, "#ffffffd9", line);
const o = (x: number, y: number, r: number, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0z`;
const box = (x: number, y: number, w: number, h: number, r = 1.5) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
const gear = Array.from({ length: 8 }, (_, i) => [[-.27, 9.2], [-.19, 12.8], [.19, 12.8], [.27, 9.2]].map(([a, r]) => `${(16 + Math.cos(i * Math.PI / 4 + a!) * r!).toFixed(1)} ${(15 + Math.sin(i * Math.PI / 4 + a!) * r!).toFixed(1)}`).join("L")).join("L");
const star = (x: number, y: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => `${(x + Math.sin(i * Math.PI / 5) * (i % 2 ? r * .53 : r)).toFixed(1)} ${(y - Math.cos(i * Math.PI / 5) * (i % 2 ? r * .53 : r)).toFixed(1)}`).join("L")}z`;

const CHILI = [s("M19 8c6 2 7 9 3 14-4 5-10 7-18 5 7-2 10-5 11-10 1-4 0-8 4-9z", "red"), t("M21.5 7c-.5-2 .5-3.5 2.5-4.5", "green", 2.6), s("M15.5 9.5c0-4 9-5 11 0-2-.6-3 .8-5.5.3-2 1-3-.6-5.5-.3z", "green"), shine("M18.5 13c.6 4-1 7-3.5 9.5")];
const HOUSE = [s("M6 14h20v14H6z", "white"), s("M22 5h4v7h-4z", "brown"), s("M16 3 2.5 14.5l2 2.5L16 8l11.5 9 2-2.5z", "red"), s("M13 19h6v9h-6z", "brown"), p(o(17.3, 24, .8), "#ffd23d"), shine("M8 11.5 14.5 6")];
const SPEAKER = [s("M3 11.5h5l8-6.5v21l-8-6.5H3z", "white"), p("M8.5 12v7", "#c9a987", 1.4), shine("M12 10.5v3")];
const PHONE = (x: number, y: number, w: number, h: number) => [s(box(x, y, w, h, 2.6), "dark"), p(box(x + 2, y + 2.6, w - 4, h - 5.2, .8), "#7fd8f0")];
const FACE = [s(o(5.5, 17.5, 2.4), "skin"), s(o(26.5, 17.5, 2.4), "skin"), s("M6 14c0-7 20-7 20 0v5c0 6-5 9.5-10 9.5S6 25 6 19z", "skin")];
const HAND = "M12 27c-4-3-6-7-8.5-10-1.5-2.5 1.5-4 3.5-2l2.5 2.5L8.5 7.5c-.3-3 3.2-3.3 3.7-.4L13.5 13l.3-8.5c.2-3 3.7-2.8 3.8 0l.2 8.2 1.8-7.2c.8-2.7 4-2 3.6.8l-1.2 8 2.5-4.3c1.5-2.3 4-.8 3 1.6-1.5 4.4-2 7-3 11-1 5-8.5 7-12.5 4.4z";
const ICON: Record<string, Part[]> = {
    // The errands
    igib: [t("M9 6.5 23 4", "red", 3.2), s("M11 8h9v20h-9z", "green"), s("M18 13h8q2 0 2 2v4h-4v-2h-6z", "green"), s(box(8.5, 7, 14, 4, 1.5), "teal"), s(box(8, 25, 15, 4, 1.5), "teal"), p("M26 21.5c1.8 2.4 2 3.3 2 4a2 2 0 0 1-4 0c0-.7.2-1.6 2-4z", "#8fe0ff"), shine("M13.2 13.5v8")],
    sampay: [t("M2 5.5q14 4 28 0", "straw", 1.5), s("M11 8q5 4 10 0l8 4.5-3 6-3.5-1.5V28h-13V17L6 18.5l-3-6z", "blue"), p("M9.5 21h13M9.5 25h13", "#ffffffb0", 1.9), s(box(9, 3.5, 2.6, 6.5, 1), "yellow"), s(box(20.4, 3.5, 2.6, 6.5, 1), "yellow"), shine("M8 12.5l3-1.5")],
    suka: [s("M13 6h6v5c4 2 5 4 5 7.5V26q0 3-3 3H11q-3 0-3-3v-7.5c0-3.5 1-5.5 5-7.5z", "straw"), s(box(11.8, 2.5, 8.4, 5, 1.3), "red"), s("M8 17h16v7.5H8z", "white"), p("M11.5 19.3h9M11.5 22h6", "#1fa294", 1.7), shine("M12 14.5c-1 .6-1.5 1.2-1.7 2")],
    toyo: [s("M13 6h6v5c4 2 5 4 5 7.5V26q0 3-3 3H11q-3 0-3-3v-7.5c0-3.5 1-5.5 5-7.5z", "brown"), s(box(11.8, 2.5, 8.4, 5, 1.3), "red"), s("M8 17h16v7.5H8z", "white"), p("M11.5 19.3h9M11.5 22h6", "#e8321d", 1.7), shine("M12 14.5c-1 .6-1.5 1.2-1.7 2")],
    patis: [s("M13 6h6v5c4 2 5 4 5 7.5V26q0 3-3 3H11q-3 0-3-3v-7.5c0-3.5 1-5.5 5-7.5z", "orange"), s(box(11.8, 2.5, 8.4, 5, 1.3), "yellow"), s("M8 17h16v7.5H8z", "white"), p("M11.5 19.3h9M11.5 22h6", "#1c5cab", 1.7), shine("M12 14.5c-1 .6-1.5 1.2-1.7 2")],
    mantika: [s("M13 6h6v5c4 2 5 4 5 7.5V26q0 3-3 3H11q-3 0-3-3v-7.5c0-3.5 1-5.5 5-7.5z", "yellow"), s(box(11.8, 2.5, 8.4, 5, 1.3), "green"), s("M8 17h16v7.5H8z", "white"), p("M11.5 19.3h9M11.5 22h6", "#4fae33", 1.7), shine("M12 14.5c-1 .6-1.5 1.2-1.7 2")],
    manok: [s("M10 26v3M16 26v3", "orange"), s("M4 11c1 1 3 3 6 3 3.5 0 5-2 6-5 1-3 3-5 6-5 4 0 6 3 6 7 0 9-3 17-13 17-8 0-13-6-11-17z", "white"), s("M18.5 5.5c-1-4 2-4.5 3-2.3 1-2.2 4-1.5 3.3.8 2-.5 3 1.5 1 3-2-1.5-5-2-7.3-1.5z", "red"), s("M27.5 9l3.5 2-3.5 2.2z", "orange"), p("M9 18c1 4.5 7 5 9 .5", "#c9a987", 2.2), p(o(23.3, 9.7, 1.5), INK), s("M26 13.5q2.5 1.5.5 4-2.2-1-.5-4z", "red")],
    ihaw: [t("M8 22 5 29M24 22l3 7", "grey", 2), t("M2 12.5h28", "straw", 1.7), s(box(6, 8.5, 6, 7, 2.5), "brown"), s(box(13, 8.5, 6, 7, 2.5), "brown"), s(box(20, 8.5, 6, 7, 2.5), "brown"), s("M4 17h24c0 5-4 8-12 8S4 22 4 17z", "dark"), p("M9 20.5h14", "#ff9a3c", 2), p("M11 5.5q-2-2 0-4M20 5.5q-2-2 0-4", "#ffffffc0", 1.6), shine("M7.8 11h1.5M14.8 11h1.5M21.8 11h1.5")],
    uling: [s("M7 11h18c3 6 4 11 3 17-7 1.5-17 1.5-24 0-1-6 0-11 3-17z", "straw"), s("M8 8c0-3 3-5 5-4l3 1 4-1.5c3-.5 5 2 4.5 5l-1 3H9z", "dark"), s(box(7, 9.5, 18, 3.4, 1.5), "red"), s("M11 18l4-2 5 1.5 1 4-3.5 3.5-5-.5-2.5-3z", "dark"), p("M15 16.5l1 4 5 1M16 20.5l-3 3.5", "#a597b0", 1.2), shine("M12 6.5l2-.6")],
    walis: [t("M27.5 3.5 17 14", "brown", 3.2), s("M12 12.5l7.5 7.5C18 26 11 29 3 29.5 3.5 21.5 6 15 12 12.5z", "yellow"), p("M12 18 6.5 27M15 20.5l-5 7M9.5 17.5 5 24", "#b8651a", 1.4), s("M13.5 10.5l8 8-2.5 2.5-8.5-8z", "red"), shine("M13.8 13l5 5", 1.3)],
    hugas: [s(o(14, 15.5, 12), "white"), p(o(14, 15.5, 7.3), "#d9e6ea"), p(o(14, 15.5, 7.3), "#a9bcc6", 1.4), shine("M6 11.5q2-4 6-5"), s(box(15, 19, 14, 9.5, 2.5), "yellow"), s("M15 21.5q0-2.5 2.5-2.5h9q2.5 0 2.5 2.5v1.2H15z", "green"), s(o(26, 8.5, 3), "ice"), s(o(20.8, 4.8, 1.7), "ice"), shine("M25 7.6l.2-.2")],
    load: [s(box(7, 2.5, 18, 26, 3), "teal"), s(box(10, 6, 12, 8, 1.2), "green"), p("M12.5 11.5v-1M15.5 11.5V9.5M18.5 11.5V8.3", "#17440f", 1.8), ...[0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => p(box(10.3 + i * 4.2, 17 + j * 3.5, 3, 2.3, .8), "#ffffff"))), shine("M9.3 8v5")],
    kuryente: [s("M18.5 2.5 6 17.5h7.5L10.5 29.5 26 13.5h-8.5l5.5-11z", "yellow"), shine("M17.8 5.5 11 14")],
    tsinelas: [s("M10 3.5c7-2.5 13 3 13 10 0 5 2 7 1 11s-8 6.5-11.5 1.5C8.5 20 4 9 10 3.5z", "blue"), p("M10.8 6.5c4-1 7 2 7.2 7M14 24q3 2 5.5-.5", "#ffffffa0", 1.6), t("M13.5 8.5c-4 3-4 6.5-4 9M13.5 8.5c5 .5 7.5 4 8.8 8", "yellow", 2.6), s(o(13.5, 8.5, 1.3), "red")],
    // What you can do
    dash: [s("M14 6l14 9.5L14 25v-5.5H9v-8h5z", "yellow"), t("M3 10h3.5M2 15.5h3.5M3 21h3.5", "white", 2.6), shine("M16 10.5l5 3.5")],
    throw: [t("M19 11q3-6 9-5M28 6l-4-3.3M28 6l-3 4", "yellow", 2.4), s("M7 13h13l2 13q-8.5 4-17 0z", "ice"), s("M8.5 13 4.5 8l6.5 1 2.5-3L16 9l6.5-1-4 5z", "red"), p("M10 18l3 2-1 4", "#5aaed6", 1.5), shine("M9 16.5l-.6 5")],
    ice: [s("M7 13h18l2 13q-11 4.5-22 0z", "ice"), s("M9 13 4 7l8 1.5L16 4l4 4.5L28 7l-5 6z", "red"), s(box(9, 10.8, 14, 3.6, 1.5), "yellow"), p("M13 19l4 2.5-2 4.5M21 18.5l-1.5 3", "#5aaed6", 1.7), shine("M9 17.5l-.8 6")],
    knock: [s(box(3, 15, 14, 13, 1.5), "straw"), p("M4 21.5h12M10 16v11", "#a8622f", 1.7), s("M17.5 4.5 29 9.5l-5 12L12.5 16.5z", "brown"), p("M15 10.5l11 5M23 7l-5 12", "#6b351c", 1.5), t("M27 25l2.5 2.5M22.5 26l1 3", "white", 2.2), shine("M18.5 7l3 1.3")],
    grab: [s(HAND, "skin"), p("M12.5 21q4 2.5 8 .5", "#8d4d2c", 1.5), shine("M10.3 7.5l.7 4", 1.4)],
    pick: [s("M4 18l3-5h18l3 5v9.5H4z", "brown"), p("M8 15.5h16l1 3H7z", "#3b1c14"), s("M13 2.5h6v9h5l-8 8.5-8-8.5h5z", "yellow"), shine("M15 5v7"), shine("M6.5 21.5v3")],
    help: [s("M16 28C1 18.5 2.5 5 10 5q4 0 6 4 2-4 6-4C29.5 5 31 18.5 16 28z", "blue"), p("M16 11.5v9M11.5 16h9", "#ffffff", 3.6), shine("M6.5 12.5q.3-3 2.7-3.8")],
    call: [s("M7.5 19h6l2 8.5h-5z", "red"), s("M4 11.5h6.5L22 5v20l-11.5-6.5H4q-1.5 0-1.5-1.5v-4q0-1.5 1.5-1.5z", "yellow"), s(box(20.5, 3.5, 3.5, 23, 1.7), "red"), t("M27.5 11.5q2.5 3.5 0 7", "white", 2.2), shine("M12 13l5.5-3")],
    share: [t("M4 11h20M18.5 5l6 6-6 6", "yellow", 3.2), t("M28 22H8M13.5 28l-6-6 6-6", "blue", 3.2)],
    stop: [s("M11 3h10l8 7.7v9.6L21 28H11l-8-7.7v-9.6z", "red"), p("M11.5 11l9 9M20.5 11l-9 9", "#ffffff", 4), shine("M6 12.5l5.5-5.8")],
    walk: [s("M7 4c4.5-1 6.5 3 5.5 7.5-.3 3-1.5 4-4 4s-4-2-4-5S5 5 7 4zM6 18h7q0 5-3.3 5T6 18z", "white"), s("M20.5 9.5c4.5-1 6.5 3 5.5 7.5-.3 3-1.5 4-4 4s-4-2-4-5 .5-5.5 2.5-6.5zM19.5 23.5h7q0 5-3.3 5t-3.7-5z", "white")],
    drum: [s("M5.5 6.5v20q10.5 4.5 21 0v-20z", "blue"), p("M6 13q10 4 20 0M6 20q10 4 20 0", "#1c5cab", 2.2), s(o(16, 6.5, 10.5, 3.4), "teal"), p(o(16, 6.5, 7, 1.7), "#0b3247"), shine("M9 11v13")],
    // The Taya's
    hagis: [...CHILI, s(o(5, 9, 1.8), "orange"), s(o(10, 5, 2.3), "orange"), s(o(4, 17, 1.5), "orange")],
    amoy: [s("M13 3c1 7-5.5 11.5-7.5 17-1.3 4 2 6 5 5 2 4 8.5 4 10.5 1 4.5 0 6.5-4 3.5-8-3-4-4.5-10-3.5-15z", "skin"), p(o(11.5, 21.5, 2, 1.5), "#4a2018"), p(o(19.5, 21.5, 2, 1.5), "#4a2018"), shine("M15 8.5c.2 4-1 6.5-2.5 9")],
    gigil: [s("M15.5 2.5c1 6 9.5 9 9.5 17.5 0 6-4 9.5-9 9.5S7 26 7 20c0-4 2-6 4-9 1 2.5 2 3.5 3 3.5 1.5-3.5 1.5-7.5 1.5-12z", "red"), p("M16 14c1 3.5 5 4.5 5 9 0 3-2.3 5-5 5s-5-2-5-5c0-3.5 4-5 5-9z", "#ff9a2e"), p("M16 20c.6 2 2.5 2.5 2.5 4.8 0 1.7-1.1 2.7-2.5 2.7s-2.5-1-2.5-2.7c0-2 2-2.8 2.5-4.8z", "#ffe866")],
    taya: [...FACE, p("M9.5 17.5l4.5 2M22.5 17.5l-4.5 2", INK, 2.4), p(o(12.3, 20.8, 1.3), INK), p(o(19.7, 20.8, 1.3), INK), p("M12.5 25.5q3.5-2.5 7 0", INK, 1.8), s("M24.5 11.5l6-3-1.5 4.5 1.5 4.5-6-2z", "red"), s("M5 14.5C4.5 5.5 10 3 16 3s11.5 2.5 11 11.5C20 11.5 12 11.5 5 14.5z", "red"), p("M6 11.8q10-4 20 0", "#9d1420", 1.3), shine("M9.5 7.5q2-1.8 4.5-2")],
    tropa: [s("M14 28c0-6 3-8.5 7.5-8.5S29 22 29 28z", "green"), s(o(21.5, 13, 5), "skin"), s("M16.3 12.5c-1-8 11.5-8 10.5 0-3.5-2.5-7-2.5-10.5 0z", "dark"), s("M3 28.5c0-6.5 3-9 8-9s8 2.5 8 9z", "blue"), s(o(11, 13, 5.6), "skin"), s("M5.2 12.5C4 3.5 18 3.5 16.8 12.5c-4-2.7-7.6-2.7-11.6 0z", "dark"), shine("M8.5 7.8q1.5-1 3-.9", 1.3)],
    chili: CHILI,
    // What is what
    clock: [s(box(13, 1.5, 6, 4, 1.2), "red"), s(o(16, 17, 11.5), "red"), p(o(16, 17, 8), "#fffaf0"), p("M16 12v5.2l3.5 2", INK, 2.3), shine("M7.3 13q1.2-3 3.7-4.5")],
    home: HOUSE,
    gate: [t("M10.5 14v13M16 12.5v14.5M21.5 14v13", "yellow", 2.6), t("M8 14q8-6 16 0M8 22.5h16", "yellow", 2.4), s(box(2.5, 9, 5.5, 20, 1.2), "teal"), s(box(24, 9, 5.5, 20, 1.2), "teal"), s(o(5.2, 6, 2.4), "red"), s(o(26.8, 6, 2.4), "red"), shine("M5 12.5v9")],
    noise: [...SPEAKER, t("M20.5 11q3.5 4.5 0 9M25 7.5q6.5 8 0 16", "red", 2.8)],
    water: [s("M16 2.5c4 7 9.5 10.5 9.5 17a9.5 9.5 0 0 1-19 0c0-6.5 5.5-10 9.5-17z", "blue"), shine("M10.5 19.5q.3 4 4 5", 2.3)],
    // One finger that touches: the pointing finger next to the thumb, the others rolled up
    touch: [t("M11 21.5 4.4 15.6", "skin", 4.4), s(box(22.2, 13.6, 4.8, 9, 2.3), "skin"), s(box(17.8, 12.3, 5, 10, 2.4), "skin"), s(box(13.3, 11.6, 5.1, 10, 2.5), "skin"), s("M8.2 4.9a2.8 2.8 0 0 1 5.6 0V17.2q0 1.8 1.8 1.8H27v2.4c0 4-2.2 6.6-5 6.6h-8.4c-3.4 0-5.4-3-5.4-6.4z", "skin"), p(box(9.6, 3.6, 2.8, 3.4, 1.3), "#f8dcc0"), p("M9.6 12.4h2.6", "#8d4d2c", .9), s(box(10.6, 26.2, 13.6, 4.4, 1.4), "teal"), shine("M10 9.4v1.4", 1.2)],
    // The same hand for the song, whole: it is turned to all sides there
    point: [t("M11.6 19.8 5.6 14.6", "skin", 4.2), s(box(21.4, 13.2, 4.5, 8, 2.2), "skin"), s(box(17.3, 12.1, 4.7, 9, 2.3), "skin"), s(box(13.2, 11.5, 4.8, 9, 2.4), "skin"), s("M8.6 5.4a2.7 2.7 0 0 1 5.4 0V16.6q0 1.6 1.6 1.6H25.9v2c0 3.6-2 5.8-4.6 5.8h-7.6c-3.2 0-5.1-2.8-5.1-5.9z", "skin"), p(box(9.9, 4, 2.8, 3.2, 1.3), "#f8dcc0"), s(box(10.8, 23.8, 13, 4.2, 1.4), "teal")],
    check: [t("M5.5 16.5l7 7.5L26.5 7", "green", 5), shine("M7 16.5l5.3 5.5M14.5 19.5 25 7", 1.3)],
    star: [s(star(16, 16, 13.5), "yellow"), shine("M9.5 13.5l3.8-.6 1.6-3.2")],
    eye: [s("M2 15.5C9 5 23 5 30 15.5 23 26 9 26 2 15.5z", "white"), p(o(16, 15.5, 6), "#1fa294"), p(o(16, 15.5, 3), INK), p(o(18.2, 13.3, 1.5), "#ffffff")],
    lock: [t("M10.5 15v-4q0-6.5 5.5-6.5t5.5 6.5v4", "grey", 3.2), s(box(6, 14, 20, 14, 2.5), "yellow"), p("M16 19.5v4", INK, 3), shine("M9 17v4")],
    // The page: puffy signs, for on the buttons
    play: [s("M9 5.5q0-3 2.7-1.5l15 9.5q2 1.5 0 3l-15 9.5Q9 27.5 9 24.5z", "white")],
    lobby: [t("M7 15v12.5M25 15v12.5", "brown", 2.4), s(box(4, 18, 24, 5.5, 1.2), "straw"), s("M6 4h20l3.5 8.5H2.5z", "red"), p("M11.8 4h4.2l-.3 8.5H9.2zM20.2 4H26l3 8.5h-6.5z", "#fff6e2"), s("M2.5 12h27q-.3 3.5-3.4 3.5T22.7 13q-.3 2.5-3.4 2.5T16 13q-.3 2.5-3.4 2.5T9.3 13q-.3 2.5-3.4 2.5T2.5 12z", "red")],
    code: [s("M5 9h22q2 0 2 2v3q-2.5.5-2.5 2.5T29 19v3q0 2-2 2H5q-2 0-2-2v-3q2.5-.5 2.5-2.5T3 14v-3q0-2 2-2z", "yellow"), p("M12 10.5v12", "#b8651a", 1.5), p(star(20, 16.3, 5), "#fff6e2"), shine("M6 11.5h3")],
    how: [t("M10.5 10.5q0-6 5.7-6t5.7 5.5q0 3.3-3.3 5-2.4 1.3-2.4 4", "white", 5), s(o(16.2, 26, 2.7), "white")],
    invite: [s("M2.5 28c0-7 3.5-10 9.5-10s9.5 3 9.5 10z", "teal"), s(o(12, 11, 6), "skin"), s("M5.7 11c-1.5-9.5 14-9.5 12.6 0-4.3-3-8.3-3-12.6 0z", "dark"), t("M25.5 7.5v9M21 12h9", "yellow", 3.2)],
    back: [s("M14.5 4.5v6H28v10H14.5v6L3 15.5z", "white")],
    leave: [s("M5 3.5h15v25H5z", "brown"), p("M8 6.5h9v9H8z", "#6b351c"), s(o(16.5, 19, 1.2), "yellow"), s("M22 9.5l8 7-8 7v-4h-7v-6h7z", "white")],
    menu: [t("M7 7.5h18M7 15.5h18M7 23.5h18", "white", 4.2)],
    full: [t("M5 11.5V5h6.5M20.5 5H27v6.5M27 20v6.5h-6.5M11.5 26.5H5V20", "white", 4)],
    turn: [...PHONE(3, 15, 18, 12.5), t("M11 7.5q10-5 14.5 6M25.5 14.5l4-4.5M25.5 14.5l-5.5-3", "yellow", 2.8)],
    sound: [...SPEAKER, t("M20.5 11q3.5 4.5 0 9M25 7.5q6.5 8 0 16", "white", 2.8)],
    quiet: [...SPEAKER, t("M21 11.5l8 8M29 11.5l-8 8", "red", 3.2)],
    settings: [s(`M${gear}zM11.5 15a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0z`, "white")],
    leader: [s("M4 9l6.5 5L16 5l5.5 9L28 9l-2.5 15.5h-19z", "yellow"), p("M7.5 21h17", "#d9731a", 2), p(o(16, 17, 2), "#e8321d"), shine("M7.3 13l.8 4")],
    bot: [t("M16 9V5", "grey", 2.2), s(o(16, 4, 2), "red"), s(box(2.5, 14, 4, 8, 1.5), "grey"), s(box(25.5, 14, 4, 8, 1.5), "grey"), s(box(5.5, 8.5, 21, 19, 4), "blue"), p(box(8.5, 12, 15, 9, 3), "#12304f"), p(o(12.5, 16.5, 1.9), "#8ff5ff"), p(o(19.5, 16.5, 1.9), "#8ff5ff"), p("M12.5 24.2h7", "#1c5cab", 1.8)],
    clothes: [s("M10.5 4.5q5.5 5 11 0L30 10l-4 6.5-3-1.2V28H9V15.3l-3 1.2L2 10z", "pink"), p("M9.5 19.5h13", "#ffffffc0", 2.6), shine("M6.5 10l3.5-2.3")],
    away: [t("M4 13.5Q16 2.5 28 13.5M9.5 19q6.5-6 13 0", "white", 3.4), s(o(16, 24.5, 2.5), "white"), t("M6 26 26 6", "red", 3.2)],
};

/** One drawing as SVG text. The numbers in it make it 36 wide, so the dark edge fits around everything. */
function draw(name: string): string {
    const parts = ICON[name] ?? [], used = new Set<string>();
    const stroke = (part: Part, color: string, more: number, y: number) => `<path d="${part.d}" transform="translate(0 ${y})" fill="${part.line ? "none" : color}" fill-rule="evenodd" stroke="${color}" stroke-width="${(part.line ?? 0) + more}"/>`;
    let edge = "", inside = "";
    for (const part of parts) {
        if (part.flat) { inside += `<path d="${part.d}" ${part.line ? `fill="none" stroke="${part.tone}" stroke-width="${part.line}"` : `fill="${part.tone}" stroke="none"`}/>`; continue; }
        const [light, middle, dark] = TONE[part.tone]!, soft = part.line ? 0 : 1.2; // a little rounder than drawn
        edge += stroke(part, INK, soft + 4.4, 0) + stroke(part, INK, soft + 4.4, THICK);
        inside += stroke(part, INK, soft + 2.1, 0) + stroke(part, INK, soft + 2.1, THICK * .8) + stroke(part, dark, soft, THICK);
        if (part.line) inside += stroke(part, middle, 0, 0) + `<path d="${part.d}" transform="translate(0 ${-part.line * .17})" fill="none" stroke="${light}" stroke-width="${part.line * .5}"/>`;
        else { used.add(part.tone); inside += stroke(part, `url(#${part.tone})`, soft, 0); }
    }
    const light = [...used].map((tone) => { const [a, b] = TONE[tone]!; return `<linearGradient id="${tone}" x1=".3" y1="0" x2=".62" y2="1"><stop offset=".08" stop-color="${a}"/><stop offset=".62" stop-color="${b}"/></linearGradient>`; }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2.5 36 36" width="144" height="144" stroke-linejoin="round" stroke-linecap="round"><defs>${light}</defs>${edge}${inside}</svg>`;
}
const drawn = new Map<string, string>();
/** A drawing is used as one picture, not as many shapes: that's lighter for a slow phone. */
export function address(name: string): string {
    let url = drawn.get(name);
    if (!url) drawn.set(name, url = `data:image/svg+xml,${encodeURIComponent(draw(name))}`);
    return url;
}

/** A picture by name. `size` in pixels. */
export const icon = (name: string, size = 24) => `<img class="ic" src="${address(name)}" width="${size}" height="${size}" alt="" draggable="false">`;
/** Puts a picture into an element, only when it's another one than before. */
export function setIcon(el: HTMLElement, name: string, size = 24): void {
    if (el.dataset.now === name) return;
    el.dataset.now = name;
    el.innerHTML = name ? icon(name, size) : "";
}

/** A tilted plate to press, in one of the colors: two tones, a cut of light, and a dark side below. Stretches to any size. */
function plate(tone: string, flip = false): string {
    const [light, middle, dark] = TONE[tone]!;
    return picture(200, 60, `<g${flip ? ' transform="translate(200 0) scale(-1 1)"' : ""}><path d="M3 9 197 3 192 55 8 57z" fill="${INK}" stroke="${INK}" stroke-width="5" vector-effect="non-scaling-stroke"/><path d="M3 9 197 3 192 50 8 53z" fill="${dark}"/><path d="M3 9 197 3 193.5 43 7 46z" fill="${middle}"/><path d="M3 9 197 3 195 24 150 31 104 21 52 31 5 23z" fill="${light}" opacity=".5"/><path d="M7 11.5 193 5.5 192.7 9 7.300 15z" fill="#fff" opacity=".6"/></g>`);
}
const picture = (w: number, h: number, inside: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" stroke-linejoin="round">${inside}</svg>`)}")`;
/** The big sign behind a menu, with wide rays like a sari-sari store's paint. */
const panel = (a: string, b: string, c: string) => picture(200, 200, `<path d="M2 6 198 2 195 197 5 198z" fill="${a}" stroke="${INK}" stroke-width="6" vector-effect="non-scaling-stroke"/><path d="M2 6 198 2 197 70 150 45 95 95 45 50 3.5 90z" fill="${b}"/><path d="M5 198 4 168 60 140 120 175 195.5 130 195 197z" fill="${c}"/>`);
/** The thin dark strip behind words in a round. */
const STRIP = picture(100, 30, `<path d="M3 1h96l-4 28H1z" fill="#1f1229" opacity=".68"/>`);

/** Everybody's errands: a slanted bar with a piece for each. The ones that are done are lit. */
export const pieces = (done: number, of: number) => `<svg viewBox="0 0 ${of * 10 + 8} 24" preserveAspectRatio="none" aria-hidden="true"><path d="M7 1h${of * 10}l-5 22H1z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${Array.from({ length: of }, (_, i) => `<g transform="translate(${i * 10} 0)">${i < done ? '<path d="M7.5 3h8.6l-4 18H3.5z" fill="#f79a1f"/><path d="M7.5 3h8.6l-2.200 10H5.300z" fill="#ffd23d"/><path d="M7.7 4.5h6.5" stroke="#fff6c8" stroke-width="1.6"/>' : '<path d="M7.5 3h8.6l-4 18H3.5z" fill="#57466b"/>'}</g>`).join("")}</svg>`;

/** Fills every `data-ic="name size"` of the page, and gives the style sheet its plates, signs and strips. */
export function setUpIcons(): void {
    for (const el of document.querySelectorAll<HTMLElement>("[data-ic]")) { const [name, size] = el.dataset.ic!.split(" "); el.innerHTML = icon(name!, Number(size ?? 24)); }
    const set = (name: string, value: string) => document.documentElement.style.setProperty(`--${name}`, value);
    for (const tone of ["red", "blue", "green", "teal", "dark", "white"]) set(`p-${tone}`, plate(tone));
    set("p-yellow", plate("yellow", true));
    set("panel", panel("#3d2470", "#4c2f88", "#321c5c"));
    set("strip", STRIP);
}
