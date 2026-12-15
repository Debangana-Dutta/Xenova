import React from 'react';

// Small presentational primitives shared by every page so spacing, headings
// and empty/loading states stay consistent.

export const PageHeader = ({ title, description, actions }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <h1 className="page-title text-2xl font-bold text-ink sm:text-[28px] sm:leading-9">{title}</h1>
      {description && <p className="page-sub mt-1 max-w-xl text-sm">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Card = ({ className = '', as: Tag = 'div', children, ...rest }) => (
  <Tag className={`glass ${className}`} {...rest}>
    {children}
  </Tag>
);

export const CardHeader = ({ title, subtitle, action }) => (
  <div className="mb-4 flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-mute">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const Skeleton = ({ className = '' }) => (
  <div className={`skeleton ${className}`} aria-hidden="true" />
);

export const EmptyState = ({ icon: Icon, title, message, action, compact = false }) => (
  <div className={`flex flex-col items-center justify-center text-center ${compact ? 'py-8' : 'py-14'}`}>
    {Icon && (
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-line/10 bg-line/5 text-accent">
        <Icon size={22} strokeWidth={1.75} />
      </span>
    )}
    <p className="text-sm font-semibold text-ink">{title}</p>
    {message && <p className="mt-1 max-w-xs text-sm text-mute">{message}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const FieldError = ({ message }) =>
  message ? (
    <p className="mt-1.5 text-xs font-medium text-bad" role="alert">
      {message}
    </p>
  ) : null;

// Round icon container used by stat cards and list rows.
export const IconTile = ({ icon: Icon, tone = 'brand', size = 18, className = '' }) => {
  const tones = {
    brand: 'bg-brand/15 text-accent',
    aqua: 'bg-aqua/15 text-aqua',
    warn: 'bg-warn/15 text-warn',
    bad: 'bg-bad/15 text-bad',
    mute: 'bg-line/10 text-mute',
  };
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]} ${className}`}>
      <Icon size={size} strokeWidth={2} />
    </span>
  );
};
