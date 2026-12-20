import type {
  JenisBelanja,
  KamusArkasItem,
  KamusBarangItem,
  StandarNasionalKode,
} from '../types/arapena';
import {
  KAMUS_KODE_ARKAS,
  KAMUS_KODE_BARANG,
} from '../data/dictionaries';
import {
  detectStandarFromText,
  findKamusArkas,
  findKamusBarangByArkas,
  findKamusBarangByKode,
  inferArkasMappingFromText,
} from './excelUtils';
import { resolveSelectedInspirasi } from '../components/FormattedCellText';

export type PbdTopic =
  | 'literasi'
  | 'numerasi'
  | 'karakter'
  | 'keamanan'
  | 'kebinekaan'
  | 'kualitas_pembelajaran'
  | 'ptk_kombel'
  | 'kurikulum'
  | 'asesmen'
  | 'sarpras_tik'
  | 'pengelolaan'
  | 'default';

export interface StructuredFreeItem {
  label: 'TIDAK BERBIAYA';
  benahi: string;
  kegiatan: string[];
  standarKode: StandarNasionalKode;
  anggaran: 0;
  waktu: string;
  pj: string;
}

export interface StructuredCostedActivity {
  uraian: string;
  standarKode: StandarNasionalKode;
  kodeArkas: string;
  kodeBarang: string;
  rekeningBelanja: string;
  jenisBelanja: JenisBelanja;
  waktu: string;
  pj: string;
}

export interface StructuredCostedSection {
  label: 'BERBIAYA';
  benahi: string;
  kegiatan: StructuredCostedActivity[];
}

export interface StructuredBenahiPlan {
  topic: PbdTopic;
  tidakBerbiaya: StructuredFreeItem;
  berbiaya: StructuredCostedSection;
}

function cleanSnippet(text: string, maxLen = 95): string {
  const cleaned = String(text || '')
    .replace(/\r\n/g, ' ')
    .replace(/\n+/g, ' ')
    .replace(/^\s*(?:\d+[.)]|[-•▪*])\s*/, '')
    .replace(/\s+/g, ' ')
    .replace(/[.;:\s]+$/, '')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  const cut = cleaned.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim();
}

export function detectPbdTopic(text: string): PbdTopic {
  const q = String(text || '').toLowerCase();

  if (/\b(perundungan|bullying|kekerasan|tppk|roots|intimidasi|seksual|napza|rokok|aman|keamanan|uks|kesehatan\s*mental)\b/.test(q)) {
    return 'keamanan';
  }
  if (/\b(kebinekaan|toleransi|inklusi|inklusif|kesetaraan|gender|agama|budaya|keragaman|keberagaman|ramah\s*anak)\b/.test(q)) {
    return 'kebinekaan';
  }
  if (/\b(literasi|membaca|bacaan|pojok\s*baca|perpustakaan|buku\s*sastra|buku\s*non\s*teks|minat\s*baca|teks\s*informasi|teks\s*sastra)\b/.test(q)) {
    return 'literasi';
  }
  if (/\b(numerasi|matematika|berhitung|bilangan|geometri|aljabar|statistika|data\s*dan\s*ketidakpastian|pemecahan\s*masalah)\b/.test(q)) {
    return 'numerasi';
  }
  if (/\b(karakter|profil\s*pelajar|p5|gotong\s*royong|nalar\s*kritis|beriman|bertakwa|kreatif|mandiri|berkebinekaan\s*global|akhlak)\b/.test(q)) {
    return 'karakter';
  }
  if (/\b(kurikulum|kosp|ksp|ktsp|silabus|modul\s*ajar|perangkat\s*ajar|capaian\s*pembelajaran|alokasi\s*waktu|atp)\b/.test(q)) {
    return 'kurikulum';
  }
  if (/\b(asesmen|penilaian|evaluasi|diagnostik|formatif|sumatif|tka|anbk|akm|ujian|umpan\s*balik|analisis\s*hasil\s*belajar)\b/.test(q)) {
    return 'asesmen';
  }
  if (/\b(laptop|chromebook|komputer|pc|proyektor|lcd|smart\s*tv|multimedia|wi-?fi|internet|sarpras|sarana|prasarana|meubelair|rak\s*buku)\b/.test(q)) {
    return 'sarpras_tik';
  }
  if (/\b(aktivasi\s*kognitif|dukungan\s*psikologis|manajemen\s*kelas|disiplin\s*positif|berdiferensiasi|kualitas\s*pembelajaran|pembelajaran\s*interaktif|berorientasi\s*pada\s*murid|iklim\s*belajar|instruksi)\b/.test(q)) {
    return 'kualitas_pembelajaran';
  }
  if (/\b(komunitas\s*belajar|kombel|kkg|mgmp|mkks|kkks|pmm|workshop|iht|pelatihan|diklat|kompetensi\s*guru|kompetensi\s*pendidik|berbagi\s*praktik|observasi\s*kelas)\b/.test(q)) {
    return 'ptk_kombel';
  }
  if (/\b(rkjm|rkt|rkas|arkas|bos|bosp|perencanaan|pengelolaan|supervisi|orang\s*tua|wali\s*murid|komite|transparansi|akuntabilitas)\b/.test(q)) {
    return 'pengelolaan';
  }
  return 'default';
}

/**
 * Menghasilkan rekomendasi Benahi dan Kegiatan terstruktur dalam 2 kategori tegas:
 * [TIDAK BERBIAYA] (Rp 0 / internal) dan [BERBIAYA] (dengan Kode ARKAS & Kode Rekening Belanja).
 */
export function buildStructuredBenahiPlan(params: {
  indikator: string;
  akar?: string;
  program?: string;
  inspirasi?: string;
  selectedInspirasi?: string;
  standarOverride?: StandarNasionalKode;
  tahun?: string;
  kamusArkas?: KamusArkasItem[];
  kamusBarang?: KamusBarangItem[];
}): StructuredBenahiPlan {
  const tahun = params.tahun || '2026';
  const kamusArkas = params.kamusArkas || KAMUS_KODE_ARKAS;
  const kamusBarang = params.kamusBarang || KAMUS_KODE_BARANG;

  const chosenInsp = resolveSelectedInspirasi(
    params.inspirasi || '',
    params.selectedInspirasi
  );
  const topicText = `${params.indikator} ${params.akar || ''} ${params.program || ''} ${chosenInsp}`;
  const topic = detectPbdTopic(topicText);
  const fallbackStd = params.standarOverride || detectStandarFromText(topicText);
  const snippet = cleanSnippet(chosenInsp || params.program || params.indikator, 90);

  const resolveCosted = (spec: {
    uraian: string;
    kodeArkas: string;
    kodeBarang: string;
    rekeningFallback: string;
    jenisFallback: JenisBelanja;
    stdHint: StandarNasionalKode;
    waktu: string;
    pj: string;
  }): StructuredCostedActivity => {
    const arkasRef = findKamusArkas(spec.kodeArkas, kamusArkas);
    const barangRef =
      findKamusBarangByKode(spec.kodeBarang, kamusBarang) ||
      findKamusBarangByArkas(spec.kodeArkas, kamusBarang, spec.uraian);
    const inferred = !spec.kodeArkas
      ? inferArkasMappingFromText(spec.uraian, kamusArkas, kamusBarang, spec.stdHint)
      : null;

    const kodeArkas = spec.kodeArkas || inferred?.kodeArkas || '05.02.05';
    const standarKode = (
      /^\d{2}\./.test(kodeArkas) ? kodeArkas.slice(0, 2) : spec.stdHint
    ) as StandarNasionalKode;
    const kodeBarang = barangRef?.kodeBarang || spec.kodeBarang || inferred?.kodeBarang || '5.1.02.01.01.0024';
    const rekeningBelanja =
      barangRef?.rekeningBelanja || spec.rekeningFallback || inferred?.rekeningBelanja || 'Belanja Barang dan Jasa BOSP';
    const jenisBelanja: JenisBelanja =
      barangRef?.jenis || arkasRef?.jenis || spec.jenisFallback || 'Jasa';

    return {
      uraian: spec.uraian,
      standarKode,
      kodeArkas,
      kodeBarang,
      rekeningBelanja,
      jenisBelanja,
      waktu: spec.waktu,
      pj: spec.pj,
    };
  };

  switch (topic) {
    case 'literasi':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Peningkatan kompetensi guru dalam merancang pembelajaran berbasis teks dan penguatan budaya baca.',
          kegiatan: [
            'Melaksanakan diskusi mingguan di Komunitas Belajar (Kombel) sekolah untuk membedah topik literasi di Rumah Pendidikan dan menyusun strategi membaca pemahaman.',
            'Membiasakan program literasi 15 menit membaca buku non-pelajaran sebelum jam pelajaran dimulai diikuti ringkasan lisan di kelas.',
          ],
          standarKode: '04',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Guru, Wali Kelas & Kombel',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Pemenuhan sarana prasarana dan media pembelajaran penunjang literasi.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Pengadaan buku teks pendamping, buku fiksi/non-fiksi bermutu, dan koleksi pengayaan perpustakaan untuk pojok baca kelas.',
              kodeArkas: '05.02.05',
              kodeBarang: '5.2.05.01.01.0003',
              rekeningFallback: 'Belanja Modal Buku Umum / Pengayaan & Referensi',
              jenisFallback: 'Modal',
              stdHint: '05',
              waktu: `Mar - Mei ${tahun}`,
              pj: 'Pengelola Perpustakaan & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Penyelenggaraan In-House Training (IHT) penyusunan bahan ajar dan soal asesmen literasi berbasis AKM dengan narasumber eksternal (honorarium narasumber, konsumsi rapat, dan penggandaan modul).',
              kodeArkas: '04.06.14',
              kodeBarang: '5.1.02.02.01.0003',
              rekeningFallback: 'Belanja Jasa Tenaga Pendidikan / Narasumber / Instruktur',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Mar & Sep ${tahun}`,
              pj: 'Kepala Sekolah & Tim Literasi',
            }),
          ],
        },
      };

    case 'numerasi':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Peningkatan kompetensi guru dalam merancang pembelajaran numerasi kontekstual dan penalaran matematis.',
          kegiatan: [
            'Melaksanakan diskusi mingguan di Komunitas Belajar (Kombel) sekolah untuk membedah topik numerasi di Rumah Pendidikan dan menyusun soal cerita kontekstual.',
            'Membiasakan pemecahan satu soal numerasi harian berbasis kehidupan nyata pada awal pembelajaran dan melakukan refleksi strategi penyelesaian bersama peserta didik.',
          ],
          standarKode: '04',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Guru & Kombel Sekolah',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Pemenuhan alat peraga, lembar latihan, dan pelatihan guru penunjang numerasi.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Pengadaan alat peraga matematika, kit numerasi, dan bahan bacaan latihan pemecahan masalah bagi peserta didik.',
              kodeArkas: '05.08.02',
              kodeBarang: '5.2.02.08.01.0001',
              rekeningFallback: 'Belanja Modal Alat Peraga Praktek Sekolah',
              jenisFallback: 'Modal',
              stdHint: '05',
              waktu: `Apr - Jun ${tahun}`,
              pj: 'Tim Kurikulum & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Penyelenggaraan In-House Training (IHT) penyusunan soal asesmen numerasi berbasis AKM dengan narasumber eksternal (honorarium narasumber, konsumsi, dan penggandaan modul).',
              kodeArkas: '04.06.13',
              kodeBarang: '5.1.02.02.01.0003',
              rekeningFallback: 'Belanja Jasa Tenaga Pendidikan / Narasumber / Instruktur',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Mar & Agu ${tahun}`,
              pj: 'Kepala Sekolah & Guru',
            }),
          ],
        },
      };

    case 'kualitas_pembelajaran':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Peningkatan efektivitas manajemen kelas, aktivasi kognitif, dan penerapan disiplin positif.',
          kegiatan: [
            'Melakukan observasi kelas antar guru (peer coaching/lesson study) diikuti sesi umpan balik konstruktif dan refleksi mandiri di Rumah Pendidikan.',
            'Menyusun kesepakatan kelas bersama peserta didik di awal semester untuk membangun suasana belajar tertib dan partisipatif.',
          ],
          standarKode: '03',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Kepala Sekolah & Guru',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Peningkatan kapasitas guru dalam menerapkan pembelajaran berdiferensiasi dan pemanfaatan teknologi pembelajaran.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Membiayai keikutsertaan guru dalam diklat atau lokakarya pembelajaran berdiferensiasi di luar sekolah (biaya pendaftaran, transportasi/SPPD, dan uang harian).',
              kodeArkas: '04.06.25',
              kodeBarang: '5.1.02.04.01.0001',
              rekeningFallback: 'Belanja Perjalanan Dinas Dalam Kota',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Feb & Agu ${tahun}`,
              pj: 'Kepala Sekolah & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Pengadaan dan pemeliharaan sarana teknologi pembelajaran berupa proyektor, laptop, speaker aktif, atau jaringan Wi-Fi kelas.',
              kodeArkas: '05.09.05',
              kodeBarang: '5.2.02.06.01.0001',
              rekeningFallback: 'Belanja Modal Alat Studio / Audio Visual Pembelajaran',
              jenisFallback: 'Modal',
              stdHint: '05',
              waktu: `Mar - Jun ${tahun}`,
              pj: 'Pengelola Sarpras & Bendahara',
            }),
          ],
        },
      };

    case 'keamanan':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Pencegahan dan penanganan kasus perundungan, kekerasan, serta penguatan disiplin positif di sekolah.',
          kegiatan: [
            'Mengintegrasikan nilai anti-perundungan dan keamanan sekolah pada pembiasaan pagi, upacara bendera, dan layanan bimbingan konseling.',
            'Membentuk agen perubahan anti-perundungan serta menyediakan kotak aduan siswa secara swadaya tanpa anggaran khusus.',
          ],
          standarKode: '03',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Tim TPPK, BK & Wali Kelas',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Penyediaan fasilitas kesehatan dan kampanye sekolah aman, sehat, dan bebas perundungan.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Pencetakan dan pemasangan poster serta banner kampanye anti-perundungan, anti-kekerasan, dan sekolah ramah anak di area strategis.',
              kodeArkas: '03.03.10',
              kodeBarang: '5.1.02.01.01.0026',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak',
              jenisFallback: 'Jasa',
              stdHint: '03',
              waktu: `Feb & Agu ${tahun}`,
              pj: 'Tim TPPK & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Pengadaan perlengkapan UKS/P3K dan penyelenggaraan sosialisasi kesehatan mental dengan menghadirkan narasumber dari Puskesmas.',
              kodeArkas: '03.05.02',
              kodeBarang: '5.1.02.01.01.0037',
              rekeningFallback: 'Belanja Obat-Obatan-Obat',
              jenisFallback: 'Jasa',
              stdHint: '03',
              waktu: `Mar & Sep ${tahun}`,
              pj: 'Pembina UKS & Kepala Sekolah',
            }),
          ],
        },
      };

    case 'kebinekaan':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Penguatan sikap toleransi, kesetaraan gender, dan layanan pembelajaran inklusif di satuan pendidikan.',
          kegiatan: [
            'Melaksanakan diskusi di Komunitas Belajar (Kombel) tentang strategi pembelajaran inklusif dan penerapan moderasi beragama melalui pemanfaatan topik Rumah Pendidikan.',
            'Mengintegrasikan kerja kelompok lintas latar belakang dan pembiasaan saling menghargai dalam kegiatan kelas harian tanpa anggaran tambahan.',
          ],
          standarKode: '04',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Guru & Kombel Sekolah',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Penyediaan kampanye dan penyelenggaraan kegiatan penguatan iklim kebinekaan serta sekolah inklusif.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Pencetakan poster/spanduk kampanye toleransi, anti-intoleransi, dan kesetaraan gender untuk ruang publik sekolah.',
              kodeArkas: '05.05.02',
              kodeBarang: '5.1.02.01.01.0026',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak',
              jenisFallback: 'Jasa',
              stdHint: '05',
              waktu: `Mei & Nov ${tahun}`,
              pj: 'Kesiswaan & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Penyelenggaraan workshop guru tentang layanan peserta didik berkebutuhan khusus dan penguatan kebinekaan (honorarium narasumber dan konsumsi rapat).',
              kodeArkas: '04.06.46',
              kodeBarang: '5.1.02.02.01.0003',
              rekeningFallback: 'Belanja Jasa Tenaga Pendidikan / Narasumber / Instruktur',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Mar & Sep ${tahun}`,
              pj: 'Kepala Sekolah & Guru',
            }),
          ],
        },
      };

    case 'karakter':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Penguatan pembiasaan karakter harian dan refleksi Profil Pelajar Pancasila (P5) secara internal.',
          kegiatan: [
            'Melaksanakan pembiasaan pagi rutin (berdoa, gotong royong, menjaga kebersihan, dan saling menghargai) dengan pendampingan wali kelas.',
            'Menyusun rancangan dan rubrik refleksi projek P5 bersama guru di Komunitas Belajar (Kombel) dengan memanfaatkan modul di Rumah Pendidikan.',
          ],
          standarKode: '01',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Tim P5 & Wali Kelas',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Penyediaan bahan praktik dan penyelenggaraan gelar karya penguatan karakter murid.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Pengadaan alat dan bahan praktik projek Profil Pelajar Pancasila (P5) untuk kegiatan kolaborasi peserta didik.',
              kodeArkas: '03.03.04',
              kodeBarang: '5.1.02.01.01.0055',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat/Bahan Peraga Pembelajaran',
              jenisFallback: 'Jasa',
              stdHint: '03',
              waktu: `Mar - Nov ${tahun}`,
              pj: 'Koordinator P5 & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Penyelenggaraan gelar karya P5 dan pelibatan orang tua (pencetakan backdrop/modul panduan dan konsumsi peserta).',
              kodeArkas: '03.03.04',
              kodeBarang: '5.1.02.01.01.0026',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak',
              jenisFallback: 'Jasa',
              stdHint: '03',
              waktu: `Jun & Des ${tahun}`,
              pj: 'Kesiswaan & Wali Kelas',
            }),
          ],
        },
      };

    case 'ptk_kombel':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Optimalisasi refleksi mandiri guru dan berbagi praktik baik melalui Komunitas Belajar (Kombel) internal.',
          kegiatan: [
            'Melaksanakan pertemuan rutin Kombel sekolah setiap minggu untuk belajar mandiri topik prioritas di Rumah Pendidikan dan berbagi praktik mengajar.',
            'Melakukan observasi kelas berpasangan (peer coaching) antar guru dan menyusun rencana tindak lanjut perbaikan pembelajaran.',
          ],
          standarKode: '04',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Ketua Kombel & Guru',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Peningkatan kompetensi pendidik melalui pelatihan terstruktur dan forum KKG/MGMP.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Membiayai keikutsertaan guru pada kegiatan KKG/MGMP atau diklat peningkatan kompetensi di luar sekolah (transportasi/SPPD dan pendaftaran).',
              kodeArkas: '04.06.02',
              kodeBarang: '5.1.02.04.01.0001',
              rekeningFallback: 'Belanja Perjalanan Dinas Dalam Kota',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Mar & Sep ${tahun}`,
              pj: 'Kepala Sekolah & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Penyelenggaraan workshop/IHT internal dengan narasumber eksternal (honorarium narasumber, konsumsi rapat, ATK, dan penggandaan modul).',
              kodeArkas: '04.06.01',
              kodeBarang: '5.1.02.01.01.0052',
              rekeningFallback: 'Belanja Makanan dan Minuman pada Fasilitas Pelayanan Urusan Pendidikan',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Feb & Agu ${tahun}`,
              pj: 'Kepala Sekolah & Kombel',
            }),
          ],
        },
      };

    case 'kurikulum':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Peninjauan dan refleksi mandiri implementasi Kurikulum Satuan Pendidikan (KSP) dan perangkat ajar.',
          kegiatan: [
            'Melaksanakan diskusi internal Tim Pengembang Kurikulum untuk mengevaluasi keterlaksanaan KSP dan memetakan kebutuhan belajar murid.',
            'Menyelaraskan modul ajar dan alur tujuan pembelajaran (ATP) secara kolaboratif antar guru dengan memanfaatkan contoh perangkat di Rumah Pendidikan.',
          ],
          standarKode: '02',
          anggaran: 0,
          waktu: `Mei - Jul ${tahun}`,
          pj: 'Tim Pengembang Kurikulum',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Penyelenggaraan rapat penyusunan dan pencetakan dokumen resmi kurikulum sekolah.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Penyelenggaraan rapat/IHT penyusunan dan validasi dokumen KSP bersama komite sekolah dan narasumber pengawas (konsumsi rapat dan ATK).',
              kodeArkas: '02.03.01',
              kodeBarang: '5.1.02.01.01.0024',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor',
              jenisFallback: 'Jasa',
              stdHint: '02',
              waktu: `Jun - Jul ${tahun}`,
              pj: 'Kepala Sekolah & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Pencetakan dan penggandaan dokumen KSP, silabus, serta modul ajar bagi seluruh guru kelas dan mata pelajaran.',
              kodeArkas: '02.03.01',
              kodeBarang: '5.1.02.01.01.0026',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak',
              jenisFallback: 'Jasa',
              stdHint: '02',
              waktu: `Jul - Agu ${tahun}`,
              pj: 'Operator Sekolah & Kurikulum',
            }),
          ],
        },
      };

    case 'asesmen':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Penguatan pelaksanaan asesmen diagnostik, formatif, dan refleksi hasil belajar secara mandiri oleh guru.',
          kegiatan: [
            'Melaksanakan penyusunan kisi-kisi dan instrumen asesmen diagnostik serta formatif bersama guru dalam Komunitas Belajar (Kombel).',
            'Memberikan umpan balik deskriptif berkala kepada peserta didik dan melakukan pemetaan kelompok remedial/pengayaan tanpa biaya tambahan.',
          ],
          standarKode: '08',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Guru & Tim Penilaian',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Penyediaan penggandaan bahan asesmen dan pelatihan penyusunan soal terstandar.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Pencetakan dan penggandaan naskah soal asesmen diagnostik, formatif, sumatif, dan lembar analisis hasil belajar peserta didik.',
              kodeArkas: '08.04.05',
              kodeBarang: '5.1.02.01.01.0026',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak',
              jenisFallback: 'Jasa',
              stdHint: '08',
              waktu: `Mar, Jun & Sep ${tahun}`,
              pj: 'Panitia Asesmen & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Penyelenggaraan workshop peningkatan kompetensi guru dalam penyusunan asesmen dan umpan balik berbasis AKM (honorarium narasumber dan konsumsi).',
              kodeArkas: '04.06.27',
              kodeBarang: '5.1.02.02.01.0003',
              rekeningFallback: 'Belanja Jasa Tenaga Pendidikan / Narasumber / Instruktur',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Feb & Agu ${tahun}`,
              pj: 'Kepala Sekolah & Tim Penilaian',
            }),
          ],
        },
      };

    case 'sarpras_tik':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Optimalisasi pemanfaatan, inventarisasi, dan pemeliharaan mandiri sarana prasarana serta perangkat TIK yang tersedia.',
          kegiatan: [
            'Melaksanakan pendataan dan penjadwalan pemakaian ruang, proyektor, serta perangkat TIK secara adil antar kelas.',
            'Membiasakan guru dan peserta didik melakukan pengecekan rutin, menjaga kebersihan, dan mengamankan perangkat belajar selesai digunakan.',
          ],
          standarKode: '05',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Pengelola Sarpras & Guru',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Pengadaan dan pemeliharaan sarana prasarana serta perangkat TIK penunjang pembelajaran.',
          kegiatan: [
            resolveCosted({
              uraian:
                'Pengadaan perangkat TIK pembelajaran berupa laptop/Chromebook, proyektor LCD, atau perangkat jaringan Wi-Fi sesuai prioritas inventarisasi.',
              kodeArkas: /\b(proyektor|lcd|tv)\b/i.test(topicText)
                ? '05.09.05'
                : /\b(komputer|pc)\b/i.test(topicText)
                  ? '05.09.01'
                  : '05.09.02',
              kodeBarang: /\b(proyektor|lcd|tv)\b/i.test(topicText)
                ? '5.2.02.06.01.0001'
                : /\b(komputer|pc)\b/i.test(topicText)
                  ? '5.2.02.10.01.0001'
                  : '5.2.02.10.01.0002',
              rekeningFallback: 'Belanja Modal Komputer Unit Lainnya (Laptop/Chromebook)',
              jenisFallback: 'Modal',
              stdHint: '05',
              waktu: `Mar - Mei ${tahun}`,
              pj: 'Pengelola Sarpras & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Penyelenggaraan servis dan pemeliharaan rutin peralatan TIK serta jaringan internet sekolah agar selalu layak digunakan.',
              kodeArkas: '05.08.03',
              kodeBarang: '5.1.02.02.01.0071',
              rekeningFallback: 'Belanja Pemeliharaan Peralatan dan Mesin',
              jenisFallback: 'Jasa',
              stdHint: '05',
              waktu: `Sep - Okt ${tahun}`,
              pj: 'Pengelola Sarpras & Teknisi',
            }),
          ],
        },
      };

    case 'pengelolaan':
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi:
            'Penguatan refleksi Rapor Pendidikan, transparansi, dan supervisi internal tata kelola sekolah.',
          kegiatan: [
            'Melaksanakan refleksi mandiri bersama dewan guru untuk memetakan akar masalah dari Rapor Pendidikan dan menyepakati prioritas pembenahan.',
            'Melaksanakan pemantauan berkala dan pelaporan keterlaksanaan program kerja kepada warga sekolah pada rapat rutin bulanan.',
          ],
          standarKode: '06',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Kepala Sekolah & Dewan Guru',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi:
            'Dukungan administrasi dan rapat penyusunan dokumen perencanaan berbasis data (RKJM, RKT, RKAS).',
          kegiatan: [
            resolveCosted({
              uraian:
                'Penyelenggaraan rapat penyusunan dokumen RKJM, RKT, dan RKAS bersama komite dan perwakilan orang tua (konsumsi rapat dan ATK).',
              kodeArkas: '06.05.01',
              kodeBarang: '5.1.02.01.01.0024',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor',
              jenisFallback: 'Jasa',
              stdHint: '06',
              waktu: `Jan - Feb ${tahun}`,
              pj: 'Tim Pengembang Sekolah & Bendahara',
            }),
            resolveCosted({
              uraian:
                'Pengadaan ATK operasional, kertas, dan pencetakan dokumen laporan PBD/pertanggungjawaban BOSP.',
              kodeArkas: '06.05.08',
              kodeBarang: '5.1.02.01.01.0025',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover',
              jenisFallback: 'Jasa',
              stdHint: '06',
              waktu: `Feb - Nov ${tahun}`,
              pj: 'Bendahara BOSP & TU',
            }),
          ],
        },
      };

    case 'default':
    default: {
      const fokus = snippet || 'indikator prioritas Rapor Pendidikan';
      return {
        topic,
        tidakBerbiaya: {
          label: 'TIDAK BERBIAYA',
          benahi: `Penguatan kompetensi guru dan refleksi internal untuk mendukung perbaikan pada aspek ${fokus}.`,
          kegiatan: [
            `Melaksanakan diskusi rutin di Komunitas Belajar (Kombel) sekolah untuk mempelajari topik terkait ${fokus} melalui Rumah Pendidikan.`,
            `Melakukan observasi kelas antar guru (peer coaching) dan pembiasaan praktik baik harian terkait ${fokus} tanpa anggaran khusus.`,
          ],
          standarKode: '04',
          anggaran: 0,
          waktu: `Jan - Des ${tahun}`,
          pj: 'Kepala Sekolah, Guru & Kombel',
        },
        berbiaya: {
          label: 'BERBIAYA',
          benahi: `Pemenuhan sarana pendukung dan peningkatan kapasitas guru untuk aspek ${fokus}.`,
          kegiatan: [
            resolveCosted({
              uraian: `Pengadaan media ajar, bahan bacaan pendamping, atau perlengkapan pembelajaran yang relevan untuk mendukung ${fokus}.`,
              kodeArkas: '',
              kodeBarang: '',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat/Bahan Peraga Pembelajaran',
              jenisFallback: 'Jasa',
              stdHint: fallbackStd,
              waktu: `Mar - Jun ${tahun}`,
              pj: 'Kepala Sekolah & Bendahara',
            }),
            resolveCosted({
              uraian: `Penyelenggaraan In-House Training (IHT) atau pencetakan modul panduan penguatan ${fokus} (honorarium narasumber, konsumsi, atau bahan cetak).`,
              kodeArkas: '04.06.01',
              kodeBarang: '5.1.02.01.01.0026',
              rekeningFallback: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak',
              jenisFallback: 'Jasa',
              stdHint: '04',
              waktu: `Mar & Sep ${tahun}`,
              pj: 'Kepala Sekolah & Kombel',
            }),
          ],
        },
      };
    }
  }
}
