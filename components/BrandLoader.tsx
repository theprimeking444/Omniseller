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
    // The splash always plays on every device.
    timers.push(window.setTimeout(() => setPhase('reveal'), 400));
    timers.push(window.setTimeout(() => setPhase('leave'), 3000));
    timers.push(window.setTimeout(() => doneRef.current(), 3550));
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
