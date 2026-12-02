/**
 * DAMA Deep Navy & Dark Blue Glassmorphism Palette
 * ---------------------------------------------------------------------------
 * Light & Dark Frosted Glass built around the official deep-navy DAMA identity:
 *   - brand / indigo / navy -> Midnight & Royal Navy (#0A1730 .. #1E3A8A)
 *   - blue                  -> Deep Sapphire & Cobalt Blue (#1D4ED8 .. #1E3A8A)
 *   - sky / cyan / accent   -> Oceanic Steel & Slate-Blue highlights
 *   - ink                   -> Crisp Navy-Ink (#0A1730) & Cool Slate hierarchy
 *   - Semantic emerald (positive), amber (processing), rose (negative) preserved.
 *
 * @type {import('tailwindcss').Config}
 */
const navy = {
  50: '#EFF4FB',
  100: '#DCE6F5',
  200: '#B8CEEB',
  300: '#8BAEDC',
  400: '#5887C8',
  500: '#2D62AD',
  600: '#1B458B',
  700: '#163570',
  800: '#0F274A',
  900: '#0A1730',
  950: '#060E1F',
};

const darkBlue = {
  50: '#EFF6FF',
  100: '#DBEAFE',
  200: '#BFDBFE',
  300: '#93C5FD',
  400: '#60A5FA',
  500: '#3B82F6',
  600: '#1D4ED8',
  700: '#1E40AF',
  800: '#1E3A8A',
  900: '#122659',
  950: '#0A1730',
};

const steelInk = {
  50: '#F8FAFC',
  100: '#F1F5F9',
  200: '#E2E8F0',
  300: '#CBD5E1',
  400: '#94A3B8',
  500: '#64748B',
  600: '#475569',
  700: '#334155',
  800: '#1E293B',
  900: '#0F172A',
  950: '#0A1730',
};

const oceanSteel = {
  50: '#F0F7FA',
  100: '#DCEBF3',
  200: '#BBD8E8',
  300: '#89BDD9',
  400: '#509CC5',
  500: '#1E7AA9',
  600: '#0F5C87',
  700: '#0E486C',
  800: '#0B3754',
  900: '#08273E',
  950: '#041626',
};

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: navy,
        navy,
        blue: darkBlue,
        indigo: navy,
        sky: oceanSteel,
        cyan: oceanSteel,
        accent: darkBlue,
        ink: steelInk,
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Space Grotesk"', '"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        glass: 'inset 0 1px 0 rgba(255,255,255,0.75), 0 10px 30px -12px rgba(10,23,48,0.16)',
        'glass-soft': 'inset 0 1px 0 rgba(255,255,255,0.65), 0 6px 18px -8px rgba(10,23,48,0.12)',
        'glass-dark': 'inset 0 1px 0 rgba(147,197,253,0.10), 0 12px 32px -12px rgba(2,6,20,0.72)',
        brand: '0 10px 24px -8px rgba(15,45,107,0.42)',
        navy: '0 10px 24px -8px rgba(10,23,48,0.45)',
      },
    },
  },
  plugins: [],
};
