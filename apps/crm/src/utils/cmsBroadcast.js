/**
 * Cross-App CMS Update Broadcaster
 * Notifies storefront clients (via localStorage storage event and BroadcastChannel)
 * that promotional banners or homepage CMS sections were created, modified, reordered, or deleted.
 */
export function broadcastCmsUpdate(entity = 'banners') {
  if (typeof window === 'undefined') return;
  try {
    const timestamp = Date.now();
    window.localStorage.setItem('ynr_banners_updated_at', String(timestamp));
    window.localStorage.setItem('ynr_cms_updated_at', String(timestamp));
    if (typeof window.CustomEvent !== 'undefined') {
      window.dispatchEvent(new window.CustomEvent('ynr_banners_updated', { detail: { entity, timestamp } }));
    }
    if (typeof window.BroadcastChannel !== 'undefined') {
      const channel = new window.BroadcastChannel('younora_cms_channel');
      channel.postMessage({ type: 'BANNERS_UPDATED', entity, timestamp });
      channel.close();
    }
  } catch {
    // Silently continue if storage or BroadcastChannel is restricted
  }
}
