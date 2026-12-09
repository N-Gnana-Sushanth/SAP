const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim();

// Strip trailing slashes so paths starting with '/' join cleanly.
// When VITE_API_URL is unset (local dev), API_BASE_URL is '' so Vite proxy handles /api and /uploads.
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

/**
 * Resolves a backend API endpoint path against VITE_API_URL.
 * Preserves full http(s)://, blob:, and data: URLs unchanged.
 */
export function apiUrl(path = '') {
  if (!path) return API_BASE_URL;
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:') || path.startsWith('data:')) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

/**
 * Resolves backend-hosted media/upload URLs (such as /uploads/avatars/...) against VITE_API_URL
 * when frontend and backend are hosted separately, while keeping frontend public assets (e.g. /images/...) relative.
 */
export function resolveMediaUrl(path = '') {
  if (!path) return path;
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:') || path.startsWith('data:')) {
    return path;
  }
  if (path.startsWith('/uploads/') || path.startsWith('uploads/')) {
    return apiUrl(path);
  }
  return path;
}
