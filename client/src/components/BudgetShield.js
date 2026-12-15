import React, { useEffect, useId, useState } from 'react';

// The signature Xenova element: the logo's shield, filled with emerald light
// in proportion to how much of this month's budget is still unspent.
// It shifts to amber at 70% used and red at 90%+, matching the thresholds the
// Finance page already used for its progress bar.

const SHIELD =
  'M200 8 C270 20 340 50 390 70 L390 245 C390 335 300 395 200 432 C100 395 10 335 10 245 L10 70 C60 50 130 20 200 8 Z';
const HEIGHT = 440;

const toneFor = (usedPercent) => {
  if (usedPercent >= 90) return { a: '#FCA5A5', b: '#EF4444', glow: '#EF4444' };
  if (usedPercent >= 70) return { a: '#FCD34D', b: '#F59E0B', glow: '#F59E0B' };
  return { a: '#6EE7B7', b: '#10B981', glow: '#14B8A6' };
};

const BudgetShield = ({ usedPercent = 0, hasBudget = true, className = '', children }) => {
  const uid = useId().replace(/:/g, '');
  const [level, setLevel] = useState(0);

  // Remaining share of the budget, 0..1. Animates up from empty on mount.
  const remaining = hasBudget ? Math.max(0, Math.min(1, 1 - usedPercent / 100)) : 0;
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLevel(remaining));
    return () => cancelAnimationFrame(frame);
  }, [remaining]);

  const tone = toneFor(usedPercent);
  const offset = (1 - level) * (HEIGHT - 16);

  return (
    <div className={`relative ${className}`}>
      <svg viewBox="-14 -6 428 452" className="h-full w-full overflow-visible" role="img"
        aria-label={hasBudget ? `${Math.round(Math.max(0, 100 - usedPercent))}% of the monthly budget remains` : 'No monthly budget set'}>
        <defs>
          <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={tone.a} stopOpacity=".5" />
            <stop offset="1" stopColor={tone.b} stopOpacity=".26" />
          </linearGradient>
          <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={tone.a} />
            <stop offset="1" stopColor={tone.b} />
          </linearGradient>
          <clipPath id={`${uid}-clip`}>
            <path d={SHIELD} />
          </clipPath>
          <filter id={`${uid}-blur`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>

        {/* soft halo */}
        <path d={SHIELD} fill="none" stroke={tone.glow} strokeWidth="14" opacity=".35" filter={`url(#${uid}-blur)`} />
        {/* empty glass */}
        <path d={SHIELD} fill="rgb(var(--line) / 0.05)" />

        <g clipPath={`url(#${uid}-clip)`}>
          <g
            style={{
              transform: `translateY(${offset}px)`,
              transition: 'transform 1.2s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <rect x="-20" y="8" width="440" height={HEIGHT + 40} fill={`url(#${uid}-fill)`} />
            {/* bright meniscus at the fill line */}
            <rect x="-20" y="8" width="440" height="3" fill="#fff" opacity=".55" />
            <rect x="-20" y="11" width="440" height="22" fill="#fff" opacity=".08" />
          </g>
          {/* diagonal glass sheen */}
          <path d="M-20 -10 L250 -10 L-20 290 Z" fill="#fff" opacity=".07" />
        </g>

        <path
          d={SHIELD}
          fill="none"
          stroke={`url(#${uid}-rim)`}
          strokeWidth="3.5"
          strokeLinejoin="round"
          strokeDasharray={hasBudget ? undefined : '8 9'}
          opacity={hasBudget ? 1 : 0.55}
        />
        <path
          d={SHIELD}
          transform="translate(200 225) scale(.92) translate(-200 -225)"
          fill="none"
          stroke="#fff"
          strokeOpacity=".16"
          strokeWidth="1.5"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center px-[18%] pb-[6%] text-center">
        {children}
      </div>
    </div>
  );
};

export default BudgetShield;
