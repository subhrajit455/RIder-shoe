import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { marketingService } from '../../services/marketing.service';
import {
  Image,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  Calendar,
  ExternalLink,
  Layers,
} from 'lucide-react';

export function BannerListPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [position, setPosition] = useState('HERO_MAIN');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminBanners', { page, search }],
    queryFn: () =>
      marketingService.listBanners({
        page,
        limit: 20,
        search: search.trim() || undefined,
      }),
  });

  const banners = Array.isArray(data?.data) ? data.data : data?.data?.banners || [];
  const _meta = data?.meta || { page: 1, totalPages: 1, total: banners.length };

  const createMutation = useMutation({
    mutationFn: (payload) => marketingService.createBanner(payload),
    onSuccess: () => {
      addToast({
        title: 'Banner Added',
        description: 'Promotional banner successfully scheduled.',
        variant: 'success',
      });
      setIsCreateModalOpen(false);
      resetForm();
      queryClient.invalidateQueries(['adminBanners']);
    },
    onError: (err) => {
      addToast({
        title: 'Creation Failed',
        description: err?.response?.data?.message || err?.message || 'Could not save banner.',
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => marketingService.deleteBanner(id),
    onSuccess: () => {
      addToast({
        title: 'Banner Removed',
        description: 'Promotional hero banner deleted.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminBanners']);
    },
    onError: (err) => {
      addToast({
        title: 'Delete Failed',
        description: err?.response?.data?.message || err?.message || 'Could not delete banner.',
        variant: 'destructive',
      });
    },
  });

  const resetForm = () => {
    setTitle('');
    setSubtitle('');
    setImageUrl('');
    setLinkUrl('');
    setPosition('HERO_MAIN');
    setStartsAt('');
    setEndsAt('');
    setIsActive(true);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl.trim()) return;

    const cleanImageUrl = imageUrl.trim();
    const cleanLinkUrl = linkUrl.trim() || '/';

    createMutation.mutate({
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      imageUrl: cleanImageUrl,
      image: {
        desktop: { url: cleanImageUrl, publicId: '' },
      },
      link: cleanLinkUrl,
      linkUrl: linkUrl.trim() || undefined,
      position: position || 'HERO_MAIN',
      startsAt: startsAt ? new Date(startsAt).toISOString() : new Date().toISOString(),
      endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
      isActive,
    });
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <Image className="w-6 h-6 text-ynr-gold-500" />
            Storefront Banners & Carousels
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Curate hero editorial banners, seasonal collection launches, and promotional slides displayed on the customer storefront.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || isRefetching}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Banner
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search banners by title or subtitle..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 w-full"
          />
        </div>
      </div>

      {/* Banners Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))
        ) : banners.length === 0 ? (
          <div className="col-span-full py-16 text-center text-muted-foreground bg-card border border-border/60 rounded-xl">
            <Image className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="font-medium text-foreground">No promotional banners active</p>
            <p className="text-xs text-muted-foreground mt-1">
              Click "+ Add Banner" above to publish your first storefront slide.
            </p>
          </div>
        ) : (
          banners.map((banner) => (
            <div
              key={banner._id}
              className="bg-card border border-border/60 rounded-xl overflow-hidden shadow-xs flex flex-col justify-between"
            >
              <div>
                {/* Image Preview */}
                <div className="relative h-40 bg-muted overflow-hidden">
                  <img
                    src={banner.image?.desktop?.url || banner.imageUrl}
                    alt={banner.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                  <div className="absolute top-2 right-2 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-background/90 text-foreground border border-border/40 shadow-xs">
                      Pos: {banner.position || 'HERO_MAIN'}
                    </span>
                    {banner.isActive ? (
                      <Badge variant="success" className="text-[10px] bg-emerald-500/90 text-white">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] bg-background/90">
                        Inactive
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 space-y-1.5">
                  <h3 className="font-serif font-bold text-base text-foreground truncate">
                    {banner.title}
                  </h3>
                  {banner.subtitle && (
                    <p className="text-xs text-muted-foreground line-clamp-1">{banner.subtitle}</p>
                  )}
                  {(banner.linkUrl || banner.link) && (
                    <a
                      href={banner.linkUrl || banner.link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-primary hover:underline flex items-center gap-1 pt-1 truncate"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{banner.linkUrl || banner.link}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 pt-0 flex items-center justify-between border-t border-border/30 mt-2">
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {banner.startsAt ? new Date(banner.startsAt).toLocaleDateString('en-IN') : 'Scheduled'}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (window.confirm(`Delete banner "${banner.title}"?`)) {
                      deleteMutation.mutate(banner._id);
                    }
                  }}
                  className="text-xs text-destructive hover:bg-destructive/10 h-7 px-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Banner Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Schedule Editorial Hero Banner"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Banner Title *
            </label>
            <Input
              placeholder="e.g. Royal Chanderi Festive Edit 2026"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Subtitle / Caption
            </label>
            <Input
              placeholder="e.g. Handwoven Banarasi Silks & Zardozi Haute Couture"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Image URL *
            </label>
            <Input
              placeholder="https://... or /assets/banners/festive.jpg"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Link URL
              </label>
              <Input
                placeholder="/catalog/products?category=silk"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Display Position *
              </label>
              <Select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full"
              >
                <option value="HERO_MAIN">HERO_MAIN (Hero Main Slider)</option>
                <option value="HERO_SIDE">HERO_SIDE (Hero Side Banner)</option>
                <option value="CATEGORY_TOP">CATEGORY_TOP (Category Top Banner)</option>
                <option value="FOOTER_FEATURE">FOOTER_FEATURE (Footer Feature Banner)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Start Schedule
              </label>
              <Input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                End Schedule
              </label>
              <Input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActiveBanner"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary"
            />
            <label htmlFor="isActiveBanner" className="text-xs text-foreground font-medium cursor-pointer">
              Set banner as actively visible on storefront
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border/40">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Publishing...' : 'Schedule Banner'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default BannerListPage;
