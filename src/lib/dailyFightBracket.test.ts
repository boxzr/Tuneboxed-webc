import test from 'node:test';
import assert from 'node:assert/strict';
import { bracketFor, isBye, roundTitle } from './dailyFightBracket.ts';

const field = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    seed: i + 1, title: `Song ${i + 1}`, artist: '', by: '', likes: n - i, artworkUrl: null, previewUrl: null,
  }));

test('a full card has no byes and finishes on one champion', () => {
  const rounds = bracketFor(field(16));
  assert.deepEqual(rounds.map((r) => r.length), [8, 4, 2, 1]);
  assert.equal(rounds.flat().some(isBye), false);
  assert.equal(rounds.at(-1)?.[0].winner?.seed, 1);
});

test('an odd field gives one bye, to the best seed', () => {
  const [first] = bracketFor(field(7));
  assert.deepEqual(first.filter(isBye).map((b) => b.red?.seed), [1]);
});

test('rounds are named back from the final', () => {
  assert.equal(roundTitle(3, 4), 'Championship');
  assert.equal(roundTitle(0, 2), 'Semifinals');
});
