import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@younora/shared-ui';
import { ROLES, PERMISSIONS } from '@younora/shared-constants';

import { AuthContext } from '../context/AuthContext';
import { CouponListPage } from '../pages/marketing/CouponListPage';
import { BannerListPage } from '../pages/marketing/BannerListPage';
import { HomeSectionsPage } from '../pages/marketing/HomeSectionsPage';
import { StaticPagesPage } from '../pages/marketing/StaticPagesPage';
import { EnquiryListPage } from '../pages/marketing/EnquiryListPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { ReportsPage } from '../pages/reports/ReportsPage';
import { AuditLogPage } from '../pages/audit/AuditLogPage';
import { NotificationBell } from '../components/notifications/NotificationBell';

import { marketingService } from '../services/marketing.service';
import { settingsService } from '../services/settings.service';
import { reportsService } from '../services/reports.service';
import { auditService } from '../services/audit.service';
import { notificationService } from '../services/notification.service';

vi.mock('../services/marketing.service', () => ({
  marketingService: {
    listCoupons: vi.fn(),
    createCoupon: vi.fn(),
    updateCoupon: vi.fn(),
    deleteCoupon: vi.fn(),
    listBanners: vi.fn(),
    createBanner: vi.fn(),
    updateBanner: vi.fn(),
    deleteBanner: vi.fn(),
    listHomeSections: vi.fn(),
    createHomeSection: vi.fn(),
    reorderHomeSections: vi.fn(),
    deleteHomeSection: vi.fn(),
    listPages: vi.fn(),
    createPage: vi.fn(),
    updatePage: vi.fn(),
    deletePage: vi.fn(),
    listEnquiries: vi.fn(),
    getEnquiry: vi.fn(),
    replyToEnquiry: vi.fn(),
    updateEnquiryStatus: vi.fn(),
  },
}));

vi.mock('../services/settings.service', () => ({
  settingsService: {
    getSettings: vi.fn(),
    updateSection: vi.fn(),
  },
}));

vi.mock('../services/reports.service', () => ({
  reportsService: {
    getReport: vi.fn(),
    exportReportCsv: vi.fn(),
  },
}));

vi.mock('../services/audit.service', () => ({
  auditService: {
    listLogs: vi.fn(),
  },
}));

vi.mock('../services/notification.service', () => ({
  notificationService: {
    listNotifications: vi.fn(),
    getUnreadCount: vi.fn(),
    markAllRead: vi.fn(),
    markRead: vi.fn(),
    deleteNotification: vi.fn(),
  },
}));

function renderWithProviders(ui, { authValue = {}, initialEntries = ['/'] } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const defaultAuth = {
    user: {
      id: 'admin-1',
      name: 'Executive Concierge',
      email: 'admin@younora.test',
      role: ROLES.SUPER_ADMIN,
      permissions: Object.values(PERMISSIONS),
    },
    token: 'mock-token',
    isAuthenticated: true,
    isSuperAdmin: true,
    hasPermission: () => true,
    ...authValue,
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthContext.Provider value={defaultAuth}>
          <MemoryRouter
            initialEntries={initialEntries}
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
          >
            {ui}
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Phase F7: Marketing, Settings, Reports, Audit & Notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  // 1. Coupons Desk
  describe('Coupons Management Desk', () => {
    it('renders coupons registry and opens modal to create coupon', async () => {
      marketingService.listCoupons.mockResolvedValue({
        data: [
          {
            _id: 'coup-1',
            code: 'DIWALI2026',
            discountType: 'PERCENTAGE',
            discountValue: 20,
            minOrderValue: 500000,
            maxDiscount: 100000,
            isActive: true,
            usedCount: 14,
            validUntil: '2026-12-31T23:59:59.000Z',
          },
        ],
        meta: { total: 1 },
      });

      marketingService.createCoupon.mockResolvedValue({
        success: true,
        data: { _id: 'coup-2', code: 'ROYAL10' },
      });

      renderWithProviders(<CouponListPage />);

      await waitFor(() => {
        expect(screen.getByText('DIWALI2026')).toBeDefined();
        expect(screen.getByText('20% Off')).toBeDefined();
      });

      // Open creation modal
      const newBtn = screen.getByRole('button', { name: /create coupon/i });
      fireEvent.click(newBtn);

      expect(screen.getByText('Create Luxury Promotional Voucher')).toBeDefined();

      // Fill in coupon form
      fireEvent.change(screen.getByPlaceholderText(/e\.g\. LUXURY20/i), {
        target: { value: 'ROYAL10' },
      });
      fireEvent.change(screen.getByPlaceholderText(/e\.g\. 15/i), {
        target: { value: '10' },
      });

      const submitBtn = screen.getByRole('button', { name: /publish coupon/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(marketingService.createCoupon).toHaveBeenCalledWith(
          expect.objectContaining({
            code: 'ROYAL10',
          })
        );
      });
    });
  });

  // 2. Promotional Banners
  describe('Hero Banners Desk', () => {
    it('renders banners grid and handles banner creation', async () => {
      marketingService.listBanners.mockResolvedValue({
        data: [
          {
            _id: 'ban-1',
            title: 'Royal Heritage Collection 2026',
            subtitle: 'Artisanal Benarasi & Raw Silk',
            imageUrl: 'https://cdn.younora.com/banners/hero1.jpg',
            position: 1,
            isActive: true,
            sortOrder: 1,
          },
        ],
      });

      marketingService.createBanner.mockResolvedValue({
        success: true,
        data: { _id: 'ban-2', title: 'Winter Velvet Soiree' },
      });

      renderWithProviders(<BannerListPage />);

      await waitFor(() => {
        expect(screen.getByText('Royal Heritage Collection 2026')).toBeDefined();
        expect(screen.getByText('Pos: 1')).toBeDefined();
      });

      // Open create modal
      fireEvent.click(screen.getByRole('button', { name: /add banner/i }));
      expect(screen.getByText('Schedule Editorial Hero Banner')).toBeDefined();

      fireEvent.change(screen.getByPlaceholderText(/e\.g\. Royal Chanderi/i), {
        target: { value: 'Winter Velvet Soiree' },
      });
      fireEvent.change(screen.getByPlaceholderText(/https:\/\/... or \/assets/i), {
        target: { value: 'https://cdn.younora.com/banners/hero2.jpg' },
      });

      fireEvent.click(screen.getByRole('button', { name: /schedule banner/i }));

      await waitFor(() => {
        expect(marketingService.createBanner).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Winter Velvet Soiree',
            imageUrl: 'https://cdn.younora.com/banners/hero2.jpg',
          })
        );
      });
    });
  });

  // 3. Homepage Builder
  describe('Homepage Builder Desk', () => {
    it('renders home sections and allows section reordering', async () => {
      marketingService.listHomeSections.mockResolvedValue({
        data: [
          {
            _id: 'sec-1',
            title: 'Royal Wedding Edit',
            type: 'FEATURED_COLLECTION',
            order: 1,
            isActive: true,
          },
          {
            _id: 'sec-2',
            title: 'Atelier Best Sellers',
            type: 'BEST_SELLERS',
            order: 2,
            isActive: true,
          },
        ],
      });

      marketingService.reorderHomeSections.mockResolvedValue({ success: true });

      renderWithProviders(<HomeSectionsPage />);

      await waitFor(() => {
        expect(screen.getByText('Royal Wedding Edit')).toBeDefined();
        expect(screen.getByText('Atelier Best Sellers')).toBeDefined();
      });

      // Move section 2 up (index 1 has Move Up enabled)
      const moveUpBtns = screen.getAllByTitle(/move up/i);
      expect(moveUpBtns.length).toBeGreaterThanOrEqual(2);
      fireEvent.click(moveUpBtns[1]);

      await waitFor(() => {
        expect(marketingService.reorderHomeSections).toHaveBeenCalled();
      });
    });
  });

  // 4. Static Pages
  describe('Static CMS Pages Desk', () => {
    it('renders static pages and handles modal page creation', async () => {
      marketingService.listPages.mockResolvedValue({
        data: [
          {
            _id: 'pg-1',
            title: 'About Younora Atelier',
            slug: 'about-us',
            isPublished: true,
            updatedAt: '2026-11-10T12:00:00.000Z',
          },
        ],
      });

      marketingService.createPage.mockResolvedValue({
        success: true,
        data: { _id: 'pg-2', title: 'Care Instructions', slug: 'care-instructions' },
      });

      renderWithProviders(<StaticPagesPage />);

      await waitFor(() => {
        expect(screen.getByText('About Younora Atelier')).toBeDefined();
        expect(screen.getByText('/pages/about-us')).toBeDefined();
      });

      // Open new page modal
      fireEvent.click(screen.getByRole('button', { name: /new page/i }));
      expect(screen.getByText('Create Static Editorial Page')).toBeDefined();

      fireEvent.change(screen.getByPlaceholderText(/e\.g\. Our Artisanal Heritage/i), {
        target: { value: 'Care Instructions' },
      });
      fireEvent.change(screen.getByPlaceholderText(/Enter rich editorial story/i), {
        target: { value: 'Luxury dry clean instructions' },
      });

      fireEvent.click(screen.getByRole('button', { name: /save page/i }));

      await waitFor(() => {
        expect(marketingService.createPage).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Care Instructions',
            slug: 'care-instructions',
            content: 'Luxury dry clean instructions',
          })
        );
      });
    });
  });

  // 5. Concierge Enquiries
  describe('Concierge Inquiries Inbox', () => {
    it('renders inquiries and allows replying to patron enquiry', async () => {
      marketingService.listEnquiries.mockResolvedValue({
        data: [
          {
            _id: 'enq-1',
            name: 'Gayatri Devi',
            email: 'gayatri@royal.test',
            phone: '9876543210',
            subject: 'Custom Zardozi Bridal Lehenga',
            message: 'Looking for a bespoke ivory and rose gold bridal trousseau.',
            status: 'NEW',
            createdAt: '2026-11-12T10:00:00.000Z',
          },
        ],
        meta: { total: 1 },
      });

      marketingService.replyToEnquiry.mockResolvedValue({ success: true });

      renderWithProviders(<EnquiryListPage />);

      await waitFor(() => {
        expect(screen.getByText('Gayatri Devi')).toBeDefined();
        expect(screen.getByText('Custom Zardozi Bridal Lehenga')).toBeDefined();
      });

      // Click reply button
      const replyBtn = screen.getByRole('button', { name: /reply/i });
      fireEvent.click(replyBtn);

      expect(screen.getByText('Enquiry from Gayatri Devi')).toBeDefined();

      // Type reply
      const textarea = screen.getByPlaceholderText(/write your response to the patron/i);
      fireEvent.change(textarea, {
        target: { value: 'Our senior bridal couturier will call you today.' },
      });

      fireEvent.click(screen.getByRole('button', { name: /send reply/i }));

      await waitFor(() => {
        expect(marketingService.replyToEnquiry).toHaveBeenCalledWith(
          'enq-1',
          { text: 'Our senior bridal couturier will call you today.' }
        );
      });
    });

    it('safely renders enquiries with reply subdocuments without object-as-child crash', async () => {
      marketingService.listEnquiries.mockResolvedValue({
        data: [
          {
            _id: 'enq-2',
            name: 'Rohit Sharma',
            email: 'rohit@test.com',
            phone: '9999988888',
            subject: 'Silk Kurta Consultation',
            message: 'Need 10 custom silk kurtas for family wedding.',
            status: 'REPLIED',
            reply: {
              text: 'We have reserved your consultation slots.',
              repliedAt: '2026-11-13T10:00:00.000Z',
              repliedBy: 'admin-001',
            },
            createdAt: '2026-11-12T10:00:00.000Z',
          },
          {
            _id: 'enq-3',
            name: 'Pooja Hegde',
            email: 'pooja@test.com',
            phone: '8888877777',
            subject: 'Banarasi Dupatta Enquiry',
            message: 'Is red Banarasi dupatta in stock?',
            status: 'NEW',
            reply: {
              text: null,
              repliedAt: null,
              repliedBy: null,
            },
            createdAt: '2026-11-12T11:00:00.000Z',
          },
        ],
        meta: { total: 2 },
      });

      renderWithProviders(<EnquiryListPage />);

      await waitFor(() => {
        expect(screen.getByText('Rohit Sharma')).toBeDefined();
        expect(screen.getByText('Pooja Hegde')).toBeDefined();
        expect(screen.getByText('Staff Replied')).toBeDefined();
      });

      // Click to open replied inquiry modal
      const viewButtons = screen.getAllByRole('button', { name: /view/i });
      fireEvent.click(viewButtons[0]);

      expect(screen.getByText('Enquiry from Rohit Sharma')).toBeDefined();
      expect(screen.getByText('Previous Staff Response:')).toBeDefined();
      expect(screen.getAllByText('We have reserved your consultation slots.').length).toBeGreaterThan(0);

      // Close modal
      fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

      // Click reply on inquiry with null subdocument
      const replyBtn = screen.getByRole('button', { name: /reply/i });
      fireEvent.click(replyBtn);

      expect(screen.getByText('Enquiry from Pooja Hegde')).toBeDefined();
      expect(screen.queryByText('Previous Staff Response:')).toBeNull();
    });
  });

  // 6. Platform Settings
  describe('Platform & Commerce Settings Desk', () => {
    it('loads settings across sections and saves updated store config', async () => {
      settingsService.getSettings.mockResolvedValue({
        data: {
          store: {
            name: 'Younora Luxury Atelier',
            email: 'concierge@younora.com',
            phone: '9876543210',
            gstin: '07AAAAA0000A1Z5',
            stateCode: '07',
          },
          payments: {
            onlineEnabled: true,
            codEnabled: true,
            codMinOrderPaise: 100000,
            codMaxOrderPaise: 5000000,
            codSurchargePaise: 15000,
            prepaidDiscountPercent: 5,
            prepaidDiscountCapPaise: 50000,
          },
          shipping: {
            freeShippingThresholdPaise: 500000,
            defaultShippingFeePaise: 25000,
          },
          returns: {
            windowDays: 7,
            policyText: 'Handcrafted luxury garments eligible for 7-day return.',
          },
          reviews: {
            moderationMode: 'HOLD',
          },
          invoice: {
            prefix: 'YNR-INV',
            terms: 'Authentic Indian Couture.',
          },
        },
      });

      settingsService.updateSection.mockResolvedValue({ success: true });

      renderWithProviders(<SettingsPage />);

      await waitFor(() => {
        expect(screen.getByDisplayValue('Younora Luxury Atelier')).toBeDefined();
        expect(screen.getByDisplayValue('07AAAAA0000A1Z5')).toBeDefined();
      });

      // Save store settings
      const saveBtn = screen.getByRole('button', { name: /save store profile/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(settingsService.updateSection).toHaveBeenCalledWith(
          'store',
          expect.objectContaining({
            name: 'Younora Luxury Atelier',
            gstin: '07AAAAA0000A1Z5',
          })
        );
      });
    });
  });

  // 7. Reports & RFC-4180 CSV Exporter
  describe('Financial Reports Desk', () => {
    it('loads statements preview and triggers CSV export', async () => {
      reportsService.getReport.mockResolvedValue({
        data: {
          rows: [
            {
              _id: 'row-1',
              orderNo: 'YNR-2026-0001',
              orderDate: '2026-11-10T14:30:00.000Z',
              taxableAmount: 2999900,
              totalGst: 359988,
              paymentMethod: 'PREPAID',
              orderStatus: 'CONFIRMED',
            },
          ],
        },
      });

      reportsService.exportReportCsv.mockResolvedValue(new Blob(['csv,content'], { type: 'text/csv' }));

      renderWithProviders(<ReportsPage />);

      await waitFor(() => {
        expect(screen.getByText(/Executive Reports & Export Desk/i)).toBeDefined();
        expect(screen.getByText('YNR-2026-0001')).toBeDefined();
      });

      // Click export CSV button
      const exportBtn = screen.getByRole('button', { name: /export csv/i });
      fireEvent.click(exportBtn);

      await waitFor(() => {
        expect(reportsService.exportReportCsv).toHaveBeenCalledWith(
          'sales',
          expect.any(Object)
        );
      });
    });
  });

  // 8. Audit Log Ledger
  describe('Audit Log Ledger Desk', () => {
    it('renders audit events trail and inspects payload diff modal', async () => {
      auditService.listLogs.mockResolvedValue({
        data: [
          {
            _id: 'aud-1',
            action: 'UPDATE_SETTINGS',
            entity: 'SETTINGS',
            entityId: 'store-config',
            actor: { name: 'Master Couturier', email: 'couture@younora.test' },
            ipAddress: '127.0.0.1',
            createdAt: '2026-11-12T16:20:00.000Z',
            details: {
              before: { name: 'Old Atelier' },
              after: { name: 'Younora Luxury Atelier' },
            },
          },
        ],
        meta: { total: 1 },
      });

      renderWithProviders(<AuditLogPage />);

      await waitFor(() => {
        expect(screen.getByText('UPDATE_SETTINGS')).toBeDefined();
        expect(screen.getByText('Master Couturier')).toBeDefined();
      });

      // Open diff modal
      const viewDiffBtn = screen.getByRole('button', { name: /view/i });
      fireEvent.click(viewDiffBtn);

      expect(screen.getByText('Audit Record: UPDATE_SETTINGS')).toBeDefined();
      expect(screen.getByText(/"Old Atelier"/i)).toBeDefined();
    });
  });

  // 9. Notification Bell & Feedback
  describe('Notification Bell Component', () => {
    it('fetches unread count and displays dropdown on click', async () => {
      notificationService.getUnreadCount.mockResolvedValue({
        data: { count: 3 },
      });

      notificationService.listNotifications.mockResolvedValue({
        data: [
          {
            _id: 'notif-1',
            title: 'New High-Value Order',
            message: 'Order YNR-2026-0099 placed for ₹45,000.',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ],
      });

      notificationService.markRead.mockResolvedValue({ success: true });

      renderWithProviders(<NotificationBell />);

      await waitFor(() => {
        expect(screen.getByText('3')).toBeDefined();
      });

      // Open dropdown
      const bellBtn = screen.getByRole('button', { name: /notifications/i });
      fireEvent.click(bellBtn);

      await waitFor(() => {
        expect(screen.getByText('New High-Value Order')).toBeDefined();
      });

      // Click notification to mark read
      fireEvent.click(screen.getByText('New High-Value Order'));

      await waitFor(() => {
        expect(notificationService.markRead).toHaveBeenCalledWith('notif-1');
      });
    });
  });
});
