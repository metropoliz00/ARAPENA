import type {
  ArkasItem,
  JenisBelanja,
  KamusArkasItem,
  KamusBarangItem,
  RktItem,
  StandarNasionalKode,
} from '../types/arapena';
import {
  findKamusArkas,
  findKamusBarangByArkas,
  findKamusBarangByKode,
  getStandarInfo,
  inferArkasMappingFromText,
  resolveStandarKode,
} from './excelUtils';

const INDONESIAN_STOPWORDS = new Set([
  'yang',
  'untuk',
  'dalam',
  'pada',
  'dengan',
  'dari',
  'atau',
  'dan',
  'juga',
  'serta',
  'sebagai',
  'agar',
  'oleh',
  'karena',
  'akan',
  'dapat',
  'harus',
  'telah',
  'sudah',
  'lebih',
  'kurang',
  'seperti',
  'lain',
  'lainnya',
  'semua',
  'setiap',
  'melalui',
  'terhadap',
  'tentang',
  'secara',
  'tahun',
  'bulan',
  'kegiatan',
  'program',
  'belanja',
  'pengadaan',
  'pelaksanaan',
  'peningkatan',
  'pengembangan',
  'penguatan',
  'dukungan',
  'sekolah',
  'satuan',
  'pendidikan',
  'peserta',
  'didik',
  'siswa',
  'murid',
  'berbiaya',
  'tidak',
  'paket',
  'biaya',
  'rapor',
  'indikator',
  'akar',
  'masalah',
  'benahi',
  'arkas',
  'bosp',
  'reguler',
  'non',
  'rp',
]);

/**
 * Ekstrak kata kunci bermakna dari teks kegiatan/uraian Bahasa Indonesia.
 */
export function tokenizeKeywords(text: string, maxTokens = 10): string[] {
  if (!text) return [];
  const raw = text
    .toLowerCase()
    .replace(/\[(tidak berbiaya|berbiaya)\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of raw) {
    if (w.length < 3) continue;
    if (INDONESIAN_STOPWORDS.has(w)) continue;
    if (/^\d+$/.test(w)) continue;
    if (seen.has(w)) continue;
    seen.add(w);
    out.push(w);
    if (out.length >= maxTokens) break;
  }
  return out;
}

/**
 * Cek kecocokan cepat antara item KamusArkas dan konteks kegiatan/SNP aktif.
 * Skor > 0 berarti direkomendasikan / relevan.
 */
export function scoreArkasMatch(
  item: KamusArkasItem,
  keywords: string[],
  activeStandar?: string,
  activeKodeArkas?: string
): number {
  let score = 0;
  const kodeLower = (item.kode || '').trim().toLowerCase();
  const activeKodeLower = (activeKodeArkas || '').trim().toLowerCase();

  if (activeKodeLower && kodeLower === activeKodeLower) {
    score += 100;
  } else if (activeKodeLower) {
    const p2 = activeKodeLower.split('.').slice(0, 2).join('.');
    if (p2 && kodeLower.startsWith(p2 + '.')) score += 18;
  }

  if (activeStandar && kodeLower.startsWith(activeStandar.toLowerCase() + '.')) {
    score += 12;
  }

  if (keywords.length > 0) {
    const hay = `${item.komponen || ''} ${item.uraian || ''} ${item.snp || ''} ${item.kodeBarang || ''}`.toLowerCase();
    for (const kw of keywords) {
      if (hay.includes(kw)) {
        score += kw.length >= 5 ? 8 : 5;
      }
    }
  }

  return score;
}

/**
 * Skor kecocokan cepat untuk item KamusBarang (aman untuk 40.000+ baris).
 */
export function scoreBarangMatch(
  item: KamusBarangItem,
  keywords: string[],
  activeKodeArkas?: string,
  activeJenis?: JenisBelanja,
  activeKodeBarang?: string
): number {
  let score = 0;
  const kb = (item.kodeBarang || '').trim().toLowerCase();
  const akb = (activeKodeBarang || '').trim().toLowerCase();
  const ka = (item.kodeArkas || '').trim().toLowerCase();
  const aka = (activeKodeArkas || '').trim().toLowerCase();
  const akaPrefix2 = aka ? aka.split('.').slice(0, 2).join('.') : '';

  if (akb && kb === akb) {
    score += 120;
  }

  if (aka && ka) {
    if (ka === aka) {
      score += 60;
    } else if (akaPrefix2 && (ka === akaPrefix2 || ka.startsWith(akaPrefix2 + '.'))) {
      score += 24;
    } else if (ka.slice(0, 2) === aka.slice(0, 2)) {
      score += 8;
    }
  }

  if (activeJenis && item.jenis === activeJenis) {
    score += 10;
  }

  if (keywords.length > 0) {
    const nameLower = (item.namaBarang || '').toLowerCase();
    const rekLower = (item.rekeningBelanja || '').toLowerCase();
    for (const kw of keywords) {
      if (nameLower.includes(kw)) {
        score += kw.length >= 5 ? 9 : 6;
      } else if (rekLower && rekLower.includes(kw)) {
        score += 4;
      }
    }
  }

  return score;
}

/**
 * Buat indeks ringkas jumlah & contoh kode rekening/barang per Kode ARKAS
 * agar KamusArkasModal dapat menampilkan tautan referensi silang secara instan.
 */
export function buildArkasBarangSummary(
  kamusBarang: KamusBarangItem[]
): Map<string, { count: number; sampleKode: string; sampleRekening: string }> {
  const map = new Map<string, { count: number; sampleKode: string; sampleRekening: string }>();
  for (const b of kamusBarang) {
    const key = (b.kodeArkas || '').trim().toLowerCase();
    if (!key) continue;
    const cur = map.get(key);
    if (!cur) {
      map.set(key, {
        count: 1,
        sampleKode: b.kodeBarang || '',
        sampleRekening: b.rekeningBelanja || b.namaBarang || '',
      });
    } else {
      cur.count += 1;
      if (!cur.sampleKode && b.kodeBarang) cur.sampleKode = b.kodeBarang;
      if (!cur.sampleRekening && b.rekeningBelanja) cur.sampleRekening = b.rekeningBelanja;
    }
  }
  return map;
}

/**
 * Ambil nama komponen/uraian kegiatan ARKAS singkat berdasarkan kode ARKAS.
 */
export function buildArkasLabelMap(
  kamusArkas: KamusArkasItem[]
): Map<string, { komponen: string; uraian: string; snp: string }> {
  const map = new Map<string, { komponen: string; uraian: string; snp: string }>();
  for (const k of kamusArkas) {
    const key = (k.kode || '').trim().toLowerCase();
    if (!key || map.has(key)) continue;
    map.set(key, {
      komponen: k.komponen || '',
      uraian: k.uraian || '',
      snp: k.snp || '',
    });
  }
  return map;
}

/**
 * Sinkronkan satu baris RKT terhadap referensi Kamus ARKAS & Kamus Barang terbaru.
 */
export function syncRktItemWithReferences(
  item: RktItem,
  kamusArkas: KamusArkasItem[],
  kamusBarang: KamusBarangItem[]
): { next: RktItem; changed: boolean } {
  if (item.biaya !== 'Ya') {
    const next: RktItem = {
      ...item,
      kegiatanArkas: item.kegiatanArkas || 'Non ARKAS',
    };
    const changed = next.kegiatanArkas !== item.kegiatanArkas;
    return { next, changed };
  }

  const text = `${item.penjelasan || ''} ${item.kegiatan || ''} ${item.namaIndikator || item.identifikasi || ''}`;
  const existingArkasRef = item.kodeArkas ? findKamusArkas(item.kodeArkas, kamusArkas) : null;
  const mapping = inferArkasMappingFromText(
    text,
    kamusArkas,
    kamusBarang,
    existingArkasRef ? resolveStandarKode(item.standarKode, existingArkasRef.kode) : item.standarKode
  );

  const kodeArkas = existingArkasRef?.kode || item.kodeArkas?.trim() || mapping.kodeArkas;
  const refArkas = existingArkasRef || findKamusArkas(kodeArkas, kamusArkas);
  const existingBarangRef = item.kodeBarang ? findKamusBarangByKode(item.kodeBarang, kamusBarang) : null;
  const refBarang =
    existingBarangRef ||
    findKamusBarangByArkas(kodeArkas, kamusBarang, text) ||
    (mapping.kodeBarang ? findKamusBarangByKode(mapping.kodeBarang, kamusBarang) : null);

  const standarKode: StandarNasionalKode = resolveStandarKode(
    refArkas ? undefined : item.standarKode,
    kodeArkas,
    text
  );
  const stdInfo = getStandarInfo(standarKode);
  const kegiatanArkas =
    refArkas?.uraian
      ? `Kegiatan ARKAS\n${refArkas.uraian}`
      : refArkas?.komponen
        ? `Kegiatan ARKAS\n${refArkas.komponen}`
        : item.kegiatanArkas && item.kegiatanArkas !== 'Non ARKAS'
          ? item.kegiatanArkas
          : mapping.kegiatanArkas;
  const kodeBarang = existingBarangRef?.kodeBarang || refBarang?.kodeBarang || mapping.kodeBarang || item.kodeBarang || '';
  const rekeningBelanja =
    existingBarangRef?.rekeningBelanja ||
    refBarang?.rekeningBelanja ||
    mapping.rekeningBelanja ||
    item.rekeningBelanja ||
    '';

  const next: RktItem = {
    ...item,
    standarKode,
    namaSnp: stdInfo.singkat,
    kodeArkas,
    kegiatanArkas,
    kodeBarang,
    rekeningBelanja,
  };

  const changed =
    next.standarKode !== item.standarKode ||
    next.namaSnp !== item.namaSnp ||
    next.kodeArkas !== item.kodeArkas ||
    next.kegiatanArkas !== item.kegiatanArkas ||
    next.kodeBarang !== item.kodeBarang ||
    next.rekeningBelanja !== item.rekeningBelanja;

  return { next, changed };
}

/**
 * Sinkronkan satu baris ARKAS terhadap referensi Kamus ARKAS & Kamus Barang terbaru.
 */
export function syncArkasItemWithReferences(
  item: ArkasItem,
  kamusArkas: KamusArkasItem[],
  kamusBarang: KamusBarangItem[]
): { next: ArkasItem; changed: boolean } {
  const text = `${item.uraian || ''} ${item.kegiatan || ''} ${item.penjelasan || ''}`;
  const existingArkasRef = item.kodeArkas ? findKamusArkas(item.kodeArkas, kamusArkas) : null;
  const existingBarangRef = item.kodeBarang ? findKamusBarangByKode(item.kodeBarang, kamusBarang) : null;

  const mapping = inferArkasMappingFromText(
    text,
    kamusArkas,
    kamusBarang,
    existingArkasRef ? resolveStandarKode(item.standarKode, existingArkasRef.kode) : item.standarKode
  );

  // Jika kode barang valid dan memiliki kodeArkas referensi, hormati tautannya
  const kodeArkas =
    existingArkasRef?.kode ||
    existingBarangRef?.kodeArkas ||
    item.kodeArkas?.trim() ||
    mapping.kodeArkas;

  const refArkas = existingArkasRef || findKamusArkas(kodeArkas, kamusArkas);
  const refBarang =
    existingBarangRef ||
    findKamusBarangByArkas(kodeArkas, kamusBarang, text) ||
    (mapping.kodeBarang ? findKamusBarangByKode(mapping.kodeBarang, kamusBarang) : null);

  const standarKode: StandarNasionalKode = resolveStandarKode(undefined, kodeArkas, text);
  const kegiatanArkas =
    refArkas?.komponen ||
    (item.kegiatanArkas?.trim() ? item.kegiatanArkas : mapping.kegiatanArkas);
  const kodeBarang =
    existingBarangRef?.kodeBarang ||
    refBarang?.kodeBarang ||
    refArkas?.kodeBarang ||
    mapping.kodeBarang ||
    item.kodeBarang ||
    '';
  const rekeningBelanja =
    existingBarangRef?.rekeningBelanja ||
    refBarang?.rekeningBelanja ||
    item.rekeningBelanja ||
    mapping.rekeningBelanja ||
    existingBarangRef?.namaBarang ||
    refBarang?.namaBarang ||
    '';
  const jenisBelanja: JenisBelanja =
    existingBarangRef?.jenis ||
    refBarang?.jenis ||
    refArkas?.jenis ||
    item.jenisBelanja ||
    mapping.jenisBelanja ||
    'Jasa';
  const satuan =
    item.satuan && item.satuan !== 'Paket'
      ? item.satuan
      : existingBarangRef?.satuan || refBarang?.satuan || refArkas?.satuan || item.satuan || 'Paket';
  const harga =
    Number(item.harga) > 0
      ? Number(item.harga)
      : existingBarangRef?.harga || refBarang?.harga || refArkas?.harga || 0;

  const next: ArkasItem = {
    ...item,
    standarKode,
    kodeArkas,
    kegiatanArkas,
    kodeBarang,
    rekeningBelanja,
    jenisBelanja,
    satuan,
    harga,
  };

  const changed =
    next.standarKode !== item.standarKode ||
    next.kodeArkas !== item.kodeArkas ||
    next.kegiatanArkas !== item.kegiatanArkas ||
    next.kodeBarang !== item.kodeBarang ||
    next.rekeningBelanja !== item.rekeningBelanja ||
    next.jenisBelanja !== item.jenisBelanja ||
    next.satuan !== item.satuan ||
    next.harga !== item.harga;

  return { next, changed };
}
