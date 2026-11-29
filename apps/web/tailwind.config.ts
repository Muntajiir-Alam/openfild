import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          shell: '#0B120D',
          dark: '#0C140F',
          darkHero: '#0D1710',
          darkCard: '#121C16',
          canvas: '#F5F7F6',
          surface: '#FFFFFF',
          border: '#E6EBE8',
          sage: '#DCEADF',
          emerald: '#22C55E',
          emeraldDark: '#15803D',
          coral: '#EF4444',
          amberBg: '#FEF3C7',
          amberText: '#92400E',
          textPrimary: '#111827',
          textMuted: '#6B7280',
        },
      },
    },
  },
  plugins: [],
};

export default config;
