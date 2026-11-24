// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { storefrontService, clearCmsCache } from '../services/storefront.service';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Hero Slider & CMS API Caching Optimization', () => {
  const mockBannersData = [
    {
      _id: 'banner-01',
      title: 'Royal Chanderi Festive Edit 2026',
      subtitle: 'Handwoven Banarasi Silks & Zardozi Haute Couture',
      position: 'HERO_MAIN',
      image: { desktop: { url: 'https://cdn.younora.com/hero1.jpg' } },
    },
    {
      _id: 'banner-02',
      title: 'Bespoke Bridal Atelier',
      subtitle: 'Heirloom Heritage Zari',
      position: 'HERO_MAIN',
      image: { desktop: { url: 'https://cdn.younora.com/hero2.jpg' } },
    },
  ];

  const mockHomePageData = {
    banners: mockBannersData,
    featured: [],
    newArrivals: [],
    sections: [],
  };

  beforeEach(() => {
    vi.resetAllMocks();
    clearCmsCache();
  });

  afterEach(() => {
    clearCmsCache();
  });

  it('1. Caches hero banners after initial fetch and reuses cached data on subsequent calls (0 extra API requests)', async () => {
    api.get.mockResolvedValueOnce({ data: mockBannersData });

    // Initial fetch
    const firstCall = await storefrontService.getBanners();
    expect(firstCall).toEqual(mockBannersData);
    expect(api.get).toHaveBeenCalledTimes(1);

    // Subsequent calls (simulating slide navigation or component re-renders)
    const secondCall = await storefrontService.getBanners();
    const thirdCall = await storefrontService.getBanners();
    expect(secondCall).toEqual(mockBannersData);
    expect(thirdCall).toEqual(mockBannersData);

    // Crucial check: api.get was still called ONLY ONCE
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('2. Deduplicates simultaneous in-flight requests into a single network call', async () => {
    api.get.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ data: mockBannersData }), 50);
        })
    );

    // Call getBanners simultaneously 4 times (e.g. parallel components or slide triggers)
    const [res1, res2, res3, res4] = await Promise.all([
      storefrontService.getBanners(),
      storefrontService.getBanners(),
      storefrontService.getBanners(),
      storefrontService.getBanners(),
    ]);

    expect(res1).toEqual(mockBannersData);
    expect(res2).toEqual(mockBannersData);
    expect(res3).toEqual(mockBannersData);
    expect(res4).toEqual(mockBannersData);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('3. Invalidates cache and fetches fresh data when forceRefresh or clearBannersCache is called', async () => {
    api.get
      .mockResolvedValueOnce({ data: mockBannersData })
      .mockResolvedValueOnce({
        data: [{ ...mockBannersData[0], title: 'Updated Banner by Admin' }],
      });

    // Initial fetch
    await storefrontService.getBanners();
    expect(api.get).toHaveBeenCalledTimes(1);

    // Admin update simulation: clear cache
    storefrontService.clearBannersCache();

    // Fetch again
    const updated = await storefrontService.getBanners();
    expect(updated[0].title).toBe('Updated Banner by Admin');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('4. Responds to CRM cross-tab storage updates by clearing the cache', async () => {
    api.get
      .mockResolvedValueOnce({ data: mockBannersData })
      .mockResolvedValueOnce({
        data: [{ ...mockBannersData[0], title: 'Newly Uploaded Hero Slide' }],
      });

    // 1. Warm cache
    await storefrontService.getBanners();
    expect(api.get).toHaveBeenCalledTimes(1);

    // 2. Simulate storage / custom event dispatched from CRM in another tab
    const event = new window.Event('storage');
    event.key = 'ynr_banners_updated_at';
    window.dispatchEvent(event);

    // 3. Next call must bypass stale cache and fetch fresh data
    const fresh = await storefrontService.getBanners();
    expect(fresh[0].title).toBe('Newly Uploaded Hero Slide');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('5. Falls back gracefully to stale cache if a network request fails', async () => {
    api.get.mockResolvedValueOnce({ data: mockBannersData });

    // Populate initial cache
    const initial = await storefrontService.getBanners();
    expect(initial).toEqual(mockBannersData);

    // Force refresh but simulate a network failure
    api.get.mockRejectedValueOnce(new Error('Network error'));

    // Should return stale cache instead of crashing
    const fallback = await storefrontService.getBanners({ forceRefresh: true });
    expect(fallback).toEqual(mockBannersData);
  });

  it('6. Caches getHomePage payload and avoids duplicate requests', async () => {
    api.get.mockResolvedValueOnce({ data: mockHomePageData });

    const first = await storefrontService.getHomePage();
    const second = await storefrontService.getHomePage();

    expect(first).toEqual(mockHomePageData);
    expect(second).toEqual(mockHomePageData);
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});
