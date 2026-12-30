'use client';

import React, { useEffect, useRef, useState } from 'react';

type SplashPhase = 'intro' | 'reveal' | 'leave';

/** Full-screen brand opening shown when the site first loads. */
export function SplashScreen({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<SplashPhase>('intro');
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timers: number[] = [];
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      timers.push(window.setTimeout(() => setPhase('leave'), 900));
      timers.push(window.setTimeout(() => doneRef.current(), 1400));
    } else {
      timers.push(window.setTimeout(() => setPhase('reveal'), 400));
      timers.push(window.setTimeout(() => setPhase('leave'), 2200));
      timers.push(window.setTimeout(() => doneRef.current(), 2750));
    }
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      className={`splash splash-${phase}`}
      role="status"
      aria-label="Omniseller is loading"
      onClick={() => doneRef.current()}
    >
      <div className="splash-inner">
        <img className="splash-logo" src="/omniseller-logo.png" alt="Omniseller" />
        <p className="splash-tagline">Port Harcourt&rsquo;s biggest marketplace</p>
      </div>
    </div>
  );
}

/** Small overlay with the Omniseller O while a new page opens. */
export function RouteLoader({ leaving = false }: { leaving?: boolean }) {
  return (
    <div className={`route-loader${leaving ? ' route-loader-leave' : ''}`} role="status" aria-label="Loading page">
      <div className="route-loader-mark">
        <img src="/omniseller-o.png" alt="" aria-hidden="true" />
      </div>
      <span className="route-loader-bar" aria-hidden="true"><span /></span>
    </div>
  );
}
