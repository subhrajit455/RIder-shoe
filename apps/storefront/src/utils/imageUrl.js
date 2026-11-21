/**
 * Resolves an image URL so relative upload paths (e.g., /uploads/...) point to the production backend
 * when deployed on Cloudflare Pages or any external CDN host.
 *
 * @param {string|object} image - Image URL string or image object with url/desktop properties
 * @param {string} [fallback=''] - Optional fallback image URL
 * @returns {string} Fully resolved, loadable image URL
 */
export function resolveImageUrl(image, fallback = '') {
  if (!image) return fallback;

  let url = '';
  if (typeof image === 'string') {
    url = image.trim();
  } else if (typeof image === 'object') {
    url =
      (typeof image.desktop === 'string' ? image.desktop : image.desktop?.url) ||
      image.url ||
      (typeof image.mobile === 'string' ? image.mobile : image.mobile?.url) ||
      image.imageUrl ||
      '';
  }

  if (!url) return fallback;

  const rawBackendBase =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? 'https://younora.onrender.com' : '');
  const backendBase = rawBackendBase.replace(/\/+$/, '');

  // If URL references localhost or 127.0.0.1 (common in DB records seeded or uploaded locally),
  // replace with actual production backendBase if deployed or available
  if (url.includes('localhost:5000') || url.includes('127.0.0.1:5000')) {
    if (backendBase) {
      return url.replace(/https?:\/\/(?:localhost|127\.0\.0\.1):5000/, backendBase);
    }
  }

  // Absolute URLs (https://, http://) or inline data/blob URIs remain untouched
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url;
  }

  // Prepend backend base if it's a backend uploads path (e.g. /uploads/...)
  if (url.startsWith('/uploads/') || url.startsWith('uploads/')) {
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    return backendBase ? `${backendBase}${cleanPath}` : cleanPath;
  }

  return url;
}
