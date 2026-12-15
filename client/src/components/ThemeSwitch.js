import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

// Small light/dark switch for pages outside the signed-in layout.
export default function ThemeSwitch({ className = '' }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label} className={`float-btn ${className}`}>
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
