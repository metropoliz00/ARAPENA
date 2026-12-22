import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CopyPlus,
  Download,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ArkasItem,
  JenisBelanja,
  PageId,
  SchoolProfile,
  StandarNasionalKode,
} from '../types/arapena';
import {
  BULAN_OPTIONS,
  STANDAR_NASIONAL_LIST,
  SUMBER_DANA_OPTIONS,
} from '../data/dictionaries';
import {
  exportArkasExcel,
  formatRupiah,
  getArkasAkunBelanja,
  getStandarInfo,
  resolveStandarKode,
} from '../utils/excelUtils';
import { EditableFormattedCell } from '../components/FormattedCellText';
import { BrandMark } from '../components/BrandMark';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';

interface ArkasViewProps {
  tahun: string;
  school: SchoolProfile;
  items: ArkasItem[];
  savingDb?: boolean;
  onNavigate: (page: PageId) => void;
  onAdd: (presetStandar?: StandarNasionalKode, presetSumberDana?: string) => void;
  onSisipUraian: (item: ArkasItem) => void;
  onUpdate: (id: number, patch: Partial<ArkasItem>) => void;
  onDelete: (id: number) => void;
  onOpenKamus: () => void;
  onPickCode: (id: number) => void;
  onOpenKamusBarang: () => void;
  onPickBarang: (id: number) => void;
  onSyncAll?: () => void;
  onSyncRow?: (id: number) => void;
  onSaveDb?: () => void;
}

export function ArkasView({
  tahun,
  school,
  items,
  savingDb = false,
  onNavigate,
  onAdd,
  onSisipUraian,
  onUpdate,
  onDelete,
  onOpenKamus,
  onPickCode,
  onOpenKamusBarang,
  onPickBarang,
  onSyncAll,
  onSyncRow,
  onSaveDb,
}: ArkasViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [jenisFilter, setJenisFilter] = useState<'ALL' | JenisBelanja>('ALL');

  const rowTotalFn = (a: ArkasItem) => (Number(a.volume) || 0) * (Number(a.harga) || 0);

  const getItemStandar = (a: ArkasItem): StandarNasionalKode =>
    resolveStandarKode(a.standarKode, a.kodeArkas, `${a.kegiatan} ${a.kegiatanArkas} ${a.uraian}`);

  const visibleItems = useMemo(() => {
    const terms = searchQuery
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return items.filter((a) => {
      if (jenisFilter !== 'ALL' && a.jenisBelanja !== jenisFilter) return false;
      if (!terms.length) return true;
      const hay = `${a.kodeArkas} ${a.kegiatanArkas} ${a.kegiatan} ${a.uraian} ${a.kodeBarang} ${a.rekeningBelanja || ''} ${a.jenisBelanja} ${a.bulan}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [items, searchQuery, jenisFilter]);

  const grandTotal = items.reduce((s, a) => s + rowTotalFn(a), 0);
  const visibleTotal = visibleItems.reduce((s, a) => s + rowTotalFn(a), 0);

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5 animate-fade-in print:hidden">
        {/* Tier 1: Judul Halaman & Aksi Utama */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              Lembar Kerja Rancangan ARKAS ({tahun})
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
              Rincian rekening belanja dan anggaran ARKAS ({tahun}) untuk kegiatan berbiaya yang
              dikirim dari Program Benahi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAdd()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Uraian</span>
            </button>
            {onSaveDb && <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />}
          </div>
        </div>

        {/* Tier 2: Ringkasan Anggaran, Pencarian & Alat Bantu */}
        {items.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Total anggaran:{' '}
                <strong className="font-mono tabular-nums text-brand-700">
                  {formatRupiah(grandTotal)}
                </strong>{' '}
                · {items.length} uraian
                {visibleItems.length !== items.length && (
                  <span className="text-slate-400">
                    {' '}
                    (tampil {visibleItems.length} · {formatRupiah(visibleTotal)})
                  </span>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {onSyncAll && (
                  <button
                    type="button"
                    onClick={onSyncAll}
                    title="Sinkronkan seluruh baris kegiatan dengan referensi Kode ARKAS, Rekening, dan Kode Barang terbaru"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sinkronkan Kode</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenKamus}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-brand-700" />
                  <span>Kamus ARKAS</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenKamusBarang}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Kode Barang</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportArkasExcel(items, school, tahun)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / PDF</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kegiatan, kode ARKAS, kode rekening, atau kode barang..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs outline-none focus:border-brand-600"
                />
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
                {(['ALL', 'Jasa', 'Modal', 'Pegawai'] as const).map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setJenisFilter(j)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      jenisFilter === j
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {j === 'ALL' ? 'Semua' : j}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {items.length === 0 ? (
          <div className="py-12 px-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300">
            <p className="text-sm font-semibold text-slate-700">Belum ada item anggaran ARKAS</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Kirim indikator prioritas dari menu Program Benahi agar pos belanja [BERBIAYA] terisi
              otomatis, atau tambah uraian secara manual.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('benahi')}
                className="inline-flex items-center gap-1.5 border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                <span>Buka Menu Benahi</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenKamusBarang}
                className="inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Referensi Kode Barang</span>
              </button>
              <button
                type="button"
                onClick={() => onAdd()}
                className="inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Uraian Pertama</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tampilan Tabel Desktop: judul tabel tetap terlihat saat scroll */}
            <div className="hidden lg:block border border-slate-200 rounded-xl overflow-auto max-h-[72vh] print:max-h-none print:overflow-visible">
              <table className="w-full table-fixed text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
                  <tr>
                    <th className="w-[4%] px-2 py-2.5 text-center">No</th>
                    <th className="w-[16%] px-2.5 py-2.5 text-left">Standar &amp; Kode</th>
                    <th className="w-[31%] px-3 py-2.5 text-left">Kegiatan &amp; Uraian</th>
                    <th className="w-[19%] px-2.5 py-2.5 text-left">Rekening Belanja</th>
                    <th className="w-[18%] px-2.5 py-2.5 text-left">Bulan, Vol &amp; Harga</th>
                    <th className="w-[12%] px-2.5 py-2.5 text-right">Total &amp; Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleItems.map((a, idx) => {
                    const rowTotal = rowTotalFn(a);
                    const activeStandar = getItemStandar(a);
                    const stdInfo = getStandarInfo(activeStandar);
                    const akunArkas = getArkasAkunBelanja(a);
                    const uraianLen = (a.uraian || '').length;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50 align-top transition-colors">
                        <td className="px-2 py-2.5 text-center font-mono text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-2.5 py-2.5 space-y-1">
                          <select
                            aria-label="8 Standar Nasional"
                            value={activeStandar}
                            onChange={(e) =>
                              onUpdate(a.id, {
                                standarKode: e.target.value as StandarNasionalKode,
                              })
                            }
                            title={stdInfo.nama}
                            className="w-full text-[11px] font-semibold text-brand-700 bg-transparent hover:bg-slate-100 rounded px-1 py-0.5 -mx-1 outline-none cursor-pointer"
                          >
                            {STANDAR_NASIONAL_LIST.map((s) => (
                              <option key={s.kode} value={s.kode} title={s.nama}>
                                {s.kode} — Standar {s.singkat}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={a.kodeArkas}
                              onChange={(e) => onUpdate(a.id, { kodeArkas: e.target.value })}
                              aria-label="Kode ARKAS"
                              className="min-w-0 flex-1 font-mono text-[11px] font-semibold text-slate-700 bg-transparent hover:bg-slate-100 focus:bg-white border border-transparent focus:border-brand-600 rounded px-1 py-0.5 -ml-1 outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => onPickCode(a.id)}
                              title="Pilih dari Kamus Kode ARKAS"
                              className="p-1 rounded text-slate-400 hover:text-brand-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <EditableFormattedCell
                            value={a.kegiatanArkas}
                            placeholder="Kegiatan ARKAS..."
                            align="justify"
                            textClassName="text-[11px] text-slate-500"
                            onSave={(next) => onUpdate(a.id, { kegiatanArkas: next })}
                          />
                        </td>
                        <td className="px-3 py-2.5 space-y-1">
                          <EditableFormattedCell
                            value={a.kegiatan}
                            placeholder="Nama kegiatan..."
                            align="justify"
                            textClassName="font-semibold text-slate-900"
                            onSave={(next) => onUpdate(a.id, { kegiatan: next })}
                          />
                          <EditableFormattedCell
                            value={a.uraian}
                            placeholder="Uraian belanja..."
                            align="justify"
                            textClassName={
                              uraianLen > 500
                                ? 'text-rose-700 font-medium'
                                : 'text-slate-600'
                            }
                            onSave={(next) => onUpdate(a.id, { uraian: next })}
                          />
                          {uraianLen > 450 && (
                            <p
                              className={`text-[10px] font-mono tabular-nums ${
                                uraianLen > 500 ? 'text-rose-600 font-bold' : 'text-amber-600'
                              }`}
                            >
                              {uraianLen}/500 karakter
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 space-y-1">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={a.kodeBarang}
                              onChange={(e) => onUpdate(a.id, { kodeBarang: e.target.value })}
                              placeholder="5.1.02..."
                              aria-label="Kode Rekening / Barang"
                              className="min-w-0 flex-1 font-mono text-[11px] text-slate-700 bg-transparent hover:bg-slate-100 focus:bg-white border border-transparent focus:border-brand-600 rounded px-1 py-0.5 -ml-1 outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => onPickBarang(a.id)}
                              title="Pilih dari Referensi Kode Barang & Rekening"
                              className="p-1 rounded text-slate-400 hover:text-brand-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <EditableFormattedCell
                            value={a.rekeningBelanja || ''}
                            placeholder="Nama rekening belanja..."
                            align="justify"
                            textClassName="text-slate-600 text-[11px]"
                            onSave={(next) => onUpdate(a.id, { rekeningBelanja: next })}
                          />
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <select
                              aria-label="Jenis Belanja"
                              value={a.jenisBelanja}
                              onChange={(e) =>
                                onUpdate(a.id, { jenisBelanja: e.target.value as JenisBelanja })
                              }
                              className="font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded px-1.5 py-0.5 outline-none cursor-pointer"
                            >
                              <option value="Jasa">Jasa</option>
                              <option value="Modal">Modal</option>
                              <option value="Pegawai">Pegawai</option>
                            </select>
                            <span className="text-slate-400 truncate">· {akunArkas}</span>
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 space-y-1.5">
                          <div className="flex items-center gap-1">
                            <select
                              aria-label="Bulan"
                              value={a.bulan}
                              onChange={(e) => onUpdate(a.id, { bulan: e.target.value })}
                              className="min-w-0 flex-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded px-1.5 py-0.5 outline-none cursor-pointer"
                            >
                              {BULAN_OPTIONS.map((b) => (
                                <option key={b} value={b}>
                                  {b}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="Sumber Dana"
                              value={a.sumberDana || 'BOSP Reguler'}
                              onChange={(e) => onUpdate(a.id, { sumberDana: e.target.value })}
                              className="min-w-0 flex-1 text-[10.5px] text-slate-600 bg-slate-100 hover:bg-slate-200 rounded px-1 py-0.5 outline-none cursor-pointer"
                            >
                              {SUMBER_DANA_OPTIONS.map((sd) => (
                                <option key={sd} value={sd}>
                                  {sd}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              aria-label="Volume"
                              value={a.volume}
                              onChange={(e) =>
                                onUpdate(a.id, {
                                  volume: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-11 text-right font-mono tabular-nums text-[11px] border border-slate-200 rounded px-1 py-0.5 bg-white outline-none focus:border-brand-600"
                            />
                            <input
                              type="text"
                              aria-label="Satuan"
                              value={a.satuan}
                              onChange={(e) => onUpdate(a.id, { satuan: e.target.value })}
                              className="w-14 text-[11px] border border-slate-200 rounded px-1 py-0.5 bg-white outline-none focus:border-brand-600"
                            />
                            <input
                              type="number"
                              min={0}
                              aria-label="Harga Satuan"
                              value={a.harga}
                              onChange={(e) =>
                                onUpdate(a.id, { harga: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className="min-w-0 flex-1 text-right font-mono tabular-nums text-[11px] border border-slate-200 rounded px-1 py-0.5 bg-white outline-none focus:border-brand-600"
                            />
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 text-right space-y-1.5">
                          <div className="font-mono tabular-nums text-xs font-bold text-brand-700">
                            {formatRupiah(rowTotal)}
                          </div>
                          <div className="flex items-center justify-end gap-1">
                            {onSyncRow && (
                              <button
                                type="button"
                                onClick={() => onSyncRow(a.id)}
                                title="Sinkronkan kode ARKAS, rekening & kode barang baris ini"
                                className="p-1 rounded text-slate-500 hover:text-brand-700 hover:bg-brand-50 transition-colors cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSisipUraian(a)}
                              title="Sisip Uraian"
                              className="p-1 rounded text-brand-700 hover:bg-brand-50 transition-colors cursor-pointer"
                            >
                              <CopyPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(a.id)}
                              title="Hapus item"
                              className="p-1 rounded text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-slate-900">
                  <tr>
                    <td colSpan={5} className="px-4 py-3 text-right text-xs">
                      Total Anggaran ARKAS ({items.length} item)
                    </td>
                    <td className="px-2.5 py-3 text-right font-mono tabular-nums text-sm text-brand-700 whitespace-nowrap">
                      {formatRupiah(grandTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Tampilan Kartu Layar Kecil: nol scroll horizontal di ponsel */}
            <div className="lg:hidden space-y-3">
              {visibleItems.map((a, idx) => {
                const rowTotal = rowTotalFn(a);
                const activeStandar = getItemStandar(a);
                const akunArkas = getArkasAkunBelanja(a);
                return (
                  <div
                    key={a.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-600 tabular-nums min-w-0 break-words leading-snug">
                        #{idx + 1} · {activeStandar} Standar {getStandarInfo(activeStandar).singkat} ·{' '}
                        {akunArkas}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                        <span className="font-mono font-bold text-brand-700 tabular-nums">
                          {formatRupiah(rowTotal)}
                        </span>
                        {onSyncRow && (
                          <button
                            type="button"
                            onClick={() => onSyncRow(a.id)}
                            title="Sinkronkan kode baris ini"
                            className="p-1.5 rounded-md text-slate-600 hover:text-brand-700 hover:bg-brand-50 cursor-pointer"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSisipUraian(a)}
                          title="Sisip Uraian"
                          className="p-1.5 rounded-md text-brand-700 hover:bg-brand-50 cursor-pointer"
                        >
                          <CopyPlus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(a.id)}
                          title="Hapus item anggaran"
                          className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        aria-label="8 Standar Nasional"
                        value={activeStandar}
                        onChange={(e) =>
                          onUpdate(a.id, {
                            standarKode: e.target.value as StandarNasionalKode,
                          })
                        }
                        className="text-xs font-semibold text-brand-800 bg-brand-50/60 border border-brand-200 rounded px-2 py-1 outline-none"
                      >
                        {STANDAR_NASIONAL_LIST.map((s) => (
                          <option key={s.kode} value={s.kode} title={s.nama}>
                            {s.kode} — Standar {s.singkat}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={a.kodeArkas}
                          onChange={(e) => onUpdate(a.id, { kodeArkas: e.target.value })}
                          placeholder="Kode ARKAS"
                          className="flex-1 min-w-0 font-mono text-xs font-semibold text-brand-700 bg-white border border-slate-200 rounded px-2 py-1 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onPickCode(a.id)}
                          className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={a.kodeBarang}
                          onChange={(e) => onUpdate(a.id, { kodeBarang: e.target.value })}
                          placeholder="Kode Rekening / Barang"
                          className="flex-1 min-w-0 font-mono text-xs text-slate-700 bg-white border border-slate-200 rounded px-2 py-1 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onPickBarang(a.id)}
                          className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-slate-200/70 pt-2">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">Kegiatan</div>
                        <EditableFormattedCell
                          value={a.kegiatan}
                          align="justify"
                          textClassName="font-medium text-slate-800"
                          onSave={(next) => onUpdate(a.id, { kegiatan: next })}
                        />
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          Uraian Belanja ({(a.uraian || '').length}/500)
                        </div>
                        <EditableFormattedCell
                          value={a.uraian}
                          align="justify"
                          textClassName="text-slate-700"
                          onSave={(next) => onUpdate(a.id, { uraian: next })}
                        />
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          Rekening Belanja
                        </div>
                        <EditableFormattedCell
                          value={a.rekeningBelanja || ''}
                          placeholder="Nama rekening belanja..."
                          align="justify"
                          textClassName="text-slate-500 text-[11px]"
                          onSave={(next) => onUpdate(a.id, { rekeningBelanja: next })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200/70">
                      <select
                        value={a.jenisBelanja}
                        onChange={(e) =>
                          onUpdate(a.id, { jenisBelanja: e.target.value as JenisBelanja })
                        }
                        className="text-xs rounded-md border border-slate-200 px-2 py-1 bg-white outline-none"
                      >
                        <option value="Jasa">Jasa</option>
                        <option value="Modal">Modal</option>
                        <option value="Pegawai">Pegawai</option>
                      </select>
                      <select
                        value={a.bulan}
                        onChange={(e) => onUpdate(a.id, { bulan: e.target.value })}
                        className="text-xs rounded-md border border-slate-200 px-2 py-1 bg-white outline-none"
                      >
                        {BULAN_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      <select
                        value={a.sumberDana || 'BOSP Reguler'}
                        onChange={(e) => onUpdate(a.id, { sumberDana: e.target.value })}
                        className="text-xs rounded-md border border-slate-200 px-2 py-1 bg-white outline-none"
                      >
                        {SUMBER_DANA_OPTIONS.map((sd) => (
                          <option key={sd} value={sd}>
                            {sd}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={a.volume}
                        onChange={(e) =>
                          onUpdate(a.id, { volume: Math.max(0, Number(e.target.value) || 0) })
                        }
                        placeholder="Vol"
                        className="text-right font-mono tabular-nums text-xs border border-slate-200 rounded px-2 py-1 bg-white outline-none"
                      />
                      <input
                        type="text"
                        value={a.satuan}
                        onChange={(e) => onUpdate(a.id, { satuan: e.target.value })}
                        placeholder="Satuan"
                        className="text-xs border border-slate-200 rounded px-2 py-1 bg-white outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        value={a.harga}
                        onChange={(e) =>
                          onUpdate(a.id, { harga: Math.max(0, Number(e.target.value) || 0) })
                        }
                        placeholder="Harga"
                        className="text-right font-mono tabular-nums text-xs border border-slate-200 rounded px-2 py-1 bg-white outline-none"
                      />
                    </div>
                  </div>
                );
              })}
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-700">Total Anggaran ARKAS</span>
                <span className="font-mono tabular-nums text-sm text-brand-700">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Format Cetak PDF Resmi Sesuai Referensi LEMBAR KERJA RANCANGAN ARKAS */}
      <div className="hidden print:block print-landscape-first text-slate-900">
        <div className="flex items-start justify-between gap-4 mb-1.5">
          <div className="text-[10px] font-medium text-slate-600">
            Lembar Kerja Rancangan ARKAS · Tahun Anggaran {tahun}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <BrandMark className="w-7 h-7" logo={school.logo} alt={school.name} />
            <div className="text-[9px] leading-tight font-bold text-slate-700">
              <div>Identifikasi</div>
              <div>Refleksi</div>
              <div>Benahi</div>
            </div>
          </div>
        </div>

        <h1 className="text-center text-sm font-bold underline tracking-wide mb-2">
          LEMBAR KERJA RANCANGAN ARKAS
        </h1>

        <ul className="text-[8.5px] leading-snug text-slate-800 space-y-0.5 mb-2.5 list-none">
          <li>
            - Lembar ini digunakan untuk membantu Satuan Pendidikan merencanakan penggunaan
            kegiatan yang memerlukan anggaran dengan lebih rinci.
          </li>
          <li>
            - Informasi di dalam lembar ini nantinya dapat menjadi rujukan saat Satuan Pendidikan{' '}
            <strong>memasukkan rencana kegiatan dan anggaran (RKAS) ke dalam ARKAS.</strong>
          </li>
          <li>
            - Anda dapat menyalin Kegiatan Benahi pada &lsquo;Lembar Kerja RKJP&rsquo; atau RKT
            yang membutuhkan biaya pada tabel di bawah ini.
          </li>
          <li>
            - Nama Satuan: <strong>{school.name}</strong> · NPSN:{' '}
            <strong className="font-mono">{school.npsn}</strong>
          </li>
        </ul>

        <table className="w-full table-fixed border-collapse border border-slate-900 text-[8px] leading-snug">
          <thead>
            <tr className="bg-slate-100 align-top">
              <th className="w-[3.5%] border border-slate-900 p-1.5 text-center font-bold">No</th>
              <th className="w-[14%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Kegiatan Benahi</div>
                <div className="font-normal italic text-[7px]">
                  Kegiatan benahi dari RKJP/RKT yang membutuhkan biaya.
                </div>
              </th>
              <th className="w-[17%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Penjelasan Implementasi Kegiatan</div>
                <div className="font-normal italic text-[7px]">
                  Rincian kegiatan yang lebih spesifik sebagai turunan dari kegiatan benahi.
                </div>
              </th>
              <th className="w-[14%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Kegiatan ARKAS</div>
                <div className="font-normal italic text-[7px]">
                  Padanan nama kegiatan di ARKAS.
                </div>
              </th>
              <th className="w-[17.5%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Uraian Kegiatan ARKAS</div>
                <div className="font-normal italic text-[7px]">
                  Rincian barang/jasa yang akan dibelanjakan untuk mendukung kegiatan dalam 1 tahun.
                </div>
              </th>
              <th className="w-[8%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Bulan Dianggarkan</div>
                <div className="font-normal italic text-[7px]">
                  Bulan membelanjakan barang/jasa.
                </div>
              </th>
              <th className="w-[5.5%] border border-slate-900 p-1.5 text-center">
                <div className="font-bold">Jumlah</div>
                <div className="font-normal italic text-[7px]">Vol 1 tahun.</div>
              </th>
              <th className="w-[6.5%] border border-slate-900 p-1.5 text-center">
                <div className="font-bold">Satuan</div>
                <div className="font-normal italic text-[7px]">rim, kotak, dll.</div>
              </th>
              <th className="w-[7%] border border-slate-900 p-1.5 text-right">
                <div className="font-bold">Harga Satuan</div>
                <div className="font-normal italic text-[7px]">Tiap satuan.</div>
              </th>
              <th className="w-[7%] border border-slate-900 p-1.5 text-right">
                <div className="font-bold">Total</div>
                <div className="font-normal italic text-[7px]">Jumlah × harga.</div>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.length ? (
              items.map((a, idx) => {
                const rowTotal = rowTotalFn(a);
                const cleanKegiatan = (a.kegiatan || '').replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim();
                const padananArkas = [a.kodeArkas, a.kegiatanArkas].filter(Boolean).join(' - ');
                return (
                  <tr key={a.id} className="align-top">
                    <td className="border border-slate-900 p-1.5 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-900 p-1.5 text-justify break-words">
                      {cleanKegiatan || a.kegiatan}
                    </td>
                    <td className="border border-slate-900 p-1.5 text-justify break-words">
                      {a.penjelasan}
                    </td>
                    <td className="border border-slate-900 p-1.5 text-justify break-words">
                      {padananArkas || '-'}
                    </td>
                    <td className="border border-slate-900 p-1.5 text-justify break-words">
                      {a.uraian}
                    </td>
                    <td className="border border-slate-900 p-1.5 text-center">{a.bulan}</td>
                    <td className="border border-slate-900 p-1.5 text-right font-mono tabular-nums">
                      {a.volume}
                    </td>
                    <td className="border border-slate-900 p-1.5 text-center">{a.satuan}</td>
                    <td className="border border-slate-900 p-1.5 text-right font-mono tabular-nums">
                      {formatRupiah(a.harga)}
                    </td>
                    <td className="border border-slate-900 p-1.5 text-right font-mono tabular-nums font-semibold">
                      {formatRupiah(rowTotal)}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={10} className="border border-slate-900 p-3 text-center text-slate-500">
                  Belum ada data anggaran ARKAS.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold">
              <td colSpan={9} className="border border-slate-900 p-1.5 text-right">
                TOTAL ANGGARAN RANCANGAN ARKAS
              </td>
              <td className="border border-slate-900 p-1.5 text-right font-mono tabular-nums">
                {formatRupiah(grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>

        <p className="text-center italic text-[8px] text-slate-600 mt-1.5">
          Silakan tambahkan baris sesuai kebutuhan
        </p>
      </div>
    </>
  );
}
