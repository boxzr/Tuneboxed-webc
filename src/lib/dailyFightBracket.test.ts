import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bracketFor,
  championOf,
  isBye,
  nextOpenBout,
  roundTitle,
  type BoutPicks,
} from './dailyFightBracket.ts';

const field = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    seed: i + 1, title: `Song ${i + 1}`, artist: '', by: '', likes: n - i, artworkUrl: null, previewUrl: null,
  }));

test('a full card has no byes and no winners until the host picks', () => {
  const rounds = bracketFor(field(16));
  assert.deepEqual(rounds.map((r) => r.length), [8, 4, 2, 1]);
  assert.equal(rounds.flat().some(isBye), false);
  assert.equal(rounds.flat().filter((b) => b.winner).length, 0);
  assert.equal(rounds.slice(1).flat().filter((b) => b.red || b.blue).length, 0);
  assert.equal(championOf(rounds), null);
  assert.equal(nextOpenBout(rounds)?.round, 0);
});

test('the host can crown the song with fewer likes', () => {
  const rounds = bracketFor(field(16), { '0-0': 'blue' });
  assert.equal(rounds[0][0].red?.seed, 1);
  assert.equal(rounds[0][0].winner?.seed, 16);
  assert.equal(nextOpenBout(rounds)?.index, 1);
});

test('a round is drawn once the round before it is picked', () => {
  const picks: BoutPicks = {};
  for (let i = 0; i < 7; i++) picks[`0-${i}`] = 'red';
  assert.equal(bracketFor(field(16), picks)[1].filter((b) => b.red).length, 0);
  picks['0-7'] = 'blue';
  const rounds = bracketFor(field(16), picks);
  assert.equal(rounds[1].every((b) => b.red && b.blue && !b.winner), true);
  assert.equal(nextOpenBout(rounds)?.round, 1);
});

test('picking every bout crowns a champion', () => {
  for (const n of [2, 3, 5, 10, 16]) {
    const picks: BoutPicks = {};
    let rounds = bracketFor(field(n), picks);
    let guard = 0;
    for (let open = nextOpenBout(rounds); open; open = nextOpenBout(rounds)) {
      picks[`${open.round}-${open.index}`] = 'blue';
      rounds = bracketFor(field(n), picks);
      assert.ok(++guard < 32, `${n} players`);
    }
    assert.ok(championOf(rounds), `${n} players`);
    assert.equal(rounds.flat().filter((b) => !b.bye).length, n - 1, `${n} players`);
  }
});

test('an odd field gives one bye, to the best seed', () => {
  const [first] = bracketFor(field(7));
  assert.deepEqual(first.filter(isBye).map((b) => b.red?.seed), [1]);
});

test('rounds are named back from the final', () => {
  assert.equal(roundTitle(3, 4), 'Championship');
  assert.equal(roundTitle(0, 2), 'Semifinals');
});
