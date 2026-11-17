import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Badge,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/product.service';
import {
  ArrowLeft,
  Edit,
  ShoppingBag,
  Layers,
  ExternalLink,
  Tag,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Box,
  Eye,
} from 'lucide-react';
import { PRODUCT_STATUS } from '@younora/shared-constants';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canWrite = isSuperAdmin || hasPermission('products.write');
  const canViewCost = isSuperAdmin || hasPermission('inventory.view-cost');

  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);

  const fetchProduct = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await productService.getProduct(id);
      setProduct(res?.data || res);
    } catch (err) {
      addToast({
        title: 'Failed to load product',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [id, addToast]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-8 w-64 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-96 rounded-xl" />
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center max-w-lg mx-auto my-12 space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-serif font-bold text-[#001244]">Garment Not Found</h2>
        <p className="text-sm text-slate-500">
          The requested product record does not exist or may have been deleted.
        </p>
        <Button
          onClick={() => navigate('/catalog/products')}
          className="bg-[#001244] text-white hover:bg-[#001b5e]"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Return to Products
        </Button>
      </div>
    );
  }

  const rawImages = [
    ...(Array.isArray(product.images) ? product.images : []),
    ...(Array.isArray(product.colors)
      ? product.colors.flatMap((col) => (Array.isArray(col?.images) ? col.images : []))
      : []),
    ...(Array.isArray(product.media?.images) ? product.media.images : []),
    ...(product.primaryImage ? [product.primaryImage] : []),
  ];
  const images = Array.from(
    new Set(
      rawImages
        .map((img) => (typeof img === 'object' ? img?.url : img))
        .filter(Boolean)
    )
  );

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const batches = Array.isArray(product.batches) ? product.batches : [];

  const minSelling = product.priceRange?.minSelling ?? 0;
  const maxSelling = product.priceRange?.maxSelling ?? minSelling;
  const minMrp = product.priceRange?.minMrp ?? 0;

  const totalStock = product.totalStock ?? variants.reduce((sum, v) => sum + (v.stock || 0), 0);
  const isLowStock = totalStock <= 5;

  const getStatusBadge = (status) => {
    switch (status) {
      case PRODUCT_STATUS.ACTIVE:
        return (
          <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold px-2.5 py-0.5">
            Active in Boutique
          </Badge>
        );
      case PRODUCT_STATUS.DRAFT:
        return (
          <Badge className="bg-amber-50 text-amber-800 border-amber-200 font-semibold px-2.5 py-0.5">
            Draft
          </Badge>
        );
      case PRODUCT_STATUS.ARCHIVED:
        return (
          <Badge className="bg-slate-100 text-slate-700 border-slate-300 font-semibold px-2.5 py-0.5">
            Archived
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Navigation & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/catalog/products')}
              className="h-8 px-2.5 text-xs text-slate-600 hover:text-[#001244] border-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1" />
              Products
            </Button>
            <span className="text-slate-300">/</span>
            <span className="font-mono text-xs text-slate-400 truncate max-w-[200px]">
              {product.slug || product._id}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              {product.name}
            </h1>
            {getStatusBadge(product.status)}
            {product.resellingEnabled || product.resell?.eligible ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                Reseller Enabled
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {canWrite ? (
            <Button
              onClick={() => navigate(`/catalog/products/${product._id}/edit`)}
              className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25 h-9 px-4 text-xs"
            >
              <Edit className="h-3.5 w-3.5 mr-1.5" />
              Edit Garment
            </Button>
          ) : null}
        </div>
      </div>

      {/* Highlights / KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Price Card */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Selling Price
          </span>
          <div className="font-mono font-bold text-lg text-[#001244]">
            {minSelling === maxSelling
              ? formatPaise(minSelling)
              : `${formatPaise(minSelling)} - ${formatPaise(maxSelling)}`}
          </div>
          {minMrp > minSelling ? (
            <div className="text-[11px] font-mono text-slate-400 line-through">
              MRP: {formatPaise(minMrp)}
            </div>
          ) : (
            <div className="text-[11px] font-mono text-slate-400">Standard Pricing</div>
          )}
        </div>

        {/* Stock Inventory */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Total Inventory
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-lg text-[#001244]">{totalStock}</span>
            <span className="text-xs text-slate-500">units</span>
          </div>
          {isLowStock ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
              <AlertTriangle className="h-3 w-3" /> Low Stock
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
              <CheckCircle2 className="h-3 w-3" /> In Stock
            </span>
          )}
        </div>

        {/* Variants Count */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Variants Matrix
          </span>
          <div className="font-mono font-bold text-lg text-[#001244]">{variants.length}</div>
          <span className="text-[11px] text-slate-500 block">
            {product.colors?.length || 0} colors &bull; {product.sizes?.length || variants.length} sizes
          </span>
        </div>

        {/* Active Batches */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Active Batches
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-lg text-[#001244]">{batches.length}</span>
            <Layers className="h-4 w-4 text-[#D4AF37]" />
          </div>
          <span className="text-[11px] text-slate-500 block">FIFO Lineage Tracked</span>
        </div>
      </div>

      {/* Main Grid: Gallery & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Image Gallery & Taxonomy (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Gallery Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
            <div className="aspect-[3/4] rounded-lg overflow-hidden bg-slate-50 border border-slate-100 flex items-center justify-center relative">
              {images.length > 0 ? (
                <img
                  src={images[selectedImage] || images[0]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 p-8 text-center">
                  <ShoppingBag className="h-12 w-12 text-slate-300 mb-2 stroke-[1.5]" />
                  <span className="text-xs">No product photos uploaded</span>
                </div>
              )}
            </div>

            {images.length > 1 ? (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`h-16 w-14 rounded-md overflow-hidden border-2 transition-all shrink-0 ${
                      selectedImage === idx
                        ? 'border-[#001244] ring-1 ring-[#001244]'
                        : 'border-slate-200 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Taxonomy & Properties */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3.5">
            <h3 className="font-serif font-bold text-sm text-[#001244] border-b border-slate-100 pb-2">
              Taxonomy & Categorization
            </h3>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Audience / Department</span>
                <span className="font-semibold text-slate-800">
                  {product.audience?.name || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Category</span>
                <span className="font-semibold text-slate-800">
                  {product.category?.name || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Subcategory</span>
                <span className="font-semibold text-slate-800">
                  {product.subcategory?.name || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Brand Atelier</span>
                <span className="font-semibold text-slate-800">
                  {product.brand || 'Younora Atelier'}
                </span>
              </div>
            </div>

            {product.fabric ? (
              <div className="pt-2 border-t border-slate-100">
                <span className="text-slate-400 block text-[11px]">Fabric & Material</span>
                <span className="text-xs text-slate-700 font-medium">{product.fabric}</span>
              </div>
            ) : null}

            {product.hsnCode || product.gstPercent ? (
              <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">HSN Code</span>
                  <span className="font-mono text-slate-700 font-medium">
                    {product.hsnCode || '6204'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">GST Rate</span>
                  <span className="font-mono text-slate-700 font-medium">
                    {product.gstPercent || 12}%
                  </span>
                </div>
              </div>
            ) : null}

            {Array.isArray(product.tags) && product.tags.length > 0 ? (
              <div className="pt-2 border-t border-slate-100">
                <span className="text-slate-400 block text-[11px] mb-1.5">Tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {product.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Column: Description, Variants Matrix & FIFO Batches (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Description Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
            <h3 className="font-serif font-bold text-sm text-[#001244] border-b border-slate-100 pb-2">
              Garment Description & Craftsmanship
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
              {product.description || 'No detailed description provided for this luxury piece.'}
            </p>
          </div>

          {/* Variants Matrix Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-sm text-[#001244]">
                  Variants & Stock Matrix ({variants.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Individual SKUs, colorways, sizes, and pricing per garment variant.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
                  <tr>
                    <th className="py-3 px-4">Variant SKU</th>
                    <th className="py-3 px-4">Size & Color</th>
                    <th className="py-3 px-4 text-center">Stock</th>
                    <th className="py-3 px-4 text-right">Selling Price</th>
                    <th className="py-3 px-4 text-right">MRP</th>
                    {canViewCost ? <th className="py-3 px-4 text-right">Cost Price</th> : null}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {variants.map((v) => {
                    const colorHex = v.color?.hex || v.color?.code || '#000000';
                    const colorName = v.color?.name || 'Default';

                    return (
                      <tr key={v._id || v.sku} className="hover:bg-slate-50/70">
                        {/* SKU with easy selection */}
                        <td className="py-3 px-4 font-mono font-medium text-slate-800">
                          <span className="select-all cursor-text font-mono inline-block px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200" title="SKU (select text)">
                            {v.sku}
                          </span>
                        </td>

                        {/* Color & Size */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 inline-block"
                              style={{ backgroundColor: colorHex }}
                              title={colorName}
                            />
                            <span className="font-semibold text-slate-800">{v.size || 'FREE'}</span>
                            <span className="text-slate-400">&bull;</span>
                            <span className="text-slate-500">{colorName}</span>
                          </div>
                        </td>

                        {/* Stock */}
                        <td className="py-3 px-4 text-center font-mono">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${
                              (v.stock || 0) <= 0
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : (v.stock || 0) <= 5
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {v.stock || 0}
                          </span>
                        </td>

                        {/* Selling Price */}
                        <td className="py-3 px-4 font-mono font-bold text-[#001244] text-right">
                          {formatPaise(v.sellingPrice || 0)}
                        </td>

                        {/* MRP */}
                        <td className="py-3 px-4 font-mono text-slate-500 text-right">
                          {formatPaise(v.mrp || 0)}
                        </td>

                        {/* Cost Price */}
                        {canViewCost ? (
                          <td className="py-3 px-4 font-mono text-slate-500 text-right">
                            {formatPaise(v.costPrice || 0)}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* FIFO Batches Table (Unique Product Identifier & 1-Click Copy) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-serif font-bold text-sm text-[#001244] flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#D4AF37]" />
                  <span>Associated FIFO Batches ({batches.length})</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Every batch number uniquely identifies garment inventory received, available, and reserved.
                </p>
              </div>

              {canWrite ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/inventory/receive?product=${product._id}`)}
                  className="h-8 text-xs border-slate-300 text-slate-700"
                >
                  <Box className="h-3.5 w-3.5 mr-1 text-[#D4AF37]" />
                  Receive Stock
                </Button>
              ) : null}
            </div>

            {batches.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <Layers className="h-8 w-8 text-slate-300 mx-auto" />
                <p>No inventory batches currently on record for this garment.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
                    <tr>
                      <th className="py-3 px-4">Batch Number</th>
                      <th className="py-3 px-4">Received Date</th>
                      <th className="py-3 px-4 text-center">Available</th>
                      <th className="py-3 px-4 text-center">Reserved</th>
                      <th className="py-3 px-4 text-center">Sold</th>
                      {canViewCost ? <th className="py-3 px-4">Supplier</th> : null}
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {batches.map((b) => {
                      const avail = b.items?.reduce((acc, i) => acc + (i.qtyAvailable || 0), 0) ?? b.unitsAvailable ?? 0;
                      const res = b.items?.reduce((acc, i) => acc + (i.qtyReserved || 0), 0) ?? b.unitsReserved ?? 0;
                      const sold = b.items?.reduce((acc, i) => acc + (i.qtySold || 0), 0) ?? b.unitsSold ?? 0;

                      return (
                        <tr key={b._id} className="hover:bg-slate-50/70">
                          {/* Batch No with easy selection */}
                          <td className="py-3 px-4 font-mono font-bold text-[#001244]">
                            <div className="inline-flex items-center px-2 py-0.5 rounded bg-slate-50 border border-slate-200">
                              <span className="select-all cursor-text" title="Batch Number (select text)">
                                {b.batchNo}
                              </span>
                            </div>
                          </td>

                          {/* Received Date */}
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                            {b.receivedOn
                              ? new Date(b.receivedOn).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '—'}
                          </td>

                          {/* Available */}
                          <td className="py-3 px-4 text-center font-mono font-bold text-emerald-700">
                            {avail}
                          </td>

                          {/* Reserved */}
                          <td className="py-3 px-4 text-center font-mono text-amber-700">
                            {res}
                          </td>

                          {/* Sold */}
                          <td className="py-3 px-4 text-center font-mono text-slate-700">
                            {sold}
                          </td>

                          {/* Supplier */}
                          {canViewCost ? (
                            <td className="py-3 px-4 text-slate-600">
                              {b.supplier?.name || '—'}
                            </td>
                          ) : null}

                          {/* Action */}
                          <td className="py-3 px-4 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/inventory/batches/${b._id}`)}
                              className="h-7 px-2 text-xs text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                              title="Inspect FIFO Batch"
                            >
                              <Eye className="h-3 w-3 mr-1" />
                              View
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductDetailPage;
