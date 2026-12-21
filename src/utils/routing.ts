import { PAGE_META, ROLE_ALLOWED_PAGES } from '../data/dictionaries';
import type { PageId, UserRole } from '../types/arapena';

export const ACTIVE_PAGE_KEY = 'arapena_active_page_v1';

const VALID_PAGES = new Set<string>(Object.keys(PAGE_META));

export function isValidPageId(value: string | null | undefined): value is PageId {
  return Boolean(value && VALID_PAGES.has(value));
}

export function getDefaultPageForRole(role: UserRole): PageId {
  return role === 'Admin Dinas' ? 'admin-sekolah' : 'dashboard';
}

export function resolveAllowedPage(page: PageId, role: UserRole): PageId {
  const allowed = ROLE_ALLOWED_PAGES[role] || ROLE_ALLOWED_PAGES['Operator Sekolah'];
  if (allowed.includes(page)) return page;
  return getDefaultPageForRole(role);
}

export function readPageFromLocation(): PageId | null {
  if (typeof window === 'undefined') return null;

  const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (rawPath && rawPath !== 'login' && isValidPageId(rawPath)) {
    return rawPath;
  }

  const rawHash = window.location.hash.replace(/^#\/?\/?|\/+$/g, '').toLowerCase();
  if (rawHash && rawHash !== 'login' && isValidPageId(rawHash)) {
    return rawHash;
  }

  return null;
}

export function readStoredActivePage(): PageId | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem(ACTIVE_PAGE_KEY);
    if (isValidPageId(saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function saveActivePage(page: PageId): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACTIVE_PAGE_KEY, page);
  } catch {
    // Ignore storage access errors
  }
}

export function clearActivePage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_PAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function getInitialActivePage(role: UserRole, profileComplete: boolean): PageId {
  const candidate =
    readPageFromLocation() || readStoredActivePage() || getDefaultPageForRole(role);
  const allowedPage = resolveAllowedPage(candidate, role);
  if (allowedPage === 'upload' && !profileComplete) {
    return 'sekolah';
  }
  return allowedPage;
}

export function syncUrlToPage(page: PageId, replace = false): void {
  if (typeof window === 'undefined') return;
  saveActivePage(page);

  const targetPath = `/${page}`;
  if (window.location.pathname === targetPath && !window.location.hash) {
    return;
  }

  try {
    const search = window.location.search || '';
    const nextUrl = `${targetPath}${search}`;
    if (replace) {
      window.history.replaceState({ page }, '', nextUrl);
    } else {
      window.history.pushState({ page }, '', nextUrl);
    }
  } catch {
    // Fallback to hash routing if pushState is restricted
    const targetHash = `#/${page}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }
}

export function syncUrlToLogin(): void {
  if (typeof window === 'undefined') return;
  clearActivePage();
  try {
    if (window.location.pathname !== '/login' || window.location.hash) {
      window.history.replaceState({ page: 'login' }, '', '/login');
    }
  } catch {
    if (window.location.hash !== '#/login') {
      window.location.hash = '#/login';
    }
  }
}
