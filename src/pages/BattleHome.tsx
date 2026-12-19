import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import BattleEntry from '../battle/BattleEntry';
import * as battle from '../lib/battleClient';
import { isLocalPreview, liveRoomUrl } from '../lib/publicUrl';
import type { BattleSession } from '../types/battle';
import logo from '../assets/tuneboxed-battle-logo.png';
import { useCopy } from '../i18n/LanguageContext';
import { cornerLoadout, readLocalLoadout } from '../fight3d/loadout';
import '../battle/battle.css';
import '../styles/ring.css';
import '../styles/glass.css';

const FightCanvas = lazy(() => import('../fight3d/FightCanvas'));

/**
 * Standalone entry point for a stream battle. Viewers arrive here from a
 * shared link with the code already in the URL, so the code field is
 * prefilled and they only have to pick a name.
 */
export default function BattleHome() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const t = useCopy().entry;

  useEffect(() => {
    document.title = code ? t.joinPageTitle : t.playTitle;
  }, [code, t]);

  /*
   * Somebody who is already in this room gets taken back to it.
   *
   * Reopening the invite link is how most people come back after closing the
   * tab, and asking them for a name at that point put them behind their own
   * seat: the name was taken, by them. Checking the stored session first
   * turns the link into a way back in rather than a locked door.
   */
  const [checking, setChecking] = useState(Boolean(code));
  useEffect(() => {
    if (!code) return;
    let live = true;
    void battle.resumeRoom(code).then((ok) => {
      if (!live) return;
      if (ok) {
        const stored = battle.loadSession(code);
        if (isLocalPreview() && stored) {
          window.location.replace(
            liveRoomUrl(code) +
              battle.handoffHash({
                token: stored.token,
                player: { id: stored.playerId },
                room: { code: code.toUpperCase() },
              } as BattleSession)
          );
          return;
        }
        navigate(`/battle/${code.toUpperCase()}`, { replace: true });
      }
      else setChecking(false);
    });
    return () => {
      live = false;
    };
  }, [code, navigate]);

  // The boxer they built is already in the ring, waiting for somebody to fight.
  const [mine] = useState(() => readLocalLoadout() ?? cornerLoadout('a', 'Ashley'));

  return (
    <div className="battle door">
      <div className="door__side">
        <Link to="/" className="door__logo">
          <img src={logo} alt="TuneBoxed" />
        </Link>
        <div className="battle battle--embedded ring-form">
          {checking ? (
            <p className="battle-sub">{t.finding}</p>
          ) : (
            <BattleEntry initialCode={code ?? ''} invited={Boolean(code)} />
          )}
        </div>
      </div>
      <div className="door__ring fight__ring" aria-hidden="true">
        <Suspense fallback={null}>
          <FightCanvas
            mode="bout"
            a={{ name: '', loadout: mine, pose: 'idle' }}
            b={{ name: '', loadout: cornerLoadout('b', 'Marcus'), pose: 'idle' }}
          />
        </Suspense>
      </div>
    </div>
  );
}
