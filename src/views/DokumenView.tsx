import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Landmark,
  ListChecks,
  Loader2,
  Maximize2,
  Printer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppState, KamusArkasItem, PageId } from '../types/arapena';
import {
  detectStandarFromText,
  exportPbdWorkbook,
  findKamusIndikator,
  formatRupiah,
} from '../utils/excelUtils';
import { KAMUS_KODE_ARKAS, STANDAR_NASIONAL_LIST } from '../data/dictionaries';
import { enrichRktItemWithIndicators } from '../utils/rktGenerator';
import { parseIndicatorCode, sortRowsHierarchically } from '../utils/hierarchyUtils';
import { buildDokumenStats, formatListId } from '../utils/dokumenStats';
import { FormattedCellText, resolveSelectedInspirasi } from '../components/FormattedCellText';
import { ScaledPrintPage } from '../components/ScaledPrintPage';
import { buildPbdDocumentFilename, printWithDocumentName } from '../utils/printUtils';
import { splitPenjelasanSteps, stripBiayaTag } from './RkjmView';

function CoverEmblem({
  logo,
  alt,
  variant,
  sizeClass = 'w-24 h-24',
}: {
  logo?: string;
  alt: string;
  variant: 'kabupaten' | 'school';
  sizeClass?: string;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logo]);

  if (logo && !imgError) {
    return (
      <img
        src={logo}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} object-contain`}
      />
    );
  }

  const Icon = variant === 'kabupaten' ? Landmark : GraduationCap;
  return (
    <div
      className={`${sizeClass} rounded-full border-2 border-slate-800 p-1.5 flex items-center justify-center bg-white`}
      aria-label={alt}
    >
      <div className="w-full h-full rounded-full border border-slate-500 flex items-center justify-center">
        <Icon className="w-10 h-10 text-slate-800" strokeWidth={1.6} />
      </div>
    </div>
  );
}

interface DokumenViewProps {
  state: AppState;
  kamusArkas?: KamusArkasItem[];
  savingDb?: boolean;
  onSaveDb?: () => void;
  onNavigate: (page: PageId) => void;
}

const ZOOM_PRESETS: Array<{ id: 'fit' | number; label: string }> = [
  { id: 'fit', label: 'Pas Lebar' },
  { id: 0.5, label: '50%' },
  { id: 0.75, label: '75%' },
  { id: 1, label: '100%' },
];

interface TocEntry {
  label: string;
  page: string;
  level: 0 | 1;
}

function ChapterHeading({ roman, title }: { roman: string; title: string }) {
  return (
    <div className="text-center border-b-2 border-slate-900 pb-2.5 mb-4">
      <p className="font-serif text-[13px] font-bold tracking-[0.14em] uppercase text-slate-900">
        {roman}
      </p>
      <h3 className="font-serif text-[15px] font-bold tracking-wide uppercase text-slate-900 mt-0.5 leading-snug">
        {title}
      </h3>
    </div>
  );
}

function SubChapterHeading({ children }: { children: string }) {
  return (
    <h4 className="font-serif text-[12.5px] font-bold text-slate-900 pt-2 pb-1">
      {children}
    </h4>
  );
}

function LandscapeChapterHeader({
  bab,
  title,
  subtitle,
}: {
  bab: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="border-b-2 border-slate-900 pb-2 mb-2.5 flex items-end justify-between gap-4">
      <div>
        <p className="font-serif text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">
          {bab}
        </p>
        <h4 className="font-serif text-[13.5px] font-bold uppercase tracking-wide text-slate-900 leading-tight">
          {title}
        </h4>
      </div>
      {subtitle && (
        <p className="font-serif text-[10px] italic text-slate-600 shrink-0 text-right">
          {subtitle}
        </p>
      )}
    </div>
  );
}

function estimateWrappedLines(text: string | undefined, charsPerLine: number): number {
  const clean = String(text || '').trim();
  if (!clean) return 1;
  const segments = clean
    .split(/\r?\n+|;\s+|\s+—\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return 1;
  let total = 0;
  for (const seg of segments) {
    const subParts = seg.split(/(?=(?:^|\s)\d{1,2}\s*[.)]\s+)/).filter((p) => p.trim());
    const parts = subParts.length > 1 ? subParts : [seg];
    for (const part of parts) {
      total += Math.max(1, Math.ceil(part.trim().length / charsPerLine));
    }
  }
  return Math.max(1, total);
}

// Anggaran tinggi isi A4 Landscape (210mm - 25mm atas - 10mm bawah ≈ 661px, dikurangi cadangan footer & margin aman)
const BENAHI_FIRST_PAGE_BUDGET_PX = 330;
const BENAHI_CONT_PAGE_BUDGET_PX = 490;

export function DokumenView({ state, kamusArkas, onNavigate }: DokumenViewProps) {
  const {
    school,
    indicators,
    laporanRapor,
    laporanRaporMeta,
    benahi,
    rkjm,
    rkjp,
    rkt,
    arkas,
    bospConfig,
    adminSettings,
  } = state;

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const measure = () => {
      const style = window.getComputedStyle(el);
      const padX =
        (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const inner = Math.max(240, el.clientWidth - padX);
      setAvailableWidth((prev) => (Math.abs(prev - inner) > 2 ? inner : prev));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const orderedIndicators = useMemo(
    () => sortRowsHierarchically(indicators, (i) => i.kode),
    [indicators]
  );
  const orderedBenahi = useMemo(
    () => sortRowsHierarchically(benahi, (b) => b.indikator),
    [benahi]
  );

  // Pecah tabel Program Benahi secara dinamis ke halaman A4 Landscape berikutnya sesuai panjang konten
  const benahiPages = useMemo(() => {
    const allInds = [...(laporanRapor || []), ...indicators];
    const enrichedRows = orderedBenahi.map((b, i) => {
      const codeInfo = parseIndicatorCode(b.indikator);
      const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
      const chosen = resolveSelectedInspirasi(b.inspirasi, b.selectedInspirasi);
      const activeStandar =
        b.standarKode || detectStandarFromText(`${chosen} ${b.program} ${b.indikator}`);
      const stdInfo = STANDAR_NASIONAL_LIST.find((s) => s.kode === activeStandar);
      const matchedInd = allInds.find((ind) => {
        if (codeInfo) {
          const iInfo = parseIndicatorCode(ind.kode || '');
          if (iInfo && iInfo.normalizedCode === codeInfo.normalizedCode) return true;
        }
        const nm = (ind.nama || '').trim().toLowerCase();
        return nm.length >= 5 && (b.indikator || '').toLowerCase().includes(nm);
      });

      const indLines = estimateWrappedLines(b.indikator, 20) + (matchedInd ? 1.3 : 0);
      const akarLines = estimateWrappedLines(b.akar, 27);
      const progLines = estimateWrappedLines(b.program, 27);
      const inspLines = estimateWrappedLines(chosen, 44) + (stdInfo ? 1.3 : 0);
      const maxLines = Math.max(1, indLines, akarLines, progLines, inspLines);
      const estimatedHeightPx = Math.ceil(maxLines * 13.8 + 15);

      return {
        item: b,
        rowNumber: i + 1,
        indentDepth,
        chosen,
        stdInfo,
        matchedInd,
        estimatedHeightPx,
      };
    });

    if (enrichedRows.length === 0) {
      return [[]] as Array<typeof enrichedRows>;
    }

    const pages: Array<typeof enrichedRows> = [];
    let currentPage: typeof enrichedRows = [];
    let usedHeight = 0;

    for (const row of enrichedRows) {
      const budget =
        pages.length === 0 ? BENAHI_FIRST_PAGE_BUDGET_PX : BENAHI_CONT_PAGE_BUDGET_PX;
      if (currentPage.length > 0 && usedHeight + row.estimatedHeightPx > budget) {
        pages.push(currentPage);
        currentPage = [row];
        usedHeight = row.estimatedHeightPx;
      } else {
        currentPage.push(row);
        usedHeight += row.estimatedHeightPx;
      }
    }

    if (currentPage.length > 0) {
      pages.push(currentPage);
    }

    return pages;
  }, [orderedBenahi, laporanRapor, indicators]);

  const benahiStartPage = 11;
  const benahiPageCount = benahiPages.length;
  const benahiEndPage = benahiStartPage + benahiPageCount - 1;
  const benahiPageRangeLabel = String(benahiStartPage);
  const rkjmPage = String(benahiEndPage + 1);
  const rkjpPage = String(benahiEndPage + 2);
  const rktPage = String(benahiEndPage + 3);
  const arkasPage = String(benahiEndPage + 4);
  const arkasTablePage = String(benahiEndPage + 5);
  const penutupPage = String(benahiEndPage + 6);

  const orderedRkjm = useMemo(
    () => sortRowsHierarchically(rkjm, (r) => r.identifikasi),
    [rkjm]
  );
  const orderedRkjp = useMemo(
    () => sortRowsHierarchically(rkjp || [], (r) => r.identifikasi),
    [rkjp]
  );
  const orderedRkt = useMemo(() => {
    const kamus = kamusArkas?.length ? kamusArkas : KAMUS_KODE_ARKAS;
    const enriched = rkt.map((r) =>
      enrichRktItemWithIndicators(r, indicators, laporanRapor || [], kamus)
    );
    return sortRowsHierarchically(enriched, (r) => r.identifikasi);
  }, [rkt, indicators, laporanRapor, kamusArkas]);

  const stats = useMemo(() => buildDokumenStats(state), [state]);

  const schoolName = school.name || 'Satuan Pendidikan';
  const instansi = adminSettings.instansi || 'Dinas Pendidikan';
  const kabName = school.kab || 'Kabupaten/Kota';
  const kecName = school.kec || '-';
  const provName = school.prov || '-';
  const tahun = adminSettings.tahun || '2026';
  const totalArkas = stats.arkas.totalArkas;

  const tglCetak = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const getBarColor = (status: string) =>
    status === 'Baik' ? '#16a34a' : status === 'Sedang' ? '#d97706' : '#dc2626';

  const topIndNames = stats.indicators.topIndicators.map(
    (i) => `${i.nama} (${i.kode}: ${i.skor}${i.satuan || ''})`
  );
  const priorityIndNames = stats.indicators.priorityIndicators.map(
    (i) => `${i.nama} (${i.kode}: ${i.skor}${i.satuan || ''}, kategori ${i.status})`
  );
  const topStandarNames = stats.arkas.byStandar
    .slice(0, 3)
    .map((s) => `Standar ${s.singkat} (${s.pctStr})`);

  const radarModel = useMemo(() => {
    const prevPool = laporanRapor && laporanRapor.length > 0 ? laporanRapor : [];
    const rootOnly = orderedIndicators.filter((item) => {
      const parsed = parseIndicatorCode(item.kode);
      return !parsed || parsed.depth === 0;
    });
    const source = (rootOnly.length >= 3 ? rootOnly : orderedIndicators).slice(0, 10);

    const rows = source.map((item) => {
      const codeInfo = parseIndicatorCode(item.kode);
      const matchedPrev = prevPool.find((p) => {
        const pInfo = parseIndicatorCode(p.kode || '');
        if (codeInfo && pInfo) return codeInfo.normalizedCode === pInfo.normalizedCode;
        return (
          (p.nama || '').trim().toLowerCase() === (item.nama || '').trim().toLowerCase()
        );
      });
      const skorLaluRaw =
        item.skorLalu !== undefined && item.skorLalu !== null
          ? Number(item.skorLalu)
          : matchedPrev?.skorLalu !== undefined && matchedPrev?.skorLalu !== null
            ? Number(matchedPrev.skorLalu)
            : NaN;
      const hasPrev = Number.isFinite(skorLaluRaw);
      const shortCode = (item.kode || item.nama || '').trim().slice(0, 12) || '-';
      return {
        axisLabel: shortCode,
        kode: item.kode || '-',
        nama: item.nama || '-',
        skor: Math.max(0, Math.min(100, Number(item.skor) || 0)),
        skorAsli: Number(item.skor) || 0,
        skorLalu: hasPrev ? Math.max(0, Math.min(100, skorLaluRaw)) : undefined,
        satuan: item.satuan || '',
        status: item.status || '-',
        perubahanTeks: item.perubahanTeks || matchedPrev?.perubahanTeks || '',
      };
    });

    const hasPrevScores = rows.some((r) => typeof r.skorLalu === 'number');
    const sorted = [...rows].sort((a, b) => b.skorAsli - a.skorAsli);
    const highest = sorted[0];
    const lowest = sorted[sorted.length - 1];
    const spread = highest && lowest ? highest.skorAsli - lowest.skorAsli : 0;

    return { rows, hasPrevScores, highest, lowest, spread };
  }, [orderedIndicators, laporanRapor]);

  const tocEntries: TocEntry[] = [
    { label: 'HALAMAN SAMPUL', page: 'i', level: 0 },
    { label: 'KATA PENGANTAR', page: 'ii', level: 0 },
    { label: 'DAFTAR ISI', page: 'iii', level: 0 },
    { label: 'DAFTAR TABEL', page: 'iv', level: 0 },
    { label: 'DAFTAR GAMBAR', page: 'v', level: 0 },
    { label: 'BAB I  PENDAHULUAN', page: '6', level: 0 },
    { label: '1.1 Latar Belakang', page: '6', level: 1 },
    { label: '1.2 Dasar Hukum', page: '6', level: 1 },
    { label: '1.3 Tujuan Penyusunan', page: '6', level: 1 },
    { label: '1.4 Ruang Lingkup dan Sistematika Laporan', page: '6', level: 1 },
    { label: 'BAB II  PROFIL DAN GAMBARAN UMUM SATUAN PENDIDIKAN', page: '7', level: 0 },
    { label: '2.1 Gambaran Umum Satuan Pendidikan', page: '7', level: 1 },
    { label: '2.2 Identitas Lengkap Satuan Pendidikan', page: '7', level: 1 },
    { label: '2.3 Ringkasan Eksekutif Perencanaan Berbasis Data', page: '7', level: 1 },
    { label: 'BAB III  ANALISIS CAPAIAN RAPOR PENDIDIKAN', page: '8', level: 0 },
    { label: '3.1 Deskripsi Umum Capaian Indikator Prioritas', page: '8', level: 1 },
    { label: '3.2 Analisis Kekuatan, Area Prioritas, dan Akar Masalah', page: '8', level: 1 },
    { label: '3.3 Visualisasi Capaian Indikator Prioritas', page: '8', level: 1 },
    { label: '3.4 Profil Keseimbangan Capaian (Grafik Jaring Laba-Laba)', page: '9', level: 1 },
    { label: '3.5 Rincian Tabel Indikator dan Akar Masalah', page: '10', level: 1 },
    { label: 'BAB IV  REKOMENDASI PROGRAM BENAHI', page: String(benahiStartPage), level: 0 },
    { label: 'BAB V  RENCANA KERJA JANGKA MENENGAH (RKJM 2025–2028)', page: rkjmPage, level: 0 },
    { label: `BAB VI  RENCANA KERJA JANGKA PENDEK (RKJP ${tahun})`, page: rkjpPage, level: 0 },
    { label: `BAB VII  RENCANA KERJA TAHUNAN (RKT ${tahun})`, page: rktPage, level: 0 },
    { label: 'BAB VIII  RANCANGAN ANGGARAN KEGIATAN SEKOLAH (ARKAS)', page: arkasPage, level: 0 },
    { label: '8.1 Analisis Deskriptif Alokasi Anggaran BOSP', page: arkasPage, level: 1 },
    { label: '8.2 Rekapitulasi Jenis Belanja, Sumber Dana, dan SNP', page: arkasPage, level: 1 },
    { label: '8.3 Rincian Anggaran Kegiatan Sekolah (ARKAS)', page: arkasTablePage, level: 1 },
    { label: 'BAB IX  PENUTUP DAN LEMBAR PENGESAHAN', page: penutupPage, level: 0 },
    { label: '9.1 Kesimpulan', page: penutupPage, level: 1 },
    { label: '9.2 Saran dan Rekomendasi Tindak Lanjut', page: penutupPage, level: 1 },
    { label: '9.3 Lembar Pengesahan', page: penutupPage, level: 1 },
  ];

  const listTables: Array<[string, string]> = [
    ['Tabel 2.1 Identitas Lengkap Satuan Pendidikan', '7'],
    ['Tabel 2.2 Ringkasan Capaian dan Perencanaan Berbasis Data', '7'],
    ['Tabel 3.1 Rincian Indikator Rapor Pendidikan dan Akar Masalah', '10'],
    ['Tabel 4.1 Rekomendasi Program Benahi', benahiPageRangeLabel],
    ['Tabel 5.1 Rencana Kerja Jangka Menengah (RKJM 2025–2028)', rkjmPage],
    [`Tabel 6.1 Rencana Kerja Jangka Pendek (RKJP ${tahun})`, rkjpPage],
    [`Tabel 7.1 Rencana Kerja Tahunan (RKT ${tahun})`, rktPage],
    ['Tabel 8.1 Rekapitulasi Belanja Berdasarkan Jenis Belanja', arkasPage],
    ['Tabel 8.2 Rekapitulasi Alokasi Berdasarkan SNP dan Sumber Dana', arkasPage],
    ['Tabel 8.3 Rincian Anggaran ARKAS (BOSP)', arkasTablePage],
  ];

  const listFigures: Array<[string, string]> = [
    ['Gambar 3.1 Grafik Perbandingan Skor Indikator Prioritas', '8'],
    ['Gambar 3.2 Grafik Jaring Laba-Laba (Radar) Keseimbangan Capaian Indikator', '9'],
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Quick Archive Links (hidden on print) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 no-print">
        <button
          type="button"
          onClick={() => onNavigate('rkjm')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer group flex flex-col"
        >
          <FileText className="w-5 h-5 text-brand-700 mb-2 sm:mb-2.5 shrink-0" />
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug">
            Dokumen RKJM 2025–2028
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-snug">
            {rkjm.length} program strategis jangka menengah
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-brand-700 mt-auto pt-2.5 sm:pt-3 group-hover:underline">
            <span>Buka Modul</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rkjp')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer group flex flex-col"
        >
          <ClipboardList className="w-5 h-5 text-brand-700 mb-2 sm:mb-2.5 shrink-0" />
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug">
            Dokumen RKJP {tahun}
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-snug">
            {rkjp.length} prioritas rencana jangka pendek
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-brand-700 mt-auto pt-2.5 sm:pt-3 group-hover:underline">
            <span>Buka Modul</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rkt')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer group flex flex-col"
        >
          <ListChecks className="w-5 h-5 text-brand-700 mb-2 sm:mb-2.5 shrink-0" />
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug">
            Dokumen RKT {tahun}
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-snug">
            {rkt.length} kegiatan operasional tahunan
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-brand-700 mt-auto pt-2.5 sm:pt-3 group-hover:underline">
            <span>Buka Modul</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('arkas')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer group flex flex-col"
        >
          <FileSpreadsheet className="w-5 h-5 text-brand-700 mb-2 sm:mb-2.5 shrink-0" />
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug">
            Lembar Pengesahan ARKAS
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 font-mono tabular-nums break-words">
            {formatRupiah(totalArkas)}
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-brand-700 mt-auto pt-2.5 sm:pt-3 group-hover:underline">
            <span>Buka Modul</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      {/* Toolbar Pratinjau Cetak (hidden on print) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">Dokumen Laporan PBD Lengkap</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportPbdWorkbook({
                  school,
                  indicators,
                  laporanRapor,
                  laporanRaporMeta,
                  benahi,
                  rkjm,
                  rkjp,
                  rkt,
                  arkas,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                printWithDocumentName(
                  buildPbdDocumentFilename(school.npsn, school.name, tahun)
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={async () => {
                if (downloadingPdf) return;
                setPdfError(null);
                setDownloadingPdf(true);
                setPdfStatus('Menyiapkan PDF...');
                try {
                  const filename = buildPbdDocumentFilename(school.npsn, school.name, tahun);
                  const { exportPbdVectorPdf } = await import('../utils/pdfExporter');
                  const res = await exportPbdVectorPdf({
                    state,
                    kamusArkas,
                    filename,
                    onProgress: (label) => setPdfStatus(label),
                  });
                  if (!res.ok) {
                    setPdfError(res.error || 'Gagal mengunduh file PDF.');
                  }
                } finally {
                  setDownloadingPdf(false);
                  setPdfStatus(null);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-65 cursor-pointer"
            >
              {downloadingPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{pdfStatus || 'Membuat PDF...'}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
        {pdfError && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            Gagal mengunduh PDF: {pdfError}
          </p>
        )}

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Maximize2 className="w-3.5 h-3.5 text-brand-700 shrink-0" />
            <span>Skala Pratinjau Cetak:</span>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/80 max-w-full overflow-x-auto">
            {ZOOM_PRESETS.map((preset) => {
              const active = zoomMode === preset.id;
              return (
                <button
                  key={String(preset.id)}
                  type="button"
                  onClick={() => setZoomMode(preset.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-brand-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Kanvas Pratinjau Lembar A4 Asli */}
      <div
        ref={canvasRef}
        className={`print-preview-canvas bg-slate-100/90 border border-slate-200 rounded-xl p-3 sm:p-6 lg:p-8 flex flex-col gap-7 ${
          zoomMode === 'fit' ? 'overflow-x-hidden' : 'overflow-x-auto'
        }`}
      >
        {/* ============================================================ */}
        {/* HALAMAN SAMPUL (COVER) — Tanpa Nomor Halaman & Tanpa Footer */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          isCover
          hideFooter
          label="Halaman Sampul (Cover)"
          pageLabel=""
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="flex-1 border-[3px] border-slate-900 p-2 flex flex-col">
            <div className="flex-1 border border-slate-500 px-8 py-8 flex flex-col items-center justify-between text-center">
              {/* Atas: Kop Resmi Daerah & Instansi (tampil sekali) */}
              <div className="flex flex-col items-center space-y-3.5 w-full">
                <div className="flex items-center justify-center">
                  <CoverEmblem
                    variant="kabupaten"
                    logo={adminSettings.logoKabupaten}
                    alt={school.kab ? `Lambang Kabupaten ${school.kab}` : 'Lambang Daerah'}
                    sizeClass="w-[88px] h-[88px]"
                  />
                </div>
                <div className="space-y-1">
                  <p className="font-serif text-[13.5px] font-bold tracking-[0.14em] uppercase text-slate-900">
                    Pemerintah Kabupaten {school.kab || '______________'}
                  </p>
                  <p className="font-serif text-[12px] font-bold tracking-[0.1em] uppercase text-slate-700">
                    {instansi}
                  </p>
                </div>
                <div className="w-full max-w-md pt-1">
                  <div className="border-t-[2.5px] border-slate-900" />
                  <div className="border-t border-slate-700 mt-[2px]" />
                </div>
              </div>

              {/* Tengah: Judul Utama, Tahun Anggaran, dan Logo Sekolah tepat di bawahnya */}
              <div className="flex flex-col items-center space-y-5 w-full max-w-lg py-4">
                <p className="font-serif text-[16px] font-bold tracking-[0.22em] uppercase text-slate-800">
                  Dokumen Laporan
                </p>
                <div className="space-y-3">
                  <h1 className="font-serif text-[27px] font-bold uppercase tracking-wide text-slate-900 leading-[1.24]">
                    Perencanaan Berbasis Data (PBD)
                  </h1>
                  <div className="w-24 h-[2px] bg-slate-900 mx-auto" />
                  <p className="font-serif text-[12.5px] text-slate-700 leading-relaxed">
                    Analisis Rapor Pendidikan, Program Benahi, Rencana Kerja Jangka Menengah
                    (RKJM 2025–2028), Rencana Kerja Jangka Pendek (RKJP), Rencana Kerja Tahunan
                    (RKT), serta Rancangan Anggaran Kegiatan Sekolah (ARKAS)
                  </p>
                </div>

                {/* Tahun Anggaran (tampil sekali) */}
                <div className="pt-1">
                  <div className="inline-block border-y-2 border-slate-900 px-8 py-1.5">
                    <p className="font-serif text-[13px] font-bold tracking-[0.18em] uppercase text-slate-900">
                      Tahun Anggaran {tahun}
                    </p>
                  </div>
                </div>

                {/* Logo Sekolah tepat di bawah Tahun Anggaran */}
                <div className="pt-3 flex flex-col items-center">
                  <CoverEmblem
                    variant="school"
                    logo={school.logo}
                    alt={`Logo ${schoolName}`}
                    sizeClass="w-[108px] h-[108px]"
                  />
                </div>
              </div>

              {/* Bawah: Identitas Penyusun / Satuan Pendidikan (tanpa pengulangan instansi/kab/tahun) */}
              <div className="w-full max-w-md pt-5 border-t border-slate-400 space-y-1.5">
                <p className="font-serif text-[10.5px] font-semibold uppercase tracking-[0.2em] text-slate-600">
                  Disusun Oleh
                </p>
                <h2 className="font-serif text-[19px] font-bold uppercase tracking-wide text-slate-900 leading-snug">
                  {schoolName}
                </h2>
                <p className="font-serif text-[11.8px] text-slate-800">
                  {[
                    `NPSN ${school.npsn || '-'}`,
                    school.akreditasi ? `Akreditasi ${school.akreditasi}` : '',
                    bospConfig?.statusSekolah ? `Status ${bospConfig.statusSekolah}` : '',
                  ]
                    .filter(Boolean)
                    .join('  ·  ')}
                </p>
                {school.alamat && (
                  <p className="font-serif text-[11.2px] text-slate-600 leading-snug">
                    {school.alamat}
                  </p>
                )}
                <p className="font-serif text-[11.2px] text-slate-600 leading-snug">
                  {[
                    kecName !== '-' ? `Kecamatan ${kecName}` : '',
                    kabName !== 'Kabupaten/Kota' ? `Kabupaten ${kabName}` : '',
                    provName !== '-' ? `Provinsi ${provName}` : '',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN ii: KATA PENGANTAR (A4 Portrait)                      */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="Kata Pengantar"
          pageLabel="ii"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-900 flex-1 flex flex-col">
            <h3 className="text-center text-[15px] font-bold tracking-[0.14em] uppercase border-b-2 border-slate-900 pb-2.5 mb-6">
              Kata Pengantar
            </h3>

            <div className="space-y-2.5 text-[11.2px] leading-[1.64] text-justify text-slate-800">
              <p className="indent-8">
                Puji dan syukur senantiasa kami panjatkan ke hadirat Tuhan Yang Maha Esa atas
                limpahan rahmat, taufik, dan hidayah-Nya sehingga Dokumen Laporan Perencanaan
                Berbasis Data (PBD) <strong>{schoolName}</strong> Tahun Anggaran {tahun} ini dapat
                disusun dan diselesaikan dengan baik, tertib, serta tepat waktu. Dokumen ini
                merupakan wujud komitmen satuan pendidikan dalam menghadirkan tata kelola
                perencanaan yang sistematis, terukur, transparan, dan berorientasi penuh pada
                peningkatan mutu layanan pendidikan bagi peserta didik.
              </p>

              <p className="indent-8">
                Transformasi pendidikan nasional menuntut setiap satuan pendidikan untuk tidak lagi
                menyusun program kerja dan anggaran secara rutinitas semata, melainkan berdasarkan
                bukti objektif yang menggambarkan kondisi riil pembelajaran dan lingkungan belajar.
                Oleh karena itu, penyusunan dokumen ini berpijak pada hasil Rapor Pendidikan{' '}
                {laporanRaporMeta?.tahunIni ? `Tahun ${laporanRaporMeta.tahunIni}` : `Tahun ${tahun}`}{' '}
                serta data pendukung lainnya yang relevan, sehingga setiap kebijakan dan kegiatan
                yang ditetapkan benar-benar menjawab kebutuhan prioritas sekolah.
              </p>

              <p className="indent-8">
                Seluruh rangkaian dokumen ini disusun mengikuti alur kerja{' '}
                <strong>Identifikasi, Refleksi, dan Benahi (IRB)</strong> secara terpadu dan
                berkesinambungan. Diawali dengan pemetaan capaian indikator prioritas, analisis
                mendalam terhadap akar masalah utama, penetapan rekomendasi program pembenahan,
                hingga penjabaran operasional ke dalam Rencana Kerja Jangka Menengah (RKJM
                2025–2028), Rencana Kerja Jangka Pendek (RKJP {tahun}), Rencana Kerja Tahunan (RKT{' '}
                {tahun}), serta Rancangan Anggaran Kegiatan Sekolah (ARKAS) yang bersumber dari
                dana Bantuan Operasional Satuan Pendidikan (BOSP).
              </p>

              <p className="indent-8">
                Melalui keterpaduan dokumen perencanaan dan penganggaran ini, diharapkan seluruh
                sumber daya yang dimiliki satuan pendidikan—baik sumber daya manusia, sarana dan
                prasarana, maupun pembiayaan—dapat dialokasikan secara tepat sasaran, efektif,
                efisien, dan akuntabel. Lebih jauh, dokumen ini diharapkan menjadi pedoman kerja
                bersama serta sarana pemantauan dan evaluasi berkala guna memastikan setiap program
                yang dijalankan memberikan dampak nyata terhadap capaian belajar dan karakter
                peserta didik.
              </p>

              <p className="indent-8">
                Penyusunan dokumen ini tentu tidak terlepas dari dukungan, arahan, serta kerja sama
                aktif dari berbagai pihak. Pada kesempatan yang berbahagia ini, kami menyampaikan
                ucapan terima kasih dan penghargaan yang setinggi-tingginya kepada Kepala{' '}
                {instansi} Kabupaten {kabName} beserta jajaran, Pengawas Sekolah selaku pembina,
                Ketua dan Pengurus Komite Sekolah, seluruh Dewan Guru, Tenaga Kependidikan, serta
                orang tua/wali peserta didik dan masyarakat yang telah memberikan sumbangsih pikiran,
                tenaga, dan aspirasi demi kemajuan {schoolName}.
              </p>

              <p className="indent-8">
                Kami menyadari sepenuhnya bahwa dokumen perencanaan ini masih memiliki ruang untuk
                disempurnakan seiring dinamika kebijakan pendidikan dan perkembangan kebutuhan
                peserta didik. Oleh sebab itu, kritik, saran, dan masukan yang bersifat membangun
                dari seluruh pemangku kepentingan sangat kami harapkan demi penyempurnaan
                perencanaan pada periode mendatang. Semoga Dokumen Laporan Perencanaan Berbasis
                Data ini dapat memberikan manfaat sebesar-besarnya bagi peningkatan mutu pendidikan
                di {schoolName}.
              </p>
            </div>

            <div className="pt-10 flex justify-end mt-auto">
              <div className="w-72 text-center text-[12px] leading-snug text-slate-800">
                <p>
                  {school.kab ? `${school.kab}, ` : ''}
                  {tglCetak}
                </p>
                <p className="font-semibold mt-0.5">Kepala Sekolah,</p>
                <div className="h-[72px]" />
                <p className="font-bold text-slate-900">
                  {school.kepsek || '____________________________'}
                </p>
                {school.nipKepsek && (
                  <p className="font-mono text-[11px] text-slate-700 mt-0.5">
                    NIP {school.nipKepsek}
                  </p>
                )}
              </div>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN iii: DAFTAR ISI (A4 Portrait)                         */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="Daftar Isi"
          pageLabel="iii"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-900 space-y-5">
            <h3 className="text-center text-[15px] font-bold tracking-[0.14em] uppercase border-b-2 border-slate-900 pb-2.5">
              Daftar Isi
            </h3>

            <div className="space-y-1.5 text-[11.5px] leading-snug">
              {tocEntries.map((entry) => (
                <div
                  key={`${entry.level}-${entry.label}`}
                  className={`flex items-baseline gap-2 ${
                    entry.level === 0 ? 'pt-1.5 font-bold text-slate-900' : 'pl-6 text-slate-700'
                  }`}
                >
                  <span className="shrink-0">{entry.label}</span>
                  <span className="flex-1 border-b border-dotted border-slate-400 min-w-[18px] translate-y-[-3px]" />
                  <span className="font-mono tabular-nums text-[11px] shrink-0 text-slate-800">
                    {entry.page}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN iv: DAFTAR TABEL (A4 Portrait)                        */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="Daftar Tabel"
          pageLabel="iv"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-900 space-y-6">
            <h3 className="text-center text-[15px] font-bold tracking-[0.14em] uppercase border-b-2 border-slate-900 pb-2.5">
              Daftar Tabel
            </h3>

            <div className="space-y-2.5 text-[11.8px] leading-snug text-slate-800 pt-1">
              {listTables.map(([caption, page]) => (
                <div key={caption} className="flex items-baseline gap-2">
                  <span className="shrink-0">{caption}</span>
                  <span className="flex-1 border-b border-dotted border-slate-400 min-w-[18px] translate-y-[-3px]" />
                  <span className="font-mono tabular-nums text-[11px] shrink-0 text-slate-900">
                    {page}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN v: DAFTAR GAMBAR (A4 Portrait)                        */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="Daftar Gambar"
          pageLabel="v"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-900 space-y-6">
            <h3 className="text-center text-[15px] font-bold tracking-[0.14em] uppercase border-b-2 border-slate-900 pb-2.5">
              Daftar Gambar
            </h3>

            <div className="space-y-2.5 text-[11.8px] leading-snug text-slate-800 pt-1">
              {listFigures.map(([caption, page]) => (
                <div key={caption} className="flex items-baseline gap-2">
                  <span className="shrink-0">{caption}</span>
                  <span className="flex-1 border-b border-dotted border-slate-400 min-w-[18px] translate-y-[-3px]" />
                  <span className="font-mono tabular-nums text-[11px] shrink-0 text-slate-900">
                    {page}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 6: BAB I PENDAHULUAN (A4 Portrait)                    */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB I. Pendahuluan"
          pageLabel="6"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-800 space-y-2.5 text-[11.8px] leading-[1.68] text-justify">
            <ChapterHeading roman="BAB I" title="Pendahuluan" />

            <SubChapterHeading>1.1 Latar Belakang</SubChapterHeading>
            <p className="indent-8">
              Peningkatan mutu pendidikan di tingkat satuan pendidikan memerlukan pendekatan
              perencanaan yang terstruktur, berbasis data akurat, dan berorientasi pada perbaikan
              berkelanjutan. Pemerintah melalui kebijakan Merdeka Belajar menghadirkan platform
              Rapor Pendidikan sebagai cermin komprehensif atas mutu layanan pembelajaran,
              lingkungan sekolah, serta tata kelola satuan pendidikan. Data yang tersaji dalam
              Rapor Pendidikan menjadi pijakan utama bagi <strong>{schoolName}</strong> dalam
              melakukan refleksi diri secara objektif sebelum menetapkan prioritas program dan
              anggaran pada Tahun Anggaran {tahun}.
            </p>
            <p className="indent-8">
              Tanpa perencanaan berbasis bukti, kegiatan sekolah kerap berjalan terpisah dari
              kebutuhan nyata peserta didik sehingga sumber daya tidak memberikan daya ungkit yang
              optimal. Melalui Perencanaan Berbasis Data (PBD), setiap temuan kelemahan pada
              indikator prioritas ditelusuri hingga akar masalahnya, dirumuskan ke dalam kegiatan
              benahi yang relevan, dan diintegrasikan langsung ke dalam dokumen rencana jangka
              menengah maupun tahunan. Dengan demikian, seluruh langkah strategis dan belanja
              operasional yang dilaksanakan di {schoolName} memiliki dasar analisis yang jelas,
              terukur, serta dapat dipertanggungjawabkan kepada seluruh pemangku kepentingan.
            </p>

            <SubChapterHeading>1.2 Dasar Hukum</SubChapterHeading>
            <p className="indent-8">
              Penyusunan Dokumen Laporan Perencanaan Berbasis Data (PBD) {schoolName} Tahun
              Anggaran {tahun} berpedoman pada ketentuan peraturan perundang-undangan yang berlaku,
              antara lain:
            </p>
            <ol className="list-decimal pl-9 space-y-1 text-[11.4px] leading-[1.58]">
              <li>
                Undang-Undang Republik Indonesia Nomor 20 Tahun 2003 tentang Sistem Pendidikan
                Nasional;
              </li>
              <li>
                Peraturan Pemerintah Nomor 57 Tahun 2021 tentang Standar Nasional Pendidikan
                sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 4 Tahun 2022;
              </li>
              <li>
                Peraturan Menteri Pendidikan Dasar dan Menengah mengenai Sistem Evaluasi Pendidikan
                dan pemanfaatan profil/Rapor Pendidikan untuk Perencanaan Berbasis Data;
              </li>
              <li>
                Peraturan Menteri Pendidikan Dasar dan Menengah mengenai Petunjuk Teknis Pengelolaan
                Dana Bantuan Operasional Satuan Pendidikan (BOSP) Tahun Anggaran {tahun};
              </li>
              <li>
                Ketentuan dan kebijakan daerah dari {instansi} Kabupaten {kabName} terkait
                penyusunan RKJM, RKJP, RKT, dan ARKAS satuan pendidikan.
              </li>
            </ol>

            <SubChapterHeading>1.3 Tujuan Penyusunan</SubChapterHeading>
            <p className="indent-8">
              Penyusunan dokumen ini bertujuan untuk menyediakan panduan resmi dan menyeluruh bagi
              kepala sekolah, dewan guru, tenaga kependidikan, serta komite sekolah dalam
              merumuskan kebijakan peningkatan mutu secara tepat sasaran. Secara khusus, laporan ini
              bertujuan memetakan capaian indikator Rapor Pendidikan, mengidentifikasi akar masalah
              yang memengaruhi hasil belajar, menyelaraskan rekomendasi program benahi dengan RKJM
              (2025–2028), RKJP ({tahun}), dan RKT ({tahun}), serta memastikan rencana penganggaran
              ARKAS selaras dengan prioritas pembenahan mutu dan ketentuan penggunaan dana BOSP.
            </p>

            <SubChapterHeading>1.4 Ruang Lingkup dan Sistematika Laporan</SubChapterHeading>
            <p className="indent-8">
              Ruang lingkup dokumen mencakup seluruh siklus perencanaan tahunan dan jangka menengah
              di {schoolName} pada Tahun Anggaran {tahun}. Sistematika laporan disusun dalam
              sembilan bab berurutan: <strong>Bab I</strong> menguraikan pendahuluan dan dasar
              hukum; <strong>Bab II</strong> menyajikan profil dan ringkasan eksekutif satuan
              pendidikan; <strong>Bab III</strong> memuat analisis deskriptif, grafik, dan tabel
              indikator Rapor Pendidikan beserta akar masalahnya; <strong>Bab IV</strong> hingga{' '}
              <strong>Bab VII</strong> secara berurutan memaparkan Program Benahi, RKJM 2025–2028,
              RKJP {tahun}, dan RKT {tahun}; <strong>Bab VIII</strong> menguraikan analisis alokasi
              serta rincian anggaran ARKAS/BOSP; dan <strong>Bab IX</strong> berisi kesimpulan,
              saran tindak lanjut, serta lembar pengesahan resmi.
            </p>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 7: BAB II PROFIL SATUAN PENDIDIKAN (A4 Portrait)      */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB II. Profil & Gambaran Umum Satuan Pendidikan"
          pageLabel="7"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-800 space-y-3 text-[11.8px] leading-[1.68] text-justify">
            <ChapterHeading roman="BAB II" title="Profil dan Gambaran Umum Satuan Pendidikan" />

            <SubChapterHeading>2.1 Gambaran Umum Satuan Pendidikan</SubChapterHeading>
            <p className="indent-8">
              <strong>{schoolName}</strong> merupakan satuan pendidikan dengan Nomor Pokok Sekolah
              Nasional (NPSN) <span className="font-mono">{school.npsn || '-'}</span> yang
              berkedudukan di wilayah Kecamatan {kecName}, Kabupaten {kabName}, Provinsi {provName}
              {school.akreditasi ? `, dengan peringkat akreditasi ${school.akreditasi}` : ''}
              {bospConfig?.statusSekolah ? ` dan berstatus ${bospConfig.statusSekolah}` : ''}.
              Dalam penyelenggaraan kegiatan pendidikan, sekolah berada di bawah pembinaan{' '}
              {instansi} Kabupaten {kabName} serta didukung oleh kemitraan aktif bersama Komite
              Sekolah dan orang tua peserta didik.
            </p>
            <p className="indent-8">
              Pada Tahun Anggaran {tahun}, {schoolName} dipimpin oleh Kepala Sekolah{' '}
              <strong>{school.kepsek || '-'}</strong>
              {school.nipKepsek ? ` (NIP ${school.nipKepsek})` : ''} bersama Ketua Komite Sekolah{' '}
              <strong>{school.komite || '-'}</strong>.
              {bospConfig?.jumlahSiswa
                ? ` Sekolah melayani sebanyak ${bospConfig.jumlahSiswa.toLocaleString('id-ID')} peserta didik yang menjadi fokus utama peningkatan kualitas proses pembelajaran dan layanan dukungan pendidikan.`
                : ' Seluruh warga sekolah berkomitmen menciptakan lingkungan belajar yang aman, inklusif, kolaboratif, dan kondusif bagi tumbuh kembang peserta didik.'}
            </p>

            <SubChapterHeading>2.2 Identitas Lengkap Satuan Pendidikan</SubChapterHeading>
            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center mb-1 print-table-caption">
              Tabel 2.1 Identitas Lengkap Satuan Pendidikan
            </p>
            <div className="border border-slate-400 overflow-hidden font-sans print-table-wrap">
              <table className="w-full table-fixed text-[11px] border-collapse">
                <thead className="bg-slate-100 border-b border-slate-400">
                  <tr>
                    <th className="py-1.5 px-3 text-left font-bold border-r border-slate-300 w-[34%]">
                      Komponen Identitas
                    </th>
                    <th className="py-1.5 px-3 text-left font-bold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {[
                    ['Nama Satuan Pendidikan', schoolName],
                    ['NPSN', school.npsn || '-'],
                    ['Status / Akreditasi', `${bospConfig?.statusSekolah || '-'} / ${school.akreditasi || '-'}`],
                    ['Alamat Lengkap', school.alamat || `Kecamatan ${kecName}, Kabupaten ${kabName}, Provinsi ${provName}`],
                    ['Kecamatan / Kabupaten', `Kecamatan ${kecName}, Kabupaten ${kabName}`],
                    ['Provinsi', provName],
                    ['Email Sekolah', school.email || '-'],
                    ['Kepala Sekolah', `${school.kepsek || '-'}${school.nipKepsek ? ` (NIP ${school.nipKepsek})` : ''}`],
                    ['Ketua Komite Sekolah', school.komite || '-'],
                    ['Pengawas Sekolah', `${school.pengawas || '-'}${school.nipPengawas ? ` (NIP ${school.nipPengawas})` : ''}`],
                    ['Instansi Pembina', instansi],
                    ['Tahun Anggaran Laporan', tahun],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td className="py-1.5 px-3 bg-slate-50 font-semibold text-slate-700 w-[34%] border-r border-slate-300">
                        {k}
                      </td>
                      <td className="py-1.5 px-3 text-slate-900 break-words">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <SubChapterHeading>2.3 Ringkasan Eksekutif Perencanaan Berbasis Data</SubChapterHeading>
            <p className="indent-8">
              Secara garis besar, pemetaan data pada {schoolName} Tahun Anggaran {tahun} mencatat{' '}
              <strong>{stats.indicators.total} indikator prioritas</strong> dengan rata-rata skor{' '}
              <strong>{stats.indicators.avgStr}</strong>. Berdasarkan hasil refleksi terhadap akar
              masalah, telah disusun <strong>{stats.benahi.total} rekomendasi program benahi</strong>
              , yang selanjutnya diintegrasikan ke dalam{' '}
              <strong>{stats.rkjm.total} program RKJM</strong>,{' '}
              <strong>{stats.rkjp.total} item RKJP</strong>, dan{' '}
              <strong>{stats.rkt.total} kegiatan RKT</strong>. Dukungan pembiayaan yang terpetakan
              dalam dokumen ARKAS mencapai{' '}
              <strong className="font-mono">{formatRupiah(totalArkas)}</strong> pada{' '}
              <strong>{stats.arkas.totalRows} rincian belanja</strong>.
            </p>

            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center mb-1 print-table-caption">
              Tabel 2.2 Ringkasan Capaian dan Perencanaan Berbasis Data
            </p>
            <div className="border border-slate-400 overflow-hidden font-sans print-table-wrap">
              <table className="w-full table-fixed text-[10.8px] border-collapse">
                <thead className="bg-slate-100 border-b border-slate-400">
                  <tr>
                    <th className="py-1.5 px-3 text-left font-bold border-r border-slate-300 w-[45%]">
                      Komponen Perencanaan
                    </th>
                    <th className="py-1.5 px-3 text-center font-bold border-r border-slate-300 w-[25%]">
                      Capaian / Volume
                    </th>
                    <th className="py-1.5 px-3 text-left font-bold w-[30%]">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1.5 px-3 border-r border-slate-200">Rata-rata Skor Indikator</td>
                    <td className="py-1.5 px-3 text-center font-mono font-bold border-r border-slate-200">
                      {stats.indicators.avgStr}
                    </td>
                    <td className="py-1.5 px-3 text-slate-600">Dari {stats.indicators.total} indikator</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border-r border-slate-200">Distribusi Kategori Capaian</td>
                    <td className="py-1.5 px-3 text-center font-mono border-r border-slate-200">
                      {stats.indicators.baikCount}B · {stats.indicators.sedangCount}S · {stats.indicators.kurangCount}K
                    </td>
                    <td className="py-1.5 px-3 text-slate-600">Baik / Sedang / Kurang</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border-r border-slate-200">Program Benahi & RKJM</td>
                    <td className="py-1.5 px-3 text-center font-mono border-r border-slate-200">
                      {stats.benahi.total} / {stats.rkjm.total}
                    </td>
                    <td className="py-1.5 px-3 text-slate-600">Periode 2025–2028</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border-r border-slate-200">RKJP & RKT Tahun {tahun}</td>
                    <td className="py-1.5 px-3 text-center font-mono border-r border-slate-200">
                      {stats.rkjp.total} / {stats.rkt.total}
                    </td>
                    <td className="py-1.5 px-3 text-slate-600">
                      {stats.rkt.berbiayaCount} berbiaya, {stats.rkt.nonBiayaCount} tanpa biaya
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border-r border-slate-200 font-semibold">Total Anggaran ARKAS (BOSP)</td>
                    <td className="py-1.5 px-3 text-center font-mono font-bold text-slate-900 border-r border-slate-200">
                      {formatRupiah(totalArkas)}
                    </td>
                    <td className="py-1.5 px-3 text-slate-600">
                      {stats.arkas.totalRows} baris rincian belanja
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 8: BAB III ANALISIS & GRAFIK (A4 Portrait)            */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB III. Analisis Capaian Rapor Pendidikan & Grafik"
          pageLabel="8"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-800 space-y-2.5 text-[11.5px] leading-[1.66] text-justify">
            <ChapterHeading roman="BAB III" title="Analisis Capaian Rapor Pendidikan" />

            <SubChapterHeading>3.1 Deskripsi Umum Capaian Indikator Prioritas</SubChapterHeading>
            {stats.indicators.total > 0 ? (
              <>
                <p className="indent-8">
                  Berdasarkan data Rapor Pendidikan yang dianalisis, terdapat{' '}
                  <strong>{stats.indicators.total} indikator prioritas</strong> yang menjadi ukuran
                  utama mutu layanan pendidikan di {schoolName}. Secara agregat, rata-rata skor
                  capaian indikator berada pada angka <strong>{stats.indicators.avgStr}</strong>.
                  Apabila ditinjau berdasarkan klasifikasi mutu, sebanyak{' '}
                  <strong>
                    {stats.indicators.baikCount} indikator ({stats.indicators.baikPct})
                  </strong>{' '}
                  berada pada kategori <strong>Baik</strong>,{' '}
                  <strong>
                    {stats.indicators.sedangCount} indikator ({stats.indicators.sedangPct})
                  </strong>{' '}
                  berada pada kategori <strong>Sedang</strong>, dan{' '}
                  <strong>
                    {stats.indicators.kurangCount} indikator ({stats.indicators.kurangPct})
                  </strong>{' '}
                  berada pada kategori <strong>Kurang</strong>. Komposisi ini memberikan gambaran
                  jelas mengenai aspek layanan yang perlu dipertahankan sekaligus area yang menuntut
                  intervensi prioritas pada tahun berjalan.
                </p>
                {(stats.indicators.naikCount > 0 ||
                  stats.indicators.turunCount > 0 ||
                  stats.indicators.tetapCount > 0) && (
                  <p className="indent-8">
                    Ditinjau dari dinamika perubahan skor dibandingkan periode sebelumnya, tercatat{' '}
                    <strong>{stats.indicators.naikCount} indikator mengalami peningkatan</strong>,{' '}
                    <strong>{stats.indicators.tetapCount} indikator berada pada posisi tetap</strong>
                    , dan <strong>{stats.indicators.turunCount} indikator mengalami penurunan</strong>.
                    Tren ini menjadi sinyal penting bagi satuan pendidikan untuk memperkuat praktik
                    baik yang mendorong kenaikan capaian, sekaligus meninjau ulang strategi
                    pembelajaran dan pendampingan pada indikator yang stagnan atau menurun.
                  </p>
                )}
              </>
            ) : (
              <p className="indent-8 italic text-slate-600">
                Data indikator Rapor Pendidikan belum tersedia. Setelah berkas Rapor Pendidikan
                diunggah, paragraf analisis deskriptif capaian akan terisi otomatis berdasarkan data
                aktual sekolah.
              </p>
            )}

            <SubChapterHeading>
              3.2 Analisis Kekuatan, Area Prioritas, dan Akar Masalah
            </SubChapterHeading>
            {stats.indicators.total > 0 ? (
              <>
                <p className="indent-8">
                  Aspek yang menunjukkan kinerja paling menonjol sekaligus menjadi kekuatan utama{' '}
                  {schoolName} meliputi <strong>{formatListId(topIndNames)}</strong>. Capaian
                  tersebut mencerminkan adanya praktik baik dalam pengelolaan pembelajaran maupun
                  budaya sekolah yang patut dijaga keberlangsungannya serta dijadikan teladan
                  lintas mata pelajaran.
                </p>
                <p className="indent-8">
                  Di sisi lain, indikator yang memerlukan perhatian utama dan menjadi prioritas
                  pembenahan pada Tahun Anggaran {tahun} adalah{' '}
                  <strong>{formatListId(priorityIndNames)}</strong>. Berdasarkan refleksi bersama
                  antara kepala sekolah, dewan guru, dan komite, akar masalah yang mendasari
                  capaian tersebut umumnya berkaitan dengan kualitas perencanaan pembelajaran,
                  penguatan kompetensi pendidik melalui komunitas belajar, optimalisasi asesmen
                  diagnostik, serta pemanfaatan sumber belajar yang relevan. Profil keseimbangan
                  antar indikator disajikan melalui grafik jaring laba-laba pada Gambar 3.2
                  (halaman 4), sedangkan rincian indikator beserta akar masalah tersaji lengkap pada
                  Tabel 3.1 (halaman 5).
                </p>
              </>
            ) : (
              <p className="indent-8 italic text-slate-600">
                Analisis kekuatan dan area prioritas akan ditampilkan secara otomatis setelah data
                indikator tersedia.
              </p>
            )}

            <SubChapterHeading>3.3 Visualisasi Capaian Indikator Prioritas</SubChapterHeading>
            {indicators.length > 0 ? (
              <div className="print-avoid-break mt-1 space-y-2">
                <div className="border border-slate-300 rounded p-4 font-sans">
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={indicators}
                        margin={{ top: 8, right: 12, left: -14, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="kode" tick={{ fontSize: 10, fill: '#334155' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                        <Bar
                          dataKey="skor"
                          radius={[3, 3, 0, 0]}
                          maxBarSize={38}
                          isAnimationActive={false}
                        >
                          {indicators.map((entry) => (
                            <Cell
                              key={`${entry.kode}-${entry.nama}`}
                              fill={getBarColor(entry.status)}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex items-center justify-center gap-5 pt-2 text-[10px] text-slate-700 border-t border-slate-200 mt-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#16a34a]" />
                      Baik
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#d97706]" />
                      Sedang
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#dc2626]" />
                      Kurang
                    </span>
                  </div>
                </div>
                <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center">
                  Gambar 3.1 Grafik Perbandingan Skor Indikator Prioritas ({schoolName})
                </p>
              </div>
            ) : (
              <div className="border border-dashed border-slate-300 rounded p-8 text-center text-xs text-slate-500 font-sans">
                Grafik capaian akan tampil setelah data Rapor Pendidikan diunggah.
              </div>
            )}
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 9: BAB III (Lanjutan) GRAFIK JARING LABA-LABA (Portrait) */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB III (Lanjutan). Grafik Jaring Laba-Laba (Radar)"
          pageLabel="9"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-800 space-y-3 text-[11.5px] leading-[1.66] text-justify">
            <ChapterHeading
              roman="BAB III (Lanjutan)"
              title="Profil Keseimbangan Capaian Indikator"
            />

            <SubChapterHeading>
              3.4 Profil Keseimbangan Capaian (Grafik Jaring Laba-Laba)
            </SubChapterHeading>
            {radarModel.rows.length >= 3 ? (
              <>
                <p className="indent-8">
                  Selain perbandingan batang antar indikator pada Gambar 3.1, keseimbangan mutu
                  layanan di {schoolName} dapat dibaca secara menyeluruh melalui{' '}
                  <strong>grafik jaring laba-laba (radar chart)</strong> pada Gambar 3.2. Semakin
                  luas dan simetris bidang yang terbentuk, semakin merata mutu layanan pada seluruh
                  indikator prioritas. Sebaliknya, bagian sudut yang menjorok ke dalam menunjukkan
                  aspek yang memerlukan perhatian dan intervensi pembenahan terlebih dahulu.
                </p>
                {radarModel.highest && radarModel.lowest && (
                  <p className="indent-8">
                    Berdasarkan pemetaan tersebut, capaian tertinggi diraih oleh indikator{' '}
                    <strong>
                      {radarModel.highest.nama} ({radarModel.highest.kode})
                    </strong>{' '}
                    dengan skor{' '}
                    <strong className="font-mono">
                      {radarModel.highest.skorAsli}
                      {radarModel.highest.satuan}
                    </strong>
                    , sedangkan capaian terendah berada pada{' '}
                    <strong>
                      {radarModel.lowest.nama} ({radarModel.lowest.kode})
                    </strong>{' '}
                    dengan skor{' '}
                    <strong className="font-mono">
                      {radarModel.lowest.skorAsli}
                      {radarModel.lowest.satuan}
                    </strong>
                    . Selisih (rentang) antara indikator tertinggi dan terendah sebesar{' '}
                    <strong className="font-mono">
                      {radarModel.spread.toLocaleString('id-ID', {
                        minimumFractionDigits: radarModel.spread % 1 === 0 ? 0 : 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      poin
                    </strong>
                    {radarModel.spread <= 15
                      ? ', yang menunjukkan tingkat pemerataan capaian antar indikator relatif seimbang.'
                      : radarModel.spread <= 30
                        ? ', yang menandakan adanya kesenjangan moderat antar aspek sehingga penguatan perlu difokuskan pada indikator yang berada di sisi dalam jaring.'
                        : ', yang mengindikasikan kesenjangan cukup lebar antar indikator dan memerlukan prioritas intervensi terarah agar mutu layanan lebih merata.'}
                    {radarModel.hasPrevScores
                      ? ' Garis putus-putus menampilkan perbandingan skor periode sebelumnya sehingga arah perkembangan setiap indikator dapat diamati secara langsung.'
                      : ''}
                  </p>
                )}

                <div className="print-avoid-break space-y-2">
                  <div className="border border-slate-300 rounded p-4 font-sans">
                    <p className="text-[9.5px] text-slate-500 text-center mb-1">
                      Skala 0–100 · {schoolName} ({tahun})
                    </p>
                    <div className="h-[340px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart
                          cx="50%"
                          cy="50%"
                          outerRadius="72%"
                          data={radarModel.rows}
                        >
                          <PolarGrid stroke="#cbd5e1" />
                          <PolarAngleAxis
                            dataKey="axisLabel"
                            tick={{ fontSize: 10.5, fill: '#1e293b', fontWeight: 600 }}
                          />
                          <PolarRadiusAxis
                            angle={90}
                            domain={[0, 100]}
                            tickCount={6}
                            tick={{ fontSize: 9, fill: '#64748b' }}
                          />
                          {radarModel.hasPrevScores && (
                            <Radar
                              name="Skor Tahun Lalu"
                              dataKey="skorLalu"
                              stroke="#64748b"
                              strokeWidth={1.6}
                              strokeDasharray="4 3"
                              fill="#94a3b8"
                              fillOpacity={0.14}
                              isAnimationActive={false}
                            />
                          )}
                          <Radar
                            name="Skor Tahun Ini"
                            dataKey="skor"
                            stroke="#7322a8"
                            strokeWidth={2.2}
                            fill="#8b2fc9"
                            fillOpacity={0.24}
                            dot={{ r: 3.2, fill: '#7322a8', strokeWidth: 0 }}
                            isAnimationActive={false}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-5 pt-2 text-[10px] text-slate-700 border-t border-slate-200 mt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3.5 h-2 rounded-xs bg-[#8b2fc9]/30 border-2 border-[#7322a8]" />
                        Skor Tahun Ini ({tahun})
                      </span>
                      {radarModel.hasPrevScores && (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3.5 h-0 border-t-2 border-dashed border-[#64748b]" />
                          Skor Tahun Lalu
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center">
                    Gambar 3.2 Grafik Jaring Laba-Laba (Radar) Keseimbangan Capaian Indikator (
                    {schoolName})
                  </p>
                </div>

                {/* Keterangan Sumbu Ringkas */}
                <div className="pt-1 font-sans">
                  <p className="font-serif text-[10.5px] font-bold text-slate-900 text-center mb-1 print-table-caption">
                    Keterangan Sumbu Grafik Jaring Laba-Laba
                  </p>
                  <div className="border border-slate-300 overflow-hidden print-table-wrap">
                    <table className="w-full table-fixed text-[9.5px] border-collapse">
                      <thead className="bg-slate-100 border-b border-slate-300">
                        <tr>
                          <th className="py-1 px-2 text-center font-bold border-r border-slate-200 w-[13%]">
                            Kode
                          </th>
                          <th className="py-1 px-2 text-left font-bold border-r border-slate-200 w-[49%]">
                            Nama Indikator
                          </th>
                          <th className="py-1 px-2 text-right font-bold border-r border-slate-200 w-[12%]">
                            Skor
                          </th>
                          {radarModel.hasPrevScores && (
                            <th className="py-1 px-2 text-right font-bold border-r border-slate-200 w-[13%]">
                              Thn. Lalu
                            </th>
                          )}
                          <th className="py-1 px-2 text-center font-bold w-[13%]">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {radarModel.rows.map((r) => (
                          <tr key={`${r.kode}-${r.nama}`}>
                            <td className="py-1 px-2 text-center font-mono font-semibold text-brand-700 border-r border-slate-200">
                              {r.axisLabel}
                            </td>
                            <td className="py-1 px-2 text-slate-800 border-r border-slate-200 truncate">
                              {r.nama}
                            </td>
                            <td className="py-1 px-2 text-right font-mono tabular-nums font-semibold border-r border-slate-200">
                              {r.skorAsli}
                              {r.satuan}
                            </td>
                            {radarModel.hasPrevScores && (
                              <td className="py-1 px-2 text-right font-mono tabular-nums text-slate-600 border-r border-slate-200">
                                {typeof r.skorLalu === 'number'
                                  ? `${r.skorLalu}${r.satuan}`
                                  : '-'}
                              </td>
                            )}
                            <td className="py-1 px-2 text-center font-semibold">{r.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="border border-dashed border-slate-300 rounded p-8 text-center text-xs text-slate-500 font-sans">
                Grafik jaring laba-laba memerlukan minimal 3 indikator Rapor Pendidikan. Setelah
                data diunggah, visualisasi keseimbangan capaian akan tampil otomatis.
              </div>
            )}
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 10: BAB III (Lanjutan) TABEL INDIKATOR (A4 Landscape) */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="landscape"
          label="BAB III (Lanjutan). Tabel Indikator & Akar Masalah"
          pageLabel="10"
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-2.5">
            <LandscapeChapterHeader
              bab="BAB III (Lanjutan) · Subbab 3.5"
              title="Rincian Tabel Indikator Rapor Pendidikan dan Akar Masalah"
              subtitle={`${orderedIndicators.length} Indikator`}
            />
            <p className="font-serif text-[10.8px] leading-relaxed text-justify text-slate-700">
              Tabel 3.1 berikut menyajikan secara menyeluruh daftar indikator prioritas hasil Rapor
              Pendidikan {schoolName} Tahun {tahun} lengkap dengan definisi operasional, perolehan
              skor, status kategori mutu, serta rumusan akar masalah yang teridentifikasi sebagai
              dasar penyusunan program pembenahan pada Bab IV.
            </p>
            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center pt-1 print-table-caption">
              Tabel 3.1 Rincian Indikator Rapor Pendidikan dan Akar Masalah
            </p>
            <div className="border border-slate-300 rounded-md overflow-hidden print-table-wrap">
              <table className="w-full table-fixed text-[10px] leading-snug border-collapse">
                <thead className="bg-slate-100 border-b border-slate-300">
                  <tr>
                    <th className="w-[8%] p-1.5 font-semibold text-center border-r border-slate-200">
                      Kode
                    </th>
                    <th className="w-[19%] p-1.5 font-semibold text-center border-r border-slate-200">
                      Indikator Prioritas
                    </th>
                    <th className="w-[28%] p-1.5 font-semibold text-center border-r border-slate-200">
                      Definisi
                    </th>
                    <th className="w-[8%] p-1.5 font-semibold text-center border-r border-slate-200">
                      Skor
                    </th>
                    <th className="w-[10%] p-1.5 font-semibold text-center border-r border-slate-200">
                      Status
                    </th>
                    <th className="w-[27%] p-1.5 font-semibold text-center">
                      Akar Masalah Teridentifikasi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {orderedIndicators.length ? (
                    orderedIndicators.map((i) => {
                      const ref = findKamusIndikator(i.kode);
                      const codeInfo = parseIndicatorCode(i.kode);
                      const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                      return (
                        <tr key={`${i.kode}-${i.nama}`} className="align-top">
                          <td className="p-1.5 font-mono font-semibold text-brand-700 border-r border-slate-100">
                            <div
                              className={
                                indentDepth > 0
                                  ? 'pl-1.5 border-l-2 border-brand-200 flex items-start gap-1'
                                  : ''
                              }
                            >
                              {indentDepth > 0 && <span className="shrink-0">↳</span>}
                              <span className="break-words">{i.kode}</span>
                            </div>
                          </td>
                          <td className="p-1.5 font-semibold border-r border-slate-100">
                            <FormattedCellText
                              text={i.nama}
                              align="justify"
                              indentDepth={indentDepth}
                              className="text-[10px] font-semibold text-slate-900"
                            />
                          </td>
                          <td className="p-1.5 text-slate-600 text-justify break-words border-r border-slate-100">
                            {ref ? ref.deskripsi : 'Keterangan tidak tersedia di kamus lokal.'}
                          </td>
                          <td className="p-1.5 text-right font-mono tabular-nums font-semibold border-r border-slate-100">
                            {i.skor}
                            {i.satuan}
                          </td>
                          <td className="p-1.5 text-center border-r border-slate-100">{i.status}</td>
                          <td className="p-1.5 text-slate-600">
                            <FormattedCellText
                              text={i.akar}
                              placeholder="-"
                              align="justify"
                              className="text-[10px] text-slate-600"
                            />
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-400">
                        Belum ada data Rapor Pendidikan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 6+: BAB IV PROGRAM BENAHI (A4 Landscape Multi-Halaman)*/}
        {/* ============================================================ */}
        {benahiPages.map((pageRows, pageIdx) => {
          const currentPageNum = benahiStartPage + pageIdx;
          const isFirstBenahiPage = pageIdx === 0;
          const isLastBenahiPage = pageIdx === benahiPageCount - 1;
          return (
            <ScaledPrintPage
              key={`benahi-page-${pageIdx}`}
              orientation="landscape"
              label={
                isFirstBenahiPage
                  ? 'BAB IV. Rekomendasi Program Benahi'
                  : `BAB IV (Lanjutan). Rekomendasi Program Benahi (${pageIdx + 1}/${benahiPageCount})`
              }
              pageLabel={String(currentPageNum)}
              schoolName={schoolName}
              availableWidth={availableWidth}
              zoomMode={zoomMode}
            >
              <div className="space-y-2.5">
                <LandscapeChapterHeader
                  bab={isFirstBenahiPage ? 'BAB IV' : 'BAB IV (Lanjutan)'}
                  title="Rekomendasi Program Benahi"
                  subtitle={
                    benahiPageCount > 1
                      ? `${orderedBenahi.length} Program Benahi · Bagian ${pageIdx + 1} dari ${benahiPageCount}`
                      : `${orderedBenahi.length} Program Benahi`
                  }
                />
                {isFirstBenahiPage && (
                  <div className="font-serif text-[10px] leading-[1.52] text-justify text-slate-700 space-y-1.5">
                    <p className="indent-7">
                      Menindaklanjuti hasil identifikasi capaian dan refleksi akar masalah pada Bab
                      III, <strong>{schoolName}</strong> merumuskan sebanyak{' '}
                      <strong>{stats.benahi.total} rekomendasi program benahi</strong> yang
                      diarahkan secara langsung untuk memperbaiki indikator prioritas Rapor
                      Pendidikan. Seluruh program disusun dengan memadukan akar masalah utama,
                      kegiatan benahi strategis, serta inspirasi kegiatan terpilih yang selaras
                      dengan Standar Nasional Pendidikan (SNP)
                      {stats.benahi.snpCoverageCount > 0
                        ? ` (${stats.benahi.snpCoverageCount} standar: ${formatListId(stats.benahi.snpCoverageNames)}).`
                        : '.'}
                    </p>
                    <p className="indent-7">
                      Berdasarkan tingkat urgensi pembenahan, terdapat{' '}
                      <strong>
                        {stats.benahi.tinggiCount} program ({stats.benahi.tinggiPct})
                      </strong>{' '}
                      berprioritas Tinggi,{' '}
                      <strong>
                        {stats.benahi.sedangCount} program ({stats.benahi.sedangPct})
                      </strong>{' '}
                      berprioritas Sedang, dan{' '}
                      <strong>
                        {stats.benahi.rendahCount} program ({stats.benahi.rendahPct})
                      </strong>{' '}
                      berprioritas Rendah. Ditinjau dari progres pelaksanaan, tercatat{' '}
                      <strong>{stats.benahi.direncanakanCount} program</strong> berstatus
                      Direncanakan, <strong>{stats.benahi.berjalanCount} program</strong> berstatus
                      Berjalan, dan <strong>{stats.benahi.selesaiCount} program</strong> berstatus
                      Selesai. Matriks lengkap pada Tabel 4.1
                      {benahiPageCount > 1
                        ? ` (halaman ${benahiStartPage}–${benahiEndPage})`
                        : ''}{' '}
                      menjadi dasar penyusunan peta jalan jangka menengah pada Bab V (RKJM).
                    </p>
                  </div>
                )}
                <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center pt-1 print-table-caption">
                  {isFirstBenahiPage
                    ? 'Tabel 4.1 Rekomendasi Program Benahi'
                    : 'Tabel 4.1 Rekomendasi Program Benahi (Lanjutan)'}
                </p>
                <div className="border border-slate-300 rounded-md overflow-hidden print-table-wrap">
                  <table className="w-full table-fixed text-[9.5px] leading-snug border-collapse">
                    <thead className="bg-slate-100 border-b border-slate-300">
                      <tr>
                        <th className="w-[4%] p-1.5 text-center border-r border-slate-200">No</th>
                        <th className="w-[14%] p-1.5 text-center border-r border-slate-200">
                          Identifikasi
                        </th>
                        <th className="w-[18%] p-1.5 text-center border-r border-slate-200">
                          Akar Masalah
                        </th>
                        <th className="w-[18%] p-1.5 text-center border-r border-slate-200">
                          Kegiatan Benahi
                        </th>
                        <th className="w-[28%] p-1.5 text-center border-r border-slate-200">
                          Inspirasi Kegiatan Terpilih
                        </th>
                        <th className="w-[9%] p-1.5 text-center border-r border-slate-200">
                          Prioritas
                        </th>
                        <th className="w-[9%] p-1.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {pageRows.length ? (
                        pageRows.map(({ item: b, rowNumber, indentDepth, chosen, stdInfo, matchedInd }) => (
                          <tr key={b.id} className="align-top">
                            <td className="p-1.5 text-center font-mono border-r border-slate-100">
                              {rowNumber}
                            </td>
                            <td className="p-1.5 font-medium border-r border-slate-100 space-y-0.5">
                              <FormattedCellText
                                text={b.indikator}
                                align="justify"
                                indentDepth={indentDepth}
                                className="text-[9.5px] font-semibold text-brand-700"
                              />
                              {matchedInd && (
                                <div className="font-mono text-[8.5px] text-slate-500">
                                  Skor {matchedInd.skor}
                                  {matchedInd.satuan} · {matchedInd.status}
                                </div>
                              )}
                            </td>
                            <td className="p-1.5 border-r border-slate-100">
                              <FormattedCellText
                                text={b.akar}
                                placeholder="-"
                                align="justify"
                                className="text-[9.5px] text-slate-600"
                              />
                            </td>
                            <td className="p-1.5 border-r border-slate-100">
                              <FormattedCellText
                                text={b.program}
                                align="justify"
                                className="text-[9.5px] text-slate-800"
                              />
                            </td>
                            <td className="p-1.5 text-slate-600 border-r border-slate-100 space-y-1">
                              <FormattedCellText
                                text={chosen}
                                placeholder="-"
                                align="justify"
                                className="text-[9.5px] text-slate-600"
                              />
                              {stdInfo && (
                                <div className="text-[8.5px] font-semibold text-brand-700">
                                  SNP {stdInfo.kode} — Standar {stdInfo.singkat}
                                </div>
                              )}
                            </td>
                            <td
                              className={`p-1.5 text-center font-bold border-r border-slate-100 ${
                                String(b.prioritas || '').toLowerCase() === 'tinggi'
                                  ? 'bg-red-50 text-red-700'
                                  : String(b.prioritas || '').toLowerCase() === 'sedang'
                                    ? 'bg-orange-50 text-orange-700'
                                    : String(b.prioritas || '').toLowerCase() === 'rendah'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'text-slate-600'
                              }`}
                            >
                              {b.prioritas}
                            </td>
                            <td className="p-1.5 text-center">{b.status}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="p-6 text-center text-slate-400">
                            Belum ada data Program Benahi.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {!isLastBenahiPage && (
                  <p className="font-serif text-[9.5px] italic text-right text-slate-500 pt-0.5">
                    (Bersambung ke halaman {currentPageNum + 1})
                  </p>
                )}
              </div>
            </ScaledPrintPage>
          );
        })}

        {/* ============================================================ */}
        {/* HALAMAN 7: BAB V RKJM (A4 Landscape)                          */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="landscape"
          label="BAB V. Rencana Kerja Jangka Menengah (RKJM 2025–2028)"
          pageLabel={rkjmPage}
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-2.5">
            <LandscapeChapterHeader
              bab="BAB V"
              title="Rencana Kerja Jangka Menengah (RKJM 2025–2028)"
              subtitle={`${orderedRkjm.length} Program Strategis`}
            />
            <div className="font-serif text-[10px] leading-[1.52] text-justify text-slate-700 space-y-1.5">
              <p className="indent-7">
                Rencana Kerja Jangka Menengah (RKJM) periode 2025–2028 merupakan penjabaran peta
                jalan empat tahunan dari seluruh program benahi yang telah ditetapkan pada Bab IV.
                Dokumen ini disusun secara bertahap dan realistis agar peningkatan mutu pembelajaran
                dan tata kelola di <strong>{schoolName}</strong> dapat berjalan berkesinambungan
                sesuai ketersediaan sumber daya manusia, sarana prasarana, serta kapasitas
                pembiayaan satuan pendidikan.
              </p>
              <p className="indent-7">
                Dari <strong>{stats.rkjm.total} program strategis</strong> yang direncanakan,
                sebanyak <strong>{stats.rkjm.count25} program</strong> dijadwalkan pada tahun 2025
                (rata-rata target <strong>{stats.rkjm.avgTarget25}</strong>),{' '}
                <strong>{stats.rkjm.count26} program</strong> pada tahun 2026 (rata-rata target{' '}
                <strong>{stats.rkjm.avgTarget26}</strong>),{' '}
                <strong>{stats.rkjm.count27} program</strong> pada tahun 2027 (rata-rata target{' '}
                <strong>{stats.rkjm.avgTarget27}</strong>), dan{' '}
                <strong>{stats.rkjm.count28} program</strong> pada tahun 2028 (rata-rata target{' '}
                <strong>{stats.rkjm.avgTarget28}</strong>). Kolom Penjelasan Implementasi merinci
                langkah operasional sekaligus membedakan kegiatan non-biaya dan kegiatan berbiaya,
                sedangkan kolom Target (%) menjadi tolok ukur ketercapaian tahunan yang selanjutnya
                diturunkan ke dalam RKJP pada Bab VI.
              </p>
            </div>
            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center pt-1 print-table-caption">
              Tabel 5.1 Rencana Kerja Jangka Menengah (RKJM 2025–2028)
            </p>
            <div className="border border-slate-300 rounded-md overflow-hidden print-table-wrap">
              <table className="w-full table-fixed text-[9px] leading-snug border-collapse">
                <thead className="bg-slate-100 border-b border-slate-300">
                  <tr>
                    <th className="w-[3.5%] p-1.5 text-center border-r border-slate-200">No</th>
                    <th className="w-[13.5%] p-1.5 text-center border-r border-slate-200">
                      Identifikasi
                    </th>
                    <th className="w-[17%] p-1.5 text-center border-r border-slate-200">
                      Akar Masalah
                    </th>
                    <th className="w-[18%] p-1.5 text-center border-r border-slate-200">
                      Kegiatan Benahi
                    </th>
                    <th className="w-[26%] p-1.5 text-center border-r border-slate-200">
                      Penjelasan Implementasi
                    </th>
                    <th className="w-[5.5%] p-1 text-center border-r border-slate-200">
                      <span className="block font-mono">2025</span>
                      <span className="block text-[7.5px] font-normal text-slate-500">Target%</span>
                    </th>
                    <th className="w-[5.5%] p-1 text-center border-r border-slate-200">
                      <span className="block font-mono">2026</span>
                      <span className="block text-[7.5px] font-normal text-slate-500">Target%</span>
                    </th>
                    <th className="w-[5.5%] p-1 text-center border-r border-slate-200">
                      <span className="block font-mono">2027</span>
                      <span className="block text-[7.5px] font-normal text-slate-500">Target%</span>
                    </th>
                    <th className="w-[5.5%] p-1 text-center">
                      <span className="block font-mono">2028</span>
                      <span className="block text-[7.5px] font-normal text-slate-500">Target%</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {orderedRkjm.length ? (
                    orderedRkjm.map((r, i) => {
                      const codeInfo = parseIndicatorCode(r.identifikasi);
                      const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                      const steps = splitPenjelasanSteps(r.penjelasan);
                      return (
                        <tr key={r.id} className="align-top">
                          <td className="p-1.5 text-center font-mono border-r border-slate-100">
                            {i + 1}
                          </td>
                          <td className="p-1.5 font-medium border-r border-slate-100">
                            <FormattedCellText
                              text={r.identifikasi}
                              align="justify"
                              indentDepth={indentDepth}
                              className="text-[9px] font-semibold text-brand-700"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-100">
                            <FormattedCellText
                              text={r.akar}
                              placeholder="-"
                              align="justify"
                              className="text-[9px] text-slate-600"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-100">
                            <FormattedCellText
                              text={stripBiayaTag(r.kegiatan)}
                              align="justify"
                              className="text-[9px] text-slate-800"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-100">
                            {steps.length === 0 ? (
                              <span className="text-slate-400 italic">-</span>
                            ) : (
                              <div className="space-y-1">
                                {steps.map((step) => (
                                  <div
                                    key={`${step.num}-${step.text.slice(0, 12)}`}
                                    className="flex items-start gap-1"
                                  >
                                    <span className="shrink-0 w-3.5 text-right font-mono font-semibold text-brand-700 tabular-nums">
                                      {step.num}.
                                    </span>
                                    <div className="flex-1 min-w-0 space-y-0.5">
                                      <p className="text-slate-700 text-justify break-words">
                                        {step.text}
                                      </p>
                                      {step.budgetBadges.map((badge, bIdx) => (
                                        <div
                                          key={bIdx}
                                          className={`px-1.5 py-0.5 rounded-r border-l-2 font-mono text-[8px] leading-tight break-words ${
                                            badge.isZero
                                              ? 'border-emerald-500 bg-emerald-50/80 text-emerald-800 font-medium'
                                              : 'border-amber-500 bg-amber-50 text-amber-800 font-semibold'
                                          }`}
                                        >
                                          {badge.label}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="p-1.5 text-center font-mono tabular-nums border-r border-slate-100">
                            {r.y25 ? `${r.p25}%` : '-'}
                          </td>
                          <td className="p-1.5 text-center font-mono tabular-nums border-r border-slate-100">
                            {r.y26 ? `${r.p26}%` : '-'}
                          </td>
                          <td className="p-1.5 text-center font-mono tabular-nums border-r border-slate-100">
                            {r.y27 ? `${r.p27}%` : '-'}
                          </td>
                          <td className="p-1.5 text-center font-mono tabular-nums">
                            {r.y28 ? `${r.p28}%` : '-'}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-400">
                        Belum ada data RKJM.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 8: BAB VI RKJP (A4 Landscape)                         */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="landscape"
          label={`BAB VI. Rencana Kerja Jangka Pendek (RKJP ${tahun})`}
          pageLabel={rkjpPage}
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-2.5">
            <LandscapeChapterHeader
              bab="BAB VI"
              title={`Rencana Kerja Jangka Pendek (RKJP ${tahun})`}
              subtitle={`${orderedRkjp.length} Kegiatan Prioritas`}
            />
            <div className="font-serif text-[10px] leading-[1.52] text-justify text-slate-700 space-y-1.5">
              <p className="indent-7">
                Rencana Kerja Jangka Pendek (RKJP) Tahun {tahun} merupakan penajaman prioritas
                tahunan dari RKJM 2025–2028 ke dalam daftar kegiatan konkret yang siap dilaksanakan
                selama satu tahun pelajaran. Penyusunan RKJP bertujuan memastikan keterkaitan yang
                utuh antara indikator prioritas, akar masalah, kegiatan benahi, serta rincian
                implementasi di tingkat sekolah sebelum dituangkan ke dalam rencana operasional dan
                penganggaran.
              </p>
              <p className="indent-7">
                Dari total <strong>{stats.rkjp.total} kegiatan prioritas</strong>, tercatat{' '}
                <strong>
                  {stats.rkjp.berbiayaCount} kegiatan ({stats.rkjp.berbiayaPct})
                </strong>{' '}
                berkategori <strong>Berbiaya</strong> karena memerlukan dukungan pengadaan barang,
                jasa, atau fasilitas pembelajaran yang akan dipetakan ke kode ARKAS, sedangkan{' '}
                <strong>
                  {stats.rkjp.nonBiayaCount} kegiatan ({stats.rkjp.nonBiayaPct})
                </strong>{' '}
                berkategori <strong>Tidak Berbiaya</strong> karena dapat dijalankan melalui
                penguatan komunitas belajar internal, supervisi, refleksi guru, dan kolaborasi warga
                sekolah tanpa tambahan anggaran. Rincian pada Tabel 6.1 menjadi acuan langsung bagi
                penyusunan RKT pada Bab VII.
              </p>
            </div>
            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center pt-1 print-table-caption">
              Tabel 6.1 Rencana Kerja Jangka Pendek (RKJP {tahun})
            </p>
            <div className="border border-slate-300 rounded-md overflow-hidden print-table-wrap">
              <table className="w-full table-fixed text-[10px] leading-snug border-collapse">
                <thead className="bg-slate-100 border-b border-slate-300">
                  <tr>
                    <th className="w-[4%] p-1.5 text-center border-r border-slate-200">No</th>
                    <th className="w-[16%] p-1.5 text-center border-r border-slate-200">
                      Identifikasi
                    </th>
                    <th className="w-[21%] p-1.5 text-center border-r border-slate-200">
                      Akar Masalah
                    </th>
                    <th className="w-[20%] p-1.5 text-center border-r border-slate-200">
                      Kegiatan Benahi
                    </th>
                    <th className="w-[28%] p-1.5 text-center border-r border-slate-200">
                      Penjelasan Implementasi Kegiatan
                    </th>
                    <th className="w-[11%] p-1.5 text-center">Biaya?</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {orderedRkjp.length ? (
                    orderedRkjp.map((r, i) => {
                      const codeInfo = parseIndicatorCode(r.identifikasi);
                      const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                      return (
                        <tr key={r.id} className="align-top">
                          <td className="p-1.5 text-center font-mono border-r border-slate-100">
                            {i + 1}
                          </td>
                          <td className="p-1.5 font-medium border-r border-slate-100">
                            <FormattedCellText
                              text={r.identifikasi}
                              align="justify"
                              indentDepth={indentDepth}
                              className="text-[10px] font-semibold text-brand-700"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-100">
                            <FormattedCellText
                              text={r.akar}
                              align="justify"
                              className="text-[10px] text-slate-600"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-100">
                            <FormattedCellText
                              text={stripBiayaTag(r.kegiatan)}
                              align="justify"
                              className="text-[10px] text-slate-800"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-100">
                            <FormattedCellText
                              text={r.penjelasan}
                              align="justify"
                              className="text-[10px] text-slate-600"
                            />
                          </td>
                          <td className="p-1.5 text-center font-semibold">{r.biaya}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-400">
                        Belum ada data RKJP.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 9: BAB VII RKT (A4 Landscape)                         */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="landscape"
          label={`BAB VII. Rencana Kerja Tahunan (RKT ${tahun})`}
          pageLabel={rktPage}
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-2.5">
            <LandscapeChapterHeader
              bab="BAB VII"
              title={`Rencana Kerja Tahunan (RKT ${tahun})`}
              subtitle={`${orderedRkt.length} Kegiatan Operasional`}
            />
            <div className="font-serif text-[10px] leading-[1.52] text-justify text-slate-700 space-y-1.5">
              <p className="indent-7">
                Rencana Kerja Tahunan (RKT) Tahun Anggaran {tahun} merupakan dokumen operasional
                resmi berformat 14 kolom yang mengintegrasikan data Rapor Pendidikan (kode, nama
                indikator, skor, capaian, dan perubahan dari tahun sebelumnya), akar masalah, sumber
                data pendukung lain
                {stats.rkt.sumberDataNames.length > 0
                  ? ` seperti ${formatListId(stats.rkt.sumberDataNames)}`
                  : ''}
                , kegiatan benahi, penjelasan implementasi, kebutuhan biaya, hingga pemetaan Standar
                Nasional Pendidikan (SNP) dan kode kegiatan ARKAS.
              </p>
              <p className="indent-7">
                Secara keseluruhan, RKT {tahun} memuat <strong>{stats.rkt.total} kegiatan</strong>{' '}
                operasional yang terdiri atas{' '}
                <strong>
                  {stats.rkt.berbiayaCount} kegiatan berbiaya ({stats.rkt.berbiayaPct})
                </strong>{' '}
                yang dipetakan ke dalam <strong>{stats.rkt.uniqueArkasCodes} kode kegiatan</strong>{' '}
                ARKAS dan{' '}
                <strong>
                  {stats.rkt.nonBiayaCount} kegiatan Non-ARKAS ({stats.rkt.nonBiayaPct})
                </strong>{' '}
                yang dilaksanakan secara mandiri tanpa biaya.
                {stats.rkt.snpCoverageCount > 0
                  ? ` Seluruh kegiatan tersebut mencakup ${stats.rkt.snpCoverageCount} Standar Nasional Pendidikan, yakni ${formatListId(stats.rkt.snpCoverageNames)}.`
                  : ''}{' '}
                Seluruh kegiatan berbiaya pada Tabel 7.1 selanjutnya dirinci menjadi rencana
                belanja anggaran pada Bab VIII (ARKAS/BOSP).
              </p>
            </div>
            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center pt-1 print-table-caption">
              Tabel 7.1 Rencana Kerja Tahunan (RKT {tahun})
            </p>
            <div className="border border-slate-300 rounded-md overflow-hidden print-table-wrap">
              <table className="w-full table-fixed text-[7.5px] leading-snug border-collapse">
                <colgroup>
                  <col className="w-[2.3%]" />
                  <col className="w-[3.5%]" />
                  <col className="w-[18.5%]" />
                  <col className="w-[4.2%]" />
                  <col className="w-[4.3%]" />
                  <col className="w-[4.5%]" />
                  <col className="w-[11%]" />
                  <col className="w-[5.5%]" />
                  <col className="w-[12%]" />
                  <col className="w-[13%]" />
                  <col className="w-[3.7%]" />
                  <col className="w-[5%]" />
                  <col className="w-[5.2%]" />
                  <col className="w-[7.3%]" />
                </colgroup>
                <thead className="bg-slate-100 border-b border-slate-300">
                  <tr>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      No
                    </th>
                    <th
                      colSpan={5}
                      className="p-1 text-center font-bold border-r border-b border-slate-300"
                    >
                      Identifikasi (Prioritas Perbaikan Layanan)
                    </th>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      Akar Masalah
                    </th>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      Sumber Data Lain
                    </th>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      Kegiatan Benahi
                    </th>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      Penjelasan Implementasi
                    </th>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      Biaya?
                    </th>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      Nama SNP
                    </th>
                    <th
                      rowSpan={2}
                      className="p-1 text-center font-bold border-r border-slate-300"
                    >
                      Kode ARKAS
                    </th>
                    <th rowSpan={2} className="p-1 text-center font-bold">
                      Kegiatan ARKAS / Non ARKAS
                    </th>
                  </tr>
                  <tr className="bg-slate-200/70">
                    <th className="p-1 text-center font-semibold border-r border-slate-300">
                      Kode
                    </th>
                    <th className="p-1 text-center font-semibold border-r border-slate-300">
                      Nama Indikator
                    </th>
                    <th className="p-1 text-center font-semibold border-r border-slate-300">
                      Skor {tahun}
                    </th>
                    <th className="p-1 text-center font-semibold border-r border-slate-300">
                      Capaian
                    </th>
                    <th className="p-1 text-center font-semibold border-r border-slate-300">
                      Perubahan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {orderedRkt.length ? (
                    orderedRkt.map((r, i) => (
                      <tr key={r.id} className="align-top">
                        <td className="p-1 text-center font-mono border-r border-slate-200">
                          {i + 1}
                        </td>
                        <td className="p-1 text-center font-mono font-semibold text-brand-700 break-words border-r border-slate-200">
                          {r.kodeIndikator || '-'}
                        </td>
                        <td className="p-1 font-medium border-r border-slate-200">
                          <FormattedCellText
                            text={r.namaIndikator || r.identifikasi}
                            align="justify"
                            className="text-[7.5px] leading-snug font-medium text-slate-900"
                          />
                        </td>
                        <td className="p-1 text-center font-mono tabular-nums border-r border-slate-200">
                          {r.skorCapaian || '-'}
                        </td>
                        <td className="p-1 text-center border-r border-slate-200">
                          {r.capaian || '-'}
                        </td>
                        <td className="p-1 text-center font-mono tabular-nums border-r border-slate-200">
                          {r.perubahanSkor || '-'}
                        </td>
                        <td className="p-1 border-r border-slate-200">
                          <FormattedCellText
                            text={r.akar}
                            placeholder="-"
                            align="justify"
                            className="text-[7.5px] leading-snug text-slate-700"
                          />
                        </td>
                        <td className="p-1 text-justify break-words border-r border-slate-200">
                          {(r.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA').trim() || '-'}
                        </td>
                        <td className="p-1 text-justify break-words border-r border-slate-200">
                          {stripBiayaTag(r.kegiatan)}
                        </td>
                        <td className="p-1 text-justify break-words border-r border-slate-200">
                          {r.penjelasan || '-'}
                        </td>
                        <td className="p-1 text-center font-semibold border-r border-slate-200">
                          {r.biaya}
                        </td>
                        <td className="p-1 text-center border-r border-slate-200">
                          {r.namaSnp || '-'}
                        </td>
                        <td className="p-1 text-center font-mono break-all border-r border-slate-200">
                          {r.biaya === 'Ya' ? r.kodeArkas || '-' : '-'}
                        </td>
                        <td className="p-1 text-justify break-words whitespace-pre-line">
                          {r.biaya === 'Ya' ? r.kegiatanArkas || 'Kegiatan ARKAS' : 'Non ARKAS'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={14} className="p-6 text-center text-slate-400">
                        Belum ada data RKT.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 10: BAB VIII ANALISIS ANGGARAN ARKAS (A4 Portrait)    */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB VIII. Analisis Anggaran ARKAS / BOSP"
          pageLabel={arkasPage}
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-800 space-y-3 text-[11.5px] leading-[1.66] text-justify">
            <ChapterHeading
              roman="BAB VIII"
              title="Rancangan Anggaran Kegiatan Sekolah (ARKAS)"
            />

            <SubChapterHeading>8.1 Analisis Deskriptif Alokasi Anggaran BOSP</SubChapterHeading>
            {stats.arkas.totalRows > 0 ? (
              <>
                <p className="indent-8">
                  Total rancangan anggaran kegiatan sekolah yang terhimpun dalam ARKAS Tahun
                  Anggaran {tahun} pada {schoolName} mencapai{' '}
                  <strong className="font-mono">{formatRupiah(totalArkas)}</strong> yang tersebar
                  dalam <strong>{stats.arkas.totalRows} baris rincian belanja</strong>.
                  {stats.arkas.paguTotal > 0 ? (
                    <>
                      {' '}
                      Dibandingkan dengan pagu indikatif BOSP sebesar{' '}
                      <strong className="font-mono">
                        {formatRupiah(stats.arkas.paguTotal)}
                      </strong>
                      , tingkat perencanaan serapan berada pada{' '}
                      <strong>{stats.arkas.serapanPct}</strong>
                      {stats.arkas.selisihPagu >= 0 ? (
                        <>
                          {' '}
                          dengan sisa ruang anggaran sebesar{' '}
                          <span className="font-mono">
                            {formatRupiah(stats.arkas.selisihPagu)}
                          </span>
                          .
                        </>
                      ) : (
                        <>
                          {' '}
                          dengan selisih melampaui pagu sebesar{' '}
                          <span className="font-mono">
                            {formatRupiah(Math.abs(stats.arkas.selisihPagu))}
                          </span>{' '}
                          yang perlu disesuaikan kembali.
                        </>
                      )}
                    </>
                  ) : (
                    ' Seluruh belanja disusun berdasarkan keterkaitan langsung dengan kegiatan berbiaya pada RKT serta mengacu pada kode rekening dan referensi barang/jasa yang berlaku.'
                  )}
                </p>
                <p className="indent-8">
                  Dilihat dari struktur jenis belanjanya, alokasi terbesar berada pada{' '}
                  <strong>{stats.arkas.dominantJenis}</strong>. Secara rinci, Belanja Jasa
                  menyerap{' '}
                  <span className="font-mono font-semibold">
                    {formatRupiah(stats.arkas.byJenis[0].total)}
                  </span>{' '}
                  ({stats.arkas.byJenis[0].pctStr}), Belanja Modal sebesar{' '}
                  <span className="font-mono font-semibold">
                    {formatRupiah(stats.arkas.byJenis[1].total)}
                  </span>{' '}
                  ({stats.arkas.byJenis[1].pctStr}), serta Belanja Pegawai sebesar{' '}
                  <span className="font-mono font-semibold">
                    {formatRupiah(stats.arkas.byJenis[2].total)}
                  </span>{' '}
                  ({stats.arkas.byJenis[2].pctStr}).
                  {topStandarNames.length > 0 && (
                    <>
                      {' '}
                      Sementara itu, berdasarkan pengelompokan Standar Nasional Pendidikan (SNP),
                      proporsi alokasi anggaran terbesar diarahkan pada{' '}
                      <strong>{formatListId(topStandarNames)}</strong>.
                    </>
                  )}
                </p>
              </>
            ) : (
              <p className="indent-8 italic text-slate-600">
                Belum terdapat rincian anggaran pada modul ARKAS. Setelah kegiatan berbiaya
                dimasukkan ke ARKAS, analisis proporsi anggaran dan tabel rekapitulasi akan tampil
                secara otomatis.
              </p>
            )}

            <SubChapterHeading>
              8.2 Rekapitulasi Jenis Belanja, Sumber Dana, dan SNP
            </SubChapterHeading>

            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center mb-1 print-table-caption">
              Tabel 8.1 Rekapitulasi Belanja Berdasarkan Jenis Belanja
            </p>
            <div className="border border-slate-400 overflow-hidden font-sans print-table-wrap">
              <table className="w-full table-fixed text-[10.5px] border-collapse">
                <thead className="bg-slate-100 border-b border-slate-400">
                  <tr>
                    <th className="py-1.5 px-3 text-left font-bold border-r border-slate-300 w-[26%]">
                      Jenis Belanja
                    </th>
                    <th className="py-1.5 px-3 text-center font-bold border-r border-slate-300 w-[14%]">
                      Rincian
                    </th>
                    <th className="py-1.5 px-3 text-right font-bold border-r border-slate-300 w-[26%]">
                      Nominal (Rp)
                    </th>
                    <th className="py-1.5 px-3 text-left font-bold w-[34%]">Proporsi Anggaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {stats.arkas.byJenis.map((row) => (
                    <tr key={row.jenis}>
                      <td className="py-1.5 px-3 font-semibold border-r border-slate-200">
                        Belanja {row.jenis}
                      </td>
                      <td className="py-1.5 px-3 text-center font-mono tabular-nums border-r border-slate-200">
                        {row.count}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums border-r border-slate-200">
                        {formatRupiah(row.total)}
                      </td>
                      <td className="py-1.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-slate-800"
                              style={{ width: `${Math.min(100, row.pctNum)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-[10px] w-11 text-right">
                            {row.pctStr}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold border-t border-slate-400">
                    <td className="py-1.5 px-3 border-r border-slate-200">Total Anggaran</td>
                    <td className="py-1.5 px-3 text-center font-mono tabular-nums border-r border-slate-200">
                      {stats.arkas.totalRows}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums border-r border-slate-200">
                      {formatRupiah(totalArkas)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center pt-2 mb-1 print-table-caption">
              Tabel 8.2 Rekapitulasi Alokasi Berdasarkan SNP dan Sumber Dana
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
              <div className="border border-slate-400 overflow-hidden print-table-wrap">
                <table className="w-full table-fixed text-[10px] border-collapse">
                  <thead className="bg-slate-100 border-b border-slate-400">
                    <tr>
                      <th className="py-1.5 px-2 text-left font-bold border-r border-slate-300 w-[52%]">
                        Standar Nasional (SNP)
                      </th>
                      <th className="py-1.5 px-2 text-right font-bold border-r border-slate-300 w-[30%]">
                        Nominal
                      </th>
                      <th className="py-1.5 px-2 text-right font-bold w-[18%]">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {stats.arkas.byStandar.length ? (
                      stats.arkas.byStandar.slice(0, 6).map((s) => (
                        <tr key={s.kode}>
                          <td className="py-1 px-2 border-r border-slate-200 truncate">
                            {s.kode} · {s.singkat}
                          </td>
                          <td className="py-1 px-2 text-right font-mono tabular-nums border-r border-slate-200">
                            {formatRupiah(s.total)}
                          </td>
                          <td className="py-1 px-2 text-right font-mono tabular-nums">
                            {s.pctStr}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-3 text-center text-slate-400">
                          Belum ada data SNP
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="border border-slate-400 overflow-hidden print-table-wrap">
                <table className="w-full table-fixed text-[10px] border-collapse">
                  <thead className="bg-slate-100 border-b border-slate-400">
                    <tr>
                      <th className="py-1.5 px-2 text-left font-bold border-r border-slate-300 w-[50%]">
                        Sumber Dana
                      </th>
                      <th className="py-1.5 px-2 text-right font-bold border-r border-slate-300 w-[32%]">
                        Nominal
                      </th>
                      <th className="py-1.5 px-2 text-right font-bold w-[18%]">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {stats.arkas.bySumberDana.length ? (
                      stats.arkas.bySumberDana.map((sd) => (
                        <tr key={sd.sumber}>
                          <td className="py-1 px-2 border-r border-slate-200 truncate">
                            {sd.sumber}
                          </td>
                          <td className="py-1 px-2 text-right font-mono tabular-nums border-r border-slate-200">
                            {formatRupiah(sd.total)}
                          </td>
                          <td className="py-1 px-2 text-right font-mono tabular-nums">
                            {sd.pctStr}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-3 text-center text-slate-400">
                          Belum ada data sumber dana
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 11: BAB VIII (Lanjutan) TABEL ARKAS (A4 Landscape)    */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="landscape"
          label="BAB VIII (Lanjutan). Rincian Anggaran ARKAS (BOSP)"
          pageLabel={arkasTablePage}
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-2.5">
            <LandscapeChapterHeader
              bab="BAB VIII (Lanjutan) · Subbab 8.3"
              title="Rincian Anggaran Kegiatan Sekolah (ARKAS / BOSP)"
              subtitle={`${arkas.length} Rincian Belanja`}
            />
            <p className="font-serif text-[10.8px] leading-relaxed text-justify text-slate-700">
              Tabel 8.3 berikut memuat rincian lengkap anggaran belanja kegiatan sekolah Tahun
              Anggaran {tahun} beserta keterkaitannya dengan kegiatan benahi, padanan kode ARKAS,
              kode barang dan kode rekening belanja, jadwal pelaksanaan bulanan, volume, harga
              satuan, dan jumlah total pembiayaan sebesar{' '}
              <strong className="font-mono">{formatRupiah(totalArkas)}</strong>.
            </p>
            <p className="font-serif text-[10.8px] font-bold text-slate-900 text-center pt-1 print-table-caption">
              Tabel 8.3 Rincian Anggaran ARKAS (BOSP)
            </p>
            <div className="border border-slate-300 rounded-md overflow-hidden print-table-wrap">
              <table className="w-full table-fixed text-[8.5px] leading-snug border-collapse">
                <thead className="bg-slate-100 border-b border-slate-300">
                  <tr>
                    <th className="w-[3.5%] p-1.5 text-center border-r border-slate-200">No</th>
                    <th className="w-[14%] p-1.5 text-center border-r border-slate-200">
                      Kegiatan Benahi
                    </th>
                    <th className="w-[17%] p-1.5 text-center border-r border-slate-200">
                      Penjelasan Implementasi
                    </th>
                    <th className="w-[14%] p-1.5 text-center border-r border-slate-200">
                      Kegiatan ARKAS
                    </th>
                    <th className="w-[17.5%] p-1.5 text-center border-r border-slate-200">
                      Uraian Kegiatan ARKAS
                    </th>
                    <th className="w-[7.5%] p-1.5 text-center border-r border-slate-200">Bulan</th>
                    <th className="w-[5%] p-1.5 text-center border-r border-slate-200">Jumlah</th>
                    <th className="w-[6%] p-1.5 text-center border-r border-slate-200">Satuan</th>
                    <th className="w-[7.5%] p-1.5 text-right border-r border-slate-200">
                      Harga Satuan
                    </th>
                    <th className="w-[8%] p-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {arkas.length ? (
                    arkas.map((a, idx) => {
                      const rowTotal = (Number(a.volume) || 0) * (Number(a.harga) || 0);
                      const cleanKegiatan = stripBiayaTag(a.kegiatan || '');
                      const padananArkas = [a.kodeArkas, a.kegiatanArkas]
                        .filter(Boolean)
                        .join(' - ');
                      return (
                        <tr key={a.id} className="align-top">
                          <td className="p-1.5 text-center font-mono border-r border-slate-100">
                            {idx + 1}
                          </td>
                          <td className="p-1.5 text-justify break-words border-r border-slate-100">
                            {cleanKegiatan || a.kegiatan || '-'}
                          </td>
                          <td className="p-1.5 text-justify break-words border-r border-slate-100">
                            {a.penjelasan || '-'}
                          </td>
                          <td className="p-1.5 text-justify break-words border-r border-slate-100">
                            {padananArkas || '-'}
                          </td>
                          <td className="p-1.5 text-justify break-words border-r border-slate-100 space-y-0.5">
                            <div>{a.uraian || '-'}</div>
                            {(a.kodeBarang || a.rekeningBelanja) && (
                              <div className="text-[7.5px] font-mono text-slate-500 break-all">
                                {[a.kodeBarang, a.rekeningBelanja].filter(Boolean).join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="p-1.5 text-center border-r border-slate-100">
                            {a.bulan || '-'}
                          </td>
                          <td className="p-1.5 text-right font-mono tabular-nums border-r border-slate-100">
                            {a.volume}
                          </td>
                          <td className="p-1.5 text-center border-r border-slate-100">
                            {a.satuan || '-'}
                          </td>
                          <td className="p-1.5 text-right font-mono tabular-nums border-r border-slate-100">
                            {formatRupiah(a.harga)}
                          </td>
                          <td className="p-1.5 text-right font-mono tabular-nums font-semibold">
                            {formatRupiah(rowTotal)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-slate-400">
                        Belum ada data ARKAS.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-slate-100 border-t border-slate-300 font-bold">
                  <tr>
                    <td colSpan={9} className="p-1.5 text-right">
                      Total Anggaran BOSP
                    </td>
                    <td className="p-1.5 text-right font-mono tabular-nums text-brand-700">
                      {formatRupiah(totalArkas)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </ScaledPrintPage>

        {/* ============================================================ */}
        {/* HALAMAN 12: BAB IX PENUTUP & PENGESAHAN (A4 Portrait)         */}
        {/* ============================================================ */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB IX. Penutup & Lembar Pengesahan"
          pageLabel={penutupPage}
          schoolName={schoolName}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="font-serif text-slate-800 space-y-3 text-[11.6px] leading-[1.68] text-justify print-avoid-break">
            <ChapterHeading roman="BAB IX" title="Penutup dan Lembar Pengesahan" />

            <SubChapterHeading>9.1 Kesimpulan</SubChapterHeading>
            <p className="indent-8">
              Dokumen Laporan Perencanaan Berbasis Data (PBD) <strong>{schoolName}</strong> Tahun
              Anggaran {tahun} telah disusun secara utuh dan terpadu berdasarkan hasil Rapor
              Pendidikan serta refleksi bersama warga sekolah. Dari{' '}
              <strong>{stats.indicators.total} indikator prioritas</strong> dengan rata-rata skor{' '}
              <strong>{stats.indicators.avgStr}</strong>, sekolah telah menetapkan{' '}
              <strong>{stats.benahi.total} program benahi</strong> yang diturunkan secara konsisten
              ke dalam RKJM 2025–2028 ({stats.rkjm.total} program), RKJP {tahun} (
              {stats.rkjp.total} kegiatan), dan RKT {tahun} ({stats.rkt.total} kegiatan). Seluruh
              kegiatan berbiaya telah diintegrasikan dalam rancangan anggaran ARKAS sebesar{' '}
              <strong className="font-mono">{formatRupiah(totalArkas)}</strong> sehingga setiap
              rupiah dana pendidikan diarahkan secara terukur untuk menjawab akar masalah mutu.
            </p>

            <SubChapterHeading>9.2 Saran dan Rekomendasi Tindak Lanjut</SubChapterHeading>
            <p className="indent-8">
              Agar dokumen ini tidak berhenti sebagai arsip administratif, seluruh unsur pimpinan
              dan pendidik di {schoolName} diharapkan melaksanakan program yang telah ditetapkan
              secara disiplin, melakukan pemantauan capaian secara berkala setiap triwulan melalui
              rapat evaluasi dewan guru, serta mendokumentasikan bukti nyata perubahan pembelajaran.
              Selain itu, dukungan berkelanjutan dari Komite Sekolah, orang tua peserta didik, dan
              pembinaan dari {instansi} Kabupaten {kabName} sangat diperlukan agar sinergi
              peningkatan mutu pendidikan berjalan optimal dan akuntabel.
            </p>

            <SubChapterHeading>9.3 Lembar Pengesahan</SubChapterHeading>
            <p className="indent-8">
              Demikian Dokumen Laporan Perencanaan Berbasis Data (PBD) {schoolName} Tahun Anggaran{' '}
              {tahun} ini disahkan untuk digunakan sebagaimana mestinya sebagai acuan resmi
              pelaksanaan program kerja dan pengelolaan anggaran sekolah.
            </p>

            <div className="pt-8 grid grid-cols-2 gap-10 text-center text-[11.5px] leading-snug text-slate-800">
              <div>
                <p>Mengetahui,</p>
                <p className="font-semibold mt-0.5">Ketua Komite Sekolah</p>
                <div className="h-[74px]" />
                <p className="font-bold text-slate-900">
                  {school.komite || '____________________________'}
                </p>
              </div>
              <div>
                <p>
                  {school.kab ? `${school.kab}, ` : ''}
                  {tglCetak}
                </p>
                <p className="font-semibold mt-0.5">Kepala Sekolah</p>
                <div className="h-[74px]" />
                <p className="font-bold text-slate-900">
                  {school.kepsek || '____________________________'}
                </p>
                {school.nipKepsek && (
                  <p className="font-mono text-[10.8px] text-slate-700 mt-0.5">
                    NIP {school.nipKepsek}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-8 text-center text-[11.5px] leading-snug text-slate-800">
              <p>Menyetujui,</p>
              <p className="font-semibold mt-3">
                Pengawas Sekolah{kecName !== '-' ? ` Kecamatan ${kecName}` : ''}
              </p>
              <p className="text-[11px] text-slate-600">Kabupaten {kabName}</p>
              <div className="h-[70px]" />
              <p className="font-bold text-slate-900">
                {school.pengawas?.trim() || '______________________________'}
              </p>
              <p className="font-mono text-[10.5px] text-slate-700 mt-0.5">
                NIP {school.nipPengawas?.trim() || '___________________________'}
              </p>
            </div>
          </div>
        </ScaledPrintPage>
      </div>
    </div>
  );
}
