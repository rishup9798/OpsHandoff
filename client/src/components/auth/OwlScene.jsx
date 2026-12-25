import { useEffect, useRef, useState } from 'react';
import OwlFallback from './OwlFallback';

/**
 * Shows the 3D owl, loading Three.js only when a sign-in screen is open. If anything
 * fails, the drawn owl stays. The scene is decorative and hidden from screen readers.
 */
export default function OwlScene({ state, reading = 0 }) {
  const host = useRef(null);
  const scene = useRef(null);
  const latest = useRef({ state, reading });
  const [ready, setReady] = useState(false);
  latest.current = { state, reading };

  useEffect(() => {
    let cancelled = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowPower = window.matchMedia('(max-width: 1023px)').matches;
    import('./owl3d')
      .then(({ createOwlScene }) => {
        if (cancelled || !host.current) return;
        scene.current = createOwlScene(host.current, { reducedMotion, lowPower, onLost: () => setReady(false) });
        scene.current.set(latest.current.state, latest.current.reading);
        setReady(true);
      })
      .catch(() => setReady(false)); // no WebGL, or the chunk did not load
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.set(state, reading);
  }, [state, reading]);

  return (
    <div className="relative h-full w-full" aria-hidden="true" data-testid="owl" data-owl-state={state} data-owl-renderer={ready ? '3d' : 'drawn'}>
      {!ready && <div className="absolute inset-0"><OwlFallback state={state} /></div>}
      <div ref={host} className={`absolute inset-0 transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  );
}
