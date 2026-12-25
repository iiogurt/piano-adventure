import { describe, expect, it } from 'vitest';
import { unpack } from '../src/audio/pack';

describe('a pack of recordings', () => {
  it('comes apart into its names and recordings', () => {
    const list = new TextEncoder().encode(JSON.stringify([['60', 3], ['kick', 2]]));
    const file = new Uint8Array(4 + list.length + 5);
    new DataView(file.buffer).setUint32(0, list.length, true);
    file.set(list, 4);
    file.set([1, 2, 3, 4, 5], 4 + list.length);
    expect(unpack(file.buffer).map(([n, d]) => [n, [...new Uint8Array(d)]])).toEqual([['60', [1, 2, 3]], ['kick', [4, 5]]]);
  });
});
