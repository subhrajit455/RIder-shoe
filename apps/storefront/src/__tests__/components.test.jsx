import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import {
  Button,
  Badge,
  formatPaise,
  paiseToRupees,
  rupeesToPaise,
} from '@younora/shared-ui';

describe('Phase F0: Storefront Design System & Components', () => {
  it('formats product pricing in integer paise', () => {
    expect(paiseToRupees(3850000)).toBe(38500);
    expect(formatPaise(3850000)).toBe('₹38,500');
    expect(rupeesToPaise(38500)).toBe(3850000);
  });

  it('renders storefront Add to Bag button', () => {
    render(<Button variant="primary">Add to Bag</Button>);
    expect(screen.getByRole('button', { name: /add to bag/i })).toBeDefined();
  });

  it('renders Luxury status badge', () => {
    render(<Badge variant="gold">20% Festive Savings</Badge>);
    const badge = screen.getByText(/20% festive savings/i);
    expect(badge.className).toContain('text-[#9A7019]');
  });
});

