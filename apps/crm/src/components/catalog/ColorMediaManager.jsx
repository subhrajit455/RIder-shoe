import React, { useState } from 'react';
import { Button, Input, useToast } from '@younora/shared-ui';
import { catalogService } from '../../services/catalog.service';
import { Plus, Trash2, ImagePlus, Star, Loader2, Link2, ExternalLink, X } from 'lucide-react';

export function ColorMediaManager({ colors = [], onChange, errors = {} }) {
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#B8860B');
  const [newColorBatch, setNewColorBatch] = useState('');
  const [uploadingColorIdx, setUploadingColorIdx] = useState(null);
  const [activeUrlInputColorIdx, setActiveUrlInputColorIdx] = useState(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageAltInput, setImageAltInput] = useState('');
  const { addToast } = useToast();

  const generateAutoBatch = () => {
    const year = new Date().getFullYear();
    const rand = Math.floor(100 + Math.random() * 900);
    return `YN-${year}-B${rand}`;
  };

  const handleAddColor = () => {
    if (!newColorName.trim()) {
      addToast({ type: 'warning', title: 'Color Name Required', message: 'Please enter a color name (e.g. Royal Ruby)' });
      return;
    }
    const batchNumber = newColorBatch.trim() ? newColorBatch.trim().toUpperCase() : '';
    const updated = [
      ...colors,
      {
        name: newColorName.trim(),
        code: newColorHex,
        hex: newColorHex,
        batchNo: batchNumber,
        isNewArrival: true,
        isBestSeller: false,
        isFeatured: false,
        images: [],
      },
    ];
    onChange(updated);
    setNewColorName('');
    setNewColorHex('#B8860B');
    setNewColorBatch('');
  };

  const handleToggleColorBadge = (colorIndex, badgeKey) => {
    const updated = [...colors];
    updated[colorIndex] = {
      ...updated[colorIndex],
      [badgeKey]: !updated[colorIndex][badgeKey],
    };
    onChange(updated);
  };

  const handleAddImageByUrl = (colorIndex) => {
    const url = imageUrlInput.trim();
    let isValidHttpUrl = false;
    if (url) {
      try {
        const parsed = new window.URL(url);
        isValidHttpUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        isValidHttpUrl = false;
      }
    }
    if (!isValidHttpUrl) {
      addToast({ type: 'warning', title: 'Invalid Image URL', message: 'Please enter a valid http:// or https:// image URL' });
      return;
    }

    const newImage = {
      url,
      publicId: `img-ref-${Date.now()}`,
      alt: imageAltInput.trim() || `${colors[colorIndex].name} reference image`,
    };

    const updated = [...colors];
    updated[colorIndex].images = [...(updated[colorIndex].images || []), newImage];
    onChange(updated);
    setImageUrlInput('');
    setImageAltInput('');
    setActiveUrlInputColorIdx(null);
    addToast({
      type: 'success',
      title: 'Image Reference Added',
      message: `Image added to ${colors[colorIndex].name}`,
    });
  };

  const handleUpdateColorBatch = (index, batchNo) => {
    const updated = [...colors];
    updated[index] = {
      ...updated[index],
      batchNo: batchNo.toUpperCase(),
    };
    onChange(updated);
  };

  const handleRemoveColor = (index) => {
    const updated = colors.filter((_, idx) => idx !== index);
    onChange(updated);
  };

  const handleImageUpload = async (colorIndex, event) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploadingColorIdx(colorIndex);
    try {
      const uploadedImages = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await catalogService.uploadImage(file);
        if (res.data?.url) {
          uploadedImages.push({
            url: res.data.url,
            publicId: res.data.publicId || res.data.key || `img-${Date.now()}-${i}`,
            alt: `${colors[colorIndex].name} view ${i + 1}`,
          });
        }
      }

      const updated = [...colors];
      updated[colorIndex].images = [...(updated[colorIndex].images || []), ...uploadedImages];
      onChange(updated);

      addToast({
        type: 'success',
        title: 'Images Uploaded',
        message: `Added ${uploadedImages.length} image(s) to ${colors[colorIndex].name}`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Upload Failed',
        message: err.message || 'Could not upload garment media',
      });
    } finally {
      setUploadingColorIdx(null);
      event.target.value = '';
    }
  };

  const handleRemoveImage = (colorIndex, imageIndex) => {
    const updated = [...colors];
    updated[colorIndex].images = updated[colorIndex].images.filter((_, idx) => idx !== imageIndex);
    onChange(updated);
  };

  const handleSetPrimaryImage = (colorIndex, imageIndex) => {
    const updated = [...colors];
    const targetImage = updated[colorIndex].images[imageIndex];
    // Move to front of array
    updated[colorIndex].images = [
      targetImage,
      ...updated[colorIndex].images.filter((_, idx) => idx !== imageIndex),
    ];
    onChange(updated);
  };

  return (
    <div className="space-y-6">
      {/* Add New Color Section */}
      <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">Color Name *</label>
          <Input
            placeholder="e.g. Crimson Silk, Ivory Gold"
            value={newColorName}
            onChange={(e) => setNewColorName(e.target.value)}
          />
        </div>

        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">Batch Number for Color</label>
          <div className="flex items-center gap-1.5">
            <Input
              placeholder="e.g. YN-2026-B101"
              value={newColorBatch}
              onChange={(e) => setNewColorBatch(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setNewColorBatch(generateAutoBatch())}
              className="shrink-0 text-xs"
              title="Auto-generate batch code"
            >
              Auto
            </Button>
          </div>
        </div>

        <div className="w-28">
          <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">Swatch Hex</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={newColorHex}
              onChange={(e) => setNewColorHex(e.target.value)}
              className="w-9 h-9 rounded-lg border border-[#CBD5E1] cursor-pointer p-0.5 bg-white"
            />
            <span className="text-xs font-mono text-[#64748B] uppercase">{newColorHex}</span>
          </div>
        </div>

        <Button variant="secondary" onClick={handleAddColor} className="flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Color Option
        </Button>
      </div>

      {/* List of Colors and Image Galleries */}
      {colors.length === 0 ? (
        <div className={`text-center py-8 border border-dashed rounded-xl ${errors.colors ? 'border-rose-400 bg-rose-50/20' : 'border-[#CBD5E1]'}`}>
          <p className="text-sm font-medium text-[#64748B]">No color options created yet.</p>
          <p className="text-xs text-[#94A3B8] mt-1">Add at least one color to upload product photography and assign batches.</p>
          {errors.colors && <p className="text-xs text-rose-600 font-semibold mt-2">{errors.colors}</p>}
        </div>
      ) : (
        <div className="space-y-6">
          {colors.map((color, colorIdx) => (
            <div
              key={colorIdx}
              className={`border rounded-xl p-5 bg-white shadow-sm space-y-4 ${
                !color.images || color.images.length === 0 ? 'border-amber-300' : 'border-[#E2E8F0]'
              }`}
            >
              {/* Color Header & Batch Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F1F5F9] pb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-7 h-7 rounded-full border border-black/10 shadow-inner shrink-0"
                    style={{ backgroundColor: color.code || '#000000' }}
                  />
                  <div>
                    <h4 className="text-sm font-bold text-[#001244]">{color.name}</h4>
                    <span className="text-[11px] text-[#64748B]">
                      {color.images?.length || 0} media file(s) attached
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#001244] uppercase whitespace-nowrap">
                      Batch #:
                    </span>
                    <input
                      type="text"
                      placeholder="YN-2026-B..."
                      value={color.batchNo || ''}
                      onChange={(e) => handleUpdateColorBatch(colorIdx, e.target.value)}
                      className="h-8 px-2.5 text-xs font-mono font-bold uppercase rounded border border-slate-300 bg-slate-50 text-[#001244] w-36 focus:bg-white focus:border-[#D4AF37] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateColorBatch(colorIdx, generateAutoBatch())}
                      className="text-[11px] px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                    >
                      Gen
                    </button>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 h-8"
                    onClick={() => handleRemoveColor(colorIdx)}
                  >
                    <Trash2 className="w-4 h-4 mr-1" /> Remove
                  </Button>
                </div>
              </div>

              {/* Color-Wise Badges (Independently Managed per Color) */}
              <div className="flex items-center gap-2 flex-wrap bg-slate-50/80 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider mr-1">
                  Color Badges:
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleColorBadge(colorIdx, 'isNewArrival')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 border cursor-pointer ${
                    color.isNewArrival
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-2xs'
                      : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700'
                  }`}
                  title="Mark this color as New Arrival"
                >
                  <span>✨</span> New Arrival
                  {color.isNewArrival ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleColorBadge(colorIdx, 'isBestSeller')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 border cursor-pointer ${
                    color.isBestSeller
                      ? 'bg-rose-50 text-rose-800 border-rose-300 shadow-2xs'
                      : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700'
                  }`}
                  title="Mark this color as Best Seller"
                >
                  <span>🔥</span> Best Seller
                  {color.isBestSeller ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleColorBadge(colorIdx, 'isFeatured')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 border cursor-pointer ${
                    color.isFeatured
                      ? 'bg-amber-50 text-amber-900 border-amber-300 shadow-2xs'
                      : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700'
                  }`}
                  title="Mark this color as Featured"
                >
                  <span>⭐</span> Featured
                  {color.isFeatured ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                  ) : null}
                </button>
              </div>

              {!color.images || color.images.length === 0 ? (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between">
                  <span>At least 1 photo is required for <strong>{color.name}</strong>.</span>
                </div>
              ) : null}

              {/* Gallery Thumbnails */}
              <div className="flex flex-wrap gap-4 items-center">
                {color.images?.map((img, imgIdx) => (
                  <div
                    key={imgIdx}
                    className="relative group w-28 h-36 rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]"
                  >
                    <img
                      src={img.url}
                      alt={img.alt || color.name}
                      className="w-full h-full object-cover"
                    />
                    {imgIdx === 0 && (
                      <span className="absolute top-1.5 left-1.5 bg-[#0F172A]/80 backdrop-blur text-[#D4AF37] text-[10px] font-semibold px-1.5 py-0.5 rounded shadow">
                        Primary
                      </span>
                    )}

                    {/* Hover Overlay Actions */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 p-1">
                      {imgIdx !== 0 && (
                        <button
                          type="button"
                          title="Set as primary thumbnail"
                          onClick={() => handleSetPrimaryImage(colorIdx, imgIdx)}
                          className="p-1.5 bg-white rounded-full text-[#D4AF37] hover:scale-110 transition-transform shadow-xs"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      )}
                      <a
                        href={img.url}
                        target="_blank"
                        rel="noreferrer"
                        title="View Full Image"
                        className="p-1.5 bg-white rounded-full text-slate-700 hover:scale-110 transition-transform shadow-xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        title="Delete image"
                        onClick={() => handleRemoveImage(colorIdx, imgIdx)}
                        className="p-1.5 bg-white rounded-full text-rose-600 hover:scale-110 transition-transform shadow-xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Upload Button */}
                <label className="w-28 h-36 rounded-lg border-2 border-dashed border-[#CBD5E1] hover:border-[#D4AF37] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-[#F8FAFC] hover:bg-white text-center p-2 group">
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingColorIdx === colorIdx}
                    onChange={(e) => handleImageUpload(colorIdx, e)}
                  />
                  {uploadingColorIdx === colorIdx ? (
                    <>
                      <Loader2 className="w-6 h-6 text-[#D4AF37] animate-spin" />
                      <span className="text-[11px] text-[#64748B]">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-6 h-6 text-[#94A3B8] group-hover:text-[#D4AF37] transition-colors" />
                      <span className="text-[11px] font-medium text-[#475569]">Upload Files</span>
                    </>
                  )}
                </label>

                {/* Add Image by URL Button */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveUrlInputColorIdx(activeUrlInputColorIdx === colorIdx ? null : colorIdx);
                    setImageUrlInput('');
                    setImageAltInput('');
                  }}
                  className="w-28 h-36 rounded-lg border-2 border-dashed border-[#CBD5E1] hover:border-[#D4AF37] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-[#F8FAFC] hover:bg-white text-center p-2 group"
                >
                  <Link2 className="w-6 h-6 text-[#94A3B8] group-hover:text-[#D4AF37] transition-colors" />
                  <span className="text-[11px] font-medium text-[#475569]">Add Image URL</span>
                </button>
              </div>

              {/* Inline URL Input Form */}
              {activeUrlInputColorIdx === colorIdx && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[#D4AF37]" /> Add Image Reference by URL
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveUrlInputColorIdx(null)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <div className="md:col-span-2">
                      <Input
                        placeholder="https://bucket.vais.co.in/... or image URL"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <Input
                        placeholder="Alt caption (optional)"
                        value={imageAltInput}
                        onChange={(e) => setImageAltInput(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveUrlInputColorIdx(null)}
                      className="h-7 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleAddImageByUrl(colorIdx)}
                      className="h-7 text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Attach URL
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

