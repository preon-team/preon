export function httpsPublicOrigin(value) {
  if (typeof value !== 'string' || !/^https:\/\/[^/\\@\s?#]+\/?$/i.test(value.trim())) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.pathname !== '/' || url.username || url.password || /[?#]/.test(value)) return null;
    return url.origin;
  } catch {
    return null;
  }
}
export const preonMountPath = env => env.OJT_PREON_EMBEDDED === 'true' ? '/ojt-runtime' : '';
