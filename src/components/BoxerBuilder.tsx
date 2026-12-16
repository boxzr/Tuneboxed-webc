import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  BODY_TYPES,
  CLOTH_HEX,
  HAIR_HEX,
  HAIR_STYLES,
  SKIN_HEX,
  cornerLoadout,
  defaultLoadout,
  readLocalLoadout,
  writeLocalLoadout,
  type FighterLoadout,
  type HairStyle,
} from '../fight3d/loadout';
import type { Shot } from '../fight3d/FightCanvas';
import WhenNear from './WhenNear';
import { useCopy } from '../i18n/LanguageContext';

const FightCanvas = lazy(() => import('../fight3d/FightCanvas'));

/** From the side, so the guard does not cover the face. */
const SHOT = { position: [-2.0, 1.5, 3.7], lookAt: [0, 0.86, 0.4], fov: 27 } as Shot;

/** Each head style as it looks on the boxer: stem height, flag length, flag count. */
const NOTE: Record<HairStyle, string> = {
  buzz: 'M11 25V5c3 5 9 5 8 12',
  fade: 'M11 25V11c2 4 7 4 6 9',
  afro: 'M11 25V4c3 4 9 4 8 10M11 11c3 4 9 4 8 10',
  long: 'M11 25V5c4 6 13 7 11 17',
  mohawk: 'M11 25V2c3 5 9 5 8 12',
  none: 'M11 25V5c3 5 9 5 8 12',
};

type ColourKey = 'skin' | 'hairColor' | 'trunks' | 'gloves' | 'boots';

export default function BoxerBuilder() {
  const t = useCopy().builder;
  const nav = useCopy().nav;
  const [look, setLook] = useState<FighterLoadout>(
    () => readLocalLoadout() ?? { ...cornerLoadout('a', 'tuneboxed'), hair: 'long', body: 'light', gloves: 7, trunks: 6, boots: 2 }
  );
  // It throws a jab in the new kit, then goes back to its guard.
  const [jab, setJab] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!jab) return;
    setBusy(true);
    const timer = window.setTimeout(() => setBusy(false), 620);
    return () => window.clearTimeout(timer);
  }, [jab]);

  // Saved the same way the locker room saves it, so the boxer built here is
  // the one that walks out when they join a room.
  const latest = useRef(look);
  const change = (patch: Partial<FighterLoadout>) => {
    latest.current = { ...latest.current, ...patch };
    setLook(latest.current);
    writeLocalLoadout(latest.current);
    setJab((n) => n + 1);
  };

  const colours = (label: string, key: ColourKey, list: readonly string[], off = false) => (
    <div className="builder__row" role="radiogroup" aria-label={label}>
      <span className="builder__label" aria-hidden="true">
        {label}
      </span>
      {list.map((hex, i) => (
        <button
          key={hex}
          type="button"
          role="radio"
          aria-checked={look[key] === i}
          aria-label={`${label} ${i + 1}`}
          disabled={off}
          className="builder__swatch"
          style={{ '--swatch': hex } as CSSProperties}
          onClick={() => change({ [key]: i })}
        />
      ))}
    </div>
  );

  return (
    <section className="builder">
      <div className="builder__panel">
        <h2>{t.title}</h2>
        <p className="builder__sub">{t.sub}</p>
        {colours(t.colour, 'skin', SKIN_HEX)}
        <div className="builder__row" role="radiogroup" aria-label={t.head}>
          <span className="builder__label" aria-hidden="true">
            {t.head}
          </span>
          {HAIR_STYLES.map((h, i) => (
            <button
              key={h}
              type="button"
              role="radio"
              aria-checked={look.hair === h}
              aria-label={`${t.head} ${i + 1}`}
              className="builder__note"
              onClick={() => change({ hair: h })}
            >
              <svg viewBox="0 0 28 34" aria-hidden="true">
                <path d={NOTE[h]} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                <ellipse cx="8" cy="27" rx="5.5" ry="4.6" fill={h === 'none' ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          ))}
        </div>
        {colours(t.flag, 'hairColor', HAIR_HEX, look.hair === 'none')}
        {colours(t.trunks, 'trunks', CLOTH_HEX)}
        {colours(t.gloves, 'gloves', CLOTH_HEX)}
        {colours(t.boots, 'boots', CLOTH_HEX)}
        <div className="builder__row" role="radiogroup" aria-label={t.build}>
          <span className="builder__label" aria-hidden="true">
            {t.build}
          </span>
          {BODY_TYPES.map((b, i) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={look.body === b}
              className="builder__build"
              onClick={() => change({ body: b })}
            >
              {t.builds[i]}
            </button>
          ))}
        </div>
        <div className="builder__actions">
          <Link to="/battle" className="app-store-btn">
            {nav.startBattle}
          </Link>
          <button
            type="button"
            className="text-link builder__random"
            onClick={() => change({ ...defaultLoadout(`${Date.now()}-${Math.random()}`), dance: look.dance })}
          >
            {t.random}
          </button>
        </div>
      </div>
      <div className="builder__stage" role="img" aria-label={t.preview}>
        <WhenNear>
          <Suspense fallback={null}>
            <FightCanvas mode="parade" shot={SHOT} parade={[{ name: '', loadout: look, pose: busy ? 'jab' : 'idle', beat: jab }]} />
          </Suspense>
        </WhenNear>
      </div>
    </section>
  );
}
