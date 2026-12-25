// Joins the recordings of each instrument in public/ins into one file, so that the game
// asks for twenty files instead of one hundred and fifty.
// A pack: the length of its list in four bytes, the list as JSON, then the recordings.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function pack(dir) {
  const files = readdirSync(dir).filter((f) => f.endsWith('.mp3')).sort();
  const data = files.map((f) => readFileSync(join(dir, f)));
  const list = Buffer.from(JSON.stringify(files.map((f, i) => [f.slice(0, -4), data[i].length])));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(list.length);
  return Buffer.concat([size, list, ...data]);
}

export function packs() {
  let out;
  return {
    name: 'packs',
    configResolved(config) {
      out = resolve(config.root, config.build.outDir, 'ins');
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = /\/ins\/(\w+)\.pack(\?|$)/.exec(req.url ?? '')?.[1];
        const dir = name && join(server.config.publicDir, 'ins', name);
        if (!dir || !existsSync(dir)) return next();
        res.setHeader('Content-Type', 'application/octet-stream');
        res.end(pack(dir));
      });
    },
    closeBundle() {
      if (!existsSync(out)) return;
      for (const d of readdirSync(out, { withFileTypes: true })) if (d.isDirectory()) {
        writeFileSync(join(out, `${d.name}.pack`), pack(join(out, d.name)));
        rmSync(join(out, d.name), { recursive: true });
      }
    },
  };
}
