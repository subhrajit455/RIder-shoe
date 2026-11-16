import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader, Tabs } from '@younora/shared-ui';
import { BannerListPage } from './BannerListPage';
import { HomeSectionsPage } from './HomeSectionsPage';
import { ImageIcon, LayoutGrid } from 'lucide-react';

/**
 * Consolidated Home Page CMS Screen (Phase S2).
 * Combines Promotional Banners & Homepage Builder into one unified tabbed screen.
 */
export function HomePageCms() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'banners';

  const tabs = [
    {
      id: 'banners',
      label: 'Hero Slides & Banners',
      icon: ImageIcon,
    },
    {
      id: 'sections',
      label: 'Sections & Category Tiles',
      icon: LayoutGrid,
    },
  ];

  const handleTabChange = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Home Page"
        subtitle="Manage storefront hero slider, category tiles, and featured product showcase sections."
        tabs={
          <Tabs
            tabs={tabs}
            activeTab={currentTab}
            onChange={handleTabChange}
          />
        }
      />

      <div>
        {currentTab === 'banners' ? (
          <BannerListPage />
        ) : (
          <HomeSectionsPage />
        )}
      </div>
    </div>
  );
}

export default HomePageCms;
