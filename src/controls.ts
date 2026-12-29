import { dontExtrapolate, Input, Vec2, type Devices } from "@purrnet/cheetah";
import { WALK } from "./tuning.js";

/** What a player presses. The page fills `move`, because which way is "forward" depends on its camera. */
export class Controls extends Input {
    move = Vec2.zero; // on the street: x is right (east), y is north
    look = new Vec2(0, 1); // the way the camera looks, on the same street: the Taya faces there
    @dontExtrapolate act = false;
    @dontExtrapolate power = false; // the Taya's second button
    @dontExtrapolate step = false; // a step of the errand's small game went well
    @dontExtrapolate slip = false; // or it went wrong
    @dontExtrapolate sakto = false; // or it went perfectly: that counts for two

    sample(devices: Devices) {
        if (devices.keyboard.space.down) this.act = true;
        if (devices.keyboard.e.down) this.power = true;
        // Walking is quiet. On a phone the page does the same when the stick is pushed halfway
        if (devices.keyboard.leftShift.pressed) this.move = this.move.scale(WALK);
    }
}
