import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KO_QUORUM } from '../battle/fight';
import BoxingMatch from '../battle/ui/BoxingMatch';
import { CrownIcon } from '../battle/ui/icons';
import RollingNumber from '../components/RollingNumber';
import { defaultLoadout } from '../fight3d/loadout';
import {
  type BoutPicks,
  type DailyBout,
  type DailyFightCard,
  type DailyFighter,
  boutKey,
  bracketFor,
  championOf,
  nextOpenBout,
  roundTitle,
  fetchDailyFight,
} from '../lib/dailyFight';
import { supabaseConfigured } from '../lib/supabase';
import './dailyFight.css';

/**
 * The app's nightly fight as a room a streamer opens and starts.
 *
 * Phones publish the card during the fight window: the day's top 16 songs,
 * seeded by likes. Nothing is decided ahead of time. Each corner walks out to
 * its song, then the host crowns the song they think is best, and the winner
 * moves on. The next round is drawn once every bout in the round is picked.
 */

const TICK_MS = 500;
/** Each corner walks out to 12 seconds of its song. */
const WALK_TICKS = 24;
/** How long a result stays up before the next fight walks out. */
const RESULT_TICKS = 10;
const WALK_SECONDS = (WALK_TICKS * TICK_MS) / 1000;

type Screen = 'loading' | 'empty' | 'error' | 'bracket' | 'fight' | 'champion';

const HOST_NAME = 'The host';
const PICKS_KEY = 'tb-daily-fight-picks';

/** Picks only count for the card they were made on. */
const cardSignature = (card: DailyFightCard) =>
  `${card.day}|${card.fighters.map((f) => `${f.seed}:${f.title}:${f.artist}`).join('|')}`;

/** A refresh in the middle of a stream keeps the picks made so far. */
function savedPicks(card: DailyFightCard): BoutPicks {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PICKS_KEY) ?? 'null');
    return saved && saved.card === cardSignature(card) && saved.picks ? (saved.picks as BoutPicks) : {};
  } catch {
    return {};
  }
}

function savePicks(card: DailyFightCard, picks: BoutPicks) {
  try {
    window.localStorage.setItem(PICKS_KEY, JSON.stringify({ card: cardSignature(card), picks }));
  } catch {
    // Private windows can refuse storage. The picks still hold until a refresh.
  }
}

function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export default function DailyFightRoom() {
  const [card, setCard] = useState<DailyFightCard | null>(null);
  const [screen, setScreen] = useState<Screen>('loading');
  const [picks, setPicks] = useState<BoutPicks>({});
  /** The bout in the ring. It stays put while its result is on screen. */
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  /** The tick the host crowned a song on, or null while the bout is open. */
  const [pickedAt, setPickedAt] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  const load = useCallback(async () => {
    setScreen('loading');
    try {
      const next = await fetchDailyFight();
      setCard(next);
      setPicks(next ? savedPicks(next) : {});
      setScreen(next && next.fighters.length >= 2 ? 'bracket' : 'empty');
    } catch {
      setScreen('error');
    }
  }, []);

  useEffect(() => {
    document.title = 'Daily Fight | TuneBoxed';
    if (supabaseConfigured) void load();
    else setScreen('error');
  }, [load]);

  const rounds = useMemo(() => (card ? bracketFor(card.fighters, picks) : []), [card, picks]);
  const champion = championOf(rounds);
  const bout = useMemo(
    () => rounds.flat().find((b) => boutKey(b) === activeKey) ?? null,
    [rounds, activeKey],
  );
  const fights = rounds.flat().filter((b) => !b.bye);
  const picked = fights.filter((b) => b.winner).length;

  /** Walk out the next bout that has no winner, or crown the champion. */
  const openNext = useCallback(
    (from: DailyBout[][]) => {
      const next = nextOpenBout(from);
      setStep(0);
      setPickedAt(null);
      setPaused(false);
      if (next) {
        setActiveKey(boutKey(next));
        setScreen('fight');
      } else {
        setActiveKey(null);
        audio.current?.pause();
        setScreen(championOf(from) ? 'champion' : 'bracket');
      }
    },
    [],
  );

  const crown = useCallback(
    (side: 'a' | 'b') => {
      if (!card || !bout || bout.winner) return;
      const next = { ...picks, [boutKey(bout)]: side === 'a' ? 'red' : 'blue' } as BoutPicks;
      setPicks(next);
      savePicks(card, next);
      setPickedAt(step);
    },
    [card, bout, picks, step],
  );

  useEffect(() => {
    if (screen !== 'fight' || paused) return;
    const timer = window.setInterval(() => setStep((s) => s + 1), TICK_MS);
    return () => window.clearInterval(timer);
  }, [screen, paused]);

  // The result holds for a moment, then the next fight walks out.
  useEffect(() => {
    if (screen === 'fight' && pickedAt !== null && step >= pickedAt + RESULT_TICKS) openNext(rounds);
  }, [screen, pickedAt, step, openNext, rounds]);

  const decided = Boolean(bout?.winner);
  const walking = screen === 'fight' && !decided && step < WALK_TICKS * 2;
  const walker: 'a' | 'b' = step < WALK_TICKS ? 'a' : 'b';
  const walkingFighter = bout ? (walker === 'a' ? bout.red : bout.blue) : null;

  // The walkout plays the corner's song. Starting the room is a click, which
  // is what lets the browser play audio without asking again.
  useEffect(() => {
    if (!audio.current) audio.current = new Audio();
    const player = audio.current;
    const src = walking ? walkingFighter?.previewUrl ?? null : null;
    if (!src || paused) {
      player.pause();
      return;
    }
    if (player.src !== src) {
      player.src = src;
      player.currentTime = 0;
    }
    void player.play().catch(() => undefined);
  }, [walking, walkingFighter, paused]);

  useEffect(() => () => audio.current?.pause(), []);

  const startOver = () => {
    if (!card) return;
    if (picked > 0 && !window.confirm('Clear every pick and start the bracket again?')) return;
    setPicks({});
    savePicks(card, {});
    openNext(bracketFor(card.fighters, {}));
  };

  /** Jump past the walkouts to the pick, or past a result to the next fight. */
  const skipAhead = useCallback(() => {
    if (decided) openNext(rounds);
    else setStep((s) => Math.max(s, WALK_TICKS * 2));
  }, [decided, openNext, rounds]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'fight') return;
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'ArrowRight') {
        skipAhead();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, skipAhead]);

  if (screen === 'loading') {
    return (
      <main className="df-room df-room--center">
        <p className="df-muted">Loading tonight's fight…</p>
      </main>
    );
  }

  if (screen === 'empty' || screen === 'error' || !card) {
    return (
      <main className="df-room df-room--center">
        <h1 className="df-title">Daily Fight</h1>
        <p className="df-muted">
          {screen === 'error'
            ? "Couldn't reach the fight. Check your connection and try again."
            : "Tonight's card shows up here once the fight opens in the app at 10 PM Central."}
        </p>
        <button className="df-btn" onClick={() => void load()}>
          Check again
        </button>
      </main>
    );
  }

  if (screen === 'champion' && champion) {
    return (
      <main className="df-room df-room--center">
        <div className="df-champ">
          <div className="df-champ__label">
            <CrownIcon /> {card.genre} champion
          </div>
          <div className="tb-fx-anchor">
            {champion.artworkUrl && <img className="df-champ__art" src={champion.artworkUrl} alt="" />}
          </div>
          <h1 className="df-champ__title">{champion.title}</h1>
          <p className="df-champ__artist">{champion.artist}</p>
          <p className="df-muted">
            Shared by @{champion.by} · <RollingNumber value={champion.likes} countUpOnView /> likes
          </p>
          <div className="df-row">
            <button className="df-btn" onClick={() => setScreen('bracket')}>
              See the bracket
            </button>
            <button className="df-btn df-btn--ghost" onClick={startOver}>
              Pick again
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (screen === 'fight' && bout && bout.red && bout.blue) {
    // No tallies: likes seeded the draw and the host decides the bout. The
    // pick lands as a shutout, so the crowned song wins by knockout.
    const corner = (f: DailyFighter, ballot: number) => ({
      name: `@${f.by || 'tuneboxed'}`,
      loadout: defaultLoadout(f.by || f.title),
      songTitle: f.title,
      songArtist: f.artist,
      artworkUrl: f.artworkUrl,
      votes: bout.winner === f ? KO_QUORUM : 0,
      ballotNumber: ballot,
    });
    return (
      <main className="df-room df-room--fight">
        <BoxingMatch
          a={corner(bout.red, 1)}
          b={corner(bout.blue, 2)}
          phase={walking ? 'playing' : decided ? 'revealed' : 'judging'}
          winner={bout.winner ? (bout.winner === bout.red ? 'a' : 'b') : null}
          nowPlaying={walking ? walker : null}
          walkSeconds={WALK_SECONDS}
          walkOffset={walking ? ((step % WALK_TICKS) * TICK_MS) / 1000 : 0}
          fightKey={`${card.day}-${boutKey(bout)}`}
          sound
          chatChannel={null}
          roundLabel={roundTitle(bout.round, rounds.length)}
          judgeName={HOST_NAME}
          onPick={crown}
        />
        <div className="df-controls" role="toolbar" aria-label="Fight controls">
          <span className="df-controls__count">
            Fight {Math.min(fights.length, decided ? picked : picked + 1)} of {fights.length}
          </span>
          {walking && <button onClick={() => setPaused((p) => !p)}>{paused ? 'Resume' : 'Pause'}</button>}
          {walking && <button onClick={skipAhead}>Skip to the pick</button>}
          {decided && <button onClick={skipAhead}>Next fight</button>}
          <button
            onClick={() => {
              audio.current?.pause();
              setScreen('bracket');
            }}
          >
            Bracket
          </button>
        </div>
      </main>
    );
  }

  const started = picked > 0 && !champion;
  return (
    <main className="df-room">
      <header className="df-head">
        <div>
          <p className="df-kicker">TuneBoxed Daily Fight · {formatDay(card.day)}</p>
          <h1 className="df-title">{card.genre}</h1>
          <p className="df-muted">
            Tonight's top {card.fighters.length} songs from the app.{' '}
            {picked === 0
              ? 'No winners are picked yet. Press start, hear both songs, and crown the one you think is best.'
              : `${picked} of ${fights.length} fights picked.`}
          </p>
        </div>
        <div className="df-row">
          {started && (
            <button className="df-btn" onClick={() => openNext(rounds)}>
              Keep going
            </button>
          )}
          <button className={started ? 'df-btn df-btn--ghost' : 'df-btn'} onClick={startOver}>
            {started || champion ? 'Start over' : 'Start'}
          </button>
        </div>
      </header>

      <div className="df-bracket">
        {rounds.map((round, r) => (
          <section key={r} className="df-round">
            <h2 className="df-round__name">{roundTitle(r, rounds.length)}</h2>
            <div className="df-round__bouts">
              {round.map((b) => (
                <div key={boutKey(b)} className="df-bout">
                  {[b.red, b.blue].map((f, i) => (
                    <div
                      key={i}
                      className={`df-slot${b.winner && f && f === b.winner ? ' df-slot--won' : ''}${
                        b.winner && f && f !== b.winner ? ' df-slot--lost' : ''
                      }`}
                    >
                      {f ? (
                        <>
                          <span className="df-slot__seed">{f.seed}</span>
                          <span className="df-slot__text">
                            <span className="df-slot__title">{f.title}</span>
                            <span className="df-slot__artist">{f.artist}</span>
                          </span>
                        </>
                      ) : (
                        <span className="df-slot__text df-muted">{b.bye && i === 1 ? 'Bye' : '—'}</span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
