/**
 * @file tokens/index.js
 * Master Younora Luxury Design System Tokens.
 * Derived from the official Younora logo emblem and brand guide:
 * Onyx (#0B0705), Espresso (#1A100B), Gold (#D9A441), Amber (#E8731A), Ivory (#F8F1E4).
 * Reference: docs/YOUNORA_SIMPLIFY_AND_MOBILE_UX_PLAN.md §7.1
 */

export const colors = {
  onyx: '#0B0705',
  espresso: '#1A100B',
  gold: {
    100: '#FFF4D6',
    200: '#FFEDB8',
    300: '#F2CF85',
    500: '#D9A441',
    600: '#C98A0F',
    700: '#B07D2A',
  },
  amber: {
    500: '#E8731A',
  },
  ivory: '#F8F1E4',
  cream: '#EFE4D0',
  sand: '#E7DCC8',
  semantic: {
    success: '#2E7D4F',
    warning: '#D98E04',
    danger: '#B3261E',
    info: '#2F6F8F',
    sale: '#E8731A',
  },
  // Backward-compatible alias mapping:
  navy: {
    950: '#0B0705',
    900: '#1A100B',
    800: '#261912',
    700: '#3A261C',
    500: '#5C3F30',
    100: '#EFE4D0',
    50: '#F8F1E4',
  },
  pearl: {
    50: '#FFFFFF',
    100: '#F8F1E4',
    200: '#EFE4D0',
  },
  border: {
    subtle: '#E7DCC8',
    gold: 'rgba(217, 164, 65, 0.3)',
  },
  text: {
    heading: '#1A100B',
    body: '#1A100B',
    muted: '#6B5E55',
    onDark: '#F8F1E4',
    onDarkMuted: '#C4B7AC',
    goldAccent: '#B07D2A',
  },
};

export const gradients = {
  gold: 'linear-gradient(135deg, #F2CF85 0%, #D9A441 50%, #B07D2A 100%)',
  espresso: 'linear-gradient(180deg, #261912 0%, #1A100B 100%)',
  hero: 'linear-gradient(135deg, #0B0705 0%, #1A100B 60%, #261912 100%)',
};

export const typography = {
  fontSerif: '"Cormorant Garamond", "Cinzel", "Playfair Display", Georgia, serif',
  fontSans: '"Inter", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
};

export const shadows = {
  luxury: '0 10px 30px -10px rgba(26, 16, 11, 0.08), 0 4px 6px -2px rgba(26, 16, 11, 0.04)',
  glowGold: '0 0 20px rgba(217, 164, 65, 0.25)',
  elevated: '0 20px 25px -5px rgba(26, 16, 11, 0.1), 0 8px 10px -6px rgba(26, 16, 11, 0.05)',
};

export default {
  colors,
  gradients,
  typography,
  shadows,
};
