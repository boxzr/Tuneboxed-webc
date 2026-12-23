/**
 * The nightly draw. Kept free of the network client so the pairing can be
 * tested on its own.
 */

export interface DailyFighter {
  seed: number;
  title: string;
  artist: string;
  by: string;
  likes: number;
  artworkUrl: string | null;
  previewUrl: string | null;
}

export interface DailyBout {
  round: number;
  index: number;
  red: DailyFighter | null;
  blue: DailyFighter | null;
  /** Nobody until the host crowns a song. A bye goes through on its own. */
  winner: DailyFighter | null;
  /** One song with no opponent this round. */
  bye: boolean;
}

/** Which corner the host crowned, keyed by `boutKey`. */
export type BoutPicks = Record<string, 'red' | 'blue'>;

export const boutKey = (bout: { round: number; index: number }) => `${bout.round}-${bout.index}`;

export const ROUND_NAMES = ['Round of 16', 'Quarterfinals', 'Semifinals', 'Championship'];

/**
 * Name a round from how close it is to the final. A short card is not a
 * round of 16, so the old fixed labels were wrong as soon as songs were missing.
 */
export function roundTitle(index: number, total: number): string {
  const fromEnd = total - 1 - index;
  if (fromEnd <= 0) return 'Championship';
  if (fromEnd === 1) return 'Semifinals';
  if (fromEnd === 2) return 'Quarterfinals';
  return `Round ${index + 1}`;
}

/**
 * Pair everyone who can be paired, and decide nothing.
 *
 * A fixed 16-slot draw left a song on a bye whenever its opposite seed was
 * missing, even when another song was sitting on a bye of its own. Those two
 * should fight. An even field has no byes. An odd field has one, and it goes
 * to the best seed. Seeds 1 and 2 still only meet in the final if they keep
 * winning: each round pairs the top of the remaining draw with the bottom.
 *
 * Likes only seed the draw. A bout has no winner until the host picks one,
 * and a round is only drawn once every bout in the round before it has a
 * winner. Until then its places are empty.
 */
export function bracketFor(fighters: DailyFighter[], picks: BoutPicks = {}): DailyBout[][] {
  let current: DailyFighter[] | null = [...fighters].sort((a, b) => a.seed - b.seed);
  let size = current.length;
  if (size < 2) return [];
  const rounds: DailyBout[][] = [];
  while (size > 1) {
    const r = rounds.length;
    const odd = size % 2 === 1;
    const count = Math.ceil(size / 2);
    const bouts: DailyBout[] = [];
    if (current) {
      const seated = odd ? current.slice(1) : current;
      if (odd) {
        bouts.push({ round: r, index: 0, red: current[0], blue: null, winner: current[0], bye: true });
      }
      const half = seated.length / 2;
      for (let i = 0; i < half; i++) {
        const red = seated[i];
        const blue = seated[seated.length - 1 - i];
        const index = bouts.length;
        const pick = picks[boutKey({ round: r, index })];
        bouts.push({
          round: r,
          index,
          red,
          blue,
          winner: pick === 'red' ? red : pick === 'blue' ? blue : null,
          bye: false,
        });
      }
    } else {
      for (let index = 0; index < count; index++) {
        bouts.push({ round: r, index, red: null, blue: null, winner: null, bye: odd && index === 0 });
      }
    }
    rounds.push(bouts);
    const winners = bouts.map((b) => b.winner);
    current = winners.every((f): f is DailyFighter => f !== null) ? winners : null;
    size = count;
  }
  return rounds;
}

export const isBye = (bout: DailyBout) => bout.bye;

/** The next bout with both songs in and no winner, in bracket order. */
export function nextOpenBout(rounds: DailyBout[][]): DailyBout | null {
  return rounds.flat().find((b) => !b.bye && b.red && b.blue && !b.winner) ?? null;
}

/** The song that won the last bout, once the host has picked it. */
export function championOf(rounds: DailyBout[][]): DailyFighter | null {
  return rounds.length ? rounds[rounds.length - 1][0].winner : null;
}
