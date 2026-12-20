import {
  ArrowRight,
  BarChart2,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  FileSpreadsheet,
  Flame,
  Layers,
  LineChart,
  ListChecks,
  School,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppState, PageId } from '../types/arapena';
import { formatRupiah } from '../utils/excelUtils';

interface DashboardViewProps {
  state: AppState;
  onNavigate: (page: PageId) => void;
}

export function DashboardView({
  state,
  onNavigate,
}: DashboardViewProps) {
  const { indicators, benahi, rkjm, rkjp, rkt, arkas, school, adminSettings } = state;

  if (school.role === 'Admin Dinas') {
    const totalSchools = state.adminSchools.length;
    const totalUsers = state.users?.length || 0;
    return (
      <div className="space-y-6">
        {adminSettings.pengumuman && (
          <div className="rounded-2xl border border-brand-200/80 bg-gradient-to-r from-purple-50 via-brand-50 to-indigo-50 px-5 py-4 text-sm text-brand-900 shadow-sm flex items-start sm:items-center gap-3 animate-fade-in">
            <div className="p-1.5 rounded-lg bg-brand-700 text-white shrink-0 shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="font-bold text-brand-950">Pengumuman Dinas: </span>
              <span className="text-brand-900">{adminSettings.pengumuman}</span>
            </div>
          </div>
        )}

        {/* Banner with gradient depth & lively elements */}
        <div className="rounded-2xl bg-gradient-to-r from-[#4c176d] via-[#5d1c87] to-[#7322a8] text-white p-6 sm:p-8 relative overflow-hidden shadow-xl shadow-purple-950/15 animate-fade-in">
          <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-2xl pointer-events-none -mr-20 -mt-20" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-brand-200">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Panel Administrator Dinas Pendidikan</span>
                <span className="text-white/40">·</span>
                <span className="font-mono">Tahun {adminSettings.tahun || '2026'}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {adminSettings.instansi || 'Dinas Pendidikan Kabupaten'}
              </h2>
              <p className="text-sm text-brand-100/90 leading-relaxed">
                Kelola data satuan pendidikan, pantau rekapitulasi capaian Rapor Pendidikan dan progres Perencanaan Berbasis Data (PBD) seluruh sekolah binaan secara terpusat.
              </p>
            </div>
            <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('admin-monitoring')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-brand-950 hover:bg-brand-50 text-xs font-bold shadow-md transition-all duration-200 cursor-pointer hover:shadow-lg active:scale-95"
              >
                <span>Monitoring PBD</span>
                <ArrowRight className="w-4 h-4 text-brand-700" />
              </button>
            </div>
          </div>
        </div>

        {/* KPI Row with staggered animations & hover elevation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-1 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-brand-600 to-purple-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Sekolah Binaan</p>
              <div className="w-8 h-8 rounded-lg bg-purple-50 text-brand-700 flex items-center justify-center transition-transform group-hover:scale-110">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums tracking-tight">{totalSchools}</p>
            <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Satuan pendidikan aktif</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-2 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-600 to-blue-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Akun Pengguna</p>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center transition-transform group-hover:scale-110">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-indigo-700 font-mono tabular-nums tracking-tight">{totalUsers}</p>
            <p className="text-xs text-slate-500 mt-1.5">Operator &amp; Kepala Sekolah</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-3 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tahun Anggaran</p>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center transition-transform group-hover:scale-110">
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums tracking-tight">{adminSettings.tahun || '2026'}</p>
            <p className="text-xs text-slate-500 mt-1.5">Periode anggaran aktif</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-4 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-600 to-teal-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Status Database</p>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center transition-transform group-hover:scale-110">
                <Database className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-2xl font-bold text-emerald-700 tracking-tight">Tersinkron</p>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">Sistem siap digunakan</p>
          </div>
        </div>

        {/* Quick Management Cards with interactive hover & icon micro-animation */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div
            onClick={() => onNavigate('admin-sekolah')}
            className="bg-white rounded-2xl p-6 border border-slate-200/80 hover:border-brand-400 card-interactive cursor-pointer group animate-fade-in delay-2 relative overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-brand-700 flex items-center justify-center font-bold mb-3.5 transition-all duration-300 group-hover:bg-brand-700 group-hover:text-white group-hover:scale-105 shadow-xs">
                <School className="w-6 h-6" />
              </div>
              <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-brand-700 group-hover:translate-x-1 transition-all duration-200" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-brand-700 transition-colors">
              Manajemen Satuan Pendidikan &amp; Akun
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Tambah, perbarui profil NPSN sekolah binaan, atur akreditasi, dan kelola akun pengguna operator serta kepala sekolah.
            </p>
          </div>

          <div
            onClick={() => onNavigate('admin-monitoring')}
            className="bg-white rounded-2xl p-6 border border-slate-200/80 hover:border-emerald-400 card-interactive cursor-pointer group animate-fade-in delay-3 relative overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold mb-3.5 transition-all duration-300 group-hover:bg-emerald-600 group-hover:text-white group-hover:scale-105 shadow-xs">
                <LineChart className="w-6 h-6" />
              </div>
              <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-emerald-700 group-hover:translate-x-1 transition-all duration-200" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
              Monitoring Progres PBD Kabupaten
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Pantau rekapitulasi unggah rapor, progres penyusunan RKJM, RKJP, RKT, dan sinkronisasi belanja ARKAS seluruh satuan pendidikan.
            </p>
          </div>

          <div
            onClick={() => onNavigate('admin-pengaturan')}
            className="bg-white rounded-2xl p-6 border border-slate-200/80 hover:border-amber-400 card-interactive cursor-pointer group animate-fade-in delay-4 relative overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold mb-3.5 transition-all duration-300 group-hover:bg-amber-600 group-hover:text-white group-hover:scale-105 shadow-xs">
                <Settings className="w-6 h-6" />
              </div>
              <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-amber-700 group-hover:translate-x-1 transition-all duration-200" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
              Pengaturan Sistem &amp; Logo Instansi
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Konfigurasi nama instansi Dinas Pendidikan, unggah Logo Kabupaten, Logo Sidebar, tentukan tahun anggaran aktif, dan siaran pengumuman.
            </p>
          </div>

          <div
            onClick={() => onNavigate('cadangan')}
            className="bg-white rounded-2xl p-6 border border-slate-200/80 hover:border-blue-400 card-interactive cursor-pointer group animate-fade-in delay-5 relative overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold mb-3.5 transition-all duration-300 group-hover:bg-blue-600 group-hover:text-white group-hover:scale-105 shadow-xs">
                <Database className="w-6 h-6" />
              </div>
              <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-blue-700 group-hover:translate-x-1 transition-all duration-200" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
              Cadangan &amp; Pemulihan Data
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Ekspor seluruh basis data ke file cadangan lokal atau pulihkan data riwayat perencanaan kapan saja secara aman.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // School View Dashboard
  const avg = indicators.length
    ? (indicators.reduce((acc, i) => acc + (Number(i.skor) || 0), 0) / indicators.length).toFixed(2)
    : '0.00';

  const goodItems = indicators.filter((i) => i.status === 'Baik');
  const goodNames = goodItems
    .slice(0, 3)
    .map((i) => i.kode)
    .join(', ');

  const totalArkas = arkas.reduce(
    (sum, a) => sum + (Number(a.volume) || 0) * (Number(a.harga) || 0),
    0
  );

  const hasIndicators = indicators.length > 0;
  const hasAkar = indicators.some((i) => Boolean(i.akar?.trim()));
  const hasBenahi = benahi.length > 0;
  const hasPlanning = rkjm.length > 0 && ((rkjp?.length || 0) > 0 || rkt.length > 0);
  const hasArkas = arkas.length > 0;

  const progressSteps = [
    {
      label: '1. Identifikasi (Upload Rapor)',
      pct: hasIndicators ? 100 : 0,
      color: 'bg-emerald-600',
      page: 'upload' as PageId,
    },
    {
      label: '2. Refleksi (Akar Masalah)',
      pct: hasAkar ? 100 : hasIndicators ? 50 : 0,
      color: 'bg-emerald-600',
      page: 'analisis' as PageId,
    },
    {
      label: '3. Benahi (RKJM, RKJP & RKT)',
      pct: hasPlanning ? 100 : hasBenahi ? 50 : 0,
      color: 'bg-brand-700',
      page: 'benahi' as PageId,
    },
    {
      label: '4. Sinkronisasi ARKAS',
      pct: hasArkas ? 100 : 0,
      color: 'bg-amber-600',
      page: 'arkas' as PageId,
    },
  ];

  const chartData = indicators.map((i) => ({
    kode: i.kode,
    nama: i.nama,
    skor: Number(i.skor) || 0,
    status: i.status,
  }));

  const getBarColor = (status: string) =>
    status === 'Baik' ? '#16a34a' : status === 'Sedang' ? '#d97706' : '#dc2626';

  return (
    <div className="space-y-6">
      {adminSettings.pengumuman && (
        <div className="rounded-2xl border border-brand-200/80 bg-gradient-to-r from-purple-50 via-brand-50 to-indigo-50 px-5 py-4 text-sm text-brand-900 shadow-sm flex items-start sm:items-center gap-3 animate-fade-in">
          <div className="p-1.5 rounded-lg bg-brand-700 text-white shrink-0 shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="font-bold text-brand-950">Pengumuman Dinas: </span>
            <span className="text-brand-900">{adminSettings.pengumuman}</span>
          </div>
        </div>
      )}

      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#4c176d] via-[#5d1c87] to-[#7322a8] text-white p-6 sm:p-8 relative overflow-hidden shadow-xl shadow-purple-950/15 animate-fade-in">
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-2xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-brand-200">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Tahun Anggaran {adminSettings.tahun || '2026'}</span>
              {adminSettings.instansi && (
                <>
                  <span className="text-white/40">·</span>
                  <span>{adminSettings.instansi}</span>
                </>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white text-balance">
              {school.name ? `Selamat Datang, ${school.name}` : 'Selamat Datang di ARAPENA'}
            </h2>
            <p className="text-sm text-brand-100/90 leading-relaxed">
              Ringkasan capaian Rapor Pendidikan dan progres Perencanaan Berbasis Data (PBD) untuk peningkatan mutu pembelajaran sekolah.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(hasIndicators ? 'benahi' : 'upload')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-brand-950 hover:bg-brand-50 text-xs font-bold shadow-md transition-all duration-200 cursor-pointer hover:shadow-lg active:scale-95"
            >
              <span>{hasIndicators ? 'Lanjutkan Benahi' : 'Unggah Rapor'}</span>
              <ArrowRight className="w-4 h-4 text-brand-700" />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-1 relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 to-indigo-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Rata-rata Capaian</p>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center transition-transform group-hover:scale-110">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums tracking-tight">{avg}</p>
          <p className="text-xs text-slate-500 mt-1.5">
            {indicators.length > 0
              ? `Dari ${indicators.length} indikator prioritas`
              : 'Belum ada data rapor'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-2 relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-600 to-teal-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Kategori Baik</p>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center transition-transform group-hover:scale-110">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-emerald-700 font-mono tabular-nums tracking-tight">
            {goodItems.length} <span className="text-lg font-normal text-slate-400">/ {indicators.length}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1.5 truncate">
            {goodNames || 'Belum ada indikator Baik'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-3 relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-brand-600 to-purple-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Program Benahi</p>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-brand-700 flex items-center justify-center transition-transform group-hover:scale-110">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums tracking-tight">{benahi.length}</p>
          <p className="text-xs text-slate-500 mt-1.5">
            {rkjp?.length || 0} RKJP · {rkt.length} RKT ({adminSettings.tahun || '2026'})
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs card-interactive animate-fade-in delay-4 relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500 rounded-t-2xl opacity-80 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Anggaran ARKAS</p>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center transition-transform group-hover:scale-110">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-brand-700 font-mono tabular-nums tracking-tight truncate">
            {formatRupiah(totalArkas)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {arkas.length} item belanja BOSP Reguler
          </p>
        </div>
      </div>

      {/* Chart + Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs card-interactive flex flex-col animate-fade-in delay-2">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <div className="p-1 rounded-md bg-brand-50 text-brand-700">
                <BarChart2 className="w-4 h-4" />
              </div>
              <span>Ringkasan Capaian Indikator Prioritas</span>
            </h3>
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
              Skala 0 – 100
            </span>
          </div>

          {chartData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="kode"
                    tick={{ fontSize: 12, fill: '#475569', fontWeight: 600 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                      backgroundColor: 'rgba(255, 255, 255, 0.95)',
                      backdropFilter: 'blur(8px)',
                    }}
                    formatter={(value: unknown) => [Number(value).toFixed(2), 'Skor']}
                    labelFormatter={(label) => {
                      const found = chartData.find((c) => c.kode === label);
                      return found ? `${found.kode} · ${found.nama}` : String(label);
                    }}
                  />
                  <Bar dataKey="skor" radius={[8, 8, 0, 0]} maxBarSize={48}>
                    {chartData.map((entry) => (
                      <Cell key={entry.kode} fill={getBarColor(entry.status)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center px-6 py-10 bg-slate-50/70 rounded-xl border border-dashed border-slate-300">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <BarChart2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                Belum ada data Rapor Pendidikan
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Unggah file Excel Rapor Pendidikan pada menu Upload Rapor agar grafik capaian dan rekomendasi benahi terbentuk otomatis.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="mt-4 inline-flex items-center gap-2 bg-gradient-to-r from-brand-700 to-purple-800 hover:opacity-95 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-md transition-all duration-200 cursor-pointer active:scale-95"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Rapor Sekarang</span>
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs card-interactive flex flex-col animate-fade-in delay-3">
          <h3 className="text-sm font-bold text-slate-900 mb-5 flex items-center gap-2">
            <div className="p-1 rounded-md bg-brand-50 text-brand-700">
              <ListChecks className="w-4 h-4" />
            </div>
            <span>Progres Tahapan PBD</span>
          </h3>
          <div className="space-y-4 flex-1">
            {progressSteps.map((step) => (
              <button
                key={step.label}
                type="button"
                onClick={() => onNavigate(step.page)}
                className="w-full text-left group cursor-pointer p-2 rounded-xl hover:bg-slate-50 transition-colors"
              >
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700 group-hover:text-brand-700 transition-colors">
                    {step.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 font-bold">{step.pct}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${step.color}`}
                    style={{ width: `${step.pct}%` }}
                  />
                </div>
              </button>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/80 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Dokumen PBD Resmi</span>
            <button
              type="button"
              onClick={() => onNavigate('dokumen')}
              className="inline-flex items-center gap-1 font-bold text-brand-700 hover:text-brand-900 hover:underline cursor-pointer"
            >
              <span>Buka Dokumen PBD</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
