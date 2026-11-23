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

/**
 * Convert integer paise to Indian currency words representation (e.g. "Rupees Twenty One Thousand Two Hundred Ninety Five Only")
 * @param {number} paise
 * @returns {string}
 */
export function amountInWords(paise) {
  const rupees = Math.floor((Number(paise) || 0) / 100);
  if (rupees === 0) return 'Rupees Zero Only';

  const a = [
    '',
    'One ',
    'Two ',
    'Three ',
    'Four ',
    'Five ',
    'Six ',
    'Seven ',
    'Eight ',
    'Nine ',
    'Ten ',
    'Eleven ',
    'Twelve ',
    'Thirteen ',
    'Fourteen ',
    'Fifteen ',
    'Sixteen ',
    'Seventeen ',
    'Eighteen ',
    'Nineteen ',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function numToWords(n) {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : ' ');
    if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + (n % 100 !== 0 ? numToWords(n % 100) : '');
    return '';
  }

  let str = '';
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const remainder = rupees % 1000;

  if (crore > 0) str += numToWords(crore) + 'Crore ';
  if (lakh > 0) str += numToWords(lakh) + 'Lakh ';
  if (thousand > 0) str += numToWords(thousand) + 'Thousand ';
  if (remainder > 0) str += numToWords(remainder);

  return `Rupees ${str.trim()} Only`;
}


