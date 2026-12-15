import React from 'react';

// Recharts tooltip body styled as a small glass panel. Pass as
// <Tooltip content={<GlassTooltip format={formatCurrency} />} />.
const GlassTooltip = ({ active, payload, label, format = (v) => v, labelFormat }) => {
  if (!active || !payload?.length) return null;
  const heading = labelFormat ? labelFormat(label, payload) : label ?? payload[0]?.name;
  return (
    <div className="glass glass-strong min-w-[130px] rounded-xl px-3 py-2.5 shadow-xl">
      {heading && <p className="mb-1.5 text-xs font-semibold text-ink">{heading}</p>}
      <ul className="space-y-1">
        {payload.map((item) => (
          <li key={item.dataKey || item.name} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-mute">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: item.color || item.payload?.fill || item.stroke }}
              />
              {item.name}
            </span>
            <span className="num font-semibold text-ink">{format(item.value, item)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default GlassTooltip;
