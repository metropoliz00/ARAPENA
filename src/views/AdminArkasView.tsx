import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { JenisBelanja, KamusArkasItem } from '../types/arapena';
import {
  downloadKamusArkasTemplate,
  exportKamusArkasExcel,
  parseKamusArkasExcelFile,
  type ParsedKamusArkasResult,
} from '../utils/excelUtils';

interface AdminArkasViewProps {
  tahun?: string;
  items: KamusArkasItem[];
  customCount: number;
  onImportExcel: (result: ParsedKamusArkasResult) => void | Promise<void>;
  onSaveItems: (items: KamusArkasItem[], label: string) => void | Promise<boolean | void>;
  onReset: () => void | Promise<void>;
  onImportError: (msg: string) => void;
}

const JENIS_OPTIONS = ['ALL', 'Jasa', 'Modal', 'Pegawai'] as const;

const DEFAULT_SNP_SUGGESTIONS = [
  'SKL',
  'Isi',
  'Proses',
  'PTK',
  'Sarpras',
  'Pengelolaan',
  'Pembiayaan',
  'Penilaian',
];

interface ArkasFormState {
  editIndex: number | null;
  kode: string;
  snp: string;
  komponen: string;
  jenis: JenisBelanja;
  uraian: string;
}

const EMPTY_FORM: ArkasFormState = {
  editIndex: null,
  kode: '',
  snp: '',
  komponen: '',
  jenis: 'Jasa',
  uraian: '',
};

export function AdminArkasView({
  tahun = '2026',
  items,
  customCount,
  onImportExcel,
  onSaveItems,
  onReset,
  onImportError,
}: AdminArkasViewProps) {
  const [query, setQuery] = useState('');
  const [jenis, setJenis] = useState<string>('ALL');
  const [snpFilter, setSnpFilter] = useState<string>('ALL');
  const [komponenFilter, setKomponenFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(200);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ArkasFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const fileRef = useRef<HTMLInputElement | null>(null);

  const { snpOptions, komponenOptions, summaryCounts } = useMemo(() => {
    const uniqueSnp = new Set<string>();
    const uniqueKomponen = new Set<string>();
    let jasa = 0;
    let modal = 0;
    let pegawai = 0;
    for (const item of items) {
      if (item.snp?.trim()) uniqueSnp.add(item.snp.trim());
      if (item.komponen?.trim()) uniqueKomponen.add(item.komponen.trim());
      if (item.jenis === 'Modal') modal++;
      else if (item.jenis === 'Pegawai') pegawai++;
      else jasa++;
    }
    return {
      snpOptions: Array.from(uniqueSnp).sort((a, b) => a.localeCompare(b, 'id')),
      komponenOptions: Array.from(uniqueKomponen).sort((a, b) => a.localeCompare(b, 'id')),
      summaryCounts: { jasa, modal, pegawai },
    };
  }, [items]);

  const activeSnpFilter = snpOptions.includes(snpFilter) ? snpFilter : 'ALL';
  const activeKomponenFilter = komponenOptions.includes(komponenFilter) ? komponenFilter : 'ALL';

  const indexedFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .map((item, originalIndex) => ({ item, originalIndex }))
      .filter(({ item }) => {
        if (jenis !== 'ALL' && item.jenis !== jenis) return false;
        if (activeSnpFilter !== 'ALL' && (item.snp || '').trim() !== activeSnpFilter) return false;
        if (activeKomponenFilter !== 'ALL' && (item.komponen || '').trim() !== activeKomponenFilter)
          return false;
        if (!q) return true;
        return (
          item.kode.toLowerCase().includes(q) ||
          (item.snp || '').toLowerCase().includes(q) ||
          (item.komponen || '').toLowerCase().includes(q) ||
          item.uraian.toLowerCase().includes(q) ||
          (item.satuan || '').toLowerCase().includes(q)
        );
      });
  }, [items, query, jenis, activeSnpFilter, activeKomponenFilter]);

  const totalPages = Math.max(1, Math.ceil(indexedFiltered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageItems = useMemo(
    () => indexedFiltered.slice(startIndex, startIndex + pageSize),
    [indexedFiltered, startIndex, pageSize]
  );

  const handleImportFile = async (file: File) => {
    setImporting(true);
    try {
      const res = await parseKamusArkasExcelFile(file);
      await onImportExcel(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel Kode ARKAS.';
      onImportError(msg);
    } finally {
      setImporting(false);
    }
  };

  const openAddModal = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: KamusArkasItem, originalIndex: number) => {
    setForm({
      editIndex: originalIndex,
      kode: item.kode,
      snp: item.snp,
      komponen: item.komponen,
      jenis: item.jenis,
      uraian: item.uraian,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const kode = form.kode.trim();
    const uraian = form.uraian.trim();
    const snp = form.snp.trim();
    const komponen = form.komponen.trim();

    if (!kode || !uraian) {
      setFormError('Kode Baru dan Uraian Kegiatan Baru wajib diisi.');
      return;
    }

    const entry: KamusArkasItem = {
      kode,
      snp,
      komponen,
      jenis: form.jenis,
      uraian,
    };

    const nextItems =
      form.editIndex !== null
        ? items.map((it, idx) => (idx === form.editIndex ? entry : it))
        : [entry, ...items];

    setSaving(true);
    try {
      await onSaveItems(
        nextItems,
        form.editIndex !== null ? `Kode ARKAS ${kode} diperbarui` : `Kode ARKAS ${kode} ditambahkan`
      );
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setFormError('');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: KamusArkasItem, originalIndex: number) => {
    const nextItems = items.filter((_, idx) => idx !== originalIndex);
    setSaving(true);
    try {
      await onSaveItems(nextItems, `Kode ARKAS ${item.kode} dihapus`);
    } finally {
      setSaving(false);
    }
  };

  const renderJenisBadge = (j: string) => {
    if (j === 'Modal') return 'bg-amber-50 text-amber-800 border-amber-200';
    if (j === 'Pegawai') return 'bg-slate-100 text-slate-700 border-slate-200';
    return 'bg-brand-50 text-brand-700 border-brand-200';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-xl sidebar-surface text-white p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-brand-200">Panel Admin Dinas</p>
          <h2 className="text-xl font-bold mt-1">Referensi Kode ARKAS</h2>
          <p className="text-xs text-brand-100/85 mt-1">
            Referensi lengkap Kode Baru, SNP Baru, Komponen Baru, dan Uraian Kegiatan Baru tahun {tahun}
            {customCount > 0 ? ` · ${customCount} kode tersimpan` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 bg-white text-slate-900 hover:bg-slate-100 font-semibold text-xs px-3.5 py-2 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Kode</span>
          </button>
          <button
            type="button"
            disabled={!indexedFiltered.length}
            onClick={() =>
              exportKamusArkasExcel(
                indexedFiltered.map(({ item }) => item),
                tahun
              )
            }
            className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-xs px-3.5 py-2 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-xs px-3.5 py-2 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{importing ? 'Menyimpan...' : 'Import Excel'}</span>
          </button>
          <button
            type="button"
            onClick={downloadKamusArkasTemplate}
            className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Template</span>
          </button>
          {customCount > 0 && (
            <button
              type="button"
              onClick={() => void onReset()}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-rose-500/80 border border-white/20 text-white font-semibold text-xs px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari Kode Baru, SNP Baru, Komponen Baru, atau Uraian Kegiatan Baru..."
                className="w-full pl-9 pr-9 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setPage(1);
                  }}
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
                    onClick={() => {
                      setJenis(j);
                      setPage(1);
                    }}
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

              {snpOptions.length > 0 && (
                <select
                  value={activeSnpFilter}
                  onChange={(e) => {
                    setSnpFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter SNP Baru"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white text-slate-700 outline-none focus:border-brand-600 max-w-full"
                >
                  <option value="ALL">Semua SNP Baru</option>
                  {snpOptions.map((snp) => (
                    <option key={snp} value={snp}>
                      {snp}
                    </option>
                  ))}
                </select>
              )}

              {komponenOptions.length > 0 && (
                <select
                  value={activeKomponenFilter}
                  onChange={(e) => {
                    setKomponenFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter Komponen Baru"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white text-slate-700 outline-none focus:border-brand-600 max-w-[240px]"
                >
                  <option value="ALL">Semua Komponen Baru</option>
                  {komponenOptions.map((komp) => (
                    <option key={komp} value={komp}>
                      {komp}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Menampilkan <strong className="text-slate-800">{indexedFiltered.length}</strong> dari{' '}
                <strong className="text-slate-800">{items.length}</strong> kegiatan ARKAS
              </span>
              <span className="hidden sm:inline text-slate-300">|</span>
              <span className="text-[11px] text-slate-500">
                Jasa <strong className="text-slate-700">{summaryCounts.jasa}</strong> · Modal{' '}
                <strong className="text-slate-700">{summaryCounts.modal}</strong> · Pegawai{' '}
                <strong className="text-slate-700">{summaryCounts.pegawai}</strong>
              </span>
            </div>
            {(query || jenis !== 'ALL' || activeSnpFilter !== 'ALL' || activeKomponenFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setJenis('ALL');
                  setSnpFilter('ALL');
                  setKomponenFilter('ALL');
                  setPage(1);
                }}
                className="font-semibold text-brand-700 hover:text-brand-800 cursor-pointer"
              >
                Reset filter
              </button>
            )}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-auto max-h-[70vh]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="py-3 px-3 w-12 text-center whitespace-nowrap">No</th>
                <th className="py-3 px-3 whitespace-nowrap">Kode Baru</th>
                <th className="py-3 px-3 whitespace-nowrap">SNP Baru</th>
                <th className="py-3 px-3 min-w-[210px]">Komponen Baru</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Jenis</th>
                <th className="py-3 px-3 min-w-[300px]">Uraian Kegiatan Baru</th>
                <th className="py-3 px-3 w-20 text-center whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pageItems.map(({ item, originalIndex }, idx) => (
                <tr
                  key={`${item.kode}-${originalIndex}`}
                  className="hover:bg-slate-50/80 transition-colors align-top"
                >
                  <td className="py-3 px-3 text-center text-slate-400 font-mono tabular-nums whitespace-nowrap">
                    {startIndex + idx + 1}
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-brand-700 tabular-nums whitespace-nowrap">
                    {item.kode}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-800 whitespace-nowrap">
                    {item.snp || <span className="text-slate-300 font-normal">-</span>}
                  </td>
                  <td className="py-3 px-3 text-slate-600 leading-snug">
                    {item.komponen || <span className="text-slate-300">-</span>}
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    <span
                      className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${renderJenisBadge(
                        item.jenis
                      )}`}
                    >
                      {item.jenis}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-700 leading-relaxed">{item.uraian}</td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => openEditModal(item, originalIndex)}
                        title="Edit kode ARKAS"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-brand-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDelete(item, originalIndex)}
                        title="Hapus kode ARKAS"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!indexedFiltered.length && (
            <div className="py-12 px-4 text-center text-xs text-slate-500">
              Tidak ada kode ARKAS yang cocok dengan pencarian Anda.
            </div>
          )}
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-200">
          {pageItems.map(({ item, originalIndex }, idx) => (
            <div key={`${item.kode}-${originalIndex}`} className="p-4 space-y-2">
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
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums mr-1">
                    #{startIndex + idx + 1}
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => openEditModal(item, originalIndex)}
                    aria-label="Edit kode ARKAS"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDelete(item, originalIndex)}
                    aria-label="Hapus kode ARKAS"
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 space-y-0.5">
                <p>
                  <span className="font-medium text-slate-500">SNP Baru:</span>{' '}
                  <strong className="text-slate-800">{item.snp || '-'}</strong>
                </p>
                <p>
                  <span className="font-medium text-slate-500">Komponen Baru:</span>{' '}
                  <span className="text-slate-700">{item.komponen || '-'}</span>
                </p>
              </div>

              <p className="text-xs text-slate-800 leading-relaxed break-words">
                <span className="block text-[10.5px] font-medium text-slate-400 mb-0.5">
                  Uraian Kegiatan Baru
                </span>
                {item.uraian}
              </p>
            </div>
          ))}
          {!indexedFiltered.length && (
            <div className="py-10 px-4 text-center text-xs text-slate-500">
              Tidak ada kode ARKAS yang cocok dengan pencarian Anda.
            </div>
          )}
        </div>

        {indexedFiltered.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                Menampilkan{' '}
                <strong className="text-slate-900 tabular-nums">
                  {startIndex + 1}–{Math.min(startIndex + pageSize, indexedFiltered.length)}
                </strong>{' '}
                dari{' '}
                <strong className="text-slate-900 tabular-nums">{indexedFiltered.length}</strong>{' '}
                kode ARKAS
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value) || 200);
                  setPage(1);
                }}
                aria-label="Baris per halaman"
                className="px-2 py-1 rounded-md border border-slate-300 bg-white text-xs text-slate-700 outline-none focus:border-brand-600"
              >
                <option value={100}>100 / halaman</option>
                <option value={200}>200 / halaman</option>
                <option value={500}>500 / halaman</option>
                <option value={1000}>1000 / halaman</option>
              </select>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 self-end sm:self-auto">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <span className="px-2 font-mono tabular-nums text-slate-700">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-enter"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {form.editIndex !== null ? 'Edit Referensi Kode ARKAS' : 'Tambah Referensi Kode ARKAS'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup form kode ARKAS"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Baru *</label>
                  <input
                    type="text"
                    value={form.kode}
                    onChange={(e) => setForm((f) => ({ ...f, kode: e.target.value }))}
                    placeholder="Contoh: 05.02.05"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm outline-none focus:border-brand-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Belanja</label>
                  <select
                    value={form.jenis}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, jenis: e.target.value as JenisBelanja }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600"
                  >
                    <option value="Jasa">Jasa</option>
                    <option value="Modal">Modal</option>
                    <option value="Pegawai">Pegawai</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">SNP Baru</label>
                  <input
                    type="text"
                    list="arkas-snp-options"
                    value={form.snp}
                    onChange={(e) => setForm((f) => ({ ...f, snp: e.target.value }))}
                    placeholder="Contoh: Sarpras"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
                  />
                  <datalist id="arkas-snp-options">
                    {Array.from(new Set([...DEFAULT_SNP_SUGGESTIONS, ...snpOptions])).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Komponen Baru</label>
                  <input
                    type="text"
                    list="arkas-komponen-options"
                    value={form.komponen}
                    onChange={(e) => setForm((f) => ({ ...f, komponen: e.target.value }))}
                    placeholder="Pengembangan Perpustakaan"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
                  />
                  <datalist id="arkas-komponen-options">
                    {komponenOptions.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Uraian Kegiatan Baru *
                </label>
                <textarea
                  rows={3}
                  value={form.uraian}
                  onChange={(e) => setForm((f) => ({ ...f, uraian: e.target.value }))}
                  placeholder="Deskripsi kegiatan sesuai referensi ARKAS..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
                  required
                />
              </div>

              {formError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan ke Database'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
