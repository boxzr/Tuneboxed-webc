import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KNOCKDOWN_FALL,
  comboContacts,
  comboDuration,
  comboMove,
  hitReaction,
  knockdownMotion,
  knockdownTilt,
  knockdownY,
  punchDuration,
  punchOut,
  punchPhaseAt,
  punchPhases,
  stepIn,
  weightOf,
} from './motion.ts';

test('a jab winds up before the snap, so the glove loads back first', () => {
  const early = punchOut(0.02, 'jab');
  const mid = punchOut(punchPhases('jab').wind + punchPhases('jab').snap * 0.5, 'jab');
  assert.ok(early < 0);
  assert.ok(mid > 0);
});

test('a hook is fully extended in the hold', () => {
  const p = punchPhases('hook');
  const at = p.wind + p.snap + p.hold * 0.5;
  assert.ok(Math.abs(punchOut(at, 'hook') - 1) < 0.02);
});

test('a punch is back on guard after the recover', () => {
  assert.equal(punchOut(punchDuration('jab') + 0.05, 'jab'), 0);
});

test('a flurry oscillates instead of a single snap', () => {
  const a = punchOut(0.1, 'flurry');
  const b = punchOut(0.1 + Math.PI / 32, 'flurry');
  assert.notEqual(Math.round(a * 100), Math.round(b * 100));
});

test('heavy boxers lunge more and fly less', () => {
  const h = weightOf('heavy');
  const l = weightOf('light');
  assert.ok(h.lunge > l.lunge);
  assert.ok(h.knock < l.knock);
  assert.ok(h.speed < l.speed);
});

test('the snap phase sits between wind-up and the held pose', () => {
  const p = punchPhases('jab');
  assert.equal(punchPhaseAt(p.wind * 0.4, 'jab'), 'wind');
  assert.equal(punchPhaseAt(p.wind + p.snap * 0.5, 'jab'), 'snap');
  assert.equal(punchPhaseAt(p.wind + p.snap + p.hold * 0.5, 'jab'), 'hold');
});

test('footwork gathers on the wind-up and closes range on the snap', () => {
  const p = punchPhases('hook');
  assert.ok(stepIn(p.wind * 0.5, 'hook') < 0);
  assert.ok(stepIn(p.wind + p.snap, 'hook') > 0.2);
});

test('an uppercut lifts; a hook twists; a flurry covers up', () => {
  assert.ok(hitReaction('uppercut').lift > hitReaction('jab').lift);
  assert.ok(hitReaction('hook').twist > hitReaction('jab').twist);
  assert.equal(hitReaction('flurry').cover, 1);
  assert.equal(hitReaction('jab').cover, 0);
});

test('a knockdown starts from standing on the canvas, with no pop into the air', () => {
  assert.ok(knockdownTilt(0) === 0);
  assert.equal(knockdownY(0), 0);
  assert.equal(knockdownY(KNOCKDOWN_FALL * 0.5), 0);
});

test('a knocked-out boxer falls backward, away from the winner, and comes to rest', () => {
  for (let age = 0.05; age < 3; age += 0.05) assert.ok(knockdownTilt(age) <= 0);
  assert.ok(Math.abs(knockdownTilt(3) - knockdownTilt(3.5)) < 1e-3);
  assert.ok(knockdownTilt(3) < -0.9);
});

test('knockdown styles do not share the same fall', () => {
  const classic = knockdownMotion(0.5, 'down');
  const spin = knockdownMotion(0.5, 'downSpin');
  const flat = knockdownMotion(0.5, 'downFlat');
  const sit = knockdownMotion(0.2, 'downSit');
  assert.ok(Math.abs(spin.spin) > Math.abs(classic.spin));
  assert.ok(Math.abs(flat.roll) > Math.abs(classic.roll));
  assert.ok(sit.tilt > 0);
  assert.ok(Math.abs(knockdownMotion(0, 'down').tilt) < 1e-9);
});

test('every glove in a long string lands before the next one is thrown', () => {
  for (const hits of [2, 3, 5, 8, 10]) {
    const list = comboContacts(hits);
    assert.equal(list.length, hits);
    list.forEach((c, i) => {
      if (i) assert.ok(c.at > list[i - 1].at);
      assert.equal(comboMove(c.at + 0.001, hits)?.index, i, `${hits} hits, punch ${i}`);
    });
    assert.ok(comboDuration(hits) > list[hits - 1].at);
  }
});
