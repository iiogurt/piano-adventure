# Controllers

The game can be finished with keys only. Other controls add expression and comfort.

## Arturia KeyLab 88 mk3

Select a **User program** on the keyboard. The numbers below are its defaults in the [Arturia manual 1.0.0](https://dl.arturia.net/products/keylab-88-mk3/manual/keylab-88-mk3_Manual_1_0_0_EN.pdf). Arturia and DAW programs can send other numbers.

| Control | Sends | In the game now | Planned |
| --- | --- | --- | --- |
| 88 keys | Notes with velocity | Playing, soft and loud | |
| Key pressure | Channel pressure | Measures tension after a note sounds (Ease) | The Clench feeds on it |
| Any E | Note | Talks to whoever is near | |
| White keys C to B | Notes | Choose answers, moves and goods. The key is shown on each button. C sharp and D sharp move the frame, F sharp takes the framed answer | |
| Pads 1 to 12 | Channel 10, notes 44–47, 40–43, 36–39 | Walk with 2 (up), 5, 6, 7 (left, down, right). Any other pad talks. Pads 1 to 8 also choose answers. During a show, pads 1 to 4 send the beat, the bass, the chords or the answers to rest and call them back. In the menu, 5 and 7 change the page, 2 and 6 move, 8 presses. Drums while you perform. In Mill Drummer, 1 to 4 are the low drum and the rest the high one | Kit's rhythms, Banks B to D as drum kits |
| Faders 1 to 9 | CC 73, 75, 79, 72, 80, 81, 82, 83, 85 | 1 piano, 2 music, 3 voices and answers of the world, 4 beat, 9 overall | Conducting an orchestra |
| Knobs 1 to 9 | CC 74, 71, 76, 77, 93, 18, 19, 16, 17 | 1 brightness | Tuning puzzles, sound design at camp |
| Mod wheel | CC 1 | Lantern light | Light puzzles |
| Pitch wheel | Pitch bend | Not used | Bending strings |
| Sustain pedal | CC 64 | Pedal, and pedal lessons | |
| Expression pedal | CC 11 | Overall level | Swells |
| Play, Stop, Loop, Metronome | Notes 94, 93, 86, 89 on the DAW port | Hear the phrase or take the framed answer, leave, try again, another beat | |
| Tap | Teach it in the menu | Tempo | |

**Still to check on a real KeyLab:** the names of its MIDI ports, and the transport buttons. The button numbers are the standard ones of the Mackie Control protocol, which the manual names but does not list. If a button does nothing, teach it in the menu.

## Smaller or simpler controllers

| Missing | What happens |
| --- | --- |
| Fewer keys | Music moves by whole octaves to fit. With 32 keys or fewer, any octave counts |
| Pads | Walk with the mouse or arrow keys |
| Faders and knobs | The mix stays balanced for you |
| Sustain pedal | Pedal steps are skipped |
| Key pressure | Tension is not judged |
| Buttons | Everything is on screen |

## Teach a control

In **Menu, Instrument**, choose a job, press **Teach**, then touch the control. Taught jobs win over the profile and are saved in the browser.

## Your touch

Keyboards differ a lot in how velocity feels. **Learn my touch** asks for five soft and five loud notes and sets the limits for you.

## Add a profile

Add an entry to `PROFILES` in `src/midi/profiles.ts` with the key range, features and bindings, and a test in `tests/midi.test.ts`.
