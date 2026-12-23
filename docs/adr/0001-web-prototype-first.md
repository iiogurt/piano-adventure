# 1. Build the prototype for the web, choose the engine at 0.3

Status: accepted, December 2026

## Context

The biggest unknown is whether practising real skills feels like an adventure. That depends on input, feedback and music, not on rendering. The final look should reach the quality of the mockups, and the player sits at a piano where late sound is noticed at once.

## Decision

Build versions 0.1 and 0.2 in TypeScript with Web MIDI and Web Audio. Keep `src/midi` and `src/core` free of any drawing code.

At 0.3, build the same encounter for real and choose between:

- **Web rendering in a desktop shell**: keeps all code, best for layered 2D and light effects.
- **Godot or Unity**: stronger tools for animation and 3D, the core is ported using the unit tests as the specification.

## Consequences

- Testing takes a browser and no install.
- Safari and iPad cannot be supported by the web version, because they do not offer Web MIDI.
- Sound delay must be measured on real machines at 0.2. If it is too long, native audio decides the engine.
