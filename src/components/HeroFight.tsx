import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import BoxingMatch from '../battle/ui/BoxingMatch';
import { fightScore } from '../battle/fight';
import { cornerLoadout } from '../fight3d/loadout';
import TiltCard from './TiltCard';
import type { HeroTitleHandle } from './HeroTitle';
import { usePageVisible } from '../lib/usePageVisible';
import { useCopy } from '../i18n/LanguageContext';
import poster from '../assets/ring/shot_idle.webp';

/**
 * The first thing on the page is the game: a real bout, fought by whoever is
 * looking at it. It spars with itself until somebody votes, then it is theirs.
 */

const ART = 'https://is1-ssl.mzstatic.com/image/thumb/';
const SONGS = {
  a: {
    name: 'Ashley',
    title: 'Mr. Brightside',
    artist: 'The Killers',
    art: `${ART}Music126/v4/11/64/9c/11649c80-2066-dba8-77a9-df7eecae26c1/17UM1IM06937.rgb.jpg/300x300bb.jpg`,
  },
  b: {
    name: 'Marcus',
    title: 'Dancing Queen',
    artist: 'ABBA',
    art: `${ART}Music115/v4/60/f8/a6/60f8a6bc-e875-238d-f2f8-f34a6034e6d2/14UMGIM07615.rgb.jpg/300x300bb.jpg`,
  },
} as const;

type Side = 'a' | 'b';

/** Odd, so a round cannot end level. A shutout ends it early. */
const VOTE_BUDGET = 9;
/**
 * The bout it throws for itself, as who lands and how long until the next one.
 * They feel each other out with single shots, the pace picks up, and only then
 * does somebody string three together and put the other on the canvas.
 */
const FEEL = 1250;
const TRADE = 950;
const PUSH = 720;
const COMBO = 3300;
const SPAR: [Side, number][] = [
  ['a', FEEL], ['b', FEEL], ['a', FEEL], ['b', TRADE], ['a', TRADE], ['b', TRADE],
  ['a', PUSH], ['a', PUSH], ['a', COMBO],
  ['b', FEEL], ['a', TRADE], ['b', TRADE], ['a', TRADE],
  ['b', PUSH], ['b', PUSH], ['b', COMBO],
];
const OPENING_MS = 1100;
/** After the last punch owed has landed. */
const RESULT_DELAY_MS = 450;
/** From the vote to the glove arriving. */
const LAND_MS = 190;

interface Round {
  a: number;
  b: number;
  winner: Side | null;
  /** Nobody has voted yet, so the votes are invented. */
  sparring: boolean;
  id: number;
}

const over = (r: Round) => !r.sparring && (r.a + r.b >= VOTE_BUDGET || fightScore(r.a, r.b).knockout);

export default function HeroFight({ title }: { title: RefObject<HeroTitleHandle> }) {
  const t = useCopy().tutorial;
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [reduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const visible = usePageVisible();
  // The invented votes box in silence unless somebody asks to hear them.
  const [heard, setHeard] = useState(false);
  const [swinging, setSwinging] = useState(false);
  /** How far through SPAR it is, so it carries on after a break rather than starting over. */
  const beat = useRef(0);
  const [r, setR] = useState<Round>({ a: 0, b: 0, winner: null, sparring: true, id: 0 });

  // Off screen it is a still picture, so it is not drawing under the rest of the page.
  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => setShown(e.isIntersecting), { threshold: 0.05 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!shown || !visible || !r.sparring || reduced) return;
    let timer = 0;
    const next = () => {
      const [side, wait] = SPAR[beat.current % SPAR.length];
      const restart = beat.current % SPAR.length === 0;
      beat.current += 1;
      setR((cur) => (cur.sparring ? { ...cur, a: restart ? 0 : cur.a, b: restart ? 0 : cur.b, [side]: (restart ? 0 : cur[side]) + 1 } : cur));
      timer = window.setTimeout(next, wait);
    };
    timer = window.setTimeout(next, OPENING_MS);
    return () => window.clearTimeout(timer);
  }, [shown, visible, r.sparring, reduced]);

  const vote = useCallback((side: Side) => {
    setR((cur) => {
      if (cur.sparring) return { a: 0, b: 0, [side]: 1, winner: null, sparring: false, id: cur.id } as Round;
      return over(cur) ? cur : { ...cur, [side]: cur[side] + 1 };
    });
  }, []);

  // The result waits for every punch the votes paid for.
  const done = over(r);
  useEffect(() => {
    if (!done || swinging || r.winner) return;
    const timer = window.setTimeout(() => setR((cur) => ({ ...cur, winner: cur.a > cur.b ? 'a' : 'b' })), RESULT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [done, swinging, r.winner]);

  // The headline takes the visitor's punches too, not the sparring ones.
  const landed = useRef({ a: 0, b: 0 });
  useEffect(() => {
    const was = landed.current;
    const side = r.sparring ? null : r.a > was.a ? 'a' : r.b > was.b ? 'b' : null;
    landed.current = r.sparring ? { a: 0, b: 0 } : { a: r.a, b: r.b };
    if (side) window.setTimeout(() => title.current?.hit(side), LAND_MS);
  }, [r, title]);

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (e.key === '1') vote('a');
      else if (e.key === '2') vote('b');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown, vote]);

  const corner = (side: Side) => ({
    name: SONGS[side].name,
    loadout: cornerLoadout(side, SONGS[side].name),
    songTitle: SONGS[side].title,
    songArtist: SONGS[side].artist,
    artworkUrl: SONGS[side].art,
    votes: r[side],
    ballotNumber: side === 'a' ? 1 : 2,
  });

  return (
    <div className="hero__fight" ref={box}>
      <TiltCard className="hero__board">
        {shown ? (
          <BoxingMatch
            a={corner('a')}
            b={corner('b')}
            phase={r.winner ? 'revealed' : 'judging'}
            winner={r.winner}
            nowPlaying={null}
            chatChannel={null}
            roundLabel="Round 1"
            fightKey={`hero-${r.id}`}
            voteBoost={false}
            inProgress
            sound={heard || !r.sparring}
            onWantSound={() => setHeard(true)}
            onSwinging={setSwinging}
          />
        ) : (
          <img className="hero__poster" src={poster} alt="" />
        )}
      </TiltCard>
      <div className="hero__votes">
        {(['a', 'b'] as const).map((side) => (
          <button key={side} type="button" className={`htp-vote htp-vote--${side}`} disabled={done} onClick={() => vote(side)}>
            <span className="htp-vote__num">{side === 'a' ? 1 : 2}</span>
            <span className="htp-vote__song">{SONGS[side].title}</span>
          </button>
        ))}
      </div>
      <div className="hero__hint">
        {r.winner ? (
          <button
            type="button"
            className="text-link"
            onClick={() => setR((cur) => ({ a: 0, b: 0, winner: null, sparring: false, id: cur.id + 1 }))}
          >
            {t.again}
          </button>
        ) : (
          <p>{r.sparring ? t.demoHint : t.votesLeft.replace('{n}', String(VOTE_BUDGET - r.a - r.b))}</p>
        )}
      </div>
    </div>
  );
}
