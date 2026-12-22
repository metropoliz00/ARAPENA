import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { AppState, PageId, ReportType } from '../types/arapena';
import { exportPbdWorkbook, formatRupiah, resolveStandarKode, getStandarInfo } from '../utils/excelUtils';
import { parseIndicatorCode, sortRowsHierarchically } from '../utils/hierarchyUtils';
import { FormattedCellText } from '../components/FormattedCellText';
import { StatusText } from '../components/StatusText';
import { LaporanRaporView } from './LaporanRaporView';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';
import { buildPbdDocumentFilename, printWithDocumentName } from '../utils/printUtils';

interface LaporanViewProps {
  state: AppState;
  savingDb?: boolean;
  onSaveDb?: () => void;
  onNavigate?: (page: PageId) => void;
}

export function LaporanView({ state, savingDb = false, onSaveDb, onNavigate }: LaporanViewProps) {
  const [reportType, setReportType] = useState<ReportType>('ringkasan');
  const { school, indicators, laporanRapor, laporanRaporMeta, benahi, rkjm, rkjp, rkt, arkas, adminSettings } = state;

  const orderedIndicators = useMemo(
    () => sortRowsHierarchically(indicators, (i) => i.kode),
    [indicators]
  );
  const orderedRkt = useMemo(
    () => sortRowsHierarchically(rkt, (r) => r.identifikasi),
    [rkt]
  );

  const avg = indicators.length
    ? (indicators.reduce((a, b) => a + (Number(b.skor) || 0), 0) / indicators.length).toFixed(2)
    : '0.00';
  const baikCount = indicators.filter((i) => i.status === 'Baik').length;
  const totalArkas = arkas.reduce(
    (s, a) => s + (Number(a.volume) || 0) * (Number(a.harga) || 0),
    0
  );

  const tabs: Array<{ id: ReportType; label: string }> = [
    { id: 'ringkasan', label: 'Ringkasan Eksekutif' },
    { id: 'laporan-rapor', label: 'Laporan Rapor (Tren)' },
    { id: 'indikator', label: 'Detail Indikator' },
    { id: 'benahi', label: 'Benahi & RKT' },
    { id: 'arkas', label: 'Rekap ARKAS' },
  ];

  const headings: Record<ReportType, string> = {
    ringkasan: 'Ringkasan Analisis Rapor Pendidikan',
    'laporan-rapor': 'Laporan Rapor Pendidikan & Persentase Naik/Turun',
    indikator: 'Detail Indikator dan Akar Masalah',
    benahi: `Laporan Program Benahi dan RKT ${adminSettings.tahun || '2026'}`,
    arkas: 'Rekapitulasi Anggaran ARKAS (BOSP)',
  };

  const printPageClass =
    reportType === 'laporan-rapor'
      ? 'print-landscape-first'
      : reportType === 'indikator'
        ? orderedIndicators.length > 5
          ? 'print-landscape-first'
          : 'print-portrait-first'
        : reportType === 'benahi'
          ? orderedRkt.length > 4
            ? 'print-landscape-first'
            : 'print-portrait-first'
          : reportType === 'arkas'
            ? arkas.length > 4
              ? 'print-landscape-first'
              : 'print-portrait-first'
            : 'print-portrait-first';

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportType(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                reportType === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              exportPbdWorkbook({
                school,
                indicators,
                laporanRapor,
                laporanRaporMeta,
                benahi,
                rkjm,
                rkjp,
                rkt,
                arkas,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Workbook</span>
          </button>
          <button
            type="button"
            onClick={() =>
              printWithDocumentName(
                buildPbdDocumentFilename(
                  school.npsn,
                  school.name,
                  adminSettings.tahun || '2026'
                )
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
          {onSaveDb && <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />}
        </div>
      </div>

      <div className={`bg-white rounded-xl border border-slate-200 p-4 sm:p-8 print-plain ${printPageClass}`}>
        <div className="border-b border-slate-200 pb-5 mb-6">
          <p className="text-xs font-semibold text-brand-700">Laporan Eksekutif PBD</p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">{headings[reportType]}</h2>
          <p className="text-xs text-slate-500 mt-1">
            {school.name} · NPSN {school.npsn} · Kec. {school.kec}, Kab. {school.kab}
          </p>
        </div>

        {reportType === 'ringkasan' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-medium text-slate-500">Rata-rata Skor</p>
                <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {avg}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-medium text-slate-500">Indikator Baik</p>
                <p className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
                  {baikCount} / {indicators.length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-medium text-slate-500">Program Benahi</p>
                <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {benahi.length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-medium text-slate-500">Total BOSP (ARKAS)</p>
                <p className="text-xl font-bold text-brand-700 font-mono tabular-nums mt-1">
                  {formatRupiah(totalArkas)}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
              Laporan ini merangkum capaian Rapor Pendidikan <strong>{school.name}</strong> sebagai
              dasar penyusunan Program Benahi, RKJM (2025–2028), RKT ({adminSettings.tahun || '2026'}),
              serta penganggaran ARKAS (BOSP Reguler).
            </p>
          </div>
        )}

        {reportType === 'laporan-rapor' && (
          <LaporanRaporView state={state} onNavigate={onNavigate} embedded />
        )}

        {reportType === 'indikator' && (
          <div className="border border-slate-200 rounded-xl overflow-x-auto md:overflow-auto md:max-h-[68vh] print-table-wrap">
            <table className="w-full min-w-[750px] table-fixed text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
                <tr>
                  <th className="w-[10%] p-3 font-semibold text-center">Kode</th>
                  <th className="w-[26%] p-3 font-semibold text-center">Indikator</th>
                  <th className="w-[10%] p-3 font-semibold text-right">Skor</th>
                  <th className="w-[12%] p-3 font-semibold text-center">Status</th>
                  <th className="w-[42%] p-3 font-semibold text-center">Akar Masalah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orderedIndicators.length ? (
                  orderedIndicators.map((i) => {
                    const codeInfo = parseIndicatorCode(i.kode);
                    const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                    return (
                      <tr key={`${i.kode}-${i.nama}`} className="align-top">
                        <td className="p-3 font-mono font-semibold text-brand-700">
                          <div
                            className={
                              indentDepth > 0
                                ? 'pl-2 border-l-2 border-brand-200 flex items-start gap-1'
                                : ''
                            }
                          >
                            {indentDepth > 0 && <span className="shrink-0">↳</span>}
                            <span className="break-words">{i.kode}</span>
                          </div>
                        </td>
                        <td className="p-3 font-semibold text-slate-900">
                          <FormattedCellText
                            text={i.nama}
                            align="justify"
                            indentDepth={indentDepth}
                            className="text-xs font-semibold text-slate-900"
                          />
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums">
                          {i.skor}
                          {i.satuan}
                        </td>
                        <td className="p-3 text-center">
                          <StatusText status={i.status} />
                        </td>
                        <td className="p-3 text-slate-600">
                          <FormattedCellText
                            text={i.akar}
                            placeholder="-"
                            align="justify"
                            className="text-xs text-slate-600"
                          />
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">
                      Belum ada data indikator.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'benahi' && (
          <div className="border border-slate-200 rounded-xl overflow-x-auto md:overflow-auto md:max-h-[68vh] print-table-wrap">
            <table className="w-full min-w-[800px] table-fixed text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
                <tr>
                  <th className="w-[6%] p-3 font-semibold text-center">No</th>
                  <th className="w-[24%] p-3 font-semibold text-center">Identifikasi</th>
                  <th className="w-[34%] p-3 font-semibold text-center">Kegiatan Benahi</th>
                  <th className="w-[9%] p-3 font-semibold text-center">Biaya?</th>
                  <th className="w-[12%] p-3 font-semibold text-center">Kode ARKAS</th>
                  <th className="w-[15%] p-3 font-semibold text-center">Penanggung Jawab</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orderedRkt.length ? (
                  orderedRkt.map((r, i) => {
                    const codeInfo = parseIndicatorCode(r.identifikasi);
                    const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                    return (
                      <tr key={r.id} className="align-top">
                        <td className="p-3 text-center font-mono tabular-nums text-slate-500">
                          {i + 1}
                        </td>
                        <td className="p-3 font-semibold text-slate-900">
                          <FormattedCellText
                            text={r.identifikasi}
                            placeholder="-"
                            align="justify"
                            indentDepth={indentDepth}
                            className="text-xs font-semibold text-slate-900"
                          />
                        </td>
                        <td className="p-3 text-slate-700">
                          <FormattedCellText
                            text={r.kegiatan}
                            placeholder="-"
                            align="justify"
                            className="text-xs text-slate-700"
                          />
                        </td>
                        <td className="p-3 text-center">{r.biaya}</td>
                        <td className="p-3 font-mono text-center text-brand-700">
                          {r.biaya === 'Ya' ? (
                            <div className="space-y-0.5">
                              <div>{r.kodeArkas || '-'}</div>
                              {r.kodeBarang && (
                                <div className="text-[10px] text-slate-500 break-all">
                                  Rek. {r.kodeBarang}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500">Rp 0</span>
                          )}
                        </td>
                        <td className="p-3 text-slate-600 text-justify break-words">
                          {r.pj || '-'}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400">
                      Belum ada data RKT.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'arkas' && (
          <div className="border border-slate-200 rounded-xl overflow-x-auto md:overflow-auto md:max-h-[68vh] print-table-wrap">
            <table className="w-full min-w-[850px] table-fixed text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
                <tr>
                  <th className="w-[22%] p-3 font-semibold text-center">Kode ARKAS & SNP</th>
                  <th className="w-[12%] p-3 font-semibold text-center">Jenis</th>
                  <th className="w-[32%] p-3 font-semibold text-center">Uraian Belanja</th>
                  <th className="w-[10%] p-3 font-semibold text-right">Vol</th>
                  <th className="w-[12%] p-3 font-semibold text-right">Harga</th>
                  <th className="w-[12%] p-3 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {arkas.length ? (
                  arkas.map((a) => {
                    const activeStandar = resolveStandarKode(a.standarKode, a.kodeArkas, a.uraian);
                    const stdInfo = getStandarInfo(activeStandar);
                    return (
                      <tr key={a.id} className="align-top">
                        <td className="p-3 font-mono text-center break-words">
                          <div className="font-semibold text-brand-700">{a.kodeArkas || '-'}</div>
                          <div className="mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-sans font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            {activeStandar} · {stdInfo.singkat}
                          </div>
                        </td>
                        <td className="p-3 text-center text-slate-600">{a.jenisBelanja}</td>
                        <td className="p-3 text-slate-800">
                          <FormattedCellText
                            text={a.uraian}
                            placeholder="-"
                            align="justify"
                            className="text-xs text-slate-800"
                          />
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums break-words">
                          {a.volume} {a.satuan}
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums break-words">
                          {formatRupiah(a.harga)}
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums font-semibold text-slate-900 break-words">
                          {formatRupiah((Number(a.volume) || 0) * (Number(a.harga) || 0))}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400">
                      Belum ada data ARKAS.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 font-bold">
                <tr>
                  <td colSpan={5} className="p-3 text-right">
                    Total Anggaran BOSP
                  </td>
                  <td className="p-3 text-right font-mono tabular-nums text-brand-700">
                    {formatRupiah(totalArkas)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <div className="mt-6 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 no-print">
          <span className="font-medium text-slate-600">
            ARAPENA | Analisis Rapor Pendidikan {school.name}
          </span>
          <span>
            Orientasi cetak:{' '}
            {printPageClass === 'print-landscape-first' ? 'Landscape (tabel panjang)' : 'Portrait'}
          </span>
        </div>
      </div>
    </div>
  );
}
