import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';

// Recharts draws plain SVG, so it can't read Tailwind classes. These values
// mirror the CSS design tokens in index.css for each theme.
const DARK = {
  grid: 'rgba(255,255,255,0.07)',
  axis: '#94A3A5',
  income: '#10B981',
  incomeSoft: '#34D399',
  expense: '#F59E0B',
  focus: '#14B8A6',
  track: 'rgba(255,255,255,0.08)',
  cursor: 'rgba(255,255,255,0.05)',
};

const LIGHT = {
  grid: 'rgba(6,60,45,0.10)',
  axis: '#526A64',
  income: '#059669',
  incomeSoft: '#10B981',
  expense: '#D97706',
  focus: '#0D9488',
  track: 'rgba(6,60,45,0.08)',
  cursor: 'rgba(6,60,45,0.05)',
};

export const useChartTheme = () => {
  const { resolvedTheme } = useTheme();
  return useMemo(() => (resolvedTheme === 'dark' ? DARK : LIGHT), [resolvedTheme]);
};
