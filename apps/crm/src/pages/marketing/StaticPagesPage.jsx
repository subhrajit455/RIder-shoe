import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Badge,
  Modal,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { marketingService } from '../../services/marketing.service';
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  Calendar,
  ExternalLink,
  Edit,
} from 'lucide-react';

export function StaticPagesPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPageId, setEditingPageId] = useState(null);

  // Form State
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [isPublished, setIsPublished] = useState(true);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminPages', { page, search }],
    queryFn: () =>
      marketingService.listPages({
        page,
        limit: 20,
        search: search.trim() || undefined,
      }),
  });

  const pages = Array.isArray(data?.data) ? data.data : data?.data?.pages || [];
  const _meta = data?.meta || { page: 1, totalPages: 1, total: pages.length };

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editingPageId
        ? marketingService.updatePage(editingPageId, payload)
        : marketingService.createPage(payload),
    onSuccess: () => {
      addToast({
        title: editingPageId ? 'Page Updated' : 'Page Created',
        description: `CMS Page "${title}" saved successfully.`,
        variant: 'success',
      });
      setIsModalOpen(false);
      resetForm();
      queryClient.invalidateQueries(['adminPages']);
    },
    onError: (err) => {
      addToast({
        title: 'Save Failed',
        description: err?.response?.data?.message || err?.message || 'Could not save page.',
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => marketingService.deletePage(id),
    onSuccess: () => {
      addToast({
        title: 'Page Deleted',
        description: 'CMS page removed from publishing.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminPages']);
    },
    onError: (err) => {
      addToast({
        title: 'Delete Failed',
        description: err?.response?.data?.message || err?.message || 'Could not delete page.',
        variant: 'destructive',
      });
    },
  });

  const resetForm = () => {
    setEditingPageId(null);
    setTitle('');
    setSlug('');
    setContent('');
    setIsPublished(true);
  };

  const handleOpenEdit = (p) => {
    setEditingPageId(p._id);
    setTitle(p.title || '');
    setSlug(p.slug || '');
    setContent(p.content || '');
    setIsPublished(Boolean(p.isPublished));
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) return;

    saveMutation.mutate({
      title: title.trim(),
      slug: slug.trim().toLowerCase(),
      content: content.trim(),
      isPublished,
    });
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <FileText className="w-6 h-6 text-ynr-gold-500" />
            Static CMS Pages & Editorial Stories
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Publish brand editorial content, About Younora Atelier, Craftsmanship guides, FAQs, and Legal policies.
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
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            New Page
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search static pages by title or slug..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 w-full"
          />
        </div>
      </div>

      {/* Pages Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Page Title</th>
                <th className="py-3.5 px-4">URL Slug</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4">Last Updated</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-48" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-20 ml-auto" /></td>
                  </tr>
                ))
              ) : pages.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    <FileText className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No CMS pages published</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Click "+ New Page" to publish your first content piece.
                    </p>
                  </td>
                </tr>
              ) : (
                pages.map((p) => (
                  <tr key={p._id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-foreground">
                      {p.title}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs text-primary">
                      /pages/{p.slug}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {p.isPublished ? (
                        <Badge variant="success" className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                          Published
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[11px]">
                          Draft
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{new Date(p.updatedAt || p.createdAt).toLocaleDateString('en-IN')}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(p)}
                          className="h-8 w-8 p-0"
                          title="Edit Page"
                        >
                          <Edit className="w-3.5 h-3.5 text-primary" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (window.confirm(`Delete page "${p.title}"?`)) {
                              deleteMutation.mutate(p._id);
                            }
                          }}
                          className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                          title="Delete Page"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit / Create Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingPageId ? 'Edit CMS Page' : 'Create Static Editorial Page'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Page Title *
            </label>
            <Input
              placeholder="e.g. Our Artisanal Heritage & Craftsmanship"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!editingPageId) {
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/(^-|-$)+/g, '')
                  );
                }
              }}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              URL Slug *
            </label>
            <div className="flex items-center">
              <span className="px-3 py-2 bg-muted text-xs text-muted-foreground rounded-l-md border border-r-0 border-input">
                /pages/
              </span>
              <Input
                placeholder="heritage-craft"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="rounded-l-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Page Content (Markdown / HTML)
            </label>
            <textarea
              rows={8}
              placeholder="Enter rich editorial story, markdown formatting, brand heritage narrative..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring font-mono text-xs"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isPublishedPage"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary"
            />
            <label htmlFor="isPublishedPage" className="text-xs text-foreground font-medium cursor-pointer">
              Publish page and make it accessible publicly
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border/40">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Page'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default StaticPagesPage;
