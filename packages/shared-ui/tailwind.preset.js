/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        ynr: {
          onyx: 'var(--ynr-onyx, #0B0705)',
          espresso: 'var(--ynr-espresso, #1A100B)',
          gold: {
            100: 'var(--ynr-gold-100, #FFF4D6)',
            200: 'var(--ynr-gold-200, #FFEDB8)',
            300: 'var(--ynr-gold-300, #F2CF85)',
            500: 'var(--ynr-gold-500, #D9A441)',
            600: 'var(--ynr-gold-600, #C98A0F)',
            700: 'var(--ynr-gold-700, #B07D2A)',
          },
          amber: {
            500: 'var(--ynr-amber-500, #E8731A)',
          },
          ivory: 'var(--ynr-ivory, #F8F1E4)',
          cream: 'var(--ynr-cream, #EFE4D0)',
          sand: 'var(--ynr-sand, #E7DCC8)',
          status: {
            success: 'var(--ynr-success, #2E7D4F)',
            warning: 'var(--ynr-warning, #D98E04)',
            danger: 'var(--ynr-danger, #B3261E)',
            info: 'var(--ynr-info, #2F6F8F)',
          },
          // Backward-compatible alias for existing ynr-navy-* usage:
          navy: {
            950: 'var(--ynr-onyx, #0B0705)',
            900: 'var(--ynr-espresso, #1A100B)',
            800: '#261912',
            700: '#3A261C',
            500: '#5C3F30',
            100: 'var(--ynr-cream, #EFE4D0)',
            50: 'var(--ynr-ivory, #F8F1E4)',
          },
          pearl: {
            50: '#FFFFFF',
            100: 'var(--ynr-ivory, #F8F1E4)',
            200: 'var(--ynr-cream, #EFE4D0)',
          },
          border: {
            subtle: 'var(--ynr-sand, #E7DCC8)',
            gold: 'rgba(217, 164, 65, 0.3)',
          },
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Cinzel"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Inter"', '"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        luxury: '0 10px 30px -10px rgba(26, 16, 11, 0.08), 0 4px 6px -2px rgba(26, 16, 11, 0.04)',
        glowGold: '0 0 20px rgba(217, 164, 65, 0.25)',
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
