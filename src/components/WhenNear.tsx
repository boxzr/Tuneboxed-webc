import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Keeps its children mounted only while they are on screen or about to be. The
 * page has two live fights on it, and a laptop should only ever draw one.
 */
export default function WhenNear({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="when-near">
      {near && children}
    </div>
  );
}
