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
  formatPaise,
} from '@younora/shared-ui';
import { marketingService } from '../../services/marketing.service';
import { productService } from '../../services/product.service';
import { catalogService } from '../../services/catalog.service';
import { broadcastCmsUpdate } from '../../utils/cmsBroadcast';
import {
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  LayoutGrid,
  Pencil,
  Search,
  Check,
  X,
  ShoppingBag,
  ImageIcon,
  FolderTree,
} from 'lucide-react';

export function HomeSectionsPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState(null);

  // Form State
  const [type, setType] = useState('FEATURED_COLLECTION');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [content, setContent] = useState('');
  const [position, setPosition] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [contentMode, setContentMode] = useState('DYNAMIC'); // 'DYNAMIC' or 'CURATED'
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [selectedBannerIds, setSelectedBannerIds] = useState([]);
  const [bannerSearch, setBannerSearch] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categorySearch, setCategorySearch] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminHomeSections'],
    queryFn: () => marketingService.listHomeSections(),
  });

  const { data: productsData } = useQuery({
    queryKey: ['adminProductsForSections'],
    queryFn: () => productService.listProducts({ limit: 100, status: 'ACTIVE' }),
  });

  const { data: bannersData } = useQuery({
    queryKey: ['adminBannersForSections'],
    queryFn: () => marketingService.listBanners({ limit: 100 }),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['adminCategoriesForSections'],
    queryFn: () => catalogService.listCategories({ limit: 100 }),
  });

  const allProducts = Array.isArray(productsData?.data)
    ? productsData.data
    : productsData?.data?.products || [];

  const allBanners = Array.isArray(bannersData?.data)
    ? bannersData.data
    : bannersData?.data?.banners || [];

  const allCategories = Array.isArray(categoriesData?.data)
    ? categoriesData.data
    : categoriesData?.data?.categories || [];

  const sections = (Array.isArray(data?.data) ? data.data : data?.data?.sections || [])
    .slice()
    .sort((a, b) => (a.sortOrder ?? a.position ?? 0) - (b.sortOrder ?? b.position ?? 0));

  const createMutation = useMutation({
    mutationFn: (payload) => marketingService.createHomeSection(payload),
    onSuccess: () => {
      addToast({
        title: 'Section Added',
        description: 'New storefront home section added.',
        variant: 'success',
      });
      setIsModalOpen(false);
      resetForm();
      queryClient.invalidateQueries(['adminHomeSections']);
      broadcastCmsUpdate('homeSections');
    },
    onError: (err) => {
      addToast({
        title: 'Creation Failed',
        description: err?.response?.data?.message || err?.message || 'Could not add section.',
        variant: 'destructive',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => marketingService.updateHomeSection(id, payload),
    onSuccess: () => {
      addToast({
        title: 'Section Updated',
        description: 'Home section updated successfully.',
        variant: 'success',
      });
      setIsModalOpen(false);
      resetForm();
      queryClient.invalidateQueries(['adminHomeSections']);
      broadcastCmsUpdate('homeSections');
    },
    onError: (err) => {
      addToast({
        title: 'Update Failed',
        description: err?.response?.data?.message || err?.message || 'Could not update section.',
        variant: 'destructive',
      });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (reordered) => marketingService.reorderHomeSections(reordered),
    onSuccess: () => {
      addToast({
        title: 'Layout Updated',
        description: 'Storefront home layout order synchronized.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminHomeSections']);
      broadcastCmsUpdate('homeSections');
    },
    onError: (err) => {
      addToast({
        title: 'Reorder Failed',
        description: err?.response?.data?.message || err?.message || 'Could not reorder sections.',
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => marketingService.deleteHomeSection(id),
    onSuccess: () => {
      addToast({
        title: 'Section Removed',
        description: 'Storefront section deleted.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminHomeSections']);
      broadcastCmsUpdate('homeSections');
    },
    onError: (err) => {
      addToast({
        title: 'Delete Failed',
        description: err?.response?.data?.message || err?.message || 'Could not delete section.',
        variant: 'destructive',
      });
    },
  });

  const isProductBasedType = [
    'FEATURED_COLLECTION',
    'BEST_SELLERS',
    'NEW_ARRIVALS',
    'PRODUCT_CAROUSEL',
    'EDITORIAL_GRID',
    'PRODUCT_GRID',
  ].includes(type);

  const resetForm = () => {
    setEditingSection(null);
    setType('FEATURED_COLLECTION');
    setTitle('');
    setSubtitle('');
    setContent('');
    setPosition(sections.length + 1);
    setIsActive(true);
    setContentMode('DYNAMIC');
    setSelectedProductIds([]);
    setProductSearch('');
    setSelectedBannerIds([]);
    setBannerSearch('');
    setSelectedCategoryIds([]);
    setCategorySearch('');
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (section) => {
    setEditingSection(section);
    setType(section.type || 'FEATURED_COLLECTION');
    setTitle(section.title || '');
    setSubtitle(section.subtitle || '');
    setContent(section.content || '');
    setPosition(section.sortOrder ?? section.position ?? 1);
    setIsActive(section.isActive !== false);

    const existingProductIds = Array.isArray(section.products)
      ? section.products.map((p) => (typeof p === 'object' ? p._id : p))
      : [];
    setSelectedProductIds(existingProductIds);
    setContentMode(existingProductIds.length > 0 ? 'CURATED' : 'DYNAMIC');
    setProductSearch('');

    const existingBannerIds = Array.isArray(section.banners)
      ? section.banners.map((b) => (typeof b === 'object' ? b._id : b))
      : [];
    setSelectedBannerIds(existingBannerIds);
    setBannerSearch('');

    const existingCategoryIds = Array.isArray(section.categories)
      ? section.categories.map((c) => (typeof c === 'object' ? c._id : c))
      : [];
    setSelectedCategoryIds(existingCategoryIds);
    setCategorySearch('');

    setIsModalOpen(true);
  };

  const toggleProductSelection = (productId) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const toggleBannerSelection = (bannerId) => {
    setSelectedBannerIds((prev) =>
      prev.includes(bannerId) ? prev.filter((id) => id !== bannerId) : [...prev, bannerId]
    );
  };

  const toggleCategorySelection = (categoryId) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]
    );
  };

  const filteredProducts = allProducts.filter((p) => {
    if (!productSearch.trim()) return true;
    const term = productSearch.toLowerCase();
    const name = (p.name || '').toLowerCase();
    const cat = (p.category?.name || '').toLowerCase();
    return name.includes(term) || cat.includes(term);
  });

  const filteredBanners = allBanners.filter((b) => {
    if (!bannerSearch.trim()) return true;
    const term = bannerSearch.toLowerCase();
    const titleText = (b.title || '').toLowerCase();
    const pos = (b.position || '').toLowerCase();
    return titleText.includes(term) || pos.includes(term);
  });

  const filteredCategories = allCategories.filter((c) => {
    if (!categorySearch.trim()) return true;
    const term = categorySearch.toLowerCase();
    const catName = (c.name || '').toLowerCase();
    const slug = (c.slug || '').toLowerCase();
    return catName.includes(term) || slug.includes(term);
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const payload = {
      type,
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      content: content.trim() || undefined,
      sortOrder: Number(position) || 1,
      position: Number(position) || 1,
      isActive,
      products: isProductBasedType ? (contentMode === 'CURATED' ? selectedProductIds : []) : [],
      banners: (type === 'BANNER_GRID' || type === 'HERO_CAROUSEL') ? selectedBannerIds : [],
      categories: type === 'FEATURED_CATEGORIES' ? selectedCategoryIds : [],
    };

    if (editingSection) {
      updateMutation.mutate({ id: editingSection._id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleMove = (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sections.length) return;

    const newSections = [...sections];
    const [moved] = newSections.splice(index, 1);
    newSections.splice(targetIndex, 0, moved);

    const reorderedPayload = newSections.map((sec, idx) => ({
      id: sec._id,
      sortOrder: idx + 1,
      position: idx + 1,
    }));

    reorderMutation.mutate(reorderedPayload);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl   font-bold tracking-tight text-foreground flex items-center gap-2">
            <LayoutGrid className="w-6 h-6 text-ynr-gold-500" />
            Storefront Homepage Layout & Sections
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Organize homepage content modules (best sellers, curated collections, artisanal reels, and editorial grids).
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
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Section
          </Button>
        </div>
      </div>

      {/* Sections List */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="divide-y divide-border/40">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 flex items-center justify-between">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-6 w-24" />
              </div>
            ))
          ) : sections.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <Layers className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
              <p className="font-medium text-foreground">No homepage sections created</p>
              <p className="text-xs text-muted-foreground mt-1">
                Add your first content block above to build the storefront experience.
              </p>
            </div>
          ) : (
            sections.map((section, idx) => (
              <div
                key={section._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-ynr-navy-900 text-ynr-gold-400 font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-ynr-gold-500/30">
                    {idx + 1}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="  font-bold text-base text-foreground">
                        {section.title}
                      </h3>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {section.type}
                      </Badge>
                      {section.type === 'BANNER_GRID' || section.type === 'HERO_CAROUSEL' ? (
                        section.banners?.length > 0 ? (
                          <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                            {section.banners.length} Selected Banners
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            Dynamic Banner Feed
                          </Badge>
                        )
                      ) : section.type === 'FEATURED_CATEGORIES' ? (
                        section.categories?.length > 0 ? (
                          <Badge variant="outline" className="text-[10px] bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20">
                            {section.categories.length} Categories Featured
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            Dynamic Categories Feed
                          </Badge>
                        )
                      ) : section.type === 'TEXT_BLOCK' ? (
                        <Badge variant="outline" className="text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20">
                          Text Block / Custom Story
                        </Badge>
                      ) : section.products?.length > 0 ? (
                        <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                          {section.products.length} Curated Products
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Dynamic Algorithm Feed
                        </Badge>
                      )}
                      {section.isActive ? (
                        <Badge variant="success" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Hidden
                        </Badge>
                      )}
                    </div>
                    {section.subtitle && (
                      <p className="text-xs text-muted-foreground mt-0.5">{section.subtitle}</p>
                    )}
                    {section.content && (
                      <p className="text-xs italic text-muted-foreground/80 mt-1 line-clamp-2 max-w-xl">
                        &ldquo;{section.content}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                {/* Reorder, Edit, and Delete controls */}
                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={idx === 0 || reorderMutation.isPending}
                    onClick={() => handleMove(idx, 'up')}
                    className="h-8 w-8 p-0"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={idx === sections.length - 1 || reorderMutation.isPending}
                    onClick={() => handleMove(idx, 'down')}
                    className="h-8 w-8 p-0"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenEdit(section)}
                    className="h-8 w-8 p-0"
                    title="Edit Section"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (window.confirm(`Delete section "${section.title}"?`)) {
                        deleteMutation.mutate(section._id);
                      }
                    }}
                    className="text-xs text-destructive hover:bg-destructive/10 h-8 w-8 p-0 ml-1"
                    title="Delete Section"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create / Edit Section Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSection ? 'Edit Storefront Homepage Section' : 'Add Storefront Homepage Section'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Section Module Type *
            </label>
            <Select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full"
            >
              <option value="FEATURED_COLLECTION">Featured Product Collection</option>
              <option value="BEST_SELLERS">Best Sellers Atelier Showcase</option>
              <option value="NEW_ARRIVALS">New Artisanal Arrivals</option>
              <option value="EDITORIAL_GRID">Editorial Haute Couture Grid</option>
              <option value="BANNER_GRID">Promotional Dual Banners</option>
              <option value="HERO_CAROUSEL">Hero Carousel</option>
              <option value="FEATURED_CATEGORIES">Featured Categories Grid</option>
              <option value="PRODUCT_CAROUSEL">Product Carousel</option>
              <option value="TEXT_BLOCK">Editorial Text Block / Custom Text (Announcements, Stories)</option>
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Section Display Title *
            </label>
            <Input
              placeholder="e.g. Royal Bridal Lehengas & Handwoven Silks"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Subtitle / Lead Caption
            </label>
            <Input
              placeholder="e.g. Heirloom craft curated by master artisans of Varanasi and Chanderi"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>

          {/* Text Block Content Area */}
          {type === 'TEXT_BLOCK' && (
            <div className="pt-2 border-t border-border/40 space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                Editorial Story / Custom Announcement Content *
              </label>
              <textarea
                rows={4}
                placeholder="Enter any story, announcement, craftsmanship manifesto, or promotional notice..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full text-xs p-2.5 rounded-md border border-border bg-background text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Renders as an elegant, centered text statement, heritage quotation, or announcement on the storefront home.
              </p>
            </div>
          )}

          {/* Featured Categories Selector */}
          {type === 'FEATURED_CATEGORIES' && (
            <div className="pt-2 border-t border-border/40 space-y-2.5">
              <div className="p-3 bg-muted/20 rounded-lg border border-border/60 space-y-1">
                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-ynr-gold-500" />
                  Visual Craft Categories Grid
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Select specific categories to showcase, or leave unselected to automatically display top active categories.
                </p>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground block">
                  Select Categories ({selectedCategoryIds.length} selected)
                </label>
                {selectedCategoryIds.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedCategoryIds([])}
                    className="text-[11px] text-muted-foreground hover:text-destructive h-7 px-2"
                  >
                    Clear All
                  </Button>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Filter categories by name..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  className="pl-8 text-xs h-8"
                />
              </div>

              <div className="max-h-52 overflow-y-auto divide-y divide-border/40 border border-border/40 rounded-md bg-background">
                {filteredCategories.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No matching categories found.
                  </div>
                ) : (
                  filteredCategories.map((c) => {
                    const isSelected = selectedCategoryIds.includes(c._id);
                    const thumb = c.image?.url || c.imageUrl || '/placeholder-garment.jpg';
                    return (
                      <div
                        key={c._id}
                        onClick={() => toggleCategorySelection(c._id)}
                        className={`p-2 flex items-center justify-between gap-3 text-xs cursor-pointer hover:bg-muted/40 transition-colors ${
                          isSelected ? 'bg-ynr-gold-500/5' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={thumb}
                            alt=""
                            className="w-10 h-8 rounded object-cover bg-muted shrink-0 border border-border/50"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">{c.name}</p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              Slug: {c.slug} {c.audience?.name ? `• ${c.audience.name}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : (
                            <span className="w-5 h-5 rounded-full border border-border flex items-center justify-center hover:border-foreground" />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Promotional Banner Grid & Hero Carousel Selector */}
          {(type === 'BANNER_GRID' || type === 'HERO_CAROUSEL') && (
            <div className="pt-2 border-t border-border/40 space-y-2.5">
              <div className="p-3 bg-muted/20 rounded-lg border border-border/60 space-y-1">
                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-ynr-gold-500" />
                  {type === 'HERO_CAROUSEL' ? 'Hero Sliding Banner Carousel' : 'Promotional Dual Banners'}
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Select promotional banners created in "Hero Slides & Banners", or leave empty to dynamically showcase top active campaign banners.
                </p>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground block">
                  Select Campaign Banners ({selectedBannerIds.length} selected)
                </label>
                {selectedBannerIds.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedBannerIds([])}
                    className="text-[11px] text-muted-foreground hover:text-destructive h-7 px-2"
                  >
                    Clear All
                  </Button>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Filter banners by title or position..."
                  value={bannerSearch}
                  onChange={(e) => setBannerSearch(e.target.value)}
                  className="pl-8 text-xs h-8"
                />
              </div>

              <div className="max-h-52 overflow-y-auto divide-y divide-border/40 border border-border/40 rounded-md bg-background">
                {filteredBanners.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No promotional banners found. Add banners under the "Hero Slides & Banners" tab first.
                  </div>
                ) : (
                  filteredBanners.map((b) => {
                    const isSelected = selectedBannerIds.includes(b._id);
                    const thumb =
                      b.image?.desktop?.url ||
                      b.image?.url ||
                      b.imageUrl ||
                      '/placeholder-garment.jpg';
                    return (
                      <div
                        key={b._id}
                        onClick={() => toggleBannerSelection(b._id)}
                        className={`p-2 flex items-center justify-between gap-3 text-xs cursor-pointer hover:bg-muted/40 transition-colors ${
                          isSelected ? 'bg-ynr-gold-500/5' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={thumb}
                            alt=""
                            className="w-12 h-8 rounded object-cover bg-muted shrink-0 border border-border/50"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">{b.title}</p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              Position: {b.position || 'HERO_MAIN'} {b.subtitle ? `• ${b.subtitle}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : (
                            <span className="w-5 h-5 rounded-full border border-border flex items-center justify-center hover:border-foreground" />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Product Sourcing Mode (for Product-Based Sections) */}
          {isProductBasedType && (
            <div className="pt-2 border-t border-border/40">
              <label className="text-xs font-semibold text-foreground block mb-2">
                Product Source / Selection
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-muted/40 rounded-lg border border-border/60">
                <button
                  type="button"
                  onClick={() => setContentMode('DYNAMIC')}
                  className={`py-1.5 px-3 text-xs font-medium rounded-md transition-all ${contentMode === 'DYNAMIC'
                      ? 'bg-background text-foreground shadow-xs border border-border/80 font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  Dynamic Algorithm
                </button>
                <button
                  type="button"
                  onClick={() => setContentMode('CURATED')}
                  className={`py-1.5 px-3 text-xs font-medium rounded-md transition-all ${contentMode === 'CURATED'
                      ? 'bg-background text-foreground shadow-xs border border-border/80 font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  Handpicked Products ({selectedProductIds.length})
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                {contentMode === 'DYNAMIC'
                  ? type === 'BEST_SELLERS'
                    ? 'Automatically populates with highest-rated luxury ethnic couture bestsellers.'
                    : type === 'NEW_ARRIVALS'
                      ? 'Automatically populates with newest seasonal silhouettes.'
                      : type === 'PRODUCT_CAROUSEL'
                        ? 'Renders a smooth horizontal scrolling reel with arrow controls.'
                        : type === 'EDITORIAL_GRID'
                          ? 'Renders a high-fashion magazine layout with a featured centerpiece and side gallery.'
                          : 'Section automatically displays top items matching this collection.'
                  : 'Handpick exact couture garments to showcase in this bespoke section.'}
              </p>
            </div>
          )}

          {/* Curated Products Picker */}
          {isProductBasedType && contentMode === 'CURATED' && (
            <div className="space-y-2.5 p-3 rounded-lg border border-border/60 bg-muted/20">
              <div className="flex items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search products by title or category..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="pl-8 text-xs h-8"
                  />
                </div>
                {selectedProductIds.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedProductIds([])}
                    className="text-[11px] text-muted-foreground hover:text-destructive h-8 px-2"
                  >
                    Clear All ({selectedProductIds.length})
                  </Button>
                )}
              </div>

              {/* Selected Pills */}
              {selectedProductIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 bg-background rounded-md border border-border/40">
                  {selectedProductIds.map((pid) => {
                    const prod = allProducts.find((p) => p._id === pid);
                    return (
                      <span
                        key={pid}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-ynr-gold-500/10 text-foreground border border-ynr-gold-500/30"
                      >
                        <span className="truncate max-w-[120px]">{prod?.name || 'Product'}</span>
                        <button
                          type="button"
                          onClick={() => toggleProductSelection(pid)}
                          className="hover:text-destructive transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Product Selection List */}
              <div className="max-h-52 overflow-y-auto divide-y divide-border/40 border border-border/40 rounded-md bg-background">
                {filteredProducts.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No matching products found.
                  </div>
                ) : (
                  filteredProducts.map((p) => {
                    const isSelected = selectedProductIds.includes(p._id);
                    const thumb =
                      p.colors?.[0]?.images?.[0]?.url ||
                      (typeof p.media?.images?.[0] === 'string' ? p.media.images[0] : p.media?.images?.[0]?.url) ||
                      '/placeholder-garment.jpg';
                    const price = p.pricing?.sellingPrice || p.priceRange?.minSelling || 0;

                    return (
                      <div
                        key={p._id}
                        onClick={() => toggleProductSelection(p._id)}
                        className={`p-2 flex items-center justify-between gap-3 text-xs cursor-pointer hover:bg-muted/40 transition-colors ${isSelected ? 'bg-ynr-gold-500/5' : ''
                          }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={thumb}
                            alt=""
                            className="w-8 h-8 rounded object-cover bg-muted shrink-0 border border-border/50"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">{p.name}</p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              {p.category?.name || 'Couture'} {price > 0 ? `• ${formatPaise(price)}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : (
                            <span className="w-5 h-5 rounded-full border border-border flex items-center justify-center hover:border-foreground" />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActiveSection"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary"
            />
            <label htmlFor="isActiveSection" className="text-xs text-foreground font-medium cursor-pointer">
              Display section immediately on storefront home
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border/40">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {editingSection
                ? (updateMutation.isPending ? 'Saving...' : 'Update Section')
                : (createMutation.isPending ? 'Saving...' : 'Add Section')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default HomeSectionsPage;

