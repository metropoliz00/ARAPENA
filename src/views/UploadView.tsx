import { useMemo, useRef, useState, type DragEvent } from 'react';
import { ArrowRight, ExternalLink, FileSpreadsheet, Lock, Trash2, Upload } from 'lucide-react';
import type { BenahiItem, PageId, SchoolProfile, UploadedFileInfo } from '../types/arapena';
import {
  parseRaporExcelFile,
  type ParsedRaporResult,
} from '../utils/excelUtils';
import { parseIndicatorCode, sortRowsHierarchically } from '../utils/hierarchyUtils';
import { getMissingSchoolFields } from '../utils/schoolValidation';
import { FormattedCellText } from '../components/FormattedCellText';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';

interface UploadViewProps {
  school: SchoolProfile;
  uploadedFile?: UploadedFileInfo;
  existingBenahi: BenahiItem[];
  savingDb?: boolean;
  onParsed: (result: ParsedRaporResult, fileInfo: UploadedFileInfo) => void;
  onDeleteFile: () => void;
  onSaveDb: () => void;
  onNavigate: (page: PageId) => void;
  onError: (msg: string) => void;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUploadDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function UploadView({
  school,
  uploadedFile,
  existingBenahi,
  savingDb = false,
  onParsed,
  onDeleteFile,
  onSaveDb,
  onNavigate,
  onError,
}: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  const missingFields = useMemo(() => getMissingSchoolFields(school), [school]);
  const isLocked = missingFields.length > 0;

  const orderedPreview = useMemo(
    () => sortRowsHierarchically(existingBenahi, (b) => b.indikator),
    [existingBenahi]
  );

  const hasFileOrData = Boolean(uploadedFile || existingBenahi.length > 0);

  const processFile = async (file: File) => {
    setLoading(true);
    try {
      const result = await parseRaporExcelFile(file);
      const fileInfo: UploadedFileInfo = {
        name: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString(),
      };
      onParsed(result, fileInfo);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel.';
      onError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  if (isLocked) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10 text-center max-w-2xl mx-auto space-y-4 animate-fade-in">
        <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900">
          Menu Upload Rapor Belum Dapat Dibuka
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Silakan lengkapi seluruh data <strong>Profil Sekolah</strong> terlebih dahulu sebelum
          mengunggah file Rapor Pendidikan. Kolom yang belum diisi:{' '}
          <strong className="text-amber-800">{missingFields.join(', ')}</strong>.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('sekolah')}
          className="inline-flex items-center gap-2 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
        >
          <span>Lengkapi Profil Sekolah</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6">
        <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            Unggah File Rapor Pendidikan (.xlsx / .xls / .csv)
          </h2>
          <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />
        </div>

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center w-full min-h-[12rem] sm:h-56 border-2 border-dashed rounded-xl transition-colors cursor-pointer p-4 sm:p-6 text-center ${
            dragging
              ? 'border-brand-600 bg-brand-50'
              : 'border-slate-300 bg-slate-50/70 hover:border-brand-500 hover:bg-brand-50/40'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-brand-700 mb-3">
            {loading ? (
              <Upload className="w-6 h-6 animate-pulse" />
            ) : (
              <FileSpreadsheet className="w-6 h-6" />
            )}
          </div>
          <p className="text-sm font-semibold text-slate-800">
            {loading ? (
              'Memproses file Excel...'
            ) : (
              <>
                Tarik dan lepas file di sini, atau{' '}
                <span className="text-brand-700 underline">pilih file dari komputer</span>
              </>
            )}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Mendukung file resmi Rapor Pendidikan Kemendikdasmen
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = '';
            }}
          />
        </label>

        {/* File terunggah tepat di bawah kolom upload dengan aksi ikon hapus */}
        {hasFileOrData && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                  {uploadedFile?.name || 'File Rapor Pendidikan (tersimpan)'}
                </p>
                <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                  {uploadedFile?.size ? (
                    <span className="font-mono tabular-nums">{formatFileSize(uploadedFile.size)}</span>
                  ) : null}
                  {uploadedFile?.size && uploadedFile?.uploadedAt && (
                    <span aria-hidden="true">·</span>
                  )}
                  {uploadedFile?.uploadedAt && (
                    <span>Diunggah {formatUploadDate(uploadedFile.uploadedAt)}</span>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDeleteFile}
              title="Hapus file dan seluruh data rapor"
              aria-label="Hapus file rapor"
              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {orderedPreview.length > 0 && (
          <div className="mt-6 space-y-2">
            <p className="text-[11px] text-slate-500 lg:hidden">
              Geser tabel ke kiri atau kanan untuk membaca seluruh kolom preview.
            </p>
            <div className="border border-slate-200 rounded-xl overflow-x-auto md:overflow-auto md:max-h-[68vh] print:max-h-none print:overflow-visible">
              <table className="w-full min-w-[860px] table-fixed text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
                  <tr>
                    <th className="px-2 py-2.5 text-center w-[5%]">No</th>
                    <th className="px-3 py-2.5 text-left w-[17%]">Identifikasi</th>
                    <th className="px-3 py-2.5 text-left w-[24%]">Akar Masalah</th>
                    <th className="px-3 py-2.5 text-left w-[23%]">Kegiatan Benahi</th>
                    <th className="px-3 py-2.5 text-left w-[24%]">Inspirasi Kegiatan</th>
                    <th className="px-2 py-2.5 text-center w-[7%]">Tautan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {orderedPreview.map((b, i) => {
                    const codeInfo = parseIndicatorCode(b.indikator);
                    const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                    return (
                      <tr key={b.id} className="hover:bg-slate-50 align-top">
                        <td className="px-2 py-2.5 align-top text-center font-mono text-xs text-slate-500 tabular-nums">
                          {i + 1}
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <FormattedCellText
                            text={b.indikator}
                            align="justify"
                            indentDepth={indentDepth}
                            className="text-xs font-semibold text-brand-700"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <FormattedCellText
                            text={b.akar}
                            placeholder="-"
                            align="justify"
                            className="text-xs text-slate-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <FormattedCellText
                            text={b.program}
                            placeholder="-"
                            align="justify"
                            className="text-xs text-slate-900"
                          />
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <FormattedCellText
                            text={b.inspirasi}
                            placeholder="-"
                            align="justify"
                            className="text-xs text-slate-600"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top text-center text-xs">
                          <a
                            href={b.tautan}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-brand-700 font-semibold hover:underline"
                          >
                            <span>Link</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
