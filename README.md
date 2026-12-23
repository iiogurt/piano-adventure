# The Unplayed Isles

A story adventure that teaches beginners to play the piano. You explore, meet people and win encounters by playing real music on a MIDI keyboard, at your own pace. Working title.

![Exploring the Sleeping Bridge](docs/mockups/play-a.jpg)

**Status: 0.1.0, prototype.** Three short encounters are playable. The picture above is a mockup. Sounds are temporary and the scenes are still images.

## Play the prototype

You need [Node.js](https://nodejs.org) 22.12 or newer and Chrome or Edge. Safari cannot reach MIDI devices.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints, plug in your keyboard and allow MIDI when the browser asks. Without a controller, use the keys A to ; for notes, Shift for loud and the space bar for the pedal.

## Controllers

The Arturia KeyLab 88 mk3 has a full profile. There are also profiles for 61 keys with pads, 49 keys, 25 mini keys, digital pianos and a computer keyboard. In **Set up instrument** you can switch off anything your controller lacks, and teach any button, pad, knob or fader a job. Details: [docs/controllers.md](docs/controllers.md).

## Documents

| Document | What it covers |
| --- | --- |
| [Game design](docs/game-design.md) | Story, characters, skills, encounters, progress, music |
| [Mockups](docs/mockups/README.md) | Three visual directions and the main screens |
| [Reference study](docs/reference-study.md) | What we learned from Nanotale |
| [Controllers](docs/controllers.md) | What each control does |
| [Roadmap](ROADMAP.md) | What comes next |
| [Changelog](CHANGELOG.md) | What changed in each version |
| [Contributing](CONTRIBUTING.md) | Branches, commits, versions and tests |
| [Credits](CREDITS.md) | Where art, music and fonts come from |

## Code

```text
src/midi      reading MIDI, controller profiles, mapping to game actions
src/core      following a phrase, touch, pulse, skills, saves
src/content   encounters and their music
src/audio     instruments and beat
src/ui        notation and styles
tests         unit tests (npm test)
```

## Licence

No licence has been chosen yet, so all rights are reserved.
