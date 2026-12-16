import test from 'node:test';
import assert from 'node:assert/strict';
import { countCrowns, crownLeader } from './crowns.ts';

const subs = [
  { id: 's1', player_id: 'amy' },
  { id: 's2', player_id: 'ben' },
  { id: 's3', player_id: 'amy' },
];

test('counts a crown per round won and skips undecided rounds', () => {
  const rounds = [{ winner_submission_id: 's1' }, { winner_submission_id: null }, { winner_submission_id: 's3' }];
  assert.deepEqual(countCrowns(rounds, subs), { amy: 2 });
});

test('most crowns wins, a tie goes to whoever joined first, nobody wins on zero', () => {
  const players = [{ id: 'ben' }, { id: 'amy' }];
  assert.equal(crownLeader({ amy: 2, ben: 1 }, players), 'amy');
  assert.equal(crownLeader({ amy: 1, ben: 1 }, players), 'ben');
  assert.equal(crownLeader({}, players), null);
});
