/**
 * Server-side reselling view serializer (docs/PLAN.md §9.7)
 * Strictly guarantees that forbidden internal keys NEVER leak to the buyer.
 */

/**
 * Serializes product and variants for public share link viewing
 * @param {Object} product - Product Mongoose document/object
 * @param {Array} variants - Array of Variant documents/objects
 * @param {number} marginPerUnit - Margin in paise
 * @param {Object} reseller - Reseller Customer document/object
 * @returns {Object} Public-safe buyer payload
 */
function serializeResellingProductView(product, variants, marginPerUnit, reseller) {
  const margin = Number.isInteger(marginPerUnit) ? marginPerUnit : 0;

  // Process variants: compute unified sellingPrice, strip forbidden fields
  const safeVariants = variants.map((v) => {
    const baseSellingPrice = v.sellingPrice || 0;
    const unifiedSellingPrice = baseSellingPrice + margin;

    return {
      _id: v._id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      mrp: v.mrp,
      sellingPrice: unifiedSellingPrice, // ONE unified price shown to buyer
      stock: v.stock,
      isActive: v.isActive,
    };
  });

  // Calculate unified price range
  const sellingPrices = safeVariants.map((v) => v.sellingPrice);
  const minSelling = sellingPrices.length > 0 ? Math.min(...sellingPrices) : 0;
  const maxSelling = sellingPrices.length > 0 ? Math.max(...sellingPrices) : 0;

  return {
    _id: product._id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    highlights: product.highlights || [],
    audience: product.audience,
    category: product.category,
    subcategory: product.subcategory,
    fabric: product.fabric,
    fit: product.fit,
    pattern: product.pattern,
    occasion: product.occasion,
    careInstructions: product.careInstructions,
    countryOfOrigin: product.countryOfOrigin || 'India',
    colors: product.colors || [],
    sizeChart: product.sizeChart,
    rating: product.rating,
    priceRange: {
      minSelling,
      maxSelling,
      minMrp: product.priceRange?.minMrp || 0,
      maxMrp: product.priceRange?.maxMrp || 0,
    },
    variants: safeVariants,
    resellerInfo: {
      curatedBy: reseller.resellerBusinessName || reseller.name,
      resellerCode: reseller.resellerCode || null,
    },
  };
}

module.exports = {
  serializeResellingProductView,
};

