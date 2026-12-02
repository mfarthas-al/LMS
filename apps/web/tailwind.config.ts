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
        xl: '0.75rem',
        '2xl': '0.875rem',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgb(23 32 51 / 0.04)',
        card: '0 1px 2px 0 rgb(23 32 51 / 0.04), 0 1px 3px 0 rgb(23 32 51 / 0.03)',
        raised: '0 4px 16px -4px rgb(23 32 51 / 0.08), 0 2px 4px -2px rgb(23 32 51 / 0.04)',
        overlay: '0 16px 48px -12px rgb(23 32 51 / 0.18)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'slide-in-left': 'slide-in-left 200ms ease-out',
      },
    },
  },
  plugins: [],
} satisfies Config;
