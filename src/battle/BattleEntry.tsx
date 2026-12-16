import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as battle from '../lib/battleClient';
import { isLocalPreview, liveRoomUrl } from '../lib/publicUrl';
import { supabaseConfigured } from '../lib/supabase';
import { signInWithTwitch, signOut, useTwitchIdentity } from '../lib/twitchAuth';
import { useCopy } from '../i18n/LanguageContext';

type Props = {
  /** Prefilled when a viewer follows a share link that already names the room. */
  initialCode?: string;
  /**
   * A viewer who arrived from a share link is being invited into one specific
   * room, so the copy commits to that rather than offering to host.
   */
  invited?: boolean;
  /**
   * The home page hero already makes the pitch above the card, so it turns
   * this off rather than saying the same thing twice.
   */
  showIntro?: boolean;
};

/**
 * The create-or-join card. Lives apart from the page around it because it is
 * the hero of the marketing home page as well as the whole of /battle, and
 * those two want different framing above it.
 */
export default function BattleEntry({
  initialCode = '',
  invited = false,
  showIntro = true,
}: Props) {
  const navigate = useNavigate();
  const t = useCopy().entry;

  // Prefilled with whatever this browser last played under, because typing
  // the same name is what reclaims a seat in a room already underway.
  const [name, setName] = useState(() => battle.lastName());
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [busy, setBusy] = useState<'join' | 'create' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { identity } = useTwitchIdentity();

  /**
   * Hosting is the default because that is who arrives here by typing the
   * address. Viewers almost always come through a share link, which sets
   * `invited` and puts the code in for them, so asking everyone for a code up
   * front only ever blocked the person who does not have one yet.
   */
  const [mode, setMode] = useState<'host' | 'join'>(invited ? 'join' : 'host');
  const [playKind, setPlayKind] = useState<'party' | 'bracket'>('party');
  const codeRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Choosing to join is a request to type a code, so the cursor goes there
  // rather than making them reach for the field they just asked for. Skipped
  // when invited, where the code is already filled in and the name is blank.
  useEffect(() => {
    if (mode === 'join' && !invited) codeRef.current?.focus();
  }, [mode, invited]);

  // Signing in fills the name in, but does not pin it. A streamer may want to
  // appear under something other than their channel name, so this only writes
  // into an empty field and never overwrites what they typed.
  useEffect(() => {
    if (identity) setName((current) => current || identity.displayName);
  }, [identity]);

  const run = async (kind: 'join' | 'create') => {
    setError(null);
    setBusy(kind);
    try {
      const session =
        kind === 'create'
          ? await battle.createRoom({
              displayName: name.trim(),
              format: playKind === 'bracket' ? 'bracket' : 'rounds',
              votingMode: playKind === 'bracket' ? 'everyone' : 'judge',
              playStyle: playKind === 'bracket' ? 'classic' : 'tuneboxed',
              twitchLogin: playKind === 'bracket' ? identity?.login ?? null : null,
              twitchAvatarUrl: playKind === 'bracket' ? identity?.avatarUrl ?? null : null,
            })
          : await battle.joinRoom(code.trim(), name.trim());
      const stayLocal = new URLSearchParams(window.location.search).has('stay');
      if (isLocalPreview() && !stayLocal) {
        window.location.replace(liveRoomUrl(session.room.code) + battle.handoffHash(session));
        return;
      }
      navigate(`/battle/${session.room.code}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!supabaseConfigured) {
    return (
      <div className="battle-card">
        <h1 className="battle-h1">Not configured yet</h1>
        <p className="battle-sub">
          Battle Mode needs Supabase credentials. Copy <code>.env.example</code> to{' '}
          <code>.env.local</code>, fill in the project URL and anon key, then restart the dev
          server.
        </p>
      </div>
    );
  }

  const nameOk = name.trim().length > 0;

  return (
    <div className="battle-card">
      {showIntro && (
        <>
          <h1 className="battle-h1">
            {invited ? t.joinTitle : t.hostTitle}
          </h1>
          <p className="battle-sub">
            {invited ? t.joinSub : t.hostSub}
          </p>
        </>
      )}

      <div className="battle-field">
        <label className="battle-label" htmlFor="battle-name">
          {t.nameLabel}
        </label>
        <input
          id="battle-name"
          ref={nameRef}
          className="battle-input"
          value={name}
          maxLength={24}
          placeholder={t.namePlaceholder}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      {mode === 'host' && (
        <div className="battle-modes" role="radiogroup" aria-label={t.modeLabel}>
          <button
            type="button"
            role="radio"
            aria-checked={playKind === 'party'}
            className={`battle-mode${playKind === 'party' ? ' battle-mode--on' : ''}`}
            onClick={() => setPlayKind('party')}
          >
            Party
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={playKind === 'bracket'}
            className={`battle-mode${playKind === 'bracket' ? ' battle-mode--on' : ''}`}
            onClick={() => setPlayKind('bracket')}
          >
            Bracket
          </button>
          <p className="battle-modes__note">{playKind === 'party' ? t.partyDesc : t.bracketDesc}</p>
        </div>
      )}

      {mode === 'join' && (
        <div className="battle-field">
          <label className="battle-label" htmlFor="battle-code">
            {t.codeLabel}
          </label>
          <input
            id="battle-code"
            ref={codeRef}
            className="battle-input battle-input--code"
            value={code}
            maxLength={5}
            placeholder="ABCDE"
            autoCapitalize="characters"
            autoComplete="off"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </div>
      )}

      <div>
        {mode === 'host' ? (
          <button
            className="battle-btn"
            disabled={busy !== null}
            onClick={() => {
              // A greyed-out button on arrival read as broken. It stays live,
              // and a missing name is answered by putting the cursor there.
              if (!nameOk) nameRef.current?.focus();
              else void run('create');
            }}
          >
            {busy === 'create' ? t.creating : t.host}
          </button>
        ) : (
          <button
            className="battle-btn"
            disabled={busy !== null}
            onClick={() => {
              if (!nameOk) nameRef.current?.focus();
              else if (code.trim().length !== 5) codeRef.current?.focus();
              else void run('join');
            }}
          >
            {busy === 'join' ? t.joining : t.join}
          </button>
        )}
      </div>

      {/* A viewer who followed a share link is being let into one room, so
          offering to host would only lead them away from it. */}
      {!invited && (
        <button
          className="battle-switch"
          disabled={busy !== null}
          onClick={() => {
            setError(null);
            setMode((m) => (m === 'host' ? 'join' : 'host'));
          }}
        >
          {mode === 'host' ? t.toJoin : t.toHost}
        </button>
      )}

      {/* Only offered to hosts. A viewer following a share link has no use for
          it, and asking them to authorise an app to join a game would cost
          more of them than it gains. */}
      {!invited &&
        playKind === 'bracket' &&
        mode === 'host' &&
        (identity ? (
          <div className="battle-twitch battle-twitch--on">
            {identity.avatarUrl && (
              <img className="battle-twitch-avatar" src={identity.avatarUrl} alt="" />
            )}
            <span className="battle-twitch-name">{identity.login}</span>
            <button className="battle-twitch-signout" onClick={() => void signOut()}>
              {t.signOut}
            </button>
          </div>
        ) : (
          <>
            <button
              className="battle-twitch-btn"
              onClick={() => void signInWithTwitch().catch((e) => setError(e.message))}
            >
              {t.twitch}
            </button>
            {/* Without this the button reads as a requirement, and most people
                hosting a battle are not streaming it. */}
            <p className="battle-twitch-hint">
              {t.twitchHint}
            </p>
          </>
        ))}

      {error && <div className="battle-error">{error}</div>}
    </div>
  );
}
