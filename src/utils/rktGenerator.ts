import type {
  BenahiBiayaMode,
  BenahiItem,
  IndicatorItem,
  KamusArkasItem,
  KamusBarangItem,
  RkjpItem,
  RktItem,
  StandarNasionalKode,
} from '../types/arapena';
import {
  KAMUS_KODE_ARKAS,
  KAMUS_KODE_BARANG,
  STANDAR_NASIONAL_LIST,
} from '../data/dictionaries';
import { parseIndicatorCode } from './hierarchyUtils';
import { buildStructuredBenahiPlan } from './pbdRecommendations';

export interface RktActivityDraft {
  kegiatan: string;
  penjelasan: string;
  biaya: 'Ya' | 'Tidak';
  kategoriBiaya: 'TIDAK BERBIAYA' | 'BERBIAYA';
  standarKode?: StandarNasionalKode;
  namaSnp?: string;
  kodeArkas: string;
  kegiatanArkas?: string;
  kodeBarang?: string;
  rekeningBelanja?: string;
  waktu: string;
  pj: string;
  sumberDana: string;
}

function getSnpShortName(standarKode?: StandarNasionalKode, kodeArkas?: string): string {
  const prefix = kodeArkas && /^\d{2}\./.test(kodeArkas.trim()) ? kodeArkas.trim().slice(0, 2) : '';
  const code = (standarKode || prefix || '04') as StandarNasionalKode;
  const found = STANDAR_NASIONAL_LIST.find((s) => s.kode === code);
  return found?.singkat || 'PTK';
}

function findBestArkasUraian(kodeArkas: string, kamusArkas: KamusArkasItem[]): string {
  if (!kodeArkas) return '';
  const clean = kodeArkas.trim().toLowerCase();
  const found = kamusArkas.find((k) => k.kode.trim().toLowerCase() === clean);
  return found?.uraian || found?.komponen || '';
}

function formatScoreWithUnit(skor?: number, satuan?: string): string {
  if (skor === undefined || !Number.isFinite(skor)) return '-';
  const formatted = skor.toLocaleString('id-ID', {
    minimumFractionDigits: skor % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted}${satuan || ''}`;
}

function formatPerubahanForRkt(ind: IndicatorItem): string {
  if (ind.perubahanTeks && ind.perubahanTeks.trim() && ind.perubahanTeks.trim() !== '-') {
    const raw = ind.perubahanTeks.trim();
    if (/^\+/.test(raw)) return `Naik ${raw.slice(1)}`;
    if (/^-/.test(raw)) return `Turun ${raw.slice(1)}`;
    return raw;
  }
  if (ind.perubahan !== undefined && Number.isFinite(ind.perubahan)) {
    const abs = Math.abs(ind.perubahan).toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (ind.perubahan > 0.001) return `Naik ${abs}`;
    if (ind.perubahan < -0.001) return `Turun ${abs}`;
    return 'Tetap';
  }
  return '-';
}

export function matchIndicatorForText(
  identifikasiText: string,
  indicators: IndicatorItem[] = [],
  laporanRapor: IndicatorItem[] = []
): IndicatorItem | null {
  const all = [...laporanRapor, ...indicators];
  if (!all.length) return null;

  const info = parseIndicatorCode(identifikasiText);
  let best: IndicatorItem | null = null;

  const isBetter = (candidate: IndicatorItem, current: IndicatorItem | null) => {
    if (!current) return true;
    const candScore =
      (candidate.skor > 0 ? 2 : 0) + (candidate.perubahanTeks ? 2 : 0) + (candidate.status ? 1 : 0);
    const curScore =
      (current.skor > 0 ? 2 : 0) + (current.perubahanTeks ? 2 : 0) + (current.status ? 1 : 0);
    return candScore > curScore;
  };

  if (info) {
    for (const ind of all) {
      const indInfo = parseIndicatorCode(ind.kode || '');
      if (indInfo && indInfo.normalizedCode === info.normalizedCode) {
        if (isBetter(ind, best)) best = ind;
      }
    }
    if (best) return best;
  }

  const lower = String(identifikasiText || '').trim().toLowerCase();
  for (const ind of all) {
    const nm = (ind.nama || '').trim().toLowerCase();
    if (nm.length >= 4 && (lower === nm || lower.includes(nm))) {
      if (isBetter(ind, best)) best = ind;
    }
  }
  return best;
}

export function enrichRktItemWithIndicators(
  item: RktItem,
  indicators: IndicatorItem[] = [],
  laporanRapor: IndicatorItem[] = [],
  kamusArkas: KamusArkasItem[] = KAMUS_KODE_ARKAS
): RktItem {
  const matched = matchIndicatorForText(item.identifikasi, indicators, laporanRapor);
  const parsed = parseIndicatorCode(item.identifikasi);

  const kodeIndikator =
    item.kodeIndikator ||
    matched?.kode ||
    parsed?.normalizedCode ||
    '-';

  const cleanName = item.identifikasi
    .replace(/^(?:[A-E]\.?\d+(?:\.\d+)?)\s*[-–:.]?\s*/i, '')
    .trim();
  const namaIndikator =
    item.namaIndikator ||
    (kodeIndikator && kodeIndikator !== '-' && matched?.nama
      ? `${kodeIndikator} ${matched.nama}`
      : item.identifikasi || cleanName);

  const skorCapaian =
    item.skorCapaian ||
    (matched && (matched.skor > 0 || matched.status)
      ? formatScoreWithUnit(matched.skor, matched.satuan)
      : '-');

  const capaian = item.capaian || matched?.status || '-';
  const perubahanSkor = item.perubahanSkor || (matched ? formatPerubahanForRkt(matched) : '-');
  const rawSumberData = item.sumberData ?? 'Dapodik, Hasil TKA';
  const sumberData = rawSumberData.replace(/\bANBK\b/gi, 'TKA');
  const namaSnp =
    item.namaSnp ||
    (item.biaya === 'Ya'
      ? getSnpShortName(item.standarKode, item.kodeArkas)
      : getSnpShortName(item.standarKode, item.kodeArkas));

  const padananUraian = item.kodeArkas ? findBestArkasUraian(item.kodeArkas, kamusArkas) : '';
  const kegiatanArkas =
    item.kegiatanArkas ||
    (item.biaya === 'Ya'
      ? padananUraian
        ? `Kegiatan ARKAS\n${padananUraian}`
        : 'Kegiatan ARKAS'
      : 'Non ARKAS');

  return {
    ...item,
    kodeIndikator,
    namaIndikator,
    skorCapaian,
    capaian,
    perubahanSkor,
    sumberData,
    namaSnp,
    kegiatanArkas,
  };
}

/**
 * Menghasilkan daftar kegiatan RKT/RKJP dari satu indikator/program Benahi yang otomatis
 * dipisahkan tegas ke dalam 2 kategori: [TIDAK BERBIAYA] (Rp 0) dan [BERBIAYA] (Masuk ARKAS).
 */
export function generateRktActivitiesFromSource(params: {
  indikator: string;
  akar?: string;
  program: string;
  inspirasi: string;
  selectedInspirasi?: string;
  standarOverride?: StandarNasionalKode;
  biayaFilter?: BenahiBiayaMode;
  tahun?: string;
  kamusArkas?: KamusArkasItem[];
  kamusBarang?: KamusBarangItem[];
}): RktActivityDraft[] {
  const kamusArkas = params.kamusArkas || KAMUS_KODE_ARKAS;
  const plan = buildStructuredBenahiPlan({
    indikator: params.indikator,
    akar: params.akar,
    program: params.program,
    inspirasi: params.inspirasi,
    selectedInspirasi: params.selectedInspirasi,
    standarOverride: params.standarOverride,
    tahun: params.tahun,
    kamusArkas,
    kamusBarang: params.kamusBarang,
  });

  const freeRows: RktActivityDraft[] = plan.tidakBerbiaya.kegiatan.map((uraian) => ({
    kegiatan: `[TIDAK BERBIAYA] ${plan.tidakBerbiaya.benahi}`,
    penjelasan: uraian,
    biaya: 'Tidak',
    kategoriBiaya: 'TIDAK BERBIAYA',
    standarKode: plan.tidakBerbiaya.standarKode,
    namaSnp: getSnpShortName(plan.tidakBerbiaya.standarKode),
    kodeArkas: '',
    kegiatanArkas: 'Non ARKAS',
    kodeBarang: '',
    rekeningBelanja: '',
    waktu: plan.tidakBerbiaya.waktu,
    pj: plan.tidakBerbiaya.pj,
    sumberDana: 'Non-Anggaran (Rp 0)',
  }));

  const costedRows: RktActivityDraft[] = plan.berbiaya.kegiatan.map((item) => {
    const padanan = findBestArkasUraian(item.kodeArkas, kamusArkas);
    return {
      kegiatan: `[BERBIAYA] ${plan.berbiaya.benahi}`,
      penjelasan: item.uraian,
      biaya: 'Ya',
      kategoriBiaya: 'BERBIAYA',
      standarKode: item.standarKode,
      namaSnp: getSnpShortName(item.standarKode, item.kodeArkas),
      kodeArkas: item.kodeArkas,
      kegiatanArkas: padanan ? `Kegiatan ARKAS\n${padanan}` : 'Kegiatan ARKAS',
      kodeBarang: item.kodeBarang,
      rekeningBelanja: item.rekeningBelanja,
      waktu: item.waktu,
      pj: item.pj,
      sumberDana: 'BOSP Reguler',
    };
  });

  const mode: BenahiBiayaMode = params.biayaFilter || 'Semua';
  const includeFree = mode === 'Semua' || mode === 'Tidak Berbiaya';
  const includeCosted = mode === 'Semua' || mode === 'Berbiaya';

  return [...(includeFree ? freeRows : []), ...(includeCosted ? costedRows : [])];
}

export function expandBenahiToRktRows(
  item: BenahiItem,
  tahun: string,
  seedBase: number,
  kamusArkas: KamusArkasItem[] = KAMUS_KODE_ARKAS,
  kamusBarang: KamusBarangItem[] = KAMUS_KODE_BARANG,
  indicators: IndicatorItem[] = [],
  laporanRapor: IndicatorItem[] = []
): RktItem[] {
  const drafts = generateRktActivitiesFromSource({
    indikator: item.indikator,
    akar: item.akar,
    program: item.program,
    inspirasi: item.inspirasi,
    selectedInspirasi: item.selectedInspirasi,
    standarOverride: item.standarKode,
    biayaFilter: item.pilihanBiaya,
    tahun,
    kamusArkas,
    kamusBarang,
  });

  return drafts.map((d, idx) =>
    enrichRktItemWithIndicators(
      {
        id: seedBase + idx * 17,
        identifikasi: item.indikator,
        akar: item.akar,
        sumberData: 'Dapodik, Hasil TKA',
        kegiatan: d.kegiatan,
        penjelasan: d.penjelasan,
        biaya: d.biaya,
        kategoriBiaya: d.kategoriBiaya,
        standarKode: d.standarKode,
        namaSnp: d.namaSnp,
        kodeArkas: d.kodeArkas,
        kegiatanArkas: d.kegiatanArkas,
        kodeBarang: d.kodeBarang,
        rekeningBelanja: d.rekeningBelanja,
        waktu: d.waktu,
        pj: d.pj,
        sumberDana: d.sumberDana,
      },
      indicators,
      laporanRapor,
      kamusArkas
    )
  );
}

export function expandRktItemToConcreteRows(
  item: RktItem,
  tahun: string,
  seedBase: number,
  kamusArkas: KamusArkasItem[] = KAMUS_KODE_ARKAS,
  kamusBarang: KamusBarangItem[] = KAMUS_KODE_BARANG,
  indicators: IndicatorItem[] = [],
  laporanRapor: IndicatorItem[] = []
): RktItem[] {
  const drafts = generateRktActivitiesFromSource({
    indikator: item.identifikasi,
    akar: item.akar,
    program: item.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, ''),
    inspirasi: item.penjelasan,
    standarOverride: item.standarKode,
    tahun,
    kamusArkas,
    kamusBarang,
  });

  return drafts.map((d, idx) =>
    enrichRktItemWithIndicators(
      {
        id: seedBase + idx * 17,
        identifikasi: item.identifikasi,
        kodeIndikator: item.kodeIndikator,
        namaIndikator: item.namaIndikator,
        skorCapaian: item.skorCapaian,
        capaian: item.capaian,
        perubahanSkor: item.perubahanSkor,
        akar: item.akar,
        sumberData: (item.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA'),
        kegiatan: d.kegiatan,
        penjelasan: d.penjelasan,
        biaya: d.biaya,
        kategoriBiaya: d.kategoriBiaya,
        standarKode: d.standarKode,
        namaSnp: d.namaSnp,
        kodeArkas: d.kodeArkas,
        kegiatanArkas: d.kegiatanArkas,
        kodeBarang: d.kodeBarang,
        rekeningBelanja: d.rekeningBelanja,
        waktu: item.waktu && !/^jan\s*-\s*des/i.test(item.waktu) ? item.waktu : d.waktu,
        pj: d.pj,
        sumberDana:
          d.biaya === 'Ya'
            ? item.sumberDana && !/non-anggaran/i.test(item.sumberDana)
              ? item.sumberDana
              : d.sumberDana
            : d.sumberDana,
      },
      indicators,
      laporanRapor,
      kamusArkas
    )
  );
}

export function expandBenahiToRkjpRows(
  item: BenahiItem,
  tahun: string,
  seedBase: number,
  kamusArkas: KamusArkasItem[] = KAMUS_KODE_ARKAS,
  kamusBarang: KamusBarangItem[] = KAMUS_KODE_BARANG
): RkjpItem[] {
  const drafts = generateRktActivitiesFromSource({
    indikator: item.indikator,
    akar: item.akar,
    program: item.program,
    inspirasi: item.inspirasi,
    selectedInspirasi: item.selectedInspirasi,
    standarOverride: item.standarKode,
    biayaFilter: item.pilihanBiaya,
    tahun,
    kamusArkas,
    kamusBarang,
  });

  return drafts.map((d, idx) => ({
    id: seedBase + idx * 17,
    identifikasi: item.indikator,
    akar: item.akar,
    kegiatan: d.kegiatan,
    penjelasan: d.penjelasan,
    biaya: d.biaya,
    kategoriBiaya: d.kategoriBiaya,
    standarKode: d.standarKode,
    kodeArkas: d.kodeArkas,
    kodeBarang: d.kodeBarang,
    rekeningBelanja: d.rekeningBelanja,
  }));
}

export function expandRkjpItemToConcreteRows(
  item: RkjpItem,
  tahun: string,
  seedBase: number,
  kamusArkas: KamusArkasItem[] = KAMUS_KODE_ARKAS,
  kamusBarang: KamusBarangItem[] = KAMUS_KODE_BARANG
): RkjpItem[] {
  const drafts = generateRktActivitiesFromSource({
    indikator: item.identifikasi,
    akar: item.akar,
    program: item.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, ''),
    inspirasi: item.penjelasan,
    standarOverride: item.standarKode,
    tahun,
    kamusArkas,
    kamusBarang,
  });

  return drafts.map((d, idx) => ({
    id: seedBase + idx * 17,
    identifikasi: item.identifikasi,
    akar: item.akar,
    kegiatan: d.kegiatan,
    penjelasan: d.penjelasan,
    biaya: d.biaya,
    kategoriBiaya: d.kategoriBiaya,
    standarKode: d.standarKode,
    kodeArkas: d.kodeArkas,
    kodeBarang: d.kodeBarang,
    rekeningBelanja: d.rekeningBelanja,
  }));
}
