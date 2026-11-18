import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Switch,
  useToast,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { catalogService } from '../../services/catalog.service';
import {
  Layers,
  FolderTree,
  Tags,
  Ruler,
  Plus,
  Edit,
  Trash2,
  Users,
  Upload,
  Loader2,
  X,
  Image as ImageIcon,
} from 'lucide-react';
import { ATTRIBUTE_TYPE, SIZE_CHART_UNIT } from '@younora/shared-constants';

const TABS = [
  { id: 'audiences', label: 'Audiences', icon: Users },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'subcategories', label: 'Subcategories', icon: Layers },
  { id: 'attributes', label: 'Global Attributes', icon: Tags },
  { id: 'size-charts', label: 'Size Charts', icon: Ruler },
];

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function TaxonomyPage() {
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();
  const canManage = isSuperAdmin || hasPermission('categories.manage');

  const [activeTab, setActiveTab] = useState('audiences');
  const [isLoading, setIsLoading] = useState(true);

  // Data states
  const [audiences, setAudiences] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [attributes, setAttributes] = useState([]);
  const [sizeCharts, setSizeCharts] = useState([]);

  // Filters
  const [categoryAudienceFilter, setCategoryAudienceFilter] = useState('');
  const [subcatCategoryFilter, setSubcatCategoryFilter] = useState('');
  const [attributeTypeFilter, setAttributeTypeFilter] = useState('');

  // Modals
  const [isAudienceModalOpen, setIsAudienceModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isSubcategoryModalOpen, setIsSubcategoryModalOpen] = useState(false);
  const [isAttributeModalOpen, setIsAttributeModalOpen] = useState(false);
  const [isSizeChartModalOpen, setIsSizeChartModalOpen] = useState(false);

  // Editing items (null for create)
  const [editingItem, setEditingItem] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingCategoryImage, setIsUploadingCategoryImage] = useState(false);
  const categoryFileInputRef = useRef(null);

  // Forms
  const [audienceForm, setAudienceForm] = useState({ name: '', slug: '', sortOrder: 0, isActive: true });
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    slug: '',
    audience: '',
    imageUrl: '',
    imagePublicId: '',
    maxResellerMarginPercent: '',
    sortOrder: 0,
    isActive: true,
  });
  const [subcategoryForm, setSubcategoryForm] = useState({
    name: '',
    slug: '',
    category: '',
    sortOrder: 0,
    isActive: true,
  });
  const [attributeForm, setAttributeForm] = useState({
    type: ATTRIBUTE_TYPE.FABRIC,
    name: '',
    value: '',
    sortOrder: 0,
    isActive: true,
  });
  const [sizeChartForm, setSizeChartForm] = useState({
    name: '',
    category: '',
    unit: SIZE_CHART_UNIT.INCH,
    columns: ['Bust', 'Waist', 'Hip', 'Length'],
    rows: [
      { size: 'S', values: { Bust: '34', Waist: '28', Hip: '36', Length: '40' } },
      { size: 'M', values: { Bust: '36', Waist: '30', Hip: '38', Length: '41' } },
      { size: 'L', values: { Bust: '38', Waist: '32', Hip: '40', Length: '42' } },
      { size: 'XL', values: { Bust: '40', Waist: '34', Hip: '42', Length: '43' } },
    ],
  });

  // Load all taxonomies
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [audRes, catRes, subRes, attrRes, scRes] = await Promise.all([
        catalogService.listAudiences({ limit: 100 }),
        catalogService.listCategories({ limit: 100 }),
        catalogService.listSubcategories({ limit: 100 }),
        catalogService.listAttributes({ limit: 100 }),
        catalogService.listSizeCharts({ limit: 100 }),
      ]);
      setAudiences(extractList(audRes));
      setCategories(extractList(catRes));
      setSubcategories(extractList(subRes));
      setAttributes(extractList(attrRes));
      setSizeCharts(extractList(scRes));
    } catch (err) {
      addToast({
        title: 'Failed to load taxonomy data',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Audience Handlers
  const openAudienceModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      setAudienceForm({
        name: item.name || '',
        slug: item.slug || '',
        sortOrder: item.sortOrder || 0,
        isActive: item.isActive !== false,
      });
    } else {
      setAudienceForm({ name: '', slug: '', sortOrder: audiences.length, isActive: true });
    }
    setIsAudienceModalOpen(true);
  };

  const handleSaveAudience = async (e) => {
    e.preventDefault();
    if (!audienceForm.name.trim()) return;
    setIsSaving(true);
    try {
      const payload = {
        name: audienceForm.name.trim(),
        slug: audienceForm.slug.trim() || undefined,
        sortOrder: Number(audienceForm.sortOrder) || 0,
        isActive: audienceForm.isActive,
      };
      if (editingItem) {
        await catalogService.updateAudience(editingItem._id, payload);
        addToast({ title: 'Audience Updated', type: 'success' });
      } else {
        await catalogService.createAudience(payload);
        addToast({ title: 'Audience Created', type: 'success' });
      }
      setIsAudienceModalOpen(false);
      loadData();
    } catch (err) {
      addToast({
        title: 'Save Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Category Handlers
  const openCategoryModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      setCategoryForm({
        name: item.name || '',
        slug: item.slug || '',
        audience: item.audience?._id || item.audience || '',
        imageUrl: item.image?.url || (typeof item.image === 'string' ? item.image : '') || '',
        imagePublicId: item.image?.publicId || '',
        maxResellerMarginPercent: item.maxResellerMarginPercent ?? '',
        sortOrder: item.sortOrder || 0,
        isActive: item.isActive !== false,
      });
    } else {
      setCategoryForm({
        name: '',
        slug: '',
        audience: audiences[0]?._id || '',
        imageUrl: '',
        imagePublicId: '',
        maxResellerMarginPercent: '',
        sortOrder: categories.length,
        isActive: true,
      });
    }
    setIsCategoryModalOpen(true);
  };

  const handleCategoryImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingCategoryImage(true);
    try {
      const res = await catalogService.uploadImage(file);
      const uploadedUrl = res?.data?.url || res?.url;
      const uploadedPublicId =
        res?.data?.publicId || res?.data?.key || res?.publicId || `cat-${Date.now()}`;
      if (!uploadedUrl) {
        throw new Error('Upload did not return a valid image URL.');
      }
      setCategoryForm((prev) => ({
        ...prev,
        imageUrl: uploadedUrl,
        imagePublicId: uploadedPublicId,
      }));
      addToast({
        title: 'Category Photo Uploaded',
        message: 'Category image uploaded to Vais Bucket.',
        type: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Upload Failed',
        message: err?.response?.data?.message || err?.message || 'Could not upload category photo.',
        type: 'error',
      });
    } finally {
      setIsUploadingCategoryImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.name.trim() || !categoryForm.audience) return;
    setIsSaving(true);
    try {
      const cleanImgUrl = (categoryForm.imageUrl || '').trim();
      const payload = {
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim() || undefined,
        audience: categoryForm.audience,
        image: cleanImgUrl
          ? {
              url: cleanImgUrl,
              publicId: categoryForm.imagePublicId || `cat-${Date.now()}`,
            }
          : null,
        maxResellerMarginPercent:
          categoryForm.maxResellerMarginPercent === ''
            ? null
            : Number(categoryForm.maxResellerMarginPercent),
        sortOrder: Number(categoryForm.sortOrder) || 0,
        isActive: categoryForm.isActive,
      };
      if (editingItem) {
        await catalogService.updateCategory(editingItem._id, payload);
        addToast({ title: 'Category Updated', type: 'success' });
      } else {
        await catalogService.createCategory(payload);
        addToast({ title: 'Category Created', type: 'success' });
      }
      setIsCategoryModalOpen(false);
      loadData();
    } catch (err) {
      addToast({
        title: 'Save Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Subcategory Handlers
  const openSubcategoryModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      setSubcategoryForm({
        name: item.name || '',
        slug: item.slug || '',
        category: item.category?._id || item.category || '',
        sortOrder: item.sortOrder || 0,
        isActive: item.isActive !== false,
      });
    } else {
      setSubcategoryForm({
        name: '',
        slug: '',
        category: categories[0]?._id || '',
        sortOrder: subcategories.length,
        isActive: true,
      });
    }
    setIsSubcategoryModalOpen(true);
  };

  const handleSaveSubcategory = async (e) => {
    e.preventDefault();
    if (!subcategoryForm.name.trim() || !subcategoryForm.category) return;
    setIsSaving(true);
    try {
      const payload = {
        name: subcategoryForm.name.trim(),
        slug: subcategoryForm.slug.trim() || undefined,
        category: subcategoryForm.category,
        sortOrder: Number(subcategoryForm.sortOrder) || 0,
        isActive: subcategoryForm.isActive,
      };
      if (editingItem) {
        await catalogService.updateSubcategory(editingItem._id, payload);
        addToast({ title: 'Subcategory Updated', type: 'success' });
      } else {
        await catalogService.createSubcategory(payload);
        addToast({ title: 'Subcategory Created', type: 'success' });
      }
      setIsSubcategoryModalOpen(false);
      loadData();
    } catch (err) {
      addToast({
        title: 'Save Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Attribute Handlers
  const openAttributeModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      setAttributeForm({
        type: item.type || ATTRIBUTE_TYPE.FABRIC,
        name: item.name || '',
        value: item.value || '',
        sortOrder: item.sortOrder || 0,
        isActive: item.isActive !== false,
      });
    } else {
      setAttributeForm({
        type: attributeTypeFilter || ATTRIBUTE_TYPE.FABRIC,
        name: '',
        value: '',
        sortOrder: attributes.length,
        isActive: true,
      });
    }
    setIsAttributeModalOpen(true);
  };

  const handleSaveAttribute = async (e) => {
    e.preventDefault();
    if (!attributeForm.name.trim() || !attributeForm.type) return;
    setIsSaving(true);
    try {
      const payload = {
        type: attributeForm.type,
        name: attributeForm.name.trim(),
        value: attributeForm.value.trim(),
        sortOrder: Number(attributeForm.sortOrder) || 0,
        isActive: attributeForm.isActive,
      };
      if (editingItem) {
        await catalogService.updateAttribute(editingItem._id, payload);
        addToast({ title: 'Attribute Updated', type: 'success' });
      } else {
        await catalogService.createAttribute(payload);
        addToast({ title: 'Attribute Created', type: 'success' });
      }
      setIsAttributeModalOpen(false);
      loadData();
    } catch (err) {
      addToast({
        title: 'Save Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Size Chart Handlers
  const openSizeChartModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      setSizeChartForm({
        name: item.name || '',
        category: item.category?._id || item.category || '',
        unit: item.unit || SIZE_CHART_UNIT.INCH,
        columns: item.columns || ['Bust', 'Waist', 'Hip', 'Length'],
        rows: item.rows?.map((r) => ({
          size: r.size,
          values: r.values instanceof Map ? Object.fromEntries(r.values) : r.values || {},
        })) || [],
      });
    } else {
      setSizeChartForm({
        name: '',
        category: '',
        unit: SIZE_CHART_UNIT.INCH,
        columns: ['Bust', 'Waist', 'Hip', 'Length'],
        rows: [
          { size: 'S', values: { Bust: '34', Waist: '28', Hip: '36', Length: '40' } },
          { size: 'M', values: { Bust: '36', Waist: '30', Hip: '38', Length: '41' } },
          { size: 'L', values: { Bust: '38', Waist: '32', Hip: '40', Length: '42' } },
          { size: 'XL', values: { Bust: '40', Waist: '34', Hip: '42', Length: '43' } },
        ],
      });
    }
    setIsSizeChartModalOpen(true);
  };

  const handleSaveSizeChart = async (e) => {
    e.preventDefault();
    if (!sizeChartForm.name.trim() || sizeChartForm.columns.length === 0) return;
    setIsSaving(true);
    try {
      const payload = {
        name: sizeChartForm.name.trim(),
        category: sizeChartForm.category || null,
        unit: sizeChartForm.unit,
        columns: sizeChartForm.columns,
        rows: sizeChartForm.rows.map((r) => ({
          size: r.size,
          values: r.values,
        })),
      };
      if (editingItem) {
        await catalogService.updateSizeChart(editingItem._id, payload);
        addToast({ title: 'Size Chart Updated', type: 'success' });
      } else {
        await catalogService.createSizeChart(payload);
        addToast({ title: 'Size Chart Created', type: 'success' });
      }
      setIsSizeChartModalOpen(false);
      loadData();
    } catch (err) {
      addToast({
        title: 'Save Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Handlers
  const handleDeleteConfirm = async () => {
    if (!deleteConfirm) return;
    const { type, item } = deleteConfirm;
    setIsSaving(true);
    try {
      if (type === 'audience') await catalogService.deleteAudience(item._id);
      if (type === 'category') await catalogService.deleteCategory(item._id);
      if (type === 'subcategory') await catalogService.deleteSubcategory(item._id);
      if (type === 'attribute') await catalogService.deleteAttribute(item._id);
      if (type === 'sizeChart') await catalogService.deleteSizeChart(item._id);

      addToast({ title: `${type.toUpperCase()} removed successfully`, type: 'success' });
      setDeleteConfirm(null);
      loadData();
    } catch (err) {
      addToast({
        title: 'Delete Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Taxonomy & Size Specs
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              Classification & Fit
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Organize audience hierarchies, garment classifications, global attributes, and garment measurement charts.
          </p>
        </div>

        {canManage ? (
          <div>
            {activeTab === 'audiences' && (
              <Button
                size="sm"
                onClick={() => openAudienceModal()}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Audience
              </Button>
            )}
            {activeTab === 'categories' && (
              <Button
                size="sm"
                onClick={() => openCategoryModal()}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Category
              </Button>
            )}
            {activeTab === 'subcategories' && (
              <Button
                size="sm"
                onClick={() => openSubcategoryModal()}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Subcategory
              </Button>
            )}
            {activeTab === 'attributes' && (
              <Button
                size="sm"
                onClick={() => openAttributeModal()}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Attribute
              </Button>
            )}
            {activeTab === 'size-charts' && (
              <Button
                size="sm"
                onClick={() => openSizeChartModal()}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Size Chart
              </Button>
            )}
          </div>
        ) : null}
      </div>

      {/* Tabs Bar */}
      <div className="flex border-b border-slate-200 gap-1 overflow-x-auto bg-slate-50/70 p-1.5 rounded-xl border">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-white text-[#001244] shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? 'text-[#D4AF37]' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isActive ? 'bg-[#D4AF37]/15 text-[#B27D31] font-bold' : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {tab.id === 'audiences' && audiences.length}
                {tab.id === 'categories' && categories.length}
                {tab.id === 'subcategories' && subcategories.length}
                {tab.id === 'attributes' && attributes.length}
                {tab.id === 'size-charts' && sizeCharts.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT: Audiences */}
      {activeTab === 'audiences' && (
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600 font-semibold text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Sort Order</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    Loading audiences...
                  </td>
                </tr>
              ) : audiences.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    No audiences configured yet.
                  </td>
                </tr>
              ) : (
                audiences.map((aud) => (
                  <tr key={aud._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#001244]">{aud.name}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">/{aud.slug}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">{aud.sortOrder}</td>
                    <td className="py-3.5 px-4">
                      {aud.isActive !== false ? (
                        <Badge variant="success" className="text-[10px]">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-slate-500">
                          Disabled
                        </Badge>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {canManage ? (
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openAudienceModal(aud)}
                            className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteConfirm({ type: 'audience', item: aud })}
                            className="h-8 w-8 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB CONTENT: Categories */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Select
              value={categoryAudienceFilter}
              placeholder={null}
              onChange={(e) => setCategoryAudienceFilter(e.target.value)}
              className="max-w-xs bg-white border-slate-200 text-[#001244] text-xs focus:border-[#D4AF37]"
            >
              <option value="">All Audiences</option>
              {audiences.map((aud) => (
                <option key={aud._id} value={aud._id}>
                  {aud.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600 font-semibold text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4">Category Name</th>
                  <th className="py-3 px-4">Audience</th>
                  <th className="py-3 px-4">Reseller Margin Cap</th>
                  <th className="py-3 px-4">Sort Order</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories
                  .filter((cat) =>
                    categoryAudienceFilter
                      ? (cat.audience?._id || cat.audience) === categoryAudienceFilter
                      : true
                  )
                  .map((cat) => (
                    <tr key={cat._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {cat.image?.url || (typeof cat.image === 'string' && cat.image) ? (
                            <img
                              src={cat.image?.url || cat.image}
                              alt={cat.name}
                              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <span className="font-semibold text-[#001244] block">{cat.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono block">
                              /{cat.slug}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-[#B27D31] font-semibold uppercase text-[10px] tracking-wider">
                          {cat.audience?.name || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {cat.maxResellerMarginPercent != null ? (
                          <Badge variant="outline" className="text-slate-700 border-slate-300">
                            {cat.maxResellerMarginPercent}%
                          </Badge>
                        ) : (
                          <span className="text-slate-400">Uncapped</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{cat.sortOrder}</td>
                      <td className="py-3.5 px-4">
                        {cat.isActive !== false ? (
                          <Badge variant="success" className="text-[10px]">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-slate-500">
                            Disabled
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {canManage ? (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openCategoryModal(cat)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteConfirm({ type: 'category', item: cat })}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB CONTENT: Subcategories */}
      {activeTab === 'subcategories' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Select
              value={subcatCategoryFilter}
              placeholder={null}
              onChange={(e) => setSubcatCategoryFilter(e.target.value)}
              className="max-w-xs bg-white border-slate-200 text-[#001244] text-xs focus:border-[#D4AF37]"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name} ({cat.audience?.name || '—'})
                </option>
              ))}
            </Select>
          </div>

          <div className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600 font-semibold text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4">Subcategory</th>
                  <th className="py-3 px-4">Parent Category</th>
                  <th className="py-3 px-4">Sort Order</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subcategories
                  .filter((sub) =>
                    subcatCategoryFilter
                      ? (sub.category?._id || sub.category) === subcatCategoryFilter
                      : true
                  )
                  .map((sub) => (
                    <tr key={sub._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-[#001244] block">{sub.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          /{sub.slug}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-slate-800 font-medium">{sub.category?.name || '—'}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{sub.sortOrder}</td>
                      <td className="py-3.5 px-4">
                        {sub.isActive !== false ? (
                          <Badge variant="success" className="text-[10px]">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-slate-500">
                            Disabled
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {canManage ? (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openSubcategoryModal(sub)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteConfirm({ type: 'subcategory', item: sub })}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB CONTENT: Global Attributes */}
      {activeTab === 'attributes' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Select
              value={attributeTypeFilter}
              placeholder={null}
              onChange={(e) => setAttributeTypeFilter(e.target.value)}
              className="max-w-xs bg-white border-slate-200 text-[#001244] text-xs focus:border-[#D4AF37]"
            >
              <option value="">All Attribute Types</option>
              {Object.values(ATTRIBUTE_TYPE).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>

          <div className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600 font-semibold text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Attribute Name</th>
                  <th className="py-3 px-4">Value / Spec</th>
                  <th className="py-3 px-4">Sort Order</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attributes
                  .filter((attr) => (attributeTypeFilter ? attr.type === attributeTypeFilter : true))
                  .map((attr) => (
                    <tr key={attr._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
                          {attr.type}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#001244]">{attr.name}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-600">{attr.value || '—'}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-400">{attr.sortOrder}</td>
                      <td className="py-3.5 px-4">
                        {attr.isActive !== false ? (
                          <Badge variant="success" className="text-[10px]">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-slate-500">
                            Disabled
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {canManage ? (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openAttributeModal(attr)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteConfirm({ type: 'attribute', item: attr })}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB CONTENT: Size Charts */}
      {activeTab === 'size-charts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sizeCharts.map((sc) => (
            <div
              key={sc._id}
              className="p-5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-serif font-bold text-[#001244] text-base">{sc.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
                      Unit: {sc.unit}
                    </span>
                    {sc.category ? (
                      <span className="text-[11px] text-slate-500">
                        Category: {sc.category?.name || 'Assigned'}
                      </span>
                    ) : null}
                  </div>
                </div>

                {canManage ? (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openSizeChartModal(sc)}
                      className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteConfirm({ type: 'sizeChart', item: sc })}
                      className="h-8 w-8 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : null}
              </div>

              {/* Measurement Mini-Grid */}
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse font-mono">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2 px-3 font-semibold">Size</th>
                      {sc.columns.map((c) => (
                        <th key={c} className="py-2 px-3 font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {sc.rows.map((r, idx) => {
                      const vals = r.values instanceof Map ? Object.fromEntries(r.values) : r.values || {};
                      return (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3 font-bold text-[#001244]">{r.size}</td>
                          {sc.columns.map((col) => (
                            <td key={col} className="py-2 px-3">
                              {vals[col] || '—'}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODALS */}

      {/* Audience Modal */}
      {isAudienceModalOpen && (
        <Modal
          isOpen={isAudienceModalOpen}
          onClose={() => setIsAudienceModalOpen(false)}
          title={editingItem ? 'Edit Audience' : 'New Audience'}
        >
          <form onSubmit={handleSaveAudience} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Audience Name *
              </label>
              <Input
                value={audienceForm.name}
                onChange={(e) => setAudienceForm({ ...audienceForm, name: e.target.value })}
                placeholder="e.g. Women, Men, Kids"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Slug (Optional)
              </label>
              <Input
                value={audienceForm.slug}
                onChange={(e) => setAudienceForm({ ...audienceForm, slug: e.target.value })}
                placeholder="Auto-generated if empty"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sort Order
                </label>
                <Input
                  type="number"
                  value={audienceForm.sortOrder}
                  onChange={(e) => setAudienceForm({ ...audienceForm, sortOrder: e.target.value })}
                />
              </div>
              <div className="flex flex-col justify-end pb-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-medium">
                  <Switch
                    checked={audienceForm.isActive}
                    onChange={(checked) => setAudienceForm({ ...audienceForm, isActive: checked })}
                  />
                  <span>Active</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAudienceModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                {isSaving ? 'Saving...' : 'Save Audience'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Category Modal */}
      {isCategoryModalOpen && (
        <Modal
          isOpen={isCategoryModalOpen}
          onClose={() => setIsCategoryModalOpen(false)}
          title={editingItem ? 'Edit Category' : 'New Category'}
        >
          <form onSubmit={handleSaveCategory} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Audience Hierarchy *
              </label>
              <Select
                value={categoryForm.audience}
                onChange={(e) => setCategoryForm({ ...categoryForm, audience: e.target.value })}
                required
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category Name *
              </label>
              <Input
                value={categoryForm.name}
                onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                placeholder="e.g. Sarees, Lehengas, Kurtas"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Slug (Optional)
              </label>
              <Input
                value={categoryForm.slug}
                onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })}
                placeholder="Auto-generated if empty"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  Category Photo (Vais Bucket)
                </label>
                <input
                  ref={categoryFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCategoryImageUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isUploadingCategoryImage}
                  onClick={() => categoryFileInputRef.current?.click()}
                  className="h-7 px-2.5 text-xs flex items-center gap-1.5"
                >
                  {isUploadingCategoryImage ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>{categoryForm.imageUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                    </>
                  )}
                </Button>
              </div>
              {categoryForm.imageUrl ? (
                <div className="relative rounded-lg border border-slate-200 overflow-hidden bg-slate-50 h-28">
                  <img
                    src={categoryForm.imageUrl}
                    alt={categoryForm.name || 'Category preview'}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCategoryForm({ ...categoryForm, imageUrl: '', imagePublicId: '' })
                    }
                    className="absolute top-2 right-2 p-1 rounded-md bg-white/90 text-rose-600 hover:bg-white shadow-xs"
                    title="Remove Photo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => !isUploadingCategoryImage && categoryFileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 hover:border-[#D4AF37] rounded-lg p-3 text-center cursor-pointer transition-colors bg-slate-50/50"
                >
                  <Upload className="w-5 h-5 mx-auto text-slate-400 mb-1" />
                  <p className="text-xs font-medium text-slate-700">
                    Click to upload category photo to Vais Bucket
                  </p>
                </div>
              )}
              <Input
                value={categoryForm.imageUrl}
                onChange={(e) =>
                  setCategoryForm({ ...categoryForm, imageUrl: e.target.value })
                }
                placeholder="Or paste image URL..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reseller Margin Cap (%)
                </label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={categoryForm.maxResellerMarginPercent}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, maxResellerMarginPercent: e.target.value })
                  }
                  placeholder="e.g. 25"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sort Order
                </label>
                <Input
                  type="number"
                  value={categoryForm.sortOrder}
                  onChange={(e) => setCategoryForm({ ...categoryForm, sortOrder: e.target.value })}
                />
              </div>
            </div>
            <div className="pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-medium">
                <Switch
                  checked={categoryForm.isActive}
                  onChange={(checked) => setCategoryForm({ ...categoryForm, isActive: checked })}
                />
                <span>Active</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCategoryModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                {isSaving ? 'Saving...' : 'Save Category'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Subcategory Modal */}
      {isSubcategoryModalOpen && (
        <Modal
          isOpen={isSubcategoryModalOpen}
          onClose={() => setIsSubcategoryModalOpen(false)}
          title={editingItem ? 'Edit Subcategory' : 'New Subcategory'}
        >
          <form onSubmit={handleSaveSubcategory} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Parent Category *
              </label>
              <Select
                value={subcategoryForm.category}
                onChange={(e) =>
                  setSubcategoryForm({ ...subcategoryForm, category: e.target.value })
                }
                required
              >
                <option value="">Select Category...</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name} ({cat.audience?.name || '—'})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subcategory Name *
              </label>
              <Input
                value={subcategoryForm.name}
                onChange={(e) => setSubcategoryForm({ ...subcategoryForm, name: e.target.value })}
                placeholder="e.g. Bridal Lehengas, Banarasi Sarees"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Slug (Optional)
              </label>
              <Input
                value={subcategoryForm.slug}
                onChange={(e) => setSubcategoryForm({ ...subcategoryForm, slug: e.target.value })}
                placeholder="Auto-generated if empty"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sort Order
                </label>
                <Input
                  type="number"
                  value={subcategoryForm.sortOrder}
                  onChange={(e) =>
                    setSubcategoryForm({ ...subcategoryForm, sortOrder: e.target.value })
                  }
                />
              </div>
              <div className="flex flex-col justify-end pb-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-medium">
                  <Switch
                    checked={subcategoryForm.isActive}
                    onChange={(checked) =>
                      setSubcategoryForm({ ...subcategoryForm, isActive: checked })
                    }
                  />
                  <span>Active</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsSubcategoryModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                {isSaving ? 'Saving...' : 'Save Subcategory'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Attribute Modal */}
      {isAttributeModalOpen && (
        <Modal
          isOpen={isAttributeModalOpen}
          onClose={() => setIsAttributeModalOpen(false)}
          title={editingItem ? 'Edit Attribute' : 'New Attribute'}
        >
          <form onSubmit={handleSaveAttribute} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Attribute Type *
              </label>
              <Select
                value={attributeForm.type}
                onChange={(e) => setAttributeForm({ ...attributeForm, type: e.target.value })}
                required
              >
                {Object.values(ATTRIBUTE_TYPE).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Attribute Name *
              </label>
              <Input
                value={attributeForm.name}
                onChange={(e) => setAttributeForm({ ...attributeForm, name: e.target.value })}
                placeholder="e.g. Pure Silk, Festive, Anarkali"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Value / Spec
              </label>
              <Input
                value={attributeForm.value}
                onChange={(e) => setAttributeForm({ ...attributeForm, value: e.target.value })}
                placeholder="Optional detailed description or value"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sort Order
                </label>
                <Input
                  type="number"
                  value={attributeForm.sortOrder}
                  onChange={(e) => setAttributeForm({ ...attributeForm, sortOrder: e.target.value })}
                />
              </div>
              <div className="flex flex-col justify-end pb-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-medium">
                  <Switch
                    checked={attributeForm.isActive}
                    onChange={(checked) =>
                      setAttributeForm({ ...attributeForm, isActive: checked })
                    }
                  />
                  <span>Active</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAttributeModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                {isSaving ? 'Saving...' : 'Save Attribute'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Size Chart Modal */}
      {isSizeChartModalOpen && (
        <Modal
          isOpen={isSizeChartModalOpen}
          onClose={() => setIsSizeChartModalOpen(false)}
          title={editingItem ? 'Edit Size Chart' : 'New Size Chart'}
          className="max-w-2xl"
        >
          <form onSubmit={handleSaveSizeChart} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Chart Name *
                </label>
                <Input
                  value={sizeChartForm.name}
                  onChange={(e) => setSizeChartForm({ ...sizeChartForm, name: e.target.value })}
                  placeholder="e.g. Standard Lehenga Sizing"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit of Measurement *
                </label>
                <Select
                  value={sizeChartForm.unit}
                  onChange={(e) => setSizeChartForm({ ...sizeChartForm, unit: e.target.value })}
                >
                  <option value={SIZE_CHART_UNIT.INCH}>Inches (INCH)</option>
                  <option value={SIZE_CHART_UNIT.CM}>Centimeters (CM)</option>
                </Select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Associated Category (Optional)
              </label>
              <Select
                value={sizeChartForm.category}
                onChange={(e) => setSizeChartForm({ ...sizeChartForm, category: e.target.value })}
              >
                <option value="">Global / Unassigned</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name} ({cat.audience?.name || '—'})
                  </option>
                ))}
              </Select>
            </div>

            {/* Measurement Grid Preview / Editor */}
            <div className="space-y-2 pt-2">
              <label className="block text-xs font-semibold text-slate-700">
                Measurement Specifications
              </label>
              <div className="border border-slate-200 rounded-lg overflow-x-auto p-2 bg-slate-50/60">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-1.5 px-2">Size</th>
                      {sizeChartForm.columns.map((col) => (
                        <th key={col} className="py-1.5 px-2">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sizeChartForm.rows.map((row, rIdx) => (
                      <tr key={row.size}>
                        <td className="py-1.5 px-2 font-bold text-[#001244]">{row.size}</td>
                        {sizeChartForm.columns.map((col) => (
                          <td key={col} className="py-1 px-1">
                            <input
                              type="text"
                              value={row.values[col] || ''}
                              onChange={(e) => {
                                const newRows = [...sizeChartForm.rows];
                                newRows[rIdx] = {
                                  ...newRows[rIdx],
                                  values: { ...newRows[rIdx].values, [col]: e.target.value },
                                };
                                setSizeChartForm({ ...sizeChartForm, rows: newRows });
                              }}
                              className="w-16 h-7 bg-white border border-slate-300 text-slate-800 rounded-xs px-2 text-xs focus:border-[#D4AF37] focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsSizeChartModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
              >
                {isSaving ? 'Saving...' : 'Save Size Chart'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <Modal
          isOpen={Boolean(deleteConfirm)}
          onClose={() => setDeleteConfirm(null)}
          title={`Delete ${deleteConfirm.type}`}
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Are you sure you want to remove{' '}
              <strong className="text-[#001244] font-semibold">"{deleteConfirm.item?.name}"</strong>?
            </p>
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-md">
              This action cannot be undone. Associated items may lose this classification.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteConfirm(null)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleDeleteConfirm}
                disabled={isSaving}
                className="bg-rose-600 hover:bg-rose-500 text-white"
              >
                {isSaving ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default TaxonomyPage;
