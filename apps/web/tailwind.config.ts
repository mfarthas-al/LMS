import type { Config } from 'tailwindcss';

/**
 * LMS design tokens — the approved home page look (60/30/10):
 *   sky background (slate-50 #EAF4FB), ocean structure (brand-600 #0B4A6F), coral accents (coral #FF6B5A).
 * - `brand` is the ocean scale: primary buttons, active states, headings, links.
 * - `coral` is the accent for the one most important action on a screen and small dots/highlights.
 * - The `slate` scale is tinted toward sky blue, so existing `slate-*` classes follow the palette.
 * - Cards are white with very large soft corners (rounded-3xl = 2rem) and a faint ring, no heavy shadows.
 * - Status colours stay Tailwind's: emerald success, amber warning, red error.
 */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EAF4FB',
          100: '#D6EAF7',
          200: '#B3D6EE',
          300: '#7FB8DD',
          400: '#3F8EC0',
          500: '#0E5C89',
          600: '#0B4A6F',
          700: '#093D5C',
          800: '#07324B',
          900: '#05253A',
        },
        coral: {
          DEFAULT: '#FF6B5A',
          50: '#FFF3F1',
          100: '#FFE4E0',
          200: '#FFC9C1',
          500: '#FF6B5A',
          600: '#F0503E',
          700: '#C9392A',
        },
        slate: {
          50: '#EAF4FB',
          100: '#E1EEF7',
          150: '#D8E8F3',
          200: '#D2E1EC',
          300: '#B9CCDB',
          900: '#0B2F47',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        // Moderate corners: premium without looking bubbly.
        lg: '0.625rem',
        xl: '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
      backgroundImage: {
        // Signature gradient: light sky blue → royal blue → deep blue (hero banners, active nav, primary CTAs).
        hero: 'linear-gradient(125deg, #0E5C89 0%, #0B4A6F 55%, #07324B 100%)',
        'brand-gradient': 'linear-gradient(135deg, #0E5C89 0%, #0B4A6F 100%)',
        // Soft tinted tiles for statistics.
        'tile-blue': 'linear-gradient(160deg, #FFFFFF 0%, #EAF4FB 100%)',
        'tile-amber': 'linear-gradient(160deg, #FFFFFF 0%, #FFF1E2 100%)',
        'tile-green': 'linear-gradient(160deg, #FFFFFF 0%, #E6F7EF 100%)',
        'tile-rose': 'linear-gradient(160deg, #FFFFFF 0%, #FFE4E0 100%)',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgb(23 32 51 / 0.04)',
        card: '0 1px 2px 0 rgb(23 32 51 / 0.04), 0 1px 3px 0 rgb(23 32 51 / 0.03)',
        raised: '0 4px 16px -4px rgb(23 32 51 / 0.08), 0 2px 4px -2px rgb(23 32 51 / 0.04)',
        overlay: '0 16px 48px -12px rgb(23 32 51 / 0.18)',
        glow: '0 8px 20px -8px rgb(11 74 111 / 0.45)',
        coral: '0 8px 18px -6px rgb(255 107 90 / 0.6)',
        pill: '0 6px 24px -12px rgb(11 47 71 / 0.18)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        rise: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'none' } },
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
        rise: 'rise 520ms cubic-bezier(0.22, 1, 0.36, 1) both',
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
