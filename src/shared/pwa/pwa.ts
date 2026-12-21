/**
 * Pure helpers around the PWA environment. Keeping them free of React Native
 * imports makes the rules testable and safe during static web export.
 */

export type ServiceWorkerEnvironment = {
  env: string | undefined;
  protocol: string;
  hostname: string;
  hasServiceWorker: boolean;
};

/**
 * Service workers only run in production over HTTPS, with localhost as the
 * developer exception. The dev server must keep running without caching so hot
 * reloads are never served stale.
 */
export function shouldRegisterServiceWorker({
  env,
  protocol,
  hostname,
  hasServiceWorker,
}: ServiceWorkerEnvironment): boolean {
  if (!hasServiceWorker) return false;
  if (env !== 'production') return false;
  if (protocol === 'https:') return true;
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPad|iPhone|iPod/i.test(userAgent)) return true;
  // iPadOS reports a desktop Safari user agent but exposes touch points.
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

export function isStandaloneDisplayMode(
  matchesStandaloneDisplay: boolean,
  navigatorStandalone?: boolean,
): boolean {
  return Boolean(matchesStandaloneDisplay || navigatorStandalone);
}
