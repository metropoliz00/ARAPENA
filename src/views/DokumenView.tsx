import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Maximize2,
  Printer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import { FormattedCellText, resolveSelectedInspirasi } from '../components/FormattedCellText';
import { BrandMark } from '../components/BrandMark';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';
import { ScaledPrintPage } from '../components/ScaledPrintPage';
import { splitPenjelasanSteps, stripBiayaTag } from './RkjmView';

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

export function DokumenView({
  state,
  kamusArkas,
  savingDb = false,
  onSaveDb,
  onNavigate,
}: DokumenViewProps) {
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
    adminSettings,
  } = state;

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');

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

  const avg = indicators.length
    ? (indicators.reduce((a, b) => a + (Number(b.skor) || 0), 0) / indicators.length).toFixed(2)
    : '0.00';
  const baikCount = indicators.filter((i) => i.status === 'Baik').length;
  const totalArkas = arkas.reduce(
    (s, a) => s + (Number(a.volume) || 0) * (Number(a.harga) || 0),
    0
  );
  const tglCetak = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const tahun = adminSettings.tahun || '2026';

  const getBarColor = (status: string) =>
    status === 'Baik' ? '#16a34a' : status === 'Sedang' ? '#d97706' : '#dc2626';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Quick Archive Links (hidden on print) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <button
          type="button"
          onClick={() => onNavigate('rkjm')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-5 transition-colors cursor-pointer group"
        >
          <FileText className="w-5 h-5 text-brand-700 mb-2.5" />
          <h3 className="text-sm font-bold text-slate-900">Dokumen RKJM 2025–2028</h3>
          <p className="text-xs text-slate-500 mt-1">
            {rkjm.length} program strategis jangka menengah
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 mt-3 group-hover:underline">
            <span>Buka Modul</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rkjp')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-5 transition-colors cursor-pointer group"
        >
          <ClipboardList className="w-5 h-5 text-brand-700 mb-2.5" />
          <h3 className="text-sm font-bold text-slate-900">Dokumen RKJP {tahun}</h3>
          <p className="text-xs text-slate-500 mt-1">
            {rkjp.length} prioritas rencana jangka pendek
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 mt-3 group-hover:underline">
            <span>Buka Modul</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rkt')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-5 transition-colors cursor-pointer group"
        >
          <ListChecks className="w-5 h-5 text-brand-700 mb-2.5" />
          <h3 className="text-sm font-bold text-slate-900">Dokumen RKT {tahun}</h3>
          <p className="text-xs text-slate-500 mt-1">
            {rkt.length} kegiatan operasional tahunan
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 mt-3 group-hover:underline">
            <span>Buka Modul</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('arkas')}
          className="text-left bg-white border border-slate-200 hover:border-brand-400 rounded-xl p-5 transition-colors cursor-pointer group"
        >
          <FileSpreadsheet className="w-5 h-5 text-brand-700 mb-2.5" />
          <h3 className="text-sm font-bold text-slate-900">Lembar Pengesahan ARKAS</h3>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {formatRupiah(totalArkas)}
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 mt-3 group-hover:underline">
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
            <p className="text-xs text-slate-500 mt-0.5">
              Pratinjau berskala asli kertas A4 (Portrait untuk sampul/narasi/grafik &amp; Landscape
              untuk halaman tabel).
            </p>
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
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Dokumen</span>
            </button>
            {onSaveDb && <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />}
          </div>
        </div>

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
        {/* Halaman i: Cover (A4 Portrait) */}
        <ScaledPrintPage
          orientation="portrait"
          isFirst
          label="Halaman Sampul"
          pageLabel="i"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="flex-1 border-4 border-double border-slate-800 rounded-lg p-12 flex flex-col items-center justify-between text-center">
            {/* Logo Kabupaten (dari Pengaturan Admin) */}
            <div className="flex flex-col items-center space-y-3 pt-4">
              <div className="w-24 h-24 rounded-full bg-white border-2 border-slate-800 flex items-center justify-center overflow-hidden p-2">
                <BrandMark
                  className="w-16 h-16"
                  logo={adminSettings.logoKabupaten}
                  alt={school.kab ? `Logo Kabupaten ${school.kab}` : 'Logo Kabupaten'}
                />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold tracking-widest uppercase text-slate-800">
                  Pemerintah Kabupaten {school.kab || '________'}
                </p>
                <p className="text-xs font-semibold tracking-wider uppercase text-slate-600">
                  {adminSettings.instansi || 'Dinas Pendidikan'}
                </p>
              </div>
            </div>

            <div className="py-10 px-6 border-y border-slate-300 space-y-3 w-full max-w-xl">
              <h1 className="text-3xl font-bold text-slate-900 leading-tight">
                Dokumen Laporan Perencanaan Berbasis Data
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Rapor Pendidikan, Program Benahi, RKJM (2025–2028), RKJP ({tahun}), RKT ({tahun}),
                dan ARKAS (BOSP)
              </p>
            </div>

            {/* Logo Sekolah tepat di atas Nama Sekolah */}
            <div className="space-y-3 pb-4">
              <div className="w-24 h-24 rounded-xl bg-white border border-slate-300 flex items-center justify-center mx-auto overflow-hidden p-2">
                <BrandMark
                  className="w-20 h-20"
                  logo={school.logo}
                  alt={school.name || 'Logo Sekolah'}
                />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-slate-900">
                  {school.name || 'Nama Satuan Pendidikan'}
                </h3>
                <p className="text-sm font-mono text-slate-700">NPSN: {school.npsn || '-'}</p>
                <p className="text-xs text-slate-600">
                  Kecamatan {school.kec || '-'}, Kabupaten {school.kab || '-'}, Provinsi{' '}
                  {school.prov || '-'}
                </p>
              </div>
              <p className="pt-8 text-xs font-bold tracking-widest text-slate-900">
                TAHUN ANGGARAN {tahun}
              </p>
            </div>
          </div>
        </ScaledPrintPage>

        {/* Halaman ii: Kata Pengantar (A4 Portrait) */}
        <ScaledPrintPage
          orientation="portrait"
          label="Kata Pengantar"
          pageLabel="ii"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-5 text-sm text-slate-700 leading-relaxed text-justify">
            <h3 className="text-center text-base font-bold text-slate-900 border-b-2 border-slate-900 pb-2 uppercase tracking-wide">
              Kata Pengantar
            </h3>
            <p>
              Puji dan syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa atas rahmat dan
              karunia-Nya sehingga Dokumen Perencanaan Berbasis Data (PBD){' '}
              <strong>{school.name || 'Satuan Pendidikan'}</strong> Tahun Anggaran {tahun} ini dapat
              disusun dengan baik.
            </p>
            <p>
              Dokumen ini disusun melalui tahapan <strong>Identifikasi</strong> capaian indikator
              prioritas, <strong>Refleksi</strong> akar masalah, serta <strong>Benahi</strong> yang
              dituangkan secara terpadu ke dalam RKJM (2025–2028), RKJP ({tahun}), RKT ({tahun}),
              dan penganggaran ARKAS (BOSP Reguler).
            </p>
            <p>
              Kami menyampaikan terima kasih kepada {adminSettings.instansi || 'Dinas Pendidikan'},
              Pengawas Sekolah, Komite Sekolah, Dewan Guru, Tenaga Kependidikan, serta seluruh warga
              sekolah yang telah berpartisipasi aktif.
            </p>
            <div className="pt-14 flex justify-end">
              <div className="text-center text-xs w-64">
                <p>
                  {school.kab ? `${school.kab}, ` : ''}
                  {tglCetak}
                </p>
                <p className="font-semibold mt-0.5">Kepala Sekolah,</p>
                <div className="h-20" />
                <p className="font-bold underline text-slate-900">
                  {school.kepsek || '________________________'}
                </p>
                {school.nipKepsek && (
                  <p className="font-mono text-slate-600 mt-0.5">NIP. {school.nipKepsek}</p>
                )}
              </div>
            </div>
          </div>
        </ScaledPrintPage>

        {/* Halaman iii: Daftar Isi (A4 Portrait) */}
        <ScaledPrintPage
          orientation="portrait"
          label="Daftar Isi"
          pageLabel="iii"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-6">
            <h3 className="text-center text-base font-bold text-slate-900 border-b-2 border-slate-900 pb-2 uppercase tracking-wide">
              Daftar Isi
            </h3>
            <div className="text-sm space-y-3 pt-2">
              {[
                ['Halaman Sampul', 'i'],
                ['Kata Pengantar', 'ii'],
                ['Daftar Isi', 'iii'],
                ['BAB I. Pendahuluan & Profil Sekolah', '1'],
                ['BAB II. Capaian Rapor Pendidikan & Grafik Analisis', '2'],
                ['BAB II (Lanjutan). Tabel Indikator & Akar Masalah', '3'],
                ['BAB III. Rekomendasi Program Benahi', '4'],
                ['BAB IV. Rencana Kerja Jangka Menengah / RKJM', '5'],
                [`BAB V. Rencana Kerja Jangka Pendek / RKJP ${tahun}`, '6'],
                [`BAB VI. Rencana Kerja Tahunan / RKT ${tahun}`, '7'],
                ['BAB VII. Rekapitulasi Anggaran ARKAS / BOSP', '8'],
                ['BAB VIII. Penutup & Lembar Pengesahan', '9'],
              ].map(([label, page]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-dotted border-slate-300 pb-1.5"
                >
                  <span className="text-slate-800 font-medium">{label}</span>
                  <span className="font-mono text-slate-600 tabular-nums">{page}</span>
                </div>
              ))}
            </div>
          </div>
        </ScaledPrintPage>

        {/* Halaman 1: BAB I (A4 Portrait) */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB I. Pendahuluan & Profil Sekolah"
          pageLabel="1"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB I. Pendahuluan dan Profil Satuan Pendidikan
            </h4>
            <p className="text-xs text-slate-700 leading-relaxed text-justify">
              Perencanaan Berbasis Data (PBD) merupakan proses perencanaan yang didasarkan pada data
              Rapor Pendidikan agar setiap kegiatan pada RKJM, RKJP, RKT, dan ARKAS tepat sasaran
              menjawab akar masalah mutu pendidikan di{' '}
              <strong>{school.name || 'Satuan Pendidikan'}</strong>.
            </p>
            <div className="border border-slate-300 rounded-md overflow-hidden">
              <table className="w-full table-fixed text-xs border-collapse">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="p-3 bg-slate-50 font-semibold w-[30%]">Nama Sekolah</td>
                    <td className="p-3 font-semibold text-slate-900 break-words text-justify">
                      {school.name || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 bg-slate-50 font-semibold">NPSN</td>
                    <td className="p-3 font-mono break-words">{school.npsn || '-'}</td>
                  </tr>
                  <tr>
                    <td className="p-3 bg-slate-50 font-semibold">Wilayah</td>
                    <td className="p-3 break-words text-justify">
                      Kec. {school.kec || '-'}, Kab. {school.kab || '-'}, Prov.{' '}
                      {school.prov || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 bg-slate-50 font-semibold">Kepala Sekolah</td>
                    <td className="p-3 break-words text-justify">{school.kepsek || '-'}</td>
                  </tr>
                  <tr>
                    <td className="p-3 bg-slate-50 font-semibold">Ketua Komite</td>
                    <td className="p-3 break-words text-justify">{school.komite || '-'}</td>
                  </tr>
                  <tr>
                    <td className="p-3 bg-slate-50 font-semibold">Ringkasan Capaian</td>
                    <td className="p-3 font-mono tabular-nums break-words text-justify">
                      Rata-rata {avg} · {baikCount}/{indicators.length} Baik · {benahi.length}{' '}
                      Benahi · {formatRupiah(totalArkas)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </ScaledPrintPage>

        {/* Halaman 2: BAB II Grafik (A4 Portrait) */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB II. Grafik Capaian Rapor Pendidikan"
          pageLabel="2"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB II. Capaian Rapor Pendidikan dan Refleksi Akar Masalah
            </h4>
            <p className="text-xs text-slate-700 leading-relaxed text-justify">
              Berikut merupakan ringkasan visual capaian skor indikator prioritas Rapor Pendidikan{' '}
              <strong>{school.name || 'satuan pendidikan'}</strong> tahun {tahun} sebelum disajikan
              dalam tabel rincian identifikasi dan refleksi akar masalah pada halaman berikutnya.
            </p>
            {indicators.length > 0 ? (
              <div className="border border-slate-300 rounded-md p-5 print-avoid-break">
                <p className="text-xs font-semibold text-slate-800 text-center mb-3">
                  Grafik Perbandingan Skor Indikator Prioritas
                </p>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={indicators} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="kode" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                      <Bar
                        dataKey="skor"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={42}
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
              </div>
            ) : (
              <div className="border border-dashed border-slate-300 rounded-md p-8 text-center text-xs text-slate-400">
                Grafik capaian akan tampil setelah data Rapor Pendidikan diunggah.
              </div>
            )}
          </div>
        </ScaledPrintPage>

        {/* Halaman 3: BAB II Tabel (A4 Landscape — 6 kolom sesuai menu Hasil Analisis) */}
        <ScaledPrintPage
          orientation="landscape"
          label="BAB II (Lanjutan). Tabel Indikator & Akar Masalah"
          pageLabel="3"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB II (Lanjutan). Tabel Indikator Rapor Pendidikan dan Akar Masalah
            </h4>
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

        {/* Halaman 4: BAB III (A4 Landscape — 7 kolom data sesuai menu Program Benahi) */}
        <ScaledPrintPage
          orientation="landscape"
          label="BAB III. Rekomendasi Program Benahi"
          pageLabel="4"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB III. Rekomendasi Program Benahi
            </h4>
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
                  {orderedBenahi.length ? (
                    orderedBenahi.map((b, i) => {
                      const codeInfo = parseIndicatorCode(b.indikator);
                      const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                      const chosen = resolveSelectedInspirasi(b.inspirasi, b.selectedInspirasi);
                      const activeStandar =
                        b.standarKode ||
                        detectStandarFromText(`${chosen} ${b.program} ${b.indikator}`);
                      const stdInfo = STANDAR_NASIONAL_LIST.find((s) => s.kode === activeStandar);
                      const allInds = [...(laporanRapor || []), ...indicators];
                      const matchedInd = allInds.find((ind) => {
                        if (codeInfo) {
                          const iInfo = parseIndicatorCode(ind.kode || '');
                          if (iInfo && iInfo.normalizedCode === codeInfo.normalizedCode) return true;
                        }
                        const nm = (ind.nama || '').trim().toLowerCase();
                        return nm.length >= 5 && (b.indikator || '').toLowerCase().includes(nm);
                      });
                      return (
                        <tr key={b.id} className="align-top">
                          <td className="p-1.5 text-center font-mono border-r border-slate-100">
                            {i + 1}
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
                          <td className="p-1.5 text-center font-semibold border-r border-slate-100">
                            {b.prioritas}
                          </td>
                          <td className="p-1.5 text-center">{b.status}</td>
                        </tr>
                      );
                    })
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
          </div>
        </ScaledPrintPage>

        {/* Halaman 5: BAB IV RKJM (A4 Landscape — 9 kolom data sesuai menu RKJM) */}
        <ScaledPrintPage
          orientation="landscape"
          label="BAB IV. RKJM (2025–2028)"
          pageLabel="5"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB IV. Rencana Kerja Jangka Menengah (RKJM 2025–2028)
            </h4>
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

        {/* Halaman 6: BAB V RKJP (A4 Landscape — 6 kolom resmi sesuai menu RKJP) */}
        <ScaledPrintPage
          orientation="landscape"
          label={`BAB V. RKJP (${tahun})`}
          pageLabel="6"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB V. Rencana Kerja Jangka Pendek (RKJP {tahun})
            </h4>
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

        {/* Halaman 7: BAB VI RKT (A4 Landscape — 14 kolom sesuai menu RKT) */}
        <ScaledPrintPage
          orientation="landscape"
          label={`BAB VI. RKT (${tahun})`}
          pageLabel="7"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB VI. Rencana Kerja Tahunan (RKT {tahun})
            </h4>
            <div className="border border-slate-300 rounded-md overflow-hidden print-table-wrap">
              <table className="w-full table-fixed text-[7.5px] leading-snug border-collapse">
                <thead className="bg-slate-100 border-b border-slate-300">
                  <tr>
                    <th
                      rowSpan={2}
                      className="w-[2.5%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      No
                    </th>
                    <th
                      colSpan={5}
                      className="w-[28%] p-1 text-center font-bold border-r border-b border-slate-300"
                    >
                      Identifikasi (Prioritas Perbaikan Layanan)
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[13.5%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      Akar Masalah
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[6.5%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      Sumber Data Lain
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[12.5%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      Kegiatan Benahi
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[15%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      Penjelasan Implementasi
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[4%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      Biaya?
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[5%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      Nama SNP
                    </th>
                    <th
                      rowSpan={2}
                      className="w-[5.5%] p-1 text-center font-bold border-r border-slate-300"
                    >
                      Kode ARKAS
                    </th>
                    <th rowSpan={2} className="w-[7.5%] p-1 text-center font-bold">
                      Kegiatan ARKAS / Non ARKAS
                    </th>
                  </tr>
                  <tr className="bg-slate-200/70">
                    <th className="w-[4%] p-1 text-center font-semibold border-r border-slate-300">
                      Kode
                    </th>
                    <th className="w-[9.5%] p-1 text-center font-semibold border-r border-slate-300">
                      Nama Indikator
                    </th>
                    <th className="w-[5%] p-1 text-center font-semibold border-r border-slate-300">
                      Skor {tahun}
                    </th>
                    <th className="w-[4.5%] p-1 text-center font-semibold border-r border-slate-300">
                      Capaian
                    </th>
                    <th className="w-[5%] p-1 text-center font-semibold border-r border-slate-300">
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
                        <td className="p-1 text-justify font-medium break-words border-r border-slate-200">
                          {r.namaIndikator || r.identifikasi}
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
                        <td className="p-1 text-justify break-words border-r border-slate-200">
                          {r.akar || '-'}
                        </td>
                        <td className="p-1 text-justify break-words border-r border-slate-200">
                          {(r.sumberData || 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA')}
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

        {/* Halaman 8: BAB VII ARKAS (A4 Landscape — 10 kolom resmi sesuai menu ARKAS) */}
        <ScaledPrintPage
          orientation="landscape"
          label="BAB VII. Rekapitulasi Anggaran ARKAS (BOSP)"
          pageLabel="8"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB VII. Rekapitulasi Anggaran ARKAS (BOSP)
            </h4>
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

        {/* Halaman 9: BAB VIII Penutup & Pengesahan (A4 Portrait) */}
        <ScaledPrintPage
          orientation="portrait"
          label="BAB VIII. Penutup & Lembar Pengesahan"
          pageLabel="9"
          schoolName={school.name}
          availableWidth={availableWidth}
          zoomMode={zoomMode}
        >
          <div className="space-y-6 print-avoid-break">
            <h4 className="text-sm font-bold text-slate-900 border-b-2 border-slate-900 pb-2">
              BAB VIII. Penutup dan Lembar Pengesahan
            </h4>
            <p className="text-xs text-slate-700 leading-relaxed text-justify">
              Demikian Dokumen Laporan Perencanaan Berbasis Data (PBD){' '}
              <strong>{school.name || 'Satuan Pendidikan'}</strong> Tahun Anggaran {tahun} ini
              disusun sebagai acuan resmi pelaksanaan program peningkatan mutu pendidikan secara
              akuntabel dan berkelanjutan.
            </p>
            <div className="grid grid-cols-2 gap-8 text-center text-xs pt-12">
              <div>
                <p>Mengetahui,</p>
                <p className="font-semibold mt-0.5">Ketua Komite Sekolah</p>
                <div className="h-20" />
                <p className="font-bold underline text-slate-900">
                  {school.komite || '________________________'}
                </p>
              </div>
              <div>
                <p>
                  {school.kab ? `${school.kab}, ` : ''}
                  {tglCetak}
                </p>
                <p className="font-semibold mt-0.5">Kepala Sekolah</p>
                <div className="h-20" />
                <p className="font-bold underline text-slate-900">
                  {school.kepsek || '________________________'}
                </p>
                {school.nipKepsek && (
                  <p className="font-mono text-slate-600 mt-0.5">NIP. {school.nipKepsek}</p>
                )}
              </div>
            </div>
          </div>
        </ScaledPrintPage>
      </div>
    </div>
  );
}
