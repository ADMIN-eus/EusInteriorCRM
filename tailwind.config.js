/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--background) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-subtle': 'rgb(var(--surface-subtle) / <alpha-value>)',
        'surface-elevated': 'rgb(var(--surface-elevated) / <alpha-value>)',
        border: 'rgb(var(--border) / <alpha-value>)',
        'border-subtle': 'rgb(var(--border-subtle) / <alpha-value>)',
        'border-gold': 'rgb(var(--border-gold) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        'muted-text': 'rgb(var(--muted-text) / <alpha-value>)',
        bronze: {
          DEFAULT: 'rgb(var(--bronze) / <alpha-value>)',
          light: 'rgb(var(--bronze-light) / <alpha-value>)',
          dark: 'rgb(var(--bronze-dark) / <alpha-value>)',
        },
        gold: {
          light: '#F5D77F',
          DEFAULT: '#D4AF37',
          dark: '#9A781E',
          glow: 'rgba(212, 175, 55, 0.3)',
        },
        deep: 'rgb(var(--deep-accent) / <alpha-value>)',
        status: {
          sage: 'rgb(var(--status-sage) / <alpha-value>)',
          ochre: 'rgb(var(--status-ochre) / <alpha-value>)',
          clay: 'rgb(var(--status-clay) / <alpha-value>)',
          slate: 'rgb(var(--status-slate) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Cinzel', 'serif'],
        serif: ['Fraunces', 'Cinzel', 'Georgia', 'serif'],
        cinzel: ['Cinzel', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Outfit', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        card: '16px',
        input: '11px',
        chip: '9999px',
        '2xl': '20px',
        '3xl': '26px',
      },
      boxShadow: {
        hairline: '0 0 0 1px rgb(var(--border) / 0.8)',
        subtle: '0 1px 3px rgba(15, 15, 18, 0.04), 0 1px 2px rgba(15, 15, 18, 0.02)',
        card: '0 4px 20px -4px rgba(15, 15, 18, 0.06), 0 1px 3px -1px rgba(15, 15, 18, 0.04)',
        elevated: '0 18px 40px -12px rgba(15, 15, 18, 0.12), 0 4px 12px -2px rgba(15, 15, 18, 0.06)',
        luxe: '0 24px 60px -16px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(212, 175, 55, 0.15)',
        'gold-glow': '0 0 25px -4px rgba(212, 175, 55, 0.35)',
        'gold-sm': '0 0 12px -2px rgba(212, 175, 55, 0.25)',
        'gold-lg': '0 12px 35px -8px rgba(212, 175, 55, 0.45)',
        specular: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.12)',
        'inner-gold': 'inset 0 0 0 1px rgba(212, 175, 55, 0.35)',
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '0.9' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
      },
      animation: {
        shimmer: 'shimmer 2.5s infinite linear',
        pulseGlow: 'pulseGlow 3s ease-in-out infinite',
        float: 'float 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
