import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Switch,
  Badge,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { catalogService } from '../../services/catalog.service';
import { productService } from '../../services/product.service';
import { ColorMediaManager } from '../../components/catalog/ColorMediaManager';
import { VariantMatrixEditor } from '../../components/catalog/VariantMatrixEditor';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Save,
  Tag,
  ShieldCheck,
  Percent,
} from 'lucide-react';

const STEPS = [
  { id: 1, title: 'Basics' },
  { id: 2, title: 'Colors & Media' },
  { id: 3, title: 'Variant Matrix' },
  { id: 4, title: 'Reselling & SEO' },
  { id: 5, title: 'Review & Publish' },
];

export function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const canViewCost = isSuperAdmin || hasPermission('inventory.view-cost');

  const [currentStep, setCurrentStep] = useState(1);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    audience: '',
    category: '',
    subcategory: '',
    description: '',
    hsnCode: '6204',
    gstRate: 12,
    colors: [],
    variants: [],
    resellingEnabled: true,
    maxResellerMarginPercent: 40,
    tags: '',
    seoTitle: '',
    seoDescription: '',
    status: 'ACTIVE',
  });

  // Load Taxonomy
  const { data: audiencesData } = useQuery({
    queryKey: ['audiences'],
    queryFn: () => catalogService.listAudiences({ limit: 100 }),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => catalogService.listCategories({ limit: 100 }),
  });

  const { data: subcategoriesData } = useQuery({
    queryKey: ['subcategories', formData.category],
    queryFn: () =>
      catalogService.listSubcategories({
        category: formData.category || undefined,
        limit: 100,
      }),
  });

  // Load existing product if edit mode
  const { data: existingProductData, isLoading: isLoadingProduct } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productService.getProduct(id),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingProductData?.data) {
      const p = existingProductData.data;
      setFormData({
        name: p.name || '',
        slug: p.slug || '',
        audience: p.audience?._id || p.audience || '',
        category: p.category?._id || p.category || '',
        subcategory: p.subcategory?._id || p.subcategory || '',
        description: p.description || '',
        hsnCode: p.hsnCode || '6204',
        gstRate: p.gstPercent || p.gstRate || 12,
        colors: p.colors || [],
        variants: p.variants || [],
        resellingEnabled: p.resellingEnabled !== false,
        maxResellerMarginPercent: p.maxResellerMarginPercent || 40,
        tags: Array.isArray(p.tags) ? p.tags.join(', ') : '',
        seoTitle: p.seo?.title || '',
        seoDescription: p.seo?.description || '',
        status: p.status || 'ACTIVE',
      });
    }
  }, [existingProductData]);

  // Auto-generate slug from name
  const handleNameChange = (name) => {
    const autoSlug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    setFormData((prev) => ({
      ...prev,
      name,
      slug: isEdit ? prev.slug : autoSlug,
    }));
  };

  // Submit Mutation
  const mutation = useMutation({
    mutationFn: (payload) =>
      isEdit
        ? productService.updateProduct(id, payload)
        : productService.createProduct(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      addToast({
        type: 'success',
        title: isEdit ? 'Product Updated' : 'Product Created',
        message: `${res.data?.name || 'Product'} saved successfully.`,
      });
      navigate('/catalog/products');
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Save Failed',
        message: err.message || 'Could not save product',
      });
    },
  });

  const handleSubmit = (finalStatus = 'ACTIVE') => {
    // Validation pre-flight
    if (!formData.name.trim()) {
      addToast({ type: 'warning', title: 'Missing Title', message: 'Garment name is required.' });
      setCurrentStep(1);
      return;
    }
    if (!formData.audience || !formData.category) {
      addToast({ type: 'warning', title: 'Taxonomy Required', message: 'Please select an audience and category.' });
      setCurrentStep(1);
      return;
    }
    if (formData.colors.length === 0) {
      addToast({ type: 'warning', title: 'Color Required', message: 'At least one color option is required.' });
      setCurrentStep(2);
      return;
    }
    if (formData.variants.length === 0) {
      addToast({ type: 'warning', title: 'Variants Required', message: 'At least one variant must be created.' });
      setCurrentStep(3);
      return;
    }

    const payload = {
      name: formData.name.trim(),
      slug: formData.slug.trim(),
      audience: formData.audience,
      category: formData.category,
      subcategory: formData.subcategory || undefined,
      description: formData.description.trim(),
      hsnCode: formData.hsnCode,
      gstPercent: Number(formData.gstRate),
      colors: formData.colors,
      variants: formData.variants,
      resellingEnabled: Boolean(formData.resellingEnabled),
      maxResellerMarginPercent: Number(formData.maxResellerMarginPercent),
      tags: formData.tags ? formData.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      status: finalStatus,
    };

    mutation.mutate(payload);
  };

  if (isEdit && isLoadingProduct) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  const audiences = Array.isArray(audiencesData) ? audiencesData : audiencesData?.data || [];
  const categories = Array.isArray(categoriesData) ? categoriesData : categoriesData?.data || [];
  const subcategories = Array.isArray(subcategoriesData) ? subcategoriesData : subcategoriesData?.data || [];

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/catalog/products')}
            className="text-[#64748B]"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <h1 className="text-2xl font-serif font-bold text-[#0F172A]">
            {isEdit ? 'Edit Luxury Garment' : 'Create New Luxury Garment'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => handleSubmit('DRAFT')}
            className="flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Save Draft
          </Button>
          <Button
            variant="primary"
            disabled={mutation.isPending}
            isLoading={mutation.isPending}
            onClick={() => handleSubmit('ACTIVE')}
            className="flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Publish Product
          </Button>
        </div>
      </div>

      {/* Stepper Navigation */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between overflow-x-auto">
          {STEPS.map((step, idx) => {
            const isPassed = step.id < currentStep;
            const isCurrent = step.id === currentStep;

            return (
              <React.Fragment key={step.id}>
                <button
                  type="button"
                  onClick={() => setCurrentStep(step.id)}
                  className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                      isPassed
                        ? 'bg-[#0F172A] text-white'
                        : isCurrent
                        ? 'bg-[#D4AF37] text-white shadow-md'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {isPassed ? <Check className="w-3.5 h-3.5" /> : step.id}
                  </div>
                  <span
                    className={`text-xs font-medium transition-colors ${
                      isCurrent
                        ? 'text-[#0F172A] font-bold'
                        : isPassed
                        ? 'text-[#475569]'
                        : 'text-[#94A3B8]'
                    }`}
                  >
                    {step.title}
                  </span>
                </button>
                {idx < STEPS.length - 1 && (
                  <div className="h-[1px] w-8 md:w-16 bg-[#E2E8F0] shrink-0 mx-2" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Step Contents */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 md:p-8 shadow-sm">
        {/* Step 1: Garment Basics */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="border-b border-[#F1F5F9] pb-4">
              <h3 className="text-base font-semibold text-[#0F172A]">Garment Basics</h3>
              <p className="text-xs text-[#64748B]">Core identification, taxonomy, and tax compliance details.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#475569] mb-1.5">Garment Title *</label>
                <Input
                  placeholder="e.g. Royal Zardozi Silk Bridal Lehenga"
                  value={formData.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">URL Slug *</label>
                <Input
                  placeholder="royal-zardozi-silk-bridal-lehenga"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">Audience *</label>
                <Select
                  value={formData.audience}
                  onChange={(e) => setFormData({ ...formData, audience: e.target.value })}
                >
                  <option value="">Select Audience...</option>
                  {audiences.map((aud) => (
                    <option key={aud._id} value={aud._id}>
                      {aud.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">Category *</label>
                <Select
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value, subcategory: '' })
                  }
                >
                  <option value="">Select Category...</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">Subcategory</label>
                <Select
                  value={formData.subcategory}
                  onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                  disabled={!formData.category}
                >
                  <option value="">Select Subcategory...</option>
                  {subcategories.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      {sub.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">HSN Code</label>
                <Input
                  placeholder="6204"
                  value={formData.hsnCode}
                  onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">GST Rate (%)</label>
                <Select
                  value={formData.gstRate}
                  onChange={(e) => setFormData({ ...formData, gstRate: Number(e.target.value) })}
                >
                  <option value={5}>5% (Garments &lt; ₹1,000)</option>
                  <option value={12}>12% (Standard Luxury Garments)</option>
                  <option value={18}>18% (Haute Couture Accessories)</option>
                </Select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#475569] mb-1.5">Garment Description</label>
                <textarea
                  rows={4}
                  placeholder="Describe the fabric weave, embroidery craftsmanship, silhouette, and artisanal details..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full text-xs p-3 rounded-lg border border-[#CBD5E1] focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Colors & Media */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="border-b border-[#F1F5F9] pb-4">
              <h3 className="text-base font-semibold text-[#0F172A]">Color Swatches & Garment Photography</h3>
              <p className="text-xs text-[#64748B]">
                Upload high-resolution editorial photography grouped by color option.
              </p>
            </div>
            <ColorMediaManager
              colors={formData.colors}
              onChange={(colors) => setFormData({ ...formData, colors })}
            />
          </div>
        )}

        {/* Step 3: Variant Matrix */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div className="border-b border-[#F1F5F9] pb-4">
              <h3 className="text-base font-semibold text-[#0F172A]">Variant Matrix & Inventory Economics</h3>
              <p className="text-xs text-[#64748B]">
                Auto-generate size and color permutations. Configure SKUs, MRPs, and buyer selling prices.
              </p>
            </div>
            <VariantMatrixEditor
              productSlug={formData.slug}
              colors={formData.colors}
              variants={formData.variants}
              canViewCost={canViewCost}
              onChange={(variants) => setFormData({ ...formData, variants })}
            />
          </div>
        )}

        {/* Step 4: Reselling Governance & Merchandising */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <div className="border-b border-[#F1F5F9] pb-4">
              <h3 className="text-base font-semibold text-[#0F172A]">Reselling Governance & Merchandising</h3>
              <p className="text-xs text-[#64748B]">
                Control Meesho-style reselling permissions, margin caps, and discovery metadata.
              </p>
            </div>

            <div className="p-5 border border-[#E2E8F0] rounded-xl bg-[#F8FAFC] space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
                  <div>
                    <h4 className="text-sm font-semibold text-[#0F172A]">Allow Customer Reselling</h4>
                    <p className="text-xs text-[#64748B]">
                      When enabled, approved Younora resellers can create markup share links and earn margins.
                    </p>
                  </div>
                </div>
                <Switch
                  checked={formData.resellingEnabled}
                  onChange={(checked) => setFormData({ ...formData, resellingEnabled: checked })}
                />
              </div>

              {formData.resellingEnabled && (
                <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1.5 flex items-center gap-1">
                      <Percent className="w-3.5 h-3.5 text-[#D4AF37]" /> Maximum Reseller Margin Cap (%)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="40"
                      value={formData.maxResellerMarginPercent}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          maxResellerMarginPercent: Number(e.target.value),
                        })
                      }
                    />
                    <p className="text-[11px] text-[#94A3B8] mt-1">
                      Caps reseller markup on this product. Defaults to platform setting (40%).
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#475569] mb-1.5 flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-[#64748B]" /> Garment Tags
                </label>
                <Input
                  placeholder="Bridal, Zardozi, Handwoven, Silk, Wedding, Festive"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                />
                <p className="text-[11px] text-[#94A3B8] mt-1">Comma-separated tags for storefront filtering.</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">SEO Meta Title</label>
                <Input
                  placeholder="Luxury Silk Lehenga | Younora Haute Couture"
                  value={formData.seoTitle}
                  onChange={(e) => setFormData({ ...formData, seoTitle: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">SEO Meta Description</label>
                <Input
                  placeholder="Explore bespoke handcrafted silk bridal lehengas crafted by master artisans."
                  value={formData.seoDescription}
                  onChange={(e) => setFormData({ ...formData, seoDescription: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Review & Publish */}
        {currentStep === 5 && (
          <div className="space-y-6">
            <div className="border-b border-[#F1F5F9] pb-4">
              <h3 className="text-base font-semibold text-[#0F172A]">Pre-Flight Review</h3>
              <p className="text-xs text-[#64748B]">Verify garment details and variant pricing before publishing.</p>
            </div>

            {/* Summary Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs">
              <div>
                <span className="text-[#64748B]">Garment:</span>
                <p className="font-semibold text-[#0F172A] mt-0.5">{formData.name || 'Untitled'}</p>
              </div>
              <div>
                <span className="text-[#64748B]">URL Slug:</span>
                <p className="font-mono text-[#0F172A] mt-0.5">{formData.slug || 'N/A'}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Color Options:</span>
                <p className="font-semibold text-[#0F172A] mt-0.5">{formData.colors.length} Color(s)</p>
              </div>
              <div>
                <span className="text-[#64748B]">Total Variants:</span>
                <p className="font-semibold text-[#0F172A] mt-0.5">{formData.variants.length} SKU(s)</p>
              </div>
              <div>
                <span className="text-[#64748B]">Reselling:</span>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {formData.resellingEnabled ? (
                    <Badge variant="success" size="sm">
                      Allowed (Cap {formData.maxResellerMarginPercent}%)
                    </Badge>
                  ) : (
                    <Badge variant="secondary" size="sm">
                      Disabled
                    </Badge>
                  )}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">GST Rate:</span>
                <p className="font-semibold text-[#0F172A] mt-0.5">{formData.gstRate}%</p>
              </div>
            </div>

            {/* Variants Preview Table */}
            <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Variant</th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">MRP</th>
                    <th className="py-2.5 px-3">Selling Price</th>
                    {canViewCost && <th className="py-2.5 px-3">Cost Price</th>}
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {formData.variants.map((v, i) => (
                    <tr key={i} className="hover:bg-[#F8FAFC]/50">
                      <td className="py-2.5 px-3 font-medium text-[#0F172A]">
                        {v.color?.name || v.color} / {v.size}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#64748B]">{v.sku}</td>
                      <td className="py-2.5 px-3">{formatPaise(v.mrp || 0)}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0F172A]">
                        {formatPaise(v.sellingPrice || 0)}
                      </td>
                      {canViewCost && (
                        <td className="py-2.5 px-3 text-[#64748B]">{formatPaise(v.costPrice || 0)}</td>
                      )}
                      <td className="py-2.5 px-3">
                        <Badge variant={v.isActive !== false ? 'success' : 'secondary'} size="sm">
                          {v.isActive !== false ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Stepper Footer Controls */}
        <div className="flex items-center justify-between pt-6 border-t border-[#E2E8F0] mt-8">
          <Button
            type="button"
            variant="ghost"
            disabled={currentStep === 1}
            onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))}
            className="flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Previous
          </Button>

          {currentStep < 5 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCurrentStep((prev) => Math.min(5, prev + 1))}
              className="flex items-center gap-1.5"
            >
              Next Step <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => handleSubmit('DRAFT')}
              >
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={mutation.isPending}
                isLoading={mutation.isPending}
                onClick={() => handleSubmit('ACTIVE')}
              >
                Publish Garment
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
