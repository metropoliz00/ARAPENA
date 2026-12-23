import * as XLSX from 'xlsx';
import type {
  AppState,
  ArkasAkunBelanja,
  ArkasItem,
  BenahiItem,
  IndicatorItem,
  JenisBelanja,
  KamusArkasItem,
  KamusBarangItem,
  LaporanRaporMeta,
  PrioritasLevel,
  RkjmItem,
  RkjpItem,
  RktItem,
  SchoolProfile,
  StandarNasionalInfo,
  StandarNasionalKode,
} from '../types/arapena';
import {
  KAMUS_INDIKATOR,
  KAMUS_KODE_ARKAS,
  KAMUS_KODE_BARANG,
  STANDAR_NASIONAL_LIST,
} from '../data/dictionaries';
import { enrichRktItemWithIndicators } from './rktGenerator';

export function formatRupiah(num: number | string | undefined): string {
  const val = Number(num) || 0;
  return 'Rp ' + val.toLocaleString('id-ID');
}

export function normalizeStatus(rawStatus: unknown): 'Baik' | 'Sedang' | 'Kurang' {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (!s) return 'Sedang';
  if (
    s.includes('di bawah') ||
    s.includes('jauh di bawah') ||
    s.includes('kurang') ||
    s.includes('rendah') ||
    s.includes('perlu intervensi')
  ) {
    return 'Kurang';
  }
  if (s.includes('baik') || s.includes('di atas') || s.includes('mencapai') || s.includes('tinggi')) {
    return 'Baik';
  }
  if (s.includes('sedang') || s.includes('cukup')) {
    return 'Sedang';
  }
  return 'Sedang';
}

/**
 * Hitung prioritas Program Benahi berdasarkan warna/status capaian dan skor:
 * - Merah (Kurang) => Tinggi
 * - Orange (Sedang) atau skor < 70 => Sedang
 * - Hijau (Baik) dan skor >= 70 => Rendah
 */
export function computeBenahiPriority(status?: string, skor?: number): PrioritasLevel {
  const hasRawStatus = Boolean(status && String(status).trim());
  const norm = hasRawStatus ? normalizeStatus(status) : undefined;
  const hasValidSkor = skor !== undefined && Number.isFinite(skor) && skor > 0;

  if (norm === 'Kurang') return 'Tinggi';
  if (norm === 'Sedang') return 'Sedang';
  if (hasValidSkor && skor < 70) return 'Sedang';
  if (norm === 'Baik') return 'Rendah';
  return hasValidSkor && skor >= 70 ? 'Rendah' : 'Sedang';
}

export function findKamusIndikator(kodeOrText: string) {
  if (!kodeOrText) return null;
  const s = kodeOrText.trim().toLowerCase();
  return (
    KAMUS_INDIKATOR.find(
      (k) =>
        k.kode.toLowerCase() === s ||
        s.startsWith(k.kode.toLowerCase() + ' ') ||
        s.includes(k.nama.toLowerCase())
    ) || null
  );
}

export function findKamusArkas(kode: string, list: KamusArkasItem[] = KAMUS_KODE_ARKAS) {
  if (!kode) return null;
  const clean = kode.trim().toLowerCase();
  return list.find((k) => k.kode.toLowerCase() === clean) || null;
}

export function findKamusBarangByKode(
  kodeBarang: string,
  list: KamusBarangItem[] = KAMUS_KODE_BARANG
): KamusBarangItem | null {
  if (!kodeBarang) return null;
  const clean = kodeBarang.trim().toLowerCase();
  return list.find((b) => b.kodeBarang.trim().toLowerCase() === clean) || null;
}

export function findKamusBarangByArkas(
  kodeArkas: string,
  list: KamusBarangItem[] = KAMUS_KODE_BARANG,
  activityText?: string
): KamusBarangItem | null {
  if (!kodeArkas && !activityText) return null;
  const clean = (kodeArkas || '').trim().toLowerCase();
  const q = (activityText || '').toLowerCase();
  const isFoodWanted = /\b(makan|minum|konsumsi|snack|katering|nasi\s*kotak|jamuan)\b/.test(q);

  const isFood = (b: KamusBarangItem) =>
    b.kategori === 'Konsumsi Kegiatan' ||
    /\b(makanan|minuman|konsumsi)\b/.test(b.namaBarang.toLowerCase()) ||
    /\b(makanan|minuman)\b/.test((b.rekeningBelanja || '').toLowerCase());

  const tokens = q
    ? q
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 4)
    : [];

  const pickBest = (pool: KamusBarangItem[]): KamusBarangItem | null => {
    if (!pool.length) return null;
    if (tokens.length > 0) {
      let bestMatch: KamusBarangItem | null = null;
      let bestScore = 0;
      for (const b of pool) {
        if (!isFoodWanted && isFood(b)) continue;
        const bText = `${b.namaBarang} ${b.rekeningBelanja || ''} ${b.kategori || ''}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (bText.includes(t)) score++;
        }
        if (score > bestScore) {
          bestScore = score;
          bestMatch = b;
        }
      }
      if (bestMatch && bestScore > 0) return bestMatch;
    }
    const nonFood = pool.find((b) => !isFood(b));
    if (!isFoodWanted && nonFood) return nonFood;
    return pool[0];
  };

  // 1. Prioritas tertinggi: barang yang kodeArkas-nya cocok PERSIS dengan kegiatan
  if (clean) {
    const exacts = list.filter((b) => (b.kodeArkas || '').trim().toLowerCase() === clean);
    if (exacts.length > 0) {
      return pickBest(exacts);
    }

    // 2. Prioritas kedua: prefix komponen 2 segmen (mis. "05.02" atau "04.06")
    const prefix2 = clean.split('.').slice(0, 2).join('.');
    if (prefix2 && prefix2 !== clean) {
      const matches2 = list.filter((b) => {
        const bk = (b.kodeArkas || '').trim().toLowerCase();
        return bk === prefix2 || bk.startsWith(prefix2 + '.');
      });
      if (matches2.length > 0) {
        return pickBest(matches2);
      }
    }
  }

  // 3. Jika tidak ada kecocokan kodeArkas tepat, cari kecocokan kata kunci di seluruh daftar
  if (tokens.length > 0) {
    let bestMatch: KamusBarangItem | null = null;
    let bestScore = 0;
    for (const b of list) {
      if (!isFoodWanted && isFood(b)) continue;
      const bText = `${b.namaBarang} ${b.rekeningBelanja || ''} ${b.kategori || ''}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (bText.includes(t)) score++;
      }
      if (clean && b.kodeArkas && b.kodeArkas.trim().toLowerCase().startsWith(clean.split('.')[0] + '.')) {
        score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestMatch = b;
      }
    }
    if (bestMatch && bestScore > 0) return bestMatch;
  }

  // 4. Fallback Standar 1 segmen (mis. "02.*", "03.*", "04.*", "05.*", "06.*", "07.*", "08.*")
  const prefix1 = clean.split('.')[0];
  if (prefix1) {
    const matches1 = list.filter((b) => (b.kodeArkas || '').trim().toLowerCase().startsWith(prefix1 + '.'));
    if (matches1.length > 0) {
      return pickBest(matches1);
    }
  }

  const defaultNonFood = list.find((b) => !isFood(b));
  return defaultNonFood || list[0] || null;
}

export interface ParsedRaporResult {
  sheetName: string;
  availableSheets: string[];
  enrichedFromSheet?: string;
  totalRowsRead: number;
  indicators: IndicatorItem[];
  laporanRapor?: IndicatorItem[];
  laporanRaporMeta?: LaporanRaporMeta;
  benahi: BenahiItem[];
  rkt: RktItem[];
  rkjm: RkjmItem[];
}

interface ScoreLookupEntry {
  skor: number;
  status: 'Baik' | 'Sedang' | 'Kurang';
  satuan: string;
  nama?: string;
  skorLalu?: number;
  perubahan?: number;
  perubahanTeks?: string;
  arahPerubahan?: 'naik' | 'turun' | 'tetap';
  rentangNilai?: string;
  definisiCapaian?: string;
}

function normalizeSheetName(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanCellText(val: unknown): string {
  return String(val ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractKodeFromText(txt: string): string {
  const m = String(txt || '').match(/(?:^|[\s([\-–:])([A-E]\.?\d+(?:\.\d+)?)(?=$|[\s.)\]\-–:])/i);
  if (!m) return '';
  return m[1].toUpperCase().replace(/^([A-E])(\d)/, '$1.$2');
}

function cleanNamaFromKode(txt: string, kode: string): string {
  let s = cleanCellText(txt).replace(/\n+/g, ' ');
  if (kode) {
    const escaped = kode.replace(/\./g, '\\.');
    const compact = kode.replace(/\./g, '');
    s = s.replace(new RegExp(`^(?:${escaped}|${compact})\\s*[-–:.]?\\s*`, 'i'), '').trim();
  }
  // Hilangkan keterangan skor/status yang kadang menempel dalam kurung di akhir Identifikasi
  s = s.replace(/\s*\((?:skor|nilai|capaian)[^)]*\)\s*$/i, '').trim();
  return s;
}

function parseNumericScore(raw: unknown, numFmt?: string): { skor: number; satuan: string; valid: boolean } {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return { skor: 0, satuan: '', valid: false };
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const isPercentFmt = Boolean(numFmt && numFmt.includes('%'));
    if (isPercentFmt && raw >= 0 && raw <= 1.0001) {
      return { skor: Math.round(raw * 10000) / 100, satuan: '%', valid: true };
    }
    if (isPercentFmt) {
      return { skor: Math.round(raw * 100) / 100, satuan: '%', valid: true };
    }
    return { skor: Math.round(raw * 100) / 100, satuan: '', valid: true };
  }
  const str = String(raw).trim();
  if (/^(tidak tersedia|n\/?a|-|–|—)$/i.test(str)) {
    return { skor: 0, satuan: '', valid: false };
  }
  const hasPercent = str.includes('%');
  // Tangani format desimal Indonesia (61,11) atau titik (61.11)
  const normalized = str.includes(',') && !str.includes('.') ? str.replace(',', '.') : str.replace(/,(?=\d{1,2}\b)/, '.');
  const m = normalized.match(/-?\d+(?:\.\d+)?/);
  if (!m) return { skor: 0, satuan: '', valid: false };
  const val = parseFloat(m[0]);
  if (!Number.isFinite(val)) return { skor: 0, satuan: '', valid: false };
  return { skor: Math.round(val * 100) / 100, satuan: hasPercent ? '%' : '', valid: true };
}

function isNonDataFooterRow(text: string): boolean {
  const s = text.trim().toLowerCase();
  if (!s) return false;
  return (
    s.startsWith('catatan:') ||
    s.startsWith('catatan ') ||
    s.startsWith('sumber:') ||
    s.startsWith('keterangan:') ||
    s.startsWith('petunjuk:') ||
    s.startsWith('*') ||
    s === 'total' ||
    s === 'rata-rata'
  );
}

/**
 * Ekstrak matriks nilai sekaligus URL hyperlink dan format angka per sel,
 * serta perluas semua sel yang di-merge (!merges) agar nilai Identifikasi / Akar Masalah
 * pada baris lanjutan tidak hilang.
 */
function readSheetWithMerges(sheet: XLSX.WorkSheet): {
  values: unknown[][];
  links: string[][];
  formats: string[][];
} {
  const ref = sheet['!ref'];
  if (!ref) return { values: [], links: [], formats: [] };
  const range = XLSX.utils.decode_range(ref);
  const maxRows = Math.min(range.e.r - range.s.r + 1, 2000);
  const maxCols = Math.min(range.e.c - range.s.c + 1, 60);

  const values: unknown[][] = Array.from({ length: maxRows }, () => Array(maxCols).fill(''));
  const links: string[][] = Array.from({ length: maxRows }, () => Array(maxCols).fill(''));
  const formats: string[][] = Array.from({ length: maxRows }, () => Array(maxCols).fill(''));

  for (let r = 0; r < maxRows; r++) {
    for (let c = 0; c < maxCols; c++) {
      const addr = XLSX.utils.encode_cell({ r: range.s.r + r, c: range.s.c + c });
      const cell = sheet[addr];
      if (!cell) continue;
      values[r][c] = cell.v !== undefined ? cell.v : cell.w ?? '';
      formats[r][c] = cell.z ? String(cell.z) : '';
      if (cell.l && cell.l.Target) {
        links[r][c] = String(cell.l.Target).trim();
      } else if (typeof cell.w === 'string' && /^https?:\/\//i.test(cell.w.trim())) {
        links[r][c] = cell.w.trim();
      }
    }
  }

  // Isi seluruh sel dalam area merge dengan nilai sel kiri-atasnya
  const merges = sheet['!merges'] || [];
  for (const merge of merges) {
    const startR = merge.s.r - range.s.r;
    const endR = Math.min(merge.e.r - range.s.r, maxRows - 1);
    const startC = merge.s.c - range.s.c;
    const endC = Math.min(merge.e.c - range.s.c, maxCols - 1);
    if (startR < 0 || startC < 0 || startR >= maxRows || startC >= maxCols) continue;

    const topVal = values[startR][startC];
    const topLink = links[startR][startC];
    const topFmt = formats[startR][startC];
    for (let r = startR; r <= endR; r++) {
      for (let c = startC; c <= endC; c++) {
        if (r === startR && c === startC) continue;
        if (String(values[r][c] ?? '').trim() === '') values[r][c] = topVal;
        if (!links[r][c] && topLink) links[r][c] = topLink;
        if (!formats[r][c] && topFmt) formats[r][c] = topFmt;
      }
    }
  }

  return { values, links, formats };
}

/**
 * Pembaca Excel cepat tanpa batas baris (mendukung puluhan ribu hingga ratusan ribu baris)
 * untuk kamus Kode ARKAS dan Kode Barang Modal/Jasa.
 */
function readSheetValuesFast(sheet: XLSX.WorkSheet): unknown[][] {
  const ref = sheet['!ref'];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const values = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
    raw: true,
  });

  const merges = sheet['!merges'];
  if (merges && merges.length > 0 && values.length > 0) {
    for (const merge of merges) {
      const startR = merge.s.r - range.s.r;
      const endR = Math.min(merge.e.r - range.s.r, values.length - 1);
      const startC = merge.s.c - range.s.c;
      const endC = merge.e.c - range.s.c;
      if (startR < 0 || startC < 0 || startR >= values.length) continue;

      const topRow = values[startR];
      if (!topRow) continue;
      const topVal = topRow[startC];
      if (topVal === undefined || topVal === null || String(topVal).trim() === '') continue;

      for (let r = startR; r <= endR; r++) {
        let row = values[r];
        if (!row) {
          row = [];
          values[r] = row;
        }
        for (let c = startC; c <= endC; c++) {
          if (r === startR && c === startC) continue;
          const cur = row[c];
          if (cur === undefined || cur === null || String(cur).trim() === '') {
            row[c] = topVal;
          }
        }
      }
    }
  }

  return values;
}

function findColIdx(headers: string[], patterns: RegExp[], exclude?: RegExp): number {
  for (const pat of patterns) {
    const idx = headers.findIndex((h) => h && pat.test(h) && (!exclude || !exclude.test(h)));
    if (idx !== -1) return idx;
  }
  return -1;
}

function findAllColIndices(headers: string[], pattern: RegExp, exclude?: RegExp): number[] {
  const result: number[] = [];
  headers.forEach((h, i) => {
    if (h && pattern.test(h) && (!exclude || !exclude.test(h))) {
      result.push(i);
    }
  });
  return result;
}

function chooseRekomPrioritasSheet(sheetNames: string[], preferredSheet?: string): string {
  if (preferredSheet && sheetNames.includes(preferredSheet)) return preferredSheet;

  const normalized = sheetNames.map((raw) => ({ raw, norm: normalizeSheetName(raw) }));

  // 1. Paling akurat: mengandung "rekom" dan "prioritas" (mis. "2. Rekomendasi Prioritas", "2 REKOM PRIORITAS")
  const exact = normalized.find(
    (s) => s.norm.includes('rekom') && s.norm.includes('prioritas')
  );
  if (exact) return exact.raw;

  // 2. Mengandung "prioritas" selain panduan/petunjuk
  const prio = normalized.find(
    (s) => s.norm.includes('prioritas') && !s.norm.includes('panduan') && !s.norm.includes('petunjuk')
  );
  if (prio) return prio.raw;

  // 3. Mengandung "rekom" (bila hanya ada 1 sheet rekomendasi)
  const rekom = normalized.find(
    (s) => s.norm.includes('rekom') && !s.norm.includes('panduan') && !s.norm.includes('petunjuk')
  );
  if (rekom) return rekom.raw;

  // 4. Fallback sheet ke-2 atau ke-1
  return sheetNames[1] || sheetNames[0];
}

function formatDeltaNumber(val: number, unit: string): string {
  const rounded = Math.round(val * 100) / 100;
  const absStr = Math.abs(rounded).toLocaleString('id-ID', {
    minimumFractionDigits: Math.abs(rounded) % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
  if (rounded > 0) return `+${absStr}${unit}`;
  if (rounded < 0) return `-${absStr}${unit}`;
  return `0${unit}`;
}

function parseDeltaChange(
  raw: unknown,
  numFmt: string | undefined,
  skorIni: number | undefined,
  skorLalu: number | undefined,
  skorSatuan: string
): {
  perubahan?: number;
  perubahanTeks?: string;
  arahPerubahan?: 'naik' | 'turun' | 'tetap';
} {
  const rawStr = cleanCellText(raw).replace(/\n+/g, ' ');
  const lower = rawStr.toLowerCase();

  // Tangani nilai numerik langsung dari Excel
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const isPercentFmt = Boolean(numFmt && numFmt.includes('%'));
    let val = raw;
    if (isPercentFmt && Math.abs(raw) <= 2) {
      val = raw * 100;
    }
    const rounded = Math.round(val * 100) / 100;
    const arah: 'naik' | 'turun' | 'tetap' =
      rounded > 0.001 ? 'naik' : rounded < -0.001 ? 'turun' : 'tetap';
    const unit = isPercentFmt ? '%' : skorSatuan || '';
    return {
      perubahan: rounded,
      perubahanTeks: arah === 'tetap' ? 'Tetap' : formatDeltaNumber(rounded, unit),
      arahPerubahan: arah,
    };
  }

  // Tangani teks eksplisit dari sheet Laporan Rapor Kemendikdasmen (mis. "Naik 12,5%", "Turun 3,2", "Tetap", "Naik 1,50")
  if (
    rawStr &&
    !/^(tidak tersedia|belum tersedia|belum ada data|n\/?a|-|–|—)$/i.test(rawStr)
  ) {
    const hasPercent = rawStr.includes('%');
    const isExplicitNaik = /\b(naik|meningkat|bertambah|plus)\b/.test(lower);
    const isExplicitTurun = /\b(turun|menurun|berkurang|minus)\b/.test(lower);
    const isExplicitTetap = /\b(tetap|stabil|tidak berubah|sama)\b/.test(lower);

    const normalized =
      rawStr.includes(',') && !rawStr.includes('.')
        ? rawStr.replace(',', '.')
        : rawStr.replace(/,(?=\d{1,2}\b)/, '.');
    const numMatch = normalized.match(/([+-])?\s*(\d+(?:\.\d+)?)/);

    if (numMatch) {
      const sign = numMatch[1];
      let val = parseFloat(numMatch[2]);
      if (Number.isFinite(val)) {
        if (isExplicitTurun || sign === '-') val = -Math.abs(val);
        else if (isExplicitNaik || sign === '+') val = Math.abs(val);
        const rounded = Math.round(val * 100) / 100;
        const arah: 'naik' | 'turun' | 'tetap' =
          rounded > 0.001
            ? 'naik'
            : rounded < -0.001
              ? 'turun'
              : 'tetap';
        const unit = hasPercent ? '%' : '';
        return {
          perubahan: rounded,
          perubahanTeks:
            arah === 'tetap' ? 'Tetap' : formatDeltaNumber(rounded, unit),
          arahPerubahan: arah,
        };
      }
    }

    if (isExplicitTetap) {
      return { perubahan: 0, perubahanTeks: 'Tetap', arahPerubahan: 'tetap' };
    }
    if (isExplicitNaik) {
      return { perubahanTeks: rawStr, arahPerubahan: 'naik' };
    }
    if (isExplicitTurun) {
      return { perubahanTeks: rawStr, arahPerubahan: 'turun' };
    }
  }

  // Fallback: hitung selisih langsung bila skor tahun ini & tahun lalu tersedia
  if (
    skorIni !== undefined &&
    Number.isFinite(skorIni) &&
    skorLalu !== undefined &&
    Number.isFinite(skorLalu)
  ) {
    const diff = Math.round((skorIni - skorLalu) * 100) / 100;
    const arah: 'naik' | 'turun' | 'tetap' =
      diff > 0.001 ? 'naik' : diff < -0.001 ? 'turun' : 'tetap';
    return {
      perubahan: diff,
      perubahanTeks:
        arah === 'tetap' ? 'Tetap' : formatDeltaNumber(diff, skorSatuan || ''),
      arahPerubahan: arah,
    };
  }

  return {};
}

function extractLaporanRaporFromSheet(
  sheet: XLSX.WorkSheet,
  sheetName: string
): {
  items: IndicatorItem[];
  meta: LaporanRaporMeta;
} {
  const { values, formats } = readSheetWithMerges(sheet);
  if (!values.length) return { items: [], meta: { sheetName } };

  let bestRow = -1;
  let bestScore = 0;
  let bestCols: {
    kode: number;
    nama: number;
    skor: number;
    skorLalu: number;
    perubahan: number;
    status: number;
    rentang: number;
    definisi: number;
    tahunIni?: string;
    tahunLalu?: string;
  } | null = null;

  for (let r = 0; r < Math.min(values.length, 30); r++) {
    const headers = values[r].map((c) => cleanCellText(c).toLowerCase().replace(/\n+/g, ' '));
    const kode = findColIdx(headers, [/^kode(\s*indikator)?$/, /nomor/, /^no\.?$/]);
    const nama = findColIdx(headers, [
      /^indikator$/,
      /nama\s*indikator/,
      /indikator\s*rapor/,
      /sub\s*indikator/,
    ]);

    // Pilih seluruh kolom skor numerik (hindari perubahan/delta/selisih/rentang/definisi/label/status)
    const skorCandidates = findAllColIndices(
      headers,
      /(^skor\b|\bnilai\b|capaian\s*20\d\d|skor\s*rapor|skor\s*tahun)/,
      /(perubahan|delta|selisih|naik|turun|persentase\s*perubahan|rentang|definisi|label|status|kategori|peringkat)/
    );

    let skor = -1;
    let skorLalu = -1;
    let tahunIni: string | undefined;
    let tahunLalu: string | undefined;

    if (skorCandidates.length >= 2) {
      const sorted = skorCandidates
        .map((idx) => {
          const h = headers[idx];
          const ym = h.match(/20(\d{2})/);
          const isLalu = /lalu|sebelumnya|awal|lama/.test(h);
          return {
            idx,
            year: ym ? parseInt(ym[0], 10) : isLalu ? -1 : 0,
            yearStr: ym ? ym[0] : undefined,
          };
        })
        .sort((a, b) => b.year - a.year);
      skor = sorted[0].idx;
      tahunIni = sorted[0].yearStr;
      skorLalu = sorted[1].idx;
      tahunLalu = sorted[1].yearStr;
    } else if (skorCandidates.length === 1) {
      skor = skorCandidates[0];
      const ym = headers[skor].match(/20(\d{2})/);
      if (ym) tahunIni = ym[0];
    }

    // Jika skorLalu belum terdeteksi dari skorCandidates, cari kolom khusus tahun lalu
    if (skorLalu === -1) {
      const laluIdx = findColIdx(
        headers,
        [/skor\s*(tahun\s*lalu|sebelumnya|20\d\d)/, /nilai\s*(tahun\s*lalu|sebelumnya)/, /tahun\s*lalu/],
        /(perubahan|delta|selisih|naik|turun|label|status|kategori|rentang|definisi)/
      );
      if (laluIdx !== -1 && laluIdx !== skor) {
        skorLalu = laluIdx;
        const ym = headers[laluIdx].match(/20(\d{2})/);
        if (ym) tahunLalu = ym[0];
      }
    }

    // Kolom perubahan / kenaikan / penurunan / persentase naik turun
    const perubahan = findColIdx(
      headers,
      [
        /perubahan\s*skor/,
        /perubahan\s*nilai/,
        /persentase\s*(perubahan|naik|turun|kenaikan|penurunan)/,
        /perubahan\s*dari\s*tahun\s*lalu/,
        /kenaikan\s*\/?\s*penurunan/,
        /naik\s*\/?\s*turun/,
        /perubahan/,
        /delta/,
        /selisih/,
      ],
      /(label|status\s*perubahan|penjelasan|definisi|sumber)/
    );

    const status = findColIdx(headers, [
      /label\s*capaian/,
      /^capaian$/,
      /^status$/,
      /kategori/,
      /predikat/,
    ]);

    const rentang = findColIdx(headers, [/rentang\s*nilai/, /^rentang$/, /interval/]);
    const definisi = findColIdx(headers, [/definisi\s*capaian/, /deskripsi\s*capaian/, /definisi/, /penjelasan/]);

    const matchCount = [
      kode !== -1,
      nama !== -1,
      skor !== -1,
      status !== -1,
      perubahan !== -1 ? 1.5 : 0,
      skorLalu !== -1 ? 1 : 0,
    ].reduce<number>((sum, v) => sum + (typeof v === 'number' ? v : v ? 1 : 0), 0);

    const coreCount = [kode !== -1, nama !== -1, skor !== -1, status !== -1].filter(Boolean).length;
    if (coreCount >= 3 && matchCount > bestScore) {
      bestScore = matchCount;
      bestRow = r;
      bestCols = {
        kode,
        nama,
        skor,
        skorLalu,
        perubahan,
        status,
        rentang,
        definisi,
        tahunIni,
        tahunLalu,
      };
    }
  }

  if (bestRow === -1 || !bestCols) {
    return { items: [], meta: { sheetName } };
  }

  const items: IndicatorItem[] = [];
  const seenKode = new Set<string>();

  for (let r = bestRow + 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every((v) => cleanCellText(v) === '')) continue;

    const rawKode = bestCols.kode !== -1 ? cleanCellText(row[bestCols.kode]) : '';
    const rawNama = bestCols.nama !== -1 ? cleanCellText(row[bestCols.nama]) : '';
    const kode = extractKodeFromText(rawKode) || extractKodeFromText(rawNama);
    if (!kode) continue;

    const parsedScore =
      bestCols.skor !== -1
        ? parseNumericScore(row[bestCols.skor], formats[r][bestCols.skor])
        : { skor: 0, satuan: '', valid: false };

    const parsedLalu =
      bestCols.skorLalu !== -1
        ? parseNumericScore(row[bestCols.skorLalu], formats[r][bestCols.skorLalu])
        : { skor: 0, satuan: '', valid: false };

    const rawStatus = bestCols.status !== -1 ? cleanCellText(row[bestCols.status]) : '';
    if (!parsedScore.valid && !rawStatus) continue;

    const deltaInfo = parseDeltaChange(
      bestCols.perubahan !== -1 ? row[bestCols.perubahan] : undefined,
      bestCols.perubahan !== -1 ? formats[r][bestCols.perubahan] : undefined,
      parsedScore.valid ? parsedScore.skor : undefined,
      parsedLalu.valid ? parsedLalu.skor : undefined,
      parsedScore.satuan || parsedLalu.satuan
    );

    const rentangNilai =
      bestCols.rentang !== -1 ? cleanCellText(row[bestCols.rentang]).replace(/\n+/g, ' ') : '';
    const definisiCapaian =
      bestCols.definisi !== -1 ? cleanCellText(row[bestCols.definisi]) : '';

    if (seenKode.has(kode)) continue;
    seenKode.add(kode);

    const status = rawStatus
      ? normalizeStatus(rawStatus)
      : parsedScore.skor >= 75
        ? 'Baik'
        : parsedScore.skor >= 55
          ? 'Sedang'
          : 'Kurang';

    const cleanNama = cleanNamaFromKode(rawNama, kode) || kode;

    items.push({
      kode,
      nama: cleanNama,
      skor: parsedScore.valid ? parsedScore.skor : 0,
      satuan: parsedScore.satuan || parsedLalu.satuan,
      status,
      akar: definisiCapaian || '',
      ...(parsedLalu.valid ? { skorLalu: parsedLalu.skor } : {}),
      ...deltaInfo,
      ...(rentangNilai ? { rentangNilai } : {}),
      ...(definisiCapaian ? { definisiCapaian } : {}),
    });
  }

  return {
    items,
    meta: {
      sheetName,
      tahunIni: bestCols.tahunIni,
      tahunLalu: bestCols.tahunLalu,
    },
  };
}

/**
 * Bangun kamus Skor, Label Capaian, dan Persentase Perubahan (Naik/Turun) dari sheet Laporan Rapor
 * (mis. "1 LAPORAN", "Laporan Rapor", "Ringkasan") agar data delta & skor tahun lalu terbaca lengkap.
 */
function buildCrossSheetScoreLookup(
  wb: XLSX.WorkBook,
  excludeSheet: string
): {
  lookup: Map<string, ScoreLookupEntry>;
  sourceSheet?: string;
  laporanRapor: IndicatorItem[];
  laporanRaporMeta?: LaporanRaporMeta;
} {
  const lookup = new Map<string, ScoreLookupEntry>();
  const candidates = wb.SheetNames.filter((name) => {
    if (name === excludeSheet) return false;
    const norm = normalizeSheetName(name);
    if (norm.includes('panduan') || norm.includes('petunjuk') || norm.includes('definisi')) {
      return false;
    }
    return (
      norm.includes('laporan') ||
      norm.includes('ringkasan') ||
      norm.includes('capaian') ||
      norm.includes('rapor') ||
      norm.includes('data')
    );
  });

  // Urutkan agar sheet "Laporan" dicek paling dulu
  candidates.sort((a, b) => {
    const an = normalizeSheetName(a);
    const bn = normalizeSheetName(b);
    const score = (n: string) =>
      n.includes('laporan') ? 3 : n.includes('capaian') ? 2 : n.includes('ringkasan') ? 1 : 0;
    return score(bn) - score(an);
  });

  let sourceSheet: string | undefined;
  let laporanRapor: IndicatorItem[] = [];
  let laporanRaporMeta: LaporanRaporMeta | undefined;

  for (const name of candidates) {
    const sheet = wb.Sheets[name];
    if (!sheet) continue;
    const extracted = extractLaporanRaporFromSheet(sheet, name);
    if (!extracted.items.length) continue;

    for (const item of extracted.items) {
      if (!lookup.has(item.kode)) {
        lookup.set(item.kode, {
          skor: item.skor,
          status: normalizeStatus(item.status),
          satuan: item.satuan,
          nama: item.nama,
          skorLalu: item.skorLalu,
          perubahan: item.perubahan,
          perubahanTeks: item.perubahanTeks,
          arahPerubahan: item.arahPerubahan,
          rentangNilai: item.rentangNilai,
          definisiCapaian: item.definisiCapaian,
        });
      }
    }

    if (!sourceSheet) {
      sourceSheet = name;
      laporanRapor = extracted.items;
      laporanRaporMeta = extracted.meta;
    }
  }

  return { lookup, sourceSheet, laporanRapor, laporanRaporMeta };
}

interface DetectedHeader {
  rowIdx: number;
  dataStartRow: number;
  kode: number;
  nama: number;
  skor: number;
  status: number;
  akarCols: number[];
  benahi: number;
  inspirasi: number;
  tautan: number;
}

function detectPrioritasHeader(values: unknown[][]): DetectedHeader | null {
  let best: (DetectedHeader & { score: number }) | null = null;
  const scanLimit = Math.min(values.length, 35);

  for (let r = 0; r < scanLimit; r++) {
    const rawHeaders = values[r].map((c) => cleanCellText(c).toLowerCase().replace(/\n+/g, ' '));
    const nonEmptyCount = rawHeaders.filter(Boolean).length;
    // Abaikan baris judul banner tunggal (mis. "2. REKOMENDASI PRIORITAS")
    if (nonEmptyCount < 2) continue;

    // Jika baris ini merupakan header bertingkat (mis. "Akar Masalah" di atas "Indikator Utama | Subindikator"),
    // gabungkan teks header baris berikutnya bila baris berikutnya terlihat seperti sub-header.
    const nextRowHeaders =
      r + 1 < values.length
        ? values[r + 1].map((c) => cleanCellText(c).toLowerCase().replace(/\n+/g, ' '))
        : [];
    const nextHasSubheaderTerms = nextRowHeaders.some((h) =>
      /^(level\s*\d|utama|indikator\s*utama|sub\s*indikator|akar\s*masalah|skor|capaian|label|kode|uraian)/.test(h)
    );
    const combinedHeaders = nextHasSubheaderTerms
      ? rawHeaders.map((h, i) => [h, nextRowHeaders[i] || ''].filter(Boolean).join(' ').trim())
      : rawHeaders;

    const kode = findColIdx(
      combinedHeaders,
      [/^kode(\s*indikator|\s*prioritas)?$/, /kode.*indikator/, /no\.?\s*indikator/],
      /arkas|referensi|barang/
    );

    const nama = findColIdx(
      combinedHeaders,
      [
        /^identifikasi(\s*masalah|\s*indikator)?$/,
        /^rekomendasi\s*prioritas$/,
        /^indikator(\s*prioritas|\s*rapor|\s*utama)?$/,
        /nama\s*indikator/,
        /identifikasi/,
        /uraian\s*indikator/,
        /masalah\s*utama/,
      ],
      /(akar\s*masalah|kegiatan|benahi|inspirasi|penjelasan|tautan|link|referensi)/
    );

    const skorCandidates = findAllColIndices(
      combinedHeaders,
      /(^skor\b|\bnilai\b|skor\s*capaian|angka\s*capaian|skor\s*rapor|skor\s*20\d\d)/,
      /(perubahan|delta|selisih|label|status|kategori|akar|benahi|inspirasi)/
    );
    const skor =
      skorCandidates.length > 0
        ? skorCandidates
            .map((idx) => {
              const ym = combinedHeaders[idx].match(/20(\d{2})/);
              return { idx, year: ym ? parseInt(ym[0], 10) : 0 };
            })
            .sort((a, b) => b.year - a.year)[0].idx
        : -1;

    const status = findColIdx(
      combinedHeaders,
      [/label\s*capaian/, /^capaian$/, /^status$/, /kategori/, /predikat/, /kondisi/, /taksiran/],
      /(akar|benahi|inspirasi|tautan|link)/
    );

    // Tangkap SEMUA kolom Akar Masalah (Level 1 + Level 2 / Indikator Utama + Sub-indikator)
    const akarCols = findAllColIndices(
      combinedHeaders,
      /(akar\s*masalah|refleksi|masalah\s*pokok|sub\s*indikator\s*akar|level\s*[12])/,
      /(kegiatan|benahi|inspirasi|tautan|link|skor|label)/
    );

    const benahi = findColIdx(
      combinedHeaders,
      [
        /^kegiatan\s*benahi$/,
        /^program\s*benahi$/,
        /^rekomendasi\s*benahi$/,
        /kegiatan\s*benahi/,
        /program\s*benahi/,
        /^benahi$/,
      ],
      /(inspirasi|tautan|link|referensi|penjelasan\s*implementasi)/
    );

    const inspirasi = findColIdx(
      combinedHeaders,
      [
        /inspirasi\s*kegiatan/,
        /^inspirasi$/,
        /penjelasan\s*implementasi/,
        /contoh\s*kegiatan/,
        /uraian\s*kegiatan/,
        /inspirasi/,
      ],
      /(tautan|link|referensi\s*benahi)/
    );

    const tautan = findColIdx(combinedHeaders, [
      /tautan/,
      /link\s*referensi/,
      /link\s*pmm/,
      /^referensi$/,
      /^link$/,
      /^url$/,
    ]);

    const distinctMatches =
      (kode !== -1 ? 1.5 : 0) +
      (nama !== -1 ? 2.5 : 0) +
      (skor !== -1 ? 1.5 : 0) +
      (status !== -1 ? 1.5 : 0) +
      (akarCols.length > 0 ? 2 : 0) +
      (benahi !== -1 ? 2.5 : 0) +
      (inspirasi !== -1 ? 1.5 : 0) +
      (tautan !== -1 ? 1 : 0);

    // Harus minimal punya kolom nama/identifikasi atau kode + minimal 1 kolom bermakna lain
    const validCombo =
      (nama !== -1 && (benahi !== -1 || akarCols.length > 0 || skor !== -1 || status !== -1)) ||
      (kode !== -1 && (skor !== -1 || status !== -1 || nama !== -1 || benahi !== -1));

    if (validCombo && (!best || distinctMatches > best.score)) {
      best = {
        rowIdx: r,
        dataStartRow: nextHasSubheaderTerms ? r + 2 : r + 1,
        kode,
        nama,
        skor,
        status,
        akarCols,
        benahi,
        inspirasi,
        tautan,
        score: distinctMatches,
      };
    }
  }

  if (!best) return null;
  const { score: _s, ...header } = best;
  return header;
}

export async function parseRaporExcelFile(
  file: File,
  preferredSheet?: string
): Promise<ParsedRaporResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });

  const targetSheetName = chooseRekomPrioritasSheet(wb.SheetNames, preferredSheet);
  if (!targetSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheet = wb.Sheets[targetSheetName];
  const { values, links, formats } = readSheetWithMerges(sheet);
  if (!values.length) {
    throw new Error(`Sheet "${targetSheetName}" kosong.`);
  }

  const header = detectPrioritasHeader(values);
  if (!header) {
    throw new Error(
      `Header tabel tidak terdeteksi di sheet "${targetSheetName}". Pastikan terdapat kolom Identifikasi/Indikator dan Akar Masalah/Kegiatan Benahi atau Skor/Status.`
    );
  }

  // Ambil lookup Skor, Label Capaian & Perubahan (Naik/Turun) dari sheet Laporan Rapor bila tersedia
  const crossSheet = buildCrossSheetScoreLookup(wb, targetSheetName);
  const { lookup: scoreLookup, sourceSheet: enrichedFromSheet } = crossSheet;
  let laporanRapor = crossSheet.laporanRapor;
  let laporanRaporMeta = crossSheet.laporanRaporMeta;

  // Fallback untuk file 1 sheet yang langsung berupa sheet Laporan Rapor
  if (laporanRapor.length === 0) {
    const singleExtracted = extractLaporanRaporFromSheet(sheet, targetSheetName);
    if (singleExtracted.items.length > 0) {
      laporanRapor = singleExtracted.items;
      laporanRaporMeta = singleExtracted.meta;
      for (const item of singleExtracted.items) {
        if (!scoreLookup.has(item.kode)) {
          scoreLookup.set(item.kode, {
            skor: item.skor,
            status: normalizeStatus(item.status),
            satuan: item.satuan,
            nama: item.nama,
            skorLalu: item.skorLalu,
            perubahan: item.perubahan,
            perubahanTeks: item.perubahanTeks,
            arahPerubahan: item.arahPerubahan,
            rentangNilai: item.rentangNilai,
            definisiCapaian: item.definisiCapaian,
          });
        }
      }
    }
  }

  const indicatorMap = new Map<string, IndicatorItem>();
  const benahiSeen = new Set<string>();
  const benahi: BenahiItem[] = [];

  // Forward-fill untuk baris lanjutan (bila Excel tidak di-merge secara resmi melainkan dibiarkan kosong)
  let lastKode = '';
  let lastNama = '';
  let lastSkor = 0;
  let lastSatuan = '';
  let lastStatus: 'Baik' | 'Sedang' | 'Kurang' | '' = '';
  let lastAkar = '';
  let totalRowsRead = 0;
  let usedCrossSheet = false;

  for (let r = header.dataStartRow; r < values.length; r++) {
    const rowArr = values[r];
    if (!rowArr || rowArr.every((v) => cleanCellText(v) === '')) continue;

    const firstText = cleanCellText(rowArr[header.nama !== -1 ? header.nama : 0]);
    if (isNonDataFooterRow(firstText) || isNonDataFooterRow(cleanCellText(rowArr[0]))) {
      continue;
    }

    let rawKode = header.kode !== -1 ? cleanCellText(rowArr[header.kode]) : '';
    const rawNama = header.nama !== -1 ? cleanCellText(rowArr[header.nama]) : '';
    const rawKegiatanBenahi = header.benahi !== -1 ? cleanCellText(rowArr[header.benahi]) : '';
    const rawInspirasi = header.inspirasi !== -1 ? cleanCellText(rowArr[header.inspirasi]) : '';

    // Gabungkan kolom Akar Masalah (Level 1 + Level 2) bila lebih dari satu kolom
    const akarParts: string[] = [];
    const akarSeen = new Set<string>();
    for (const ac of header.akarCols) {
      const part = cleanCellText(rowArr[ac]);
      const key = part.toLowerCase();
      if (part && !akarSeen.has(key)) {
        akarSeen.add(key);
        akarParts.push(part);
      }
    }
    const rawAkar = akarParts.join(' — ');

    // Lewati baris sub-header berulang di tengah tabel
    if (
      /^(kode|kode indikator|no\.?)$/i.test(rawKode) &&
      /^(indikator|identifikasi|rekomendasi prioritas)$/i.test(rawNama)
    ) {
      continue;
    }
    if (
      /^(identifikasi|rekomendasi prioritas|indikator)$/i.test(rawNama) &&
      /^(akar masalah|kegiatan benahi)$/i.test(rawAkar || rawKegiatanBenahi)
    ) {
      continue;
    }

    let kode = extractKodeFromText(rawKode) || extractKodeFromText(rawNama);
    let nama = rawNama ? cleanNamaFromKode(rawNama, kode) : '';

    const isContinuationRow = !kode && !nama && Boolean(rawKegiatanBenahi || rawInspirasi || rawAkar);
    if (isContinuationRow && (lastKode || lastNama)) {
      kode = lastKode;
      nama = lastNama;
    } else if (!kode && !nama) {
      continue;
    }

    if (!nama) nama = kode;

    // Cek skor & status pada baris saat ini
    const parsedScore =
      header.skor !== -1
        ? parseNumericScore(rowArr[header.skor], formats[r][header.skor])
        : { skor: 0, satuan: '', valid: false };
    const rawStatus = header.status !== -1 ? cleanCellText(rowArr[header.status]) : '';

    // Fallback: ambil skor & status dari teks Identifikasi jika tertulis (mis. "A.1 Literasi (61,11% - Sedang)")
    let inlineSkor: number | null = null;
    let inlineSatuan = '';
    if (!parsedScore.valid && rawNama) {
      const inlineMatch = rawNama.match(/(\d+(?:[.,]\d+)?)\s*(%)/);
      if (inlineMatch) {
        inlineSkor = parseFloat(inlineMatch[1].replace(',', '.'));
        inlineSatuan = '%';
      }
    }

    // Fallback: ambil skor & status dari sheet Laporan Rapor bila tersedia
    const lookupEntry = kode ? scoreLookup.get(kode) : undefined;
    if (lookupEntry && !parsedScore.valid) {
      usedCrossSheet = true;
    }

    const skor = parsedScore.valid
      ? parsedScore.skor
      : inlineSkor !== null
        ? inlineSkor
        : lookupEntry
          ? lookupEntry.skor
          : isContinuationRow
            ? lastSkor
            : 0;

    const satuan = parsedScore.valid
      ? parsedScore.satuan
      : inlineSatuan
        ? inlineSatuan
        : lookupEntry
          ? lookupEntry.satuan
          : isContinuationRow
            ? lastSatuan
            : '';

    const status: 'Baik' | 'Sedang' | 'Kurang' = rawStatus
      ? normalizeStatus(rawStatus)
      : lookupEntry
        ? lookupEntry.status
        : isContinuationRow && lastStatus
          ? lastStatus
          : skor >= 75
            ? 'Baik'
            : skor >= 55
              ? 'Sedang'
              : 'Kurang';

    const akar = rawAkar || (isContinuationRow ? lastAkar : '');

    // Ekstrak tautan URL (baik dari hyperlink sel maupun teks sel)
    let tautan = 'https://guru.kemdikbud.go.id/';
    if (header.tautan !== -1) {
      const cellLink = links[r][header.tautan];
      const cellTxt = cleanCellText(rowArr[header.tautan]);
      const urlMatch = (cellLink || cellTxt).match(/https?:\/\/[^\s)]+/i);
      if (urlMatch) tautan = urlMatch[0];
    }

    // Update pointer forward-fill
    lastKode = kode;
    lastNama = nama;
    lastSkor = skor;
    lastSatuan = satuan;
    lastStatus = status;
    lastAkar = isContinuationRow ? (akar || lastAkar) : akar;
    totalRowsRead++;

    // 1. Simpan indikator UNIK (karena 1 indikator prioritas bisa punya beberapa Kegiatan Benahi)
    const indKey = `${(kode || nama).toLowerCase()}`;
    const existingInd = indicatorMap.get(indKey);
    if (!existingInd) {
      indicatorMap.set(indKey, {
        kode: kode || '-',
        nama,
        skor,
        satuan,
        status,
        akar,
        kegiatanBenahi: rawKegiatanBenahi,
        inspirasi: rawInspirasi,
        ...(lookupEntry?.skorLalu !== undefined ? { skorLalu: lookupEntry.skorLalu } : {}),
        ...(lookupEntry?.perubahan !== undefined ? { perubahan: lookupEntry.perubahan } : {}),
        ...(lookupEntry?.perubahanTeks ? { perubahanTeks: lookupEntry.perubahanTeks } : {}),
        ...(lookupEntry?.arahPerubahan ? { arahPerubahan: lookupEntry.arahPerubahan } : {}),
        ...(lookupEntry?.rentangNilai ? { rentangNilai: lookupEntry.rentangNilai } : {}),
        ...(lookupEntry?.definisiCapaian ? { definisiCapaian: lookupEntry.definisiCapaian } : {}),
      });
    } else {
      // Lengkapi akar masalah / skor / perubahan bila baris pertama belum terisi
      if (akar && !existingInd.akar.toLowerCase().includes(akar.toLowerCase())) {
        existingInd.akar = existingInd.akar ? `${existingInd.akar}; ${akar}` : akar;
      }
      if (existingInd.skor === 0 && skor > 0) {
        existingInd.skor = skor;
        existingInd.satuan = satuan;
        existingInd.status = status;
      }
      if (existingInd.perubahanTeks === undefined && lookupEntry?.perubahanTeks) {
        existingInd.perubahan = lookupEntry.perubahan;
        existingInd.perubahanTeks = lookupEntry.perubahanTeks;
        existingInd.arahPerubahan = lookupEntry.arahPerubahan;
      }
      if (existingInd.skorLalu === undefined && lookupEntry?.skorLalu !== undefined) {
        existingInd.skorLalu = lookupEntry.skorLalu;
      }
    }

    // 2. Simpan SEMUA baris rekomendasi Kegiatan Benahi (jangan dibuang saat kode indikator sama!)
    const displayIndikator = kode && kode !== '-' ? `${kode} ${nama}` : nama;
    const programText = rawKegiatanBenahi || (rawInspirasi ? `Tindak lanjut ${nama}` : '');
    if (programText || !existingInd) {
      const finalProgram = programText || `Tindak lanjut peningkatan ${nama}`;
      const bKey = `${displayIndikator.toLowerCase()}|${finalProgram.toLowerCase()}|${rawInspirasi.toLowerCase()}`;
      if (!benahiSeen.has(bKey)) {
        benahiSeen.add(bKey);
        benahi.push({
          id: Date.now() + benahi.length * 17 + r,
          indikator: displayIndikator,
          akar,
          program: finalProgram,
          inspirasi: rawInspirasi,
          tautan,
          prioritas: computeBenahiPriority(status, skor),
          status: 'Direncanakan',
        });
      }
    }
  }

  const indicators = Array.from(indicatorMap.values());
  if (!indicators.length) {
    throw new Error(
      `Tidak ditemukan baris indikator valid di sheet "${targetSheetName}". Pastikan kolom Identifikasi/Indikator dan Akar Masalah/Kegiatan Benahi terisi.`
    );
  }

  const rkjm: RkjmItem[] = benahi.map((b, idx) => ({
    id: Date.now() + 10000 + idx,
    identifikasi: b.indikator,
    akar: b.akar,
    kegiatan: b.program,
    penjelasan: b.inspirasi,
    y25: true,
    p25: 100,
    y26: true,
    p26: 100,
    y27: false,
    p27: 0,
    y28: false,
    p28: 0,
  }));

  const rkt: RktItem[] = benahi.map((b, idx) => ({
    id: Date.now() + 20000 + idx,
    identifikasi: b.indikator,
    akar: b.akar,
    kegiatan: b.program,
    penjelasan: b.inspirasi,
    biaya: 'Ya',
    kodeArkas: '05.02.05',
    waktu: 'Jan - Des 2026',
    pj: 'Kepala Sekolah',
    sumberDana: 'BOSP Reguler',
  }));

  return {
    sheetName: targetSheetName,
    availableSheets: wb.SheetNames,
    enrichedFromSheet: usedCrossSheet ? enrichedFromSheet : undefined,
    totalRowsRead,
    indicators,
    laporanRapor: laporanRapor.length > 0 ? laporanRapor : undefined,
    laporanRaporMeta,
    benahi,
    rkt,
    rkjm,
  };
}

export function downloadRaporTemplate(): void {
  const sampleRows = [
    {
      'Kode Indikator': 'A.1',
      'Rekomendasi Prioritas': 'A.1 Kemampuan Literasi',
      Skor: 61.11,
      'Label Capaian': 'Sedang',
      'Akar Masalah': 'Kompetensi membaca teks informasi peserta didik masih perlu penguatan.',
      'Kegiatan Benahi': 'Peningkatan kompetensi guru dalam literasi melalui komunitas belajar dan pojok baca.',
      'Inspirasi Kegiatan Benahi': 'Kepala sekolah dan guru melaksanakan diskusi rutin di KKG serta memperkaya koleksi buku non-teks.',
    },
    {
      'Kode Indikator': 'A.2',
      'Rekomendasi Prioritas': 'A.2 Kemampuan Numerasi',
      Skor: 52.78,
      'Label Capaian': 'Kurang',
      'Akar Masalah': 'Pemahaman domain Aljabar dan Geometri masih di bawah standar minimum.',
      'Kegiatan Benahi': 'Penguatan pembelajaran numerasi kontekstual dan asesmen diagnostik berkala.',
      'Inspirasi Kegiatan Benahi': 'Guru menggunakan alat peraga konkret dan latihan pemecahan masalah berbasis kehidupan sehari-hari.',
    },
    {
      'Kode Indikator': 'A.3',
      'Rekomendasi Prioritas': 'A.3 Karakter',
      Skor: 68.4,
      'Label Capaian': 'Baik',
      'Akar Masalah': 'Konsistensi pembiasaan nalar kritis dan kemandirian masih dapat ditingkatkan.',
      'Kegiatan Benahi': 'Penguatan projek Profil Pelajar Pancasila (P5) yang menekankan gotong royong dan nalar kritis.',
      'Inspirasi Kegiatan Benahi': 'Satuan pendidikan memfasilitasi pembelajaran berbasis projek lintas mata pelajaran.',
    },
    {
      'Kode Indikator': 'D.1',
      'Rekomendasi Prioritas': 'D.1 Kualitas Pembelajaran',
      Skor: 58.2,
      'Label Capaian': 'Sedang',
      'Akar Masalah': 'Metode aktivasi kognitif dan umpan balik konstruktif belum merata di semua kelas.',
      'Kegiatan Benahi': 'Supervisi akademik dan pelatihan pembelajaran berdiferensiasi bagi seluruh guru.',
      'Inspirasi Kegiatan Benahi': 'Kepala sekolah melakukan observasi kelas berkala dan berbagi praktik baik.',
    },
    {
      'Kode Indikator': 'D.4',
      'Rekomendasi Prioritas': 'D.4 Iklim Keamanan Sekolah',
      Skor: 76.5,
      'Label Capaian': 'Baik',
      'Akar Masalah': 'Pemahaman pencegahan perundungan digital perlu disosialisasikan rutin.',
      'Kegiatan Benahi': 'Sosialisasi anti-perundungan dan penguatan peran TPPK sekolah.',
      'Inspirasi Kegiatan Benahi': 'Kegiatan Roots dan pelibatan orang tua dalam menciptakan lingkungan aman dan nyaman.',
    },
    {
      'Kode Indikator': 'D.8',
      'Rekomendasi Prioritas': 'D.8 Iklim Kebinekaan',
      Skor: 78.15,
      'Label Capaian': 'Baik',
      'Akar Masalah': 'Menjaga dan memperluas praktik toleransi budaya di kegiatan ekstrakurikuler.',
      'Kegiatan Benahi': 'Integrasi kegiatan seni budaya nusantara dan moderasi beragama.',
      'Inspirasi Kegiatan Benahi': 'Perayaan hari besar nasional dan keagamaan yang inklusif.',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet([['PETUNJUK'], ['Isi data Rapor Pendidikan pada sheet "2 REKOM PRIORITAS".']]);
  const ws2 = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws1, '1 PANDUAN');
  XLSX.utils.book_append_sheet(wb, ws2, '2 REKOM PRIORITAS');
  XLSX.writeFile(wb, 'Template-Rapor-Pendidikan-ARAPENA.xlsx');
}

export function exportArkasExcel(
  arkas: ArkasItem[],
  school: SchoolProfile,
  tahun = '2026'
): void {
  const wb = XLSX.utils.book_new();
  const grandTotal = arkas.reduce(
    (sum, a) => sum + (Number(a.volume) || 0) * (Number(a.harga) || 0),
    0
  );

  // Sheet 1: Format resmi LEMBAR KERJA RANCANGAN ARKAS sesuai referensi PDF
  const aoa: Array<Array<string | number>> = [
    ['LEMBAR KERJA RANCANGAN ARKAS'],
    ['- Lembar ini digunakan untuk membantu Satuan Pendidikan merencanakan penggunaan kegiatan yang memerlukan anggaran dengan lebih rinci.'],
    ['- Informasi di dalam lembar ini nantinya dapat menjadi rujukan saat Satuan Pendidikan memasukkan rencana kegiatan dan anggaran (RKAS) ke dalam ARKAS.'],
    ['- Anda dapat menyalin Kegiatan Benahi pada "3. Lembar Kerja RKJP" atau RKT yang membutuhkan biaya pada tabel di bawah ini.'],
    [`Nama Satuan : ${school.name}`, '', '', '', `NPSN : ${school.npsn}`, '', '', '', `Tahun Anggaran : ${tahun}`],
    [],
    [
      'No',
      'Kegiatan Benahi',
      'Penjelasan Implementasi Kegiatan',
      'Kegiatan ARKAS',
      'Uraian Kegiatan ARKAS',
      'Bulan Dianggarkan',
      'Jumlah',
      'Satuan',
      'Harga Satuan',
      'Total',
    ],
    ...arkas.map((a, i) => {
      const cleanKegiatan = (a.kegiatan || '').replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim();
      const padananArkas = [a.kodeArkas, a.kegiatanArkas].filter(Boolean).join(' - ');
      const vol = Number(a.volume) || 0;
      const harga = Number(a.harga) || 0;
      return [
        i + 1,
        cleanKegiatan || a.kegiatan || '-',
        a.penjelasan || '-',
        padananArkas || '-',
        a.uraian || '-',
        a.bulan || '-',
        vol,
        a.satuan || 'Paket',
        harga,
        vol * harga,
      ];
    }),
    ['', '', '', '', '', '', '', '', 'TOTAL ANGGARAN', grandTotal],
  ];

  const wsMain = XLSX.utils.aoa_to_sheet(aoa);
  wsMain['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 9 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 9 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: 3 } },
    { s: { r: 4, c: 4 }, e: { r: 4, c: 7 } },
    { s: { r: 4, c: 8 }, e: { r: 4, c: 9 } },
  ];
  wsMain['!cols'] = [
    { wch: 5 },
    { wch: 32 },
    { wch: 38 },
    { wch: 28 },
    { wch: 34 },
    { wch: 16 },
    { wch: 10 },
    { wch: 12 },
    { wch: 15 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMain, 'Lembar Kerja ARKAS');

  // Sheet 2: Detail Rekening Belanja, Kode Barang & 8 SNP
  const detailRows = arkas.map((a, i) => {
    const std = getStandarInfo(
      resolveStandarKode(a.standarKode, a.kodeArkas, `${a.kegiatan} ${a.kegiatanArkas}`)
    );
    const akun = getArkasAkunBelanja(a);
    return {
      No: i + 1,
      'Sumber Dana': a.sumberDana || 'BOSP Reguler',
      'Program / Standar (8 SNP)': `${std.kode} - ${std.nama}`,
      'Kode Kegiatan ARKAS': a.kodeArkas,
      'Kegiatan ARKAS': a.kegiatanArkas,
      'Kegiatan Benahi': a.kegiatan,
      'Penjelasan Implementasi': a.penjelasan,
      'Kode Rekening / Barang': a.kodeBarang,
      'Rekening Belanja': a.rekeningBelanja || '',
      'Akun Belanja ARKAS': akun,
      'Jenis Belanja': a.jenisBelanja,
      'Uraian Kegiatan ARKAS': a.uraian,
      'Bulan Dianggarkan': a.bulan,
      Jumlah: a.volume,
      Satuan: a.satuan,
      'Harga Satuan': a.harga,
      Total: (Number(a.volume) || 0) * (Number(a.harga) || 0),
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'Detail Rekening & BOSP');

  XLSX.writeFile(wb, `ARKAS-${school.npsn || 'sekolah'}-${tahun}.xlsx`);
}

export function exportRktExcel(
  items: RktItem[],
  school: SchoolProfile,
  tahun = '2026',
  indicators: IndicatorItem[] = [],
  laporanRapor: IndicatorItem[] = []
): void {
  const wb = XLSX.utils.book_new();
  const enriched = items.map((r) =>
    enrichRktItemWithIndicators(r, indicators, laporanRapor, KAMUS_KODE_ARKAS)
  );

  const aoa: Array<Array<string | number>> = [
    ['LEMBAR RENCANA KERJA TAHUNAN (RKT)'],
    [`Nama Satuan : ${school.name}`, '', '', '', '', '', `NPSN : ${school.npsn}`],
    [],
    [
      'No',
      'Identifikasi (Nama indikator yang menjadi prioritas perbaikan layanan di tahun mendatang)',
      '',
      '',
      '',
      '',
      'Akar Masalah',
      'Sumber Data yang lain jika ada (Akreditasi, TKA, Supervisi dll)',
      'Kegiatan Benahi',
      'Penjelasan Implementasi Kegiatan',
      'Apakah Kegiatan Membutuhkan Biaya?',
      'Nama SNP',
      'Kode ARKAS',
      'Kegiatan ARKAS / Non ARKAS',
    ],
    [
      '',
      'Kode Indikator',
      'Nama Indikator',
      `Skor Capaian Rapor Tahun Data ${tahun}`,
      'Capaian',
      'Perubahan Skor Dari Tahun Lalu',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    ...enriched.map((r, idx) => [
      idx + 1,
      r.kodeIndikator || '-',
      r.namaIndikator || r.identifikasi || '-',
      r.skorCapaian || '-',
      r.capaian || '-',
      r.perubahanSkor || '-',
      r.akar || '-',
      (r.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA').trim() || '-',
      r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim() || '-',
      r.penjelasan || '-',
      r.biaya,
      r.namaSnp || getStandarInfo(resolveStandarKode(r.standarKode, r.kodeArkas, r.kegiatan)).singkat,
      r.biaya === 'Ya' ? r.kodeArkas || '-' : '-',
      r.biaya === 'Ya' ? r.kegiatanArkas || 'Kegiatan ARKAS' : 'Non ARKAS',
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
    { s: { r: 1, c: 6 }, e: { r: 1, c: 13 } },
    { s: { r: 3, c: 1 }, e: { r: 3, c: 5 } },
    { s: { r: 3, c: 0 }, e: { r: 4, c: 0 } },
    { s: { r: 3, c: 6 }, e: { r: 4, c: 6 } },
    { s: { r: 3, c: 7 }, e: { r: 4, c: 7 } },
    { s: { r: 3, c: 8 }, e: { r: 4, c: 8 } },
    { s: { r: 3, c: 9 }, e: { r: 4, c: 9 } },
    { s: { r: 3, c: 10 }, e: { r: 4, c: 10 } },
    { s: { r: 3, c: 11 }, e: { r: 4, c: 11 } },
    { s: { r: 3, c: 12 }, e: { r: 4, c: 12 } },
    { s: { r: 3, c: 13 }, e: { r: 4, c: 13 } },
  ];
  ws['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 24 },
    { wch: 16 },
    { wch: 12 },
    { wch: 18 },
    { wch: 30 },
    { wch: 22 },
    { wch: 28 },
    { wch: 38 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Lembar RKT');
  XLSX.writeFile(wb, `RKT-${school.npsn || 'sekolah'}-${tahun}.xlsx`);
}

export function exportRkjpExcel(
  items: RkjpItem[],
  school: SchoolProfile,
  tahun = '2026'
): void {
  const wb = XLSX.utils.book_new();
  const tgl = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const aoa: Array<Array<string | number>> = [
    ['LEMBAR RENCANA KERJA JANGKA PENDEK (RKJP)'],
    ['- Di lembar kerja ini, Anda dapat memasukkan prioritas perbaikan layanan yang sudah disepakati bersama dan mulai melakukan perencanaan tahun ajaran dan anggaran mendatang.'],
    ['- Tidak semua kegiatan benahi membutuhkan biaya. Untuk kegiatan yang membutuhkan biaya, lakukan perincian lebih lanjut di Lembar Kerja ARKAS.'],
    [`Nama Satuan : ${school.name}`],
    [`NPSN : ${school.npsn}`],
    [],
    [
      'No',
      'Identifikasi (Nama indikator prioritas perbaikan layanan)',
      'Akar Masalah',
      'Kegiatan Benahi',
      'Penjelasan Implementasi Kegiatan',
      'Apakah Kegiatan Membutuhkan Biaya?',
    ],
    ...items.map((r, idx) => [
      idx + 1,
      r.identifikasi || '-',
      r.akar || '-',
      r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim() || '-',
      r.penjelasan || '-',
      r.biaya,
    ]),
    [],
    [
      'Dokumen Rencana Kerja Jangka Pendek (RKJP) ini telah disusun berdasarkan tahapan Perencanaan Berbasis Data (PBD) dengan menggunakan data Rapor Pendidikan dan data dari sumber lain yang relevan.',
    ],
    [],
    ['Mengetahui,', '', '', '', ` ${school.kab || 'Daerah'}, ${tgl}`],
    ['Komite Sekolah / Yayasan', '', '', '', `Mengesahkan Kepala ${school.name}`],
    [],
    [],
    [
      `Nama Lengkap: ${school.komite || '________________________'}`,
      '',
      '',
      '',
      `Nama Lengkap: ${school.kepsek || '________________________'}`,
    ],
    ['', '', '', '', `NIP: ${school.nipKepsek || '(Jika ada)'}`],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 5 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: 5 } },
  ];
  ws['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 30 },
    { wch: 30 },
    { wch: 42 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Lembar Kerja RKJP');
  XLSX.writeFile(wb, `RKJP-${school.npsn || 'sekolah'}-${tahun}.xlsx`);
}

export function exportLaporanRaporExcel(
  items: IndicatorItem[],
  school: SchoolProfile,
  meta?: LaporanRaporMeta
): void {
  const thIni = meta?.tahunIni || 'Tahun Ini';
  const thLalu = meta?.tahunLalu || 'Tahun Lalu';
  const rows = items.map((i, idx) => ({
    No: idx + 1,
    Kode: i.kode,
    Indikator: i.nama,
    [`Skor ${thLalu}`]: i.skorLalu !== undefined ? `${i.skorLalu}${i.satuan}` : '-',
    [`Skor ${thIni}`]: `${i.skor}${i.satuan}`,
    'Perubahan (Naik/Turun)': i.perubahanTeks || '-',
    'Arah Tren':
      i.arahPerubahan === 'naik'
        ? 'Naik'
        : i.arahPerubahan === 'turun'
          ? 'Turun'
          : i.arahPerubahan === 'tetap'
            ? 'Tetap'
            : '-',
    'Label Capaian': i.status,
    'Rentang Nilai': i.rentangNilai || '-',
    'Definisi Capaian': i.definisiCapaian || i.akar || '-',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Rapor');
  XLSX.writeFile(wb, `Laporan-Rapor-${school.npsn || 'sekolah'}.xlsx`);
}

export function exportPbdWorkbook(params: {
  school: SchoolProfile;
  indicators: IndicatorItem[];
  laporanRapor?: IndicatorItem[];
  laporanRaporMeta?: LaporanRaporMeta;
  benahi: BenahiItem[];
  rkjm: RkjmItem[];
  rkjp?: RkjpItem[];
  rkt: RktItem[];
  arkas: ArkasItem[];
}): void {
  const { school, indicators, laporanRapor, laporanRaporMeta, benahi, rkjm, rkjp = [], rkt, arkas } = params;
  const wb = XLSX.utils.book_new();

  const raporRows = laporanRapor && laporanRapor.length > 0 ? laporanRapor : indicators;
  const thIni = laporanRaporMeta?.tahunIni || 'Tahun Ini';
  const thLalu = laporanRaporMeta?.tahunLalu || 'Tahun Lalu';

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      raporRows.map((i, idx) => ({
        No: idx + 1,
        Kode: i.kode,
        Indikator: i.nama,
        [`Skor ${thLalu}`]: i.skorLalu !== undefined ? `${i.skorLalu}${i.satuan}` : '-',
        [`Skor ${thIni}`]: i.skor,
        'Perubahan (Naik/Turun)': i.perubahanTeks || '-',
        'Arah Tren':
          i.arahPerubahan === 'naik'
            ? 'Naik'
            : i.arahPerubahan === 'turun'
              ? 'Turun'
              : i.arahPerubahan === 'tetap'
                ? 'Tetap'
                : '-',
        Status: i.status,
        'Akar Masalah / Definisi': i.akar || i.definisiCapaian || '',
      }))
    ),
    '1 Laporan Rapor'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      benahi.map((b, idx) => ({
        No: idx + 1,
        Identifikasi: b.indikator,
        'Akar Masalah': b.akar,
        'Kegiatan Benahi': b.program,
        Inspirasi: b.inspirasi,
        Referensi: b.tautan,
        Prioritas: b.prioritas,
        Status: b.status,
      }))
    ),
    '2 Benahi'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      rkjm.map((r, idx) => ({
        No: idx + 1,
        Identifikasi: r.identifikasi,
        'Akar Masalah': r.akar,
        'Kegiatan Benahi': r.kegiatan.replace(/^\[(?:TIDAK\s+)?(?:BERBIAYA|BERBAYAR)\]\s*/i, '').trim(),
        Penjelasan: r.penjelasan,
        '2025 (%)': r.y25 ? r.p25 : 0,
        '2026 (%)': r.y26 ? r.p26 : 0,
        '2027 (%)': r.y27 ? r.p27 : 0,
        '2028 (%)': r.y28 ? r.p28 : 0,
      }))
    ),
    '3 RKJM'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      rkjp.map((r, idx) => ({
        No: idx + 1,
        Identifikasi: r.identifikasi,
        'Akar Masalah': r.akar,
        'Kegiatan Benahi': r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim(),
        'Penjelasan Implementasi Kegiatan': r.penjelasan,
        'Apakah Kegiatan Membutuhkan Biaya?': r.biaya,
      }))
    ),
    '4 RKJP'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      rkt.map((raw, idx) => {
        const r = enrichRktItemWithIndicators(raw, indicators, laporanRapor, KAMUS_KODE_ARKAS);
        return {
          No: idx + 1,
          'Kode Indikator': r.kodeIndikator || '-',
          'Nama Indikator': r.namaIndikator || r.identifikasi,
          'Skor Capaian Rapor': r.skorCapaian || '-',
          Capaian: r.capaian || '-',
          'Perubahan Skor': r.perubahanSkor || '-',
          'Akar Masalah': r.akar,
          'Sumber Data Lain': (r.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA').trim() || '-',
          'Kegiatan Benahi': r.kegiatan,
          'Penjelasan Implementasi': r.penjelasan,
          'Membutuhkan Biaya?': r.biaya,
          'Nama SNP': r.namaSnp || '-',
          'Kode ARKAS': r.biaya === 'Ya' ? r.kodeArkas : '-',
          'Kegiatan ARKAS / Non ARKAS': r.biaya === 'Ya' ? r.kegiatanArkas || '' : 'Non ARKAS',
        };
      })
    ),
    '5 RKT'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      arkas.map((a, idx) => ({
        No: idx + 1,
        'Kegiatan Benahi': a.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim(),
        'Penjelasan Implementasi Kegiatan': a.penjelasan,
        'Kegiatan ARKAS': [a.kodeArkas, a.kegiatanArkas].filter(Boolean).join(' - '),
        'Uraian Kegiatan ARKAS': a.uraian,
        'Bulan Dianggarkan': a.bulan,
        Jumlah: a.volume,
        Satuan: a.satuan,
        'Harga Satuan': a.harga,
        Total: (Number(a.volume) || 0) * (Number(a.harga) || 0),
        'Kode Rekening / Barang': a.kodeBarang,
        'Rekening Belanja': a.rekeningBelanja || '',
        'Sumber Dana': a.sumberDana || 'BOSP Reguler',
      }))
    ),
    '6 ARKAS'
  );

  XLSX.writeFile(wb, `Dokumen-PBD-${school.npsn || 'ARAPENA'}-2026.xlsx`);
}

function inferJenisBelanjaFromArkas(kode: string, uraian: string): JenisBelanja {
  const cleanKode = (kode || '').trim();
  const text = (uraian || '').trim().toLowerCase();
  if (
    cleanKode.startsWith('07.12.') ||
    /\b(pembayaran\s*honor|honorarium\s*(guru|pendidik|tenaga\s*kependidikan|tenaga\s*administrasi|tenaga\s*penunjang))\b/i.test(
      text
    )
  ) {
    return 'Pegawai';
  }
  if (
    cleanKode.startsWith('05.09.') ||
    /^05\.02\.0[2-5]\b/.test(cleanKode) ||
    /^05\.08\.0[1246789]\b/.test(cleanKode) ||
    /^05\.08\.11\b/.test(cleanKode) ||
    (/\bpengadaan\b/i.test(text) && !/bahan habis pakai|bahan pembelajaran|media pembelajaran/i.test(text))
  ) {
    return 'Modal';
  }
  return 'Jasa';
}

function normalizeJenisBelanja(
  raw: string,
  sheetHint: string,
  kodeHint = '',
  uraianHint = ''
): JenisBelanja {
  const s = `${raw || ''}`.trim().toLowerCase();
  const h = `${sheetHint || ''}`.trim().toLowerCase();

  if (
    s.includes('modal') ||
    s.includes('aset') ||
    s.includes('peralatan') ||
    s.includes('mesin') ||
    s.includes('inventaris') ||
    s.includes('5.2')
  ) {
    return 'Modal';
  }
  if (s.includes('pegawai') || s.includes('honor') || s.includes('gaji') || s.includes('upah')) {
    return 'Pegawai';
  }
  if (
    s.includes('jasa') ||
    s.includes('barang') ||
    s.includes('habis pakai') ||
    s.includes('operasional') ||
    s.includes('5.1')
  ) {
    return 'Jasa';
  }

  if (h.includes('modal') || h.includes('aset')) return 'Modal';
  if (h.includes('pegawai') || h.includes('honor')) return 'Pegawai';
  if (kodeHint || uraianHint) return inferJenisBelanjaFromArkas(kodeHint, uraianHint);
  return 'Jasa';
}

export interface ParsedKamusArkasResult {
  items: KamusArkasItem[];
  barangItems: KamusBarangItem[];
  sheetNames: string[];
  modalCount: number;
  jasaCount: number;
  pegawaiCount: number;
  duplicateCount: number;
  skippedCount: number;
}

export async function parseKamusArkasExcelFile(file: File): Promise<ParsedKamusArkasResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });

  if (!wb.SheetNames.length) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const map = new Map<string, KamusArkasItem>();
  const barangMap = new Map<string, KamusBarangItem>();
  const usedSheets: string[] = [];
  let duplicateCount = 0;
  let skippedCount = 0;

  for (const sheetName of wb.SheetNames) {
    const normSheet = normalizeSheetName(sheetName);
    if (normSheet.includes('panduan') || normSheet.includes('petunjuk') || normSheet.includes('cover')) {
      continue;
    }

    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const values = readSheetValuesFast(sheet);
    if (!values.length) continue;

    let bestRow = -1;
    let bestDataStart = -1;
    let bestScore = 0;
    let bestCols: {
      kode: number;
      kodeBarang: number;
      uraian: number;
      jenis: number;
      snp: number;
      komponen: number;
      satuan: number;
      harga: number;
    } | null = null;

    const scanLimit = Math.min(values.length, 50);
    for (let r = 0; r < scanLimit; r++) {
      const h1 = (values[r] || []).map((c) =>
        cleanCellText(c)
          .toLowerCase()
          .replace(/[\r\n_.\-/]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
      if (h1.filter(Boolean).length < 2) continue;

      const h2 =
        r + 1 < values.length
          ? (values[r + 1] || []).map((c) =>
              cleanCellText(c)
                .toLowerCase()
                .replace(/[\r\n_.\-/]+/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
            )
          : [];
      const candidates: Array<{ headers: string[]; dataStart: number }> = [
        { headers: h1, dataStart: r + 1 },
      ];
      if (h2.filter(Boolean).length >= 2) {
        const mergedLen = Math.max(h1.length, h2.length);
        const mergedHeaders: string[] = [];
        let hasTextOnly = true;
        for (let c = 0; c < mergedLen; c++) {
          const a = h1[c] || '';
          const b = h2[c] || '';
          if (/\d{2,}/.test(b)) hasTextOnly = false;
          mergedHeaders.push(a && b && a !== b ? `${a} ${b}` : a || b);
        }
        if (hasTextOnly) {
          candidates.push({ headers: mergedHeaders, dataStart: r + 2 });
        }
      }

      for (const cand of candidates) {
        const headers = cand.headers;
        const kodeBarang = findColIdx(headers, [
          /\b(kode|kd|id)\s*(ref\s*)?(barang|rekening|rek|belanja|ssh|sbu|aset|bmd|komponen\s*barang)/,
          /\b(kodebarang|idbarang|koderekening|idrekening)\b/,
          /^kode\s*ref$/,
        ]);
        const kode = findColIdx(
          headers,
          [
            /\bkode\s*baru\b/,
            /\b(kode|kd|id)\s*(arkas|kegiatan|program|sub\s*kegiatan|aktivitas|giat)/,
            /^kode$/,
            /^kd$/,
            /^id$/,
          ],
          /barang|rekening|ssh|sbu|aset|bmd/
        );
        const uraian = findColIdx(
          headers,
          [
            /\buraian\s*(kegiatan\s*)?baru\b/,
            /\buraian(\s*kegiatan|\s*barang|\s*belanja|\s*aktivitas)?/,
            /\bnama\s*(kegiatan|aktivitas|barang|rekening|belanja)/,
            /\bdeskripsi\b/,
            /\bkegiatan\s*arkas\b/,
            /^kegiatan\s*baru$/,
            /^kegiatan$/,
            /^program$/,
            /\bsub\s*kegiatan\b/,
            /^nama$/,
          ],
          /^(kode|kd\.?|no\.?|nomor)\b/
        );
        const jenis = findColIdx(headers, [
          /\bjenis(\s*belanja|\s*anggaran|\s*pengeluaran)?/,
          /\bkelompok(\s*belanja)?/,
          /\bkategori(\s*belanja)?/,
          /modal.*jasa|jasa.*modal/,
          /\bsifat(\s*belanja)?/,
          /^belanja$/,
          /^tipe$/,
        ]);
        const snp = findColIdx(headers, [/\bsnp\s*baru\b/, /\bsnp\b/, /\bstandar(\s*nasional)?/]);
        const komponen = findColIdx(headers, [
          /\bkomponen\s*baru\b/,
          /\bsub\s*komponen\b/,
          /\bkomponen(\s*bos|\s*bosp)?/,
          /\bpengembangan\b/,
          /\bbidang\b/,
        ]);
        const satuan = findColIdx(headers, [/^satuan$/, /\bunit\b/]);
        const harga = findColIdx(headers, [/\bharga(\s*satuan)?/, /\btarif\b/, /\bbiaya\b/]);

        const activeKode = kode !== -1 ? kode : kodeBarang;
        const score =
          (activeKode !== -1 ? 3 : 0) +
          (kodeBarang !== -1 ? 1 : 0) +
          (uraian !== -1 ? 3 : 0) +
          (jenis !== -1 ? 2 : 0) +
          (snp !== -1 ? 1 : 0) +
          (komponen !== -1 ? 1 : 0);

        if (activeKode !== -1 && uraian !== -1 && score > bestScore) {
          bestScore = score;
          bestRow = r;
          bestDataStart = cand.dataStart;
          bestCols = {
            kode: activeKode,
            kodeBarang,
            uraian,
            jenis,
            snp,
            komponen,
            satuan,
            harga,
          };
        }
      }
    }

    // Fallback berbasis pola isi jika header tidak standar
    if (bestRow === -1 || !bestCols) {
      const colCodeHits = new Map<number, number>();
      const colTextHits = new Map<number, number>();
      const firstHitRow = new Map<number, number>();
      const sampleEnd = Math.min(values.length, 80);

      for (let r = 0; r < sampleEnd; r++) {
        const row = values[r] || [];
        for (let c = 0; c < row.length; c++) {
          const txt = cleanCellText(row[c]).replace(/\s+/g, ' ');
          if (!txt) continue;
          if (/^\d{1,2}(\.\d{1,4}){1,6}$/.test(txt)) {
            colCodeHits.set(c, (colCodeHits.get(c) || 0) + 1);
            if (!firstHitRow.has(c)) firstHitRow.set(c, r);
          } else if (txt.length >= 5 && /[a-zA-Z]{3,}/.test(txt) && !/^(jumlah|total|kode|uraian|nama|kegiatan)/i.test(txt)) {
            colTextHits.set(c, (colTextHits.get(c) || 0) + 1);
          }
        }
      }

      let detectedCodeCol = -1;
      let maxCodeHits = 0;
      for (const [c, hits] of colCodeHits.entries()) {
        if (hits >= 3 && hits > maxCodeHits) {
          maxCodeHits = hits;
          detectedCodeCol = c;
        }
      }
      if (detectedCodeCol !== -1) {
        let detectedUraianCol = -1;
        for (const [c, hits] of colTextHits.entries()) {
          if (c !== detectedCodeCol && hits >= 3 && c > detectedCodeCol) {
            detectedUraianCol = c;
            break;
          }
        }
        if (detectedUraianCol === -1) {
          for (const [c, hits] of colTextHits.entries()) {
            if (c !== detectedCodeCol && hits >= 3) {
              detectedUraianCol = c;
              break;
            }
          }
        }
        if (detectedUraianCol !== -1) {
          const startR = firstHitRow.get(detectedCodeCol) ?? 1;
          bestRow = Math.max(0, startR - 1);
          bestDataStart = startR;
          bestCols = {
            kode: detectedCodeCol,
            kodeBarang: -1,
            uraian: detectedUraianCol,
            jenis: -1,
            snp: -1,
            komponen: -1,
            satuan: -1,
            harga: -1,
          };
        }
      }
    }

    if (bestRow === -1 || !bestCols) continue;

    let addedHere = 0;
    for (let r = bestDataStart; r < values.length; r++) {
      const row = values[r];
      if (!row || row.every((v) => cleanCellText(v) === '')) continue;

      const kode = cleanCellText(row[bestCols.kode]).replace(/\n+/g, ' ');
      const kodeBarangRaw =
        bestCols.kodeBarang !== -1 ? cleanCellText(row[bestCols.kodeBarang]).replace(/\n+/g, ' ') : '';
      const uraian = cleanCellText(row[bestCols.uraian]).replace(/\n+/g, ' ');
      if (!kode || !uraian) {
        skippedCount++;
        continue;
      }
      if (/^(kode|kd\.?|no\.?|jumlah|total|subtotal)$/i.test(kode)) continue;
      if (!/\d/.test(kode)) {
        skippedCount++;
        continue;
      }

      const rawJenis = bestCols.jenis !== -1 ? cleanCellText(row[bestCols.jenis]) : '';
      const snp = bestCols.snp !== -1 ? cleanCellText(row[bestCols.snp]) : '';
      const komponen = bestCols.komponen !== -1 ? cleanCellText(row[bestCols.komponen]) : '';
      const satuan = bestCols.satuan !== -1 ? cleanCellText(row[bestCols.satuan]) : '';
      const hargaParsed =
        bestCols.harga !== -1 ? parseNumericScore(row[bestCols.harga]).skor : undefined;
      const jenisSheetHint = /modal|jasa|pegawai/i.test(sheetName) ? sheetName : file.name;
      const jenis = normalizeJenisBelanja(rawJenis, jenisSheetHint, kode, uraian);

      const key = `${jenis}|${kode.toLowerCase()}|${kodeBarangRaw.toLowerCase()}|${uraian.toLowerCase()}|${snp.toLowerCase()}|${komponen.toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          kode,
          kodeBarang: kodeBarangRaw || undefined,
          snp: snp || '',
          komponen: komponen || '',
          jenis,
          uraian,
          satuan: satuan || undefined,
          harga: hargaParsed && hargaParsed > 0 ? hargaParsed : undefined,
        });
        addedHere++;
      } else {
        duplicateCount++;
      }

      if (kodeBarangRaw && /\d/.test(kodeBarangRaw)) {
        const bKey = `${kodeBarangRaw.toLowerCase()}|${uraian.toLowerCase()}`;
        if (!barangMap.has(bKey)) {
          barangMap.set(bKey, {
            kodeBarang: kodeBarangRaw,
            namaBarang: uraian,
            jenis,
            satuan: satuan || undefined,
            harga: hargaParsed && hargaParsed > 0 ? hargaParsed : undefined,
            kodeArkas: kode,
            kategori: komponen || snp || sheetName,
          });
        }
      }
    }

    if (addedHere > 0) {
      usedSheets.push(sheetName);
    }
  }

  const items = Array.from(map.values());
  if (!items.length) {
    throw new Error(
      'Tidak ditemukan tabel Kode ARKAS yang valid. Pastikan file Excel memiliki minimal kolom "Kode" (berisi angka kode seperti 05.02.05) dan "Uraian/Kegiatan".'
    );
  }

  return {
    items,
    barangItems: Array.from(barangMap.values()),
    sheetNames: usedSheets,
    modalCount: items.filter((i) => i.jenis === 'Modal').length,
    jasaCount: items.filter((i) => i.jenis === 'Jasa').length,
    pegawaiCount: items.filter((i) => i.jenis === 'Pegawai').length,
    duplicateCount,
    skippedCount,
  };
}

export function downloadKamusArkasTemplate(): void {
  const sample = [
    {
      'Kode Baru': '05.02.05',
      'SNP Baru': 'Sarpras',
      'Komponen Baru': 'Pengembangan Perpustakaan',
      'Jenis Belanja': 'Modal',
      'Uraian Kegiatan Baru': 'Pengadaan buku pengayaan dan referensi',
    },
    {
      'Kode Baru': '04.06.01',
      'SNP Baru': 'PTK',
      'Komponen Baru': 'Pengembangan profesi GTK',
      'Jenis Belanja': 'Jasa',
      'Uraian Kegiatan Baru': 'Pelaksanaan kegiatan komunitas belajar di satuan pendidikan',
    },
    {
      'Kode Baru': '05.09.02',
      'SNP Baru': 'Sarpras',
      'Komponen Baru': 'Alat multimedia pembelajaran',
      'Jenis Belanja': 'Modal',
      'Uraian Kegiatan Baru':
        'Pengadaan Komputer Laptop, Notebook untuk Pembelajaran, Administrasi dan Perpustakaan',
    },
    {
      'Kode Baru': '06.05.08',
      'SNP Baru': 'Pengelolaan',
      'Komponen Baru': 'Administrasi kegiatan sekolah',
      'Jenis Belanja': 'Jasa',
      'Uraian Kegiatan Baru': 'Pembelian Bahan Habis Pakai (ATK, Tinta Printer, Kabel Ekstension, dsb)',
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  ws['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 36 }, { wch: 14 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Referensi ARKAS');
  XLSX.writeFile(wb, 'Template-Referensi-Kode-ARKAS.xlsx');
}

export function exportKamusArkasExcel(items: KamusArkasItem[], tahun = '2026'): void {
  const rows = items.map((item, idx) => ({
    No: idx + 1,
    'Kode Baru': item.kode,
    'SNP Baru': item.snp || '-',
    'Komponen Baru': item.komponen || '-',
    'Jenis Belanja': item.jenis,
    'Uraian Kegiatan Baru': item.uraian,
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 16 }, { wch: 38 }, { wch: 14 }, { wch: 70 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Referensi Kode ARKAS');
  XLSX.writeFile(wb, `Referensi-Kode-ARKAS-${tahun}.xlsx`);
}

export interface ParsedKamusBarangResult {
  items: KamusBarangItem[];
  sheetNames: string[];
  modalCount: number;
  jasaCount: number;
  pegawaiCount: number;
  duplicateCount: number;
  skippedCount: number;
}

export async function parseKamusBarangExcelFile(file: File): Promise<ParsedKamusBarangResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });

  if (!wb.SheetNames.length) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const map = new Map<string, KamusBarangItem>();
  const usedSheets: string[] = [];
  let duplicateCount = 0;
  let skippedCount = 0;

  const normHeader = (v: unknown) =>
    cleanCellText(v)
      .toLowerCase()
      .replace(/[\r\n_.\-/]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const findFirstMatchingCol = (
    headers: string[],
    patterns: RegExp[],
    exclude?: RegExp,
    skipIdx: number[] = []
  ): number => {
    for (const pattern of patterns) {
      for (let i = 0; i < headers.length; i++) {
        if (skipIdx.includes(i)) continue;
        const h = headers[i];
        if (!h) continue;
        if (exclude && exclude.test(h)) continue;
        if (pattern.test(h)) return i;
      }
    }
    return -1;
  };

  for (const sheetName of wb.SheetNames) {
    const normSheet = normalizeSheetName(sheetName);
    if (normSheet.includes('panduan') || normSheet.includes('petunjuk') || normSheet.includes('cover')) {
      continue;
    }

    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const values = readSheetValuesFast(sheet);
    if (!values.length) continue;

    let bestRow = -1;
    let bestDataStart = -1;
    let bestScore = 0;
    let bestCols: {
      kodeBarang: number;
      kodeRekening: number;
      namaBarang: number;
      rekeningBelanja: number;
      jenis: number;
      satuan: number;
      harga: number;
      kodeArkas: number;
      kategori: number;
    } | null = null;

    const scanLimit = Math.min(values.length, 50);
    for (let r = 0; r < scanLimit; r++) {
      const h1 = (values[r] || []).map(normHeader);
      if (h1.filter(Boolean).length < 2) continue;

      const h2 = r + 1 < values.length ? (values[r + 1] || []).map(normHeader) : [];
      const candidates: Array<{ headers: string[]; dataStart: number }> = [
        { headers: h1, dataStart: r + 1 },
      ];
      // Juga cek gabungan header 2 baris (mis. baris 1 "REKENING BELANJA", baris 2 "Kode | Uraian")
      if (h2.filter(Boolean).length >= 2) {
        const mergedLen = Math.max(h1.length, h2.length);
        const mergedHeaders: string[] = [];
        let hasTextOnly = true;
        for (let c = 0; c < mergedLen; c++) {
          const a = h1[c] || '';
          const b = h2[c] || '';
          if (/\d{2,}/.test(b)) hasTextOnly = false;
          mergedHeaders.push(a && b && a !== b ? `${a} ${b}` : a || b);
        }
        if (hasTextOnly) {
          candidates.push({ headers: mergedHeaders, dataStart: r + 2 });
        }
      }

      for (const cand of candidates) {
        const headers = cand.headers;

        const kodeBarang = findFirstMatchingCol(headers, [
          /\b(kode|kd|id)\s*(ref\s*)?(barang|ssh|sbu|aset|bmd|kib|inventaris|item|produk|komponen\s*barang)/,
          /\b(kodebarang|idbarang|iditem|idproduk|idaset|kodeaset)\b/,
          /\b(kode|kd|id)\s*(rekening|rek|belanja|akun|objek|sub\s*rincian)/,
          /\b(koderekening|idrekening|kdrek)\b/,
          /\b(no|nomor)\s*(kode\s*|id\s*)?(barang|rekening|rek|belanja|aset)/,
          /\bid\s*ref\b/,
          /^kode$/,
          /^kd$/,
          /^id$/,
          /^rekening$/,
        ]);

        const kodeRekening = findFirstMatchingCol(
          headers,
          [
            /\b(kode|kd|id)\s*(rekening|rek|akun|belanja)/,
            /\b(koderekening|idrekening|kdrek)\b/,
            /\b(no|nomor)\s*(rekening|rek)/,
            /^rekening$/,
          ],
          undefined,
          kodeBarang !== -1 ? [kodeBarang] : []
        );

        const namaBarang = findFirstMatchingCol(
          headers,
          [
            /\b(nama|uraian)\s*(barang|item|produk|komponen|aset|ssh|sbu|kegiatan|pekerjaan)/,
            /\b(namabarang|uraianbarang)\b/,
            /\bspesifikasi\b/,
            /\bdeskripsi\b/,
            /^barang$/,
            /^uraian$/,
            /\b(nama|uraian)\s*(belanja|rekening|akun)/,
            /\bnama\b/,
          ],
          /^(kode|kd|no|nomor|id)\b|^(kodebarang|idbarang|koderekening|idrekening)$/
        );

        const rekeningBelanja = findFirstMatchingCol(
          headers,
          [
            /\brekening\s*belanja\b/,
            /\b(nama|uraian)\s*(rekening|akun|belanja|objek|sub\s*rincian)/,
            /\b(objek|rincian|pos)\s*belanja\b/,
            /\bsub\s*rincian\s*objek\b/,
            /\bakun\s*belanja\b/,
            /\brekening\b/,
            /\bakun\b/,
          ],
          undefined,
          [kodeBarang, namaBarang].filter((x) => x !== -1)
        );

        const jenis = findFirstMatchingCol(
          headers,
          [
            /\bjenis\s*(belanja|barang|anggaran|pengeluaran|modal|jasa)?\b/,
            /\bkelompok\s*(belanja|barang)\b/,
            /modal.*jasa|jasa.*modal/,
            /^tipe$/,
            /^jenis$/,
            /^belanja$/,
          ],
          /kode|rekening|uraian|nama/
        );

        const satuan = findFirstMatchingCol(headers, [/^satuan$/, /\bsatuan\b/, /\bunit\b/]);
        const harga = findFirstMatchingCol(headers, [/\bharga\b/, /\btarif\b/, /\bbiaya\b/]);
        const kodeArkas = findFirstMatchingCol(
          headers,
          [
            /\b(kode|kd\.?)\s*(arkas|kegiatan|sub\s*kegiatan|aktivitas|program|giat)/,
            /\bid\s*(kegiatan|giat)/,
            /\bsub\s*kegiatan\b/,
          ],
          /barang|rekening|ssh|sbu|aset|bmd/
        );
        const kategori = findFirstMatchingCol(
          headers,
          [/\bkategori\b/, /\bkomponen\b/, /\bsnp\b/, /\bkelompok\b/],
          undefined,
          [kodeBarang, namaBarang, rekeningBelanja, jenis].filter((x) => x !== -1)
        );

        const score =
          (kodeBarang !== -1 ? 3 : 0) +
          (namaBarang !== -1 ? 3 : 0) +
          (rekeningBelanja !== -1 ? 2 : 0) +
          (kodeRekening !== -1 ? 2 : 0) +
          (jenis !== -1 ? 2 : 0) +
          (satuan !== -1 ? 1 : 0) +
          (harga !== -1 ? 1 : 0) +
          (kodeArkas !== -1 ? 2 : 0);

        if (kodeBarang !== -1 && namaBarang !== -1 && score > bestScore) {
          bestScore = score;
          bestRow = r;
          bestDataStart = cand.dataStart;
          bestCols = {
            kodeBarang,
            kodeRekening,
            namaBarang,
            rekeningBelanja,
            jenis,
            satuan,
            harga,
            kodeArkas,
            kategori,
          };
        }
      }
    }

    // Fallback berbasis pola isi: jika header tidak standar tetapi terdapat kolom kode bertitik (mis. 5.2.02.xx / 5.1.02.xx / 1.3.xx)
    if (bestRow === -1 || !bestCols) {
      const colCodeHits = new Map<number, number>();
      const colTextHits = new Map<number, number>();
      const firstHitRow = new Map<number, number>();
      const sampleEnd = Math.min(values.length, 80);

      for (let r = 0; r < sampleEnd; r++) {
        const row = values[r] || [];
        for (let c = 0; c < row.length; c++) {
          const txt = cleanCellText(row[c]).replace(/\s+/g, ' ');
          if (!txt) continue;
          if (/^\d{1,2}(\.\d{1,4}){2,6}$/.test(txt)) {
            colCodeHits.set(c, (colCodeHits.get(c) || 0) + 1);
            if (!firstHitRow.has(c)) firstHitRow.set(c, r);
          } else if (txt.length >= 5 && /[a-zA-Z]{3,}/.test(txt) && !/^(jumlah|total|kode|uraian|nama|rekening)/i.test(txt)) {
            colTextHits.set(c, (colTextHits.get(c) || 0) + 1);
          }
        }
      }

      let detectedCodeCol = -1;
      let maxCodeHits = 0;
      for (const [c, hits] of colCodeHits.entries()) {
        if (hits >= 3 && hits > maxCodeHits) {
          maxCodeHits = hits;
          detectedCodeCol = c;
        }
      }

      if (detectedCodeCol !== -1) {
        let detectedNameCol = -1;
        let detectedRekCol = -1;
        let detectedArkasCol = -1;

        for (const [c, hits] of colTextHits.entries()) {
          if (c === detectedCodeCol || hits < 3) continue;
          if (detectedNameCol === -1 && c > detectedCodeCol) {
            detectedNameCol = c;
          } else if (detectedRekCol === -1 && c !== detectedNameCol) {
            const sampleVals = values
              .slice(firstHitRow.get(detectedCodeCol) ?? 0, sampleEnd)
              .map((r) => cleanCellText(r?.[c]))
              .filter(Boolean)
              .slice(0, 10);
            const looksLikeRekening = sampleVals.some(
              (v) => /^(5\.\d|1\.3)/.test(v) || /\bbelanja\b|\brekening\b/i.test(v)
            );
            if (looksLikeRekening) {
              detectedRekCol = c;
            }
          }
        }
        if (detectedNameCol === -1) {
          for (const [c, hits] of colTextHits.entries()) {
            if (c !== detectedCodeCol && hits >= 3) {
              detectedNameCol = c;
              break;
            }
          }
        }
        // Cek apakah ada kolom kode ARKAS (format 05.02.05) terpisah
        for (const [c, hits] of colCodeHits.entries()) {
          if (c === detectedCodeCol || hits < 2) continue;
          const sampleRow = firstHitRow.get(c) ?? 0;
          const sampleVal = cleanCellText(values[sampleRow]?.[c]);
          if (/^\d{2}\.\d{2}\.\d{2}$/.test(sampleVal)) {
            detectedArkasCol = c;
            break;
          }
        }

        if (detectedNameCol !== -1) {
          const startR = firstHitRow.get(detectedCodeCol) ?? 1;
          bestRow = Math.max(0, startR - 1);
          bestDataStart = startR;
          bestCols = {
            kodeBarang: detectedCodeCol,
            kodeRekening: -1,
            namaBarang: detectedNameCol,
            rekeningBelanja: detectedRekCol,
            jenis: -1,
            satuan: -1,
            harga: -1,
            kodeArkas: detectedArkasCol,
            kategori: -1,
          };
        }
      }
    }

    if (bestRow === -1 || !bestCols) continue;

    let addedHere = 0;
    for (let r = bestDataStart; r < values.length; r++) {
      const row = values[r];
      if (!row || row.every((v) => cleanCellText(v) === '')) continue;

      const rawKodeBarang = cleanCellText(row[bestCols.kodeBarang]).replace(/\n+/g, ' ').trim();
      const rawKodeRek =
        bestCols.kodeRekening !== -1
          ? cleanCellText(row[bestCols.kodeRekening]).replace(/\n+/g, ' ').trim()
          : '';
      const namaBarang = cleanCellText(row[bestCols.namaBarang]).replace(/\n+/g, ' ').trim();

      const kodeBarang = rawKodeBarang || rawKodeRek;
      if (!kodeBarang || !namaBarang) {
        skippedCount++;
        continue;
      }
      if (
        /^(id(\s*barang|\s*rekening)?|kode(\s*barang|\s*rekening)?|kd\.?|no\.?|nomor|jumlah|total|subtotal|rekening|uraian|nama|keterangan|satuan|harga|jenis|-)$/i.test(
          kodeBarang
        )
      ) {
        continue;
      }
      if (!/[a-z0-9]/i.test(kodeBarang)) {
        skippedCount++;
        continue;
      }

      const rawRekText =
        bestCols.rekeningBelanja !== -1 && bestCols.rekeningBelanja !== bestCols.namaBarang
          ? cleanCellText(row[bestCols.rekeningBelanja]).replace(/\n+/g, ' ').trim()
          : '';

      let rekeningBelanja = '';
      if (rawKodeRek && rawKodeRek !== kodeBarang && rawRekText) {
        rekeningBelanja = rawRekText.includes(rawKodeRek)
          ? rawRekText
          : `${rawKodeRek} - ${rawRekText}`;
      } else if (rawRekText) {
        rekeningBelanja = rawRekText;
      } else if (rawKodeRek && rawKodeRek !== kodeBarang) {
        rekeningBelanja = rawKodeRek;
      }

      const rawJenis = bestCols.jenis !== -1 ? cleanCellText(row[bestCols.jenis]) : '';
      const jenisSheetHint = /modal|jasa|pegawai/i.test(sheetName) ? sheetName : file.name;
      const combinedHint = `${rawJenis} ${rekeningBelanja} ${namaBarang} ${jenisSheetHint}`.toLowerCase();
      let jenisHint = rawJenis;
      if (!jenisHint) {
        if (
          kodeBarang.startsWith('5.2') ||
          kodeBarang.startsWith('1.3') ||
          rawKodeRek.startsWith('5.2') ||
          rawKodeRek.startsWith('1.3') ||
          /belanja\s*modal|\bmodal\b|aset\s*tetap/.test(combinedHint)
        ) {
          jenisHint = 'Modal';
        } else if (
          kodeBarang.startsWith('5.1.01') ||
          rawKodeRek.startsWith('5.1.01') ||
          /belanja\s*pegawai/.test(combinedHint)
        ) {
          jenisHint = 'Pegawai';
        } else if (
          kodeBarang.startsWith('5.1.02') ||
          rawKodeRek.startsWith('5.1.02') ||
          /\bjasa\b|bahan\s*habis|operasional/.test(combinedHint)
        ) {
          jenisHint = 'Jasa';
        } else {
          jenisHint = jenisSheetHint;
        }
      }
      const jenis = normalizeJenisBelanja(jenisHint, jenisSheetHint);
      const satuan = bestCols.satuan !== -1 ? cleanCellText(row[bestCols.satuan]) : '';
      const hargaParsed =
        bestCols.harga !== -1 ? parseNumericScore(row[bestCols.harga]).skor : undefined;
      let kodeArkas =
        bestCols.kodeArkas !== -1 ? cleanCellText(row[bestCols.kodeArkas]).replace(/\n+/g, ' ') : '';
      const kategori = bestCols.kategori !== -1 ? cleanCellText(row[bestCols.kategori]) : '';

      // Ekstrak kode ARKAS (mis. "05.02.05") jika tergabung dengan nama kegiatan di kolom kodeArkas atau kategori
      if (kodeArkas) {
        const matchArkas = kodeArkas.match(/\b(\d{2}\.\d{2}(?:\.\d{2})?)\b/);
        if (matchArkas) kodeArkas = matchArkas[1];
      } else if (kategori) {
        const matchKat = kategori.match(/\b(\d{2}\.\d{2}\.\d{2})\b/);
        if (matchKat) kodeArkas = matchKat[1];
      }

      const key = `${jenis}|${kodeBarang.toLowerCase()}|${namaBarang.toLowerCase()}|${rekeningBelanja.toLowerCase()}|${satuan.toLowerCase()}|${hargaParsed || 0}|${kategori.toLowerCase()}|${(kodeArkas || '').toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          kodeBarang,
          namaBarang,
          rekeningBelanja: rekeningBelanja || undefined,
          jenis,
          satuan: satuan || undefined,
          harga: hargaParsed && hargaParsed > 0 ? hargaParsed : undefined,
          kodeArkas: kodeArkas || undefined,
          kategori: kategori || undefined,
        });
        addedHere++;
      } else {
        duplicateCount++;
      }
    }

    if (addedHere > 0) {
      usedSheets.push(sheetName);
    }
  }

  const items = Array.from(map.values());
  if (!items.length) {
    throw new Error(
      'Tidak ditemukan tabel Kode Barang yang valid. Pastikan file Excel memiliki minimal kolom "Kode Barang" / "ID Barang" (atau "Kode Rekening") dan "Nama Barang / Uraian".'
    );
  }

  return {
    items,
    sheetNames: usedSheets,
    modalCount: items.filter((i) => i.jenis === 'Modal').length,
    jasaCount: items.filter((i) => i.jenis === 'Jasa').length,
    pegawaiCount: items.filter((i) => i.jenis === 'Pegawai').length,
    duplicateCount,
    skippedCount,
  };
}

export function downloadKamusBarangTemplate(): void {
  const sample = [
    {
      'Kode Barang': '5.1.02.01.01.0024',
      'Nama Barang': 'Alat Tulis Kantor (ATK) Lengkap',
      'Jenis Belanja': 'Jasa',
      Satuan: 'Paket',
      Harga: 250000,
      'Kode ARKAS': '06.05.08',
      Kategori: 'Bahan Habis Pakai',
    },
    {
      'Kode Barang': '5.2.05.01.01.0003',
      'Nama Barang': 'Buku Pengayaan & Referensi Perpustakaan',
      'Jenis Belanja': 'Modal',
      Satuan: 'Eksemplar',
      Harga: 65000,
      'Kode ARKAS': '05.02.05',
      Kategori: 'Modal Perpustakaan',
    },
    {
      'Kode Barang': '5.2.02.10.01.0002',
      'Nama Barang': 'Laptop / Chromebook Pembelajaran',
      'Jenis Belanja': 'Modal',
      Satuan: 'Unit',
      Harga: 6500000,
      'Kode ARKAS': '05.09.02',
      Kategori: 'Modal TIK',
    },
    {
      'Kode Barang': '5.1.02.01.01.0052',
      'Nama Barang': 'Konsumsi Rapat / Kegiatan KKG Sekolah',
      'Jenis Belanja': 'Jasa',
      Satuan: 'Kotak',
      Harga: 35000,
      'Kode ARKAS': '04.06.01',
      Kategori: 'Konsumsi Kegiatan',
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, 'Kode Barang');
  XLSX.writeFile(wb, 'Template-Referensi-Kode-Barang.xlsx');
}

export interface InferredArkasMapping {
  standarKode: StandarNasionalKode;
  kodeArkas: string;
  kegiatanArkas: string;
  kodeBarang: string;
  rekeningBelanja: string;
  jenisBelanja: JenisBelanja;
  uraian: string;
  satuan: string;
  harga: number;
}

const VALID_STANDAR_KODES = new Set<StandarNasionalKode>([
  '01',
  '02',
  '03',
  '04',
  '05',
  '06',
  '07',
  '08',
]);

export function isStandarNasionalKode(v: string): v is StandarNasionalKode {
  return VALID_STANDAR_KODES.has(v as StandarNasionalKode);
}

export function getStandarInfo(kode: StandarNasionalKode | string): StandarNasionalInfo {
  const found = STANDAR_NASIONAL_LIST.find((s) => s.kode === kode);
  return found || STANDAR_NASIONAL_LIST[2]; // default 03 Standar Proses
}

export function detectStandarFromText(text: string): StandarNasionalKode {
  const q = String(text || '').toLowerCase();
  if (/\b(honor|honorarium|gaji|honorer|materai|bank|bendahara|pembiayaan)\b/.test(q)) {
    return '07';
  }
  if (
    /\b(asesmen|tka|anbk|asbk|diagnostik|evaluasi|ulangan|sumatif|formatif|kisi-kisi|soal\s*ujian|rapor\s*hasil|akm)\b/.test(
      q
    )
  ) {
    return '08';
  }
  if (
    /\b(komunitas\s*belajar|kkg|mgmp|mkks|kkks|workshop|iht|pelatihan|diklat|pmm|berbagi\s*praktik|kompetensi\s*guru|refleksi|observasi\s*kelas|narasumber|ptk|tendik)\b/.test(
      q
    )
  ) {
    return '04';
  }
  if (
    /\b(laptop|chromebook|komputer|desktop|printer|scanner|proyektor|lcd|buku\s*perpustakaan|pengadaan\s*buku|pojok\s*baca|rak\s*buku|meubelair|sarpras|sarana|prasarana|alat\s*peraga|pemeliharaan|perbaikan\s*ruang)\b/.test(
      q
    )
  ) {
    return '05';
  }
  if (/\b(kurikulum|kosp|ktsp|silabus|atp|cp|modul\s*ajar|rpp|standar\s*isi)\b/.test(q)) {
    return '02';
  }
  if (
    /\b(rkas|rkjm|rkt|dapodik|atk|kertas|tinta|listrik|air|internet|wifi|tata\s*usaha|pengelolaan|kebersihan|sanitasi|manajemen\s*sekolah)\b/.test(
      q
    )
  ) {
    return '06';
  }
  if (
    /\b(kompetensi\s*lulusan|skl|bimbingan\s*belajar|pengayaan|lulusan|klinik\s*membaca|karakter\s*lulusan|profil\s*pelajar)\b/.test(
      q
    )
  ) {
    return '01';
  }
  return '03';
}

export function resolveStandarKode(
  explicitStandar?: string,
  kodeArkas?: string,
  fallbackText?: string
): StandarNasionalKode {
  if (explicitStandar && isStandarNasionalKode(explicitStandar)) {
    return explicitStandar;
  }
  const prefix = String(kodeArkas || '').trim().slice(0, 2);
  if (isStandarNasionalKode(prefix)) {
    return prefix;
  }
  return detectStandarFromText(fallbackText || '');
}

export function getArkasAkunBelanja(item: Pick<ArkasItem, 'jenisBelanja' | 'kodeBarang' | 'kodeArkas'>): ArkasAkunBelanja {
  const kb = (item.kodeBarang || '').trim();
  const ka = (item.kodeArkas || '').trim();
  if (item.jenisBelanja === 'Modal') {
    if (kb.startsWith('5.2.05') || ka.startsWith('05.02') || kb.includes('buku')) {
      return 'Aset';
    }
    return 'Alat dan Mesin';
  }
  return 'Operasional';
}

export function getTahapAmounts(item: Pick<ArkasItem, 'bulan' | 'volume' | 'harga'>): {
  tahap1: number;
  tahap2: number;
} {
  const total = (Number(item.volume) || 0) * (Number(item.harga) || 0);
  if (total <= 0) return { tahap1: 0, tahap2: 0 };
  const b = (item.bulan || '').trim().toLowerCase();
  if (
    b === 'januari' ||
    b === 'februari' ||
    b === 'maret' ||
    b === 'april' ||
    b === 'mei' ||
    b === 'juni' ||
    b === 'triwulan 1' ||
    b === 'triwulan 2'
  ) {
    return { tahap1: total, tahap2: 0 };
  }
  if (
    b === 'juli' ||
    b === 'agustus' ||
    b === 'september' ||
    b === 'oktober' ||
    b === 'november' ||
    b === 'desember' ||
    b === 'triwulan 3' ||
    b === 'triwulan 4'
  ) {
    return { tahap1: 0, tahap2: total };
  }
  const t1 = Math.round(total / 2);
  return { tahap1: t1, tahap2: total - t1 };
}

export function inferArkasMappingFromText(
  text: string,
  kamusArkas: KamusArkasItem[] = KAMUS_KODE_ARKAS,
  kamusBarang: KamusBarangItem[] = KAMUS_KODE_BARANG,
  preferredStandar?: StandarNasionalKode
): InferredArkasMapping {
  const q = String(text || '').toLowerCase();

  let targetKodeArkas = '05.02.05';
  let preferredBarangKode = '';

  if (/\b(honor|honorarium|gaji|honorer)\b/.test(q)) {
    targetKodeArkas = '07.12.01';
  } else if (/\b(laptop|chromebook|notebook)\b/.test(q)) {
    targetKodeArkas = '05.09.02';
  } else if (/\b(komputer|desktop|pc)\b/.test(q)) {
    targetKodeArkas = '05.09.01';
  } else if (/\b(printer|scanner)\b/.test(q)) {
    targetKodeArkas = '05.09.04';
  } else if (/\b(proyektor|lcd|smart\s*tv|multimedia)\b/.test(q)) {
    targetKodeArkas = '05.09.05';
  } else if (/\b(buku|perpustakaan|pojok\s*baca|bacaan|referensi|teks|sastra|minat\s*baca)\b/.test(q)) {
    targetKodeArkas = /\b(teks\s*utama|buku\s*pelajaran)\b/.test(q) ? '05.02.03' : '05.02.05';
  } else if (/\b(komunitas\s*belajar|kkg|mgmp|mkks|kkks|workshop|iht|pelatihan|diklat|pmm|berbagi\s*praktik|kompetensi\s*guru|refleksi|observasi\s*kelas)\b/.test(q)) {
    targetKodeArkas = /\b(antar\s*sekolah|kkg|mgmp|mkks)\b/.test(q) ? '04.06.02' : '04.06.01';
    preferredBarangKode = /\b(narasumber|pelatih|pembicara|instruktur|fasilitator)\b/.test(q)
      ? '5.1.02.02.01.0003'
      : /\b(makan|minum|konsumsi|snack)\b/.test(q)
        ? '5.1.02.01.01.0052'
        : /\b(modul|materi|cetak|buku)\b/.test(q)
          ? '5.1.02.01.01.0026'
          : '5.1.02.01.01.0024';
  } else if (/\b(kurikulum|kosp|ktsp|silabus|modul\s*ajar|rpp)\b/.test(q)) {
    targetKodeArkas = '02.03.01';
    preferredBarangKode = /\b(cetak|penggandaan|dokumen)\b/.test(q)
      ? '5.1.02.01.01.0026'
      : /\b(kertas|cover)\b/.test(q)
        ? '5.1.02.01.01.0025'
        : /\b(makan|minum|konsumsi)\b/.test(q)
          ? '5.1.02.01.01.0052'
          : '5.1.02.01.01.0024';
  } else if (/\b(bimbingan\s*belajar|pengayaan|kompetensi\s*lulusan|klinik\s*membaca)\b/.test(q)) {
    targetKodeArkas = '01.03.01';
    preferredBarangKode = '5.1.02.01.01.0058';
  } else if (/\b(p5|projek|proyek|praktik|media\s*pembelajaran)\b/.test(q)) {
    targetKodeArkas = '03.03.04';
    preferredBarangKode = '5.1.02.01.01.0055';
  } else if (/\b(alat\s*peraga|kit|ipa|matematika)\b/.test(q)) {
    targetKodeArkas = '05.08.02';
    preferredBarangKode = '5.2.02.08.01.0001';
  } else if (/\b(numerasi|literasi)\b/.test(q)) {
    targetKodeArkas = '03.03.02';
    preferredBarangKode = '5.1.02.01.01.0058';
  } else if (/\b(perundungan|bullying|kekerasan|tppk|roots|aman|nyaman)\b/.test(q)) {
    targetKodeArkas = '03.03.10';
    preferredBarangKode = '5.1.02.01.01.0026';
  } else if (/\b(kebinekaan|toleransi|moderasi|agama|seni\s*budaya|inklusif|disabilitas|karakter)\b/.test(q)) {
    targetKodeArkas = '03.03.21';
    preferredBarangKode = '5.1.02.01.01.0058';
  } else if (/\b(ekstrakurikuler|pramuka)\b/.test(q)) {
    targetKodeArkas = /\bpramuka\b/.test(q) ? '03.03.06' : '03.03.07';
    preferredBarangKode = '5.1.02.02.01.0013';
  } else if (/\b(supervisi)\b/.test(q)) {
    targetKodeArkas = '03.04.01';
    preferredBarangKode = '5.1.02.01.01.0026';
  } else if (/\b(asesmen|tka|anbk|diagnostik|evaluasi|ulangan|sumatif|formatif)\b/.test(q)) {
    targetKodeArkas = '08.04.02';
    preferredBarangKode = '5.1.02.01.01.0026';
  } else if (/\b(uks|kesehatan|sanitasi|kebersihan)\b/.test(q)) {
    targetKodeArkas = '03.05.02';
    preferredBarangKode = '5.1.02.01.01.0037';
  } else if (/\b(meubelair|rak\s*buku|lemari|sarpras|perbaikan|pemeliharaan)\b/.test(q)) {
    targetKodeArkas = '05.08.04';
    preferredBarangKode = '5.2.02.05.01.0005';
  } else if (/\b(atk|kertas|tinta|administrasi)\b/.test(q)) {
    targetKodeArkas = '06.05.08';
    preferredBarangKode = '5.1.02.01.01.0024';
  } else {
    const pool = preferredStandar
      ? kamusArkas.filter((k) => k.kode.startsWith(preferredStandar + '.'))
      : kamusArkas;
    const searchPool = pool.length ? pool : kamusArkas;
    const tokens = q
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    let bestScore = 0;
    for (const k of searchPool) {
      const hay = `${k.komponen} ${k.uraian}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score++;
      }
      if (score > bestScore) {
        bestScore = score;
        targetKodeArkas = k.kode;
      }
    }
    if (bestScore === 0 && preferredStandar && searchPool[0]) {
      targetKodeArkas = searchPool[0].kode;
    }
  }

  // Jika pengguna memilih Standar tertentu di luar hasil deteksi kata kunci, sesuaikan ke kode pada Standar tersebut
  if (preferredStandar && !targetKodeArkas.startsWith(preferredStandar + '.')) {
    const inStandar = kamusArkas.filter((k) => k.kode.startsWith(preferredStandar + '.'));
    if (inStandar.length > 0) {
      const tokens = q
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 4);
      let bestItem = inStandar[0];
      let bestScore = -1;
      for (const k of inStandar) {
        const hay = `${k.komponen} ${k.uraian}`.toLowerCase();
        const score = tokens.reduce((s, tok) => s + (hay.includes(tok) ? 1 : 0), 0);
        if (score > bestScore) {
          bestScore = score;
          bestItem = k;
        }
      }
      targetKodeArkas = bestItem.kode;
      preferredBarangKode = '';
    }
  }

  const refArkas = findKamusArkas(targetKodeArkas, kamusArkas);
  const exactBarangForArkas = kamusBarang.filter(
    (b) => (b.kodeArkas || '').trim().toLowerCase() === targetKodeArkas.trim().toLowerCase()
  );
  const refBarang =
    (exactBarangForArkas.length > 0
      ? findKamusBarangByArkas(targetKodeArkas, exactBarangForArkas, text)
      : null) ||
    (preferredBarangKode ? findKamusBarangByKode(preferredBarangKode, kamusBarang) : null) ||
    findKamusBarangByArkas(targetKodeArkas, kamusBarang, text);

  const standarKode = resolveStandarKode(preferredStandar, refArkas?.kode || targetKodeArkas, text);

  return {
    standarKode,
    kodeArkas: refArkas?.kode || refBarang?.kodeArkas || targetKodeArkas,
    kegiatanArkas: refArkas?.komponen || getStandarInfo(standarKode).nama,
    kodeBarang: refBarang?.kodeBarang || refArkas?.kodeBarang || '',
    rekeningBelanja:
      refBarang?.rekeningBelanja || refBarang?.namaBarang || 'Belanja Barang dan Jasa BOSP',
    jenisBelanja: refBarang?.jenis || refArkas?.jenis || 'Jasa',
    uraian: refArkas?.uraian || refBarang?.namaBarang || 'Belanja pendukung kegiatan prioritas',
    satuan: refBarang?.satuan || refArkas?.satuan || 'Paket',
    harga: refBarang?.harga || refArkas?.harga || 65000,
  };
}

export interface DetailedArkasSpec {
  standarKode: StandarNasionalKode;
  kodeArkas: string;
  kegiatanArkas: string;
  kodeBarang: string;
  rekeningBelanja: string;
  jenisBelanja: JenisBelanja;
  uraian: string;
  bulan: string;
  volume: number;
  satuan: string;
  harga: number;
}

/**
 * Membaca otomatis Standar Nasional (8 SNP) dari Inspirasi Kegiatan yang dipilih,
 * lalu memperincinya ke dalam 2-3 bentuk kegiatan & uraian belanja ARKAS 4 siap pakai
 * berdasarkan daftar barang resmi non-konsumsi yang relevan dengan pembelajaran sekolah.
 */
export function generateDetailedArkasFromInspirasi(params: {
  indikator: string;
  program: string;
  inspirasi: string;
  standarOverride?: StandarNasionalKode;
  kamusArkas?: KamusArkasItem[];
  kamusBarang?: KamusBarangItem[];
}): DetailedArkasSpec[] {
  const kamusArkas = params.kamusArkas || KAMUS_KODE_ARKAS;
  const kamusBarang = params.kamusBarang || KAMUS_KODE_BARANG;
  const combined = `${params.inspirasi} ${params.program} ${params.indikator}`;
  const q = combined.toLowerCase();
  const standar =
    params.standarOverride && isStandarNasionalKode(params.standarOverride)
      ? params.standarOverride
      : detectStandarFromText(combined);

  const shortTopic =
    (params.inspirasi || params.program || 'Kegiatan Prioritas')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140) || 'Kegiatan Prioritas';

  const makeSpec = (
    kodeArkas: string,
    kodeBarang: string,
    uraianCustom: string,
    bulan: string,
    volume: number,
    fallbackJenis: JenisBelanja = 'Jasa'
  ): DetailedArkasSpec => {
    const refArkas = findKamusArkas(kodeArkas, kamusArkas);
    const exactForArkas = kamusBarang.filter(
      (b) => (b.kodeArkas || '').trim().toLowerCase() === kodeArkas.trim().toLowerCase()
    );
    const refBarang =
      (exactForArkas.length > 0
        ? findKamusBarangByArkas(kodeArkas, exactForArkas, uraianCustom)
        : null) ||
      findKamusBarangByKode(kodeBarang, kamusBarang) ||
      findKamusBarangByArkas(kodeArkas, kamusBarang, uraianCustom);
    const jenis: JenisBelanja =
      refBarang?.jenis || refArkas?.jenis || fallbackJenis;
    return {
      standarKode: standar,
      kodeArkas: refArkas?.kode || kodeArkas,
      kegiatanArkas: refArkas?.komponen || getStandarInfo(standar).nama,
      kodeBarang: refBarang?.kodeBarang || kodeBarang,
      rekeningBelanja:
        refBarang?.rekeningBelanja ||
        refBarang?.namaBarang ||
        'Belanja Barang dan Jasa BOSP',
      jenisBelanja: jenis,
      uraian: uraianCustom.slice(0, 500),
      bulan,
      volume,
      satuan: refBarang?.satuan || refArkas?.satuan || 'Paket',
      harga: refBarang?.harga || refArkas?.harga || 100000,
    };
  };

  switch (standar) {
    case '01':
      return [
        makeSpec(
          '01.03.01',
          '5.1.02.01.01.0058',
          `Pengadaan modul pengayaan & lembar asesmen kompetensi lulusan: ${shortTopic}`,
          'Februari',
          20,
          'Jasa'
        ),
        makeSpec(
          '01.03.01',
          '5.1.02.01.01.0055',
          `Pengadaan alat & bahan praktik pembelajaran/media penguatan karakter: ${shortTopic}`,
          'Maret',
          2,
          'Jasa'
        ),
        makeSpec(
          '01.02.03',
          '5.1.02.01.01.0024',
          `ATK dan bahan pendukung klinik belajar/penguatan SKL: ${shortTopic}`,
          'April',
          2,
          'Jasa'
        ),
      ];

    case '02':
      return [
        makeSpec(
          '02.03.01',
          '5.1.02.01.01.0024',
          `Pengadaan ATK & bahan penyusunan Kurikulum Satuan Pendidikan (KOSP): ${shortTopic}`,
          'Juli',
          2,
          'Jasa'
        ),
        makeSpec(
          '02.06.01',
          '5.1.02.01.01.0026',
          `Penggandaan dokumen KOSP, modul ajar, dan perangkat kurikulum`,
          'Agustus',
          2,
          'Jasa'
        ),
        makeSpec(
          '02.03.01',
          '5.1.02.01.01.0025',
          `Kertas HVS dan cover penyusunan perangkat kurikulum serta silabus guru`,
          'Juli',
          3,
          'Jasa'
        ),
      ];

    case '04':
      return [
        makeSpec(
          '04.06.05',
          '5.1.02.02.01.0003',
          `Honorarium narasumber/fasilitator peningkatan kompetensi guru: ${shortTopic}`,
          'Maret',
          4,
          'Jasa'
        ),
        makeSpec(
          /\b(antar\s*sekolah|kkg|mgmp|mkks)\b/.test(q) ? '04.06.02' : '04.06.01',
          '5.1.02.01.01.0024',
          `ATK, modul pelatihan, dan bahan materi Komunitas Belajar (Kombel) / KKG: ${shortTopic}`,
          'Februari',
          2,
          'Jasa'
        ),
        makeSpec(
          '04.06.01',
          '5.1.02.01.01.0026',
          `Penggandaan materi pelatihan, lembar observasi refleksi, dan panduan praktik baik guru`,
          'Februari',
          2,
          'Jasa'
        ),
      ];

    case '05':
      if (/\b(laptop|komputer|pc|proyektor|printer|scanner|tik|multimedia)\b/.test(q)) {
        return [
          makeSpec(
            /\b(proyektor|lcd|tv)\b/.test(q)
              ? '05.09.05'
              : /\b(komputer|pc)\b/.test(q)
                ? '05.09.01'
                : '05.09.02',
            /\b(proyektor|lcd|tv)\b/.test(q)
              ? '5.2.02.06.01.0001'
              : /\b(komputer|pc)\b/.test(q)
                ? '5.2.02.10.01.0001'
                : '5.2.02.10.01.0002',
            `Pengadaan perangkat TIK/multimedia penunjang pembelajaran: ${shortTopic}`,
            'April',
            1,
            'Modal'
          ),
          makeSpec(
            '05.08.03',
            '5.1.02.02.01.0071',
            `Pemeliharaan perangkat TIK dan sarana multimedia pembelajaran`,
            'September',
            2,
            'Jasa'
          ),
        ];
      }
      return [
        makeSpec(
          '05.02.05',
          '5.2.05.01.01.0003',
          `Pengadaan buku pengayaan, referensi, dan koleksi pojok baca: ${shortTopic}`,
          'Maret',
          25,
          'Modal'
        ),
        makeSpec(
          '05.08.04',
          '5.2.02.05.01.0005',
          `Pengadaan rak buku/meubelair penunjang sarana pembelajaran: ${shortTopic}`,
          'Mei',
          1,
          'Modal'
        ),
        makeSpec(
          '05.05.01',
          '5.1.02.01.01.0055',
          `Pembuatan media pembelajaran dan alat peraga edukatif`,
          'Agustus',
          2,
          'Jasa'
        ),
      ];

    case '06':
      return [
        makeSpec(
          '06.05.01',
          '5.1.02.01.01.0024',
          `Pengadaan ATK dan kertas penyusunan perencanaan program sekolah (RKJM/RKT/RKAS): ${shortTopic}`,
          'Januari',
          2,
          'Jasa'
        ),
        makeSpec(
          '06.05.08',
          '5.1.02.01.01.0029',
          `Tinta printer dan bahan habis pakai operasional kantor sekolah`,
          'Februari',
          3,
          'Jasa'
        ),
        makeSpec(
          '06.07.05',
          '5.1.02.02.01.0063',
          `Pembayaran langganan jasa internet penunjang layanan & pengelolaan sekolah`,
          'Jan - Des',
          12,
          'Jasa'
        ),
      ];

    case '07':
      return [
        makeSpec(
          '07.12.01',
          '5.1.02.02.01.0014',
          `Pembayaran honorarium pendidik/tenaga kependidikan non-ASN sesuai ketentuan Juknis`,
          'Jan - Des',
          12,
          'Pegawai'
        ),
        makeSpec(
          '07.05.03',
          '5.1.02.01.01.0026',
          `Penggandaan laporan keuangan, sosialisasi, dan pelaporan BOSP: ${shortTopic}`,
          'Juni',
          2,
          'Jasa'
        ),
      ];

    case '08':
      return [
        makeSpec(
          /\b(tka|anbk|asbk|asesmen\s*nasional)\b/.test(q) ? '08.04.01' : '08.04.02',
          '5.1.02.01.01.0026',
          `Penggandaan naskah soal dan instrumen asesmen diagnostik/formatif/sumatif: ${shortTopic}`,
          'Maret',
          2,
          'Jasa'
        ),
        makeSpec(
          '08.04.05',
          '5.1.02.01.01.0025',
          `Pengadaan kertas HVS dan bahan cetak evaluasi hasil belajar`,
          'September',
          5,
          'Jasa'
        ),
        makeSpec(
          '08.06.01',
          '5.1.02.01.01.0024',
          `ATK dan instrumen analisis hasil asesmen serta tindak lanjut pembelajaran guru`,
          'April',
          2,
          'Jasa'
        ),
      ];

    case '03':
    default: {
      if (/\b(perundungan|bullying|kekerasan|tppk|roots|aman|inklusif)\b/.test(q)) {
        return [
          makeSpec(
            '03.03.10',
            '5.1.02.01.01.0026',
            `Banner, poster, dan materi sosialisasi pencegahan kekerasan/TPPK/Roots: ${shortTopic}`,
            'Februari',
            2,
            'Jasa'
          ),
          makeSpec(
            '03.03.11',
            '5.1.02.01.01.0058',
            `Pengadaan buku cerita karakter dan bahan literasi sekolah ramah anak`,
            'Maret',
            20,
            'Jasa'
          ),
        ];
      }
      if (/\b(p5|projek|proyek|karakter)\b/.test(q)) {
        return [
          makeSpec(
            '03.03.04',
            '5.1.02.01.01.0055',
            `Pengadaan alat/bahan praktik pembelajaran berbasis projek (P5): ${shortTopic}`,
            'Maret',
            3,
            'Jasa'
          ),
          makeSpec(
            '03.03.04',
            '5.1.02.01.01.0024',
            `Perlengkapan display, bahan presentasi, dan dokumentasi gelar karya P5 murid`,
            'Mei',
            2,
            'Jasa'
          ),
          makeSpec(
            '03.03.15',
            '5.1.02.01.01.0026',
            `Penggandaan panduan dan materi pelibatan orang tua dalam projek murid`,
            'Agustus',
            2,
            'Jasa'
          ),
        ];
      }
      if (/\b(ekstrakurikuler|pramuka|lomba|kesiswaan)\b/.test(q)) {
        return [
          makeSpec(
            /\bpramuka\b/.test(q) ? '03.03.06' : '03.03.07',
            '5.1.02.02.01.0013',
            `Jasa pembina/pelatih ekstrakurikuler peserta didik: ${shortTopic}`,
            'Februari',
            4,
            'Jasa'
          ),
          makeSpec(
            '03.03.19',
            '5.1.02.01.01.0055',
            `Peralatan dan bahan latihan pengembangan bakat serta persiapan lomba siswa`,
            'April',
            2,
            'Jasa'
          ),
        ];
      }
      return [
        makeSpec(
          '03.03.02',
          '5.1.02.01.01.0058',
          `Pengadaan lembar kerja & bahan bacaan penguatan literasi/numerasi: ${shortTopic}`,
          'Februari',
          25,
          'Jasa'
        ),
        makeSpec(
          '03.03.22',
          '5.1.02.01.01.0055',
          `Pengadaan media/alat praktik pembelajaran aktif, kreatif, dan nyaman`,
          'Maret',
          2,
          'Jasa'
        ),
        makeSpec(
          '03.04.01',
          '5.1.02.01.01.0026',
          `Penggandaan instrumen supervisi klinis dan lembar observasi refleksi pembelajaran guru`,
          'Agustus',
          2,
          'Jasa'
        ),
      ];
    }
  }
}

const BACKUP_SHEET_NAME = '_DATA_BACKUP';
const BACKUP_CHUNK_SIZE = 30000;

/**
 * Mengunduh backup lengkap aplikasi ARAPENA dalam format Excel (.xlsx).
 * Berisi 6 sheet tabel yang mudah dibaca serta sheet cadangan terstruktur (_DATA_BACKUP)
 * agar file dapat dipulihkan kembali secara utuh.
 */
export function exportBackupExcel(state: AppState): string {
  const { school, indicators, laporanRapor, laporanRaporMeta, benahi, rkjm, rkjp = [], rkt, arkas, adminSettings, uploadedFile } = state;
  const wb = XLSX.utils.book_new();
  const tanggalBackup = new Date().toLocaleString('id-ID');
  const tahun = adminSettings.tahun || '2026';

  // Sheet 0: Profil Sekolah & Ringkasan Backup
  const profilRows = [
    { Keterangan: 'Nama Aplikasi', Nilai: 'ARAPENA | Analisis Rapor Pendidikan' },
    { Keterangan: 'Tanggal Backup', Nilai: tanggalBackup },
    { Keterangan: 'Tahun Anggaran', Nilai: tahun },
    { Keterangan: 'Nama Sekolah', Nilai: school.name },
    { Keterangan: 'NPSN', Nilai: school.npsn },
    { Keterangan: 'Kecamatan', Nilai: school.kec },
    { Keterangan: 'Kabupaten/Kota', Nilai: school.kab },
    { Keterangan: 'Provinsi', Nilai: school.prov },
    { Keterangan: 'Kepala Sekolah', Nilai: school.kepsek },
    { Keterangan: 'NIP Kepala Sekolah', Nilai: school.nipKepsek },
    { Keterangan: 'Ketua Komite', Nilai: school.komite },
    { Keterangan: 'Akreditasi', Nilai: school.akreditasi },
    { Keterangan: 'File Rapor Terunggah', Nilai: uploadedFile?.name || '-' },
    { Keterangan: 'Jumlah Indikator', Nilai: (laporanRapor?.length || indicators.length) },
    { Keterangan: 'Jumlah Program Benahi', Nilai: benahi.length },
    { Keterangan: 'Jumlah Baris RKJM', Nilai: rkjm.length },
    { Keterangan: 'Jumlah Baris RKJP', Nilai: rkjp.length },
    { Keterangan: 'Jumlah Baris RKT', Nilai: rkt.length },
    { Keterangan: 'Jumlah Item ARKAS', Nilai: arkas.length },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(profilRows), '0 Profil Sekolah');

  // Sheet 1: Laporan Rapor
  const raporRows = laporanRapor && laporanRapor.length > 0 ? laporanRapor : indicators;
  const thIni = laporanRaporMeta?.tahunIni || 'Tahun Ini';
  const thLalu = laporanRaporMeta?.tahunLalu || 'Tahun Lalu';
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      raporRows.map((i, idx) => ({
        No: idx + 1,
        Kode: i.kode,
        Indikator: i.nama,
        [`Skor ${thLalu}`]: i.skorLalu !== undefined ? `${i.skorLalu}${i.satuan}` : '-',
        [`Skor ${thIni}`]: i.skor,
        'Perubahan (Naik/Turun)': i.perubahanTeks || '-',
        'Arah Tren':
          i.arahPerubahan === 'naik'
            ? 'Naik'
            : i.arahPerubahan === 'turun'
              ? 'Turun'
              : i.arahPerubahan === 'tetap'
                ? 'Tetap'
                : '-',
        Status: i.status,
        'Akar Masalah / Definisi': i.akar || i.definisiCapaian || '',
      }))
    ),
    '1 Laporan Rapor'
  );

  // Sheet 2: Benahi
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      benahi.map((b, idx) => ({
        No: idx + 1,
        Identifikasi: b.indikator,
        'Akar Masalah': b.akar,
        'Kegiatan Benahi': b.program,
        Inspirasi: b.inspirasi,
        'Inspirasi Terpilih': b.selectedInspirasi || '',
        Referensi: b.tautan,
        Prioritas: b.prioritas,
        Status: b.status,
      }))
    ),
    '2 Benahi'
  );

  // Sheet 3: RKJM
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      rkjm.map((r, idx) => ({
        No: idx + 1,
        Identifikasi: r.identifikasi,
        'Akar Masalah': r.akar,
        'Kegiatan Benahi': r.kegiatan,
        Penjelasan: r.penjelasan,
        '2025 (%)': r.y25 ? r.p25 : 0,
        '2026 (%)': r.y26 ? r.p26 : 0,
        '2027 (%)': r.y27 ? r.p27 : 0,
        '2028 (%)': r.y28 ? r.p28 : 0,
      }))
    ),
    '3 RKJM'
  );

  // Sheet 4: RKJP
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      rkjp.map((r, idx) => ({
        No: idx + 1,
        Identifikasi: r.identifikasi,
        'Akar Masalah': r.akar,
        'Kegiatan Benahi': r.kegiatan,
        'Penjelasan Implementasi Kegiatan': r.penjelasan,
        'Membutuhkan Biaya?': r.biaya,
      }))
    ),
    '4 RKJP'
  );

  // Sheet 5: RKT
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      rkt.map((raw, idx) => {
        const r = enrichRktItemWithIndicators(raw, indicators, laporanRapor, KAMUS_KODE_ARKAS);
        return {
          No: idx + 1,
          'Kode Indikator': r.kodeIndikator || '-',
          'Nama Indikator': r.namaIndikator || r.identifikasi,
          'Skor Capaian': r.skorCapaian || '-',
          Capaian: r.capaian || '-',
          'Perubahan Skor': r.perubahanSkor || '-',
          'Akar Masalah': r.akar,
          'Sumber Data Lain': (r.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA').trim() || '-',
          Kategori: r.kategoriBiaya || (r.biaya === 'Ya' ? 'BERBIAYA' : 'TIDAK BERBIAYA'),
          'Kegiatan Benahi': r.kegiatan,
          Penjelasan: r.penjelasan,
          Biaya: r.biaya,
          'Nama SNP': r.namaSnp || '-',
          'Kode ARKAS': r.biaya === 'Ya' ? r.kodeArkas : '',
          'Kegiatan ARKAS / Non ARKAS': r.biaya === 'Ya' ? r.kegiatanArkas || '' : 'Non ARKAS',
          'Kode Rekening / Barang': r.biaya === 'Ya' ? r.kodeBarang || '' : '',
          'Rekening Belanja': r.biaya === 'Ya' ? r.rekeningBelanja || '' : '',
          Waktu: r.waktu,
          PJ: r.pj,
          'Sumber Dana': r.sumberDana,
        };
      })
    ),
    '5 RKT'
  );

  // Sheet 6: ARKAS
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      arkas.map((a, idx) => {
        const std = getStandarInfo(resolveStandarKode(a.standarKode, a.kodeArkas, a.kegiatan));
        return {
          No: idx + 1,
          'Kegiatan Benahi': a.kegiatan,
          'Penjelasan Implementasi Kegiatan': a.penjelasan,
          'Kegiatan ARKAS': [a.kodeArkas, a.kegiatanArkas].filter(Boolean).join(' - '),
          'Uraian Kegiatan ARKAS': a.uraian,
          'Bulan Dianggarkan': a.bulan,
          Jumlah: a.volume,
          Satuan: a.satuan,
          'Harga Satuan': a.harga,
          Total: (Number(a.volume) || 0) * (Number(a.harga) || 0),
          'Sumber Dana': a.sumberDana || 'BOSP Reguler',
          'Standar (8 SNP)': `${std.kode} ${std.singkat}`,
          'Kode Rekening / Barang': a.kodeBarang,
          'Rekening Belanja': a.rekeningBelanja || '',
          'Akun ARKAS': getArkasAkunBelanja(a),
          'Jenis Belanja': a.jenisBelanja,
        };
      })
    ),
    '6 ARKAS'
  );

  // Sheet Cadangan Terstruktur (untuk pemulihan penuh lossless dari Excel)
  const serialized = JSON.stringify(state);
  const chunks: Array<{ Part: number; Payload: string }> = [];
  for (let i = 0; i < serialized.length; i += BACKUP_CHUNK_SIZE) {
    chunks.push({
      Part: Math.floor(i / BACKUP_CHUNK_SIZE) + 1,
      Payload: serialized.slice(i, i + BACKUP_CHUNK_SIZE),
    });
  }
  const backupWs = XLSX.utils.json_to_sheet(chunks);
  XLSX.utils.book_append_sheet(wb, backupWs, BACKUP_SHEET_NAME);

  const dateSlug = new Date().toISOString().slice(0, 10);
  const fileName = `Backup-ARAPENA-${school.npsn || 'data'}-${dateSlug}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

/**
 * Memulihkan state penuh ARAPENA dari file Backup Excel (.xlsx) yang dibuat oleh exportBackupExcel.
 */
export async function parseBackupExcelFile(file: File): Promise<Partial<AppState>> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const ws = wb.Sheets[BACKUP_SHEET_NAME];
  if (!ws) {
    throw new Error(
      'File Excel ini tidak memiliki sheet cadangan (_DATA_BACKUP). Gunakan file hasil Download Backup dari ARAPENA.'
    );
  }
  const rows = XLSX.utils.sheet_to_json<{ Part?: number; Payload?: string }>(ws);
  if (!rows.length) {
    throw new Error('Data cadangan di dalam file Excel kosong.');
  }
  const sorted = [...rows].sort((a, b) => (Number(a.Part) || 0) - (Number(b.Part) || 0));
  const jsonText = sorted.map((r) => String(r.Payload || '')).join('');
  const parsed = JSON.parse(jsonText) as Partial<AppState>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format cadangan di dalam file Excel tidak valid.');
  }
  return parsed;
}
