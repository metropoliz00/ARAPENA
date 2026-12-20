import { useState, type ChangeEvent } from 'react';
import {
  Download,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { AppState } from '../types/arapena';
import { exportBackupExcel, parseBackupExcelFile } from '../utils/excelUtils';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';

interface CadanganViewProps {
  state: AppState;
  savingDb?: boolean;
  onSaveDb?: () => void;
  onRestoreBackup: (parsed: Partial<AppState>, fileName: string) => void;
  onResetAll: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

const INCLUDED_SHEETS = [
  { name: '0 Profil Sekolah', desc: 'Identitas sekolah, kepala sekolah, tahun anggaran, dan ringkasan backup.' },
  { name: '1 Laporan Rapor', desc: 'Indikator capaian, skor tahun lalu & tahun ini, serta persentase naik/turun.' },
  { name: '2 Benahi', desc: 'Program benahi, akar masalah, inspirasi terpilih, prioritas, dan status.' },
  { name: '3 RKJM', desc: 'Rencana kerja jangka menengah 2025–2028 beserta target persentase.' },
  { name: '4 RKJP', desc: 'Lembar Rencana Kerja Jangka Pendek 6 kolom (Identifikasi hingga Status Biaya).' },
  { name: '5 RKT', desc: 'Lembar RKT 14 kolom lengkap dengan SNP, Kode ARKAS, dan padanan ARKAS/Non ARKAS.' },
  { name: '6 ARKAS', desc: 'Lembar Kerja Rancangan ARKAS, sumber dana, kode barang, volume, harga, dan total.' },
];

export function CadanganView({
  state,
  savingDb = false,
  onSaveDb,
  onRestoreBackup,
  onResetAll,
  onNotify,
}: CadanganViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const raporCount = state.laporanRapor?.length || state.indicators.length;

  const handleDownloadExcelBackup = () => {
    try {
      const fileName = exportBackupExcel(state);
      onNotify(`Backup Excel berhasil diunduh: ${fileName}`, 'success');
    } catch {
      onNotify('Gagal membuat file backup Excel.', 'error');
    }
  };

  const handleRestoreExcel = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const parsed = await parseBackupExcelFile(file);
      onRestoreBackup(parsed, file.name);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'File backup Excel tidak valid.';
      onNotify(msg, 'error');
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Primary Backup Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1 max-w-2xl">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>Backup Data ke File Excel (.xlsx)</span>
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Simpan seluruh data <strong>{state.school.name}</strong> ke dalam satu file Excel
              yang rapi dan dapat dibuka di Microsoft Excel maupun dipulihkan kembali ke ARAPENA
              kapan saja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onSaveDb && <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />}
            <button
              type="button"
              onClick={handleDownloadExcelBackup}
              className="inline-flex items-center gap-2 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Backup Excel</span>
            </button>

            <label
              className={`inline-flex items-center gap-2 border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                restoring ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>{restoring ? 'Memulihkan...' : 'Pulihkan dari Excel'}</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => void handleRestoreExcel(e)}
              />
            </label>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 font-medium">Indikator Rapor</p>
            <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {raporCount}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 font-medium">Program Benahi</p>
            <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {state.benahi.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 font-medium">RKJM / RKJP / RKT</p>
            <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {state.rkjm.length} / {state.rkjp?.length || 0} / {state.rkt.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 font-medium">Item ARKAS</p>
            <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {state.arkas.length}
            </p>
          </div>
        </div>
      </div>

      {/* Included Sheets Info & Reset */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Isi File Backup Excel</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Setiap file backup berisi 7 sheet laporan yang siap dibuka serta data pemulihan utuh.
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {INCLUDED_SHEETS.map((sheet) => (
              <div
                key={sheet.name}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 bg-white"
              >
                <span className="font-mono text-xs font-semibold text-brand-700 sm:w-44 shrink-0">
                  {sheet.name}
                </span>
                <span className="text-xs text-slate-600">{sheet.desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Reset Data Lokal</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Unduh backup Excel terlebih dahulu sebelum mereset agar data sekolah Anda tetap aman.
            </p>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full inline-flex items-center justify-center gap-2 text-rose-700 border border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data ke Awal</span>
            </button>
          ) : (
            <div className="space-y-2.5 text-xs bg-rose-50 border border-rose-200 rounded-lg p-3.5">
              <p className="text-rose-800 font-semibold">
                Hapus semua data lokal saat ini?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                  }}
                  className="flex-1 px-3 py-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-semibold cursor-pointer"
                >
                  Ya, Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 px-3 py-1.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
