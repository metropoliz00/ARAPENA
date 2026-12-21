import { useMemo, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Check, Download, FileSpreadsheet, RotateCcw, Search, Upload, X } from 'lucide-react';
import { KAMUS_INDIKATOR, KAMUS_KODE_ARKAS, KAMUS_KODE_BARANG } from '../data/dictionaries';
import {
  downloadKamusArkasTemplate,
  downloadKamusBarangTemplate,
  formatRupiah,
  parseKamusArkasExcelFile,
  parseKamusBarangExcelFile,
  type ParsedKamusArkasResult,
  type ParsedKamusBarangResult,
} from '../utils/excelUtils';
import type {
  AdminSchool,
  BenahiStatus,
  KamusArkasItem,
  KamusBarangItem,
  PrioritasLevel,
} from '../types/arapena';

interface KamusIndikatorModalProps {
  open: boolean;
  onClose: () => void;
}

export function KamusIndikatorModal({ open, onClose }: KamusIndikatorModalProps) {
  const [query, setQuery] = useState('');
  const [dimensi, setDimensi] = useState('ALL');

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return KAMUS_INDIKATOR.filter((k) => {
      const matchDim = dimensi === 'ALL' || k.dimensi === dimensi;
      const matchQ =
        !q ||
        k.kode.toLowerCase().includes(q) ||
        k.nama.toLowerCase().includes(q) ||
        k.deskripsi.toLowerCase().includes(q);
      return matchDim && matchQ;
    });
  }, [query, dimensi]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[88dvh] flex flex-col overflow-hidden animate-fade-in">
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BookOpen className="w-5 h-5 text-brand-700 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Kamus Kode Indikator Rapor Pendidikan
              </h3>
              <p className="text-xs text-slate-500">
                Referensi Dimensi A, C, D, dan E beserta sub-indikatornya
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup kamus indikator"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode (A.1, D.4) atau nama indikator..."
              className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start max-w-full overflow-x-auto">
            {['ALL', 'Dimensi A', 'Dimensi C', 'Dimensi D', 'Dimensi E'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDimensi(d)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  dimensi === d
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d === 'ALL' ? 'Semua' : d.replace('Dimensi ', '')}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 divide-y divide-slate-200">
          {filtered.map((k) => (
            <div key={k.kode} className="py-3.5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-mono text-xs font-semibold text-brand-700 shrink-0">{k.kode}</span>
                <span className="text-slate-300">·</span>
                <h4 className="text-sm font-semibold text-slate-900 min-w-0">{k.nama}</h4>
                <span className="text-xs text-slate-400 sm:ml-auto whitespace-nowrap">
                  {k.dimensi}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{k.deskripsi}</p>
            </div>
          ))}
          {!filtered.length && (
            <p className="text-xs text-slate-500 text-center py-8">
              Tidak ada indikator yang cocok dengan pencarian Anda.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface KamusArkasModalProps {
  open: boolean;
  tahun?: string;
  items?: KamusArkasItem[];
  customCount?: number;
  onClose: () => void;
  onSelect?: (item: KamusArkasItem) => void;
  onImportExcel?: (result: ParsedKamusArkasResult) => void | Promise<void>;
  onResetCustom?: () => void;
  onImportError?: (msg: string) => void;
}

export function KamusArkasModal({
  open,
  tahun = '2026',
  items = KAMUS_KODE_ARKAS,
  customCount = 0,
  onClose,
  onSelect,
  onImportExcel,
  onResetCustom,
  onImportError,
}: KamusArkasModalProps) {
  const [query, setQuery] = useState('');
  const [jenis, setJenis] = useState('ALL');
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return items.filter((k) => {
      const matchJenis = jenis === 'ALL' || k.jenis === jenis;
      const matchQ =
        !q ||
        k.kode.toLowerCase().includes(q) ||
        k.uraian.toLowerCase().includes(q) ||
        k.komponen.toLowerCase().includes(q) ||
        k.snp.toLowerCase().includes(q);
      return matchJenis && matchQ;
    });
  }, [items, query, jenis]);

  const handleFileChange = async (file: File) => {
    setImporting(true);
    try {
      const res = await parseKamusArkasExcelFile(file);
      await onImportExcel?.(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel Kode ARKAS.';
      onImportError?.(msg);
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[88dvh] flex flex-col overflow-hidden animate-fade-in">
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-brand-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                {onSelect ? 'Pilih Kode Kegiatan ARKAS' : 'Kamus Kode Kegiatan ARKAS (BOSP)'}
              </h3>
              <p className="text-xs text-slate-500">
                Referensi kode, SNP, komponen, dan jenis belanja Modal / Jasa tahun {tahun}
                {customCount > 0 ? ` · ${customCount} kode dari Excel` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup kamus ARKAS"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-3 items-center">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode (05.02.05), SNP, atau uraian kegiatan..."
              className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600 shadow-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-start sm:justify-end">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg max-w-full overflow-x-auto">
              {['ALL', 'Jasa', 'Modal', 'Pegawai'].map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setJenis(j)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    jenis === j
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {j === 'ALL' ? 'Semua' : j}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={downloadKamusArkasTemplate}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Template</span>
            </button>
            {customCount > 0 && onResetCustom && (
              <button
                type="button"
                onClick={onResetCustom}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{importing ? 'Membaca...' : 'Import Excel'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileChange(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="overflow-y-auto flex-1 divide-y divide-slate-200 px-5">
          {filtered.map((k) => (
            <div
              key={`${k.kode}-${k.kodeBarang || ''}-${k.uraian}`}
              className="py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50 -mx-5 px-5 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-brand-700 tabular-nums">
                    {k.kode}
                  </span>
                  {k.kodeBarang && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-[11px] font-medium text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded">
                        {k.kodeBarang}
                      </span>
                    </>
                  )}
                  <span className="text-slate-300">·</span>
                  <span className="font-medium text-slate-700">{k.snp}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500">{k.jenis}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500 truncate">{k.komponen}</span>
                </div>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">{k.uraian}</p>
              </div>
              {onSelect && (
                <button
                  type="button"
                  onClick={() => {
                    onSelect(k);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Pilih</span>
                </button>
              )}
            </div>
          ))}
          {!filtered.length && (
            <p className="text-xs text-slate-500 text-center py-8">
              Tidak ada kode ARKAS yang cocok dengan pencarian Anda.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface KamusBarangModalProps {
  open: boolean;
  tahun?: string;
  items?: KamusBarangItem[];
  customCount?: number;
  onClose: () => void;
  onSelect?: (item: KamusBarangItem) => void;
  onImportExcel?: (result: ParsedKamusBarangResult) => void | Promise<void>;
  onResetCustom?: () => void;
  onImportError?: (msg: string) => void;
}

export function KamusBarangModal({
  open,
  tahun = '2026',
  items = KAMUS_KODE_BARANG,
  customCount = 0,
  onClose,
  onSelect,
  onImportExcel,
  onResetCustom,
  onImportError,
}: KamusBarangModalProps) {
  const [query, setQuery] = useState('');
  const [jenis, setJenis] = useState('ALL');
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return items.filter((b) => {
      const matchJenis = jenis === 'ALL' || b.jenis === jenis;
      const matchQ =
        !q ||
        b.kodeBarang.toLowerCase().includes(q) ||
        b.namaBarang.toLowerCase().includes(q) ||
        (b.kodeArkas || '').toLowerCase().includes(q) ||
        (b.kategori || '').toLowerCase().includes(q);
      return matchJenis && matchQ;
    });
  }, [items, query, jenis]);

  const handleFileChange = async (file: File) => {
    setImporting(true);
    try {
      const res = await parseKamusBarangExcelFile(file);
      await onImportExcel?.(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel Kode Barang.';
      onImportError?.(msg);
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[88dvh] flex flex-col overflow-hidden animate-fade-in">
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-brand-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                {onSelect ? 'Pilih Referensi Kode Barang' : 'Referensi Kode Barang ARKAS (BOSP)'}
              </h3>
              <p className="text-xs text-slate-500">
                Daftar kode barang / rekening belanja Modal &amp; Jasa tahun {tahun}
                {customCount > 0 ? ` · ${customCount} kode barang dari Excel` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup kamus kode barang"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-slate-200 bg-brand-50/40 flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs text-slate-600">
            Unggah file Excel <strong>Kode Barang / Rekening Modal &amp; Jasa</strong> agar tersimpan
            di database dan otomatis sesuai dengan kegiatan ARKAS terkait.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadKamusBarangTemplate}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Template</span>
            </button>
            {customCount > 0 && onResetCustom && (
              <button
                type="button"
                onClick={onResetCustom}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Bawaan</span>
              </button>
            )}
            <button
              type="button"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{importing ? 'Menyimpan...' : 'Import Excel Kode Barang'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileChange(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode barang (5.1.02..., 5.2.05...), nama barang, atau kode ARKAS..."
              className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start max-w-full overflow-x-auto">
            {['ALL', 'Jasa', 'Modal', 'Pegawai'].map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setJenis(j)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  jenis === j
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {j === 'ALL' ? 'Semua' : j}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto flex-1 divide-y divide-slate-200 px-5">
          {filtered.map((b) => (
            <div
              key={`${b.kodeBarang}-${b.namaBarang}-${b.kodeArkas || ''}`}
              className="py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50 -mx-5 px-5 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-brand-700 tabular-nums">
                    {b.kodeBarang}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="font-medium text-slate-700">{b.jenis}</span>
                  {b.satuan && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">{b.satuan}</span>
                    </>
                  )}
                  {b.harga && b.harga > 0 ? (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-slate-600">{formatRupiah(b.harga)}</span>
                    </>
                  ) : null}
                  {b.kodeArkas && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-[11px] font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded">
                        ARKAS {b.kodeArkas}
                      </span>
                    </>
                  )}
                  {b.kategori && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 truncate">{b.kategori}</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-slate-800 font-medium mt-1 leading-relaxed">
                  {b.namaBarang}
                </p>
                {b.rekeningBelanja && b.rekeningBelanja !== b.namaBarang && (
                  <p className="text-[11px] text-slate-500 mt-0.5">{b.rekeningBelanja}</p>
                )}
              </div>
              {onSelect && (
                <button
                  type="button"
                  onClick={() => {
                    onSelect(b);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Pilih</span>
                </button>
              )}
            </div>
          ))}
          {!filtered.length && (
            <p className="text-xs text-slate-500 text-center py-8">
              Tidak ada kode barang yang cocok dengan pencarian Anda.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface AddBenahiModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (item: {
    indikator: string;
    akar: string;
    program: string;
    inspirasi: string;
    tautan: string;
    prioritas: PrioritasLevel;
    status: BenahiStatus;
  }) => void;
}

export function AddBenahiModal({ open, onClose, onSave }: AddBenahiModalProps) {
  const [indikator, setIndikator] = useState('');
  const [akar, setAkar] = useState('');
  const [program, setProgram] = useState('');
  const [inspirasi, setInspirasi] = useState('');
  const [tautan, setTautan] = useState('https://guru.kemdikbud.go.id/');
  const [prioritas, setPrioritas] = useState<PrioritasLevel>('Tinggi');
  const [status, setStatus] = useState<BenahiStatus>('Direncanakan');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!indikator.trim() || !program.trim()) return;
    onSave({
      indikator: indikator.trim(),
      akar: akar.trim(),
      program: program.trim(),
      inspirasi: inspirasi.trim(),
      tautan: tautan.trim() || 'https://guru.kemdikbud.go.id/',
      prioritas,
      status,
    });
    setIndikator('');
    setAkar('');
    setProgram('');
    setInspirasi('');
    setPrioritas('Tinggi');
    setStatus('Direncanakan');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 animate-fade-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">Tambah Program Benahi</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Indikator Terkait
            </label>
            <input
              type="text"
              value={indikator}
              onChange={(e) => setIndikator(e.target.value)}
              placeholder="Contoh: A.1 Kemampuan Literasi"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Akar Masalah</label>
            <textarea
              rows={2}
              value={akar}
              onChange={(e) => setAkar(e.target.value)}
              placeholder="Uraikan akar masalah dari hasil refleksi..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kegiatan Benahi
            </label>
            <textarea
              rows={2}
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder="Tuliskan rencana aksi perbaikan..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Inspirasi Kegiatan Benahi
            </label>
            <textarea
              rows={2}
              value={inspirasi}
              onChange={(e) => setInspirasi(e.target.value)}
              placeholder="Contoh pelaksanaan atau referensi implementasi..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prioritas</label>
              <select
                value={prioritas}
                onChange={(e) => setPrioritas(e.target.value as PrioritasLevel)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
              >
                <option value="Tinggi">Tinggi</option>
                <option value="Sedang">Sedang</option>
                <option value="Rendah">Rendah</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BenahiStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
              >
                <option value="Direncanakan">Direncanakan</option>
                <option value="Berjalan">Berjalan</option>
                <option value="Selesai">Selesai</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tautan Referensi
            </label>
            <input
              type="url"
              value={tautan}
              onChange={(e) => setTautan(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 cursor-pointer"
            >
              Simpan Program
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddSchoolModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (school: AdminSchool) => void;
}

export function AddSchoolModal({ open, onClose, onSave }: AddSchoolModalProps) {
  const [npsn, setNpsn] = useState('');
  const [name, setName] = useState('');
  const [kec, setKec] = useState('');
  const [akreditasi, setAkreditasi] = useState<'A' | 'B' | 'C'>('B');
  const [kepsek, setKepsek] = useState('');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!npsn.trim() || !name.trim()) return;
    onSave({
      npsn: npsn.trim(),
      name: name.trim(),
      kec: kec.trim(),
      kepsek: kepsek.trim(),
      akreditasi,
      status: 'Aktif',
      progress: 0,
    });
    setNpsn('');
    setName('');
    setKepsek('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 animate-fade-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">Tambah Sekolah Binaan</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN</label>
            <input
              type="text"
              value={npsn}
              onChange={(e) => setNpsn(e.target.value)}
              placeholder="Contoh: 20504760"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono outline-none focus:border-brand-600"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masukkan nama sekolah"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kecamatan</label>
              <input
                type="text"
                value={kec}
                onChange={(e) => setKec(e.target.value)}
                placeholder="Kecamatan"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Akreditasi</label>
              <select
                value={akreditasi}
                onChange={(e) => setAkreditasi(e.target.value as 'A' | 'B' | 'C')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
              >
                <option value="A">A (Unggul)</option>
                <option value="B">B (Baik)</option>
                <option value="C">C (Cukup)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kepala Sekolah
            </label>
            <input
              type="text"
              value={kepsek}
              onChange={(e) => setKepsek(e.target.value)}
              placeholder="Nama Kepala Sekolah"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 cursor-pointer"
            >
              Simpan Sekolah
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
