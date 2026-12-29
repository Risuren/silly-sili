![Silly, Sili!](docs/banner.jpg)

# Silly, Sili!

A Filipino street game of tag for 2 to 10 players, in the browser. One player is the **Taya**, with chili on their hands. The others are the **Tropa**: finish the errands on the street, save friends who got caught, and run home.

**Play it: https://silly-sili.vercel.app**

- Quick Play with people online, or a lobby with friends by link or code. Bots fill the empty places.
- Works with a keyboard, a gamepad and on phones (hold them sideways).

## Run it

You need Node.js 20 or newer.

```sh
npm install
npm run dev
```

`npm run build` makes the page in `dist`. For online rooms on your own site, make a free project on [purrnet.dev](https://purrnet.dev), copy `.env.example` to `.env` and put the project's **public** key in it.

## How it works

Every player's machine runs the same match, and only button presses travel between them. [PurrNet Cheetah](https://purrnet.dev) compiles the match to WebAssembly and keeps everybody in step; [Three.js](https://threejs.org) draws it.

| File | What it does |
|---|---|
| `src/round.ts`, `kid.ts`, `tricks.ts`, `street.ts` | the match: rules, players, tricks and the street |
| `src/bots.ts` | the bots |
| `src/tuning.ts` | every number worth changing |
| `src/online.ts` | Quick Play |
| `src/main.ts`, `hud.ts`, `menu.ts` | what you see |

## License

The code is under the [MIT license](LICENSE). **Not included:** the recorded voices, the ElevenLabs voices, the name "Silly, Sili!" and its logo. Please don't reuse them. [Where the sounds come from](public/sounds/CREDITS.md). The fonts are under the SIL Open Font License, beside each font.
