const Product = require('./models/product.model');
const Variant = require('./models/variant.model');
const Audience = require('./models/audience.model');
const Category = require('./models/category.model');
const Subcategory = require('./models/subcategory.model');
const Batch = require('../inventory/models/batch.model');
const { generateSlug } = require('../../core/utils/slug');
const { generateSku } = require('../../core/utils/sku');
const { withTransaction } = require('../../core/db/transaction');
const AppError = require('../../core/errors/appError');
const AuditService = require('../audit/audit.service');

class ProductService {
  /**
   * Helper to compute denormalized priceRange and totalStock from a list of variants
   */
  calculateDenormalizedFields(variants) {
    if (!variants || !variants.length) {
      return {
        priceRange: { minSelling: 0, maxSelling: 0, minMrp: 0, maxMrp: 0 },
        totalStock: 0,
      };
    }

    let minSelling = Infinity;
    let maxSelling = -Infinity;
    let minMrp = Infinity;
    let maxMrp = -Infinity;
    let totalStock = 0;

    for (const v of variants) {
      if (v.sellingPrice < minSelling) minSelling = v.sellingPrice;
      if (v.sellingPrice > maxSelling) maxSelling = v.sellingPrice;
      if (v.mrp < minMrp) minMrp = v.mrp;
      if (v.mrp > maxMrp) maxMrp = v.mrp;
      totalStock += Number(v.stock) || 0;
    }

    return {
      priceRange: {
        minSelling: minSelling === Infinity ? 0 : minSelling,
        maxSelling: maxSelling === -Infinity ? 0 : maxSelling,
        minMrp: minMrp === Infinity ? 0 : minMrp,
        maxMrp: maxMrp === -Infinity ? 0 : maxMrp,
      },
      totalStock,
    };
  }

  /**
   * Atomic creation of Product and its Variant matrix in a transaction
   */
  async createProduct(data) {
    // 1. Verify taxonomy relations exist
    const [audience, category] = await Promise.all([
      Audience.findOne({ _id: data.audience, isDeleted: { $ne: true } }),
      Category.findOne({ _id: data.category, isDeleted: { $ne: true } }),
    ]);

    if (!audience) throw AppError.notFound('Audience not found');
    if (!category) throw AppError.notFound('Category not found');

    if (data.subcategory) {
      const subcategory = await Subcategory.findOne({ _id: data.subcategory, isDeleted: { $ne: true } });
      if (!subcategory) throw AppError.notFound('Subcategory not found');
    }

    // 2. Validate color names
    const definedColorNames = new Set(data.colors.map((c) => c.name.toLowerCase()));
    for (const v of data.variants) {
      if (!definedColorNames.has(v.color.name.toLowerCase())) {
        throw AppError.badRequest(
          `Variant color '${v.color.name}' does not match any color defined in product colors list`
        );
      }
    }

    // 3. Resolve slug
    const slug = data.slug ? generateSlug(data.slug) : generateSlug(data.name);
    if (!slug) throw AppError.badRequest('Valid name or slug is required');

    const existingSlug = await Product.findOne({ slug, isDeleted: { $ne: true } });
    if (existingSlug) {
      throw AppError.conflict(`Product with slug '${slug}' already exists`);
    }

    // 4. Generate SKUs and validate unique combinations
    const variantComboSet = new Set();
    const finalVariants = [];

    for (const v of data.variants) {
      const comboKey = `${v.color.name.toLowerCase()}_${v.size.toUpperCase()}`;
      if (variantComboSet.has(comboKey)) {
        throw AppError.conflict(`Duplicate variant combination: color '${v.color.name}', size '${v.size}'`);
      }
      variantComboSet.add(comboKey);

      const sku =
        v.sku ||
        generateSku({
          category: category.name,
          product: data.name,
          color: v.color.name,
          size: v.size,
        });

      finalVariants.push({
        ...v,
        sku,
      });
    }

    // Check SKU collisions
    const skusToCheck = finalVariants.map((v) => v.sku);
    const existingSkus = await Variant.find({ sku: { $in: skusToCheck } });
    if (existingSkus.length > 0) {
      const duplicateSkuList = existingSkus.map((s) => s.sku).join(', ');
      throw AppError.conflict(`SKU already exists: ${duplicateSkuList}`);
    }

    // 5. Compute denormalized stats
    const { priceRange, totalStock } = this.calculateDenormalizedFields(finalVariants);

    // 6. Execute atomic transaction
    return withTransaction(async (session) => {
      const createOptions = session ? { session } : {};

      const [product] = await Product.create(
        [
          {
            ...data,
            slug,
            priceRange,
            totalStock,
          },
        ],
        createOptions
      );

      const variantDocs = finalVariants.map((v) => ({
        ...v,
        product: product._id,
      }));

      const createdVariants = await Variant.insertMany(variantDocs, createOptions);

      // Initialize batches per color whenever stock > 0 (auto-generates batchNo if omitted
      // so accessories & footwear products work seamlessly with checkout without manual batch setup)
      for (let colorIdx = 0; colorIdx < (data.colors || []).length; colorIdx += 1) {
        const color = data.colors[colorIdx];
        const cNameLower = color.name.toLowerCase();
        const colorVariants = createdVariants.filter(
          (cv) => cv.color.name.toLowerCase() === cNameLower
        );
        const totalColorStock = colorVariants.reduce((sum, cv) => sum + (cv.stock || 0), 0);

        if (totalColorStock > 0) {
          const explicitBatchNo = color.batchNo || colorVariants.find((cv) => cv.batchNo)?.batchNo;
          const batchNo = explicitBatchNo
            ? explicitBatchNo.toUpperCase().trim()
            : `AUTO-${slug.replace(/[^a-z0-9]/gi, '').slice(0, 10).toUpperCase()}-${Date.now().toString(36).toUpperCase()}-${colorIdx + 1}`;

          const batchItems = colorVariants
            .filter((cv) => (cv.stock || 0) > 0)
            .map((cv) => ({
              variant: cv._id,
              qtyReceived: cv.stock,
              qtyAvailable: cv.stock,
              costPerUnit: cv.costPrice,
            }));

          if (batchItems.length > 0) {
            try {
              await Batch.create(
                [
                  {
                    batchNo,
                    product: product._id,
                    receivedOn: new Date(),
                    items: batchItems,
                    status: 'ACTIVE',
                    notes: `Auto-initialized during product creation for color ${color.name}`,
                  },
                ],
                createOptions
              );
            } catch {
              // Ignore batch collision or handle gracefully
            }
          }
        }
      }

      const result = product.toObject();
      result.variants = createdVariants.map((v) => v.toObject());
      return result;
    });
  }

  /**
   * Atomic update of Product and its Variant matrix in a transaction
   */
  async updateProduct(id, data) {
    const product = await Product.findOne({ _id: id, isDeleted: { $ne: true } });
    if (!product) throw AppError.notFound('Product not found');

    return withTransaction(async (session) => {
      const txOptions = session ? { session } : {};

      // Check slug uniqueness if changed
      if (data.slug || (data.name && data.name !== product.name)) {
        const newSlug = data.slug ? generateSlug(data.slug) : generateSlug(data.name);
        const existing = await Product.findOne({
          slug: newSlug,
          _id: { $ne: id },
          isDeleted: { $ne: true },
        });
        if (existing) {
          throw AppError.conflict(`Product with slug '${newSlug}' already exists`);
        }
        product.slug = newSlug;
      }

      // If variants are provided, diff and update existing variants in place so
      // Cart, Order, Batch, Review, and StockMovement variant _ids are never broken.
      let currentVariants = await Variant.find({ product: id }, null, txOptions);

      if (data.variants && data.variants.length > 0) {
        const category = await Category.findById(data.category || product.category);
        const byId = new Map(currentVariants.map((ev) => [ev._id.toString(), ev]));
        const byCombo = new Map(
          currentVariants.map((ev) => [
            `${(ev.color?.name || '').toLowerCase()}_${(ev.size || '').toUpperCase()}`,
            ev,
          ])
        );

        const variantComboSet = new Set();
        const keptIds = new Set();
        const nextVariants = [];

        for (const v of data.variants) {
          const comboKey = `${v.color.name.toLowerCase()}_${v.size.toUpperCase()}`;
          if (variantComboSet.has(comboKey)) {
            throw AppError.conflict(`Duplicate variant combination: color '${v.color.name}', size '${v.size}'`);
          }
          variantComboSet.add(comboKey);

          const matched = (v.id && byId.get(String(v.id))) || byCombo.get(comboKey) || null;
          const sku =
            v.sku ||
            matched?.sku ||
            generateSku({
              category: category ? category.name : 'CAT',
              product: data.name || product.name,
              color: v.color.name,
              size: v.size,
            });

          const { id: _ignoredId, ...variantFields } = v;
          if (matched) {
            keptIds.add(matched._id.toString());
            matched.set({ ...variantFields, sku, product: id });
            await matched.save(txOptions);
            nextVariants.push(matched);
          } else {
            const [created] = await Variant.create(
              [{ ...variantFields, sku, product: id }],
              txOptions
            );
            keptIds.add(created._id.toString());
            nextVariants.push(created);
          }
        }

        // Remove unused variants that were dropped from the matrix; deactivate if referenced in orders/batches
        const droppedVariants = currentVariants.filter((ev) => !keptIds.has(ev._id.toString()));
        if (droppedVariants.length > 0) {
          const droppedIds = droppedVariants.map((ev) => ev._id);
          const Order = require('../orders/models/order.model');
          const [referencedInBatches, referencedInOrders] = await Promise.all([
            Batch.exists({ 'items.variant': { $in: droppedIds } }).session(session || null),
            Order.exists({ 'items.variant': { $in: droppedIds } }).session(session || null),
          ]);
          if (referencedInBatches || referencedInOrders) {
            await Variant.updateMany(
              { _id: { $in: droppedIds } },
              { $set: { isActive: false } },
              txOptions
            );
          } else {
            await Variant.deleteMany({ _id: { $in: droppedIds } }, txOptions);
          }
        }

        currentVariants = nextVariants;

        // Recalculate denormalized fields
        const { priceRange, totalStock } = this.calculateDenormalizedFields(currentVariants);
        product.priceRange = priceRange;
        product.totalStock = totalStock;

        // Synchronize Batches for color variants with stock
        const colorsList = Array.isArray(data.colors) ? data.colors : (product.colors || []);
        for (const color of colorsList) {
          const cNameLower = (color.name || '').toLowerCase();
          const colorVariants = currentVariants.filter(
            (cv) => (cv.color?.name || '').toLowerCase() === cNameLower
          );
          const batchNo = color.batchNo || colorVariants.find((cv) => cv.batchNo)?.batchNo;
          const totalColorStock = colorVariants.reduce((sum, cv) => sum + (cv.stock || 0), 0);

          if (batchNo && totalColorStock > 0) {
            const cleanBatchNo = String(batchNo).toUpperCase().trim();
            const batchItems = colorVariants
              .filter((cv) => (cv.stock || 0) > 0)
              .map((cv) => ({
                variant: cv._id,
                qtyReceived: cv.stock,
                qtyAvailable: cv.stock,
                costPerUnit: cv.costPrice,
              }));

            if (batchItems.length > 0) {
              const existingBatch = await Batch.findOne({ batchNo: cleanBatchNo });
              if (existingBatch) {
                await Batch.updateOne(
                  { _id: existingBatch._id },
                  {
                    $set: {
                      product: product._id,
                      status: 'ACTIVE',
                      items: batchItems,
                    },
                  },
                  txOptions
                );
              } else {
                try {
                  await Batch.create(
                    [
                      {
                        batchNo: cleanBatchNo,
                        product: product._id,
                        receivedOn: new Date(),
                        items: batchItems,
                        status: 'ACTIVE',
                        notes: `Auto-initialized during product update for color ${color.name}`,
                      },
                    ],
                    txOptions
                  );
                } catch {
                  // Ignore batch collision
                }
              }
            }
          }
        }

        // Ensure any variant with stock > 0 has an active batch record
        for (const cv of currentVariants) {
          if ((cv.stock || 0) > 0) {
            const vBatchNo = (
              cv.batchNo ||
              `BAT-${(cv.sku || cv._id.toString()).replace(/[^a-zA-Z0-9-]/g, '').slice(-12)}`
            ).toUpperCase().trim();

            const existingBatch = await Batch.findOne({
              $or: [
                { batchNo: vBatchNo },
                { 'items.variant': cv._id },
              ],
            });

            if (!existingBatch) {
              try {
                await Batch.create(
                  [
                    {
                      batchNo: vBatchNo,
                      product: product._id,
                      receivedOn: new Date(),
                      items: [
                        {
                          variant: cv._id,
                          qtyReceived: cv.stock,
                          qtyAvailable: cv.stock,
                          costPerUnit: cv.costPrice,
                        },
                      ],
                      status: 'ACTIVE',
                      notes: `Auto-initialized batch during product update for variant ${cv.sku || cv._id}`,
                    },
                  ],
                  txOptions
                );
              } catch {
                // Ignore collision
              }
            }
          }
        }
      }

      // Update remaining fields on product
      const allowedFields = [
        'name',
        'description',
        'highlights',
        'audience',
        'category',
        'subcategory',
        'brand',
        'specifications',
        'fabric',
        'fit',
        'pattern',
        'occasion',
        'careInstructions',
        'countryOfOrigin',
        'hsnCode',
        'gstPercent',
        'sizeChart',
        'tags',
        'seo',
        'returnPolicyText',
        'colors',
        'status',
        'isFeatured',
        'isNewArrival',
        'isBestSeller',
        'resellingEnabled',
      ];

      for (const field of allowedFields) {
        if (data[field] !== undefined) {
          product[field] = data[field];
        }
      }

      await product.save(txOptions);

      const result = product.toObject();
      result.variants = currentVariants.map((v) => (v.toObject ? v.toObject() : v));
      return result;
    });
  }

  /**
   * Retrieve single product with variants (redacting costPrice if unauthorized)
   */
  async getProductById(id, { canViewCost = false } = {}) {
    const product = await Product.findOne({ _id: id, isDeleted: { $ne: true } })
      .populate('audience', 'name slug')
      .populate('category', 'name slug')
      .populate('subcategory', 'name slug')
      .populate('sizeChart', 'name unit columns rows')
      .lean();

    if (!product) throw AppError.notFound('Product not found');

    const variants = await Variant.find({ product: id }).lean();

    if (!canViewCost) {
      for (const v of variants) {
        delete v.costPrice;
      }
    }

    const batches = await Batch.find({ product: id }).sort({ receivedOn: -1 }).lean();
    if (!canViewCost) {
      for (const b of batches) {
        delete b.costPerUnit;
        delete b.supplier;
        if (Array.isArray(b.items)) {
          for (const item of b.items) {
            delete item.costPerUnit;
          }
        }
      }
    }

    product.variants = variants;
    product.batches = batches;
    if (!Array.isArray(product.images) || product.images.length === 0) {
      product.images = Array.isArray(product.colors)
        ? product.colors.flatMap((c) => (Array.isArray(c?.images) ? c.images : []))
        : [];
    }
    return product;
  }

  /**
   * List products with filtering, search, lowStock filter, and pagination
   */
  async listProducts(query = {}, { canViewCost = false } = {}) {
    const {
      page = 1,
      limit = 20,
      search,
      audience,
      category,
      subcategory,
      status,
      lowStock,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter = { isDeleted: { $ne: true } };
    if (audience) filter.audience = audience;
    if (category) {
      if (/^[0-9a-fA-F]{24}$/.test(String(category).trim())) {
        filter.category = String(category).trim();
      } else {
        const catStr = String(category).trim();
        const matchedCat = await Category.findOne({
          $or: [
            { slug: catStr.toLowerCase() },
            { name: new RegExp(catStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
          ],
        }).lean();
        if (matchedCat) {
          filter.category = matchedCat._id;
        }
      }
    }
    if (subcategory) filter.subcategory = subcategory;
    if (status) filter.status = status;

    if (search) {
      const s = search.trim();
      const searchRegex = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const [matchedBatches, matchedVariants] = await Promise.all([
        Batch.find({ batchNo: searchRegex }).distinct('product'),
        Variant.find({ sku: searchRegex }).distinct('product'),
      ]);
      const matchedIds = [...new Set([...matchedBatches, ...matchedVariants].map((id) => id.toString()))];

      if (matchedIds.length > 0) {
        filter.$or = [
          { _id: { $in: matchedIds } },
          { name: searchRegex },
          { slug: searchRegex },
          { brand: searchRegex },
          { tags: searchRegex },
        ];
      } else {
        filter.$or = [
          { name: searchRegex },
          { slug: searchRegex },
          { brand: searchRegex },
          { description: searchRegex },
          { tags: searchRegex },
        ];
      }
    }

    if (lowStock) {
      // Find products that have variants with stock <= lowStockThreshold
      const lowStockVariants = await Variant.find({
        $expr: { $lte: ['$stock', '$lowStockThreshold'] },
      }).distinct('product');
      filter._id = { $in: lowStockVariants };
    }

    const sortOption = {};
    if (sortBy === 'price') {
      sortOption['priceRange.minSelling'] = sortOrder === 'asc' ? 1 : -1;
    } else {
      sortOption[sortBy] = sortOrder === 'asc' ? 1 : -1;
    }

    const total = await Product.countDocuments(filter);
    const products = await Product.find(filter)
      .populate('audience', 'name slug')
      .populate('category', 'name slug')
      .populate('subcategory', 'name slug')
      .sort(sortOption)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    // Fetch and attach variants
    const productIds = products.map((p) => p._id);
    const allVariants = await Variant.find({ product: { $in: productIds } }).lean();

    const variantsByProduct = {};
    for (const v of allVariants) {
      if (!canViewCost) delete v.costPrice;
      const pid = v.product.toString();
      if (!variantsByProduct[pid]) variantsByProduct[pid] = [];
      variantsByProduct[pid].push(v);
    }

    for (const p of products) {
      p.variants = variantsByProduct[p._id.toString()] || [];
    }

    return {
      data: products,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Update product status (DRAFT, ACTIVE, HIDDEN)
   */
  async updateProductStatus(id, status) {
    const product = await Product.findOne({ _id: id, isDeleted: { $ne: true } });
    if (!product) throw AppError.notFound('Product not found');

    product.status = status;
    await product.save();
    return product.toObject();
  }

  /**
   * Toggle reselling status and optional maxResellerMarginPercent for a product
   */
  async toggleReselling(id, { resellingEnabled, maxResellerMarginPercent }, adminUser = null) {
    const product = await Product.findOne({ _id: id, isDeleted: { $ne: true } });
    if (!product) throw AppError.notFound('Product not found');

    const before = {
      resellingEnabled: product.resellingEnabled,
      maxResellerMarginPercent: product.maxResellerMarginPercent,
    };

    if (typeof resellingEnabled === 'boolean') {
      product.resellingEnabled = resellingEnabled;
    }

    if (maxResellerMarginPercent !== undefined) {
      const marginVal = Number(maxResellerMarginPercent);
      if (Number.isNaN(marginVal) || marginVal < 0 || marginVal > 100) {
        throw AppError.badRequest('maxResellerMarginPercent must be a number between 0 and 100');
      }
      product.maxResellerMarginPercent = marginVal;
    }

    await product.save();

    if (adminUser) {
      await AuditService.record({
        actor: adminUser,
        action: 'PRODUCT_RESELLING_UPDATE',
        entity: 'Product',
        entityId: product._id,
        before,
        after: {
          resellingEnabled: product.resellingEnabled,
          maxResellerMarginPercent: product.maxResellerMarginPercent,
        },
      });
    }

    return product.toObject();
  }

  /**
   * Duplicate product as a DRAFT copy with unique slug and new SKUs
   */
  async duplicateProduct(id) {
    const original = await Product.findOne({ _id: id, isDeleted: { $ne: true } }).lean();
    if (!original) throw AppError.notFound('Product not found');

    const originalVariants = await Variant.find({ product: id }).lean();

    return withTransaction(async (session) => {
      const txOptions = session ? { session } : {};
      const timestamp = Date.now();
      const newSlug = `${original.slug}-copy-${timestamp}`;
      const newName = `${original.name} (Copy)`;

      delete original._id;
      delete original.createdAt;
      delete original.updatedAt;

      const [clonedProduct] = await Product.create(
        [
          {
            ...original,
            name: newName,
            slug: newSlug,
            status: 'DRAFT',
          },
        ],
        txOptions
      );

      const clonedVariants = originalVariants.map((v, idx) => {
        delete v._id;
        delete v.createdAt;
        delete v.updatedAt;
        return {
          ...v,
          product: clonedProduct._id,
          sku: `${v.sku}-CPY-${timestamp.toString().slice(-4)}${idx}`,
        };
      });

      const insertedVariants = await Variant.insertMany(clonedVariants, txOptions);

      const result = clonedProduct.toObject();
      result.variants = insertedVariants.map((v) => v.toObject());
      return result;
    });
  }

  /**
   * Soft delete a product and deactivate its variants
   */
  async deleteProduct(id) {
    const product = await Product.findOne({ _id: id, isDeleted: { $ne: true } });
    if (!product) throw AppError.notFound('Product not found');

    product.isDeleted = true;
    product.deletedAt = new Date();
    await product.save();

    await Variant.updateMany({ product: id }, { $set: { isActive: false } });

    return { id, isDeleted: true };
  }
}

module.exports = new ProductService();
