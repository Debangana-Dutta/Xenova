import React from 'react';

const base = process.env.PUBLIC_URL || '';

// The official Xenova logo. `brand/xenova-logo-original.png` is the exact
// uploaded master and is never modified; the files used here are resized
// copies of it (transparent padding trimmed) and, for small sizes where the
// wordmark would be unreadable, a crop of the emblem.
export const LOGO_SRC = {
  full: `${base}/brand/xenova-logo-360.png`,
  fullLarge: `${base}/brand/xenova-logo-trimmed.png`,
  fullSmall: `${base}/brand/xenova-logo-200.png`,
  emblem: `${base}/brand/xenova-emblem-96.png`,
  emblemLarge: `${base}/brand/xenova-emblem-192.png`,
};
const RATIO = 691 / 637; // height / width of the trimmed logo

// Full logo (emblem + wordmark). In dark mode it sits on an ivory plate so the
// navy wordmark and ring stay legible without altering the artwork.
export const LogoFull = ({ width = 220, className = '', plate = 'auto' }) => {
  const src = width > 300 ? LOGO_SRC.fullLarge : width > 150 ? LOGO_SRC.full : LOGO_SRC.fullSmall;
  return (
    <span className={`logo-plate ${plate === 'always' ? 'logo-plate-on' : plate === 'never' ? '' : 'logo-plate-dark'} ${className}`}>
      <img src={src} alt="Xenova" width={width} height={Math.round(width * RATIO)} className="block select-none" draggable="false" />
    </span>
  );
};

// Emblem only, for compact places (collapsed sidebar, mobile bar, loaders).
export const LogoIcon = ({ size = 36, className = '', plate = 'auto' }) => (
  <span className={`logo-plate logo-plate-round ${plate === 'always' ? 'logo-plate-on' : plate === 'never' ? '' : 'logo-plate-dark'} ${className}`}>
    <img src={size > 64 ? LOGO_SRC.emblemLarge : LOGO_SRC.emblem} alt="" aria-hidden="true" width={size} height={size}
      className="block shrink-0 select-none" draggable="false" />
  </span>
);

// Kept for older imports: the mark is now the official logo.
export const LogoMark = ({ width = 220, className = '' }) => <LogoFull width={width} className={className} />;

export const BrandLockup = ({ collapsed = false, iconSize = 30 }) => (
  collapsed || iconSize < 30
    ? <span className="flex items-center"><LogoIcon size={iconSize + 6} /><span className="sr-only">Xenova</span></span>
    : <span className="flex items-center"><LogoFull width={112} /></span>
);

// Visible brand name for screen readers only: the logo image already shows it.
export const Wordmark = ({ className = '' }) => <span className={`sr-only ${className}`}>Xenova</span>;
