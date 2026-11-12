import React, { useState } from 'react';
import { Button, Input, useToast } from '@younora/shared-ui';
import { catalogService } from '../../services/catalog.service';
import { Plus, Trash2, ImagePlus, Star, Loader2 } from 'lucide-react';

export function ColorMediaManager({ colors = [], onChange }) {
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#B8860B');
  const [uploadingColorIdx, setUploadingColorIdx] = useState(null);
  const { addToast } = useToast();

  const handleAddColor = () => {
    if (!newColorName.trim()) {
      addToast({ type: 'warning', title: 'Color Name Required', message: 'Please enter a color name (e.g. Royal Ruby)' });
      return;
    }
    const updated = [
      ...colors,
      {
        name: newColorName.trim(),
        code: newColorHex,
        images: [],
      },
    ];
    onChange(updated);
    setNewColorName('');
    setNewColorHex('#B8860B');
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
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-[#475569] mb-1">Color Name</label>
          <Input
            placeholder="e.g. Crimson Silk, Ivory Gold"
            value={newColorName}
            onChange={(e) => setNewColorName(e.target.value)}
          />
        </div>
        <div className="w-32">
          <label className="block text-xs font-medium text-[#475569] mb-1">Swatch Hex</label>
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
        <div className="text-center py-8 border border-dashed border-[#CBD5E1] rounded-xl">
          <p className="text-sm font-medium text-[#64748B]">No color options created yet.</p>
          <p className="text-xs text-[#94A3B8] mt-1">Add at least one color to upload product photography.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {colors.map((color, colorIdx) => (
            <div
              key={colorIdx}
              className="border border-[#E2E8F0] rounded-xl p-5 bg-white shadow-sm space-y-4"
            >
              {/* Color Header */}
              <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-6 h-6 rounded-full border border-black/10 shadow-inner"
                    style={{ backgroundColor: color.code || '#000000' }}
                  />
                  <div>
                    <h4 className="text-sm font-semibold text-[#0F172A]">{color.name}</h4>
                    <p className="text-xs text-[#64748B]">
                      {color.images?.length || 0} media file(s) attached
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                  onClick={() => handleRemoveColor(colorIdx)}
                >
                  <Trash2 className="w-4 h-4 mr-1" /> Remove Color
                </Button>
              </div>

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
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      {imgIdx !== 0 && (
                        <button
                          type="button"
                          title="Set as primary thumbnail"
                          onClick={() => handleSetPrimaryImage(colorIdx, imgIdx)}
                          className="p-1.5 bg-white rounded-full text-[#D4AF37] hover:scale-110 transition-transform"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Delete image"
                        onClick={() => handleRemoveImage(colorIdx, imgIdx)}
                        className="p-1.5 bg-white rounded-full text-rose-600 hover:scale-110 transition-transform"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Upload Button */}
                <label className="w-28 h-36 rounded-lg border-2 border-dashed border-[#CBD5E1] hover:border-[#D4AF37] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-[#F8FAFC] hover:bg-white text-center p-2">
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
                      <ImagePlus className="w-6 h-6 text-[#94A3B8]" />
                      <span className="text-[11px] font-medium text-[#475569]">Upload Views</span>
                    </>
                  )}
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

