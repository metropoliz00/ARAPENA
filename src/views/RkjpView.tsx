import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type { PageId, RkjpItem, SchoolProfile } from '../types/arapena';
import { exportRkjpExcel } from '../utils/excelUtils';
import { EditableFormattedCell } from '../components/FormattedCellText';
import { parseIndicatorCode, sortRowsHierarchically } from '../utils/hierarchyUtils';
import { BrandMark } from '../components/BrandMark';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';
import { buildPbdDocumentFilename, printWithDocumentName } from '../utils/printUtils';

interface RkjpViewProps {
  tahun: string;
  school: SchoolProfile;
  items: RkjpItem[];
  savingDb?: boolean;
  onNavigate: (page: PageId) => void;
  onAdd: () => void;
  onUpdate: (id: number, patch: Partial<RkjpItem>) => void;
  onDelete: (id: number) => void;
  onSaveDb?: () => void;
}

export function RkjpView({
  tahun,
  school,
  items,
  savingDb = false,
  onNavigate,
  onAdd,
  onUpdate,
  onDelete,
  onSaveDb,
}: RkjpViewProps) {
  const [biayaFilter, setBiayaFilter] = useState<'ALL' | 'TIDAK BERBIAYA' | 'BERBIAYA'>('ALL');

  const orderedItems = useMemo(
    () => sortRowsHierarchically(items, (r) => r.identifikasi),
    [items]
  );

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

  const tglCetak = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5 animate-fade-in print:hidden">
        {/* Tier 1: Judul Halaman & Aksi Utama */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              RKJP — Rencana Kerja Jangka Pendek ({tahun})
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
              Lembar kesepakatan prioritas 6 kolom ({tahun}), terhubung otomatis saat indikator
              prioritas dikirim dari Program Benahi.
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
            <p className="text-sm font-semibold text-slate-700">Belum ada kegiatan RKJP</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
              Kirim indikator prioritas dari menu Program Benahi agar kegiatan RKJP terisi otomatis,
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
                  onClick={() => exportRkjpExcel(orderedItems, school, tahun)}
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

            {/* Tabel Desktop 6 Kolom Resmi + Aksi */}
            <div className="hidden md:block border border-slate-200 rounded-xl overflow-auto max-h-[72vh] print:max-h-none print:overflow-visible">
              <table className="w-full table-fixed text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-700 shadow-[inset_0_-1px_0_#e2e8f0]">
                  <tr>
                    <th className="w-[4.5%] px-2 py-3 text-center">No</th>
                    <th className="w-[16%] px-3 py-3 text-left">Identifikasi</th>
                    <th className="w-[20%] px-3 py-3 text-left">Akar Masalah</th>
                    <th className="w-[20%] px-3 py-3 text-left">Kegiatan Benahi</th>
                    <th className="w-[24.5%] px-3 py-3 text-left">
                      Penjelasan Implementasi Kegiatan
                    </th>
                    <th className="w-[10%] px-2 py-3 text-center">Biaya?</th>
                    <th className="w-[5%] px-2 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleItems.map((r, idx) => {
                    const codeInfo = parseIndicatorCode(r.identifikasi);
                    const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                    const isCosted = r.biaya === 'Ya';
                    const cleanKegiatan = r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '');
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="px-2 py-3 text-center font-mono text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3">
                          <EditableFormattedCell
                            value={r.identifikasi}
                            placeholder="Nama indikator prioritas..."
                            align="justify"
                            indentDepth={indentDepth}
                            textClassName="font-semibold text-brand-700 leading-relaxed"
                            onSave={(next) => onUpdate(r.id, { identifikasi: next })}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <EditableFormattedCell
                            value={r.akar}
                            placeholder="Akar masalah..."
                            align="justify"
                            textClassName="text-slate-600 leading-relaxed"
                            onSave={(next) => onUpdate(r.id, { akar: next })}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <EditableFormattedCell
                            value={cleanKegiatan}
                            placeholder="Kegiatan benahi..."
                            align="justify"
                            textClassName="text-slate-800 leading-relaxed"
                            onSave={(next) =>
                              onUpdate(r.id, {
                                kegiatan: `${isCosted ? '[BERBIAYA]' : '[TIDAK BERBIAYA]'} ${next.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '')}`,
                              })
                            }
                          />
                        </td>
                        <td className="px-3 py-3">
                          <EditableFormattedCell
                            value={r.penjelasan}
                            placeholder="Rincian kegiatan spesifik..."
                            align="justify"
                            textClassName="text-slate-600 leading-relaxed"
                            onSave={(next) => onUpdate(r.id, { penjelasan: next })}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <select
                            aria-label="Apakah kegiatan membutuhkan biaya"
                            value={r.biaya}
                            onChange={(e) => {
                              const nextBiaya = e.target.value as 'Ya' | 'Tidak';
                              onUpdate(r.id, {
                                biaya: nextBiaya,
                                kategoriBiaya: nextBiaya === 'Ya' ? 'BERBIAYA' : 'TIDAK BERBIAYA',
                                kegiatan: `${nextBiaya === 'Ya' ? '[BERBIAYA]' : '[TIDAK BERBIAYA]'} ${cleanKegiatan}`,
                                kodeArkas: nextBiaya === 'Ya' ? r.kodeArkas || '05.02.05' : '',
                              });
                            }}
                            className={`w-full max-w-[80px] text-xs font-semibold rounded-md border px-2 py-1 bg-white outline-none focus:border-brand-600 ${
                              isCosted
                                ? 'border-emerald-200 text-emerald-700'
                                : 'border-slate-200 text-slate-600'
                            }`}
                          >
                            <option value="Ya">Ya</option>
                            <option value="Tidak">Tidak</option>
                          </select>
                        </td>
                        <td className="px-2 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => onDelete(r.id)}
                            title="Hapus baris RKJP"
                            className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tampilan Kartu Layar Kecil */}
            <div className="md:hidden space-y-3">
              {visibleItems.map((r, idx) => {
                const codeInfo = parseIndicatorCode(r.identifikasi);
                const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                const isCosted = r.biaya === 'Ya';
                const cleanKegiatan = r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '');
                return (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-500 tabular-nums">
                        #{idx + 1} · {isCosted ? 'Berbiaya' : 'Tidak Berbiaya'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDelete(r.id)}
                        title="Hapus baris RKJP"
                        className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">Identifikasi</div>
                        <EditableFormattedCell
                          value={r.identifikasi}
                          align="left"
                          indentDepth={indentDepth}
                          textClassName="font-semibold text-brand-700"
                          onSave={(next) => onUpdate(r.id, { identifikasi: next })}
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
                          Penjelasan Implementasi Kegiatan
                        </div>
                        <EditableFormattedCell
                          value={r.penjelasan}
                          align="left"
                          textClassName="text-slate-600"
                          onSave={(next) => onUpdate(r.id, { penjelasan: next })}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600">
                        Membutuhkan Biaya?
                      </span>
                      <select
                        value={r.biaya}
                        onChange={(e) => {
                          const nextBiaya = e.target.value as 'Ya' | 'Tidak';
                          onUpdate(r.id, {
                            biaya: nextBiaya,
                            kategoriBiaya: nextBiaya === 'Ya' ? 'BERBIAYA' : 'TIDAK BERBIAYA',
                            kegiatan: `${nextBiaya === 'Ya' ? '[BERBIAYA]' : '[TIDAK BERBIAYA]'} ${cleanKegiatan}`,
                          });
                        }}
                        className="text-xs font-semibold rounded-md border border-slate-200 px-2.5 py-1 bg-white outline-none"
                      >
                        <option value="Ya">Ya</option>
                        <option value="Tidak">Tidak</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Keterangan Pengesahan Ringkas */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                Mengetahui (Komite):{' '}
                <strong className="text-slate-700">
                  {school.komite || 'Ketua Komite Sekolah'}
                </strong>
              </span>
              <span>
                Mengesahkan Kepala Sekolah:{' '}
                <strong className="text-slate-700">{school.kepsek || '-'}</strong>
              </span>
            </div>
          </>
        )}
      </div>

      {/* Format Cetak PDF Resmi Sesuai Referensi RKJP */}
      <div className="hidden print:block print-landscape-first text-slate-900">
        <div className="flex items-start justify-between gap-4 mb-2">
          <div className="text-[10px] font-medium text-slate-600">
            Rencana Kerja Jangka Pendek (RKJP) · Tahun {tahun}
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
          LEMBAR RENCANA KERJA JANGKA PENDEK (RKJP)
        </h1>

        <ul className="text-[8.5px] leading-snug text-slate-800 space-y-0.5 mb-2.5 list-none">
          <li>
            - Di lembar kerja ini, Anda dapat <strong>memasukkan</strong> prioritas perbaikan
            layanan yang sudah disepakati bersama dan mulai melakukan perencanaan tahun ajaran dan
            anggaran mendatang.
          </li>
          <li>
            - Tentukan prioritas perbaikan yang dirasa paling sesuai dengan kebutuhan Satuan
            Pendidikan Anda dengan <strong>mempertimbangkan pemaksimalan sumber daya anggaran.</strong>
          </li>
          <li>
            - Sebagai alat bantu dalam menyusun RKJP, Anda juga dapat menggunakan lembar 2.1
            Rekomendasi Keseluruhan dan lembar 2.2 Rekomendasi Prioritas.
          </li>
          <li>
            - Pastikan perencanaan yang disusun mengakomodasi aspek: <strong>1) pembelajaran tahun ajaran depan; 2) pengembangan kompetensi pendidik dan tenaga kependidikan; dan 3) sumber daya.</strong>
          </li>
          <li>
            - Setiap kegiatan benahi dapat diimplementasikan menjadi lebih dari satu bentuk kegiatan
            sesuai dengan cara yang dirasa paling tepat oleh satuan pendidikan Anda.
          </li>
          <li>
            - Tidak semua kegiatan benahi membutuhkan biaya. Untuk kegiatan yang membutuhkan biaya,
            Anda perlu membuat perincian lebih lanjut di &lsquo;Lembar Kerja ARKAS&rsquo;.
          </li>
        </ul>

        <table className="w-full border-collapse border border-slate-900 text-[9.5px] mb-2.5">
          <tbody>
            <tr>
              <td className="border border-slate-900 px-2 py-1 font-bold w-28">Nama Satuan</td>
              <td className="border border-slate-900 px-2 py-1 font-semibold">{school.name}</td>
            </tr>
            <tr>
              <td className="border border-slate-900 px-2 py-1 font-bold">NPSN</td>
              <td className="border border-slate-900 px-2 py-1 font-mono">{school.npsn}</td>
            </tr>
          </tbody>
        </table>

        <table className="w-full table-fixed border-collapse border border-slate-900 text-[8.5px] leading-snug">
          <thead>
            <tr className="bg-slate-100 align-top">
              <th className="w-[4%] border border-slate-900 p-1.5 text-center font-bold">No</th>
              <th className="w-[16%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Identifikasi</div>
                <div className="font-normal italic text-[7.5px]">
                  Nama indikator yang menjadi prioritas perbaikan layanan di tahun mendatang
                </div>
              </th>
              <th className="w-[21%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Akar Masalah</div>
                <div className="font-normal italic text-[7.5px]">
                  Identifikasi akar masalah dari indikator yang ingin diperbaiki (dapat ditinjau dari
                  indikator Rapor Pendidikan atau penyebab lain yang menurut Anda relevan)
                </div>
              </th>
              <th className="w-[20%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Kegiatan Benahi</div>
                <div className="font-normal italic text-[7.5px]">
                  Kegiatan untuk menyelesaikan akar masalah
                </div>
              </th>
              <th className="w-[28%] border border-slate-900 p-1.5 text-left">
                <div className="font-bold">Penjelasan Implementasi Kegiatan</div>
                <div className="font-normal italic text-[7.5px]">
                  Rincian kegiatan yang lebih spesifik sebagai turunan dari kegiatan benahi.
                </div>
              </th>
              <th className="w-[11%] border border-slate-900 p-1.5 text-center">
                <div className="font-bold">Apakah Kegiatan Membutuhkan Biaya?</div>
                <div className="font-normal italic text-[7.5px]">
                  Diisi dengan &ldquo;Ya&rdquo; / &ldquo;Tidak&rdquo;.
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {orderedItems.length ? (
              orderedItems.map((r, idx) => (
                <tr key={r.id} className="align-top">
                  <td className="border border-slate-900 p-1.5 text-center font-mono">{idx + 1}</td>
                  <td className="border border-slate-900 p-1.5 font-medium text-justify break-words">
                    {r.identifikasi}
                  </td>
                  <td className="border border-slate-900 p-1.5 text-justify break-words">
                    {r.akar}
                  </td>
                  <td className="border border-slate-900 p-1.5 text-justify break-words">
                    {r.kegiatan.replace(/^\[(TIDAK BERBIAYA|BERBIAYA)\]\s*/i, '').trim()}
                  </td>
                  <td className="border border-slate-900 p-1.5 text-justify break-words">
                    {r.penjelasan}
                  </td>
                  <td className="border border-slate-900 p-1.5 text-center font-semibold">
                    {r.biaya}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="border border-slate-900 p-3 text-center text-slate-500">
                  Belum ada data RKJP.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <p className="text-center italic text-[8px] text-slate-600 mt-1 mb-2">
          Silakan tambahkan baris sesuai kebutuhan
        </p>

        <p className="text-[8.5px] leading-snug text-slate-800 mb-4">
          Dokumen Rencana Kerja Jangka Pendek (RKJP) ini telah disusun berdasarkan tahapan
          Perencanaan Berbasis Data (PBD) dengan menggunakan data Rapor Pendidikan dan data dari
          sumber lain yang relevan. Proses penyusunan RKJP ini telah dilakukan secara kolaboratif
          bersama komite sekolah, warga sekolah dan pihak lain yang relevan untuk memperbaiki
          kualitas layanan pendidikan.
        </p>

        <div className="grid grid-cols-2 gap-12 text-[8.5px] print-avoid-break">
          <div className="pl-6">
            <p className="mb-0.5">Mengetahui,</p>
            <p className="italic text-slate-700 text-[8px]">
              (dapat ditandatangani oleh pihak yang relevan sesuai konteks satdik, misalnya pihak
              yayasan/komite dan lainnya)
            </p>
            <div className="h-12" />
            <p className="font-bold">
              Nama Lengkap: {school.komite || '________________________'}
            </p>
          </div>
          <div className="pr-6 text-left ml-auto w-72">
            <p>
              {school.kab || '[Nama Daerah]'}, {tglCetak}
            </p>
            <p className="font-semibold">Mengesahkan</p>
            <p className="font-semibold">Kepala {school.name}</p>
            <div className="h-12" />
            <p className="font-bold">Nama Lengkap: {school.kepsek}</p>
            <p className="font-mono text-[8px]">
              NIP: {school.nipKepsek || '(Jika ada)'}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
