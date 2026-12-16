import { useSfxMuted, setSfxMuted, wakeSfx } from '../fightSfx';

/** The speaker in the corner of the ring. Remembered from one visit to the next. */
export default function SoundButton({ on, onWant }: { on: boolean; onWant?: () => void }) {
  const muted = useSfxMuted();
  const playing = on && !muted;
  return (
    <button
      type="button"
      className="fight__sound"
      aria-pressed={playing}
      aria-label="Fight sounds"
      title={playing ? 'Mute fight sounds' : 'Play fight sounds'}
      onClick={() => {
        setSfxMuted(playing);
        if (playing) return;
        wakeSfx();
        onWant?.();
      }}
    >
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 7.8v4.4h3l4 3.3v-11l-4 3.3z" fill="currentColor" />
        {playing ? <path d="M13 7.4a3.6 3.6 0 0 1 0 5.2M15.2 5.2a6.8 6.8 0 0 1 0 9.6" /> : <path d="m13.2 8 4 4m0-4-4 4" />}
      </svg>
    </button>
  );
}
