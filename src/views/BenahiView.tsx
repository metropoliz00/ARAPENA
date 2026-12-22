import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  BenahiBiayaMode,
  BenahiItem,
  BenahiStatus,
  IndicatorItem,
  KamusArkasItem,
  KamusBarangItem,
  PageId,
  PrioritasLevel,
  StandarNasionalKode,
} from '../types/arapena';
import { STANDAR_NASIONAL_LIST } from '../data/dictionaries';
import {
  computeBenahiPriority,
  detectStandarFromText,
  findKamusIndikator,
} from '../utils/excelUtils';
import { buildStructuredBenahiPlan } from '../utils/pbdRecommendations';
import { parseIndicatorCode } from '../utils/hierarchyUtils';
import {
  EditableFormattedCell,
  extractInspirasiOptions,
  resolveSelectedInspirasi,
} from '../components/FormattedCellText';

interface BenahiViewProps {
  items: BenahiItem[];
  indicators?: IndicatorItem[];
  laporanRapor?: IndicatorItem[];
  benahiSaved?: boolean;
  savingDb?: boolean;
  connectedIndicators?: Set<string>;
  kamusArkas: KamusArkasItem[];
  kamusBarang: KamusBarangItem[];
  onNavigate: (page: PageId) => void;
  onSendPriority: (item: BenahiItem) => void;
  onSendAllHighPriority: () => void;
  onAdd: () => void;
  onSaveBenahi?: () => void;
  onUpdate: (id: number, patch: Partial<BenahiItem>) => void;
  onBulkSetBiaya?: (mode: BenahiBiayaMode) => void;
  onDelete: (id: number) => void;
  onOpenKamus: () => void;
}

interface InspirasiSelectorCellProps {
  inspirasi: string;
  selectedInspirasi?: string;
  onSelect: (chosenText: string) => void;
  onSaveRaw: (nextRaw: string) => void;
}

function InspirasiSelectorCell({
  inspirasi,
  selectedInspirasi,
  onSelect,
  onSaveRaw,
}: InspirasiSelectorCellProps) {
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState(inspirasi);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(inspirasi);
  }, [inspirasi]);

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
    if (draft !== inspirasi) {
      onSaveRaw(draft);
    }
  };

  if (editing) {
    return (
      <div className="space-y-1">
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
              setDraft(inspirasi);
              setEditing(false);
            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              commit();
            }
          }}
          rows={2}
          placeholder="Tuliskan daftar inspirasi kegiatan (mis. 1. ... 2. ...)..."
          className="w-full overflow-hidden resize-none rounded-lg border border-brand-600 bg-white px-2 py-1.5 text-xs leading-relaxed text-justify text-slate-700 outline-none shadow-xs"
        />
        <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
          <span>Pisahkan pilihan dengan 1., 2., 3.</span>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              commit();
            }}
            className="font-semibold text-brand-700 hover:underline cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    );
  }

  const options = extractInspirasiOptions(inspirasi);
  const activeText = resolveSelectedInspirasi(inspirasi, selectedInspirasi);
  const showOptionsList = picking || options.length <= 1;

  if (options.length === 0) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="w-full text-left rounded-lg px-2 py-1.5 text-xs italic text-slate-400 hover:bg-slate-100 transition-colors cursor-text"
      >
        Klik untuk menambahkan inspirasi kegiatan...
      </button>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
        <span className="text-[10.5px] font-semibold text-slate-500">
          {showOptionsList ? 'Pilih inspirasi kegiatan:' : 'Inspirasi terpilih:'}
        </span>
        <div className="flex items-center gap-1.5">
          {options.length > 1 && (
            <button
              type="button"
              onClick={() => setPicking((v) => !v)}
              className="text-[10.5px] font-semibold text-brand-700 hover:underline cursor-pointer"
            >
              {picking ? 'Tutup' : `Ganti (${options.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditing(true)}
            title="Edit teks inspirasi kegiatan"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-medium text-slate-500 hover:text-brand-700 hover:bg-brand-50 transition-colors cursor-pointer"
          >
            <Pencil className="w-2.5 h-2.5" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      <div role="radiogroup" aria-label="Inspirasi kegiatan" className="space-y-1.5">
        {(showOptionsList ? options : options.filter((opt) => opt.text.toLowerCase() === activeText.toLowerCase())).map((opt) => {
          const isSelected = opt.text.toLowerCase() === activeText.toLowerCase();
          return (
            <button
              key={`${opt.index}-${opt.num}`}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => {
                onSelect(opt.text);
                setPicking(false);
              }}
              className={`w-full flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-brand-300 bg-brand-50/80 text-slate-900 shadow-2xs'
                  : 'border-slate-200/90 bg-white hover:border-brand-200 hover:bg-slate-50 text-slate-600'
              }`}
            >
              <span
                className={`mt-0.5 shrink-0 w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                  isSelected
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-[11px] leading-relaxed text-slate-500">
                {opt.num}.
              </span>
              <span
                className={`flex-1 min-w-0 text-xs leading-relaxed break-words text-justify ${
                  isSelected ? 'font-medium text-slate-900' : 'text-slate-600'
                }`}
              >
                {opt.text}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const PRIORITY_RANK: Record<PrioritasLevel, number> = {
  Tinggi: 0,
  Sedang: 1,
  Rendah: 2,
};

function getPrioritySelectClass(prioritas: PrioritasLevel): string {
  if (prioritas === 'Tinggi') {
    return 'text-rose-700 border-rose-200 bg-rose-50/70';
  }
  if (prioritas === 'Sedang') {
    return 'text-amber-700 border-amber-200 bg-amber-50/70';
  }
  return 'text-emerald-700 border-emerald-200 bg-emerald-50/70';
}

function getScoreTextClass(prioritas: PrioritasLevel): string {
  if (prioritas === 'Tinggi') return 'text-rose-700';
  if (prioritas === 'Sedang') return 'text-amber-700';
  return 'text-emerald-700';
}

function formatIndikatorScore(skor: number | undefined, satuan?: string): string {
  if (skor === undefined || !Number.isFinite(skor)) return '-';
  const num = skor.toLocaleString('id-ID', {
    minimumFractionDigits: skor % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
  return `${num}${satuan || ''}`;
}

function normalizeBiayaMode(mode?: BenahiBiayaMode): BenahiBiayaMode {
  if (mode === 'Berbiaya' || mode === 'Tidak Berbiaya') return mode;
  return 'Semua';
}

function getBiayaShortLabel(mode?: BenahiBiayaMode): string {
  const m = normalizeBiayaMode(mode);
  if (m === 'Berbiaya') return 'Berbiaya saja';
  if (m === 'Tidak Berbiaya') return 'Non-biaya saja';
  return 'Semua skema';
}

export function BenahiView({
  items,
  indicators = [],
  laporanRapor = [],
  benahiSaved = false,
  savingDb = false,
  connectedIndicators,
  kamusArkas,
  kamusBarang,
  onNavigate,
  onSendPriority,
  onSendAllHighPriority,
  onAdd,
  onSaveBenahi,
  onUpdate,
  onBulkSetBiaya,
  onDelete,
  onOpenKamus,
}: BenahiViewProps) {
  // Peta indikator untuk mencocokkan skor & status terbaru (prioritaskan nilai skor > 0)
  const indicatorLookup = useMemo(() => {
    const byCode = new Map<string, IndicatorItem>();
    const byName = new Map<string, IndicatorItem>();

    const register = (ind: IndicatorItem) => {
      const codeInfo = parseIndicatorCode(ind.kode);
      const codeKey = codeInfo ? codeInfo.normalizedCode.toLowerCase() : ind.kode.trim().toLowerCase();
      if (codeKey && codeKey !== '-') {
        const existing = byCode.get(codeKey);
        if (!existing || ((existing.skor || 0) <= 0 && (ind.skor || 0) > 0)) {
          byCode.set(codeKey, ind);
        }
      }
      const nameKey = ind.nama.trim().toLowerCase();
      if (nameKey) {
        const existing = byName.get(nameKey);
        if (!existing || ((existing.skor || 0) <= 0 && (ind.skor || 0) > 0)) {
          byName.set(nameKey, ind);
        }
      }
    };

    // Daftarkan laporanRapor dulu lalu indicators (agar skor & status lengkap)
    laporanRapor.forEach(register);
    indicators.forEach(register);

    return (indikatorText: string): IndicatorItem | null => {
      const info = parseIndicatorCode(indikatorText);
      if (info) {
        const byNorm = byCode.get(info.normalizedCode.toLowerCase());
        if (byNorm) return byNorm;
      }
      const lower = indikatorText.trim().toLowerCase();
      if (byName.has(lower)) return byName.get(lower) || null;
      for (const [nameKey, val] of byName.entries()) {
        if (nameKey.length >= 5 && lower.includes(nameKey)) {
          return val;
        }
      }
      return null;
    };
  }, [indicators, laporanRapor]);

  // Perkaya setiap item dengan skor & prioritas aturan (merah=Tinggi, orange/<70=Sedang, hijau/>=70=Rendah),
  // lalu urutkan dari skor TERKECIL paling atas.
  const enrichedOrderedItems = useMemo(() => {
    const mapped = items.map((item, idx) => {
      const matched = indicatorLookup(item.indikator);
      const hasSkor = Boolean(matched && Number.isFinite(matched.skor) && matched.skor > 0);
      const skor = hasSkor ? matched!.skor : undefined;
      const satuan = matched?.satuan || '';
      const statusLabel = matched?.status || '';
      const autoPrioritas = matched ? computeBenahiPriority(statusLabel, skor) : item.prioritas;
      const effectivePrioritas: PrioritasLevel = matched ? autoPrioritas : item.prioritas;

      return {
        item,
        matched,
        skor,
        satuan,
        statusLabel,
        effectivePrioritas,
        origIdx: idx,
        codeInfo: parseIndicatorCode(item.indikator),
      };
    });

    mapped.sort((a, b) => {
      const aHas = a.skor !== undefined;
      const bHas = b.skor !== undefined;
      // Yang memiliki skor valid tampil paling atas, urut dari skor terkecil -> terbesar
      if (aHas && bHas && a.skor !== b.skor) {
        return a.skor! - b.skor!;
      }
      if (aHas && !bHas) return -1;
      if (!aHas && bHas) return 1;

      // Tie-breaker: prioritas Tinggi -> Sedang -> Rendah
      const pDiff = PRIORITY_RANK[a.effectivePrioritas] - PRIORITY_RANK[b.effectivePrioritas];
      if (pDiff !== 0) return pDiff;

      // Tie-breaker: urutan kode indikator
      if (a.codeInfo && b.codeInfo) {
        if (a.codeInfo.normalizedCode !== b.codeInfo.normalizedCode) {
          return a.codeInfo.normalizedCode.localeCompare(b.codeInfo.normalizedCode);
        }
      }
      return a.origIdx - b.origIdx;
    });

    return mapped;
  }, [items, indicatorLookup]);

  const handleSaveInspirasiText = (item: BenahiItem, nextRaw: string) => {
    const nextOptions = extractInspirasiOptions(nextRaw);
    const keepSelected = nextOptions.some(
      (o) =>
        item.selectedInspirasi &&
        o.text.toLowerCase() === item.selectedInspirasi.trim().toLowerCase()
    );
    const nextSelected = keepSelected
      ? item.selectedInspirasi
      : nextOptions[0]?.text || nextRaw;
    const autoStandar = detectStandarFromText(
      `${nextSelected} ${item.program} ${item.indikator}`
    );
    onUpdate(item.id, {
      inspirasi: nextRaw,
      selectedInspirasi: nextSelected,
      standarKode: item.standarKode || autoStandar,
    });
  };

  const handleSelectInspirasiOption = (item: BenahiItem, chosen: string) => {
    const detected = detectStandarFromText(`${chosen} ${item.program} ${item.indikator}`);
    onUpdate(item.id, {
      selectedInspirasi: chosen,
      standarKode: detected,
    });
  };

  const isItemConnected = (item: BenahiItem): boolean => {
    if (!connectedIndicators || connectedIndicators.size === 0) return false;
    const info = parseIndicatorCode(item.indikator || '');
    if (info && connectedIndicators.has(info.normalizedCode.toLowerCase())) {
      return true;
    }
    return connectedIndicators.has((item.indikator || '').trim().toLowerCase());
  };

  const connectedCount = useMemo(
    () => items.filter((b) => isItemConnected(b)).length,
    [items, connectedIndicators]
  );

  const highUnsentCount = useMemo(
    () =>
      enrichedOrderedItems.filter(
        ({ item, effectivePrioritas }) =>
          (item.prioritas === 'Tinggi' || effectivePrioritas === 'Tinggi') &&
          !isItemConnected(item)
      ).length,
    [enrichedOrderedItems, connectedIndicators]
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 space-y-5 animate-fade-in">
      {/* Tier 1: Judul Halaman & Aksi Utama */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
            Rekomendasi Program Benahi
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
            Pilih indikator prioritas dan tentukan skema <strong>Berbiaya</strong> atau{' '}
            <strong>Tidak Berbiaya</strong> sebelum mengirim agar data yang masuk ke RKJM, RKJP,
            RKT, dan ARKAS langsung mengerucut sesuai kebutuhan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Program</span>
          </button>
          {onSaveBenahi && (
            <button
              type="button"
              disabled={savingDb}
              onClick={onSaveBenahi}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {savingDb ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : benahiSaved && items.length > 0 ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {savingDb
                  ? 'Menyimpan...'
                  : benahiSaved && items.length > 0
                    ? 'Tersimpan'
                    : 'Simpan'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Tier 2: Ringkasan & Alat Bantu */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            <strong className="text-slate-700">{items.length}</strong> program benahi ·{' '}
            <strong className="text-emerald-700">{connectedCount}</strong> terkirim ke RKJM–ARKAS ·
            Diurutkan dari skor indikator terendah
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {onBulkSetBiaya && (
              <select
                aria-label="Atur skema biaya semua program benahi"
                value=""
                onChange={(e) => {
                  const val = e.target.value as BenahiBiayaMode | '';
                  if (val) onBulkSetBiaya(val);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold outline-none focus:border-brand-600 cursor-pointer"
              >
                <option value="">Atur Biaya Semua Baris...</option>
                <option value="Berbiaya">Semua → Berbiaya saja</option>
                <option value="Tidak Berbiaya">Semua → Tidak Berbiaya saja</option>
                <option value="Semua">Semua → Keduanya (Berbiaya &amp; Non)</option>
              </select>
            )}
            {highUnsentCount > 0 && (
              <button
                type="button"
                onClick={onSendAllHighPriority}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim Prioritas Tinggi ({highUnsentCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenKamus}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-brand-700" />
              <span>Kamus Indikator</span>
            </button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="py-12 px-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300">
          <p className="text-sm font-semibold text-slate-700">Belum ada program benahi</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Unggah file Rapor Pendidikan untuk memunculkan rekomendasi Program Benahi otomatis atau
            tambahkan program benahi secara manual.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate(indicators.length > 0 ? 'analisis' : 'upload')}
              className="inline-flex items-center gap-1.5 border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
            >
              <span>{indicators.length > 0 ? 'Buka Hasil Analisis' : 'Buka Upload Rapor'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Program Pertama</span>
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
                  <th className="w-[4%] px-1.5 py-3 text-center">No</th>
                  <th className="w-[12%] px-2.5 py-3 text-left">Identifikasi</th>
                  <th className="w-[15%] px-2.5 py-3 text-left">Akar Masalah</th>
                  <th className="w-[15%] px-2.5 py-3 text-left">Kegiatan Benahi</th>
                  <th className="w-[25.5%] px-2.5 py-3 text-left">
                    Inspirasi Kegiatan (Pilih Satu)
                  </th>
                  <th className="w-[7%] px-1.5 py-3 text-center">Referensi</th>
                  <th className="w-[11.5%] px-1.5 py-3 text-center">Prioritas &amp; Status</th>
                  <th className="w-[10%] px-1.5 py-3 text-center">Kirim &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {enrichedOrderedItems.map(({ item, skor, satuan, statusLabel, effectivePrioritas, codeInfo }, idx) => {
                  const ref = findKamusIndikator(item.indikator);
                  const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
                  const activeInsp = resolveSelectedInspirasi(
                    item.inspirasi,
                    item.selectedInspirasi
                  );
                  const activeStandar: StandarNasionalKode =
                    item.standarKode ||
                    detectStandarFromText(
                      `${activeInsp} ${item.program} ${item.indikator}`
                    );
                  const structuredPlan = buildStructuredBenahiPlan({
                    indikator: item.indikator,
                    akar: item.akar,
                    program: item.program,
                    inspirasi: item.inspirasi,
                    selectedInspirasi: item.selectedInspirasi,
                    standarOverride: activeStandar,
                    kamusArkas,
                    kamusBarang,
                  });
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-1.5 py-3 text-center align-top font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-1.5 py-3 align-top space-y-1.5">
                        <EditableFormattedCell
                          value={item.indikator}
                          title={ref?.deskripsi || 'Klik untuk mengedit identifikasi'}
                          placeholder="Indikator..."
                          align="justify"
                          indentDepth={indentDepth}
                          textClassName="font-semibold text-brand-700"
                          onSave={(next) => onUpdate(item.id, { indikator: next })}
                        />
                        {skor !== undefined && (
                          <div className={`text-[11px] font-mono tabular-nums font-bold ${getScoreTextClass(effectivePrioritas)}`}>
                            Skor {formatIndikatorScore(skor, satuan)}
                            {statusLabel && (
                              <span className="font-sans font-medium text-slate-500"> · {statusLabel}</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <EditableFormattedCell
                          value={item.akar}
                          placeholder={ref?.deskripsi || 'Akar masalah...'}
                          align="justify"
                          textClassName="text-slate-600"
                          onSave={(next) => onUpdate(item.id, { akar: next })}
                        />
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <EditableFormattedCell
                          value={item.program}
                          placeholder="Kegiatan benahi..."
                          align="justify"
                          textClassName="text-slate-800"
                          onSave={(next) => onUpdate(item.id, { program: next })}
                        />
                      </td>
                      <td className="px-2 py-3 align-top space-y-2">
                        <InspirasiSelectorCell
                          inspirasi={item.inspirasi}
                          selectedInspirasi={item.selectedInspirasi}
                          onSelect={(chosen) => handleSelectInspirasiOption(item, chosen)}
                          onSaveRaw={(nextRaw) => handleSaveInspirasiText(item, nextRaw)}
                        />
                        <div className="pt-1.5 border-t border-slate-200/80 space-y-1">
                          <label className="block text-[10.5px] font-semibold text-slate-500">
                            8 Standar Nasional (Auto / Pilih):
                          </label>
                          <select
                            aria-label="Standar Nasional Pendidikan"
                            value={activeStandar}
                            onChange={(e) =>
                              onUpdate(item.id, {
                                standarKode: e.target.value as StandarNasionalKode,
                              })
                            }
                            className="w-full text-[11px] font-semibold text-brand-800 rounded-md border border-brand-200 bg-brand-50/50 px-1.5 py-1 outline-none focus:border-brand-600"
                          >
                            {STANDAR_NASIONAL_LIST.map((s) => (
                              <option key={s.kode} value={s.kode} title={s.nama}>
                                {s.kode} — Standar {s.singkat}
                              </option>
                            ))}
                          </select>
                          <div className="pt-1.5 space-y-2 text-[10.5px] leading-snug">
                            <div className="space-y-1">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                Pilih Skema Biaya Dikirim:
                              </span>
                              <div
                                role="group"
                                aria-label="Pilih skema biaya yang dikirim"
                                className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5 border border-slate-200/80"
                              >
                                {(
                                  [
                                    { value: 'Tidak Berbiaya', label: 'Non-Biaya' },
                                    { value: 'Berbiaya', label: 'Berbiaya' },
                                    { value: 'Semua', label: 'Keduanya' },
                                  ] as Array<{ value: BenahiBiayaMode; label: string }>
                                ).map((opt) => {
                                  const active =
                                    normalizeBiayaMode(item.pilihanBiaya) === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      onClick={() =>
                                        onUpdate(item.id, { pilihanBiaya: opt.value })
                                      }
                                      className={`px-1.5 py-1 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                                        active
                                          ? opt.value === 'Berbiaya'
                                            ? 'bg-brand-700 text-white shadow-2xs'
                                            : opt.value === 'Tidak Berbiaya'
                                              ? 'bg-emerald-700 text-white shadow-2xs'
                                              : 'bg-slate-800 text-white shadow-2xs'
                                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {(() => {
                              const biayaMode = normalizeBiayaMode(item.pilihanBiaya);
                              const freeActive =
                                biayaMode === 'Semua' || biayaMode === 'Tidak Berbiaya';
                              const costedActive =
                                biayaMode === 'Semua' || biayaMode === 'Berbiaya';
                              return (
                                <>
                                  <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() =>
                                      onUpdate(item.id, {
                                        pilihanBiaya:
                                          biayaMode === 'Tidak Berbiaya'
                                            ? 'Semua'
                                            : 'Tidak Berbiaya',
                                      })
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        onUpdate(item.id, {
                                          pilihanBiaya:
                                            biayaMode === 'Tidak Berbiaya'
                                              ? 'Semua'
                                              : 'Tidak Berbiaya',
                                        });
                                      }
                                    }}
                                    title="Klik untuk memilih skema Tidak Berbiaya saja"
                                    className={`border-l-2 pl-2 pr-1.5 py-1 rounded-r-md transition-opacity cursor-pointer space-y-0.5 ${
                                      freeActive
                                        ? biayaMode === 'Tidak Berbiaya'
                                          ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-200'
                                          : 'border-slate-400 bg-slate-50/50'
                                        : 'border-slate-200 opacity-45 hover:opacity-75'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span
                                        className={`font-bold ${
                                          freeActive && biayaMode === 'Tidak Berbiaya'
                                            ? 'text-emerald-800'
                                            : 'text-slate-700'
                                        }`}
                                      >
                                        [TIDAK BERBIAYA]
                                      </span>
                                      <span className="font-mono tabular-nums text-[10px] text-slate-500">
                                        {freeActive ? 'Rp 0 · Ikut dikirim' : 'Tidak dikirim'}
                                      </span>
                                    </div>
                                    <p className="font-medium text-slate-800 text-justify">
                                      {structuredPlan.tidakBerbiaya.benahi}
                                    </p>
                                    <ul className="list-disc pl-3.5 text-slate-600 space-y-0.5 text-justify">
                                      {structuredPlan.tidakBerbiaya.kegiatan.map((k, kIdx) => (
                                        <li key={kIdx}>{k}</li>
                                      ))}
                                    </ul>
                                  </div>

                                  <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() =>
                                      onUpdate(item.id, {
                                        pilihanBiaya:
                                          biayaMode === 'Berbiaya' ? 'Semua' : 'Berbiaya',
                                      })
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        onUpdate(item.id, {
                                          pilihanBiaya:
                                            biayaMode === 'Berbiaya' ? 'Semua' : 'Berbiaya',
                                        });
                                      }
                                    }}
                                    title="Klik untuk memilih skema Berbiaya saja"
                                    className={`border-l-2 pl-2 pr-1.5 py-1 rounded-r-md transition-opacity cursor-pointer space-y-0.5 ${
                                      costedActive
                                        ? biayaMode === 'Berbiaya'
                                          ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-200'
                                          : 'border-brand-600 bg-brand-50/30'
                                        : 'border-slate-200 opacity-45 hover:opacity-75'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-bold text-brand-700">[BERBIAYA]</span>
                                      <span className="font-mono text-[10px] text-brand-700">
                                        {costedActive ? 'ARKAS/BOSP · Dikirim' : 'Tidak dikirim'}
                                      </span>
                                    </div>
                                    <p className="font-medium text-slate-800 text-justify">
                                      {structuredPlan.berbiaya.benahi}
                                    </p>
                                    <ul className="list-disc pl-3.5 text-slate-600 space-y-1 text-justify">
                                      {structuredPlan.berbiaya.kegiatan.map((act, aIdx) => (
                                        <li key={aIdx}>
                                          <span>{act.uraian}</span>
                                          <span className="block font-mono text-[10px] text-brand-700 mt-0.5">
                                            ARKAS {act.kodeArkas} · Rek. {act.kodeBarang}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      </td>
                      <td className="px-1.5 py-3 align-top text-center">
                        <a
                          href={item.tautan || 'https://guru.kemdikbud.go.id/'}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Buka referensi Rumah Pendidikan"
                          className="inline-flex flex-col items-center justify-center gap-0.5 text-[10.5px] leading-tight font-semibold text-brand-700 hover:text-brand-800 hover:underline pt-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Rumah Pendidikan</span>
                        </a>
                      </td>
                      <td className="px-1.5 py-3 align-top">
                        <div className="flex flex-col gap-1.5">
                          <select
                            aria-label="Prioritas"
                            value={item.prioritas}
                            onChange={(e) =>
                              onUpdate(item.id, { prioritas: e.target.value as PrioritasLevel })
                            }
                            className={`w-full text-[11px] font-semibold rounded-md border px-1.5 py-1 outline-none focus:border-brand-600 ${getPrioritySelectClass(
                              item.prioritas
                            )}`}
                          >
                            <option value="Tinggi">Tinggi</option>
                            <option value="Sedang">Sedang</option>
                            <option value="Rendah">Rendah</option>
                          </select>
                          <select
                            aria-label="Status"
                            value={item.status}
                            onChange={(e) =>
                              onUpdate(item.id, { status: e.target.value as BenahiStatus })
                            }
                            className="w-full text-[11px] font-medium text-slate-700 rounded-md border border-slate-200 px-1.5 py-1 bg-white outline-none focus:border-brand-600"
                          >
                            <option value="Direncanakan">Direncanakan</option>
                            <option value="Berjalan">Berjalan</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-1.5 py-3 align-top text-center">
                        <div className="flex flex-col items-stretch gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSendPriority(item)}
                            title={`Kirim indikator ini (${getBiayaShortLabel(item.pilihanBiaya)}) ke RKJM, RKJP, RKT, dan ARKAS`}
                            className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              isItemConnected(item)
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-brand-700 hover:bg-brand-800 text-white'
                            }`}
                          >
                            {isItemConnected(item) ? (
                              <>
                                <Check className="w-3 h-3 shrink-0" />
                                <span>Terkirim</span>
                              </>
                            ) : (
                              <>
                                <Send className="w-3 h-3 shrink-0" />
                                <span>Kirim</span>
                              </>
                            )}
                          </button>
                          <span className="text-[10px] font-medium text-slate-500 leading-tight">
                            {getBiayaShortLabel(item.pilihanBiaya)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDelete(item.id)}
                            title="Hapus program"
                            className="inline-flex items-center justify-center p-1.5 rounded text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tampilan Kartu Layar Kecil: nol scroll horizontal di ponsel */}
          <div className="md:hidden space-y-3">
            {enrichedOrderedItems.map(({ item, skor, satuan, statusLabel, effectivePrioritas, codeInfo }, idx) => {
              const ref = findKamusIndikator(item.indikator);
              const indentDepth = codeInfo ? Math.min(2, codeInfo.depth) : 0;
              const activeInsp = resolveSelectedInspirasi(
                item.inspirasi,
                item.selectedInspirasi
              );
              const activeStandar: StandarNasionalKode =
                item.standarKode ||
                detectStandarFromText(`${activeInsp} ${item.program} ${item.indikator}`);
              const structuredPlan = buildStructuredBenahiPlan({
                indikator: item.indikator,
                akar: item.akar,
                program: item.program,
                inspirasi: item.inspirasi,
                selectedInspirasi: item.selectedInspirasi,
                standarOverride: activeStandar,
                kamusArkas,
                kamusBarang,
              });
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                        #{idx + 1}
                      </span>
                      {skor !== undefined && (
                        <span className={`text-xs font-mono tabular-nums font-bold ${getScoreTextClass(effectivePrioritas)}`}>
                          Skor {formatIndikatorScore(skor, satuan)}
                          {statusLabel && (
                            <span className="font-sans font-medium text-slate-500"> · {statusLabel}</span>
                          )}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSendPriority(item)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          isItemConnected(item)
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-brand-700 hover:bg-brand-800 text-white'
                        }`}
                      >
                        {isItemConnected(item) ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Terkirim</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3 h-3" />
                            <span>Kirim</span>
                          </>
                        )}
                      </button>
                      <a
                        href={item.tautan || 'https://guru.kemdikbud.go.id/'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50 rounded-md"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Rumah Pendidikan</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        title="Hapus program"
                        className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Identifikasi
                      </div>
                      <EditableFormattedCell
                        value={item.indikator}
                        title={ref?.deskripsi || ''}
                        align="justify"
                        indentDepth={indentDepth}
                        textClassName="font-semibold text-brand-700"
                        onSave={(next) => onUpdate(item.id, { indikator: next })}
                      />
                    </div>
                    <div className="border-t border-slate-200/70 pt-2">
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Akar Masalah
                      </div>
                      <EditableFormattedCell
                        value={item.akar}
                        placeholder="Akar masalah..."
                        align="justify"
                        textClassName="text-slate-600"
                        onSave={(next) => onUpdate(item.id, { akar: next })}
                      />
                    </div>
                    <div className="border-t border-slate-200/70 pt-2">
                      <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                        Kegiatan Benahi
                      </div>
                      <EditableFormattedCell
                        value={item.program}
                        placeholder="Kegiatan benahi..."
                        align="justify"
                        textClassName="text-slate-800"
                        onSave={(next) => onUpdate(item.id, { program: next })}
                      />
                    </div>
                    <div className="border-t border-slate-200/70 pt-2 space-y-2">
                      <InspirasiSelectorCell
                        inspirasi={item.inspirasi}
                        selectedInspirasi={item.selectedInspirasi}
                        onSelect={(chosen) => handleSelectInspirasiOption(item, chosen)}
                        onSaveRaw={(nextRaw) => handleSaveInspirasiText(item, nextRaw)}
                      />
                      <div className="pt-1.5 border-t border-slate-200/70 space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500">
                          8 Standar Nasional (Auto / Pilih):
                        </label>
                        <select
                          aria-label="Standar Nasional Pendidikan"
                          value={activeStandar}
                          onChange={(e) =>
                            onUpdate(item.id, {
                              standarKode: e.target.value as StandarNasionalKode,
                            })
                          }
                          className="w-full text-xs font-semibold text-brand-800 rounded-md border border-brand-200 bg-brand-50/50 px-2 py-1.5 outline-none"
                        >
                          {STANDAR_NASIONAL_LIST.map((s) => (
                            <option key={s.kode} value={s.kode} title={s.nama}>
                              {s.kode} — Standar {s.singkat}
                            </option>
                          ))}
                        </select>
                        <div className="pt-1.5 space-y-2 text-[11px] leading-relaxed">
                          <div className="space-y-1">
                            <span className="block text-[10.5px] font-semibold text-slate-500">
                              Pilih Skema Biaya Dikirim:
                            </span>
                            <div
                              role="group"
                              aria-label="Pilih skema biaya yang dikirim"
                              className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5 border border-slate-200/80"
                            >
                              {(
                                [
                                  { value: 'Tidak Berbiaya', label: 'Non-Biaya' },
                                  { value: 'Berbiaya', label: 'Berbiaya' },
                                  { value: 'Semua', label: 'Keduanya' },
                                ] as Array<{ value: BenahiBiayaMode; label: string }>
                              ).map((opt) => {
                                const active =
                                  normalizeBiayaMode(item.pilihanBiaya) === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() =>
                                      onUpdate(item.id, { pilihanBiaya: opt.value })
                                    }
                                    className={`px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                                      active
                                        ? opt.value === 'Berbiaya'
                                          ? 'bg-brand-700 text-white shadow-2xs'
                                          : opt.value === 'Tidak Berbiaya'
                                            ? 'bg-emerald-700 text-white shadow-2xs'
                                            : 'bg-slate-800 text-white shadow-2xs'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {(() => {
                            const biayaMode = normalizeBiayaMode(item.pilihanBiaya);
                            const freeActive =
                              biayaMode === 'Semua' || biayaMode === 'Tidak Berbiaya';
                            const costedActive =
                              biayaMode === 'Semua' || biayaMode === 'Berbiaya';
                            return (
                              <>
                                <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={() =>
                                    onUpdate(item.id, {
                                      pilihanBiaya:
                                        biayaMode === 'Tidak Berbiaya'
                                          ? 'Semua'
                                          : 'Tidak Berbiaya',
                                    })
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      onUpdate(item.id, {
                                        pilihanBiaya:
                                          biayaMode === 'Tidak Berbiaya'
                                            ? 'Semua'
                                            : 'Tidak Berbiaya',
                                      });
                                    }
                                  }}
                                  className={`border-l-2 pl-2.5 pr-2 py-1 rounded-r-md transition-opacity cursor-pointer space-y-1 ${
                                    freeActive
                                      ? biayaMode === 'Tidak Berbiaya'
                                        ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-200'
                                        : 'border-slate-400 bg-white'
                                      : 'border-slate-200 opacity-45'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-slate-700">[TIDAK BERBIAYA]</span>
                                    <span className="font-mono tabular-nums text-[10.5px] text-slate-500">
                                      {freeActive ? 'Rp 0 · Dikirim' : 'Tidak dikirim'}
                                    </span>
                                  </div>
                                  <p className="font-medium text-slate-800 text-justify">
                                    {structuredPlan.tidakBerbiaya.benahi}
                                  </p>
                                  <ul className="list-disc pl-3.5 text-slate-600 space-y-0.5 text-justify">
                                    {structuredPlan.tidakBerbiaya.kegiatan.map((k, kIdx) => (
                                      <li key={kIdx}>{k}</li>
                                    ))}
                                  </ul>
                                </div>

                                <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={() =>
                                    onUpdate(item.id, {
                                      pilihanBiaya:
                                        biayaMode === 'Berbiaya' ? 'Semua' : 'Berbiaya',
                                    })
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      onUpdate(item.id, {
                                        pilihanBiaya:
                                          biayaMode === 'Berbiaya' ? 'Semua' : 'Berbiaya',
                                      });
                                    }
                                  }}
                                  className={`border-l-2 pl-2.5 pr-2 py-1 rounded-r-md transition-opacity cursor-pointer space-y-1 ${
                                    costedActive
                                      ? biayaMode === 'Berbiaya'
                                        ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-200'
                                        : 'border-brand-600 bg-brand-50/30'
                                      : 'border-slate-200 opacity-45'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-brand-700">[BERBIAYA]</span>
                                    <span className="font-mono text-[10.5px] text-brand-700">
                                      {costedActive ? 'ARKAS/BOSP · Dikirim' : 'Tidak dikirim'}
                                    </span>
                                  </div>
                                  <p className="font-medium text-slate-800 text-justify">
                                    {structuredPlan.berbiaya.benahi}
                                  </p>
                                  <ul className="list-disc pl-3.5 text-slate-600 space-y-1 text-justify">
                                    {structuredPlan.berbiaya.kegiatan.map((act, aIdx) => (
                                      <li key={aIdx}>
                                        <span>{act.uraian}</span>
                                        <span className="block font-mono text-[10.5px] text-brand-700 mt-0.5">
                                          ARKAS {act.kodeArkas} · Rek. {act.kodeBarang}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70">
                    <select
                      aria-label="Prioritas"
                      value={item.prioritas}
                      onChange={(e) =>
                        onUpdate(item.id, { prioritas: e.target.value as PrioritasLevel })
                      }
                      className={`text-xs font-semibold rounded-md border px-2 py-1.5 outline-none focus:border-brand-600 ${getPrioritySelectClass(
                        item.prioritas
                      )}`}
                    >
                      <option value="Tinggi">Tinggi</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Rendah">Rendah</option>
                    </select>
                    <select
                      aria-label="Status"
                      value={item.status}
                      onChange={(e) =>
                        onUpdate(item.id, { status: e.target.value as BenahiStatus })
                      }
                      className="text-xs font-medium text-slate-700 rounded-md border border-slate-200 px-2 py-1.5 bg-white outline-none focus:border-brand-600"
                    >
                      <option value="Direncanakan">Direncanakan</option>
                      <option value="Berjalan">Berjalan</option>
                      <option value="Selesai">Selesai</option>
                    </select>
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
