import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Switch,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/product.service';
import { catalogService } from '../../services/catalog.service';
import { BulkImportModal } from '../../components/catalog/BulkImportModal';
import {
  Plus,
  Upload,
  Download,
  FileSpreadsheet,
  Search,
  RefreshCw,
  Edit,
  Copy,
  Trash2,
  Shirt,
  AlertTriangle,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CornerDownRight,
  Layers,
} from 'lucide-react';
import { PRODUCT_STATUS } from '@younora/shared-constants';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function ProductListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canViewCost = isSuperAdmin || hasPermission('inventory.view-cost');
  const canWrite = isSuperAdmin || hasPermission('products.write');

  // State
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [audienceFilter, setAudienceFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Filter options
  const [audiences, setAudiences] = useState([]);
  const [categories, setCategories] = useState([]);

  // Modals
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Load audiences and categories for filtering
  useEffect(() => {
    let isMounted = true;
    async function loadTaxonomies() {
      try {
        const [audRes, catRes] = await Promise.all([
          catalogService.listAudiences({ limit: 100 }),
          catalogService.listCategories({ limit: 100 }),
        ]);
        if (isMounted) {
          const loadedCats = extractList(catRes);
          setAudiences(extractList(audRes));
          setCategories(loadedCats);

          const urlCategory = searchParams.get('category');
          if (urlCategory && loadedCats.length > 0) {
            const matched = loadedCats.find(
              (c) =>
                c._id === urlCategory ||
                c.slug?.toLowerCase() === urlCategory.toLowerCase() ||
                c.name?.toLowerCase().includes(urlCategory.toLowerCase())
            );
            if (matched) {
              setCategoryFilter(matched._id);
            }
          }
        }
      } catch {
        // silent fallback
      }
    }
    loadTaxonomies();
    return () => {
      isMounted = false;
    };
  }, [searchParams]);

  // Fetch products
  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };
      if (search.trim()) params.search = search.trim();
      if (audienceFilter) params.audience = audienceFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter) params.status = statusFilter;
      if (lowStockFilter) params.lowStock = true;

      const res = await productService.listProducts(params);
      const items = extractList(res);
      setProducts(items);
      setTotal(res?.meta?.total ?? (Array.isArray(res) ? res.length : items.length));
    } catch (err) {
      addToast({
        title: 'Failed to load garments',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, audienceFilter, categoryFilter, statusFilter, lowStockFilter, addToast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Handlers
  const handleExport = async () => {
    try {
      addToast({
        title: 'Exporting Catalog',
        description: 'Generating spreadsheet export...',
        type: 'info',
      });
      const blob = await productService.exportCatalog({
        audience: audienceFilter || undefined,
        category: categoryFilter || undefined,
        status: statusFilter || undefined,
      });
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `younora-catalog-${Date.now()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      addToast({
        title: 'Export Complete',
        description: 'Catalog spreadsheet downloaded successfully.',
        type: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Export Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const blob = await productService.downloadTemplate();
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'younora-catalog-import-template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      addToast({
        title: 'Template Download Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
  };

  const handleToggleStatus = async (product) => {
    const nextStatus =
      product.status === PRODUCT_STATUS.ACTIVE ? PRODUCT_STATUS.HIDDEN : PRODUCT_STATUS.ACTIVE;
    setActionLoadingId(product._id);
    try {
      await productService.updateProductStatus(product._id, nextStatus);
      addToast({
        title: 'Status Updated',
        description: `${product.name} is now ${nextStatus}.`,
        type: 'success',
      });
      fetchProducts();
    } catch (err) {
      addToast({
        title: 'Status Update Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDuplicate = async (product) => {
    setActionLoadingId(product._id);
    try {
      await productService.duplicateProduct(product._id);
      addToast({
        title: 'Garment Duplicated',
        description: `Draft copy of "${product.name}" created.`,
        type: 'success',
      });
      fetchProducts();
    } catch (err) {
      addToast({
        title: 'Duplication Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    try {
      await productService.deleteProduct(productToDelete._id);
      addToast({
        title: 'Garment Deleted',
        description: `"${productToDelete.name}" has been removed.`,
        type: 'success',
      });
      setProductToDelete(null);
      fetchProducts();
    } catch (err) {
      addToast({
        title: 'Delete Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const getPrimaryImage = (product) => {
    if (product.colors && product.colors.length > 0) {
      for (const col of product.colors) {
        if (col.images && col.images.length > 0) {
          const prim = col.images.find((img) => img.isPrimary);
          return prim?.url || col.images[0]?.url;
        }
      }
    }
    return null;
  };

  const getCostRange = (product) => {
    if (!canViewCost || !product.variants || product.variants.length === 0) return null;
    const costs = product.variants.map((v) => v.costPrice).filter((c) => typeof c === 'number');
    if (costs.length === 0) return null;
    const min = Math.min(...costs);
    const max = Math.max(...costs);
    return min === max ? formatPaise(min) : `${formatPaise(min)} - ${formatPaise(max)}`;
  };

  // State for expanded parent rows (multi-color products)
  const [expandedProductIds, setExpandedProductIds] = useState(() => new Set());

  const toggleProductExpand = (productId) => {
    setExpandedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const handleToggleExpandAll = () => {
    const multiColorIds = products
      .filter((p) => Array.isArray(p.colors) && p.colors.length > 1)
      .map((p) => p._id);
    if (expandedProductIds.size >= multiColorIds.length && multiColorIds.length > 0) {
      setExpandedProductIds(new Set());
    } else {
      setExpandedProductIds(new Set(multiColorIds));
    }
  };

  // Compute individual color variant details (thumbnail, price, cost price, stock, sizes, badges)
  const getColorVariantDetails = (product, color) => {
    const colorName = typeof color === 'object' ? color.name : color;
    const colorHex = typeof color === 'object' ? (color.code || color.hex || '#C68B59') : '#C68B59';
    const colorBatch = typeof color === 'object' ? (color.batchNo || '') : '';
    const colorImages = Array.isArray(color.images)
      ? color.images.map((img) => (typeof img === 'string' ? img : img?.url)).filter(Boolean)
      : [];
    const colorThumbnail = colorImages[0] || getPrimaryImage(product);

    // Filter variants belonging to this color
    const variantsForColor = (product.variants || []).filter((v) => {
      const vColorName = typeof v.color === 'object' ? v.color?.name : v.color;
      return (
        vColorName &&
        String(vColorName).trim().toLowerCase() === String(colorName).trim().toLowerCase()
      );
    });

    const totalStock = variantsForColor.reduce((acc, v) => acc + (v.stock || 0), 0);
    const isLowStock = variantsForColor.some(
      (v) => (v.stock || 0) <= (v.lowStockThreshold || 5)
    );

    const sellPrices = variantsForColor
      .map((v) => v.sellingPrice)
      .filter((p) => typeof p === 'number' && p > 0);
    const mrpPrices = variantsForColor
      .map((v) => v.mrp)
      .filter((p) => typeof p === 'number' && p > 0);

    const minSelling = sellPrices.length > 0 ? Math.min(...sellPrices) : (product.priceRange?.minSelling || 0);
    const maxSelling = sellPrices.length > 0 ? Math.max(...sellPrices) : (product.priceRange?.maxSelling || 0);
    const maxMrp = mrpPrices.length > 0 ? Math.max(...mrpPrices) : (product.priceRange?.maxMrp || 0);

    const costPrices = variantsForColor
      .map((v) => v.costPrice)
      .filter((c) => typeof c === 'number' && c > 0);
    const minCost = costPrices.length > 0 ? Math.min(...costPrices) : null;
    const maxCost = costPrices.length > 0 ? Math.max(...costPrices) : null;

    const hasActiveVariant = variantsForColor.some((v) => v.isActive !== false);
    const sizes = Array.from(new Set(variantsForColor.map((v) => v.size).filter(Boolean)));

    return {
      colorName,
      colorHex,
      colorBatch,
      colorThumbnail,
      variants: variantsForColor,
      totalStock,
      isLowStock,
      minSelling,
      maxSelling,
      maxMrp,
      minCost,
      maxCost,
      hasActiveVariant,
      sizes,
      isNewArrival: Boolean(color.isNewArrival),
      isBestSeller: Boolean(color.isBestSeller),
      isFeatured: Boolean(color.isFeatured),
    };
  };

  const filteredCategories = audienceFilter
    ? categories.filter((c) => (c.audience?._id || c.audience) === audienceFilter)
    : categories;

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Top Banner & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl   font-bold text-[#001244] tracking-wide">
              Garment Catalog & Matrix
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              {total} Items
            </span>
            {products.some((p) => Array.isArray(p.colors) && p.colors.length > 1) && (
              <button
                type="button"
                onClick={handleToggleExpandAll}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold text-[#001244] bg-amber-50 hover:bg-amber-100 border border-amber-200 shadow-2xs transition-colors cursor-pointer"
                title="Expand or collapse color variant breakdown for all multi-color garments"
              >
                <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>
                  {expandedProductIds.size > 0 ? 'Collapse All Colors' : 'Expand All Colors'}
                </span>
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Curate couture garments, manage multi-variant matrices, stock availability, and reselling margins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#001244] shadow-xs"
          >
            <Download className="h-4 w-4 mr-1.5 text-slate-400" />
            Template
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#001244] shadow-xs"
          >
            <FileSpreadsheet className="h-4 w-4 mr-1.5 text-[#D4AF37]" />
            Export
          </Button>

          {canWrite ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsImportOpen(true)}
                className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#001244] shadow-xs"
              >
                <Upload className="h-4 w-4 mr-1.5 text-[#D4AF37]" />
                Import
              </Button>

              <Button
                size="sm"
                onClick={() => navigate('/catalog/products/new')}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Garment
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          <div className="md:col-span-2 relative">
            <Input
              placeholder="Search garments by name or SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 bg-slate-50/70 border-slate-200 text-[#001244] placeholder:text-slate-400 focus:bg-white focus:border-[#D4AF37]"
            />
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <Select
            value={audienceFilter}
            placeholder={null}
            onChange={(e) => {
              setAudienceFilter(e.target.value);
              setCategoryFilter('');
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white focus:border-[#D4AF37]"
          >
            <option value="">All Audiences</option>
            {audiences.map((aud) => (
              <option key={aud._id} value={aud._id}>
                {aud.name}
              </option>
            ))}
          </Select>

          <Select
            value={categoryFilter}
            placeholder={null}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white focus:border-[#D4AF37]"
          >
            <option value="">All Categories</option>
            {filteredCategories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            placeholder={null}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white focus:border-[#D4AF37]"
          >
            <option value="">All Statuses</option>
            <option value={PRODUCT_STATUS.ACTIVE}>Active</option>
            <option value={PRODUCT_STATUS.DRAFT}>Draft</option>
            <option value={PRODUCT_STATUS.HIDDEN}>Hidden</option>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between pt-3 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
              <Switch
                checked={lowStockFilter}
                onChange={(checked) => {
                  setLowStockFilter(checked);
                  setPage(1);
                }}
              />
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                Low Stock Units Only
              </span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setAudienceFilter('');
              setCategoryFilter('');
              setStatusFilter('');
              setLowStockFilter(false);
              setPage(1);
            }}
            className="text-slate-500 hover:text-[#001244] transition-colors flex items-center gap-1 font-medium"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Products Table */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600 font-semibold text-[11px] uppercase tracking-wider select-none">
                <th className="py-3 px-4 min-w-[240px]">Garment</th>
                <th className="py-3 px-4 min-w-[150px]">Category & Audience</th>
                <th className="py-3 px-4 min-w-[130px] whitespace-nowrap">Price (₹)</th>
                {canViewCost ? <th className="py-3 px-4 min-w-[130px] whitespace-nowrap text-amber-700">Cost Price (₹)</th> : null}
                <th className="py-3 px-4 min-w-[85px] whitespace-nowrap">Stock</th>
                <th className="py-3 px-4 min-w-[95px] whitespace-nowrap">Reselling</th>
                <th className="py-3 px-4 min-w-[85px] whitespace-nowrap">Status</th>
                <th className="py-3 px-4 min-w-[140px] text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-12 w-10 rounded-md" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-36" />
                          <Skeleton className="h-2.5 w-24" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-28" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-20" />
                    </td>
                    {canViewCost ? (
                      <td className="py-4 px-4">
                        <Skeleton className="h-4 w-16" />
                      </td>
                    ) : null}
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-14" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-16" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <Skeleton className="h-6 w-20 ml-auto" />
                    </td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td
                    colSpan={canViewCost ? 8 : 7}
                    className="py-16 px-4 text-center text-slate-500"
                  >
                    <Shirt className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-base   font-bold text-[#001244]">No garments found</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      Try adjusting your search criteria or create your first couture garment to build your collection.
                    </p>
                    {canWrite ? (
                      <Button
                        size="sm"
                        onClick={() => navigate('/catalog/products/new')}
                        className="mt-4 bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Create Garment
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const primaryImg = getPrimaryImage(product);
                  const isLowStock = (product.variants || []).some(
                    (v) => v.stock <= (v.lowStockThreshold || 5)
                  );
                  const costRange = getCostRange(product);
                  const colorsList = Array.isArray(product.colors) && product.colors.length > 0 ? product.colors : [];
                  const hasMultipleColors = colorsList.length > 1;
                  const isExpanded = hasMultipleColors && expandedProductIds.has(product._id);
                  const sizeCount = new Set((product.variants || []).map((v) => v.size).filter(Boolean)).size;

                  return (
                    <React.Fragment key={product._id}>
                      {/* Main Garment Row */}
                      <tr className={`hover:bg-slate-50/70 transition-colors group ${isExpanded ? 'bg-amber-50/10' : ''}`}>
                        {/* Garment Image & Name */}
                        <td className="py-3 px-4 min-w-[240px]">
                          <div className="flex items-center gap-2.5">
                            {hasMultipleColors ? (
                              <button
                                type="button"
                                onClick={() => toggleProductExpand(product._id)}
                                className="p-1 -ml-1 text-slate-400 hover:text-[#001244] hover:bg-slate-100 rounded transition-colors focus:outline-none"
                                title={isExpanded ? 'Collapse color variants' : 'Expand color variants'}
                                aria-label={isExpanded ? 'Collapse color variants' : 'Expand color variants'}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4 text-[#D4AF37]" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 text-slate-500" />
                                )}
                              </button>
                            ) : null}

                            <div className="h-12 w-10 bg-slate-100 rounded-md border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {primaryImg ? (
                                <img
                                  src={primaryImg}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Shirt className="h-5 w-5 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/catalog/products/${product._id}`}
                                className="font-medium text-[#001244] hover:text-[#D4AF37] transition-colors block line-clamp-1"
                              >
                                {product.name}
                              </Link>
                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                <span className="text-[10px] text-slate-400 font-mono">
                                  /{product.slug}
                                </span>
                                {product.isFeatured && (
                                  <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800" title="Featured Collection">
                                    ⭐ Featured
                                  </span>
                                )}
                                {product.isBestSeller && (
                                  <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-800" title="Best Seller">
                                    🔥 Best Seller
                                  </span>
                                )}
                                {product.isNewArrival && (
                                  <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800" title="New Arrival">
                                    ✨ New
                                  </span>
                                )}

                                {hasMultipleColors ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleProductExpand(product._id)}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-amber-50 hover:bg-amber-100 text-[#001244] border border-amber-200 transition-colors cursor-pointer"
                                    title="Click to view color variants"
                                  >
                                    <Layers className="w-2.5 h-2.5 text-[#D4AF37]" />
                                    <span>{colorsList.length} Colors</span>
                                    {isExpanded ? (
                                      <ChevronUp className="w-2.5 h-2.5 text-[#D4AF37]" />
                                    ) : (
                                      <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
                                    )}
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-500 font-normal">
                                    · 1 Color {sizeCount > 0 ? `(${sizeCount} ${sizeCount === 1 ? 'size' : 'sizes'})` : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Category & Audience */}
                        <td className="py-3 px-4 min-w-[150px]">
                          <div className="space-y-0.5">
                            <span className="text-slate-800 block font-medium">
                              {product.category?.name || '—'}
                            </span>
                            <span className="text-[10px] text-[#B27D31] block uppercase tracking-wider font-semibold">
                              {product.audience?.name || '—'}
                            </span>
                          </div>
                        </td>

                        {/* Price (₹) */}
                        <td className="py-3 px-4 min-w-[130px] whitespace-nowrap">
                          <div className="space-y-0.5 font-mono">
                            <div className="text-[#001244] font-semibold">
                              {product.priceRange?.minSelling === product.priceRange?.maxSelling
                                ? formatPaise(product.priceRange?.minSelling || 0)
                                : `${formatPaise(product.priceRange?.minSelling || 0)} - ${formatPaise(product.priceRange?.maxSelling || 0)}`}
                            </div>
                            {product.priceRange?.maxMrp > product.priceRange?.minSelling ? (
                              <div className="text-[10px] text-slate-400 line-through">
                                {formatPaise(product.priceRange?.maxMrp)}
                              </div>
                            ) : null}
                          </div>
                        </td>

                        {/* Cost Price (Guarded by Permission) */}
                        {canViewCost ? (
                          <td className="py-3 px-4 min-w-[130px] font-mono text-amber-700 font-medium whitespace-nowrap">
                            {costRange || <span className="text-slate-400">—</span>}
                          </td>
                        ) : null}

                        {/* Total Stock */}
                        <td className="py-3 px-4 min-w-[85px] whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-mono">
                            <span
                              className={
                                product.totalStock === 0
                                  ? 'text-rose-600 font-bold'
                                  : isLowStock
                                    ? 'text-amber-600 font-bold'
                                    : 'text-slate-700 font-medium'
                              }
                            >
                              {product.totalStock || 0}
                            </span>
                            {isLowStock && product.totalStock > 0 ? (
                              <span
                                title="Low stock threshold reached on some variants"
                                className="text-[10px] px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-sm font-semibold"
                              >
                                LOW
                              </span>
                            ) : null}
                            {product.totalStock === 0 ? (
                              <span className="text-[10px] px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-sm font-semibold">
                                OOS
                              </span>
                            ) : null}
                          </div>
                        </td>

                        {/* Reselling Pill */}
                        <td className="py-3 px-4 min-w-[95px] whitespace-nowrap">
                          {product.resellingEnabled ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              Active
                              {product.maxResellerMarginPercent ? (
                                <span className="text-emerald-600 font-mono">
                                  ({product.maxResellerMarginPercent}%)
                                </span>
                              ) : null}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">Disabled</span>
                          )}
                        </td>

                        {/* Status Badge */}
                        <td className="py-3 px-4 min-w-[85px] whitespace-nowrap">
                          {product.status === PRODUCT_STATUS.ACTIVE ? (
                            <Badge variant="success" className="text-[10px]">
                              Active
                            </Badge>
                          ) : product.status === PRODUCT_STATUS.DRAFT ? (
                            <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-300">
                              Draft
                            </Badge>
                          ) : (
                            <Badge variant="warning" className="text-[10px]">
                              Hidden
                            </Badge>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 min-w-[140px] text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              title="View Product Details"
                              onClick={() => navigate(`/catalog/products/${product._id}`)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit Garment"
                              onClick={() => navigate(`/catalog/products/${product._id}/edit`)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>

                            {canWrite ? (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Duplicate Garment"
                                  disabled={actionLoadingId === product._id}
                                  onClick={() => handleDuplicate(product)}
                                  className="h-8 w-8 p-0 text-slate-500 hover:text-[#D4AF37] hover:bg-slate-100"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </Button>

                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title={
                                    product.status === PRODUCT_STATUS.ACTIVE
                                      ? 'Hide Garment'
                                      : 'Publish Garment'
                                  }
                                  disabled={actionLoadingId === product._id}
                                  onClick={() => handleToggleStatus(product)}
                                  className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                                >
                                  {product.status === PRODUCT_STATUS.ACTIVE ? (
                                    <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                                  ) : (
                                    <Eye className="h-3.5 w-3.5 text-emerald-600" />
                                  )}
                                </Button>

                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Delete Garment"
                                  onClick={() => setProductToDelete(product)}
                                  className="h-8 w-8 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Color-Wise Child Rows */}
                      {isExpanded &&
                        colorsList.map((col, cIdx) => {
                          const cDetails = getColorVariantDetails(product, col);
                          return (
                            <tr
                              key={`${product._id}_color_${cIdx}`}
                              className="bg-amber-50/15 hover:bg-amber-50/25 border-b border-slate-100 transition-colors"
                            >
                              {/* Color Indented Thumbnail & Details */}
                              <td className="py-2.5 px-4 min-w-[240px]">
                                <div className="flex items-center gap-2.5 pl-6 sm:pl-8">
                                  <CornerDownRight className="h-3.5 w-3.5 text-amber-700/60 shrink-0" />
                                  <div className="h-9 w-8 bg-slate-100 rounded border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center shadow-2xs">
                                    {cDetails.colorThumbnail ? (
                                      <img
                                        src={cDetails.colorThumbnail}
                                        alt={cDetails.colorName}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <Shirt className="h-3.5 w-3.5 text-slate-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full border border-black/15 shadow-2xs inline-block shrink-0"
                                        style={{ backgroundColor: cDetails.colorHex }}
                                      />
                                      <span className="font-bold text-xs text-[#001244]">
                                        {cDetails.colorName}
                                      </span>
                                      {cDetails.isNewArrival && (
                                        <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                                          ✨ New
                                        </span>
                                      )}
                                      {cDetails.isBestSeller && (
                                        <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-800">
                                          🔥 Best Seller
                                        </span>
                                      )}
                                      {cDetails.isFeatured && (
                                        <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                                          ⭐ Featured
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                                      Sizes: {cDetails.sizes.length > 0 ? cDetails.sizes.join(', ') : 'Standard'}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Color Variant Label & Batch */}
                              <td className="py-2.5 px-4 min-w-[150px]">
                                <div className="space-y-0.5">
                                  <span className="text-[11px] font-medium text-slate-500 block">
                                    Color Variant
                                  </span>
                                  {cDetails.colorBatch ? (
                                    <span className="text-[10px] font-mono text-slate-400 block">
                                      Batch: {cDetails.colorBatch}
                                    </span>
                                  ) : null}
                                </div>
                              </td>

                              {/* Selling Price for this Color */}
                              <td className="py-2.5 px-4 min-w-[130px] whitespace-nowrap">
                                <div className="space-y-0.5 font-mono text-xs">
                                  <div className="text-[#001244] font-semibold">
                                    {cDetails.minSelling === cDetails.maxSelling
                                      ? formatPaise(cDetails.minSelling)
                                      : `${formatPaise(cDetails.minSelling)} - ${formatPaise(cDetails.maxSelling)}`}
                                  </div>
                                  {cDetails.maxMrp > cDetails.minSelling ? (
                                    <div className="text-[10px] text-slate-400 line-through">
                                      {formatPaise(cDetails.maxMrp)}
                                    </div>
                                  ) : null}
                                </div>
                              </td>

                              {/* Cost Price for this Color */}
                              {canViewCost ? (
                                <td className="py-2.5 px-4 min-w-[130px] font-mono text-amber-700 font-medium whitespace-nowrap text-xs">
                                  {cDetails.minCost != null ? (
                                    cDetails.minCost === cDetails.maxCost ? (
                                      formatPaise(cDetails.minCost)
                                    ) : (
                                      `${formatPaise(cDetails.minCost)} - ${formatPaise(cDetails.maxCost)}`
                                    )
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                              ) : null}

                              {/* Stock for this Color */}
                              <td className="py-2.5 px-4 min-w-[85px] whitespace-nowrap">
                                <div className="flex items-center gap-1.5 font-mono text-xs">
                                  <span
                                    className={
                                      cDetails.totalStock === 0
                                        ? 'text-rose-600 font-bold'
                                        : cDetails.isLowStock
                                          ? 'text-amber-600 font-bold'
                                          : 'text-slate-700 font-medium'
                                    }
                                  >
                                    {cDetails.totalStock}
                                  </span>
                                  {cDetails.isLowStock && cDetails.totalStock > 0 ? (
                                    <span className="text-[10px] px-1 py-0.2 bg-amber-50 text-amber-700 border border-amber-200 rounded-sm font-semibold">
                                      LOW
                                    </span>
                                  ) : null}
                                  {cDetails.totalStock === 0 ? (
                                    <span className="text-[10px] px-1 py-0.2 bg-rose-50 text-rose-700 border border-rose-200 rounded-sm font-semibold">
                                      OOS
                                    </span>
                                  ) : null}
                                </div>
                              </td>

                              {/* Reselling Status for Color */}
                              <td className="py-2.5 px-4 min-w-[95px] whitespace-nowrap">
                                <span className="text-[10px] text-slate-500 font-medium">
                                  {product.resellingEnabled ? 'Inherited' : 'Disabled'}
                                </span>
                              </td>

                              {/* Color Status Badge */}
                              <td className="py-2.5 px-4 min-w-[85px] whitespace-nowrap">
                                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                  {cDetails.hasActiveVariant ? 'Active' : 'Inactive'}
                                </span>
                              </td>

                              {/* Color Row Action */}
                              <td className="py-2.5 px-4 min-w-[140px] text-right whitespace-nowrap">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Edit Garment in CRM"
                                  onClick={() => navigate(`/catalog/products/${product._id}/edit`)}
                                  className="h-7 px-2 text-[11px] text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                                >
                                  <Edit className="h-3 w-3 mr-1" />
                                  Edit Color
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{' '}
            <span className="font-semibold text-[#001244]">
              {products.length === 0 ? 0 : (page - 1) * limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#001244]">
              {Math.min(page * limit, total)}
            </span>{' '}
            of <span className="font-semibold text-[#001244]">{total}</span> garments
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={limit}
              placeholder={null}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 py-1 px-2.5 text-xs bg-white border border-slate-200 text-slate-700 rounded-md focus:border-[#D4AF37]"
            >
              <option value={10}>10 per page</option>
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
            </Select>

            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Prev
            </Button>

            <span className="font-mono text-xs text-slate-700 px-1 font-semibold">
              {page} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Bulk Import Modal */}
      <BulkImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImportSuccess={() => {
          fetchProducts();
        }}
      />

      {/* Delete Confirmation Modal */}
      {productToDelete ? (
        <Modal
          isOpen={Boolean(productToDelete)}
          onClose={() => setProductToDelete(null)}
          title="Delete Garment"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Are you sure you want to delete{' '}
              <strong className="text-[#001244] font-semibold">"{productToDelete.name}"</strong>?
            </p>
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-md">
              This action will soft-delete the garment and archive all associated variant SKUs from the store.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setProductToDelete(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="bg-rose-600 hover:bg-rose-500 text-white"
              >
                {isDeleting ? 'Deleting...' : 'Delete Garment'}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

export default ProductListPage;
