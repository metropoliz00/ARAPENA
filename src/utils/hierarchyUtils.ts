export interface IndicatorHierarchyInfo {
  rawCode: string;
  normalizedCode: string;
  dimensi: string;
  segments: number[];
  depth: number;
  parentCode: string;
  restText: string;
}

const LEADING_CODE_RE = /^\s*([A-E])\.?(\d+(?:\.\d+)*)(?=$|[\s.)\]\-–:])\s*[-–:.]?\s*(.*)$/i;

/**
 * Mengurai kode indikator di awal teks (mis. "A1", "A.1", "A.1.2", "D.1.3")
 * untuk menentukan hierarki induk -> sub-indikator turunan ke bawah.
 */
export function parseIndicatorCode(text: string): IndicatorHierarchyInfo | null {
  const cleaned = String(text || '').replace(/\r\n/g, ' ').trim();
  if (!cleaned) return null;
  const match = cleaned.match(LEADING_CODE_RE);
  if (!match) return null;

  const rawCode = `${match[1].toUpperCase()}${match[2].includes('.') ? '.' : ''}${match[2]}`;
  const dimensi = match[1].toUpperCase();
  const segments = match[2]
    .split('.')
    .map((s) => parseInt(s, 10))
    .filter((n) => Number.isFinite(n));

  if (segments.length === 0) return null;

  const normalizedCode = `${dimensi}.${segments.join('.')}`;
  const depth = Math.max(0, segments.length - 1);
  const parentCode =
    segments.length > 1 ? `${dimensi}.${segments.slice(0, -1).join('.')}` : '';

  return {
    rawCode,
    normalizedCode,
    dimensi,
    segments,
    depth,
    parentCode,
    restText: (match[3] || '').trim(),
  };
}

function compareHierarchyInfo(a: IndicatorHierarchyInfo, b: IndicatorHierarchyInfo): number {
  if (a.dimensi !== b.dimensi) return a.dimensi.localeCompare(b.dimensi);
  const maxLen = Math.max(a.segments.length, b.segments.length);
  for (let i = 0; i < maxLen; i++) {
    const av = a.segments[i];
    const bv = b.segments[i];
    if (av === undefined) return -1;
    if (bv === undefined) return 1;
    if (av !== bv) return av - bv;
  }
  return 0;
}

/**
 * Mengurutkan baris tabel secara stabil agar sub-indikator (mis. A.1.1, A.1.2)
 * selalu tampil berurutan tepat di bawah induknya (A.1) sebagai turunan ke bawah.
 */
export function sortRowsHierarchically<T>(items: T[], getCodeText: (item: T) => string): T[] {
  const indexed = items.map((item, index) => ({
    item,
    index,
    info: parseIndicatorCode(getCodeText(item)),
  }));

  indexed.sort((a, b) => {
    if (a.info && b.info) {
      const cmp = compareHierarchyInfo(a.info, b.info);
      if (cmp !== 0) return cmp;
      return a.index - b.index;
    }
    if (a.info && !b.info) return -1;
    if (!a.info && b.info) return 1;
    return a.index - b.index;
  });

  return indexed.map((entry) => entry.item);
}
