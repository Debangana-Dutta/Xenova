import React from 'react';
import { LogoFull } from './Logo';
import AmbientBackground from './AmbientBackground';
import ThemeSwitch from './ThemeSwitch';

// Immersive sign-in: the painted valley fills the screen, the brand sits on
// the left (desktop), and a refined frosted panel holds the form.
const AuthShell = ({ title, subtitle, children, footer }) => (
  <div className="auth-shell relative min-h-[100svh] overflow-hidden">
    <AmbientBackground />
    <ThemeSwitch className="fixed right-4 top-4 z-30" />

    <div className="relative z-10 mx-auto grid min-h-[100svh] w-full max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.1fr_1fr] lg:px-10">
      <section className="hidden flex-col items-start lg:flex">
        <LogoFull width={168} plate="always" className="auth-logo" />
        <h2 className="auth-tagline mt-8 max-w-[540px] font-display text-[42px] font-semibold leading-[1.12] tracking-tight">
          Your goals.<br />Your growth.<br />Your journey.
        </h2>
        <p className="auth-sub mt-4 max-w-sm text-[15px] leading-relaxed">
          A calm place to plan your studies, protect your focus and look after your money.
        </p>
      </section>

      <section className="mx-auto w-full max-w-[430px]">
        <div className="mb-6 flex justify-center lg:hidden">
          <LogoFull width={118} plate="always" />
        </div>
        <div className="auth-panel animate-page-in">
          <h1 className="font-display text-[28px] font-semibold leading-tight text-ink">{title}</h1>
          <div className="mt-2 text-sm leading-relaxed text-mute">{subtitle}</div>
          <div className="mt-7">{children}</div>
          <div className="mt-6 border-t border-line/10 pt-5 text-center text-sm text-mute">{footer}</div>
        </div>
      </section>
    </div>
  </div>
);

export default AuthShell;
