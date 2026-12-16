import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

/**
 * The headline fights too. Its last words are split into two corners that run
 * into each other on arrival, and flinch when the visitor lands a punch.
 */

type Side = 'a' | 'b';

export interface HeroTitleHandle {
  hit: (side: Side) => void;
}

const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** "boxing fights" → "boxing" + " fights"; text without spaces splits down the middle. */
function corners(text: string): [string, string] {
  const words = text.split(' ');
  if (words.length > 1) {
    const at = Math.ceil(words.length / 2);
    return [words.slice(0, at).join(' '), words.slice(at).join(' ')];
  }
  const chars = Array.from(text);
  const at = Math.ceil(chars.length / 2);
  return [chars.slice(0, at).join(''), chars.slice(at).join('')];
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const HeroTitle = forwardRef<HeroTitleHandle, { lead: string; punch: string }>(function HeroTitle({ lead, punch }, ref) {
  const [left, right] = corners(punch);
  const gap = punch.includes(' ') ? ' ' : '';
  const a = useRef<HTMLSpanElement>(null);
  const b = useRef<HTMLSpanElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      hit(side) {
        if (calm()) return;
        const [from, to] = side === 'a' ? [a.current, b.current] : [b.current, a.current];
        const dir = side === 'a' ? 1 : -1;
        from?.animate([{ transform: 'none' }, { transform: `translateX(${dir * 5}px)`, offset: 0.3 }, { transform: 'none' }], {
          duration: 320,
          easing: OUT,
        });
        to?.animate(
          [{ transform: 'none' }, { transform: `translateX(${dir * 9}px)`, offset: 0.25 }, { transform: 'none' }],
          { duration: 380, delay: 40, easing: 'ease-out' }
        );
      },
    }),
    []
  );

  // Both sides come in and meet in the middle. Position only: scaling, skewing or
  // fading type makes the browser resample a picture of it, and it goes soft.
  useEffect(() => {
    if (calm()) return;
    const charge = (el: HTMLElement | null, dir: 1 | -1) =>
      el?.animate(
        [
          { transform: `translateX(${-dir * 28}px)`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
          { transform: `translateX(${dir * 3}px)`, offset: 0.5, easing: OUT },
          { transform: 'none' },
        ],
        { duration: 460, fill: 'backwards' }
      );
    const runs = [charge(a.current, 1), charge(b.current, -1)];
    return () => runs.forEach((r) => r?.cancel());
  }, [punch]);

  return (
    <h1 className="hero__title">
      {lead}{' '}
      <span className="hero__punch">
        <span className="hero__side hero__side--a" ref={a}>{left}</span>
        {gap}
        <span className="hero__side hero__side--b" ref={b}>{right}</span>
      </span>
    </h1>
  );
});

export default HeroTitle;
