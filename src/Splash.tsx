import { useEffect, useRef } from 'react';

const SHOW_MS = 2200; // how long the splash stays; the sign-in check runs underneath meanwhile
const FADE_MS = 450;

/** Premium brand splash: maroon gradient, the Gurupadukam emblem, gold wordmark. Pure CSS: nothing heavy to load, never blocks. */
export function Splash({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const leave = setTimeout(() => root.current?.classList.add('leaving'), reduced ? 500 : SHOW_MS);
    const done = setTimeout(onDone, (reduced ? 500 : SHOW_MS) + FADE_MS);
    return () => { clearTimeout(leave); clearTimeout(done); };
  }, [onDone]);
  return (
    <div className="splash" ref={root} role="presentation" onClick={onDone}>
      <img className="splash-logo" src="/logo.png" alt="" width={170} height={170} />
      <div className="splash-word">GURUPADUKAM</div>
      <div className="splash-divider" aria-hidden><i /><b>◆</b><i /></div>
      <div className="splash-tag">ADMIN CONSOLE</div>
      <div className="splash-track" aria-hidden><span style={{ animationDuration: `${SHOW_MS}ms` }} /></div>
    </div>
  );
}
