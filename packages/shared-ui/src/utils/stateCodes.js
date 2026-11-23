/**
 * Official Indian State & Union Territory GST Codes
 */
export const GST_STATE_CODES = {
  'jammu and kashmir': '01',
  'himachal pradesh': '02',
  'punjab': '03',
  'chandigarh': '04',
  'uttarakhand': '05',
  'haryana': '06',
  'delhi': '07',
  'rajasthan': '08',
  'uttar pradesh': '09',
  'bihar': '10',
  'sikkim': '11',
  'arunachal pradesh': '12',
  'nagaland': '13',
  'manipur': '14',
  'mizoram': '15',
  'tripura': '16',
  'meghalaya': '17',
  'assam': '18',
  'west bengal': '19',
  'jharkhand': '20',
  'odisha': '21',
  'orissa': '21',
  'chhattisgarh': '22',
  'madhya pradesh': '23',
  'gujarat': '24',
  'daman and diu': '25',
  'dadra and nagar haveli': '26',
  'maharashtra': '27',
  'andhra pradesh': '28',
  'karnataka': '29',
  'goa': '30',
  'lakshadweep': '31',
  'kerala': '32',
  'tamil nadu': '33',
  'puducherry': '34',
  'pondicherry': '34',
  'andaman and nicobar islands': '35',
  'telangana': '36',
  'ladakh': '37',
};

/**
 * Returns 2-digit GST state code from state name or code
 * @param {string} stateName
 * @param {string} [fallbackCode='07']
 * @returns {string}
 */
export function getGstStateCode(stateName, fallbackCode = '07') {
  if (!stateName) return fallbackCode;
  const cleaned = String(stateName).trim().toLowerCase();
  if (/^\d{2}$/.test(cleaned)) return cleaned;
  return GST_STATE_CODES[cleaned] || fallbackCode;
}
