const c = (v) => `rgb(var(--c-${v}) / <alpha-value>)`;
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { bg: c('bg'), surface: c('surface'), card: c('card'), line: c('line'), ink: c('ink'), muted: c('muted'),
        accent: c('accent'), 'accent-hover': c('accent-hover'), 'on-accent': c('on-accent'), ok: c('ok'), warn: c('warn'), bad: c('bad') },
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      keyframes: { fadeUp: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } } },
      animation: { 'fade-up': 'fadeUp .35s ease both' },
    },
  },
  plugins: [],
};
