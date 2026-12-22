import { useMemo, useState } from 'react';
import { BarChart3, BookOpen, Printer, Search } from 'lucide-react';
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
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { IndicatorItem, PageId, SchoolProfile, StatusFilter } from '../types/arapena';
import { findKamusIndikator } from '../utils/excelUtils';
import { parseIndicatorCode } from '../utils/hierarchyUtils';
import { EditableFormattedCell, FormattedCellText } from '../components/FormattedCellText';
import { StatusText } from '../components/StatusText';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';
import { buildPbdDocumentFilename, printWithDocumentName } from '../utils/printUtils';

interface AnalisisViewProps {
  indicators: IndicatorItem[];
  school?: SchoolProfile;
  tahun?: string;
  savingDb?: boolean;
  onUpdateIndicatorAkar: (kode: string, nama: string, akar: string) => void;
  onOpenKamus: () => void;
  onSaveDb?: () => void;
  onNavigate: (page: PageId) => void;
}

export function AnalisisView({
  indicators,
  school,
  tahun = '2026',
  savingDb = false,
  onUpdateIndicatorAkar,
  onOpenKamus,
  onSaveDb,
  onNavigate,
}: AnalisisViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return indicators.filter((item) => {
      const matchStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchQ =
        !q ||
        item.kode.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        (item.akar || '').toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [indicators, statusFilter, query]);

  const sortedForAkar = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        const diff = (Number(a.skor) || 0) - (Number(b.skor) || 0);
        if (diff !== 0) return diff;
        return a.kode.localeCompare(b.kode);
      }),
    [filtered]
  );

  const getBarColor = (status: string) =>
    status === 'Baik' ? '#16a34a' : status === 'Sedang' ? '#d97706' : '#dc2626';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 no-print">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full overflow-x-auto">
            {(['ALL', 'Baik', 'Sedang', 'Kurang'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'ALL' ? 'Semua' : st}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode atau indikator..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs outline-none focus:border-brand-600 w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenKamus}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 px-3 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Kamus Indikator</span>
          </button>
          <button
            type="button"
            onClick={() =>
              printWithDocumentName(
                buildPbdDocumentFilename(school?.npsn, school?.name, tahun)
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
          {onSaveDb && <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />}
        </div>
      </div>

      {indicators.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <BarChart3 className="w-9 h-9 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">
            Data Rapor Pendidikan belum tersedia
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Silakan unggah file Excel Rapor Pendidikan pada halaman Upload Rapor untuk menampilkan
            grafik perbandingan, profil keseimbangan mutu, dan tabel refleksi akar masalah.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="mt-5 inline-flex items-center gap-2 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-4 py-2.5 rounded-lg cursor-pointer"
          >
            Buka Upload Rapor
          </button>
        </div>
      ) : (
        <>
          {/* Indicator Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => (
              <div
                key={`${item.kode}-${item.nama}`}
                className="bg-white rounded-xl p-5 border border-slate-200"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-xs font-semibold text-slate-600">{item.kode}</span>
                  <StatusText status={item.status} />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 line-clamp-2">{item.nama}</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                    {item.skor}
                  </span>
                  <span className="text-xs text-slate-400">{item.satuan || 'poin'}</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-3">
                  <div
                    className={`h-full rounded-full ${
                      item.status === 'Baik'
                        ? 'bg-emerald-600'
                        : item.status === 'Sedang'
                          ? 'bg-amber-500'
                          : 'bg-rose-600'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, Number(item.skor) || 0))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Dual Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-bold text-slate-900">Perbandingan Skor Indikator</h3>
                <span className="text-xs text-slate-400 shrink-0">Skala 0 – 100</span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={filtered} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="kode"
                      tick={{ fontSize: 12, fill: '#475569' }}
                      axisLine={{ stroke: '#cbd5e1' }}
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
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                      }}
                    />
                    <Bar dataKey="skor" radius={[6, 6, 0, 0]} maxBarSize={44}>
                      {filtered.map((entry) => (
                        <Cell key={`${entry.kode}-${entry.nama}`} fill={getBarColor(entry.status)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-bold text-slate-900">Profil Keseimbangan Mutu</h3>
                <span className="text-xs text-slate-400 shrink-0">{filtered.length} indikator</span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={filtered.slice(0, 10)}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="kode" tick={{ fontSize: 11, fill: '#475569' }} />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                    />
                    <Radar
                      name="Skor"
                      dataKey="skor"
                      stroke="#8b2fc9"
                      fill="#8b2fc9"
                      fillOpacity={0.22}
                    />
                    <Tooltip
                      contentStyle={{
                        fontSize: '12px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Akar Masalah Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Identifikasi dan Refleksi Akar Masalah
              </h3>
              <span className="text-xs text-slate-500">
                Diurutkan dari skor terkecil · Klik akar masalah untuk menyunting
              </span>
            </div>

            {/* Desktop table-fixed dengan judul tabel tetap terlihat saat scroll */}
            <div className="hidden md:block max-h-[70vh] overflow-auto print:max-h-none print:overflow-visible">
              <table className="w-full table-fixed text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
                  <tr>
                    <th className="w-[8%] px-2.5 py-3 text-center">Kode</th>
                    <th className="w-[20%] px-3 py-3 text-center">Indikator Prioritas</th>
                    <th className="w-[28%] px-3 py-3 text-center">Definisi</th>
                    <th className="w-[8%] px-2 py-3 text-center">Skor</th>
                    <th className="w-[9%] px-2 py-3 text-center">Status</th>
                    <th className="w-[27%] px-3 py-3 text-center">Akar Masalah Teridentifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {sortedForAkar.map((item) => {
                    const ref = findKamusIndikator(item.kode);
                    const codeInfo = parseIndicatorCode(item.kode);
                    const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                    return (
                      <tr key={`${item.kode}-${item.nama}`} className="hover:bg-slate-50 align-top">
                        <td className="px-2.5 py-3 font-mono text-xs font-semibold text-brand-700">
                          <div
                            className={
                              indentDepth > 0
                                ? 'pl-2 border-l-2 border-brand-200 flex items-start gap-1'
                                : ''
                            }
                          >
                            {indentDepth > 0 && (
                              <span className="text-brand-600 shrink-0">↳</span>
                            )}
                            <span className="break-words">{item.kode}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold text-slate-900">
                          <FormattedCellText
                            text={item.nama}
                            align="justify"
                            indentDepth={indentDepth}
                            className="text-xs font-semibold text-slate-900"
                          />
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-600 leading-relaxed text-justify break-words">
                          {ref ? ref.deskripsi : 'Keterangan tidak tersedia di kamus lokal.'}
                        </td>
                        <td className="px-2 py-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900">
                          {item.skor}
                          {item.satuan}
                        </td>
                        <td className="px-2 py-3 text-center">
                          <StatusText status={item.status} />
                        </td>
                        <td className="px-2.5 py-3">
                          <EditableFormattedCell
                            value={item.akar || ''}
                            placeholder="Tuliskan refleksi akar masalah..."
                            align="justify"
                            textClassName="text-slate-700"
                            onSave={(next) => onUpdateIndicatorAkar(item.kode, item.nama, next)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards tanpa scroll */}
            <div className="md:hidden divide-y divide-slate-200">
              {sortedForAkar.map((item) => {
                const ref = findKamusIndikator(item.kode);
                const codeInfo = parseIndicatorCode(item.kode);
                const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                return (
                  <div key={`${item.kode}-${item.nama}`} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-brand-700">
                        {indentDepth > 0 ? `↳ ${item.kode}` : item.kode}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {item.skor}
                          {item.satuan}
                        </span>
                        <StatusText status={item.status} />
                      </div>
                    </div>
                    <FormattedCellText
                      text={item.nama}
                      align="justify"
                      indentDepth={indentDepth}
                      className="text-xs font-semibold text-slate-900"
                    />
                    <p className="text-slate-600 text-justify leading-relaxed">
                      {ref ? ref.deskripsi : 'Keterangan tidak tersedia di kamus lokal.'}
                    </p>
                    <div className="pt-1 border-t border-slate-100">
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Akar Masalah Teridentifikasi
                      </div>
                      <EditableFormattedCell
                        value={item.akar || ''}
                        placeholder="Tuliskan refleksi akar masalah..."
                        align="justify"
                        textClassName="text-slate-700"
                        onSave={(next) => onUpdateIndicatorAkar(item.kode, item.nama, next)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
