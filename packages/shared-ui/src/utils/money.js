/**
 * @file money.js
 * Rule 7 Frontend Money Utilities: All amounts stored and computed in integer paise.
 */

/**
 * Convert integer paise to decimal rupees string or number
 * @param {number} paise
 * @returns {number}
 */
export function paiseToRupees(paise) {
  if (typeof paise !== 'number' || isNaN(paise)) return 0;
  return paise / 100;
}

/**
 * Convert rupees to integer paise
 * @param {number|string} rupees
 * @returns {number}
 */
export function rupeesToPaise(rupees) {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (typeof num !== 'number' || isNaN(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Format integer paise into Indian currency string
 * e.g. 149900 -> "₹1,499" or "₹1,499.00"
 * @param {number} paise
 * @param {Object} options
 * @param {boolean} [options.withSymbol=true]
 * @param {boolean} [options.showDecimals=false]
 * @returns {string}
 */
export function formatPaise(paise, { withSymbol = true, showDecimals = false } = {}) {
  const safePaise = Math.round(typeof paise === 'number' && !isNaN(paise) ? paise : 0);
  const rupees = safePaise / 100;
  const hasFractions = safePaise % 100 !== 0;
  const decimals = showDecimals || hasFractions ? 2 : 0;

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  }).format(rupees);

  return withSymbol ? `₹${formatted}` : formatted;
}

/**
 * Compact Indian currency formatting (e.g. 15000000 -> "₹1.5L")
 * @param {number} paise
 * @returns {string}
 */
export function formatPaiseCompact(paise) {
  const safePaise = typeof paise === 'number' && !isNaN(paise) ? paise : 0;
  const rupees = safePaise / 100;

  if (rupees >= 10000000) {
    return `₹${(rupees / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (rupees >= 100000) {
    return `₹${(rupees / 100000).toFixed(2).replace(/\.00$/, '')} L`;
  }
  if (rupees >= 1000) {
    return `₹${(rupees / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return formatPaise(paise);
}

