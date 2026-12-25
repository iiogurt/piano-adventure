/** Takes a file made by `tools/pack.js` apart again: a name and an MP3 for each recording. */
export function unpack(file: ArrayBuffer): [name: string, mp3: ArrayBuffer][] {
  let at = 4 + new DataView(file).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(file.slice(4, at))) as [string, number][];
  return list.map(([name, size]) => [name, file.slice(at, (at += size))]);
}
