import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Package,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { KamusArkasItem, KamusBarangItem } from '../types/arapena';
import {
  downloadKamusArkasTemplate,
  downloadKamusBarangTemplate,
  formatRupiah,
  parseKamusArkasExcelFile,
  parseKamusBarangExcelFile,
  type ParsedKamusArkasResult,
  type ParsedKamusBarangResult,
} from '../utils/excelUtils';

interface AdminArkasViewProps {
  tahun?: string;
  arkasItems: KamusArkasItem[];
  customArkasCount: number;
  barangItems: KamusBarangItem[];
  customBarangCount: number;
  onImportArkas: (result: ParsedKamusArkasResult) => void | Promise<void>;
  onResetArkas: () => void | Promise<void>;
  onImportBarang: (result: ParsedKamusBarangResult) => void | Promise<void>;
  onResetBarang: () => void | Promise<void>;
  onImportError: (msg: string) => void;
}

const JENIS_OPTIONS = ['ALL', 'Jasa', 'Modal', 'Pegawai'] as const;

export function AdminArkasView({
  tahun = '2026',
  arkasItems,
  customArkasCount,
  barangItems,
  customBarangCount,
  onImportArkas,
  onResetArkas,
  onImportBarang,
  onResetBarang,
  onImportError,
}: AdminArkasViewProps) {
  const [subTab, setSubTab] = useState<'arkas' | 'barang'>('arkas');
  const [arkasQuery, setArkasQuery] = useState('');
  const [arkasJenis, setArkasJenis] = useState<string>('ALL');
  const [arkasSnp, setArkasSnp] = useState<string>('ALL');
  const [barangQuery, setBarangQuery] = useState('');
  const [barangJenis, setBarangJenis] = useState<string>('ALL');
  const [importingArkas, setImportingArkas] = useState(false);
  const [importingBarang, setImportingBarang] = useState(false);

  const arkasFileRef = useRef<HTMLInputElement | null>(null);
  const barangFileRef = useRef<HTMLInputElement | null>(null);

  const snpOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const item of arkasItems) {
      if (item.snp?.trim()) unique.add(item.snp.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'id'));
  }, [arkasItems]);

  const filteredArkas = useMemo(() => {
    const q = arkasQuery.trim().toLowerCase();
    return arkasItems.filter((item) => {
      if (arkasJenis !== 'ALL' && item.jenis !== arkasJenis) return false;
      if (arkasSnp !== 'ALL' && item.snp !== arkasSnp) return false;
      if (!q) return true;
      return (
        item.kode.toLowerCase().includes(q) ||
        (item.kodeBarang || '').toLowerCase().includes(q) ||
        item.snp.toLowerCase().includes(q) ||
        item.komponen.toLowerCase().includes(q) ||
        item.uraian.toLowerCase().includes(q) ||
        (item.satuan || '').toLowerCase().includes(q)
      );
    });
  }, [arkasItems, arkasQuery, arkasJenis, arkasSnp]);

  const filteredBarang = useMemo(() => {
    const q = barangQuery.trim().toLowerCase();
    return barangItems.filter((item) => {
      if (barangJenis !== 'ALL' && item.jenis !== barangJenis) return false;
      if (!q) return true;
      return (
        item.kodeBarang.toLowerCase().includes(q) ||
        item.namaBarang.toLowerCase().includes(q) ||
        (item.rekeningBelanja || '').toLowerCase().includes(q) ||
        (item.kodeArkas || '').toLowerCase().includes(q) ||
        (item.kategori || '').toLowerCase().includes(q)
      );
    });
  }, [barangItems, barangQuery, barangJenis]);

  const handleImportArkasFile = async (file: File) => {
    setImportingArkas(true);
    try {
      const res = await parseKamusArkasExcelFile(file);
      await onImportArkas(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel Kode ARKAS.';
      onImportError(msg);
    } finally {
      setImportingArkas(false);
    }
  };

  const handleImportBarangFile = async (file: File) => {
    setImportingBarang(true);
    try {
      const res = await parseKamusBarangExcelFile(file);
      await onImportBarang(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel Kode Barang.';
      onImportError(msg);
    } finally {
      setImportingBarang(false);
    }
  };

  const renderJenisBadge = (jenis: string) => {
    if (jenis === 'Modal') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (jenis === 'Pegawai') {
      return 'bg-slate-100 text-slate-700 border-slate-200';
    }
    return 'bg-brand-50 text-brand-700 border-brand-200';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-xl sidebar-surface text-white p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-brand-200">Panel Admin Dinas</p>
          <h2 className="text-xl font-bold mt-1">Referensi Kode ARKAS</h2>
          <p className="text-xs text-brand-100/85 mt-1">
            Telusuri daftar kode kegiatan ARKAS dan kode barang Modal &amp; Jasa tahun {tahun}
            {subTab === 'arkas' && customArkasCount > 0
              ? ` · ${customArkasCount} kode ARKAS dari Excel tersimpan`
              : ''}
            {subTab === 'barang' && customBarangCount > 0
              ? ` · ${customBarangCount} kode barang dari Excel tersimpan`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          {subTab === 'arkas' ? (
            <>
              <button
                type="button"
                onClick={downloadKamusArkasTemplate}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template Excel</span>
              </button>
              {customArkasCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onResetArkas()}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-rose-500/80 border border-white/20 text-white font-semibold text-xs px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                disabled={importingArkas}
                onClick={() => arkasFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 bg-white text-slate-900 hover:bg-slate-100 font-semibold text-xs px-4 py-2 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{importingArkas ? 'Menyimpan...' : 'Import Excel'}</span>
              </button>
              <input
                ref={arkasFileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportArkasFile(file);
                  e.target.value = '';
                }}
              />
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={downloadKamusBarangTemplate}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template Excel</span>
              </button>
              {customBarangCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onResetBarang()}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-rose-500/80 border border-white/20 text-white font-semibold text-xs px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                disabled={importingBarang}
                onClick={() => barangFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 bg-white text-slate-900 hover:bg-slate-100 font-semibold text-xs px-4 py-2 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{importingBarang ? 'Menyimpan...' : 'Import Excel'}</span>
              </button>
              <input
                ref={barangFileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportBarangFile(file);
                  e.target.value = '';
                }}
              />
            </>
          )}
        </div>
      </div>

      {/* Sub-tab switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('arkas')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'arkas'
              ? 'bg-brand-700 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Kode ARKAS ({arkasItems.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('barang')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'barang'
              ? 'bg-brand-700 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Kode Barang Modal &amp; Jasa ({barangItems.length})</span>
        </button>
      </div>

      {subTab === 'arkas' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col gap-3">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={arkasQuery}
                  onChange={(e) => setArkasQuery(e.target.value)}
                  placeholder="Cari kode ARKAS, kode barang, SNP, komponen, atau uraian kegiatan..."
                  className="w-full pl-9 pr-9 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
                />
                {arkasQuery && (
                  <button
                    type="button"
                    onClick={() => setArkasQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg max-w-full overflow-x-auto">
                  {JENIS_OPTIONS.map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setArkasJenis(j)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        arkasJenis === j
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {j === 'ALL' ? 'Semua' : j}
                    </button>
                  ))}
                </div>

                <select
                  value={arkasSnp}
                  onChange={(e) => setArkasSnp(e.target.value)}
                  aria-label="Filter SNP"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white text-slate-700 outline-none focus:border-brand-600 max-w-full"
                >
                  <option value="ALL">Semua SNP</option>
                  {snpOptions.map((snp) => (
                    <option key={snp} value={snp}>
                      {snp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Menampilkan <strong className="text-slate-800">{filteredArkas.length}</strong> dari{' '}
                <strong className="text-slate-800">{arkasItems.length}</strong> kode ARKAS
              </span>
              {(arkasQuery || arkasJenis !== 'ALL' || arkasSnp !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setArkasQuery('');
                    setArkasJenis('ALL');
                    setArkasSnp('ALL');
                  }}
                  className="font-semibold text-brand-700 hover:text-brand-800 cursor-pointer"
                >
                  Reset filter
                </button>
              )}
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-auto max-h-[68vh]">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4 w-32">Kode ARKAS</th>
                  <th className="py-3 px-4 w-36">Kode Barang</th>
                  <th className="py-3 px-4 w-48">SNP &amp; Komponen</th>
                  <th className="py-3 px-4 w-24">Jenis</th>
                  <th className="py-3 px-4">Uraian Kegiatan</th>
                  <th className="py-3 px-4 w-36 text-right">Satuan / Harga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredArkas.map((item, idx) => (
                  <tr
                    key={`${item.kode}-${item.kodeBarang || ''}-${idx}`}
                    className="hover:bg-slate-50/80 transition-colors align-top"
                  >
                    <td className="py-3 px-4 text-slate-400 font-mono tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-brand-700 tabular-nums whitespace-nowrap">
                      {item.kode}
                    </td>
                    <td className="py-3 px-4">
                      {item.kodeBarang ? (
                        <span className="inline-block font-mono text-[11px] font-medium text-brand-700 bg-brand-50 border border-brand-100 px-1.5 py-0.5 rounded tabular-nums break-all">
                          {item.kodeBarang}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800">{item.snp}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {item.komponen}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${renderJenisBadge(
                          item.jenis
                        )}`}
                      >
                        {item.jenis}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 leading-relaxed">{item.uraian}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {item.harga ? (
                        <>
                          <p className="font-mono font-medium text-slate-800 tabular-nums">
                            {formatRupiah(item.harga)}
                          </p>
                          {item.satuan && (
                            <p className="text-[11px] text-slate-500 mt-0.5">/ {item.satuan}</p>
                          )}
                        </>
                      ) : item.satuan ? (
                        <span className="text-slate-600">{item.satuan}</span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredArkas.length && (
              <div className="py-12 px-4 text-center text-xs text-slate-500">
                Tidak ada kode ARKAS yang cocok dengan pencarian Anda.
              </div>
            )}
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-slate-200">
            {filteredArkas.map((item, idx) => (
              <div key={`${item.kode}-${item.kodeBarang || ''}-${idx}`} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-brand-700 tabular-nums">
                      {item.kode}
                    </span>
                    <span
                      className={`text-[10.5px] font-medium px-1.5 py-0.5 rounded border ${renderJenisBadge(
                        item.jenis
                      )}`}
                    >
                      {item.jenis}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                    #{idx + 1}
                  </span>
                </div>

                <p className="text-xs text-slate-800 leading-relaxed break-words">{item.uraian}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span>
                    <strong className="text-slate-700">{item.snp}</strong> · {item.komponen}
                  </span>
                </div>

                {(item.kodeBarang || item.harga || item.satuan) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    {item.kodeBarang ? (
                      <span className="font-mono text-brand-700 bg-brand-50 border border-brand-100 px-1.5 py-0.5 rounded break-all">
                        Barang: {item.kodeBarang}
                      </span>
                    ) : (
                      <span />
                    )}
                    {(item.harga || item.satuan) && (
                      <span className="font-mono text-slate-700 tabular-nums">
                        {item.harga ? formatRupiah(item.harga) : ''}
                        {item.satuan ? ` / ${item.satuan}` : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {!filteredArkas.length && (
              <div className="py-10 px-4 text-center text-xs text-slate-500">
                Tidak ada kode ARKAS yang cocok dengan pencarian Anda.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col gap-3">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={barangQuery}
                  onChange={(e) => setBarangQuery(e.target.value)}
                  placeholder="Cari kode barang, nama barang, rekening belanja, kode ARKAS, atau kategori..."
                  className="w-full pl-9 pr-9 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
                />
                {barangQuery && (
                  <button
                    type="button"
                    onClick={() => setBarangQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg max-w-full overflow-x-auto self-start lg:self-auto">
                {JENIS_OPTIONS.map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setBarangJenis(j)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      barangJenis === j
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {j === 'ALL' ? 'Semua' : j}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Menampilkan <strong className="text-slate-800">{filteredBarang.length}</strong> dari{' '}
                <strong className="text-slate-800">{barangItems.length}</strong> kode barang
              </span>
              {(barangQuery || barangJenis !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setBarangQuery('');
                    setBarangJenis('ALL');
                  }}
                  className="font-semibold text-brand-700 hover:text-brand-800 cursor-pointer"
                >
                  Reset filter
                </button>
              )}
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-auto max-h-[68vh]">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4 w-40">Kode Barang</th>
                  <th className="py-3 px-4 w-32">Kode ARKAS</th>
                  <th className="py-3 px-4 w-24">Jenis</th>
                  <th className="py-3 px-4">Nama Barang &amp; Rekening Belanja</th>
                  <th className="py-3 px-4 w-36 text-right">Satuan / Harga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBarang.map((item, idx) => (
                  <tr
                    key={`${item.kodeBarang}-${item.kodeArkas || ''}-${idx}`}
                    className="hover:bg-slate-50/80 transition-colors align-top"
                  >
                    <td className="py-3 px-4 text-slate-400 font-mono tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-brand-700 tabular-nums break-all">
                      {item.kodeBarang}
                    </td>
                    <td className="py-3 px-4">
                      {item.kodeArkas ? (
                        <span className="inline-block font-mono text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded tabular-nums whitespace-nowrap">
                          {item.kodeArkas}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${renderJenisBadge(
                          item.jenis
                        )}`}
                      >
                        {item.jenis}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800 leading-snug">{item.namaBarang}</p>
                      {(item.rekeningBelanja || item.kategori) && (
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {item.rekeningBelanja || item.kategori}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {item.harga ? (
                        <>
                          <p className="font-mono font-medium text-slate-800 tabular-nums">
                            {formatRupiah(item.harga)}
                          </p>
                          {item.satuan && (
                            <p className="text-[11px] text-slate-500 mt-0.5">/ {item.satuan}</p>
                          )}
                        </>
                      ) : item.satuan ? (
                        <span className="text-slate-600">{item.satuan}</span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredBarang.length && (
              <div className="py-12 px-4 text-center text-xs text-slate-500">
                Tidak ada kode barang yang cocok dengan pencarian Anda.
              </div>
            )}
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-slate-200">
            {filteredBarang.map((item, idx) => (
              <div key={`${item.kodeBarang}-${item.kodeArkas || ''}-${idx}`} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-brand-700 tabular-nums break-all">
                      {item.kodeBarang}
                    </span>
                    <span
                      className={`text-[10.5px] font-medium px-1.5 py-0.5 rounded border ${renderJenisBadge(
                        item.jenis
                      )}`}
                    >
                      {item.jenis}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                    #{idx + 1}
                  </span>
                </div>

                <p className="text-xs font-medium text-slate-800 leading-relaxed break-words">
                  {item.namaBarang}
                </p>

                {(item.rekeningBelanja || item.kategori) && (
                  <p className="text-[11px] text-slate-500 leading-snug break-words">
                    {item.rekeningBelanja || item.kategori}
                  </p>
                )}

                {(item.kodeArkas || item.harga || item.satuan) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    {item.kodeArkas ? (
                      <span className="font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                        ARKAS: {item.kodeArkas}
                      </span>
                    ) : (
                      <span />
                    )}
                    {(item.harga || item.satuan) && (
                      <span className="font-mono text-slate-700 tabular-nums">
                        {item.harga ? formatRupiah(item.harga) : ''}
                        {item.satuan ? ` / ${item.satuan}` : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {!filteredBarang.length && (
              <div className="py-10 px-4 text-center text-xs text-slate-500">
                Tidak ada kode barang yang cocok dengan pencarian Anda.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
