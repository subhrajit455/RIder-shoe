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
    const backendBase =
      import.meta.env.VITE_API_URL ||
      (import.meta.env.PROD ? 'https://younora.onrender.com' : '');
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    return backendBase ? `${backendBase}${cleanPath}` : cleanPath;
  }

  return url;
}
