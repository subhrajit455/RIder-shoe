/**
 * @file date.js
 * Indian Standard Time (IST, UTC+05:30) date & time utilities for Younora.
 */

const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Format date string/timestamp into Indian Standard Time display
 * e.g. "10 Nov 2026, 03:45 PM"
 * @param {Date|string|number} date
 * @param {Object} options
 * @returns {string}
 */
export function formatISTDate(date, { includeTime = true } = {}) {
  if (!date) return '—';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '—';

  const options = {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  };

  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
    options.hour12 = true;
  }

  return new Intl.DateTimeFormat('en-IN', options).format(d);
}

/**
 * Format relative time (e.g. "2 hours ago", "just now")
 * @param {Date|string|number} date
 * @returns {string}
 */
export function formatRelativeTime(date) {
  if (!date) return '—';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '—';

  const diffMs = Date.now() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatISTDate(date, { includeTime: false });
}

