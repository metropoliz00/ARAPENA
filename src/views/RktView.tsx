import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  Link2,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  IndicatorItem,
  KamusArkasItem,
  PageId,
  RktItem,
  SchoolProfile,
  StandarNasionalKode,
} from '../types/arapena';
import { STANDAR_NASIONAL_LIST } from '../data/dictionaries';
import { exportRktExcel, findKamusArkas, resolveStandarKode } from '../utils/excelUtils';
import { EditableFormattedCell } from '../components/FormattedCellText';
import { parseIndicatorCode, sortRowsHierarchically } from '../utils/hierarchyUtils';
import { enrichRktItemWithIndicators } from '../utils/rktGenerator';
import { BrandMark } from '../components/BrandMark';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';
import { buildPbdDocumentFilename, printWithDocumentName } from '../utils/printUtils';

interface RktViewProps {
  tahun: string;
  school: SchoolProfile;
  items: RktItem[];
  indicators: IndicatorItem[];
  laporanRapor?: IndicatorItem[];
  kamusArkas: KamusArkasItem[];
  savingDb?: boolean;
  onNavigate: (page: PageId) => void;
  onAdd: () => void;
  onUpdate: (id: number, patch: Partial<RktItem>) => void;
  onDelete: (id: number) => void;
  onPickArkasCode: (id: number) => void;
  onPickBarangCode?: (id: number) => void;
  onSendToArkas: (item: RktItem) => void;
  onSaveDb?: () => void;
}

export function RktView({
  tahun,
  school,
  items,
  indicators,
  laporanRapor,
  kamusArkas,
  savingDb = false,
  onNavigate,
  onAdd,
  onUpdate,
  onDelete,
  onPickArkasCode,
  onPickBarangCode,
  onSendToArkas,
  onSaveDb,
}: RktViewProps) {
  const [biayaFilter, setBiayaFilter] = useState<'ALL' | 'TIDAK BERBIAYA' | 'BERBIAYA'>('ALL');

  const orderedItems = useMemo(() => {
    const sorted = sortRowsHierarchically(items, (r) => r.identifikasi);
    return sorted.map((r) =>
      enrichRktItemWithIndicators(r, indicators, laporanRapor, kamusArkas)
    );
  }, [items, indicators, laporanRapor, kamusArkas]);

  const freeCount = useMemo(
    () => orderedItems.filter((r) => r.biaya === 'Tidak').length,
    [orderedItems]
  );
  const costedCount = useMemo(
    () => orderedItems.filter((r) => r.biaya === 'Ya').length,
    [orderedItems]
  );

  const visibleItems = useMemo(() => {
    if (biayaFilter === 'TIDAK BERBIAYA') {
      return orderedItems.filter((r) => r.biaya === 'Tidak');
    }
    if (biayaFilter === 'BERBIAYA') {
      return orderedItems.filter((r) => r.biaya === 'Ya');
    }
    return orderedItems;
  }, [orderedItems, biayaFilter]);

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5 animate-fade-in print:hidden">
        {/* Tier 1: Judul Halaman & Aksi Utama */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              RKT — Rencana Kerja Tahunan ({tahun})
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
              Format 14 kolom resmi ({tahun}) lengkap dengan skor indikator, SNP, dan kode ARKAS
              yang terhubung otomatis dari Program Benahi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Kegiatan</span>
            </button>
            {onSaveDb && <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />}
          </div>
        </div>

        {orderedItems.length === 0 ? (
          <div className="py-12 px-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300">
            <p className="text-sm font-semibold text-slate-700">Belum ada kegiatan RKT</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
              Kirim indikator prioritas dari menu Program Benahi agar kegiatan RKT terisi otomatis,
              atau tambah kegiatan secara manual.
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
                onClick={onAdd}
                className="inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Kegiatan Pertama</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tier 2: Filter & Alat Ekspor */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
                {(
                  [
                    { id: 'ALL', label: `Semua (${orderedItems.length})` },
                    { id: 'TIDAK BERBIAYA', label: `Tidak Berbiaya (${freeCount})` },
                    { id: 'BERBIAYA', label: `Berbiaya (${costedCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBiayaFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      biayaFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportRktExcel(orderedItems, school, tahun, indicators, laporanRapor)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / PDF</span>
                </button>
              </div>
            </div>

            <p className="hidden lg:block text-[11px] text-slate-400">
              Geser tabel ke kanan/kiri untuk melihat seluruh 14 kolom resmi RKT.
            </p>

            {/* Tabel Desktop 14 Kolom Resmi */}
            <div className="hidden lg:block border border-slate-200 rounded-xl overflow-auto max-h-[72vh] print:max-h-none print:overflow-visible bg-white">
              <table className="w-[2180px] table-fixed text-xs border-collapse">
                <colgroup>
                  <col className="w-[48px]" />
                  <col className="w-[68px]" />
                  <col className="w-[196px]" />
                  <col className="w-[82px]" />
                  <col className="w-[88px]" />
                  <col className="w-[102px]" />
                  <col className="w-[270px]" />
                  <col className="w-[136px]" />
                  <col className="w-[240px]" />
                  <col className="w-[310px]" />
                  <col className="w-[86px]" />
                  <col className="w-[118px]" />
                  <col className="w-[132px]" />
                  <col className="w-[236px]" />
                  <col className="w-[68px]" />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-700 shadow-[inset_0_-1px_0_#e2e8f0]">
                  <tr className="bg-slate-50">
                    <th rowSpan={2} className="px-2 py-2.5 text-center border-r border-slate-200">
                      No
                    </th>
                    <th
                      colSpan={5}
                      className="px-3 py-2 text-center border-r border-b border-slate-200"
                    >
                      Identifikasi (Prioritas Perbaikan Layanan)
                    </th>
                    <th rowSpan={2} className="px-3 py-2.5 text-left border-r border-slate-200">
                      Akar Masalah
                    </th>
                    <th rowSpan={2} className="px-3 py-2.5 text-left border-r border-slate-200">
                      Sumber Data Lain
                    </th>
                    <th rowSpan={2} className="px-3 py-2.5 text-left border-r border-slate-200">
                      Kegiatan Benahi
                    </th>
                    <th rowSpan={2} className="px-3 py-2.5 text-left border-r border-slate-200">
                      Penjelasan Implementasi
                    </th>
                    <th rowSpan={2} className="px-2 py-2.5 text-center border-r border-slate-200">
                      Biaya?
                    </th>
                    <th rowSpan={2} className="px-2 py-2.5 text-center border-r border-slate-200">
                      Nama SNP
                    </th>
                    <th rowSpan={2} className="px-2 py-2.5 text-center border-r border-slate-200">
                      Kode ARKAS
                    </th>
                    <th rowSpan={2} className="px-3 py-2.5 text-left border-r border-slate-200">
                      Kegiatan ARKAS / Non ARKAS
                    </th>
                    <th rowSpan={2} className="px-2 py-2.5 text-center">
                      Aksi
                    </th>
                  </tr>
                  <tr className="bg-slate-100 text-[11px] font-semibold text-slate-600">
                    <th className="px-2 py-2 text-center border-r border-slate-200">Kode</th>
                    <th className="px-3 py-2 text-left border-r border-slate-200">
                      Nama Indikator
                    </th>
                    <th className="px-2 py-2 text-center border-r border-slate-200">
                      Skor {tahun}
                    </th>
                    <th className="px-2 py-2 text-center border-r border-slate-200">Capaian</th>
                    <th className="px-2 py-2 text-center border-r border-slate-200">
                      Perubahan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleItems.map((r, idx) => {
                    const refArkas = findKamusArkas(r.kodeArkas, kamusArkas);
                    const codeInfo = parseIndicatorCode(r.kodeIndikator || r.identifikasi);
                    const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                    const isCosted = r.biaya === 'Ya';
                    const cleanKegiatan = r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '');
                    const activeStandar = resolveStandarKode(
                      r.standarKode,
                      r.kodeArkas,
                      `${r.kegiatan} ${r.penjelasan}`
                    );
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="px-2 py-3 text-center font-mono text-xs text-slate-500 tabular-nums border-r border-slate-100">
                          {idx + 1}
                        </td>
                        <td className="px-2 py-3 text-center border-r border-slate-100">
                          <EditableFormattedCell
                            value={r.kodeIndikator || ''}
                            placeholder="A.1"
                            align="center"
                            textClassName="font-mono text-xs font-semibold text-brand-700"
                            onSave={(next) => onUpdate(r.id, { kodeIndikator: next })}
                          />
                        </td>
                        <td className="px-3 py-3 border-r border-slate-100">
                          <EditableFormattedCell
                            value={r.namaIndikator || r.identifikasi}
                            placeholder="Nama indikator..."
                            align="justify"
                            indentDepth={indentDepth}
                            textClassName="text-xs font-semibold leading-relaxed text-slate-800"
                            onSave={(next) =>
                              onUpdate(r.id, { namaIndikator: next, identifikasi: next })
                            }
                          />
                        </td>
                        <td className="px-2 py-3 text-center border-r border-slate-100">
                          <EditableFormattedCell
                            value={r.skorCapaian || '-'}
                            placeholder="-"
                            align="center"
                            textClassName="font-mono tabular-nums text-xs font-semibold text-slate-800"
                            onSave={(next) => onUpdate(r.id, { skorCapaian: next })}
                          />
                        </td>
                        <td className="px-2 py-3 text-center border-r border-slate-100">
                          <EditableFormattedCell
                            value={r.capaian || '-'}
                            placeholder="Baik/Sedang"
                            align="center"
                            textClassName="text-xs font-medium text-slate-700"
                            onSave={(next) => onUpdate(r.id, { capaian: next })}
                          />
                        </td>
                        <td className="px-2 py-3 text-center border-r border-slate-100">
                          <EditableFormattedCell
                            value={r.perubahanSkor || '-'}
                            placeholder="Naik/Turun"
                            align="center"
                            textClassName="text-[11px] font-mono tabular-nums text-slate-600"
                            onSave={(next) => onUpdate(r.id, { perubahanSkor: next })}
                          />
                        </td>
                        <td className="px-3 py-3 border-r border-slate-100">
                          <EditableFormattedCell
                            value={r.akar}
                            placeholder="Akar masalah..."
                            align="justify"
                            textClassName="text-xs leading-relaxed text-slate-600"
                            onSave={(next) => onUpdate(r.id, { akar: next })}
                          />
                        </td>
                        <td className="px-3 py-3 border-r border-slate-100">
                          <EditableFormattedCell
                            value={(r.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA')}
                            placeholder="Klik untuk mengisi (mis. Dapodik, Hasil TKA, Supervisi)"
                            align="justify"
                            textClassName="text-xs leading-relaxed text-slate-600"
                            onSave={(next) => onUpdate(r.id, { sumberData: next.trim() })}
                          />
                        </td>
                        <td className="px-3 py-3 border-r border-slate-100">
                          <EditableFormattedCell
                            value={cleanKegiatan}
                            placeholder="Kegiatan benahi..."
                            align="justify"
                            textClassName="text-xs leading-relaxed text-slate-800"
                            onSave={(next) =>
                              onUpdate(r.id, {
                                kegiatan: `${isCosted ? '[BERBIAYA]' : '[TIDAK BERBIAYA]'} ${next.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '')}`,
                              })
                            }
                          />
                        </td>
                        <td className="px-3 py-3 border-r border-slate-100">
                          <EditableFormattedCell
                            value={r.penjelasan}
                            placeholder="Penjelasan implementasi..."
                            align="justify"
                            textClassName="text-xs leading-relaxed text-slate-600"
                            onSave={(next) => onUpdate(r.id, { penjelasan: next })}
                          />
                        </td>
                        <td className="px-2 py-3 text-center border-r border-slate-100">
                          <select
                            aria-label="Butuh biaya"
                            value={r.biaya}
                            onChange={(e) => {
                              const nextBiaya = e.target.value as 'Ya' | 'Tidak';
                              const nextKode = nextBiaya === 'Ya' ? r.kodeArkas || '04.06.13' : '';
                              const nextRef = findKamusArkas(nextKode, kamusArkas);
                              onUpdate(r.id, {
                                biaya: nextBiaya,
                                kategoriBiaya: nextBiaya === 'Ya' ? 'BERBIAYA' : 'TIDAK BERBIAYA',
                                kegiatan: `${nextBiaya === 'Ya' ? '[BERBIAYA]' : '[TIDAK BERBIAYA]'} ${cleanKegiatan}`,
                                kodeArkas: nextKode,
                                kegiatanArkas:
                                  nextBiaya === 'Ya'
                                    ? nextRef
                                      ? `Kegiatan ARKAS\n${nextRef.uraian}`
                                      : 'Kegiatan ARKAS'
                                    : 'Non ARKAS',
                                kodeBarang: nextBiaya === 'Ya' ? r.kodeBarang || '' : '',
                                rekeningBelanja: nextBiaya === 'Ya' ? r.rekeningBelanja || '' : '',
                                sumberDana:
                                  nextBiaya === 'Ya'
                                    ? r.sumberDana && !/non-anggaran/i.test(r.sumberDana)
                                      ? r.sumberDana
                                      : 'BOSP Reguler'
                                    : 'Non-Anggaran (Rp 0)',
                              });
                            }}
                            className={`w-full text-xs font-semibold rounded-md border px-1.5 py-1 bg-white outline-none focus:border-brand-600 ${
                              isCosted
                                ? 'border-emerald-200 text-emerald-700'
                                : 'border-slate-200 text-slate-600'
                            }`}
                          >
                            <option value="Ya">Ya</option>
                            <option value="Tidak">Tidak</option>
                          </select>
                        </td>
                        <td className="px-2 py-3 text-center border-r border-slate-100">
                          <select
                            aria-label="Nama SNP"
                            value={activeStandar}
                            onChange={(e) => {
                              const kodeSnp = e.target.value as StandarNasionalKode;
                              const std = STANDAR_NASIONAL_LIST.find((s) => s.kode === kodeSnp);
                              onUpdate(r.id, {
                                standarKode: kodeSnp,
                                namaSnp: std?.singkat || 'PTK',
                              });
                            }}
                            className="w-full text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-1.5 py-1 outline-none focus:border-brand-600"
                          >
                            {STANDAR_NASIONAL_LIST.map((s) => (
                              <option key={s.kode} value={s.kode}>
                                {s.singkat}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-3 text-center border-r border-slate-100 space-y-1.5">
                          {isCosted ? (
                            <>
                              <div className="flex items-center gap-1 w-full">
                                <input
                                  type="text"
                                  value={r.kodeArkas}
                                  onChange={(e) => onUpdate(r.id, { kodeArkas: e.target.value })}
                                  placeholder="04.06.13"
                                  title={refArkas?.uraian || 'Kode ARKAS'}
                                  className="min-w-0 flex-1 text-center text-xs font-mono font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded-md px-1.5 py-1 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => onPickArkasCode(r.id)}
                                  title="Cari & pilih Kode ARKAS yang cocok"
                                  className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 shrink-0 cursor-pointer"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {onPickBarangCode && (
                                <button
                                  type="button"
                                  onClick={() => onPickBarangCode(r.id)}
                                  title={
                                    r.rekeningBelanja
                                      ? `Rekening: ${r.rekeningBelanja} (klik untuk ubah)`
                                      : 'Pilih Kode Rekening / Kode Barang'
                                  }
                                  className="w-full inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-brand-50 hover:border-brand-200 text-[10px] font-mono text-slate-600 hover:text-brand-700 transition-colors cursor-pointer truncate"
                                >
                                  <Link2 className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">
                                    {r.kodeBarang || 'Pilih Rekening'}
                                  </span>
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400 font-mono">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3 border-r border-slate-100">
                          <EditableFormattedCell
                            value={
                              isCosted ? r.kegiatanArkas || 'Kegiatan ARKAS' : 'Non ARKAS'
                            }
                            placeholder="Padanan ARKAS / Non ARKAS"
                            align="justify"
                            textClassName={`text-xs leading-relaxed ${
                              isCosted ? 'text-brand-800 font-medium' : 'text-slate-500'
                            }`}
                            onSave={(next) => onUpdate(r.id, { kegiatanArkas: next })}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <div className="flex flex-col items-center justify-center gap-1">
                            {isCosted && (
                              <button
                                type="button"
                                onClick={() => onSendToArkas(r)}
                                title="Kirim ke ARKAS"
                                className="p-1.5 rounded-md text-brand-700 hover:bg-brand-50 cursor-pointer"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDelete(r.id)}
                              title="Hapus baris RKT"
                              className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tampilan Kartu Layar Kecil / Tablet */}
            <div className="lg:hidden space-y-3">
              {visibleItems.map((r, idx) => {
                const isCosted = r.biaya === 'Ya';
                const cleanKegiatan = r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '');
                const activeStandar = resolveStandarKode(
                  r.standarKode,
                  r.kodeArkas,
                  `${r.kegiatan} ${r.penjelasan}`
                );
                return (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <span className="font-mono font-semibold text-slate-500 tabular-nums">
                          #{idx + 1} · {r.kodeIndikator || '-'} ·{' '}
                          {isCosted ? 'Berbiaya' : 'Tidak Berbiaya'}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          Skor: {r.skorCapaian} ({r.capaian}) · {r.perubahanSkor}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isCosted && (
                          <button
                            type="button"
                            onClick={() => onSendToArkas(r)}
                            title="Kirim ke ARKAS"
                            className="p-1.5 rounded-md text-brand-700 hover:bg-brand-50 cursor-pointer"
                          >
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(r.id)}
                          title="Hapus baris RKT"
                          className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          Nama Indikator
                        </div>
                        <EditableFormattedCell
                          value={r.namaIndikator || r.identifikasi}
                          align="left"
                          textClassName="font-semibold text-brand-700"
                          onSave={(next) =>
                            onUpdate(r.id, { namaIndikator: next, identifikasi: next })
                          }
                        />
                      </div>
                      <div className="border-t border-slate-200/70 pt-2">
                        <div className="text-[11px] font-semibold text-slate-500">Akar Masalah</div>
                        <EditableFormattedCell
                          value={r.akar}
                          align="left"
                          textClassName="text-slate-600"
                          onSave={(next) => onUpdate(r.id, { akar: next })}
                        />
                      </div>
                      <div className="border-t border-slate-200/70 pt-2">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Sumber Data Lain
                        </div>
                        <EditableFormattedCell
                          value={(r.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA')}
                          placeholder="Klik untuk mengisi (mis. Dapodik, Hasil TKA, Supervisi)"
                          align="left"
                          textClassName="text-slate-600"
                          onSave={(next) => onUpdate(r.id, { sumberData: next.trim() })}
                        />
                      </div>
                      <div className="border-t border-slate-200/70 pt-2">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Kegiatan Benahi
                        </div>
                        <EditableFormattedCell
                          value={cleanKegiatan}
                          align="left"
                          textClassName="text-slate-800"
                          onSave={(next) =>
                            onUpdate(r.id, {
                              kegiatan: `${isCosted ? '[BERBIAYA]' : '[TIDAK BERBIAYA]'} ${next.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '')}`,
                            })
                          }
                        />
                      </div>
                      <div className="border-t border-slate-200/70 pt-2">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Penjelasan Implementasi
                        </div>
                        <EditableFormattedCell
                          value={r.penjelasan}
                          align="left"
                          textClassName="text-slate-600"
                          onSave={(next) => onUpdate(r.id, { penjelasan: next })}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <select
                        value={r.biaya}
                        onChange={(e) => {
                          const nextBiaya = e.target.value as 'Ya' | 'Tidak';
                          onUpdate(r.id, {
                            biaya: nextBiaya,
                            kategoriBiaya: nextBiaya === 'Ya' ? 'BERBIAYA' : 'TIDAK BERBIAYA',
                            kegiatan: `${nextBiaya === 'Ya' ? '[BERBIAYA]' : '[TIDAK BERBIAYA]'} ${cleanKegiatan}`,
                            kodeArkas: nextBiaya === 'Ya' ? r.kodeArkas || '04.06.13' : '',
                            kegiatanArkas:
                              nextBiaya === 'Ya' ? r.kegiatanArkas || 'Kegiatan ARKAS' : 'Non ARKAS',
                          });
                        }}
                        className="text-xs font-semibold rounded border border-slate-200 px-2 py-1.5 bg-white"
                      >
                        <option value="Ya">Biaya: Ya</option>
                        <option value="Tidak">Biaya: Tidak</option>
                      </select>
                      <select
                        value={activeStandar}
                        onChange={(e) => {
                          const kodeSnp = e.target.value as StandarNasionalKode;
                          const std = STANDAR_NASIONAL_LIST.find((s) => s.kode === kodeSnp);
                          onUpdate(r.id, {
                            standarKode: kodeSnp,
                            namaSnp: std?.singkat || 'PTK',
                          });
                        }}
                        className="text-xs rounded border border-slate-200 px-2 py-1.5 bg-white"
                      >
                        {STANDAR_NASIONAL_LIST.map((s) => (
                          <option key={s.kode} value={s.kode}>
                            SNP: {s.singkat}
                          </option>
                        ))}
                      </select>
                      {isCosted && (
                        <>
                          <div className="col-span-2 flex items-center gap-1">
                            <input
                              type="text"
                              value={r.kodeArkas}
                              onChange={(e) => onUpdate(r.id, { kodeArkas: e.target.value })}
                              placeholder="Kode ARKAS"
                              className="flex-1 min-w-0 font-mono text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded px-2 py-1.5 outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => onPickArkasCode(r.id)}
                              title="Pilih Kode ARKAS"
                              className="p-2 rounded border border-slate-200 bg-white text-slate-600 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {onPickBarangCode && (
                            <div className="col-span-2 flex items-center gap-1">
                              <input
                                type="text"
                                value={r.kodeBarang || ''}
                                onChange={(e) => onUpdate(r.id, { kodeBarang: e.target.value })}
                                placeholder="Kode Rekening / Barang"
                                className="flex-1 min-w-0 font-mono text-xs text-slate-700 bg-white border border-slate-200 rounded px-2 py-1.5 outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => onPickBarangCode(r.id)}
                                title="Pilih Kode Rekening / Barang"
                                className="p-2 rounded border border-slate-200 bg-white text-slate-600 cursor-pointer"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Format Cetak PDF Resmi Sesuai Referensi RKT (14 Kolom Landscape) */}
      <div className="hidden print:block print-landscape-first text-slate-900">
        <div className="flex items-start justify-between gap-4 mb-2">
          <div className="flex-1">
            <h1 className="text-center text-xs font-bold underline tracking-wide mb-2">
              LEMBAR RENCANA KERJA TAHUNAN (RKT)
            </h1>
            <table className="w-full max-w-md border-collapse text-[9px]">
              <tbody>
                <tr>
                  <td className="border border-slate-900 px-2 py-0.5 font-bold w-24">
                    Nama Satuan
                  </td>
                  <td className="border border-slate-900 px-2 py-0.5 font-semibold">
                    : {school.name}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-900 px-2 py-0.5 font-bold">NPSN</td>
                  <td className="border border-slate-900 px-2 py-0.5 font-mono">
                    : {school.npsn}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <BrandMark className="w-7 h-7" logo={school.logo} alt={school.name} />
            <div className="text-[8.5px] leading-tight font-bold text-slate-700">
              <div>Identifikasi</div>
              <div>Refleksi</div>
              <div>Benahi</div>
            </div>
          </div>
        </div>

        <table className="w-full table-fixed border-collapse border border-slate-900 text-[7.5px] leading-snug">
          <thead>
            <tr className="bg-[#eaf2df]">
              <th rowSpan={2} className="w-[2.5%] border border-slate-900 p-1 text-center font-bold">
                No
              </th>
              <th colSpan={5} className="w-[27.5%] border border-slate-900 p-1 text-center">
                <div className="font-bold">Identifikasi</div>
                <div className="font-normal">
                  Nama indikator yang menjadi prioritas perbaikan layanan di tahun mendatang
                </div>
              </th>
              <th
                rowSpan={2}
                className="w-[14%] border border-slate-900 p-1 text-left align-top"
              >
                <div className="font-bold">Akar Masalah</div>
                <div className="font-normal">
                  Identifikasi akar masalah dari indikator yang ingin diperbaiki (dapat ditinjau dari
                  indikator Rapor Pendidikan atau penyebab lain yang menurut Anda relevan)
                </div>
              </th>
              <th
                rowSpan={2}
                className="w-[7%] border border-slate-900 p-1 text-left align-top"
              >
                <div className="font-bold">
                  Sumber Data yang lain jika ada (Akreditasi, TKA, Supervisi dll)
                </div>
              </th>
              <th
                rowSpan={2}
                className="w-[13%] border border-slate-900 p-1 text-left align-top"
              >
                <div className="font-bold">Kegiatan Benahi</div>
                <div className="font-normal">Kegiatan untuk menyelesaikan akar masalah</div>
              </th>
              <th
                rowSpan={2}
                className="w-[15%] border border-slate-900 p-1 text-left align-top"
              >
                <div className="font-bold">Penjelasan Implementasi Kegiatan</div>
                <div className="font-normal">
                  Rincian kegiatan yang lebih spesifik sebagai turunan dari kegiatan benahi.
                </div>
              </th>
              <th
                rowSpan={2}
                className="w-[4.5%] border border-slate-900 p-1 text-center align-top"
              >
                <div className="font-bold">Apakah Kegiatan Membutuhkan Biaya?</div>
                <div className="font-normal">Diisi dengan &ldquo;Ya&rdquo; / &ldquo;Tidak&rdquo;.</div>
              </th>
              <th
                rowSpan={2}
                className="w-[4.5%] border border-slate-900 p-1 text-center align-top"
              >
                <div className="font-bold">Nama SNP</div>
                <div className="font-normal">Tuliskan nama Standar Nasional Pendidikan</div>
              </th>
              <th
                rowSpan={2}
                className="w-[5%] border border-slate-900 p-1 text-center align-top"
              >
                <div className="font-bold">Kode ARKAS</div>
                <div className="font-normal">
                  Masukkan kode kegiatan ARKAS jika menganggarkan ke ARKAS
                </div>
              </th>
              <th
                rowSpan={2}
                className="w-[7%] border border-slate-900 p-1 text-left align-top"
              >
                <div className="font-bold">Kegiatan ARKAS/Non ARKAS</div>
                <div className="font-normal">
                  Padanan nama kegiatan ARKAS atau Non ARKAS jika tidak berbiaya.
                </div>
              </th>
            </tr>
            <tr className="bg-[#eaf2df]">
              <th className="w-[4%] border border-slate-900 p-1 text-center font-bold">
                Kode Indikator
              </th>
              <th className="w-[9%] border border-slate-900 p-1 text-center font-bold">
                Nama Indikator
              </th>
              <th className="w-[5.5%] border border-slate-900 p-1 text-center font-bold">
                Skor Capaian Rapor Tahun Data {tahun}
              </th>
              <th className="w-[4%] border border-slate-900 p-1 text-center font-bold">
                Capaian
              </th>
              <th className="w-[5%] border border-slate-900 p-1 text-center font-bold">
                Perubahan Skor Dari Tahun Lalu
              </th>
            </tr>
          </thead>
          <tbody>
            {orderedItems.length ? (
              orderedItems.map((r, idx) => (
                <tr key={r.id} className="align-top">
                  <td className="border border-slate-900 p-1 text-center font-mono">{idx + 1}</td>
                  <td className="border border-slate-900 p-1 text-center font-mono font-semibold">
                    {r.kodeIndikator || '-'}
                  </td>
                  <td className="border border-slate-900 p-1 text-justify break-words">
                    {r.namaIndikator || r.identifikasi}
                  </td>
                  <td className="border border-slate-900 p-1 text-center font-mono">
                    {r.skorCapaian || '-'}
                  </td>
                  <td className="border border-slate-900 p-1 text-center">{r.capaian || '-'}</td>
                  <td className="border border-slate-900 p-1 text-center">
                    {r.perubahanSkor || '-'}
                  </td>
                  <td className="border border-slate-900 p-1 text-justify break-words">{r.akar}</td>
                  <td className="border border-slate-900 p-1 text-justify break-words">
                    {(r.sumberData ?? 'Dapodik, Hasil TKA').replace(/\bANBK\b/gi, 'TKA').trim() || '-'}
                  </td>
                  <td className="border border-slate-900 p-1 text-justify break-words">
                    {r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim()}
                  </td>
                  <td className="border border-slate-900 p-1 text-justify break-words">
                    {r.penjelasan}
                  </td>
                  <td className="border border-slate-900 p-1 text-center font-semibold">
                    {r.biaya}
                  </td>
                  <td className="border border-slate-900 p-1 text-center">{r.namaSnp || '-'}</td>
                  <td className="border border-slate-900 p-1 text-center font-mono">
                    {r.biaya === 'Ya' ? r.kodeArkas || '-' : '-'}
                  </td>
                  <td className="border border-slate-900 p-1 text-justify break-words whitespace-pre-line">
                    {r.biaya === 'Ya' ? r.kegiatanArkas || 'Kegiatan ARKAS' : 'Non ARKAS'}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={14} className="border border-slate-900 p-3 text-center text-slate-500">
                  Belum ada data RKT.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <p className="text-center italic text-[8px] text-slate-600 mt-1">
          Tambahkan baris sesuai kebutuhan
        </p>
      </div>
    </>
  );
}
