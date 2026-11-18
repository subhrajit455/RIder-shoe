const AppError = require('../../core/errors/appError');

/**
 * Calculates prorated refund amounts for order items being returned.
 *
 * Rules (§10, §6.5):
 * - Prorates coupon discounts accurately per line item.
 * - Respects non-refundable fees (shipping fee / COD charges are excluded from item proration).
 * - Caps refund at remaining refundable paid amount on the order.
 *
 * @param {Object} order - The Order Mongoose document or lean object
 * @param {Array<{ variantId: string, qty: number }>} returnItemsInput
 * @param {number} [customRefundAmount] - Optional custom refund amount in paise override by staff
 * @param {number} [alreadyRefundedAmount=0] - Previously refunded amount in paise
 * @returns {{
 *   itemsProrated: Array<{
 *     orderItem: Object,
 *     returnQty: number,
 *     unitPrice: number,
 *     itemRefundAmount: number
 *   }>,
 *   calculatedRefundAmount: number,
 *   finalRefundAmount: number,
 *   remainingPaidAmount: number
 * }}
 */
function calculateReturnProration(
  order,
  returnItemsInput,
  customRefundAmount = undefined,
  alreadyRefundedAmount = 0
) {
  if (!order || !Array.isArray(order.items) || order.items.length === 0) {
    throw AppError.badRequest('Invalid order or order has no line items');
  }

  if (!Array.isArray(returnItemsInput) || returnItemsInput.length === 0) {
    throw AppError.badRequest('At least one item must be selected for return');
  }

  const itemsProrated = [];
  let calculatedRefundAmount = 0;

  for (const input of returnItemsInput) {
    const returnQty = parseInt(input.qty, 10);
    if (!Number.isInteger(returnQty) || returnQty <= 0) {
      throw AppError.badRequest('Return item quantity must be a positive integer');
    }

    const orderItem = order.items.find(
      (item) =>
        (input.variantId && item.variant && item.variant.toString() === input.variantId.toString()) ||
        (input.sku && item.sku && item.sku.toUpperCase() === input.sku.toUpperCase()) ||
        (input.variantId && item.sku && item.sku.toUpperCase() === input.variantId.toString().toUpperCase())
    );

    if (!orderItem) {
      throw AppError.badRequest(
        `Item with variant/SKU ${input.variantId || input.sku} does not exist in order ${order.orderNo}`
      );
    }

    if (returnQty > orderItem.qty) {
      throw AppError.badRequest(
        `Cannot return ${returnQty} units of '${orderItem.name}'. Only ${orderItem.qty} purchased.`
      );
    }

    // Proration: lineTotal represents buyer payment for this line (sellingPrice * qty - discount)
    // Unit refundable is lineTotal / qty
    const itemRefundAmount = Math.round((orderItem.lineTotal * returnQty) / orderItem.qty);

    calculatedRefundAmount += itemRefundAmount;
    itemsProrated.push({
      orderItem,
      returnQty,
      unitPrice: orderItem.sellingPrice,
      itemRefundAmount,
    });
  }

  const orderTotalPaid = order.pricing?.grandTotal ?? order.pricing?.total ?? 0;
  const remainingPaidAmount = Math.max(0, orderTotalPaid - alreadyRefundedAmount);

  let finalRefundAmount = calculatedRefundAmount;

  if (customRefundAmount !== undefined && customRefundAmount !== null) {
    const customPaise = parseInt(customRefundAmount, 10);
    if (!Number.isInteger(customPaise) || customPaise < 0) {
      throw AppError.badRequest('Custom refund amount must be an integer (in paise) >= 0');
    }
    if (customPaise > remainingPaidAmount) {
      throw AppError.badRequest(
        `Custom refund amount (₹${(customPaise / 100).toFixed(2)}) exceeds remaining paid order amount (₹${(remainingPaidAmount / 100).toFixed(2)})`
      );
    }
    finalRefundAmount = customPaise;
  } else {
    // If not overridden, ensure it doesn't exceed remaining paid amount
    finalRefundAmount = Math.min(calculatedRefundAmount, remainingPaidAmount);
  }

  return {
    itemsProrated,
    calculatedRefundAmount,
    finalRefundAmount,
    remainingPaidAmount,
  };
}

module.exports = {
  calculateReturnProration,
};

