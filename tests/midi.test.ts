import { describe, expect, it } from 'vitest';
import { InputMapper, knobDelta } from '../src/midi/mapper';
import { parseMidi, type MidiEvent } from '../src/midi/parse';
import { detectProfile, profileById } from '../src/midi/profiles';

const cc = (controller: number, value: number): MidiEvent => ({ type: 'cc', channel: 0, controller, value });
const on = (note: number, channel = 0, velocity = 80): MidiEvent => ({ type: 'noteOn', channel, note, velocity });

describe('reading MIDI', () => {
  it('reads notes, and treats velocity 0 as a release', () => {
    expect(parseMidi([0x90, 60, 100])).toEqual({ type: 'noteOn', channel: 0, note: 60, velocity: 100 });
    expect(parseMidi([0x90, 60, 0])).toEqual({ type: 'noteOff', channel: 0, note: 60 });
    expect(parseMidi([0xd0, 77])).toEqual({ type: 'pressure', channel: 0, value: 77 });
  });
  it('ignores clock and broken messages', () => {
    expect(parseMidi([0xf8])).toBeNull();
    expect(parseMidi([0x90, 60])).toBeNull();
    expect(parseMidi([])).toBeNull();
  });
});

describe('KeyLab 88 mk3', () => {
  const make = () => new InputMapper(profileById('keylab88mk3'));
  it('uses the default numbers from the manual', () => {
    const m = make();
    expect(m.map(cc(74, 127))).toEqual({ type: 'knob', index: 1, level: 1 });
    expect(m.map(cc(17, 0))).toEqual({ type: 'knob', index: 9, level: 0 });
    expect(m.map(cc(73, 127))).toEqual({ type: 'fader', index: 1, level: 1 });
    expect(m.map(cc(85, 0))).toEqual({ type: 'fader', index: 9, level: 0 });
    expect(m.map(on(44, 9))).toEqual({ type: 'pad', index: 1, velocity: 80 });
    expect(m.map(on(39, 9))).toEqual({ type: 'pad', index: 12, velocity: 80 });
  });
  it('tells when a pad is let go, so walking stops', () => {
    const m = make();
    m.map(on(44, 9));
    expect(m.map({ type: 'noteOff', channel: 9, note: 44 })).toEqual({ type: 'padOff', index: 1 });
  });
  it('hears a pad with an unknown number as a pad, not as a piano key', () => {
    const m = new InputMapper(profileById('keylab88mk3'));
    expect(m.map({ type: 'noteOn', channel: 9, note: 60, velocity: 80 })).toEqual({ type: 'pad', index: 0, velocity: 80 });
    expect(m.map({ type: 'noteOn', channel: 0, note: 60, velocity: 80 })).toEqual({ type: 'noteOn', note: 60, velocity: 80 });
  });
  it('tells pads from piano keys of the same number', () => {
    expect(make().map(on(44, 0))).toEqual({ type: 'noteOn', note: 44, velocity: 80 });
  });
  it('reads DAW buttons as actions and never as notes', () => {
    const m = make();
    expect(m.map(on(94), 'KeyLab 88 mk3 DAW')).toEqual({ type: 'action', action: 'play' });
    expect(m.map(on(60), 'KeyLab 88 mk3 DAW')).toBeNull();
    expect(m.map(on(94), 'KeyLab 88 mk3 MIDI')).toEqual({ type: 'noteOn', note: 94, velocity: 80 });
  });
  it('is found by name', () => {
    expect(detectProfile('Arturia KeyLab 88 mk3 MIDI')?.id).toBe('keylab88mk3');
    expect(detectProfile('USB piano')).toBeUndefined();
  });
});

describe('other controllers', () => {
  it('goes quiet for a feature that is switched off', () => {
    const m = new InputMapper(profileById('keylab88mk3'));
    m.features.pads = false;
    expect(m.map(on(44, 9))).toBeNull();
  });
  it('learns a control without firing it, then uses it once per press', () => {
    const m = new InputMapper(profileById('piano'));
    let key = '';
    m.learn('action:play', (k) => (key = k));
    expect(m.map(cc(20, 127))).toBeNull();
    expect(key).toBe('cc:20');
    expect(m.map(cc(20, 127))).toBeNull();
    expect(m.map(cc(20, 0))).toBeNull();
    expect(m.map(cc(20, 127))).toEqual({ type: 'action', action: 'play' });
    expect(m.map(cc(20, 100))).toBeNull();
  });
  it('gives a control one job at a time', () => {
    const m = new InputMapper(profileById('pads61'));
    m.learn('fader:1', () => {});
    m.map(cc(30, 5));
    m.learn('fader:1', () => {});
    m.map(cc(31, 5));
    expect(m.learned).toEqual({ 'cc:31': 'fader:1' });
    expect(m.map(cc(31, 127))).toEqual({ type: 'fader', index: 1, level: 1 });
  });
  it('decodes endless knobs', () => {
    expect([knobDelta('relative64', 65), knobDelta('twos', 126), knobDelta('relative16', 14)]).toEqual([1, -2, -2]);
  });
});
