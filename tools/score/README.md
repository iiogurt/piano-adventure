# The score

`music.mjs` holds the written music: chords, melodies and who plays them. `render.mjs` records it into `public/music`, and the single notes of the extra instruments into `public/ins`. It needs Node.js and ffmpeg.

```bash
npm install
```

```bash
npm run render
```

Add a name to record only one, for example `node render.mjs village`. If a tempo or the number of bars changes, change `CUES` in `src/audio/score.ts` too. A test compares them.

For the finished game, `tools/pack.js` joins the notes of each instrument into one file.
