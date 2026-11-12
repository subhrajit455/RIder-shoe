/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        ynr: {
          navy: {
            950: '#020B24',
            900: '#011748',
            800: '#0C2B66',
            700: '#1B3F8A',
            500: '#3A62B3',
            100: '#E6ECF7',
            50: '#F3F6FB',
          },
          gold: {
            100: '#FFF4D6',
            200: '#FFEDB8',
            300: '#FFE7A8',
            500: '#E3A41F',
            600: '#C98A0F',
            700: '#9A6700',
          },
          pearl: {
            50: '#FFFFFF',
            100: '#F9F9F8',
            200: '#EEF1F6',
          },
          border: {
            subtle: '#E2E6EE',
            gold: 'rgba(227, 164, 31, 0.25)',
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
