import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Link2,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  KAMUS_INDIKATOR,
  KAMUS_KODE_ARKAS,
  KAMUS_KODE_BARANG,
  STANDAR_NASIONAL_LIST,
} from '../data/dictionaries';
import {
  downloadKamusArkasTemplate,
  downloadKamusBarangTemplate,
  formatRupiah,
  parseKamusArkasExcelFile,
  parseKamusBarangExcelFile,
  type ParsedKamusArkasResult,
  type ParsedKamusBarangResult,
} from '../utils/excelUtils';
import {
  buildArkasBarangSummary,
  buildArkasLabelMap,
  scoreArkasMatch,
  scoreBarangMatch,
  tokenizeKeywords,
} from '../utils/referenceMatcher';
import type {
  AdminSchool,
  BenahiBiayaMode,
  BenahiStatus,
  JenisBelanja,
  KamusArkasItem,
  KamusBarangItem,
  PrioritasLevel,
} from '../types/arapena';

const MODAL_PAGE_SIZE = 50;

export interface PickerContext {
  label?: string;
  kegiatan?: string;
  uraian?: string;
  kodeArkas?: string;
  standarKode?: string;
  kodeBarang?: string;
  jenisBelanja?: JenisBelanja;
}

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
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print modal-backdrop-enter">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[88dvh] flex flex-col overflow-hidden modal-panel-enter">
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
  kamusBarang?: KamusBarangItem[];
  customCount?: number;
  context?: PickerContext | null;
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
  kamusBarang = KAMUS_KODE_BARANG,
  customCount = 0,
  context,
  onClose,
  onSelect,
  onImportExcel,
  onResetCustom,
  onImportError,
}: KamusArkasModalProps) {
  const [query, setQuery] = useState('');
  const [jenis, setJenis] = useState('ALL');
  const [standar, setStandar] = useState('ALL');
  const [onlyMatched, setOnlyMatched] = useState(false);
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPage(1);
      setQuery('');
      setJenis('ALL');
      setStandar('ALL');
      setOnlyMatched(false);
    }
  }, [open, context?.kegiatan, context?.kodeArkas]);

  useEffect(() => {
    setPage(1);
  }, [query, jenis, standar, onlyMatched]);

  const barangSummary = useMemo(
    () => (open ? buildArkasBarangSummary(kamusBarang) : new Map()),
    [open, kamusBarang]
  );

  const keywords = useMemo(
    () => tokenizeKeywords(`${context?.kegiatan || ''} ${context?.uraian || ''}`),
    [context?.kegiatan, context?.uraian]
  );

  const hasContext = Boolean(context?.kegiatan || context?.uraian || context?.kodeArkas || context?.standarKode);

  const scoredResults = useMemo(() => {
    if (!open) return [] as Array<{ item: KamusArkasItem; score: number }>;
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const out: Array<{ item: KamusArkasItem; score: number }> = [];
    for (const k of items) {
      if (jenis !== 'ALL' && k.jenis !== jenis) continue;
      if (standar !== 'ALL' && !(k.kode || '').startsWith(standar + '.')) continue;

      if (terms.length > 0) {
        const refSum = barangSummary.get((k.kode || '').trim().toLowerCase());
        const hay = `${k.kode} ${k.kodeBarang || ''} ${k.uraian} ${k.komponen} ${k.snp} ${refSum?.sampleKode || ''} ${refSum?.sampleRekening || ''}`.toLowerCase();
        let allMatch = true;
        for (const t of terms) {
          if (!hay.includes(t)) {
            allMatch = false;
            break;
          }
        }
        if (!allMatch) continue;
      }

      const score = hasContext
        ? scoreArkasMatch(k, keywords, context?.standarKode, context?.kodeArkas)
        : 0;
      if (onlyMatched && score <= 0) continue;
      out.push({ item: k, score });
    }

    if (hasContext) {
      out.sort((a, b) => b.score - a.score);
    }
    return out;
  }, [open, items, query, jenis, standar, onlyMatched, hasContext, keywords, context?.standarKode, context?.kodeArkas, barangSummary]);

  const totalPages = Math.max(1, Math.ceil(scoredResults.length / MODAL_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * MODAL_PAGE_SIZE;
    return scoredResults.slice(start, start + MODAL_PAGE_SIZE);
  }, [scoredResults, safePage]);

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
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print modal-backdrop-enter">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-5xl w-full max-h-[90dvh] flex flex-col overflow-hidden modal-panel-enter">
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-brand-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                {onSelect ? 'Pilih Kode Kegiatan ARKAS' : 'Kamus Kode Kegiatan ARKAS (BOSP)'}
              </h3>
              <p className="text-xs text-slate-500">
                Referensi kode ARKAS, SNP, komponen &amp; tautan kode barang/rekening tahun {tahun}
                {customCount > 0 ? ` · ${customCount.toLocaleString('id-ID')} kode dari database` : ''}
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

        {hasContext && (context?.kegiatan || context?.kodeArkas) && (
          <div className="px-4 py-2.5 sm:px-6 bg-brand-50/70 border-b border-brand-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0 flex-1 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-semibold text-brand-900">
                  {context.label || 'Menyesuaikan kegiatan'}:{' '}
                </span>
                <span className="text-slate-700">
                  {(context.kegiatan || context.uraian || '').replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').slice(0, 140)}
                </span>
                {context.kodeArkas && (
                  <span className="ml-2 font-mono text-[11px] font-semibold text-brand-700">
                    ({context.kodeArkas})
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOnlyMatched((v) => !v)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
                onlyMatched
                  ? 'bg-brand-700 text-white border-brand-700'
                  : 'bg-white text-brand-700 border-brand-200 hover:bg-brand-50'
              }`}
            >
              {onlyMatched ? 'Tampilkan Semua' : 'Hanya yang Cocok'}
            </button>
          </div>
        )}

        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kode (05.02.05), kegiatan, SNP, atau kode rekening..."
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600 shadow-xs"
              />
            </div>
            <select
              aria-label="Filter Standar Nasional"
              value={standar}
              onChange={(e) => setStandar(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white text-slate-700 outline-none focus:border-brand-600"
            >
              <option value="ALL">Semua Standar (01–08)</option>
              {STANDAR_NASIONAL_LIST.map((s) => (
                <option key={s.kode} value={s.kode}>
                  {s.kode} — {s.singkat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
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

            <div className="flex flex-wrap items-center gap-2">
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
        </div>

        <div className="overflow-y-auto flex-1 divide-y divide-slate-200 px-5">
          {pageItems.map(({ item: k, score }) => {
            const refSum = barangSummary.get((k.kode || '').trim().toLowerCase());
            const isCurrent = Boolean(
              context?.kodeArkas &&
                k.kode.trim().toLowerCase() === context.kodeArkas.trim().toLowerCase()
            );
            return (
              <div
                key={`${k.kode}-${k.kodeBarang || ''}-${k.uraian}`}
                className={`py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50 -mx-5 px-5 transition-colors ${
                  isCurrent ? 'bg-brand-50/40' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="font-mono font-semibold text-brand-700 tabular-nums">
                      {k.kode}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                        Aktif
                      </span>
                    )}
                    {!isCurrent && hasContext && score >= 14 && (
                      <span className="text-[10px] font-semibold text-brand-700 bg-brand-50 border border-brand-200 px-1.5 py-0.5 rounded">
                        Direkomendasikan
                      </span>
                    )}
                    <span className="text-slate-300">·</span>
                    <span className="font-medium text-slate-700">{k.snp}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500">{k.jenis}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500 truncate">{k.komponen}</span>
                  </div>
                  <p className="text-xs text-slate-800 mt-1 leading-relaxed">{k.uraian}</p>
                  {(k.kodeBarang || refSum) && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                      <Link2 className="w-3 h-3 text-brand-600 shrink-0" />
                      {refSum ? (
                        <>
                          <span className="font-medium text-slate-600">
                            {refSum.count.toLocaleString('id-ID')} ref. barang/rekening
                          </span>
                          {refSum.sampleKode && (
                            <span className="font-mono text-brand-700">{refSum.sampleKode}</span>
                          )}
                        </>
                      ) : (
                        <span className="font-mono text-brand-700">{k.kodeBarang}</span>
                      )}
                    </div>
                  )}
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
            );
          })}
          {!scoredResults.length && (
            <div className="text-center py-10 space-y-2">
              <p className="text-xs text-slate-500">
                Tidak ada kode ARKAS yang cocok dengan filter atau pencarian Anda.
              </p>
              {(onlyMatched || standar !== 'ALL' || jenis !== 'ALL' || query) && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlyMatched(false);
                    setStandar('ALL');
                    setJenis('ALL');
                    setQuery('');
                  }}
                  className="text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
                >
                  Tampilkan seluruh kode ARKAS
                </button>
              )}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 sm:px-6 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Menampilkan{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {scoredResults.length === 0 ? 0 : (safePage - 1) * MODAL_PAGE_SIZE + 1}–
              {Math.min(safePage * MODAL_PAGE_SIZE, scoredResults.length)}
            </strong>{' '}
            dari{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {scoredResults.length.toLocaleString('id-ID')}
            </strong>{' '}
            kode
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums px-1.5">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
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
  kamusArkas?: KamusArkasItem[];
  customCount?: number;
  context?: PickerContext | null;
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
  kamusArkas = KAMUS_KODE_ARKAS,
  customCount = 0,
  context,
  onClose,
  onSelect,
  onImportExcel,
  onResetCustom,
  onImportError,
}: KamusBarangModalProps) {
  const [query, setQuery] = useState('');
  const [jenis, setJenis] = useState('ALL');
  const [onlyArkasMatch, setOnlyArkasMatch] = useState(false);
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPage(1);
      setQuery('');
      setJenis('ALL');
      setOnlyArkasMatch(false);
    }
  }, [open, context?.kodeArkas, context?.kodeBarang, context?.kegiatan]);

  useEffect(() => {
    setPage(1);
  }, [query, jenis, onlyArkasMatch]);

  const arkasLabelMap = useMemo(
    () => (open ? buildArkasLabelMap(kamusArkas) : new Map()),
    [open, kamusArkas]
  );

  const keywords = useMemo(
    () => tokenizeKeywords(`${context?.kegiatan || ''} ${context?.uraian || ''}`),
    [context?.kegiatan, context?.uraian]
  );

  const activeArkasLower = (context?.kodeArkas || '').trim().toLowerCase();
  const activeArkasPrefix2 = activeArkasLower
    ? activeArkasLower.split('.').slice(0, 2).join('.')
    : '';

  // Cek apakah ada item barang yang punya tautan kodeArkas yang cocok dengan baris aktif
  const arkasLinkCount = useMemo(() => {
    if (!open || !activeArkasLower) return 0;
    let cnt = 0;
    for (const b of items) {
      const bk = (b.kodeArkas || '').trim().toLowerCase();
      if (!bk) continue;
      if (bk === activeArkasLower || (activeArkasPrefix2 && bk.startsWith(activeArkasPrefix2 + '.'))) {
        cnt += 1;
      }
    }
    return cnt;
  }, [open, items, activeArkasLower, activeArkasPrefix2]);

  const hasContext = Boolean(
    context?.kegiatan || context?.uraian || context?.kodeArkas || context?.kodeBarang
  );

  const filteredResult = useMemo(() => {
    if (!open) return { rows: [] as KamusBarangItem[], topScored: [] as Array<{ item: KamusBarangItem; score: number }>, total: 0 };

    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const matched: KamusBarangItem[] = [];
    for (const b of items) {
      if (jenis !== 'ALL' && b.jenis !== jenis) continue;

      if (onlyArkasMatch && activeArkasLower) {
        const bk = (b.kodeArkas || '').trim().toLowerCase();
        if (!bk) continue;
        if (bk !== activeArkasLower && (!activeArkasPrefix2 || !bk.startsWith(activeArkasPrefix2 + '.'))) {
          continue;
        }
      }

      if (terms.length > 0) {
        const kb = b.kodeBarang || '';
        const nb = b.namaBarang || '';
        const rb = b.rekeningBelanja || '';
        const ka = b.kodeArkas || '';
        const hay = `${kb} ${nb} ${rb} ${ka} ${b.kategori || ''}`.toLowerCase();
        let ok = true;
        for (const t of terms) {
          if (!hay.includes(t)) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
      }

      matched.push(b);
    }

    // Jika tidak ada konteks kegiatan, langsung tampilkan terpaginasi agar instan di 43.000+ baris
    if (!hasContext) {
      return { rows: matched, topScored: [], total: matched.length };
    }

    // Hitung skor hanya untuk menghasilkan urutan terbaik secara cepat
    const scored: Array<{ item: KamusBarangItem; score: number }> = [];
    const rest: KamusBarangItem[] = [];
    for (const b of matched) {
      const s = scoreBarangMatch(
        b,
        keywords,
        context?.kodeArkas,
        context?.jenisBelanja,
        context?.kodeBarang
      );
      if (s > 10) {
        scored.push({ item: b, score: s });
      } else {
        rest.push(b);
      }
    }
    scored.sort((a, b) => b.score - a.score);

    const combined = [...scored.map((x) => x.item), ...rest];
    return { rows: combined, topScored: scored, total: combined.length };
  }, [
    open,
    items,
    query,
    jenis,
    onlyArkasMatch,
    activeArkasLower,
    activeArkasPrefix2,
    hasContext,
    keywords,
    context?.kodeArkas,
    context?.jenisBelanja,
    context?.kodeBarang,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredResult.total / MODAL_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * MODAL_PAGE_SIZE;
    return filteredResult.rows.slice(start, start + MODAL_PAGE_SIZE);
  }, [filteredResult.rows, safePage]);

  const recommendedCount = filteredResult.topScored.length;
  const topScoreSet = useMemo(() => {
    const s = new Set<string>();
    const limit = Math.min(20, filteredResult.topScored.length);
    for (let i = 0; i < limit; i++) {
      const x = filteredResult.topScored[i];
      if (x.score >= 16) {
        s.add(`${x.item.kodeBarang}|${x.item.namaBarang}`);
      }
    }
    return s;
  }, [filteredResult.topScored]);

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
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print modal-backdrop-enter">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-5xl w-full max-h-[90dvh] flex flex-col overflow-hidden modal-panel-enter">
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-brand-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                {onSelect
                  ? 'Pilih Referensi Kode Barang & Rekening'
                  : 'Referensi Kode Barang & Rekening (BOSP)'}
              </h3>
              <p className="text-xs text-slate-500">
                Cari berdasarkan ID/Kode Barang, Kode Rekening, Nama/Uraian, atau Kode ARKAS ({tahun})
                {customCount > 0 ? ` · ${customCount.toLocaleString('id-ID')} data dari database` : ''}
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

        {hasContext && (
          <div className="px-4 py-2.5 sm:px-6 bg-brand-50/70 border-b border-brand-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0 flex-1 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-semibold text-brand-900">
                  {context?.label || 'Menyesuaikan baris'}:{' '}
                </span>
                <span className="text-slate-700">
                  {(context?.kegiatan || context?.uraian || '').replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').slice(0, 120)}
                </span>
                {context?.kodeArkas && (
                  <span className="ml-2 font-mono text-[11px] font-semibold text-brand-700">
                    ARKAS {context.kodeArkas}
                  </span>
                )}
                {recommendedCount > 0 && (
                  <span className="ml-2 text-[11px] text-slate-500">
                    · {recommendedCount.toLocaleString('id-ID')} paling relevan di urutan atas
                  </span>
                )}
              </div>
            </div>
            {arkasLinkCount > 0 && (
              <button
                type="button"
                onClick={() => setOnlyArkasMatch((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
                  onlyArkasMatch
                    ? 'bg-brand-700 text-white border-brand-700'
                    : 'bg-white text-brand-700 border-brand-200 hover:bg-brand-50'
                }`}
              >
                {onlyArkasMatch
                  ? 'Tampilkan Semua Data'
                  : `Khusus ARKAS ${context?.kodeArkas} (${arkasLinkCount.toLocaleString('id-ID')})`}
              </button>
            )}
          </div>
        )}

        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ketik beberapa kata (mis. buku literasi, kertas a4, 5.1.02, narasumber, laptop)..."
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600 shadow-xs"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto max-w-full overflow-x-auto">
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              Mendukung pencarian gabungan ID Barang, kode rekening, nama/uraian, dan kode ARKAS.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadKamusBarangTemplate}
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{importing ? 'Menyimpan...' : 'Import Excel'}</span>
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
        </div>

        <div className="overflow-y-auto flex-1 divide-y divide-slate-200 px-5">
          {pageItems.map((b, idx) => {
            const isCurrent = Boolean(
              context?.kodeBarang &&
                b.kodeBarang.trim().toLowerCase() === context.kodeBarang.trim().toLowerCase()
            );
            const isRec = !isCurrent && topScoreSet.has(`${b.kodeBarang}|${b.namaBarang}`);
            const arkasMeta = b.kodeArkas
              ? arkasLabelMap.get(b.kodeArkas.trim().toLowerCase())
              : undefined;
            return (
              <div
                key={`${b.kodeBarang}-${b.kodeArkas || ''}-${idx}`}
                className={`py-3 flex items-start justify-between gap-4 hover:bg-slate-50 -mx-5 px-5 transition-colors ${
                  isCurrent ? 'bg-brand-50/40' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="font-mono font-semibold text-brand-700 tabular-nums">
                      {b.kodeBarang}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                        Aktif
                      </span>
                    )}
                    {isRec && (
                      <span className="text-[10px] font-semibold text-brand-700 bg-brand-50 border border-brand-200 px-1.5 py-0.5 rounded">
                        Cocok
                      </span>
                    )}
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
                        <span className="font-mono text-slate-700 font-medium">
                          {formatRupiah(b.harga)}
                        </span>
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
                  </div>
                  <p className="text-xs text-slate-900 font-medium mt-1 leading-relaxed">
                    {b.namaBarang}
                  </p>
                  {(b.rekeningBelanja && b.rekeningBelanja !== b.namaBarang) || arkasMeta ? (
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                      {b.rekeningBelanja && b.rekeningBelanja !== b.namaBarang && (
                        <span>Rekening: {b.rekeningBelanja}</span>
                      )}
                      {arkasMeta?.komponen && (
                        <span className="text-slate-400">· {arkasMeta.komponen}</span>
                      )}
                    </div>
                  ) : null}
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
            );
          })}
          {!filteredResult.total && (
            <div className="text-center py-10 space-y-2">
              <p className="text-xs text-slate-500">
                Tidak ada kode barang atau rekening yang cocok dengan pencarian Anda.
              </p>
              {(onlyArkasMatch || jenis !== 'ALL' || query) && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlyArkasMatch(false);
                    setJenis('ALL');
                    setQuery('');
                  }}
                  className="text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
                >
                  Tampilkan seluruh referensi barang &amp; rekening
                </button>
              )}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 sm:px-6 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Menampilkan{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {filteredResult.total === 0 ? 0 : (safePage - 1) * MODAL_PAGE_SIZE + 1}–
              {Math.min(safePage * MODAL_PAGE_SIZE, filteredResult.total)}
            </strong>{' '}
            dari{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {filteredResult.total.toLocaleString('id-ID')}
            </strong>{' '}
            referensi
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums px-1.5">
                {safePage.toLocaleString('id-ID')} / {totalPages.toLocaleString('id-ID')}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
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
    pilihanBiaya?: BenahiBiayaMode;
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
  const [pilihanBiaya, setPilihanBiaya] = useState<BenahiBiayaMode>('Semua');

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
      pilihanBiaya,
    });
    setIndikator('');
    setAkar('');
    setProgram('');
    setInspirasi('');
    setPrioritas('Tinggi');
    setStatus('Direncanakan');
    setPilihanBiaya('Semua');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-enter">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 modal-panel-enter">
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Skema Biaya
              </label>
              <select
                value={pilihanBiaya}
                onChange={(e) => setPilihanBiaya(e.target.value as BenahiBiayaMode)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
              >
                <option value="Semua">Keduanya (Berbiaya &amp; Non)</option>
                <option value="Berbiaya">Berbiaya Saja (ARKAS)</option>
                <option value="Tidak Berbiaya">Tidak Berbiaya Saja</option>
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
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-enter">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 modal-panel-enter">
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
