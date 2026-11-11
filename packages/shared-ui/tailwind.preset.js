/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        ynr: {
          navy: {
            950: '#000D2E',
            900: '#001244',
            800: '#071B4C',
            700: '#0E2968',
          },
          gold: {
            100: '#FBF6E9',
            200: '#F3E5AB',
            300: '#E5C05B',
            500: '#D4AF37',
            600: '#B27D31',
            700: '#8C5E1A',
          },
          pearl: {
            50: '#FFFFFF',
            100: '#F8FAFC',
            200: '#F1F5F9',
          },
          border: {
            subtle: '#E2E8F0',
            gold: 'rgba(212, 175, 55, 0.25)',
          },
        },
      },
      fontFamily: {
        serif: ['"Cinzel"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        luxury: '0 10px 30px -10px rgba(0, 18, 68, 0.08), 0 4px 6px -2px rgba(0, 18, 68, 0.04)',
        glowGold: '0 0 20px rgba(212, 175, 55, 0.25)',
      },
      borderRadius: {
        DEFAULT: '2px',
        sm: '2px',
        md: '4px',
        lg: '6px',
        full: '9999px',
      },
    },
  },
  plugins: [],
};
