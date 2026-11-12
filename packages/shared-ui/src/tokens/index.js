/**
 * @file tokens/index.js
 * Master Younora Luxury Design System Tokens.
 * Derived directly from the official Younora logo emblem:
 * Imperial Midnight Navy (#001244) & Royal Polished Gold (#D4AF37).
 */

export const colors = {
  navy: {
    950: '#020B24',       // Deepest background: footer, hero overlays, dark sidebar
    900: '#011748',       // Logo navy. Primary brand colour: headings, header, CRM sidebar/topbar
    800: '#0C2B66',       // Elevated navy surfaces, hover on dark
    700: '#1B3F8A',       // Links on light, focus rings, info
    500: '#3A62B3',       // Secondary UI, chart series
    100: '#E6ECF7',       // Selected rows, soft badges
    50: '#F3F6FB',        // Subtle tinted backgrounds
  },
  gold: {
    100: '#FFF4D6',       // Prepaid saving pill background
    200: '#FFEDB8',       // Pale gold highlight
    300: '#FFE7A8',       // Highlights, text on navy
    500: '#E3A41F',       // Primary accent: key CTAs, icons, active indicators
    600: '#C98A0F',       // Gold hover/pressed
    700: '#9A6700',       // Gold text on light backgrounds (passes WCAG AA 4.9:1)
  },
  pearl: {
    50: '#FFFFFF',        // Pure white card background
    100: '#F9F9F8',       // Page background (matches logo off-white)
    200: '#EEF1F6',       // Mist: alternating sections
  },
  border: {
    subtle: '#E2E6EE',    // Minimalist 1px clean line dividers
    gold: 'rgba(227, 164, 31, 0.25)', // Delicate 1px gold border
  },
  semantic: {
    success: '#2E7D4F',
    warning: '#D98E04',
    danger: '#B3261E',
    info: '#1B3F8A',
    sale: '#C2273D',
  },
  text: {
    heading: '#011748',   // Logo navy
    body: '#011748',
    muted: '#5B6478',     // Secondary text
    onDark: '#F9F9F8',
    onDarkMuted: '#B9C3DA',
    goldAccent: '#9A6700',
  },
};

export const gradients = {
  gold: 'linear-gradient(135deg, #FFE7A8 0%, #E3A41F 50%, #9A6700 100%)',
  navy: 'linear-gradient(180deg, #0C2B66 0%, #011748 100%)',
  hero: 'linear-gradient(135deg, #020B24 0%, #011748 60%, #0C2B66 100%)',
};

export const typography = {
  fontSerif: '"Cinzel", "Playfair Display", Georgia, serif',
  fontSans: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
};

export const shadows = {
  luxury: '0 10px 30px -10px rgba(0, 18, 68, 0.08), 0 4px 6px -2px rgba(0, 18, 68, 0.04)',
  glowGold: '0 0 20px rgba(212, 175, 55, 0.25)',
  elevated: '0 20px 25px -5px rgba(0, 18, 68, 0.1), 0 8px 10px -6px rgba(0, 18, 68, 0.05)',
};

export default {
  colors,
  gradients,
  typography,
  shadows,
};
