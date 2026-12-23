# The Unplayed Isles

A role-playing adventure that teaches beginners to play the piano. You walk, talk, trade and choose your way through a silent world, and wake it by playing real music on a MIDI keyboard, at your own pace. Working title.

![Walking in Millwright's Reach](docs/screenshots/village.jpg)

| Talk and choose | Trade | Encounter |
| --- | --- | --- |
| ![Talking](docs/screenshots/talk.jpg) | ![Barto's stall](docs/screenshots/shop.jpg) | ![Calming the Rushling](docs/screenshots/encounter.jpg) |

**Status: 0.7.0, prototype.** Three chapters are playable from start to end. These are pictures of the running game.

| Lantern Marsh | The Still Water | The Mirror |
| --- | --- | --- |
| ![Lantern Marsh](docs/screenshots/marsh.jpg) | ![The Still Water](docs/screenshots/mere.jpg) | ![Facing The Mirror](docs/screenshots/mirror.jpg) |

| Belfry Wood | Both hands, in turn | The Quarrel |
| --- | --- | --- |
| ![Belfry Wood](docs/screenshots/wood.jpg) | ![Reading for two hands](docs/screenshots/hands.jpg) | ![Facing The Quarrel](docs/screenshots/quarrel.jpg) |

## Play the prototype

You need [Node.js](https://nodejs.org) 22.12 or newer and Chrome or Edge. Safari cannot reach MIDI devices.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints, plug in your keyboard and allow MIDI when the browser asks.

| To | Use |
| --- | --- |
| Walk | Mouse click, arrow keys or WASD, or pads 2, 5, 6 and 7 |
| Talk, trade, play | E (on the computer or on the piano), Enter, Space, a click, or pad 8 |
| See more or less of the place | Mouse wheel, or - and = |
| Answer | Mouse, number keys, arrows and Enter, or the white key shown on the button |
| Leave a talk, a shop or an encounter | Esc, the button on screen, or Stop on the controller |
| Open the menu | Esc or M. Then numbers or arrows and Enter |
| Choose how your piano sounds | Menu, Sound |

Without a controller, use the keys A to ; for notes, Shift for loud and the space bar for the pedal. Progress is saved in the browser.

## Controllers

The Arturia KeyLab 88 mk3 has a full profile. There are also profiles for 61 keys with pads, 49 keys, 25 mini keys, digital pianos and a computer keyboard. In **Menu, Instrument** you can switch off anything your controller lacks, and teach any button, pad, knob or fader a job. Details: [docs/controllers.md](docs/controllers.md).

## Documents

| Document | What it covers |
| --- | --- |
| [Game design](docs/game-design.md) | Story, characters, skills, play, encounters, trade, progress, music |
| [Mockups](docs/mockups/README.md) | Three visual directions, the chosen one and the main screens |
| [Reference study](docs/reference-study.md) | What we learned from Nanotale |
| [Controllers](docs/controllers.md) | What each control does |
| [Roadmap](ROADMAP.md) | What comes next |
| [Changelog](CHANGELOG.md) | What changed in each version |
| [Contributing](CONTRIBUTING.md) | Branches, commits, versions and tests |
| [Credits](CREDITS.md) | Where art, music and fonts come from |

## Code

```text
src/midi      reading MIDI, controller profiles, mapping to game actions
src/core      following a phrase, skills, encounters, trade, walking, saves
src/content   places, story, quests, tunes and sound choices
src/content/rigs.ts   the joints and habits of the villagers
src/content/gaits.ts  the walking drawings of the villagers, measured
src/core/roam.ts      where the villagers stroll, and when they stop for you
src/audio     instruments and adaptive score
tools/score   the written score, and the program that records it
src/ui        world, notation, choices, instrument setup, styles
src/game.ts   puts it together
tests         unit tests (npm test)
```

## Licence

No licence has been chosen yet, so all rights are reserved.
