import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet,
  Info,
  Minus,
  Printer,
  Search,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppState, IndicatorItem, PageId } from '../types/arapena';
import { parseIndicatorCode, sortRowsHierarchically } from '../utils/hierarchyUtils';
import { FormattedCellText } from '../components/FormattedCellText';
import { StatusText } from '../components/StatusText';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';
import { buildPbdDocumentFilename, printWithDocumentName } from '../utils/printUtils';

interface LaporanRaporViewProps {
  state: AppState;
  savingDb?: boolean;
  onSaveDb?: () => void;
  onNavigate?: (page: PageId) => void;
  embedded?: boolean;
}

type TrendFilter = 'all' | 'naik' | 'turun' | 'tetap';
type SortMode = 'kode' | 'delta-desc' | 'delta-asc' | 'skor-desc' | 'skor-asc';

const DIMENSI_LABELS: Record<string, string> = {
  A: 'Dimensi A · Hasil Belajar Murid',
  C: 'Dimensi C · Kompetensi PTK',
  D: 'Dimensi D · Mutu Pembelajaran & Iklim',
  E: 'Dimensi E · Pengelolaan Sekolah',
};

function formatScore(val: number | undefined, satuan: string): string {
  if (val === undefined || !Number.isFinite(val)) return '-';
  const formatted = val.toLocaleString('id-ID', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
  return `${formatted}${satuan || ''}`;
}

function getEffectiveTrend(item: IndicatorItem): 'naik' | 'turun' | 'tetap' | 'unknown' {
  if (item.arahPerubahan === 'naik' || item.arahPerubahan === 'turun' || item.arahPerubahan === 'tetap') {
    return item.arahPerubahan;
  }
  if (item.perubahan !== undefined && Number.isFinite(item.perubahan)) {
    if (item.perubahan > 0.001) return 'naik';
    if (item.perubahan < -0.001) return 'turun';
    return 'tetap';
  }
  if (
    item.skorLalu !== undefined &&
    Number.isFinite(item.skorLalu) &&
    Number.isFinite(item.skor)
  ) {
    const diff = item.skor - item.skorLalu;
    if (diff > 0.001) return 'naik';
    if (diff < -0.001) return 'turun';
    return 'tetap';
  }
  return 'unknown';
}

function getEffectiveDelta(item: IndicatorItem): number | null {
  if (item.perubahan !== undefined && Number.isFinite(item.perubahan)) {
    return item.perubahan;
  }
  if (
    item.skorLalu !== undefined &&
    Number.isFinite(item.skorLalu) &&
    Number.isFinite(item.skor)
  ) {
    return Math.round((item.skor - item.skorLalu) * 100) / 100;
  }
  return null;
}

function getEffectiveDeltaText(item: IndicatorItem): string {
  if (item.perubahanTeks) return item.perubahanTeks;
  const delta = getEffectiveDelta(item);
  if (delta === null) return '-';
  if (Math.abs(delta) <= 0.001) return 'Tetap';
  const absStr = Math.abs(delta).toLocaleString('id-ID', {
    minimumFractionDigits: Math.abs(delta) % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
  return `${delta > 0 ? '+' : '-'}${absStr}${item.satuan || ''}`;
}

export function LaporanRaporView({
  state,
  savingDb = false,
  onSaveDb,
  onNavigate,
  embedded = false,
}: LaporanRaporViewProps) {
  const { school, indicators, laporanRapor, laporanRaporMeta, adminSettings } = state;

  const [trendFilter, setTrendFilter] = useState<TrendFilter>('all');
  const [dimensiFilter, setDimensiFilter] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('kode');
  const [query, setQuery] = useState('');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Gunakan data lengkap sheet Laporan Rapor bila tersedia, fallback ke indicators
  const sourceItems = useMemo<IndicatorItem[]>(() => {
    if (laporanRapor && laporanRapor.length > 0) return laporanRapor;
    return indicators;
  }, [laporanRapor, indicators]);

  const orderedItems = useMemo(
    () => sortRowsHierarchically(sourceItems, (i) => i.kode),
    [sourceItems]
  );

  const labelTahunIni = laporanRaporMeta?.tahunIni || 'Tahun Ini';
  const labelTahunLalu = laporanRaporMeta?.tahunLalu || 'Tahun Lalu';
  const isFullLaporanSheet = Boolean(laporanRapor && laporanRapor.length > 0);

  // Dimensi yang tersedia
  const availableDimensi = useMemo(() => {
    const set = new Set<string>();
    orderedItems.forEach((item) => {
      const info = parseIndicatorCode(item.kode);
      if (info?.dimensi) set.add(info.dimensi);
    });
    return Array.from(set).sort();
  }, [orderedItems]);

  // Statistik KPI ringkas
  const stats = useMemo(() => {
    let naik = 0;
    let turun = 0;
    let tetap = 0;
    let unknown = 0;
    let baik = 0;
    let sedang = 0;
    let kurang = 0;

    let skorSum = 0;
    let skorCount = 0;
    let laluSum = 0;
    let laluCount = 0;
    let deltaSum = 0;
    let deltaCount = 0;

    let topGain: { item: IndicatorItem; delta: number } | null = null;
    let topDrop: { item: IndicatorItem; delta: number } | null = null;

    for (const item of orderedItems) {
      const trend = getEffectiveTrend(item);
      if (trend === 'naik') naik++;
      else if (trend === 'turun') turun++;
      else if (trend === 'tetap') tetap++;
      else unknown++;

      const st = (item.status || '').toLowerCase();
      if (st === 'baik' || st.includes('di atas') || st.includes('mencapai') || st.includes('tinggi')) {
        baik++;
      } else if (st === 'sedang' || st.includes('cukup')) {
        sedang++;
      } else {
        kurang++;
      }

      if (Number.isFinite(item.skor) && item.skor > 0) {
        skorSum += item.skor;
        skorCount++;
      }
      if (item.skorLalu !== undefined && Number.isFinite(item.skorLalu) && item.skorLalu > 0) {
        laluSum += item.skorLalu;
        laluCount++;
      }

      const d = getEffectiveDelta(item);
      if (d !== null) {
        deltaSum += d;
        deltaCount++;
        if (d > 0 && (!topGain || d > topGain.delta)) {
          topGain = { item, delta: d };
        }
        if (d < 0 && (!topDrop || d < topDrop.delta)) {
          topDrop = { item, delta: d };
        }
      }
    }

    const avgSkor = skorCount > 0 ? skorSum / skorCount : 0;
    const avgLalu = laluCount > 0 ? laluSum / laluCount : null;
    const avgDelta = deltaCount > 0 ? deltaSum / deltaCount : null;
    const measured = naik + turun + tetap;

    return {
      total: orderedItems.length,
      naik,
      turun,
      tetap,
      unknown,
      measured,
      hasAnyDelta: measured > 0,
      baik,
      sedang,
      kurang,
      avgSkor,
      avgLalu,
      avgDelta,
      topGain,
      topDrop,
    };
  }, [orderedItems]);

  // Filter & urutkan baris tabel
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = orderedItems.filter((item) => {
      const trend = getEffectiveTrend(item);
      if (trendFilter !== 'all' && trend !== trendFilter) return false;
      if (dimensiFilter !== 'ALL') {
        const info = parseIndicatorCode(item.kode);
        if (info?.dimensi !== dimensiFilter) return false;
      }
      if (q) {
        const hay = `${item.kode} ${item.nama} ${item.status} ${item.definisiCapaian || ''} ${item.akar || ''} ${item.perubahanTeks || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortMode === 'delta-desc') {
      return [...list].sort((a, b) => (getEffectiveDelta(b) ?? -9999) - (getEffectiveDelta(a) ?? -9999));
    }
    if (sortMode === 'delta-asc') {
      return [...list].sort((a, b) => (getEffectiveDelta(a) ?? 9999) - (getEffectiveDelta(b) ?? 9999));
    }
    if (sortMode === 'skor-desc') {
      return [...list].sort((a, b) => (Number(b.skor) || 0) - (Number(a.skor) || 0));
    }
    if (sortMode === 'skor-asc') {
      return [...list].sort((a, b) => (Number(a.skor) || 0) - (Number(b.skor) || 0));
    }
    return list;
  }, [orderedItems, trendFilter, dimensiFilter, sortMode, query]);

  // Data grafik (tampilkan perubahan naik/turun bila tersedia, fallback ke skor)
  const chartData = useMemo(() => {
    const base = filteredItems.length > 0 ? filteredItems : orderedItems;
    // Prioritaskan indikator dengan perubahan terukur bila ada banyak baris
    const source = stats.hasAnyDelta
      ? base.filter((item) => getEffectiveDelta(item) !== null)
      : base;
    return source.slice(0, 18).map((item) => ({
      kode: item.kode,
      nama: item.nama,
      skor: Number(item.skor) || 0,
      skorLalu: item.skorLalu,
      satuan: item.satuan || '',
      delta: getEffectiveDelta(item) ?? 0,
      deltaText: getEffectiveDeltaText(item),
      status: item.status,
      trend: getEffectiveTrend(item),
    }));
  }, [filteredItems, orderedItems, stats.hasAnyDelta]);

  if (sourceItems.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-brand-700 mx-auto">
          <FileSpreadsheet className="w-6 h-6" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="text-base font-bold text-slate-900">
            Belum Ada Data Laporan Rapor
          </h3>
          <p className="text-sm text-slate-500">
            Unggah file Excel Rapor Pendidikan untuk menampilkan seluruh indikator beserta persentase perubahan naik atau turun dari sheet Laporan Rapor.
          </p>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Rapor Pendidikan</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-6 animate-fade-in ${!embedded ? 'print-portrait-first' : ''}`}>
      {!embedded && (
        <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
          <p className="text-[11px] font-semibold text-brand-700">Laporan Rapor Pendidikan</p>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
            Laporan Rapor Pendidikan &amp; Tren Perubahan
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {school.name} · NPSN {school.npsn} · Tahun {adminSettings.tahun || '2026'}
            {laporanRaporMeta?.sheetName ? ` · Sheet "${laporanRaporMeta.sheetName}"` : ''}
          </p>
        </div>
      )}
      {!embedded && (
        <div className="rounded-xl sidebar-surface text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-medium text-brand-200">
              {school.name} · NPSN {school.npsn}
              {laporanRaporMeta?.sheetName ? ` · Sheet "${laporanRaporMeta.sheetName}"` : ''}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
              Laporan Rapor Pendidikan & Tren Perubahan
            </h2>
            <p className="text-sm text-brand-100/85 leading-relaxed">
              {laporanRaporMeta?.tahunLalu && laporanRaporMeta?.tahunIni
                ? `Perbandingan capaian indikator tahun ${laporanRaporMeta.tahunLalu} ke ${laporanRaporMeta.tahunIni} lengkap dengan persentase naik dan turun.`
                : `Menampilkan ${stats.total} indikator capaian Rapor Pendidikan beserta analisis perubahan skor (${adminSettings.tahun || '2026'}).`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                printWithDocumentName(
                  buildPbdDocumentFilename(
                    school.npsn,
                    school.name,
                    adminSettings.tahun || '2026'
                  )
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>
            {onSaveDb && (
              <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} variant="banner" />
            )}
          </div>
        </div>
      )}

      {/* Info banner bila data lama belum memiliki kolom perubahan */}
      {!stats.hasAnyDelta && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Data perubahan belum tersedia.</strong> Unggah ulang file Excel resmi Rapor Pendidikan agar kolom <em>persentase naik/turun</em> dan <em>skor tahun lalu</em> dari sheet Laporan Rapor terbaca otomatis.
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors whitespace-nowrap self-start sm:self-center cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Unggah Ulang</span>
            </button>
          )}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Rata-rata Skor Capaian</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {stats.avgSkor.toLocaleString('id-ID', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {stats.avgDelta !== null ? (
              <span
                className={`inline-flex items-center gap-1 font-semibold font-mono tabular-nums ${
                  stats.avgDelta > 0
                    ? 'text-emerald-700'
                    : stats.avgDelta < 0
                      ? 'text-rose-700'
                      : 'text-slate-600'
                }`}
              >
                {stats.avgDelta > 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : stats.avgDelta < 0 ? (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
                {stats.avgDelta > 0 ? '+' : ''}
                {stats.avgDelta.toLocaleString('id-ID', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 2,
                })}{' '}
                rata-rata perubahan
              </span>
            ) : (
              <span>Dari {stats.total} indikator rapor</span>
            )}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Indikator Naik</p>
            <TrendingUp className="w-4 h-4 text-emerald-700 shrink-0" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {stats.naik}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {stats.measured > 0
              ? `${Math.round((stats.naik / stats.measured) * 100)}% dari ${stats.measured} indikator terukur`
              : 'Menunggu kolom perubahan'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Indikator Turun</p>
            <TrendingDown className="w-4 h-4 text-rose-700 shrink-0" />
          </div>
          <p className="text-2xl font-bold text-rose-700 font-mono tabular-nums mt-1">
            {stats.turun}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {stats.measured > 0
              ? `${Math.round((stats.turun / stats.measured) * 100)}% dari ${stats.measured} indikator terukur`
              : 'Menunggu kolom perubahan'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Tetap / Belum Terukur</p>
            <Minus className="w-4 h-4 text-slate-500 shrink-0" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {stats.tetap + stats.unknown}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {stats.tetap} tetap · {stats.unknown} belum ada pembanding
          </p>
        </div>
      </div>

      {/* Charts & Highlights Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch print-avoid-break">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {stats.hasAnyDelta
                  ? 'Grafik Persentase / Poin Perubahan Capaian'
                  : 'Grafik Skor Capaian Indikator'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {stats.hasAnyDelta
                  ? `Menampilkan ${chartData.length} indikator · Hijau naik, merah turun`
                  : `Menampilkan ${chartData.length} indikator · Hijau baik, kuning sedang, merah kurang`}
              </p>
            </div>
            {stats.hasAnyDelta && (
              <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600 shrink-0">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                  Naik
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" />
                  Turun
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-[260px] w-full">
            <ResponsiveContainer width="100%" height={260}>
              {stats.hasAnyDelta ? (
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="kode"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine y={0} stroke="#64748b" strokeWidth={1.2} />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof chartData)[number];
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-md text-xs max-w-[260px]">
                          <p className="font-mono font-bold text-brand-700">{d.kode}</p>
                          <p className="font-semibold text-slate-900 mt-0.5">{d.nama}</p>
                          <div className="mt-2 pt-2 border-t border-slate-100 space-y-1 font-mono tabular-nums">
                            {d.skorLalu !== undefined && (
                              <div className="flex justify-between gap-4 text-slate-600">
                                <span>{labelTahunLalu}</span>
                                <span>{formatScore(d.skorLalu, d.satuan)}</span>
                              </div>
                            )}
                            <div className="flex justify-between gap-4 text-slate-900 font-semibold">
                              <span>{labelTahunIni}</span>
                              <span>{formatScore(d.skor, d.satuan)}</span>
                            </div>
                            <div
                              className={`flex justify-between gap-4 font-bold ${
                                d.trend === 'naik'
                                  ? 'text-emerald-700'
                                  : d.trend === 'turun'
                                    ? 'text-rose-700'
                                    : 'text-slate-600'
                              }`}
                            >
                              <span>Perubahan</span>
                              <span>{d.deltaText}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="delta" radius={[4, 4, 4, 4]} maxBarSize={38}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={`${entry.kode}-${idx}`}
                        fill={
                          entry.trend === 'naik'
                            ? '#16a34a'
                            : entry.trend === 'turun'
                              ? '#dc2626'
                              : '#94a3b8'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="kode"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    formatter={(value) => [String(value), 'Skor']}
                  />
                  <Bar dataKey="skor" radius={[4, 4, 0, 0]} maxBarSize={38}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={`${entry.kode}-${idx}`}
                        fill={
                          entry.status === 'Baik'
                            ? '#16a34a'
                            : entry.status === 'Sedang'
                              ? '#d97706'
                              : '#dc2626'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Ringkasan Distribusi</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Proporsi label capaian & arah perubahan
              </p>
            </div>

            {/* Label Capaian */}
            <div className="space-y-2.5">
              {[
                { label: 'Baik', count: stats.baik, bar: 'bg-emerald-600', text: 'text-emerald-700' },
                { label: 'Sedang', count: stats.sedang, bar: 'bg-amber-500', text: 'text-amber-700' },
                { label: 'Kurang', count: stats.kurang, bar: 'bg-rose-600', text: 'text-rose-700' },
              ].map((row) => {
                const pct = stats.total > 0 ? Math.round((row.count / stats.total) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${row.text}`}>{row.label}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sorotan Kenaikan & Penurunan Tertinggi */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            {stats.topGain ? (
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-slate-500">Kenaikan Tertinggi</p>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    <span className="font-mono text-brand-700 mr-1">{stats.topGain.item.kode}</span>
                    {stats.topGain.item.nama}
                  </p>
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold font-mono tabular-nums text-emerald-700 shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    {getEffectiveDeltaText(stats.topGain.item)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-slate-500">Sumber Data</p>
                <p className="text-xs text-slate-700">
                  {isFullLaporanSheet
                    ? `Sheet "${laporanRaporMeta?.sheetName || 'Laporan Rapor'}"`
                    : 'Indikator prioritas aktif'}
                </p>
              </div>
            )}

            {stats.topDrop && (
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-slate-500">Penurunan Terbesar</p>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    <span className="font-mono text-brand-700 mr-1">{stats.topDrop.item.kode}</span>
                    {stats.topDrop.item.nama}
                  </p>
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold font-mono tabular-nums text-rose-700 shrink-0">
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    {getEffectiveDeltaText(stats.topDrop.item)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filter & Data Table Card */}
      <div
        className={`bg-white rounded-xl border border-slate-200 overflow-hidden print:border-0 print:rounded-none print:overflow-visible ${
          !embedded ? 'print-landscape print:mt-0' : ''
        }`}
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3 no-print">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Segmented Trend Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto max-w-full overflow-x-auto">
              {(
                [
                  { id: 'all', label: `Semua (${stats.total})` },
                  { id: 'naik', label: `Naik (${stats.naik})` },
                  { id: 'turun', label: `Turun (${stats.turun})` },
                  { id: 'tetap', label: `Tetap (${stats.tetap})` },
                ] as Array<{ id: TrendFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrendFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    trendFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search + Selects */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              {availableDimensi.length > 1 && (
                <select
                  value={dimensiFilter}
                  onChange={(e) => setDimensiFilter(e.target.value)}
                  aria-label="Filter Dimensi"
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-brand-600 cursor-pointer"
                >
                  <option value="ALL">Semua Dimensi</option>
                  {availableDimensi.map((dim) => (
                    <option key={dim} value={dim}>
                      {DIMENSI_LABELS[dim] || `Dimensi ${dim}`}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Urutkan Indikator"
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-brand-600 cursor-pointer"
              >
                <option value="kode">Urutan Kode Hierarki</option>
                <option value="delta-desc">Kenaikan Terbesar</option>
                <option value="delta-asc">Penurunan Terbesar</option>
                <option value="skor-desc">Skor Tertinggi</option>
                <option value="skor-asc">Skor Terendah</option>
              </select>

              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari kode atau indikator..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-brand-600"
                />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 lg:hidden">
            Geser tabel ke kiri atau kanan untuk melihat seluruh kolom.
          </p>
        </div>

        <div className="overflow-x-auto md:overflow-auto md:max-h-[70vh] print-table-wrap">
          <table className="w-full min-w-[880px] table-fixed text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
              <tr>
                <th className="w-[10%] px-3 py-3 font-semibold text-left">Kode</th>
                <th className="w-[27%] px-3 py-3 font-semibold text-left">Indikator</th>
                <th className="w-[10%] px-3 py-3 font-semibold text-right">{labelTahunLalu}</th>
                <th className="w-[15%] px-3 py-3 font-semibold text-left">{labelTahunIni}</th>
                <th className="w-[12%] px-3 py-3 font-semibold text-right">Naik / Turun</th>
                <th className="w-[10%] px-3 py-3 font-semibold text-center">Capaian</th>
                <th className="w-[16%] px-3 py-3 font-semibold text-left">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => {
                  const rowKey = `${item.kode}-${item.nama}`;
                  const codeInfo = parseIndicatorCode(item.kode);
                  const indentDepth = sortMode === 'kode' && codeInfo ? Math.min(2, codeInfo.depth) : 0;
                  const trend = getEffectiveTrend(item);
                  const deltaText = getEffectiveDeltaText(item);
                  const skorPct = Math.max(0, Math.min(100, Number(item.skor) || 0));
                  const laluPct =
                    item.skorLalu !== undefined && Number.isFinite(item.skorLalu)
                      ? Math.max(0, Math.min(100, item.skorLalu))
                      : null;
                  const hasDetail = Boolean(item.definisiCapaian || item.akar || item.rentangNilai);
                  const isExpanded = expandedRow === rowKey;

                  return (
                    <tr
                      key={rowKey}
                      onClick={() => hasDetail && setExpandedRow(isExpanded ? null : rowKey)}
                      className={`align-top transition-colors ${
                        hasDetail ? 'hover:bg-slate-50/80 cursor-pointer' : 'hover:bg-slate-50/40'
                      }`}
                    >
                      <td className="px-3 py-3 font-mono font-semibold text-brand-700">
                        <div className={indentDepth > 0 ? 'pl-2 flex items-start gap-1' : ''}>
                          {indentDepth > 0 && (
                            <span className="text-slate-400 shrink-0" aria-hidden="true">
                              ↳
                            </span>
                          )}
                          <span className="break-words">{item.kode}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <p className="font-semibold text-slate-900 leading-snug text-justify break-words">
                          {item.nama}
                        </p>
                        {item.rentangNilai && (
                          <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                            Rentang: {item.rentangNilai}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500">
                        {formatScore(item.skorLalu, item.satuan)}
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                          <span className="font-bold text-slate-900">
                            {formatScore(item.skor, item.satuan)}
                          </span>
                          {laluPct !== null && (
                            <span className="text-[10.5px] text-slate-400">
                              vs {formatScore(item.skorLalu, item.satuan)}
                            </span>
                          )}
                        </div>
                        <div className="relative h-1.5 w-full rounded-full bg-slate-100 mt-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              item.status === 'Baik'
                                ? 'bg-emerald-600'
                                : item.status === 'Sedang'
                                  ? 'bg-amber-500'
                                  : 'bg-rose-600'
                            }`}
                            style={{ width: `${skorPct}%` }}
                          />
                          {laluPct !== null && (
                            <span
                              title={`Skor ${labelTahunLalu}: ${formatScore(item.skorLalu, item.satuan)}`}
                              className="absolute top-0 bottom-0 w-0.5 bg-slate-900/70"
                              style={{ left: `${laluPct}%` }}
                            />
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right">
                        {trend === 'naik' && (
                          <span className="inline-flex items-center justify-end gap-1 font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                            <span>{deltaText}</span>
                          </span>
                        )}
                        {trend === 'turun' && (
                          <span className="inline-flex items-center justify-end gap-1 font-mono tabular-nums font-bold text-rose-700 whitespace-nowrap">
                            <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                            <span>{deltaText}</span>
                          </span>
                        )}
                        {trend === 'tetap' && (
                          <span className="inline-flex items-center justify-end gap-1 font-mono tabular-nums font-semibold text-slate-600 whitespace-nowrap">
                            <Minus className="w-3.5 h-3.5 shrink-0" />
                            <span>Tetap</span>
                          </span>
                        )}
                        {trend === 'unknown' && (
                          <span className="font-mono tabular-nums text-slate-400">-</span>
                        )}
                        {trend !== 'unknown' && (
                          <span className="block text-[10.5px] font-medium text-slate-500 mt-0.5">
                            {trend === 'naik' ? 'Meningkat' : trend === 'turun' ? 'Menurun' : 'Stabil'}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3 text-center">
                        <StatusText status={item.status} />
                      </td>

                      <td className="px-3 py-3 text-slate-600">
                        <div className={isExpanded ? '' : 'line-clamp-2'}>
                          <FormattedCellText
                            text={item.definisiCapaian || item.akar}
                            placeholder="-"
                            align="justify"
                            className="text-[11.5px] text-slate-600 leading-relaxed"
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Tidak ada indikator yang sesuai dengan filter atau pencarian Anda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 no-print">
          <span>
            Menampilkan <strong className="text-slate-700 font-mono tabular-nums">{filteredItems.length}</strong> dari{' '}
            <strong className="text-slate-700 font-mono tabular-nums">{stats.total}</strong> indikator
            {' · '}
            <span className="font-medium text-slate-600">
              ARAPENA | Analisis Rapor Pendidikan {school.name}
            </span>
          </span>
          {stats.hasAnyDelta && (
            <span>Garis vertikal hitam pada bar skor menandai posisi {labelTahunLalu.toLowerCase()}.</span>
          )}
        </div>
      </div>
    </div>
  );
}
