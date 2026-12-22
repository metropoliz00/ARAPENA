import { DEFAULT_BOSP_CONFIG } from '../data/dictionaries';
import type { BospConfig, SchoolWorkspace } from '../types/arapena';

export const YEAR_WS_BACKUP_PREFIX = 'ws_';

/**
 * Composite key identifying a school workspace for a specific anggaran year.
 */
export function getWorkspaceKey(npsn: string, tahun: string): string {
  const cleanNpsn = (npsn || '').trim();
  const cleanTahun = (tahun || '2026').trim();
  return `${cleanNpsn}::${cleanTahun}`;
}

/**
 * Parse a schoolDataMap key into npsn and optional tahun.
 * Legacy keys without "::" return tahun: undefined.
 */
export function parseWorkspaceKey(key: string): { npsn: string; tahun?: string } {
  const trimmed = (key || '').trim();
  const idx = trimmed.indexOf('::');
  if (idx === -1) {
    return { npsn: trimmed, tahun: undefined };
  }
  const npsn = trimmed.slice(0, idx).trim();
  const tahun = trimmed.slice(idx + 2).trim();
  return { npsn, tahun: tahun || undefined };
}

/**
 * Deterministic ID for storing a per-(npsn, tahun) workspace snapshot inside arapena_backup.
 */
export function getYearSnapshotBackupId(npsn: string, tahun: string): string {
  const cleanNpsn = (npsn || '').trim();
  const cleanTahun = (tahun || '2026').trim();
  return `${YEAR_WS_BACKUP_PREFIX}${cleanNpsn}_${cleanTahun}`;
}

/**
 * Returns true if the workspace contains any uploaded Excel data or derived planning rows.
 */
export function workspaceHasData(ws?: Partial<SchoolWorkspace> | null): boolean {
  if (!ws) return false;
  return Boolean(
    ws.uploadedFile ||
      (Array.isArray(ws.indicators) && ws.indicators.length > 0) ||
      (Array.isArray(ws.laporanRapor) && ws.laporanRapor.length > 0) ||
      (Array.isArray(ws.benahi) && ws.benahi.length > 0) ||
      (Array.isArray(ws.rkjm) && ws.rkjm.length > 0) ||
      (Array.isArray(ws.rkjp) && ws.rkjp.length > 0) ||
      (Array.isArray(ws.rkt) && ws.rkt.length > 0) ||
      (Array.isArray(ws.arkas) && ws.arkas.length > 0)
  );
}

/**
 * Create a completely empty workspace for a school/year that has no uploaded Excel file yet.
 */
export function createEmptyWorkspace(
  tahun: string,
  options?: { logo?: string; bospConfig?: BospConfig }
): SchoolWorkspace {
  return {
    tahun,
    indicators: [],
    laporanRapor: undefined,
    laporanRaporMeta: undefined,
    uploadedFile: undefined,
    benahi: [],
    benahiSaved: false,
    benahiSavedAt: undefined,
    rkjm: [],
    rkjp: [],
    rkt: [],
    arkas: [],
    bospConfig: options?.bospConfig || { ...DEFAULT_BOSP_CONFIG },
    logo: options?.logo,
  };
}

/**
 * Resolve the workspace strictly for (npsn, tahun).
 * Never leaks data from another year: if no saved data exists for that year, returns an empty workspace.
 */
export function resolveWorkspaceForSchoolYear(
  schoolDataMap: Record<string, SchoolWorkspace>,
  npsn: string,
  tahun: string,
  options?: {
    fallbackLogo?: string;
    fallbackBospConfig?: BospConfig;
    /** Only used for migrating an old untagged legacy key on initial load/login — never when switching years */
    allowUntaggedLegacy?: boolean;
  }
): SchoolWorkspace {
  const cleanNpsn = (npsn || '').trim();
  const cleanTahun = (tahun || '2026').trim();

  if (!cleanNpsn) {
    return createEmptyWorkspace(cleanTahun, {
      logo: options?.fallbackLogo,
      bospConfig: options?.fallbackBospConfig,
    });
  }

  const exactKey = getWorkspaceKey(cleanNpsn, cleanTahun);
  const exact = schoolDataMap[exactKey];
  if (exact) {
    return {
      ...exact,
      tahun: cleanTahun,
      rkjp: exact.rkjp || [],
      bospConfig: exact.bospConfig || options?.fallbackBospConfig || { ...DEFAULT_BOSP_CONFIG },
    };
  }

  const legacy = schoolDataMap[cleanNpsn];
  if (legacy) {
    const legacyYear = (legacy.tahun || '').trim();
    const matchesYear =
      legacyYear === cleanTahun || (Boolean(options?.allowUntaggedLegacy) && !legacyYear);
    if (matchesYear) {
      return {
        ...legacy,
        tahun: cleanTahun,
        rkjp: legacy.rkjp || [],
        bospConfig: legacy.bospConfig || options?.fallbackBospConfig || { ...DEFAULT_BOSP_CONFIG },
      };
    }
  }

  return createEmptyWorkspace(cleanTahun, {
    logo: options?.fallbackLogo,
    bospConfig: options?.fallbackBospConfig,
  });
}
