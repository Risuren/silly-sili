import { defineConfig } from "vite";
import purr from "@purrnet/vite";

// 30 ticks a second keeps phones cool: a phone re-runs several ticks per frame when it corrects a guess.
// A room never gives the place of someone who left to a new player, so it has many. The match itself seats ten: MOST_PLAYERS.
export default defineConfig({ plugins: [purr({ title: "Silly, Sili!", tickRate: 30, maxPlayers: 64 })] });
