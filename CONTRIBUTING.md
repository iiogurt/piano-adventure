# Contributing

## Work flow

1. Open an issue or pick one from the current version in the [roadmap](ROADMAP.md).
2. Branch from `main`: `feature/…`, `fix/…`, `docs/…` or `content/…`.
3. Run `npm test` and `npm run build`.
4. Add a line under **Unreleased** in `CHANGELOG.md`.
5. Open a pull request. `main` must always be playable.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org): `feat: add belfry encounter`, `fix: release notes when the pedal lifts`. Types: `feat`, `fix`, `content`, `docs`, `test`, `refactor`, `build`.

## Versions

- **Patch** (0.1.1): fixes.
- **Minor** (0.2.0): new encounters or features. Before 1.0 this is one roadmap step.
- **Major** (1.0.0): release, and later any change that breaks saves.

To release: move the Unreleased notes under the new version, set the same number in `package.json`, merge, then tag `v0.2.0` on `main`.

## Rules for game content

- Every encounter names the skill it practises.
- Every encounter can be finished with keys only.
- Nothing is lost by playing slowly, playing wrong or missing a day. But the way goes on only when the music was really played: right notes, in time.
- Only tunes in the public domain, or written for the game, go into this repository. Newer hits belong in the player's own songbook, from their own MIDI file.
- Music must be original or in the public domain. Record its source in `CREDITS.md`.
- Large source files (layered art, raw recordings) stay out of git. Add Git LFS before the first one is needed.
