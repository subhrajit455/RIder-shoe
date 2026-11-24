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
  Sparkles,
  Flame,
  Star,
  Shirt,
  Layers,
  Info,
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
  const [errors, setErrors] = useState({});

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    audience: '',
    category: '',
    subcategory: '',
    brand: 'Younora Atelier',
    fabric: '',
    fit: '',
    pattern: '',
    occasion: '',
    careInstructions: '',
    highlights: '',
    countryOfOrigin: 'India',
    description: '',
    hsnCode: '',
    gstRate: 0,
    sizeChart: '',
    colors: [],
    variants: [],
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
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

  const { data: sizeChartsData } = useQuery({
    queryKey: ['sizeCharts'],
    queryFn: () => catalogService.listSizeCharts({ limit: 100 }),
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
        brand: p.brand || 'Younora Atelier',
        fabric: p.fabric || '',
        fit: p.fit || '',
        pattern: p.pattern || '',
        occasion: p.occasion || '',
        careInstructions: p.careInstructions || '',
        highlights: Array.isArray(p.highlights) ? p.highlights.join('\n') : p.highlights || '',
        countryOfOrigin: p.countryOfOrigin || 'India',
        description: p.description || '',
        hsnCode: p.hsnCode || '',
        gstRate: p.gstPercent ?? p.gstRate ?? 0,
        sizeChart: p.sizeChart?._id || p.sizeChart || '',
        colors: p.colors || [],
        variants: p.variants || [],
        isFeatured: Boolean(p.isFeatured),
        isBestSeller: Boolean(p.isBestSeller),
        isNewArrival: p.isNewArrival !== undefined ? Boolean(p.isNewArrival) : true,
        resellingEnabled: p.resellingEnabled !== false,
        maxResellerMarginPercent: p.maxResellerMarginPercent ?? 40,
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
    if (errors.name) {
      setErrors((prev) => ({ ...prev, name: null }));
    }
  };

  // Step-level and whole-form validation
  const validateStep = (step) => {
    const stepErrors = {};

    if (!step || step === 1) {
      if (!formData.name?.trim()) stepErrors.name = 'Garment title is mandatory';
      if (!formData.slug?.trim()) stepErrors.slug = 'URL slug is mandatory';
      if (!formData.audience) stepErrors.audience = 'Audience selection is mandatory';
      if (!formData.category) stepErrors.category = 'Category selection is mandatory';
      if (!formData.description?.trim()) stepErrors.description = 'Garment description is mandatory';
    }

    if (!step || step === 2) {
      if (!formData.colors || formData.colors.length === 0) {
        stepErrors.colors = 'At least one color option is mandatory';
      } else {
        const missingPhoto = formData.colors.find((c) => !c.images || c.images.length === 0);
        if (missingPhoto) {
          stepErrors.colors = `Color "${missingPhoto.name}" must have at least 1 photo uploaded or attached`;
        }
      }
    }

    if (!step || step === 3) {
      if (!formData.variants || formData.variants.length === 0) {
        stepErrors.variants = 'At least one variant must be configured in matrix';
      } else {
        const missingSku = formData.variants.find((v) => !v.sku || !v.sku.trim());
        const missingMrp = formData.variants.find((v) => !v.mrp || Number(v.mrp) <= 0);
        const missingSell = formData.variants.find((v) => !v.sellingPrice || Number(v.sellingPrice) <= 0);
        const invalidPrice = formData.variants.find((v) => Number(v.sellingPrice) > Number(v.mrp));

        if (missingSku) {
          stepErrors.variants = 'All variants must have a unique SKU code';
        } else if (missingMrp) {
          stepErrors.variants = 'All variants must have an MRP greater than ₹0';
        } else if (missingSell) {
          stepErrors.variants = 'All variants must have a Selling Price greater than ₹0';
        } else if (invalidPrice) {
          stepErrors.variants = 'Selling price cannot exceed MRP for any variant';
        }
      }
    }

    return stepErrors;
  };

  const handleStepClick = (targetStep) => {
    if (targetStep === currentStep) return;
    if (targetStep > currentStep) {
      for (let s = 1; s < targetStep; s++) {
        const stepErrs = validateStep(s);
        if (Object.keys(stepErrs).length > 0) {
          setErrors((prev) => ({ ...prev, ...stepErrs }));
          const firstMsg = Object.values(stepErrs)[0];
          addToast({
            type: 'warning',
            title: 'Mandatory Fields Required',
            message: firstMsg || 'Please complete all required fields before proceeding.',
          });
          setCurrentStep(s);
          return;
        }
      }
    }
    setCurrentStep(targetStep);
  };

  const handleNextStep = () => {
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...stepErrors }));
      const firstMsg = Object.values(stepErrors)[0];
      addToast({
        type: 'warning',
        title: 'Mandatory Fields Missing',
        message: firstMsg || 'Please complete all required fields highlighted in red.',
      });
      return;
    }
    // Clear resolved errors for this step
    setErrors((prev) => {
      const updated = { ...prev };
      if (currentStep === 1) {
        delete updated.name;
        delete updated.slug;
        delete updated.audience;
        delete updated.category;
        delete updated.description;
      } else if (currentStep === 2) {
        delete updated.colors;
      } else if (currentStep === 3) {
        delete updated.variants;
      }
      return updated;
    });
    setCurrentStep((prev) => Math.min(5, prev + 1));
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
      const serverErrors = err.response?.data?.errors;
      const serverMessage =
        Array.isArray(serverErrors) && serverErrors.length > 0
          ? serverErrors.map((e) => `${e.path?.join('.') || 'field'}: ${e.message}`).join(', ')
          : err.response?.data?.message || err.message || 'Could not save product';

      if (Array.isArray(serverErrors)) {
        const fieldErrors = {};
        serverErrors.forEach((e) => {
          const field = e.path?.[0] || 'general';
          fieldErrors[field] = e.message;
        });
        setErrors((prev) => ({ ...prev, ...fieldErrors }));
      }

      addToast({
        type: 'error',
        title: 'Save Failed',
        message: serverMessage,
      });
    },
  });

  const handleSubmit = (finalStatus = 'ACTIVE') => {
    const allErrors = validateStep();
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      // Automatically route user to the first step containing an error
      if (
        allErrors.name ||
        allErrors.slug ||
        allErrors.audience ||
        allErrors.category ||
        allErrors.description
      ) {
        setCurrentStep(1);
      } else if (allErrors.colors) {
        setCurrentStep(2);
      } else if (allErrors.variants) {
        setCurrentStep(3);
      }

      const firstMsg = Object.values(allErrors)[0];
      addToast({
        type: 'error',
        title: 'Missing Mandatory Fields',
        message: firstMsg || 'Please complete all required fields highlighted in red.',
      });
      return;
    }

    // Sanitize color array with hex, batchNo, and color-wise badges
    const sanitizedColors = formData.colors.map((c) => ({
      name: c.name?.trim(),
      hex: c.hex || c.code || '#000000',
      batchNo: c.batchNo ? String(c.batchNo).trim().toUpperCase() : '',
      isFeatured: Boolean(c.isFeatured),
      isNewArrival: c.isNewArrival !== undefined ? Boolean(c.isNewArrival) : true,
      isBestSeller: Boolean(c.isBestSeller),
      images: (c.images || []).map((img, idx) => ({
        url: img.url,
        publicId: img.publicId || img.key || `img-${Date.now()}-${idx}`,
        alt: img.alt || c.name || 'Garment photo',
      })),
    }));

    // Sanitize variant matrix with batchNo, stock (units), and money in paise
    const sanitizedVariants = formData.variants.map((v) => {
      const parentColor = sanitizedColors.find((c) => c.name === (v.color?.name || v.color));
      const colorBatch = parentColor?.batchNo || '';

      return {
        sku: v.sku?.trim().toUpperCase(),
        size: v.size,
        color: {
          name: v.color?.name || v.color,
          hex: v.color?.hex || v.color?.code || parentColor?.hex || '#000000',
        },
        batchNo: v.batchNo ? String(v.batchNo).trim().toUpperCase() : colorBatch,
        stock: Math.max(0, parseInt(v.stock, 10) || 0),
        mrp: Number(v.mrp || 0),
        sellingPrice: Number(v.sellingPrice || 0),
        costPrice: Number(v.costPrice || 0),
        isActive: v.isActive !== false,
      };
    });

    const payload = {
      name: formData.name.trim(),
      slug: formData.slug.trim(),
      audience: formData.audience,
      category: formData.category,
      subcategory: formData.subcategory || null,
      brand: formData.brand?.trim() || 'Younora Atelier',
      fabric: formData.fabric?.trim() || '',
      fit: formData.fit?.trim() || '',
      pattern: formData.pattern?.trim() || '',
      occasion: formData.occasion?.trim() || '',
      careInstructions: formData.careInstructions?.trim() || '',
      countryOfOrigin: formData.countryOfOrigin?.trim() || 'India',
      highlights: formData.highlights
        ? formData.highlights
          .split('\n')
          .map((h) => h.trim())
          .filter(Boolean)
        : [],
      sizeChart: formData.sizeChart || null,
      description: formData.description.trim(),
      hsnCode: formData.hsnCode?.trim() || '',
      gstPercent: Number(formData.gstRate) || 0,
      colors: sanitizedColors,
      variants: sanitizedVariants,
      isFeatured: Boolean(formData.isFeatured),
      isBestSeller: Boolean(formData.isBestSeller),
      isNewArrival: Boolean(formData.isNewArrival),
      resellingEnabled: Boolean(formData.resellingEnabled),
      maxResellerMarginPercent: formData.resellingEnabled ? Number(formData.maxResellerMarginPercent) : null,
      tags: formData.tags ? formData.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      seo: {
        title: formData.seoTitle?.trim() || '',
        description: formData.seoDescription?.trim() || '',
      },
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
  const sizeCharts = Array.isArray(sizeChartsData) ? sizeChartsData : sizeChartsData?.data || [];

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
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
          <h1 className="text-2xl   font-bold text-[#0F172A]">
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
            const hasError =
              (step.id === 1 && (errors.name || errors.slug || errors.audience || errors.category || errors.description)) ||
              (step.id === 2 && errors.colors) ||
              (step.id === 3 && errors.variants);

            return (
              <React.Fragment key={step.id}>
                <button
                  type="button"
                  onClick={() => handleStepClick(step.id)}
                  className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all relative ${hasError
                        ? 'bg-rose-600 text-white ring-2 ring-rose-300'
                        : isPassed
                          ? 'bg-[#0F172A] text-white'
                          : isCurrent
                            ? 'bg-[#D4AF37] text-white shadow-md'
                            : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                  >
                    {isPassed && !hasError ? <Check className="w-3.5 h-3.5" /> : step.id}
                  </div>
                  <span
                    className={`text-xs font-medium transition-colors flex items-center gap-1.5 ${hasError
                        ? 'text-rose-600 font-bold'
                        : isCurrent
                          ? 'text-[#0F172A] font-bold'
                          : isPassed
                            ? 'text-[#475569]'
                            : 'text-[#94A3B8]'
                      }`}
                  >
                    {step.title}
                    {hasError && <span className="w-1.5 h-1.5 rounded-full bg-rose-600 inline-block" />}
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
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] mb-1.5">
                  Garment Title *
                </label>
                <Input
                  placeholder="e.g. Royal Zardozi Silk Bridal Lehenga"
                  value={formData.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  error={errors.name}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] mb-1.5">
                  URL Slug *
                </label>
                <Input
                  placeholder="royal-zardozi-silk-bridal-lehenga"
                  value={formData.slug}
                  onChange={(e) => {
                    setFormData({ ...formData, slug: e.target.value });
                    if (errors.slug) setErrors((prev) => ({ ...prev, slug: null }));
                  }}
                  error={errors.slug}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] mb-1.5">
                  Audience *
                </label>
                <Select
                  value={formData.audience}
                  onChange={(e) => {
                    setFormData({ ...formData, audience: e.target.value });
                    if (errors.audience) setErrors((prev) => ({ ...prev, audience: null }));
                  }}
                  error={errors.audience}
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
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] mb-1.5">
                  Category *
                </label>
                <Select
                  value={formData.category}
                  onChange={(e) => {
                    setFormData({ ...formData, category: e.target.value, subcategory: '' });
                    if (errors.category) setErrors((prev) => ({ ...prev, category: null }));
                  }}
                  error={errors.category}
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
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] mb-1.5">
                  Subcategory
                </label>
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
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] mb-1.5">
                  HSN Code
                </label>
                <Input
                  placeholder="e.g. 6204"
                  value={formData.hsnCode}
                  onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244]">
                    GST Rate (%)
                  </label>
                  <span className="text-[11px] text-[#64748B]">Default: 0%</span>
                </div>
                <div className="space-y-2">
                  <div className="relative">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="0"
                      value={formData.gstRate}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : Math.max(0, Math.min(100, Number(e.target.value)));
                        setFormData({ ...formData, gstRate: val });
                      }}
                      className="font-mono text-sm"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-[#94A3B8] font-bold">%</span>
                  </div>
                  {/* Preset quick select buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {[0, 3, 5, 12, 18, 28].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setFormData({ ...formData, gstRate: rate })}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors border ${Number(formData.gstRate) === rate
                            ? 'bg-[#001244] text-[#D4AF37] border-[#001244]'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        {rate === 0 ? '0% (Exempt)' : `${rate}%`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] mb-1.5">
                  Garment Description *
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe the fabric weave, embroidery craftsmanship, silhouette, and artisanal details..."
                  value={formData.description}
                  onChange={(e) => {
                    setFormData({ ...formData, description: e.target.value });
                    if (errors.description) setErrors((prev) => ({ ...prev, description: null }));
                  }}
                  className={`w-full text-xs p-3 rounded-sm border transition-colors outline-none ${errors.description
                      ? 'border-[#B3261E] focus:border-[#B3261E] focus:ring-1 focus:ring-[#B3261E] bg-rose-50/20'
                      : 'border-slate-300 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]'
                    }`}
                />
                {errors.description && (
                  <p className="text-xs font-medium text-[#B3261E] mt-1">{errors.description}</p>
                )}
              </div>
            </div>

            {/* Garment Craftsmanship & Taxonomy Specifications */}
            <div className="pt-6 border-t border-[#F1F5F9] space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-[#001244] flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-[#D4AF37]" /> Garment Craftsmanship & Technical Details
                </h4>
                <p className="text-xs text-[#64748B]">
                  Artisanal luxury attributes displayed on the storefront product showcase and detail pages.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Brand Atelier</label>
                  <Input
                    placeholder="Younora Atelier"
                    value={formData.brand}
                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Fabric & Material</label>
                  <Input
                    placeholder="e.g. Pure Mulberry Silk 100g, Chanderi Silk"
                    value={formData.fabric}
                    onChange={(e) => setFormData({ ...formData, fabric: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Silhouette & Fit</label>
                  <Input
                    placeholder="e.g. Flared Anarkali Silhouette, Tailored Straight"
                    value={formData.fit}
                    onChange={(e) => setFormData({ ...formData, fit: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Pattern & Weave</label>
                  <Input
                    placeholder="e.g. Handwoven Zari, Zardozi Dabka Work"
                    value={formData.pattern}
                    onChange={(e) => setFormData({ ...formData, pattern: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Occasion</label>
                  <Input
                    placeholder="e.g. Bridal Trousseau, Royal Wedding, Festive Gala"
                    value={formData.occasion}
                    onChange={(e) => setFormData({ ...formData, occasion: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Brand Size Chart</label>
                  <Select
                    value={formData.sizeChart}
                    onChange={(e) => setFormData({ ...formData, sizeChart: e.target.value })}
                  >
                    <option value="">No linked size chart (Standalone)</option>
                    {sizeCharts.map((sc) => (
                      <option key={sc._id} value={sc._id}>
                        {sc.name} ({sc.unit || 'in'})
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Care & Preservation</label>
                  <Input
                    placeholder="e.g. Dry clean only. Preserve in muslin cloth."
                    value={formData.careInstructions}
                    onChange={(e) => setFormData({ ...formData, careInstructions: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Country of Origin</label>
                  <Input
                    placeholder="India"
                    value={formData.countryOfOrigin}
                    onChange={(e) => setFormData({ ...formData, countryOfOrigin: e.target.value })}
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Key Highlights (One per line)
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Pure Banarasi Katan Silk&#10;24K Gold-dipped real zari thread&#10;180+ hours of hand embroidery"
                    value={formData.highlights}
                    onChange={(e) => setFormData({ ...formData, highlights: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-sm border border-slate-300 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] outline-none"
                  />
                </div>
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
            {errors.colors && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-xs font-semibold text-rose-800">
                {errors.colors}
              </div>
            )}
            <ColorMediaManager
              colors={formData.colors}
              errors={errors}
              onChange={(colors) => {
                setFormData({ ...formData, colors });
                if (errors.colors) setErrors((prev) => ({ ...prev, colors: null }));
              }}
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
            {errors.variants && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-xs font-semibold text-rose-800">
                {errors.variants}
              </div>
            )}
            <VariantMatrixEditor
              productSlug={formData.slug}
              colors={formData.colors}
              variants={formData.variants}
              canViewCost={canViewCost}
              errors={errors}
              onChange={(variants) => {
                setFormData({ ...formData, variants });
                if (errors.variants) setErrors((prev) => ({ ...prev, variants: null }));
              }}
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

            {/* Storefront Placement & Merchandising Badges (Option A) */}
            <div className="p-5 border border-[#E2E8F0] rounded-xl bg-white shadow-xs space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D4AF37]" /> Storefront Placement & Merchandising Badges
                </h4>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Control which curated storefront homepage modules and visual badges this luxury garment features in.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                {/* isFeatured */}
                <div
                  onClick={() => setFormData({ ...formData, isFeatured: !formData.isFeatured })}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${formData.isFeatured
                      ? 'bg-amber-50/60 border-amber-300 ring-1 ring-amber-300'
                      : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                      <Star className={`w-4 h-4 ${formData.isFeatured ? 'fill-amber-500 text-amber-500' : ''}`} />
                    </span>
                    <Switch
                      checked={formData.isFeatured}
                      onChange={(checked) => setFormData({ ...formData, isFeatured: checked })}
                    />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#0F172A]">Featured Collection</h5>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Showcase in top hero carousels & curated collections.
                    </p>
                  </div>
                </div>

                {/* isBestSeller */}
                <div
                  onClick={() => setFormData({ ...formData, isBestSeller: !formData.isBestSeller })}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${formData.isBestSeller
                      ? 'bg-rose-50/60 border-rose-300 ring-1 ring-rose-300'
                      : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-1.5 rounded-lg bg-rose-100 text-rose-800">
                      <Flame className={`w-4 h-4 ${formData.isBestSeller ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </span>
                    <Switch
                      checked={formData.isBestSeller}
                      onChange={(checked) => setFormData({ ...formData, isBestSeller: checked })}
                    />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#0F172A]">Best Seller Atelier</h5>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Tag with Best Seller badge & feature in top-selling showcase.
                    </p>
                  </div>
                </div>

                {/* isNewArrival */}
                <div
                  onClick={() => setFormData({ ...formData, isNewArrival: !formData.isNewArrival })}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${formData.isNewArrival
                      ? 'bg-emerald-50/60 border-emerald-300 ring-1 ring-emerald-300'
                      : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                    </span>
                    <Switch
                      checked={formData.isNewArrival}
                      onChange={(checked) => setFormData({ ...formData, isNewArrival: checked })}
                    />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-[#0F172A]">New Artisanal Arrival</h5>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Display in the New Arrivals reel and latest collection tabs.
                    </p>
                  </div>
                </div>
              </div>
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
                <span className="text-[#64748B]">Fabric / Craft:</span>
                <p className="font-semibold text-[#0F172A] mt-0.5">{formData.fabric || 'Pure Handloom Silk'}</p>
              </div>
              <div>
                <span className="text-[#64748B]">GST Rate:</span>
                <p className="font-semibold text-[#0F172A] mt-0.5">{formData.gstRate}%</p>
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
                <span className="text-[#64748B]">Storefront Badges:</span>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {formData.isFeatured && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                      ⭐ Featured
                    </span>
                  )}
                  {formData.isBestSeller && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                      🔥 Best Seller
                    </span>
                  )}
                  {formData.isNewArrival && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      ✨ New Arrival
                    </span>
                  )}
                  {!formData.isFeatured && !formData.isBestSeller && !formData.isNewArrival && (
                    <span className="text-[#94A3B8]">Standard</span>
                  )}
                </div>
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
                        {typeof v.color === 'object' ? v.color?.name || 'Color' : v.color || 'Color'} / {v.size}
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
              onClick={handleNextStep}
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
