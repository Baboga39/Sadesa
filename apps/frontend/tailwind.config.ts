import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      colors: {
        primary: {
          DEFAULT: '#F47A00',
          hover: '#D96B00',
          soft: '#FFF4E8',
          foreground: '#FFFFFF',
        },
        sadesa: {
          orange: '#F47A00',
          gold: '#F7B52C',
          red: '#E5262A',
          charcoal: '#606166',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          secondary: '#EEF1F5',
          subtle: '#E5E9F0',
        },
        ink: {
          DEFAULT: '#1F2328',
          secondary: '#5C6470',
          muted: '#8B949E',
        },
        line: {
          DEFAULT: '#DCE1E8',
        },
        semantic: {
          success: '#16A34A',
          warning: '#F7B52C',
          error: '#E5262A',
          info: '#606166',
        },
      },
      borderRadius: {
        sm: '8px',
        md: '10px',
        lg: '12px',
        xl: '14px',
        '2xl': '16px',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(36, 38, 43, 0.04)',
        card: '0 4px 14px -2px rgba(36, 38, 43, 0.06), 0 1px 3px 0 rgba(36, 38, 43, 0.04)',
        elevated: '0 12px 32px -8px rgba(36, 38, 43, 0.12), 0 4px 10px -4px rgba(36, 38, 43, 0.05)',
      },
    },
  },
  plugins: [],
};

export default config;
