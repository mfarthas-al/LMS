import type { Config } from 'tailwindcss';

/**
 * LMS design tokens.
 *
 * - `brand` is the royal-blue accent (≈10% of the UI): primary actions, active states, focus, links.
 * - The `slate` scale is tuned to the product's cool blue-gray foundation, so existing `slate-*`
 *   classes pick up the design system automatically:
 *     slate-50  #F5F7FA  page background (≈60%)
 *     slate-100 #E9EEF5  secondary surfaces: selected nav, filters, grouped content (≈30%)
 *     slate-200 #DCE3EC  borders
 *     slate-500 #64748B  muted text
 *     slate-900 #172033  main text
 *   Cards and modals are white.
 * - Status colours map to Tailwind's defaults: emerald-600 success, amber-600 warning,
 *   red-600 error, sky-600 information. Use them for states, not decoration.
 */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEF3FE',
          100: '#DCE7FD',
          200: '#BCD0FB',
          300: '#8FB0F7',
          400: '#5A86F0',
          500: '#3563E4',
          600: '#1D4ED8',
          700: '#1E40AF',
          800: '#1E3A8A',
          900: '#172554',
        },
        slate: {
          50: '#F5F7FA',
          100: '#E9EEF5',
          150: '#E2E8F0',
          200: '#DCE3EC',
          300: '#C8D2DF',
          900: '#172033',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        // Moderate corners: premium without looking bubbly.
        lg: '0.5rem',
        xl: '0.875rem',
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
      backgroundImage: {
        // Signature gradient: light sky blue → royal blue → deep blue (hero banners, active nav, primary CTAs).
        hero: 'linear-gradient(120deg, #2D9CEB 0%, #2378E6 40%, #1D4ED8 72%, #1E3A8A 100%)',
        'brand-gradient': 'linear-gradient(135deg, #3B8FF0 0%, #1D4ED8 100%)',
        // Soft tinted tiles for statistics.
        'tile-blue': 'linear-gradient(160deg, #EEF5FF 0%, #E1ECFD 100%)',
        'tile-amber': 'linear-gradient(160deg, #FFF7EC 0%, #FDEBD3 100%)',
        'tile-green': 'linear-gradient(160deg, #ECFBF4 0%, #D8F3E6 100%)',
        'tile-rose': 'linear-gradient(160deg, #FFF1F1 0%, #FDE0E0 100%)',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgb(23 32 51 / 0.04)',
        card: '0 1px 2px 0 rgb(23 32 51 / 0.04), 0 1px 3px 0 rgb(23 32 51 / 0.03)',
        raised: '0 4px 16px -4px rgb(23 32 51 / 0.08), 0 2px 4px -2px rgb(23 32 51 / 0.04)',
        overlay: '0 16px 48px -12px rgb(23 32 51 / 0.18)',
        glow: '0 8px 20px -6px rgb(29 78 216 / 0.45)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        float: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        'pop-in': { from: { opacity: '0', transform: 'translateY(-4px) scale(0.98)' }, to: { opacity: '1', transform: 'none' } },
        // Home page decoration
        drift: {
          '0%, 100%': { transform: 'translate(0, 0) rotate(0deg)' },
          '33%': { transform: 'translate(10px, -14px) rotate(6deg)' },
          '66%': { transform: 'translate(-8px, 8px) rotate(-4deg)' },
        },
        'pulse-ring': { '0%': { transform: 'scale(1)', opacity: '0.55' }, '100%': { transform: 'scale(1.9)', opacity: '0' } },
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        'pop-in': 'pop-in 140ms ease-out',
        'fade-in': 'fade-in 150ms ease-out',
        'slide-in-left': 'slide-in-left 200ms ease-out',
        drift: 'drift 14s ease-in-out infinite',
        'drift-slow': 'drift 22s ease-in-out infinite reverse',
        'spin-slow': 'spin 40s linear infinite',
        'pulse-ring': 'pulse-ring 2.2s cubic-bezier(0.2, 0.6, 0.3, 1) infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
