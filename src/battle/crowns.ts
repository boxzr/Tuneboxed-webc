import type { BattlePlayer, BattleRound, BattleSubmission } from '../types/battle';

/** Rounds won by each player, off the winning song of every round. */
export function countCrowns(
  rounds: readonly Pick<BattleRound, 'winner_submission_id'>[],
  submissions: readonly Pick<BattleSubmission, 'id' | 'player_id'>[]
): Record<string, number> {
  const byId = new Map(submissions.map((s) => [s.id, s]));
  const crowns: Record<string, number> = {};
  for (const r of rounds) {
    const sub = r.winner_submission_id ? byId.get(r.winner_submission_id) : undefined;
    if (sub) crowns[sub.player_id] = (crowns[sub.player_id] ?? 0) + 1;
  }
  return crowns;
}

/** Most crowns takes a party battle. A tie goes to whoever joined first. */
export function crownLeader(
  crowns: Record<string, number>,
  players: readonly Pick<BattlePlayer, 'id'>[]
): string | null {
  let best: string | null = null;
  let n = 0;
  for (const p of players) {
    const c = crowns[p.id] ?? 0;
    if (c > n) {
      n = c;
      best = p.id;
    }
  }
  return n > 0 ? best : null;
}
