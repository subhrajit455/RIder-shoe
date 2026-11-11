/**
 * @file tokens/index.js
 * Master Younora Luxury Design System Tokens.
 * Derived directly from the official Younora logo emblem:
 * Imperial Midnight Navy (#001244) & Royal Polished Gold (#D4AF37).
 */

export const colors = {
  navy: {
    950: '#000D2E',       // Darkest midnight: hero banners, footers, contrast overlays
    900: '#001244',       // Primary Brand Navy: logo lettermark 'Y', wordmark, primary buttons, major headings
    800: '#071B4C',       // Secondary navy: hover states, CRM sidebars
    700: '#0E2968',       // Active navigation item, elevated card accents
  },
  gold: {
    100: '#FBF6E9',       // Subtle champagne tint: luxury badge backgrounds
    200: '#F3E5AB',       // Pale champagne highlight: subtle accents
    300: '#E5C05B',       // Light gold gradient start
    500: '#D4AF37',       // Primary Royal Gold: buttons, active borders, pricing accents
    600: '#B27D31',       // Polished gold gradient end, high-contrast gold text
    700: '#8C5E1A',       // Antique deep gold for borders on dark surfaces
  },
  pearl: {
    50: '#FFFFFF',        // Pure canvas white, product card backgrounds
    100: '#F8FAFC',       // Secondary surface: page background, alternating tables
    200: '#F1F5F9',       // Elevated neutral surface, input backgrounds
  },
  border: {
    subtle: '#E2E8F0',    // Minimalist 1px clean slate dividers
    gold: '#D4AF3740',    // Delicate 1px gold border
  },
  semantic: {
    success: '#1B5E20',   // Forest Emerald
    warning: '#B78103',   // Warm Ochre
    danger: '#B3261E',    // Deep Crimson
    info: '#0284C7',      // Sky Blue
  },
  text: {
    heading: '#001244',   // Imperial Midnight Navy for all editorial titles
    body: '#1E293B',      // High-legibility deep slate body text
    muted: '#64748B',     // Metadata, stock counts, breadcrumbs
    onDark: '#FFFFFF',
    onDarkMuted: '#94A3B8',
    goldAccent: '#9A7019',
  },
};

export const gradients = {
  gold: 'linear-gradient(135deg, #E5C05B 0%, #D4AF37 50%, #B27D31 100%)',
  navy: 'linear-gradient(180deg, #071B4C 0%, #001244 100%)',
  hero: 'linear-gradient(135deg, #000D2E 0%, #001244 60%, #071B4C 100%)',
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
