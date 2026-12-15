/** @type {import('tailwindcss').Config} */
// All colours resolve to CSS variables declared in src/index.css, so the same
// utility classes (text-ink, bg-canvas, border-line/10 ...) work in both the
// dark (default) and light themes. Variables hold bare "R G B" triplets so
// Tailwind's opacity modifiers keep working.
const token = (name) => `rgb(var(${name}) / <alpha-value>)`;

module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        canvas: token('--canvas'),
        surface: token('--surface'),
        ink: token('--ink'),
        mute: token('--mute'),
        line: token('--line'),
        brand: token('--brand'), // emerald  #10B981
        aqua: token('--aqua'), // teal     #14B8A6
        accent: token('--accent'), // readable emerald for text on glass
        ok: token('--ok'),
        warn: token('--warn'),
        amber: token('--amber'),
        bad: token('--bad'),
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Shippori Mincho"', '"Iowan Old Style"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        glow: '0 0 0 1px rgb(var(--brand) / 0.25), 0 10px 40px -10px rgb(var(--brand) / 0.35)',
      },
      keyframes: {
        'page-in': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        'fade-out': { '0%': { opacity: '1' }, '100%': { opacity: '0' } },
        'pop-in': {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'pop-out': {
          '0%': { opacity: '1', transform: 'translateY(0) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(10px) scale(0.98)' },
        },
        'slide-in': {
          '0%': { transform: 'translateX(24px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        'slide-out': {
          '0%': { transform: 'translateX(0)', opacity: '1' },
          '100%': { transform: 'translateX(24px)', opacity: '0' },
        },
        'slide-in-left': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'slide-out-left': {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-100%)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        drift: {
          '0%, 100%': { transform: 'translate3d(0,0,0) scale(1)' },
          '50%': { transform: 'translate3d(3%, 4%, 0) scale(1.08)' },
        },
        shrink: { '0%': { transform: 'scaleX(1)' }, '100%': { transform: 'scaleX(0)' } },
      },
      animation: {
        'page-in': 'page-in 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in': 'fade-in 0.2s ease-out',
        'fade-out': 'fade-out 0.18s ease-in forwards',
        'pop-in': 'pop-in 0.26s cubic-bezier(0.22, 1, 0.36, 1)',
        'pop-out': 'pop-out 0.18s ease-in forwards',
        'slide-in': 'slide-in 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-out': 'slide-out 0.2s ease-in forwards',
        'slide-in-left': 'slide-in-left 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-out-left': 'slide-out-left 0.2s ease-in forwards',
        shimmer: 'shimmer 1.8s linear infinite',
        'drift-a': 'drift 38s ease-in-out infinite',
        'drift-b': 'drift 52s ease-in-out infinite reverse',
      },
    },
  },
  plugins: [],
};
