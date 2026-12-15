import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AmbientBackground, { MotionToggle } from '../components/AmbientBackground';
import ThemeSwitch from '../components/ThemeSwitch';
import { LogoFull } from '../components/Logo';

const FEATURES = [['Plan your studies', 'Subjects, topics and a calm calendar of study blocks.'], ['Focus beautifully', 'Seven full-screen living environments with quiet ambient sound.'], ['Grow your world', 'Real study time grows a garden and opens a mountain trail.'], ['Mind your money', 'Track spending gently against a monthly budget.']];

export default function Landing() {
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to="/dashboard" replace />;
  return (
    <div className="auth-shell relative min-h-[100svh] px-5 py-5 text-ink sm:px-8">
      <AmbientBackground pauseButton={false} />
      <main className="relative z-10 mx-auto flex min-h-[calc(100svh-2.5rem)] max-w-6xl flex-col">
        {/* Compact header: the logo keeps its own proportions and only takes the room it needs */}
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="landing-logo" aria-label="Xenova home"><LogoFull width={78} plate="always" /></Link>
          <nav className="flex items-center gap-2" aria-label="Account">
            <Link to="/login" className="landing-link">Log in</Link>
            <MotionToggle />
            <ThemeSwitch />
          </nav>
        </header>
        <section className="landing-hero my-auto py-8 sm:py-10">
          <h1 className="auth-tagline landing-title font-display font-semibold">Your goals. Your growth. Your journey.</h1>
          <p className="auth-sub landing-lead mt-4 max-w-lg">Your space to plan smarter, stay focused and make every day count.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary rounded-full px-6 py-3 text-base">Start your journey</Link>
            <Link to="/login" className="landing-ghost">Log in</Link>
          </div>
        </section>
        <ul className="grid gap-3 pb-1 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([title, text]) => (
            <li key={title} className="auth-panel landing-card"><h2 className="font-display text-base font-semibold sm:text-lg">{title}</h2><p className="mt-1 text-sm text-mute">{text}</p></li>
          ))}
        </ul>
      </main>
    </div>
  );
}
