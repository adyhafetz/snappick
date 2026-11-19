import type { Config } from 'tailwindcss';

// Same brand colours as apps/admin.
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Roboto', 'sans-serif'] },
      colors: {
        background: '#f5f7f2',
        foreground: '#183e48',
        card: { DEFAULT: '#ffffff', foreground: '#183e48' },
        primary: { DEFAULT: '#19806d', foreground: '#ffffff', dark: '#126253' },
        secondary: { DEFAULT: '#e8efe9', foreground: '#183e48' },
        muted: { DEFAULT: '#edf2ed', foreground: '#5b7072' },
        destructive: { DEFAULT: '#b42318', foreground: '#ffffff' },
        border: '#d9e2dc',
        ring: '#19806d',
        brandAmber: '#e7b73e',
      },
      keyframes: {
        appear: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { appear: 'appear 250ms cubic-bezier(.2,.7,.2,1) both' },
      borderRadius: { lg: '1rem', md: '0.75rem', sm: '0.5rem', '2xl': '1rem', '3xl': '1.5rem' },
    },
  },
  plugins: [],
};

export default config;
