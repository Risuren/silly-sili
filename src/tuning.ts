// Every number worth changing after a playtest. Distances are in street units, times in seconds.
// Keep these as plain literals: the match can't read a value the page computes.

// ---- The round
export const FILL_TO = 5; // bots join until there are this many players: 1 Taya and 4 kids. A lobby's leader can choose another number
export const MOST_PLAYERS = 10; // the seats in a match. maxPlayers in vite.config.ts is higher: it counts everyone who ever came
export const QUICK_WAIT = 20; // Quick Play: so long others can come before the round starts with bots
export const QUICK_LATE = 8; // but whoever comes last gets at least so long
export const QUICK_AGAIN = 12; // and between two rounds
export const ROUND_TIME = 480;
export const SHORT_TIME = 60; // with this much time left the gates open anyway
export const HOME_TIME = 75; // time to run home after the errands are done
export const RESULT_TIME = 8;
export const HEAD_START = 7; // the Taya counts first
// The song: one tick of the finger for each syllable, 14 in a song. Whoever a line ends on is safe; who is left is the Taya
export const TICK_TIME = 0.38; // about as fast as the kids in the recording: the files chant-*.mp3 are made for it
export const PICK_TIME = 0.38; // a rest after each kid who is safe: one more tick, so a line is 8 ticks and the claps go on
export const LEAD_TIME = 1.2; // the ring stands ready before the first word
export const LOAD_TIME = 8; // the song waits for everybody's street to be there, but not longer than this
export const LEFT_TIME = 1.6; // everybody looks at who is left
export const CARD_TIME = 3; // then everybody reads what they are
// What changes with the number of players is in Round.scale()

// ---- Running
export const STREET_X = 48; // half the street's length
export const STREET_Z = 29; // half its depth
export const BODY = 0.45; // a player's radius
export const KID_SPEED = 6.2;
export const TAYA_SPEED = 7.0; // faster than a kid in a straight line, so kids must use the walls, windows and crates
export const MINION_SPEED = 5.3;
export const BURN_SPEED = 1.3; // a kid with a burning mouth can only shuffle
export const GRIP = 0.42; // how much of the wanted speed is reached each tick: 1 is at once and stiff, 0.1 is ice
export const NIGHT_BOOST = 1.04; // the Taya, once the gates are open

// ---- Tagging
export const TAG_REACH = 1.4;
// The first touch only burns their lips and makes them run faster for a moment. The second one gets them.
export const STING_TIME = 35; // until their lips have cooled down again
export const STING_SAFE = 1.1;
export const BOOST_TIME = 1;
export const BOOST = 1.2;
export const REST_STING = 0.9; // after a touch the Taya slows down for a moment and can't touch anyone
export const REST_BURN = 0.8;
export const REST_SPEED = 0.6;
export const HOT_TIME = 3; // nobody can help a kid who was caught just now
export const TAGS_TO_TURN = 3;
export const BURN_TIME = 30;
export const GUARD_REACH = 7; // with the Taya this close, a burning kid's time runs slower: standing guard doesn't pay
export const GUARD_SLOW = 0.3;
export const HELP_REACH = 1.8; // a friend this close cools them down, with no button
export const WATER_REACH = 2; // water at a pump, a drum or the ice box cools them down too, but slowly
export const WATER_TIME = 6; // with one or two kids nobody may be left to help
export const WATER_TIME_ALONE = 9; // with more: a friend is much better
export const HELP_TIME = 2; // "tubig-tubig... malamig!"
export const CALL_WAIT = 2.5;
export const SAFE_TIME = 5; // after a rescue, can't be tagged
export const DASH_SPEED = 12.5;
export const DASH_TIME = 0.2;
export const DASH_AIM = 4.5; // a dash turns toward a kid this close in front

// ---- Ice tubig
export const ICE_START = 2;
export const ICE_MOST = 3;
export const ICE_REFILL = 22; // seconds for one new bag
export const ICE_REACH = 1.9;
export const THROW_SPEED = 17;
export const THROW_TIME = 0.75;
export const SLOW_TIME = 3.5;

// ---- Things in the way
export const HOP_KID = 0.36;
export const HOP_TAYA = 1.1;
export const KNOCK_REACH = 2.2;
export const KNOCK_STUN = 1.4; // a Taya hit by the falling crates
export const BREAK_TIME = 1.5; // a Taya kicking the crates away
export const SLIP_TIME = 1.0;
export const BREATH = 2; // so many quick jumps, through whatever it is. Then it's "Napagod!"...
export const BREATH_BACK = 8; // ...and one comes back after so many seconds without a jump
export const PUSH_TIME = 0.25; // out of breath they must really push into it: nobody climbs by accident
export const CORNER_FAST = 1.1; // round a corner and out of the Taya's sight: a kid runs so much faster...
export const CORNER_TIME = 1.2; // ...for so long
export const CORNER_AGAIN = 6; // from one to the next
export const CORNER_NEAR = 8; // only with the Taya this close behind
export const HOP_TIRED = 1.1; // out of breath a kid climbs as slowly as the Taya
export const HIDE_REACH = 1.5; // this close to a drum you can climb in
export const CHECK_REACH = 1.9; // and the Taya can look into it
export const CHECK_WAIT = 1.6;
export const RUSTLE_TIME = 0.9; // running through tall grass makes a noise this often

// ---- Errands. Each is a small game the page shows; the match counts its steps.
export const JOB_REACH = 1.9;
export const PUMPS = 16; // strokes of the pump handle
export const CLIPS = 6; // clothes on the line
export const SHOUTS = 2; // find the suka, then pay for it
export const POURS = 3; // from the bucket into the drum
export const FANS = 14; // moments with the grill just hot enough
export const LATCHES = 2; // the coop: push the door shut, then the latch
export const LEAVES = 6;
export const PLATES = 6; // spots of dirt on them
export const LOADS = 3; // numbers to type
export const WIRES = 8;
export const STONES = 4; // hits to get the slipper off the roof
export const APART = 25; // units between two of your own places, if it can be done
export const SHARE_REACH = 2; // this close to a friend you can take over an errand of theirs
export const STEP_WAIT = 0.25; // no two steps closer together than this
export const FUMBLE = 0.6; // hands stop for a moment after a mistake
export const GRAB_REACH = 1.8;
export const CHICKEN_SPEED = 7.8;
export const WATER_SPEED = 0.8; // a full bucket is heavy
export const DROP_OFF = 2.0; // how close to the door or the coop

// ---- How far each noise is heard
export const NOISE_PUMP = 10;
export const NOISE_PUMP_MISS = 24;
export const NOISE_CLIP_MISS = 16;
export const NOISE_SMALL = 14; // most mistakes
export const NOISE_CLANG = 30; // a stone on a yero roof
export const NOISE_SMOKE = 26; // the grill
export const NOISE_SHOUT = 45;
export const NOISE_DONE = 200; // a finished errand is heard everywhere...
export const DONE_BLUR = 7; // ...but only about where
export const NOISE_CLUCK = 14;
export const NOISE_KNOCK = 22;
export const NOISE_GRASS = 8;
export const NOISE_DRUM = 9; // climbing in or out
export const NOISE_TIME = 2.4;

// ---- The way for bots and for the yellow arrow
export const LINK_REACH = 16; // two points further apart than this are never joined directly
export const LINKS_A_TICK = 8; // points worked out each tick after a new street was laid

// ---- Both sides: quiet or fast
export const WALK = 0.55; // times the running speed, with Shift or the stick pushed halfway: no footprints, no sound
export const LOUD = 3.5; // moving faster than this leaves footprints and is heard

// ---- The Taya's tricks
export const CHASE_SIGHT = 14; // a chase is on while someone this close can be seen in front
export const CHASE_LOST = 4; // seconds out of sight that end it
export const GIGIL_ONE = 18; // so long a chase without a touch and the Taya gets a little faster...
export const GIGIL_TWO = 28; // ...and a little more
export const GIGIL_FAST = 1.04;
export const GIGIL_FASTER = 1.08;
export const TOUCHED_TIME = 10; // the Taya sees an errand pulse for so long after someone worked there
export const MESS_REACH = 2.2; // "Guluhin": spoiling an errand that somebody began
export const MESS_TIME = 2;
export const MESS_BLOCK = 15; // nobody can work there for so long
export const MESS_AGAIN = 60; // and it can't be spoiled again before this
export const HAGIS_WIND = 0.6; // winding up, which everybody can see
export const HAGIS_SLOW = 0.6; // times the speed while winding up
export const HAGIS_FAR = 9;
export const HAGIS_FAR_DUSK = 11; // from sunset on: half of the errands done
export const HAGIS_SPEED = 17;
export const HAGIS_WIDE = 1.5;
export const HAGIS_AIM = 0.7; // how far beside the look a kid may be and still be aimed at: 1 is straight ahead, 0.7 about 45 degrees
export const HAGIS_BEND = 0.22; // the powder turns so much toward them each tick
export const HAGIS_SLOWS = 1.2; // seconds a kid who was marked already runs slowly after a hit
export const HAGIS_WAIT = 25;
export const AMOY_TIME = 1.5; // sniffing, standing still
export const AMOY_FAR = 20;
export const AMOY_FAR_DUSK = 26;
export const AMOY_SHOW = 2; // seconds they can be seen through walls
export const AMOY_SHOW_DUSK = 3;
export const AMOY_WAIT = 35;
export const SHARED_WAIT = 1.5; // with two Tayas each power takes so many times longer to come back
export const BROKEN_WAIT = 6; // a power that was stopped halfway

// ---- The Tropa's tricks
export const DRINK_TIME = 8; // standing still at water cools burnt lips
export const CLEAN_TIME = 5; // after a rescue: no footprints
export const FAN_BEAT = 0.9; // a caught kid fans in rhythm: seconds from beat to beat
export const FAN_GOOD = 0.17; // this close to the beat counts
export const FAN_GAIN = 0.8; // seconds won
export const FAN_MOST = 8; // in all, each time you're caught
export const SLIPPERS = 2; // lying on the street each round
export const SLIPPER_REACH = 1.7;
export const SLIPPER_FAR = 8; // a slipper flies at a Taya this close by itself. From further away it can't be thrown
export const TRIP_TIME = 1.3; // the Taya stumbles over it, and stands still
export const TRIP_LATE = 0.4; // and can't dash for so long after getting up
export const TRIP_AGAIN = 9; // and can't stumble again before this

// ---- The end
export const BANG_REACH = 1.9;
export const BANG_TIME = 8; // banging until a gate opens. It remembers how far it was
export const BANG_MORE = 0.5; // a second pair of hands helps half as much
export const NANAY_TIME = 60; // Nanay counts down once a gate is open
export const CRAWL_REACH = 1.5; // the hole in the fence, for the last one
export const CRAWL_TIME = 2;
export const CLOSE_REACH = 2.2;
export const NOISE_MESS = 18;
export const NOISE_POWER = 24;
export const NOISE_DRINK = 9;
export const NOISE_BANG = 60;

// ---- Bots
export const LEAP_NEAR = 6; // a bot jumps only when the Taya is this close...
export const LEAP_LEAVE = 8; // ...and may go on until it is this far
