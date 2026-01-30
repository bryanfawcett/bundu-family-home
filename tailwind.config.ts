import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Nyuchi Five African Minerals
        cobalt: {
          DEFAULT: '#0047AB',
          light: '#00B0FF',
        },
        tanzanite: {
          DEFAULT: '#4B0082',
          light: '#B388FF',
        },
        malachite: {
          DEFAULT: '#004D40',
          light: '#64FFDA',
        },
        gold: {
          DEFAULT: '#5D4037',
          light: '#FFD740',
        },
        terracotta: {
          DEFAULT: '#8B4513',
          light: '#D4A574',
        },
        // Map purple to tanzanite for compatibility
        purple: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#4B0082', // Tanzanite
          700: '#3d0066',
          800: '#2e004d',
          900: '#1e0033',
        },
        // Map blue to cobalt
        blue: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#0047AB', // Cobalt
          700: '#003880',
          800: '#002a5c',
          900: '#001c3d',
        },
        // Semantic colors
        background: 'rgb(var(--background) / <alpha-value>)',
        foreground: 'rgb(var(--foreground) / <alpha-value>)',
        primary: {
          DEFAULT: '#4B0082',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: '#0047AB',
          foreground: '#ffffff',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        serif: ['Noto Serif', 'serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        DEFAULT: 'var(--radius-md)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        full: 'var(--radius-full)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        DEFAULT: 'var(--shadow-md)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        card: 'var(--shadow-card)',
        cardHover: 'var(--shadow-cardHover)',
      },
    },
  },
  plugins: [],
};

export default config;
