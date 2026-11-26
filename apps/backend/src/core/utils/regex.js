/**
 * Escapes special regular expression characters in untrusted user input
 * to prevent ReDoS (Regular Expression Denial of Service) and unintended matching.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeRegex(value) {
  return String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  escapeRegex,
};
