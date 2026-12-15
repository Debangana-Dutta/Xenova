import { useEffect, useRef } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useStudyRoom } from '../study/StudyRoom';

export default function ThemeToggle() {
  const { preference, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const { prefs, set, loaded } = useStudyRoom();
  const applied = useRef(false);
  // Once the account preferences arrive, apply the saved theme a single time;
  // after that, save the user's own changes back to the account.
  useEffect(() => {
    if (!loaded || applied.current) return;
    applied.current = true;
    if (prefs.theme && prefs.theme !== preference) setTheme(prefs.theme);
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!applied.current) return;
    if (preference !== prefs.theme) set({ theme: preference });
  }, [preference]); // eslint-disable-line react-hooks/exhaustive-deps
  const label = resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label}
      className="float-btn fixed right-3 top-2 z-40">
      {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
