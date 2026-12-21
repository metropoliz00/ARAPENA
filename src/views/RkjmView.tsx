import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { PageId, RkjmItem } from '../types/arapena';
import { EditableFormattedCell, parseStructuredText } from '../components/FormattedCellText';
import { parseIndicatorCode, sortRowsHierarchically } from '../utils/hierarchyUtils';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';

interface RkjmViewProps {
  schoolName: string;
  items: RkjmItem[];
  savingDb?: boolean;
  onNavigate: (page: PageId) => void;
  onAdd: () => void;
  onUpdate: (id: number, patch: Partial<RkjmItem>) => void;
  onDelete: (id: number) => void;
  onSaveDb?: () => void;
}

export function stripBiayaTag(text: string): string {
  return String(text || '')
    .replace(/^\[(?:TIDAK\s+)?(?:BERBIAYA|BERBAYAR)\]\s*/i, '')
    .trim();
}

export interface ParsedPenjelasanStep {
  num: string;
  text: string;
  budgetBadges: Array<{ label: string; isZero: boolean }>;
}

const BUDGET_SEGMENT_RE =
  /(\[ARKAS[^\]]*\]|\(Anggaran:\s*[^)]+\)|Anggaran:\s*Rp\s*[\d.,]+(?:\s*\/\s*[A-Za-z-]+)?)/gi;

export function splitPenjelasanSteps(raw: string): ParsedPenjelasanStep[] {
  const cleaned = String(raw || '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const structured = parseStructuredText(cleaned);
  let rawLines: Array<{ num: string; text: string }> = [];

  if (structured.kind === 'numbered') {
    rawLines = structured.items.map((it, idx) => ({
      num: it.num || String(idx + 1),
      text: it.text.trim(),
    }));
  } else if (structured.kind === 'bulleted') {
    rawLines = structured.items.map((text, idx) => ({
      num: String(idx + 1),
      text: text.trim(),
    }));
  } else if (cleaned.includes('\n')) {
    rawLines = cleaned
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l, idx) => ({
        num: String(idx + 1),
        text: l.replace(/^\d{1,2}\s*[.)]\s+/, '').trim(),
      }));
  } else if (cleaned.includes('; ')) {
    rawLines = cleaned
      .split(/;\s+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l, idx) => ({
        num: String(idx + 1),
        text: l.replace(/^\d{1,2}\s*[.)]\s+/, '').trim(),
      }));
  } else {
    rawLines = [{ num: '1', text: cleaned.replace(/^\d{1,2}\s*[.)]\s+/, '').trim() }];
  }

  let seq = 0;
  return rawLines
    .filter((item) => item.text.length > 0)
    .map((item) => {
      seq += 1;
      const budgetBadges: Array<{ label: string; isZero: boolean }> = [];
      const textWithoutBadges = item.text
        .replace(BUDGET_SEGMENT_RE, (match) => {
          const cleanMatch = match
            .replace(/^\[|\]$/g, '')
            .replace(/^\(|\)$/g, '')
            .replace(/\s*\|\s*/g, ' · ')
            .trim();
          const isZero =
            /Anggaran:\s*Rp\s*0\b/i.test(cleanMatch) || /\bRp\s*0\b/i.test(cleanMatch);
          budgetBadges.push({ label: cleanMatch, isZero });
          return '';
        })
        .replace(/\s{2,}/g, ' ')
        .replace(/[\s;]+$/, '')
        .trim();

      return {
        num: String(seq),
        text: textWithoutBadges || item.text,
        budgetBadges,
      };
    });
}

function RkjmPenjelasanCell({
  value,
  onSave,
}: {
  value: string;
  onSave: (next: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing && textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  const handleAutoResize = () => {
    if (textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  };

  const commit = () => {
    setEditing(false);
    if (draft !== value) {
      onSave(draft);
    }
  };

  if (editing) {
    return (
      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          handleAutoResize();
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setDraft(value);
            setEditing(false);
          } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            commit();
          }
        }}
        rows={2}
        placeholder="1. Rincian kegiatan..."
        className="w-full overflow-hidden resize-none rounded-lg border border-brand-600 bg-white px-2 py-1.5 text-xs leading-relaxed text-justify text-slate-700 outline-none shadow-xs"
      />
    );
  }

  const steps = splitPenjelasanSteps(value);

  return (
    <div
      role="button"
      tabIndex={0}
      title="Klik untuk mengedit penjelasan implementasi"
      onClick={() => setEditing(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setEditing(true);
        }
      }}
      className="w-full rounded-lg px-1.5 py-1 hover:bg-slate-100/90 focus:outline-none focus:ring-1 focus:ring-brand-500 transition-colors cursor-text"
    >
      {steps.length === 0 ? (
        <span className="text-slate-400 italic block text-justify">
          Penjelasan implementasi...
        </span>
      ) : (
        <div className="space-y-2 text-xs">
          {steps.map((step) => (
            <div key={`${step.num}-${step.text.slice(0, 16)}`} className="flex items-start gap-1.5">
              <span className="shrink-0 w-5 text-right font-mono font-semibold text-brand-700 tabular-nums leading-relaxed">
                {step.num}.
              </span>
              <div className="flex-1 min-w-0 space-y-1">
                <p className="text-slate-700 leading-relaxed text-justify break-words">
                  {step.text}
                </p>
                {step.budgetBadges.length > 0 && (
                  <div className="space-y-1">
                    {step.budgetBadges.map((badge, bIdx) => (
                      <div
                        key={bIdx}
                        className={`px-2 py-0.5 rounded-r border-l-2 font-mono text-[10.5px] leading-snug break-words ${
                          badge.isZero
                            ? 'border-emerald-500 bg-emerald-50/80 text-emerald-800 font-medium'
                            : 'border-amber-500 bg-amber-50 text-amber-800 font-semibold'
                        }`}
                      >
                        {badge.label}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RkjmView({
  schoolName,
  items,
  savingDb = false,
  onNavigate,
  onAdd,
  onUpdate,
  onDelete,
  onSaveDb,
}: RkjmViewProps) {
  const orderedItems = useMemo(
    () => sortRowsHierarchically(items, (r) => r.identifikasi),
    [items]
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5 animate-fade-in">
      {/* Tier 1: Judul Halaman & Aksi Utama */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
            RKJM — Rencana Kerja Jangka Menengah (4 Tahun)
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
            Periode perencanaan 2025 – 2028 untuk {schoolName || 'Satuan Pendidikan'}, terhubung
            otomatis saat indikator prioritas dikirim dari Program Benahi.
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

      {/* Tier 2: Ringkasan */}
      {orderedItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            <strong className="text-slate-700">{orderedItems.length}</strong> kegiatan RKJM
          </p>
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-md px-2.5 py-1 font-medium">
            Aksen oranye menandai rincian implementasi yang memiliki anggaran ARKAS / biaya.
          </p>
        </div>
      )}

      {orderedItems.length === 0 ? (
        <div className="py-12 px-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300">
          <p className="text-sm font-semibold text-slate-700">Belum ada kegiatan RKJM</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Kirim indikator prioritas dari menu Program Benahi agar RKJM terisi otomatis, atau
            tambah kegiatan secara manual.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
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
              <span>Tambah Baris</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Tampilan Tabel Desktop: table-fixed dengan judul tabel tetap terlihat saat scroll */}
          <div className="hidden md:block border border-slate-200 rounded-xl overflow-auto max-h-[72vh] print:max-h-none print:overflow-visible">
            <table className="w-full table-fixed text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-700 shadow-[inset_0_-1px_0_#e2e8f0]">
                <tr>
                  <th className="w-[4%] px-2 py-3 text-center">No</th>
                  <th className="w-[14%] px-2.5 py-3 text-left">Identifikasi</th>
                  <th className="w-[18%] px-2.5 py-3 text-left">Akar Masalah</th>
                  <th className="w-[18%] px-2.5 py-3 text-left">Kegiatan Benahi</th>
                  <th className="w-[21%] px-2.5 py-3 text-left">Penjelasan Implementasi</th>
                  {['2025', '2026', '2027', '2028'].map((yr) => (
                    <th key={yr} className="w-[5%] px-1 py-3 text-center">
                      <span className="block font-mono tabular-nums">{yr}</span>
                      <span className="block text-[9.5px] font-normal text-slate-400">Target%</span>
                    </th>
                  ))}
                  <th className="w-[5%] px-1 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orderedItems.map((r, idx) => {
                  const codeInfo = parseIndicatorCode(r.identifikasi);
                  const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                  const cleanKegiatan = stripBiayaTag(r.kegiatan);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-2 py-3 text-center align-top font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <EditableFormattedCell
                          value={r.identifikasi}
                          placeholder="Indikator..."
                          align="justify"
                          indentDepth={indentDepth}
                          textClassName="font-semibold text-brand-700"
                          onSave={(next) => onUpdate(r.id, { identifikasi: next })}
                        />
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <EditableFormattedCell
                          value={r.akar}
                          placeholder="Akar masalah..."
                          align="justify"
                          textClassName="text-slate-600"
                          onSave={(next) => onUpdate(r.id, { akar: next })}
                        />
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <EditableFormattedCell
                          value={cleanKegiatan}
                          placeholder="Kegiatan benahi..."
                          align="justify"
                          textClassName="text-slate-800"
                          onSave={(next) => onUpdate(r.id, { kegiatan: stripBiayaTag(next) })}
                        />
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <RkjmPenjelasanCell
                          value={r.penjelasan}
                          onSave={(next) => onUpdate(r.id, { penjelasan: next })}
                        />
                      </td>
                      {([25, 26, 27, 28] as const).map((yr) => {
                        const checkKey = `y${yr}` as 'y25' | 'y26' | 'y27' | 'y28';
                        const pctKey = `p${yr}` as 'p25' | 'p26' | 'p27' | 'p28';
                        return (
                          <td key={yr} className="px-1 py-3 align-top text-center">
                            <div className="flex flex-col items-center gap-1 pt-0.5">
                              <input
                                type="checkbox"
                                aria-label={`Target 20${yr}`}
                                checked={Boolean(r[checkKey])}
                                onChange={(e) =>
                                  onUpdate(r.id, {
                                    [checkKey]: e.target.checked,
                                    [pctKey]: e.target.checked ? r[pctKey] || 100 : 0,
                                  })
                                }
                                className="w-3.5 h-3.5 accent-brand-700 rounded cursor-pointer"
                              />
                              <input
                                type="number"
                                min={0}
                                max={100}
                                aria-label={`Persen 20${yr}`}
                                value={r[pctKey]}
                                onChange={(e) =>
                                  onUpdate(r.id, {
                                    [pctKey]: Math.min(
                                      100,
                                      Math.max(0, Number(e.target.value) || 0)
                                    ),
                                  })
                                }
                                className="w-10 text-center font-mono tabular-nums text-[10.5px] border border-slate-200 rounded px-0.5 py-0.5 bg-white outline-none focus:border-brand-600"
                              />
                            </div>
                          </td>
                        );
                      })}
                      <td className="px-1 py-3 align-top text-center">
                        <button
                          type="button"
                          onClick={() => onDelete(r.id)}
                          title="Hapus baris RKJM"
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

          {/* Tampilan Kartu Layar Kecil: nol scroll horizontal di ponsel */}
          <div className="md:hidden space-y-3">
            {orderedItems.map((r, idx) => {
              const codeInfo = parseIndicatorCode(r.identifikasi);
              const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
              const cleanKegiatan = stripBiayaTag(r.kegiatan);
              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDelete(r.id)}
                      title="Hapus baris RKJM"
                      className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Identifikasi
                      </div>
                      <EditableFormattedCell
                        value={r.identifikasi}
                        align="justify"
                        indentDepth={indentDepth}
                        textClassName="font-semibold text-brand-700"
                        onSave={(next) => onUpdate(r.id, { identifikasi: next })}
                      />
                    </div>
                    <div className="border-t border-slate-200/70 pt-2">
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Akar Masalah
                      </div>
                      <EditableFormattedCell
                        value={r.akar}
                        align="justify"
                        textClassName="text-slate-600"
                        onSave={(next) => onUpdate(r.id, { akar: next })}
                      />
                    </div>
                    <div className="border-t border-slate-200/70 pt-2">
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Kegiatan Benahi
                      </div>
                      <EditableFormattedCell
                        value={cleanKegiatan}
                        align="justify"
                        textClassName="text-slate-800"
                        onSave={(next) => onUpdate(r.id, { kegiatan: stripBiayaTag(next) })}
                      />
                    </div>
                    <div className="border-t border-slate-200/70 pt-2">
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Penjelasan Implementasi
                      </div>
                      <RkjmPenjelasanCell
                        value={r.penjelasan}
                        onSave={(next) => onUpdate(r.id, { penjelasan: next })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200/70">
                    {([25, 26, 27, 28] as const).map((yr) => {
                      const checkKey = `y${yr}` as 'y25' | 'y26' | 'y27' | 'y28';
                      const pctKey = `p${yr}` as 'p25' | 'p26' | 'p27' | 'p28';
                      return (
                        <div
                          key={yr}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-center space-y-1"
                        >
                          <div className="flex items-center justify-center gap-1">
                            <input
                              type="checkbox"
                              checked={Boolean(r[checkKey])}
                              onChange={(e) =>
                                onUpdate(r.id, {
                                  [checkKey]: e.target.checked,
                                  [pctKey]: e.target.checked ? r[pctKey] || 100 : 0,
                                })
                              }
                              className="w-3.5 h-3.5 accent-brand-700 rounded cursor-pointer"
                            />
                            <span className="text-[10.5px] font-mono font-semibold text-slate-600">
                              20{yr}
                            </span>
                          </div>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={r[pctKey]}
                            onChange={(e) =>
                              onUpdate(r.id, {
                                [pctKey]: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-full text-center font-mono tabular-nums text-[11px] border border-slate-200 rounded px-1 py-0.5 bg-slate-50 outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
