'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ShoppingCart } from 'lucide-react';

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
      timers.push(window.setTimeout(() => setPhase('leave'), 260));
      timers.push(window.setTimeout(() => doneRef.current(), 700));
    } else {
      timers.push(window.setTimeout(() => setPhase('reveal'), 560));
      timers.push(window.setTimeout(() => setPhase('leave'), 1950));
      timers.push(window.setTimeout(() => doneRef.current(), 2500));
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
        <div className="splash-logo">
          <span className="splash-glow" aria-hidden="true" />
          <img className="splash-o" src="/omniseller-o.png" alt="" aria-hidden="true" />
          <img className="splash-word" src="/omniseller-word.png" alt="Omniseller" />
        </div>
        <div className="splash-loader" aria-hidden="true">
          <span className="splash-track"><span className="splash-fill" /></span>
          <span className="splash-cart"><ShoppingCart size={19} strokeWidth={2.4} /></span>
        </div>
        <p className="splash-note">Port Harcourt&rsquo;s marketplace</p>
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
