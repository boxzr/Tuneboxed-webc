import { useEffect, useRef, useState } from 'react';
import {
  comboTier,
  emptyDirector,
  enqueue,
  FLURRY_PUNCHES,
  posesFor,
  MAX_STRING,
  tickDirector,
  PUNCH_HOLD_MS,
  type BoxerPose,
  type DirectorState,
  type PunchEvent,
  type PunchKind,
  type Side,
} from './punchDirector';
import { comboDuration } from './motion';

export interface ComboCall {
  side: Side;
  hits: number;
  streak: number;
  /** Actual votes behind it. */
  run: number;
  /** What each vote was worth. */
  boost: number;
  label: string;
  /** Bumps per combo so the banner replays. */
  key: number;
}

interface Live {
  a: BoxerPose;
  b: BoxerPose;
  beat: number;
  hits: number;
}

function holdFor(event: PunchEvent): number {
  if (event.kind === 'combo') {
    const hits = event.hits ?? 3;
    // The freeze on each hit adds up over a long string.
    return comboDuration(hits) * 1000 + 1250 + Math.max(0, hits - 4) * 45;
  }
  return PUNCH_HOLD_MS[event.kind as PunchKind];
}

/**
 * Votes become punches. A punch is allowed to finish before the next one
 * starts — cutting the clip every time the tally ticks made it look like
 * nobody was throwing.
 */
export function usePunchDirector(
  votesA: number,
  votesB: number,
  winner: Side | null,
  knockout: boolean,
  /** The small-chat boost. Off, every vote is worth exactly one. */
  boosted = true
): {
  poseA: BoxerPose;
  poseB: BoxerPose;
  heatA: number;
  heatB: number;
  beat: number;
  hits: number;
  combo: ComboCall | null;
  streakA: number;
  streakB: number;
  /** Actual votes in each corner's current run. */
  runA: number;
  runB: number;
  /** What each vote is worth right now: more when chat is quiet. */
  boost: number;
  /** Punches still being thrown. */
  swinging: boolean;
} {
  const prev = useRef<DirectorState | null>(null);
  const busy = useRef(false);
  const decidedRef = useRef(false);
  const queue = useRef<PunchEvent[]>([]);
  const timer = useRef(0);
  const comboTimer = useRef(0);
  const [heatA, setHeatA] = useState(0);
  const [heatB, setHeatB] = useState(0);
  const [streaks, setStreaks] = useState({ a: 0, b: 0, runA: 0, runB: 0 });
  const [boost, setBoost] = useState(1);
  const [combo, setCombo] = useState<ComboCall | null>(null);
  const [live, setLive] = useState<Live>({ a: 'idle', b: 'idle', beat: 0, hits: 0 });

  useEffect(() => {
    return () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(comboTimer.current);
    };
  }, []);

  useEffect(() => {
    const play = (event: PunchEvent) => {
      busy.current = true;
      setLive((cur) => ({ ...posesFor(event, null, false), beat: cur.beat + 1, hits: event.hits ?? 0 }));
      if (event.kind === 'combo' && (event.hits ?? 3) >= 3) {
        const tier = comboTier(Math.max(event.streak ?? 3, event.hits ?? 3));
        setCombo((cur) => ({
          side: event.side,
          hits: event.hits ?? tier.hits,
          streak: event.streak ?? 3,
          run: event.run ?? event.streak ?? 3,
          boost: event.boost ?? 1,
          label: tier.label,
          key: (cur?.key ?? 0) + 1,
        }));
        window.clearTimeout(comboTimer.current);
        comboTimer.current = window.setTimeout(() => setCombo(null), holdFor(event) + 900);
      }
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        const next = queue.current.shift();
        if (next) play(next);
        else {
          busy.current = false;
          setLive((cur) => ({ a: 'idle', b: 'idle', beat: cur.beat, hits: 0 }));
        }
      }, holdFor(event));
    };

    if (winner) {
      decidedRef.current = true;
      window.clearTimeout(timer.current);
      busy.current = false;
      queue.current = [];
      setLive((cur) => ({
        ...posesFor(null, winner, knockout, votesA + votesB * 10 + (winner === 'a' ? 1 : 2)),
        beat: cur.beat + 1,
        hits: 0,
      }));
      return;
    }

    // A new fight: the last one's result poses and meters must not carry into it.
    let before =
      decidedRef.current || (prev.current && (votesA < prev.current.votesA || votesB < prev.current.votesB))
        ? null
        : prev.current;
    if (!before) {
      decidedRef.current = false;
      window.clearTimeout(timer.current);
      window.clearTimeout(comboTimer.current);
      busy.current = false;
      queue.current = [];
      setLive((cur) => ({ a: 'idle', b: 'idle', beat: cur.beat + 1, hits: 0 }));
      setHeatA(0);
      setHeatB(0);
      setStreaks({ a: 0, b: 0, runA: 0, runB: 0 });
      setCombo(null);
      // Walking in on a fight starts from its score. A new one starts from
      // nothing, so a vote that opens it still throws its punch.
      if (!prev.current) {
        prev.current = { ...emptyDirector(), votesA, votesB };
        return;
      }
      before = emptyDirector();
    }

    const { state, event, answer } = tickDirector(before, votesA, votesB, boosted ? performance.now() : undefined);
    prev.current = state;
    setHeatA(state.heatA);
    setHeatB(state.heatB);
    setStreaks({ a: state.streakA ?? 0, b: state.streakB ?? 0, runA: state.runA ?? 0, runB: state.runB ?? 0 });
    setBoost(state.boost ?? 1);

    if (!event) return;
    let next = busy.current ? enqueue(queue.current, event) : queue.current;
    if (answer) next = enqueue(next, answer);
    // A flurry is only so many gloves; the rest of a big burst follows it in.
    const over = event.kind === 'flurry' ? (event.owed ?? 1) - FLURRY_PUNCHES : 0;
    if (over > 1) next = enqueue(next, { ...event, kind: 'combo', hits: Math.min(MAX_STRING, over), owed: over });
    queue.current = next;
    if (!busy.current) play(event);
  }, [votesA, votesB, winner, knockout, boosted]);

  return {
    poseA: live.a,
    poseB: live.b,
    heatA,
    heatB,
    beat: live.beat,
    hits: live.hits,
    combo,
    streakA: streaks.a,
    streakB: streaks.b,
    runA: streaks.runA,
    runB: streaks.runB,
    boost,
    swinging: !winner && (live.a !== 'idle' || live.b !== 'idle'),
  };
}
