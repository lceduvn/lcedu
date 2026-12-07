/**
 * Helpers for /beta hub and /beta/<original-path> routing
 * without disrupting existing AdminEduApp / TeacherEduApp routes.
 */

export function isBetaHubRoute(pathname?: string): boolean {
  const p = (pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/'))
    .toLowerCase()
    .replace(/\/+$/, '') || '/';
  return p === '/beta';
}

export function stripBetaPrefix(pathname: string): string {
  const cleaned = (pathname || '/').replace(/\/+$/, '') || '/';
  if (cleaned === '/beta') return '/beta';
  if (cleaned.toLowerCase().startsWith('/beta/')) {
    return cleaned.slice(5) || '/';
  }
  return cleaned;
}

export function buildBetaUrl(pathOrUrl: string): string {
  if (typeof window === 'undefined') {
    const clean = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
    return clean.startsWith('/beta') ? clean : `/beta${clean}`;
  }
  const url = new URL(pathOrUrl, window.location.origin);
  if (!url.pathname.toLowerCase().startsWith('/beta')) {
    url.pathname = `/beta${url.pathname.startsWith('/') ? '' : '/'}${url.pathname}`;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function isBetaExamRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const { pathname, search, hash } = window.location;
  const lower = pathname.toLowerCase();
  if (lower.startsWith('/beta/')) return true;
  if (new URLSearchParams(search).get('beta') === '1') return true;
  if (hash.includes('beta')) return true;
  return false;
}

export function setBetaExamRoute(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (enabled) {
    if (!url.pathname.toLowerCase().startsWith('/beta')) {
      url.pathname = `/beta${url.pathname.startsWith('/') ? '' : '/'}${url.pathname}`;
    }
    url.searchParams.delete('beta');
  } else {
    url.pathname = stripBetaPrefix(url.pathname);
    url.searchParams.delete('beta');
  }
  window.history.replaceState({}, '', url.toString());
}
