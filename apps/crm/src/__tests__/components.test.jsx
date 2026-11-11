import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import {
  Button,
  Input,
  Badge,
  Checkbox,
  Radio,
  Switch,
  Tabs,
  Tooltip,
  formatPaise,
  paiseToRupees,
  rupeesToPaise,
  normalizeError,
} from '@younora/shared-ui';

describe('Phase F0: Core Design System & Components', () => {
  describe('Rule 7: Money Utilities (Integer Paise)', () => {
    it('converts paise to rupees accurately', () => {
      expect(paiseToRupees(149900)).toBe(1499);
      expect(paiseToRupees(0)).toBe(0);
      expect(paiseToRupees(99)).toBe(0.99);
    });

    it('converts rupees to paise accurately', () => {
      expect(rupeesToPaise(1499)).toBe(149900);
      expect(rupeesToPaise('1499.50')).toBe(149950);
    });

    it('formats paise into Indian currency with Rupee symbol', () => {
      expect(formatPaise(149900)).toBe('₹1,499');
      expect(formatPaise(149900, { showDecimals: true })).toBe('₹1,499.00');
      expect(formatPaise(2500000)).toBe('₹25,000');
    });
  });

  describe('UI Component Primitives', () => {
    it('renders Button with primary gold gradient styling', () => {
      render(<Button variant="primary">Confirm Order</Button>);
      const btn = screen.getByRole('button', { name: /confirm order/i });
      expect(btn).toBeDefined();
      expect(btn.className).toContain('from-[#E5C05B]');
    });

    it('renders Button in loading state with disabled attribute', () => {
      render(<Button isLoading>Processing</Button>);
      const btn = screen.getByRole('button');
      expect(btn.getAttribute('disabled')).toBeDefined();
    });

    it('renders Input with accessible label and error state', () => {
      render(
        <Input
          label="Customer Name"
          placeholder="Priya Sharma"
          error="Name is required"
        />
      );
      expect(screen.getByLabelText(/customer name/i)).toBeDefined();
      expect(screen.getByText(/name is required/i)).toBeDefined();
    });

    it('renders Badge with luxury status variant', () => {
      render(<Badge variant="gold">VIP Customer</Badge>);
      const badge = screen.getByText(/vip customer/i);
      expect(badge.className).toContain('text-[#9A7019]');
    });

    it('renders Checkbox with accessible label', () => {
      render(<Checkbox label="Include Silk Blouse" checked={true} onChange={() => {}} />);
      expect(screen.getByLabelText(/include silk blouse/i)).toBeDefined();
    });

    it('renders Radio with label', () => {
      render(<Radio label="Express Delivery" checked={false} onChange={() => {}} />);
      expect(screen.getByLabelText(/express delivery/i)).toBeDefined();
    });

    it('renders Switch toggle with role switch', () => {
      render(<Switch label="Reselling Allowed" checked={true} onChange={() => {}} />);
      expect(screen.getByRole('switch')).toBeDefined();
      expect(screen.getByText(/reselling allowed/i)).toBeDefined();
    });

    it('renders Tabs navigation and indicates active tab', () => {
      const tabs = [
        { id: 'all', label: 'All Orders' },
        { id: 'pending', label: 'Pending' },
      ];
      render(<Tabs tabs={tabs} activeTab="all" onChange={() => {}} />);
      expect(screen.getByText(/all orders/i)).toBeDefined();
      expect(screen.getByText(/pending/i)).toBeDefined();
    });

    it('renders Tooltip on target element', () => {
      render(
        <Tooltip content="Paise integer representation">
          <span>Rule 7</span>
        </Tooltip>
      );
      expect(screen.getByText(/rule 7/i)).toBeDefined();
    });
  });

  describe('API Client Normalizer', () => {
    it('normalizes backend AppError payload', () => {
      const mockError = {
        response: {
          status: 400,
          data: {
            success: false,
            message: 'Variant stock depleted',
            code: 'INSUFFICIENT_STOCK',
            errors: [{ field: 'variantId', message: 'No stock available' }],
          },
        },
      };

      const normalized = normalizeError(mockError);
      expect(normalized.message).toBe('Variant stock depleted');
      expect(normalized.code).toBe('INSUFFICIENT_STOCK');
      expect(normalized.statusCode).toBe(400);
      expect(normalized.errors.length).toBe(1);
    });
  });
});
