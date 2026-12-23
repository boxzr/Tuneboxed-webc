import { supabase } from './supabase';
import type { DailyFighter } from './dailyFightBracket';

export type { BoutPicks, DailyBout, DailyFighter } from './dailyFightBracket';
export {
  ROUND_NAMES,
  boutKey,
  bracketFor,
  championOf,
  isBye,
  nextOpenBout,
  roundTitle,
} from './dailyFightBracket';

/**
 * The app's nightly 16-song fight, as published by phones during the fight
 * window. Likes pick the 16 songs and seed them. No bout has a winner until
 * the host of the room picks one.
 * The draw pairs every song that has an opponent, so a short card does
 * not hand a bye to a song that could have fought.
 */

export interface DailyFightCard {
  day: string;
  genre: string;
  fighters: DailyFighter[];
  updatedAt: string;
}

/** Tonight's card, or last night's until a new one is published. */
export async function fetchDailyFight(day?: string): Promise<DailyFightCard | null> {
  const { data, error } = await supabase.rpc('get_daily_fight', { p_day: day ?? null });
  if (error) throw new Error(error.message);
  return (data as DailyFightCard | null) ?? null;
}
