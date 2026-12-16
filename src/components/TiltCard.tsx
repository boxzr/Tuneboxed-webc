import type { ReactNode } from 'react';
import { useTilt } from '../lib/pointerFx';

/** Leans its contents toward the cursor. */
export default function TiltCard({ children, className, deg = 3 }: { children: ReactNode; className?: string; deg?: number }) {
  return (
    <div className={className} ref={useTilt<HTMLDivElement>(deg)}>
      {children}
    </div>
  );
}
