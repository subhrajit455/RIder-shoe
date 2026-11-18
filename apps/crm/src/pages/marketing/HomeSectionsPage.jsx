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
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  LayoutGrid,
  Pencil,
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
  const [position, setPosition] = useState(1);
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminHomeSections'],
    queryFn: () => marketingService.listHomeSections(),
  });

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
    },
    onError: (err) => {
      addToast({
        title: 'Delete Failed',
        description: err?.response?.data?.message || err?.message || 'Could not delete section.',
        variant: 'destructive',
      });
    },
  });

  const resetForm = () => {
    setEditingSection(null);
    setType('FEATURED_COLLECTION');
    setTitle('');
    setSubtitle('');
    setPosition(sections.length + 1);
    setIsActive(true);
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
    setPosition(section.sortOrder ?? section.position ?? 1);
    setIsActive(section.isActive !== false);
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const payload = {
      type,
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      sortOrder: Number(position) || 1,
      position: Number(position) || 1,
      isActive,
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
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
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
                      <h3 className="font-serif font-bold text-base text-foreground">
                        {section.title}
                      </h3>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {section.type}
                      </Badge>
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
              <option value="TEXT_BLOCK">Editorial Text Block</option>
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

