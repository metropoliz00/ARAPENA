import { jsPDF } from 'jspdf';
import autoTable, { type CellInput, type RowInput, type UserOptions } from 'jspdf-autotable';
import type { AppState, KamusArkasItem } from '../types/arapena';
import { KAMUS_KODE_ARKAS, STANDAR_NASIONAL_LIST } from '../data/dictionaries';
import { buildDokumenStats, formatListId } from './dokumenStats';
import { detectStandarFromText, formatRupiah } from './excelUtils';
import { parseIndicatorCode, sortRowsHierarchically } from './hierarchyUtils';
import { enrichRktItemWithIndicators } from './rktGenerator';
import { parseStructuredText, resolveSelectedInspirasi } from '../components/FormattedCellText';
import { splitPenjelasanSteps, stripBiayaTag } from '../views/RkjmView';

export interface ExportPbdPdfOptions {
  state: AppState;
  kamusArkas?: KamusArkasItem[];
  filename: string;
  onProgress?: (label: string) => void;
}

const PORTRAIT = { w: 210, h: 297, top: 25, right: 25, bottom: 25, left: 25 };
const LANDSCAPE = { w: 297, h: 210, top: 25, right: 10, bottom: 10, left: 10 };

const CONTENT_W_PORTRAIT = PORTRAIT.w - PORTRAIT.left - PORTRAIT.right; // 160mm
const CONTENT_W_LANDSCAPE = LANDSCAPE.w - LANDSCAPE.left - LANDSCAPE.right; // 277mm

const TEXT_DARK: [number, number, number] = [15, 23, 42];
const TEXT_BODY: [number, number, number] = [30, 41, 59];
const TEXT_MUTED: [number, number, number] = [100, 116, 139];
const BORDER_COLOR: [number, number, number] = [148, 163, 184];
const HEADER_BG: [number, number, number] = [241, 245, 249];
const SUBHEADER_BG: [number, number, number] = [226, 232, 240];
const BRAND_RGB: [number, number, number] = [115, 34, 168];

function cleanText(raw: string | undefined | null, fallback = '-'): string {
  const s = String(raw || '').replace(/\u00a0/g, ' ').replace(/\r/g, '').trim();
  return s || fallback;
}

function fmtCellList(raw: string | undefined | null, fallback = '-'): string {
  const s = String(raw || '').replace(/\u00a0/g, ' ').replace(/\r/g, '').trim();
  if (!s) return fallback;
  return s
    .split(/\s+—\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .join('\n');
}

function fmtHierarchyCell(raw: string | undefined | null, fallback = '-'): string {
  const s = String(raw || '').replace(/\u00a0/g, ' ').replace(/\r/g, '').trim();
  if (!s) return fallback;
  const parsed = parseStructuredText(s);
  if (parsed.kind === 'hierarchy') {
    return parsed.items
      .map((node) => {
        const label = node.code ? `${node.code} ${node.text}`.trim() : node.text.trim();
        if (node.level >= 2) return `    - ${label}`;
        if (node.level === 1) return `  - ${label}`;
        return label;
      })
      .join('\n');
  }
  if (parsed.kind === 'numbered') {
    return parsed.items
      .map((item) => (item.num ? `${item.num}. ${item.text}` : item.text))
      .join('\n');
  }
  if (parsed.kind === 'bulleted') {
    return parsed.items.map((item) => `- ${item}`).join('\n');
  }
  return fmtCellList(s, fallback);
}

function normalizeImageDataUrl(src?: string): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG' } | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = Math.max(240, Math.min(512, Math.max(img.naturalWidth || 240, img.naturalHeight || 240)));
        const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
        const w = ratio >= 1 ? size : Math.round(size * ratio);
        const h = ratio >= 1 ? Math.round(size / ratio) : size;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ dataUrl: canvas.toDataURL('image/png'), format: 'PNG' });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function formatTablePageRange(start: number, _end: number): string {
  return String(start);
}

/**
 * Draw a crisp vector bar chart (Gambar 3.1) directly into the PDF.
 */
function drawVectorBarChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  indicators: Array<{ kode: string; skor: number; status: string }>
): void {
  // Border box
  doc.setDrawColor(...BORDER_COLOR);
  doc.setLineWidth(0.3);
  doc.rect(x, y, w, h);

  const padLeft = 12;
  const padRight = 5;
  const padTop = 7;
  const padBottom = 16; // X labels + legend

  const plotX = x + padLeft;
  const plotY = y + padTop;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;

  // Horizontal grid lines (0, 25, 50, 75, 100)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  for (let tick = 0; tick <= 100; tick += 25) {
    const gy = plotY + plotH - (tick / 100) * plotH;
    doc.setDrawColor(tick === 0 ? 100 : 226, tick === 0 ? 116 : 232, tick === 0 ? 139 : 240);
    doc.setLineWidth(tick === 0 ? 0.3 : 0.2);
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(String(tick), plotX - 2, gy + 0.9, { align: 'right' });
  }

  // Bars
  const count = Math.max(1, indicators.length);
  const slotW = plotW / count;
  const barW = Math.min(11, Math.max(3, slotW * 0.62));

  indicators.forEach((item, idx) => {
    const clamped = Math.max(0, Math.min(100, Number(item.skor) || 0));
    const barH = (clamped / 100) * plotH;
    const bx = plotX + idx * slotW + (slotW - barW) / 2;
    const by = plotY + plotH - barH;

    if (item.status === 'Baik') doc.setFillColor(22, 163, 74);
    else if (item.status === 'Sedang') doc.setFillColor(217, 119, 6);
    else doc.setFillColor(220, 38, 38);

    if (barH > 0.2) {
      doc.rect(bx, by, barW, barH, 'F');
    }

    // Score value above bar (only if bars are wide enough)
    if (slotW >= 8) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(String(Number(clamped.toFixed(1))), bx + barW / 2, Math.max(plotY + 2, by - 1), {
        align: 'center',
      });
    }

    // X-axis label
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(count > 12 ? 5.2 : 6.2);
    doc.setTextColor(...TEXT_BODY);
    doc.text(item.kode || String(idx + 1), bx + barW / 2, plotY + plotH + 4, {
      align: 'center',
    });
  });

  // Legend divider & items
  const legendY = y + h - 4.5;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(x + 6, legendY - 4, x + w - 6, legendY - 4);

  const legendItems: Array<{ label: string; color: [number, number, number] }> = [
    { label: 'Baik', color: [22, 163, 74] },
    { label: 'Sedang', color: [217, 119, 6] },
    { label: 'Kurang', color: [220, 38, 38] },
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  let lx = x + w / 2 - 26;
  for (const li of legendItems) {
    doc.setFillColor(...li.color);
    doc.rect(lx, legendY - 2.1, 2.6, 2.6, 'F');
    doc.setTextColor(...TEXT_BODY);
    doc.text(li.label, lx + 3.8, legendY + 0.1);
    lx += 19;
  }
}

/**
 * Draw a crisp vector radar / spider-web chart (Gambar 3.2) directly into the PDF.
 */
function drawVectorRadarChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  rows: Array<{ kode: string; skor: number; skorLalu?: number }>,
  hasPrevScores: boolean,
  tahunIni: string,
  tahunLalu: string
): void {
  doc.setDrawColor(...BORDER_COLOR);
  doc.setLineWidth(0.3);
  doc.rect(x, y, w, h);

  const cx = x + w / 2;
  const cy = y + (h - 9) / 2 + 2;
  const radius = Math.min(w, h - 18) * 0.36;
  const n = rows.length;
  const getAngle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;

  // Concentric polygons (25, 50, 75, 100)
  for (const level of [25, 50, 75, 100]) {
    const r = (level / 100) * radius;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(level === 100 ? 0.3 : 0.18);
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      const a = getAngle(i);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      doc.line(pts[i][0], pts[i][1], pts[next][0], pts[next][1]);
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(String(level), cx + 1.2, cy - r + 1.2);
  }

  // Axis spokes + labels
  for (let i = 0; i < n; i++) {
    const a = getAngle(i);
    const ax = cx + radius * Math.cos(a);
    const ay = cy + radius * Math.sin(a);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.18);
    doc.line(cx, cy, ax, ay);

    const lx = cx + (radius + 6) * Math.cos(a);
    const ly = cy + (radius + 5.2) * Math.sin(a);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...TEXT_DARK);
    const align: 'left' | 'center' | 'right' =
      Math.cos(a) > 0.25 ? 'left' : Math.cos(a) < -0.25 ? 'right' : 'center';
    doc.text(rows[i].kode, lx, ly + 1, { align });
  }

  // Previous year polygon (dashed slate)
  if (hasPrevScores) {
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.45);
    if (typeof (doc as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
      (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([1.5, 1.2], 0);
    }
    const prevPts = rows.map((row, i) => {
      const a = getAngle(i);
      const r = (Math.max(0, Math.min(100, Number(row.skorLalu) || 0)) / 100) * radius;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number];
    });
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      doc.line(prevPts[i][0], prevPts[i][1], prevPts[next][0], prevPts[next][1]);
    }
    if (typeof (doc as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
      (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([], 0);
    }
  }

  // Current year polygon (brand purple stroke + subtle tint fill via path)
  const currPts = rows.map((row, i) => {
    const a = getAngle(i);
    const r = (Math.max(0, Math.min(100, Number(row.skor) || 0)) / 100) * radius;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number];
  });

  // Draw subtle fill polygon using jsPDF lines
  if (currPts.length >= 3) {
    doc.setDrawColor(...BRAND_RGB);
    doc.setLineWidth(0.6);
    doc.setFillColor(233, 213, 255); // soft tint
    const relLines: Array<[number, number]> = [];
    for (let i = 1; i < currPts.length; i++) {
      relLines.push([currPts[i][0] - currPts[i - 1][0], currPts[i][1] - currPts[i - 1][1]]);
    }
    doc.lines(relLines, currPts[0][0], currPts[0][1], [1, 1], 'FD', true);

    // Re-draw crisp previous dashed outline over fill if present
    if (hasPrevScores) {
      doc.setDrawColor(71, 85, 105);
      doc.setLineWidth(0.45);
      if (typeof (doc as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
        (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([1.5, 1.2], 0);
      }
      const prevPts = rows.map((row, i) => {
        const a = getAngle(i);
        const r = (Math.max(0, Math.min(100, Number(row.skorLalu) || 0)) / 100) * radius;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number];
      });
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        doc.line(prevPts[i][0], prevPts[i][1], prevPts[next][0], prevPts[next][1]);
      }
      if (typeof (doc as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
        (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([], 0);
      }
    }

    // Vertex dots
    doc.setFillColor(...BRAND_RGB);
    for (const pt of currPts) {
      doc.circle(pt[0], pt[1], 0.9, 'F');
    }
  }

  // Legend
  const legendY = y + h - 4.2;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(x + 6, legendY - 4, x + w - 6, legendY - 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);

  if (hasPrevScores) {
    doc.setFillColor(...BRAND_RGB);
    doc.rect(cx - 38, legendY - 2, 4, 2, 'F');
    doc.setTextColor(...TEXT_BODY);
    doc.text(`Skor Tahun ${tahunIni}`, cx - 32.5, legendY);

    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.5);
    doc.line(cx + 6, legendY - 1, cx + 12, legendY - 1);
    doc.text(`Skor Tahun ${tahunLalu}`, cx + 13.5, legendY);
  } else {
    doc.setFillColor(...BRAND_RGB);
    doc.rect(cx - 18, legendY - 2, 4, 2, 'F');
    doc.setTextColor(...TEXT_BODY);
    doc.text(`Skor Capaian Tahun ${tahunIni}`, cx - 12.5, legendY);
  }
}

/**
 * Draw crisp vector PDF directly using jsPDF + jspdf-autotable.
 * Every text, paragraph, header, footer, signature, and table cell is real selectable vector text!
 * Multi-page tables automatically repeat column headers and never slice rows in half.
 */
export async function exportPbdVectorPdf({
  state,
  kamusArkas,
  filename,
  onProgress,
}: ExportPbdPdfOptions): Promise<{ ok: boolean; pageCount: number; error?: string }> {
  try {
    const {
      school,
      indicators,
      laporanRapor,
      laporanRaporMeta,
      benahi,
      rkjm,
      rkjp,
      rkt,
      arkas,
      bospConfig,
      adminSettings,
    } = state;

    const schoolName = cleanText(school.name, 'Satuan Pendidikan');
    const instansi = cleanText(adminSettings.instansi, 'Dinas Pendidikan');
    const kabName = cleanText(school.kab, 'Kabupaten/Kota');
    const kecName = cleanText(school.kec, '-');
    const provName = cleanText(school.prov, '-');
    const tahun = cleanText(adminSettings.tahun, '2026');
    const stats = buildDokumenStats(state);
    const totalArkas = stats.arkas.totalArkas;
    const tglCetak = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    onProgress?.('Menyiapkan data & logo...');

    const [kabLogo, schoolLogo] = await Promise.all([
      normalizeImageDataUrl(adminSettings.logoKabupaten),
      normalizeImageDataUrl(school.logo),
    ]);

    const orderedIndicators = sortRowsHierarchically(indicators, (i) => i.kode);
    const orderedBenahi = sortRowsHierarchically(benahi, (b) => b.indikator);
    const orderedRkjm = sortRowsHierarchically(rkjm, (r) => r.identifikasi);
    const orderedRkjp = sortRowsHierarchically(rkjp || [], (r) => r.identifikasi);
    const orderedRkt = (() => {
      const kamus = kamusArkas?.length ? kamusArkas : KAMUS_KODE_ARKAS;
      const enriched = rkt.map((r) =>
        enrichRktItemWithIndicators(r, indicators, laporanRapor || [], kamus)
      );
      return sortRowsHierarchically(enriched, (r) => r.identifikasi);
    })();

    // Radar model (max 10 axes)
    const radarRows = (() => {
      const source = orderedIndicators.slice(0, 10);
      return source.map((ind) => {
        const matched = (laporanRapor || []).find((l) => l.kode === ind.kode);
        const skorLalu =
          typeof ind.skorLalu === 'number'
            ? ind.skorLalu
            : typeof matched?.skorLalu === 'number'
              ? matched.skorLalu
              : undefined;
        return {
          kode: ind.kode,
          nama: ind.nama,
          skor: Number(ind.skor) || 0,
          skorLalu,
          status: ind.status,
        };
      });
    })();
    const hasPrevScores = radarRows.some((r) => typeof r.skorLalu === 'number');
    const radarScores = radarRows.map((r) => r.skor);
    const radarSpread =
      radarScores.length >= 2 ? Math.max(...radarScores) - Math.min(...radarScores) : 0;
    const radarHighest =
      radarRows.length > 0 ? [...radarRows].sort((a, b) => b.skor - a.skor)[0] : undefined;
    const radarLowest =
      radarRows.length > 0 ? [...radarRows].sort((a, b) => a.skor - b.skor)[0] : undefined;

    const topIndNames = stats.indicators.topIndicators.map(
      (i) => `${i.nama} (${i.kode}: ${i.skor}${i.satuan || ''})`
    );
    const priorityIndNames = stats.indicators.priorityIndicators.map(
      (i) => `${i.nama} (${i.kode}: ${i.skor}${i.satuan || ''}, kategori ${i.status})`
    );
    const topStandarNames = stats.arkas.byStandar
      .slice(0, 3)
      .map((s) => `Standar ${s.singkat} (${s.pctStr})`);

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    // Metadata
    doc.setProperties({
      title: filename,
      subject: `Dokumen Laporan Perencanaan Berbasis Data (PBD) Tahun Anggaran ${tahun}`,
      author: schoolName,
      creator: 'ARAPENA',
    });

    // Helper: track exact logical page numbers for TOC / Daftar Tabel / Daftar Gambar
    const pageMeta: Array<{ orientation: 'portrait' | 'landscape'; label: string | null }> = [];
    const registerPage = (orientation: 'portrait' | 'landscape', label: string | null) => {
      pageMeta.push({ orientation, label });
    };

    const addNewPage = (orientation: 'portrait' | 'landscape', label: string | null) => {
      doc.addPage('a4', orientation);
      registerPage(orientation, label);
    };

    // Halaman 1..5 menggunakan angka Romawi (Cover = i [disembunyikan], Kata Pengantar = ii, Daftar Isi = iii, Daftar Tabel = iv, Daftar Gambar = v)
    // Setelah Daftar Gambar (BAB I dst), penomoran melanjutkan angka Arab mulai dari 6
    const currentContentPageNum = () => doc.getNumberOfPages();

    const drawPortraitChapterHeading = (roman: string, title: string): number => {
      const y0 = PORTRAIT.top + 2;
      doc.setFont('times', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(roman.toUpperCase(), PORTRAIT.w / 2, y0, { align: 'center' });
      doc.setFontSize(13.5);
      doc.text(title.toUpperCase(), PORTRAIT.w / 2, y0 + 6, { align: 'center' });
      doc.setDrawColor(...TEXT_DARK);
      doc.setLineWidth(0.5);
      doc.line(PORTRAIT.left, y0 + 9, PORTRAIT.w - PORTRAIT.right, y0 + 9);
      return y0 + 15;
    };

    const drawLandscapeChapterHeading = (bab: string, title: string, subtitle: string): number => {
      const y0 = LANDSCAPE.top + 1.5;
      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...BRAND_RGB);
      doc.text(bab.toUpperCase(), LANDSCAPE.left, y0);
      doc.setFontSize(12.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(title, LANDSCAPE.left, y0 + 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(subtitle, LANDSCAPE.w - LANDSCAPE.right, y0 + 4.5, { align: 'right' });
      doc.setDrawColor(...TEXT_DARK);
      doc.setLineWidth(0.4);
      doc.line(LANDSCAPE.left, y0 + 7.5, LANDSCAPE.w - LANDSCAPE.right, y0 + 7.5);
      return y0 + 11.5;
    };

    const drawSubHeading = (text: string, y: number): number => {
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...TEXT_DARK);
      doc.text(text, PORTRAIT.left, y);
      return y + 5.5;
    };

    const drawTableCaption = (text: string, y: number, orientation: 'portrait' | 'landscape'): number => {
      const spec = orientation === 'landscape' ? LANDSCAPE : PORTRAIT;
      doc.setFont('times', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...TEXT_DARK);
      doc.text(text, spec.w / 2, y, { align: 'center' });
      return y + 3.2;
    };

    const drawJustifiedLine = (lineText: string, lx: number, ly: number, targetWidth: number) => {
      const trimmed = lineText.trim();
      if (!trimmed) return;
      if (!trimmed.includes(' ')) {
        doc.text(trimmed, lx, ly);
        return;
      }
      // jsPDF only justifies lines prior to the last element in a text call,
      // so pass a trailing empty line to justify each wrapped non-final line.
      const resplit = doc.splitTextToSize(trimmed, targetWidth) as string[];
      const effectiveMaxWidth =
        resplit.length > 1 ? Math.max(targetWidth, doc.getTextWidth(trimmed) + 0.05) : targetWidth;
      doc.text([trimmed, ''], lx, ly, {
        maxWidth: effectiveMaxWidth,
        align: 'justify',
      });
    };

    const drawJustifiedParagraph = (
      text: string,
      x: number,
      y: number,
      maxWidth: number,
      fontSize = 10.2,
      lineHeight = 5.0,
      firstLineIndent = 8,
      italic = false
    ): number => {
      doc.setFont('times', italic ? 'italic' : 'normal');
      doc.setFontSize(fontSize);
      doc.setTextColor(...TEXT_BODY);

      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean) return y;

      // Split first line respecting firstLineIndent
      if (firstLineIndent > 0) {
        const firstLineWidth = maxWidth - firstLineIndent;
        const firstLineCandidates = doc.splitTextToSize(clean, firstLineWidth) as string[];
        const rawFirst = firstLineCandidates[0] || '';
        const firstLine = rawFirst.trim();
        const rest = clean.startsWith(rawFirst)
          ? clean.slice(rawFirst.length).trim()
          : firstLineCandidates.slice(1).join(' ').trim();

        if (!rest) {
          doc.text(firstLine, x + firstLineIndent, y);
          return y + lineHeight;
        }
        drawJustifiedLine(firstLine, x + firstLineIndent, y, firstLineWidth);

        const nextLines = doc.splitTextToSize(rest, maxWidth) as string[];
        nextLines.forEach((ln, idx) => {
          const ly = y + (idx + 1) * lineHeight;
          const isLast = idx === nextLines.length - 1;
          if (isLast) {
            doc.text(ln.trim(), x, ly);
          } else {
            drawJustifiedLine(ln, x, ly, maxWidth);
          }
        });
        return y + (nextLines.length + 1) * lineHeight;
      }

      const lines = doc.splitTextToSize(clean, maxWidth) as string[];
      lines.forEach((ln, idx) => {
        const ly = y + idx * lineHeight;
        const isLast = idx === lines.length - 1;
        if (isLast) {
          doc.text(ln.trim(), x, ly);
        } else {
          drawJustifiedLine(ln, x, ly, maxWidth);
        }
      });
      return y + lines.length * lineHeight;
    };

    const runAutoTable = (
      orientation: 'portrait' | 'landscape',
      options: Omit<UserOptions, 'margin'> & { startY: number }
    ): { startPage: number; endPage: number; finalY: number } => {
      const spec = orientation === 'landscape' ? LANDSCAPE : PORTRAIT;
      const startPageNum = currentContentPageNum();
      const pagesBefore = doc.getNumberOfPages();

      autoTable(doc, {
        ...options,
        margin: {
          top: spec.top,
          right: spec.right,
          bottom: spec.bottom + (orientation === 'landscape' ? 3 : 2),
          left: spec.left,
        },
        showHead: 'everyPage',
        rowPageBreak: 'avoid',
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.2,
          cellPadding: 1.5,
          textColor: TEXT_BODY,
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
          valign: 'top',
          overflow: 'linebreak',
          ...(options.styles || {}),
        },
        headStyles: {
          fillColor: HEADER_BG,
          textColor: TEXT_DARK,
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          lineColor: BORDER_COLOR,
          lineWidth: 0.25,
          ...(options.headStyles || {}),
        },
        footStyles: {
          fillColor: HEADER_BG,
          textColor: TEXT_DARK,
          fontStyle: 'bold',
          lineColor: BORDER_COLOR,
          lineWidth: 0.25,
          ...(options.footStyles || {}),
        },
      });

      const pagesAfter = doc.getNumberOfPages();
      for (let p = pagesBefore + 1; p <= pagesAfter; p++) {
        registerPage(orientation, String(p));
      }
      const lastTable = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
      return {
        startPage: startPageNum,
        endPage: currentContentPageNum(),
        finalY: lastTable?.finalY ?? options.startY,
      };
    };

    const drawDottedLeaderRow = (
      label: string,
      pageStr: string,
      y: number,
      bold: boolean,
      indent = 0,
      fontSize = 10
    ) => {
      const xStart = PORTRAIT.left + indent;
      const xEnd = PORTRAIT.w - PORTRAIT.right;
      doc.setFont('times', bold ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      doc.setTextColor(...(bold ? TEXT_DARK : TEXT_BODY));
      doc.text(label, xStart, y);
      const labelW = doc.getTextWidth(label);
      doc.setTextColor(...TEXT_DARK);
      doc.setFont('courier', bold ? 'bold' : 'normal');
      doc.setFontSize(fontSize - 0.5);
      const pageW = doc.getTextWidth(pageStr);
      doc.text(pageStr, xEnd, y, { align: 'right' });

      const dotsStart = xStart + labelW + 2;
      const dotsEnd = xEnd - pageW - 2.5;
      if (dotsEnd > dotsStart) {
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.2);
        if (typeof (doc as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
          (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([0.5, 1.3], 0);
        }
        doc.line(dotsStart, y - 0.6, dotsEnd, y - 0.6);
        if (typeof (doc as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
          (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([], 0);
        }
      }
    };

    // =========================================================================
    // HALAMAN 1 (COVER) — Tanpa nomor halaman & tanpa footer
    // =========================================================================
    onProgress?.('Menyusun Halaman Sampul...');
    registerPage('portrait', null);

    // Outer & inner formal border frames
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.85);
    doc.rect(PORTRAIT.left, PORTRAIT.top, CONTENT_W_PORTRAIT, PORTRAIT.h - PORTRAIT.top - PORTRAIT.bottom);
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.3);
    doc.rect(
      PORTRAIT.left + 2,
      PORTRAIT.top + 2,
      CONTENT_W_PORTRAIT - 4,
      PORTRAIT.h - PORTRAIT.top - PORTRAIT.bottom - 4
    );

    const coverCx = PORTRAIT.w / 2;
    let cy = PORTRAIT.top + 18;

    if (kabLogo) {
      doc.addImage(kabLogo.dataUrl, kabLogo.format, coverCx - 12, cy, 24, 24);
      cy += 30;
    } else {
      cy += 12;
    }

    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...TEXT_DARK);
    doc.text(
      `PEMERINTAH KABUPATEN ${(school.kab || '______________').toUpperCase()}`,
      coverCx,
      cy,
      { align: 'center' }
    );
    cy += 6;
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    doc.text(instansi.toUpperCase(), coverCx, cy, { align: 'center' });
    cy += 5;
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.7);
    doc.line(coverCx - 50, cy, coverCx + 50, cy);
    doc.setLineWidth(0.25);
    doc.line(coverCx - 50, cy + 1.2, coverCx + 50, cy + 1.2);

    // Center title section
    cy = 112;
    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...TEXT_BODY);
    doc.text('DOKUMEN LAPORAN', coverCx, cy, { align: 'center' });
    cy += 12;

    doc.setFontSize(22);
    doc.setTextColor(...TEXT_DARK);
    const titleLines = doc.splitTextToSize('PERENCANAAN BERBASIS DATA (PBD)', CONTENT_W_PORTRAIT - 24) as string[];
    titleLines.forEach((ln) => {
      doc.text(ln, coverCx, cy, { align: 'center' });
      cy += 9;
    });
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.55);
    doc.line(coverCx - 16, cy - 3, coverCx + 16, cy - 3);
    cy += 5;

    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    const subLines = doc.splitTextToSize(
      'Analisis Rapor Pendidikan, Program Benahi, Rencana Kerja Jangka Menengah (RKJM 2025–2028), Rencana Kerja Jangka Pendek (RKJP), Rencana Kerja Tahunan (RKT), serta Rancangan Anggaran Kegiatan Sekolah (ARKAS)',
      CONTENT_W_PORTRAIT - 26
    ) as string[];
    subLines.forEach((ln) => {
      doc.text(ln, coverCx, cy, { align: 'center' });
      cy += 5;
    });

    cy += 7;
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.55);
    doc.line(coverCx - 36, cy - 4.5, coverCx + 36, cy - 4.5);
    doc.line(coverCx - 36, cy + 2.5, coverCx + 36, cy + 2.5);
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...TEXT_DARK);
    doc.text(`TAHUN ANGGARAN ${tahun}`, coverCx, cy, { align: 'center' });

    cy += 11;
    if (schoolLogo) {
      doc.addImage(schoolLogo.dataUrl, schoolLogo.format, coverCx - 14, cy, 28, 28);
    }

    // Bottom school identity block
    let by = PORTRAIT.h - PORTRAIT.bottom - 38;
    doc.setDrawColor(...BORDER_COLOR);
    doc.setLineWidth(0.3);
    doc.line(coverCx - 50, by - 6, coverCx + 50, by - 6);
    doc.setFont('times', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_MUTED);
    doc.text('DISUSUN OLEH', coverCx, by, { align: 'center' });
    by += 7;
    doc.setFontSize(14.5);
    doc.setTextColor(...TEXT_DARK);
    doc.text(schoolName.toUpperCase(), coverCx, by, { align: 'center' });
    by += 6;
    doc.setFont('times', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(...TEXT_BODY);
    const metaLine = [
      `NPSN ${school.npsn || '-'}`,
      school.akreditasi ? `Akreditasi ${school.akreditasi}` : '',
      bospConfig?.statusSekolah ? `Status ${bospConfig.statusSekolah}` : '',
    ]
      .filter(Boolean)
      .join('  •  ');
    doc.text(metaLine, coverCx, by, { align: 'center' });
    by += 5;
    if (school.alamat) {
      doc.setFontSize(9.2);
      doc.setTextColor(71, 85, 105);
      doc.text(school.alamat, coverCx, by, { align: 'center' });
      by += 4.5;
    }
    const locLine = [
      kecName !== '-' ? `Kecamatan ${kecName}` : '',
      kabName !== 'Kabupaten/Kota' ? `Kabupaten ${kabName}` : '',
      provName !== '-' ? `Provinsi ${provName}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    if (locLine) {
      doc.setFontSize(9.2);
      doc.setTextColor(71, 85, 105);
      doc.text(locLine, coverCx, by, { align: 'center' });
    }

    // =========================================================================
    // HALAMAN ii: KATA PENGANTAR (Cover = i, tidak ditampilkan)
    // =========================================================================
    onProgress?.('Menyusun Kata Pengantar...');
    addNewPage('portrait', 'ii');
    let y = PORTRAIT.top + 4;
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...TEXT_DARK);
    doc.text('KATA PENGANTAR', PORTRAIT.w / 2, y, { align: 'center' });
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.5);
    doc.line(PORTRAIT.left, y + 3, PORTRAIT.w - PORTRAIT.right, y + 3);
    y += 10;

    const kataPengantarParas = [
      `Puji dan syukur senantiasa kami panjatkan ke hadirat Tuhan Yang Maha Esa atas limpahan rahmat, taufik, dan hidayah-Nya sehingga Dokumen Laporan Perencanaan Berbasis Data (PBD) ${schoolName} Tahun Anggaran ${tahun} ini dapat disusun dan diselesaikan dengan baik, tertib, serta tepat waktu. Dokumen ini merupakan wujud komitmen satuan pendidikan dalam menghadirkan tata kelola perencanaan yang sistematis, terukur, transparan, dan berorientasi penuh pada peningkatan mutu layanan pendidikan bagi peserta didik.`,
      `Transformasi pendidikan nasional menuntut setiap satuan pendidikan untuk tidak lagi menyusun program kerja dan anggaran secara rutinitas semata, melainkan berdasarkan bukti objektif yang menggambarkan kondisi riil pembelajaran dan lingkungan belajar. Oleh karena itu, penyusunan dokumen ini berpijak pada hasil Rapor Pendidikan ${laporanRaporMeta?.tahunIni ? `Tahun ${laporanRaporMeta.tahunIni}` : `Tahun ${tahun}`} serta data pendukung lainnya yang relevan, sehingga setiap kebijakan dan kegiatan yang ditetapkan benar-benar menjawab kebutuhan prioritas sekolah.`,
      `Seluruh rangkaian dokumen ini disusun mengikuti alur kerja Identifikasi, Refleksi, dan Benahi (IRB) secara terpadu dan berkesinambungan. Diawali dengan pemetaan capaian indikator prioritas, analisis mendalam terhadap akar masalah utama, penetapan rekomendasi program pembenahan, hingga penjabaran operasional ke dalam Rencana Kerja Jangka Menengah (RKJM 2025–2028), Rencana Kerja Jangka Pendek (RKJP ${tahun}), Rencana Kerja Tahunan (RKT ${tahun}), serta Rancangan Anggaran Kegiatan Sekolah (ARKAS) yang bersumber dari dana Bantuan Operasional Satuan Pendidikan (BOSP).`,
      `Melalui keterpaduan dokumen perencanaan dan penganggaran ini, diharapkan seluruh sumber daya yang dimiliki satuan pendidikan—baik sumber daya manusia, sarana dan prasarana, maupun pembiayaan—dapat dialokasikan secara tepat sasaran, efektif, efisien, dan akuntabel. Lebih jauh, dokumen ini diharapkan menjadi pedoman kerja bersama serta sarana pemantauan dan evaluasi berkala guna memastikan setiap program yang dijalankan memberikan dampak nyata terhadap capaian belajar dan karakter peserta didik.`,
      `Penyusunan dokumen ini tentu tidak terlepas dari dukungan, arahan, serta kerja sama aktif dari berbagai pihak. Pada kesempatan yang berbahagia ini, kami menyampaikan ucapan terima kasih dan penghargaan yang setinggi-tingginya kepada Kepala ${instansi} Kabupaten ${kabName} beserta jajaran, Pengawas Sekolah selaku pembina, Ketua dan Pengurus Komite Sekolah, seluruh Dewan Guru, Tenaga Kependidikan, serta orang tua/wali peserta didik dan masyarakat yang telah memberikan sumbangsih pikiran, tenaga, dan aspirasi demi kemajuan ${schoolName}.`,
      `Kami menyadari sepenuhnya bahwa dokumen perencanaan ini masih memiliki ruang untuk disempurnakan seiring dinamika kebijakan pendidikan dan perkembangan kebutuhan peserta didik. Oleh sebab itu, kritik, saran, dan masukan yang bersifat membangun dari seluruh pemangku kepentingan sangat kami harapkan demi penyempurnaan perencanaan pada periode mendatang. Semoga Dokumen Laporan Perencanaan Berbasis Data ini dapat memberikan manfaat sebesar-besarnya bagi peningkatan mutu pendidikan di ${schoolName}.`,
    ];

    for (const para of kataPengantarParas) {
      y = drawJustifiedParagraph(para, PORTRAIT.left, y, CONTENT_W_PORTRAIT, 9.8, 4.7, 8);
      y += 2.6;
    }

    y += 10;
    const sigX = PORTRAIT.w - PORTRAIT.right - 34;
    doc.setFont('times', 'normal');
    doc.setFontSize(10.2);
    doc.setTextColor(...TEXT_BODY);
    doc.text(`${school.kab ? `${school.kab}, ` : ''}${tglCetak}`, sigX, y, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.text('Kepala Sekolah,', sigX, y + 5, { align: 'center' });
    doc.text(school.kepsek || '____________________________', sigX, y + 26, { align: 'center' });
    if (school.nipKepsek) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(9.2);
      doc.text(`NIP ${school.nipKepsek}`, sigX, y + 31.5, { align: 'center' });
    }

    // Reserve Pages iii, iv, v (Daftar Isi, Daftar Tabel, Daftar Gambar) — filled accurately at the end!
    addNewPage('portrait', 'iii');
    const tocPhysicalPage = doc.getNumberOfPages();
    addNewPage('portrait', 'iv');
    const listTablesPhysicalPage = doc.getNumberOfPages();
    addNewPage('portrait', 'v');
    const listFiguresPhysicalPage = doc.getNumberOfPages();

    // =========================================================================
    // BAB I: PENDAHULUAN
    // =========================================================================
    onProgress?.('Menyusun BAB I–III...');
    addNewPage('portrait', String(currentContentPageNum() + 1));
    const pBab1 = currentContentPageNum();
    y = drawPortraitChapterHeading('BAB I', 'Pendahuluan');

    y = drawSubHeading('1.1 Latar Belakang', y);
    y = drawJustifiedParagraph(
      `Peningkatan mutu pendidikan di tingkat satuan pendidikan memerlukan pendekatan perencanaan yang terstruktur, berbasis data akurat, dan berorientasi pada perbaikan berkelanjutan. Pemerintah menghadirkan platform Rapor Pendidikan sebagai cermin komprehensif atas mutu layanan pembelajaran, lingkungan sekolah, serta tata kelola satuan pendidikan. Data yang tersaji dalam Rapor Pendidikan menjadi pijakan utama bagi ${schoolName} dalam melakukan refleksi diri secara objektif sebelum menetapkan prioritas program dan anggaran pada Tahun Anggaran ${tahun}.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );
    y += 2.5;
    y = drawJustifiedParagraph(
      `Tanpa perencanaan berbasis bukti, kegiatan sekolah kerap berjalan terpisah dari kebutuhan nyata peserta didik sehingga sumber daya tidak memberikan daya ungkit yang optimal. Melalui Perencanaan Berbasis Data (PBD), setiap temuan kelemahan pada indikator prioritas ditelusuri hingga akar masalahnya, dirumuskan ke dalam kegiatan benahi yang relevan, dan diintegrasikan langsung ke dalam dokumen rencana jangka menengah maupun tahunan. Dengan demikian, seluruh langkah strategis dan belanja operasional yang dilaksanakan di ${schoolName} memiliki dasar analisis yang jelas, terukur, serta dapat dipertanggungjawabkan kepada seluruh pemangku kepentingan.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );
    y += 4;

    y = drawSubHeading('1.2 Dasar Hukum', y);
    y = drawJustifiedParagraph(
      `Penyusunan Dokumen Laporan Perencanaan Berbasis Data (PBD) ${schoolName} Tahun Anggaran ${tahun} berpedoman pada ketentuan peraturan perundang-undangan yang berlaku, antara lain:`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );
    y += 1.5;
    const dasarHukum = [
      'Undang-Undang Republik Indonesia Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;',
      'Peraturan Pemerintah Nomor 57 Tahun 2021 tentang Standar Nasional Pendidikan sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 4 Tahun 2022;',
      'Peraturan Menteri Pendidikan Dasar dan Menengah mengenai Sistem Evaluasi Pendidikan dan pemanfaatan profil/Rapor Pendidikan untuk Perencanaan Berbasis Data;',
      `Peraturan Menteri Pendidikan Dasar dan Menengah mengenai Petunjuk Teknis Pengelolaan Dana Bantuan Operasional Satuan Pendidikan (BOSP) Tahun Anggaran ${tahun};`,
      `Ketentuan dan kebijakan daerah dari ${instansi} Kabupaten ${kabName} terkait penyusunan RKJM, RKJP, RKT, dan ARKAS satuan pendidikan.`,
    ];
    dasarHukum.forEach((item, idx) => {
      doc.setFont('times', 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(...TEXT_BODY);
      doc.text(`${idx + 1}.`, PORTRAIT.left + 4, y);
      y = drawJustifiedParagraph(item, PORTRAIT.left + 10, y, CONTENT_W_PORTRAIT - 10, 9.8, 4.6, 0);
      y += 1.4;
    });
    y += 3.5;

    y = drawSubHeading('1.3 Tujuan Penyusunan', y);
    y = drawJustifiedParagraph(
      `Penyusunan dokumen ini bertujuan untuk menyediakan panduan resmi dan menyeluruh bagi kepala sekolah, dewan guru, tenaga kependidikan, serta komite sekolah dalam merumuskan kebijakan peningkatan mutu secara tepat sasaran. Secara khusus, laporan ini bertujuan memetakan capaian indikator Rapor Pendidikan, mengidentifikasi akar masalah yang memengaruhi hasil belajar, menyelaraskan rekomendasi program benahi dengan RKJM (2025–2028), RKJP (${tahun}), dan RKT (${tahun}), serta memastikan rencana penganggaran ARKAS selaras dengan prioritas pembenahan mutu dan ketentuan penggunaan dana BOSP.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );
    y += 4;

    y = drawSubHeading('1.4 Ruang Lingkup dan Sistematika Laporan', y);
    drawJustifiedParagraph(
      `Ruang lingkup dokumen mencakup seluruh siklus perencanaan tahunan dan jangka menengah di ${schoolName} pada Tahun Anggaran ${tahun}. Sistematika laporan disusun dalam sembilan bab berurutan: Bab I menguraikan pendahuluan dan dasar hukum; Bab II menyajikan profil dan ringkasan eksekutif satuan pendidikan; Bab III memuat analisis deskriptif, grafik, dan tabel indikator Rapor Pendidikan beserta akar masalahnya; Bab IV hingga Bab VII secara berurutan memaparkan Program Benahi, RKJM 2025–2028, RKJP ${tahun}, dan RKT ${tahun}; Bab VIII menguraikan analisis alokasi serta rincian anggaran ARKAS/BOSP; dan Bab IX berisi kesimpulan, saran tindak lanjut, serta lembar pengesahan resmi.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );

    // =========================================================================
    // BAB II: PROFIL & GAMBARAN UMUM
    // =========================================================================
    addNewPage('portrait', String(currentContentPageNum() + 1));
    const pBab2 = currentContentPageNum();
    y = drawPortraitChapterHeading('BAB II', 'Profil dan Gambaran Umum Satuan Pendidikan');

    y = drawSubHeading('2.1 Gambaran Umum Satuan Pendidikan', y);
    y = drawJustifiedParagraph(
      `${schoolName} merupakan satuan pendidikan dengan Nomor Pokok Sekolah Nasional (NPSN) ${school.npsn || '-'} yang berkedudukan di wilayah Kecamatan ${kecName}, Kabupaten ${kabName}, Provinsi ${provName}${school.akreditasi ? `, dengan peringkat akreditasi ${school.akreditasi}` : ''}${bospConfig?.statusSekolah ? ` dan berstatus ${bospConfig.statusSekolah}` : ''}. Dalam penyelenggaraan kegiatan pendidikan, sekolah berada di bawah pembinaan ${instansi} Kabupaten ${kabName} serta didukung oleh kemitraan aktif bersama Komite Sekolah dan orang tua peserta didik.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.8,
      8
    );
    y += 2;
    y = drawJustifiedParagraph(
      `Pada Tahun Anggaran ${tahun}, ${schoolName} dipimpin oleh Kepala Sekolah ${school.kepsek || '-'}${school.nipKepsek ? ` (NIP ${school.nipKepsek})` : ''} bersama Ketua Komite Sekolah ${school.komite || '-'}.${bospConfig?.jumlahSiswa ? ` Sekolah melayani sebanyak ${bospConfig.jumlahSiswa.toLocaleString('id-ID')} peserta didik yang menjadi fokus utama peningkatan kualitas proses pembelajaran dan layanan dukungan pendidikan.` : ' Seluruh warga sekolah berkomitmen menciptakan lingkungan belajar yang aman, inklusif, kolaboratif, dan kondusif bagi tumbuh kembang peserta didik.'}`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.8,
      8
    );
    y += 4;

    y = drawSubHeading('2.2 Identitas Lengkap Satuan Pendidikan', y);
    y = drawTableCaption('Tabel 2.1 Identitas Lengkap Satuan Pendidikan', y, 'portrait');
    const t21 = runAutoTable('portrait', {
      startY: y,
      head: [['Komponen Identitas', 'Keterangan']],
      body: [
        ['Nama Satuan Pendidikan', schoolName],
        ['NPSN', school.npsn || '-'],
        ['Status / Akreditasi', `${bospConfig?.statusSekolah || '-'} / ${school.akreditasi || '-'}`],
        ['Alamat Lengkap', school.alamat || `Kecamatan ${kecName}, Kabupaten ${kabName}, Provinsi ${provName}`],
        ['Kecamatan / Kabupaten', `Kecamatan ${kecName}, Kabupaten ${kabName}`],
        ['Provinsi', provName],
        ['Email Sekolah', school.email || '-'],
        ['Kepala Sekolah', `${school.kepsek || '-'}${school.nipKepsek ? ` (NIP ${school.nipKepsek})` : ''}`],
        ['Ketua Komite Sekolah', school.komite || '-'],
        ['Pengawas Sekolah', `${school.pengawas || '-'}${school.nipPengawas ? ` (NIP ${school.nipPengawas})` : ''}`],
        ['Instansi Pembina', instansi],
        ['Tahun Anggaran Laporan', tahun],
      ],
      columnStyles: {
        0: { cellWidth: 56, fontStyle: 'bold', fillColor: [248, 250, 252] },
        1: { cellWidth: 104 },
      },
      styles: { fontSize: 8.2, cellPadding: 2 },
    });

    y = t21.finalY + 7;
    y = drawSubHeading('2.3 Ringkasan Eksekutif Perencanaan Berbasis Data', y);
    y = drawJustifiedParagraph(
      `Secara garis besar, pemetaan data pada ${schoolName} Tahun Anggaran ${tahun} mencatat ${stats.indicators.total} indikator prioritas dengan rata-rata skor ${stats.indicators.avgStr}. Berdasarkan hasil refleksi terhadap akar masalah, telah disusun ${stats.benahi.total} rekomendasi program benahi, yang selanjutnya diintegrasikan ke dalam ${stats.rkjm.total} program RKJM, ${stats.rkjp.total} item RKJP, dan ${stats.rkt.total} kegiatan RKT. Dukungan pembiayaan yang terpetakan dalam dokumen ARKAS mencapai ${formatRupiah(totalArkas)} pada ${stats.arkas.totalRows} rincian belanja.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.8,
      8
    );
    y += 3;

    y = drawTableCaption('Tabel 2.2 Ringkasan Capaian dan Perencanaan Berbasis Data', y, 'portrait');
    const t22 = runAutoTable('portrait', {
      startY: y,
      head: [['Komponen Perencanaan', 'Capaian / Volume', 'Keterangan']],
      body: [
        ['Rata-rata Skor Indikator', stats.indicators.avgStr, `Dari ${stats.indicators.total} indikator`],
        [
          'Distribusi Kategori Capaian',
          `${stats.indicators.baikCount}B • ${stats.indicators.sedangCount}S • ${stats.indicators.kurangCount}K`,
          'Baik / Sedang / Kurang',
        ],
        ['Program Benahi & RKJM', `${stats.benahi.total} / ${stats.rkjm.total}`, 'Periode 2025–2028'],
        [
          `RKJP & RKT Tahun ${tahun}`,
          `${stats.rkjp.total} / ${stats.rkt.total}`,
          `${stats.rkt.berbiayaCount} berbiaya, ${stats.rkt.nonBiayaCount} tanpa biaya`,
        ],
        ['Total Anggaran ARKAS (BOSP)', formatRupiah(totalArkas), `${stats.arkas.totalRows} baris rincian belanja`],
      ],
      columnStyles: {
        0: { cellWidth: 70 },
        1: { cellWidth: 42, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 48 },
      },
      styles: { fontSize: 8.2, cellPadding: 2 },
    });

    // =========================================================================
    // BAB III: ANALISIS CAPAIAN & GRAFIK BATANG (Gambar 3.1)
    // =========================================================================
    addNewPage('portrait', String(currentContentPageNum() + 1));
    const pBab3 = currentContentPageNum();
    y = drawPortraitChapterHeading('BAB III', 'Analisis Capaian Rapor Pendidikan');

    y = drawSubHeading('3.1 Deskripsi Umum Capaian Indikator Prioritas', y);
    if (stats.indicators.total > 0) {
      y = drawJustifiedParagraph(
        `Berdasarkan data Rapor Pendidikan yang dianalisis, terdapat ${stats.indicators.total} indikator prioritas yang menjadi ukuran utama mutu layanan pendidikan di ${schoolName}. Secara agregat, rata-rata skor capaian indikator berada pada angka ${stats.indicators.avgStr}. Apabila ditinjau berdasarkan klasifikasi mutu, sebanyak ${stats.indicators.baikCount} indikator (${stats.indicators.baikPct}) berada pada kategori Baik, ${stats.indicators.sedangCount} indikator (${stats.indicators.sedangPct}) berada pada kategori Sedang, dan ${stats.indicators.kurangCount} indikator (${stats.indicators.kurangPct}) berada pada kategori Kurang.`,
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8
      );
      if (stats.indicators.naikCount > 0 || stats.indicators.turunCount > 0 || stats.indicators.tetapCount > 0) {
        y += 2;
        y = drawJustifiedParagraph(
          `Ditinjau dari dinamika perubahan skor dibandingkan periode sebelumnya, tercatat ${stats.indicators.naikCount} indikator mengalami peningkatan, ${stats.indicators.tetapCount} indikator berada pada posisi tetap, dan ${stats.indicators.turunCount} indikator mengalami penurunan. Tren ini menjadi sinyal penting bagi satuan pendidikan untuk memperkuat praktik baik sekaligus meninjau ulang strategi pembelajaran pada indikator yang stagnan atau menurun.`,
          PORTRAIT.left,
          y,
          CONTENT_W_PORTRAIT,
          10,
          4.8,
          8
        );
      }
    } else {
      y = drawJustifiedParagraph(
        'Data indikator Rapor Pendidikan belum tersedia. Setelah berkas Rapor Pendidikan diunggah, paragraf analisis deskriptif capaian akan terisi otomatis berdasarkan data aktual sekolah.',
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8,
        true
      );
    }
    y += 4;

    y = drawSubHeading('3.2 Analisis Kekuatan, Area Prioritas, dan Akar Masalah', y);
    if (stats.indicators.total > 0) {
      y = drawJustifiedParagraph(
        `Aspek yang menunjukkan kinerja paling menonjol sekaligus menjadi kekuatan utama ${schoolName} meliputi ${formatListId(topIndNames)}. Capaian tersebut mencerminkan adanya praktik baik dalam pengelolaan pembelajaran maupun budaya sekolah yang patut dijaga keberlangsungannya.`,
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8
      );
      y += 2;
      y = drawJustifiedParagraph(
        `Di sisi lain, indikator yang memerlukan perhatian utama dan menjadi prioritas pembenahan pada Tahun Anggaran ${tahun} adalah ${formatListId(priorityIndNames)}. Akar masalah yang mendasari capaian tersebut umumnya berkaitan dengan kualitas perencanaan pembelajaran, penguatan kompetensi pendidik melalui komunitas belajar, optimalisasi asesmen diagnostik, serta pemanfaatan sumber belajar yang relevan.`,
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8
      );
    } else {
      y = drawJustifiedParagraph(
        'Analisis kekuatan dan area prioritas akan ditampilkan secara otomatis setelah data indikator tersedia.',
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8,
        true
      );
    }
    y += 4.5;

    y = drawSubHeading('3.3 Visualisasi Capaian Indikator Prioritas', y);
    let pFig31 = currentContentPageNum();
    if (indicators.length > 0) {
      drawVectorBarChart(doc, PORTRAIT.left, y, CONTENT_W_PORTRAIT, 76, indicators);
      y += 81.5;
      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(
        `Gambar 3.1 Grafik Perbandingan Skor Indikator Prioritas (${schoolName})`,
        PORTRAIT.w / 2,
        y,
        { align: 'center' }
      );
    } else {
      doc.setDrawColor(...BORDER_COLOR);
      doc.rect(PORTRAIT.left, y, CONTENT_W_PORTRAIT, 24);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(
        'Grafik capaian akan tampil setelah data Rapor Pendidikan diunggah.',
        PORTRAIT.w / 2,
        y + 13,
        { align: 'center' }
      );
    }

    // =========================================================================
    // BAB III (Lanjutan): GRAFIK JARING LABA-LABA (Gambar 3.2)
    // =========================================================================
    addNewPage('portrait', String(currentContentPageNum() + 1));
    const pBab3Radar = currentContentPageNum();
    const pFig32 = pBab3Radar;
    y = drawPortraitChapterHeading('BAB III (Lanjutan)', 'Profil Keseimbangan Capaian Indikator');
    y = drawSubHeading('3.4 Profil Keseimbangan Capaian (Grafik Jaring Laba-Laba)', y);

    if (radarRows.length >= 3) {
      const spreadNote =
        radarSpread <= 20
          ? 'relatif seimbang antar indikator'
          : radarSpread <= 40
            ? 'menunjukkan variasi capaian yang moderat antar indikator'
            : 'menunjukkan kesenjangan yang cukup lebar sehingga diperlukan intervensi terfokus';
      y = drawJustifiedParagraph(
        `Selain perbandingan batang antar indikator pada Gambar 3.1, keseimbangan mutu layanan divisualisasikan melalui grafik jaring laba-laba (radar chart) pada Gambar 3.2. Rentang skor tertinggi (${radarHighest?.kode}: ${radarHighest?.skor}) hingga terendah (${radarLowest?.kode}: ${radarLowest?.skor}) memiliki selisih ${radarSpread.toFixed(1)} poin, yang ${spreadNote}.`,
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8
      );
      y += 3;

      drawVectorRadarChart(
        doc,
        PORTRAIT.left + 8,
        y,
        CONTENT_W_PORTRAIT - 16,
        94,
        radarRows,
        hasPrevScores,
        laporanRaporMeta?.tahunIni || tahun,
        laporanRaporMeta?.tahunLalu || 'Lalu'
      );
      y += 99;
      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(
        `Gambar 3.2 Grafik Jaring Laba-Laba (Radar) Keseimbangan Capaian Indikator (${schoolName})`,
        PORTRAIT.w / 2,
        y,
        { align: 'center' }
      );
      y += 6;

      y = drawTableCaption('Keterangan Sumbu Indikator Grafik Jaring Laba-Laba', y, 'portrait');
      runAutoTable('portrait', {
        startY: y,
        head: hasPrevScores
          ? [['Kode', 'Nama Indikator', `Skor ${laporanRaporMeta?.tahunIni || tahun}`, `Skor ${laporanRaporMeta?.tahunLalu || 'Lalu'}`, 'Status']]
          : [['Kode', 'Nama Indikator', `Skor ${laporanRaporMeta?.tahunIni || tahun}`, 'Status']],
        body: radarRows.map((row) =>
          hasPrevScores
            ? [row.kode, row.nama, String(row.skor), typeof row.skorLalu === 'number' ? String(row.skorLalu) : '-', row.status]
            : [row.kode, row.nama, String(row.skor), row.status]
        ),
        columnStyles: hasPrevScores
          ? {
              0: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
              1: { cellWidth: 82 },
              2: { cellWidth: 19, halign: 'right' },
              3: { cellWidth: 21, halign: 'right' },
              4: { cellWidth: 20, halign: 'center' },
            }
          : {
              0: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
              1: { cellWidth: 96 },
              2: { cellWidth: 22, halign: 'right' },
              3: { cellWidth: 22, halign: 'center' },
            },
        styles: { fontSize: 7.5, cellPadding: 1.5 },
      });
    } else {
      y = drawJustifiedParagraph(
        'Grafik jaring laba-laba memerlukan minimal 3 indikator Rapor Pendidikan untuk membentuk bidang poligon pembanding.',
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8,
        true
      );
    }

    // =========================================================================
    // BAB III (Lanjutan): TABEL 3.1 INDIKATOR (A4 Landscape)
    // =========================================================================
    onProgress?.('Menyusun Tabel Indikator & Program Benahi...');
    addNewPage('landscape', String(currentContentPageNum() + 1));
    let ly = drawLandscapeChapterHeading(
      'BAB III (Lanjutan) • Subbab 3.5',
      'Rincian Indikator Rapor Pendidikan dan Akar Masalah',
      `${orderedIndicators.length} Indikator Prioritas`
    );
    ly = drawJustifiedParagraph(
      'Tabel 3.1 berikut menyajikan secara menyeluruh daftar indikator prioritas hasil Rapor Pendidikan beserta skor capaian, kategori mutu, akar masalah utama, dan inspirasi benahi.',
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.8,
      4.0,
      0
    );
    ly += 2;
    ly = drawTableCaption('Tabel 3.1 Rincian Indikator Rapor Pendidikan dan Akar Masalah', ly, 'landscape');
    const t31 = runAutoTable('landscape', {
      startY: ly,
      head: [['Kode', 'Nama Indikator', 'Akar Masalah Utama', 'Skor', 'Capaian', 'Kegiatan Benahi']],
      body: orderedIndicators.length
        ? orderedIndicators.map((ind) => [
            ind.kode,
            ind.nama,
            fmtCellList(ind.akar),
            `${ind.skor}${ind.satuan || ''}`,
            ind.status,
            fmtCellList(ind.kegiatanBenahi || ind.inspirasi),
          ])
        : [[{ content: 'Belum ada data indikator Rapor Pendidikan.', colSpan: 6, styles: { halign: 'center', textColor: TEXT_MUTED } }]],
      columnStyles: {
        0: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 53 },
        2: { cellWidth: 78 },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 27, halign: 'center' },
        5: { cellWidth: 75 },
      },
      styles: { fontSize: 7.4, cellPadding: 1.6 },
    });

    // =========================================================================
    // BAB IV: PROGRAM BENAHI (A4 Landscape — multi-halaman otomatis!)
    // =========================================================================
    addNewPage('landscape', String(currentContentPageNum() + 1));
    const pBab4 = currentContentPageNum();
    ly = drawLandscapeChapterHeading(
      'BAB IV',
      'Rekomendasi Program Benahi',
      `${orderedBenahi.length} Program Benahi`
    );
    ly = drawJustifiedParagraph(
      `Menindaklanjuti hasil identifikasi capaian dan refleksi akar masalah pada Bab III, ${schoolName} merumuskan sebanyak ${stats.benahi.total} rekomendasi program benahi yang diarahkan secara langsung untuk memperbaiki indikator prioritas Rapor Pendidikan. Seluruh program disusun dengan memadukan akar masalah utama, kegiatan benahi strategis, serta inspirasi kegiatan terpilih yang selaras dengan Standar Nasional Pendidikan (SNP)${stats.benahi.snpCoverageCount > 0 ? ` (${stats.benahi.snpCoverageCount} standar: ${formatListId(stats.benahi.snpCoverageNames)})` : ''}.`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 1.2;
    ly = drawJustifiedParagraph(
      `Berdasarkan tingkat urgensi pembenahan, terdapat ${stats.benahi.tinggiCount} program (${stats.benahi.tinggiPct}) berprioritas Tinggi, ${stats.benahi.sedangCount} program (${stats.benahi.sedangPct}) berprioritas Sedang, dan ${stats.benahi.rendahCount} program (${stats.benahi.rendahPct}) berprioritas Rendah. Ditinjau dari progres pelaksanaan, tercatat ${stats.benahi.direncanakanCount} program berstatus Direncanakan, ${stats.benahi.berjalanCount} program berstatus Berjalan, dan ${stats.benahi.selesaiCount} program berstatus Selesai. Matriks lengkap pada Tabel 4.1 menjadi dasar penyusunan peta jalan jangka menengah pada Bab V (RKJM).`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 2;
    ly = drawTableCaption('Tabel 4.1 Rekomendasi Program Benahi', ly, 'landscape');
    const allInds = [...(laporanRapor || []), ...indicators];
    const t41 = runAutoTable('landscape', {
      startY: ly,
      head: [['No', 'Identifikasi', 'Akar Masalah', 'Kegiatan Benahi', 'Inspirasi Kegiatan Terpilih', 'Prioritas', 'Status']],
      body: orderedBenahi.length
        ? orderedBenahi.map((b, i) => {
            const codeInfo = parseIndicatorCode(b.indikator);
            const chosen = resolveSelectedInspirasi(b.inspirasi, b.selectedInspirasi);
            const activeStandar =
              b.standarKode || detectStandarFromText(`${chosen} ${b.program} ${b.indikator}`);
            const stdInfo = STANDAR_NASIONAL_LIST.find((s) => s.kode === activeStandar);
            const matchedInd = allInds.find((ind) => {
              if (codeInfo) {
                const iInfo = parseIndicatorCode(ind.kode || '');
                if (iInfo && iInfo.normalizedCode === codeInfo.normalizedCode) return true;
              }
              const nm = (ind.nama || '').trim().toLowerCase();
              return nm.length >= 5 && (b.indikator || '').toLowerCase().includes(nm);
            });
            const idText = matchedInd
              ? `${fmtCellList(b.indikator)}\n(Skor ${matchedInd.skor}${matchedInd.satuan || ''} • ${matchedInd.status})`
              : fmtCellList(b.indikator);
            const inspText = stdInfo
              ? `${fmtCellList(chosen)}\n[SNP ${stdInfo.kode} — Standar ${stdInfo.singkat}]`
              : fmtCellList(chosen);
            return [
              String(i + 1),
              idText,
              fmtCellList(b.akar),
              fmtCellList(b.program),
              inspText,
              cleanText(b.prioritas),
              cleanText(b.status),
            ];
          })
        : [[{ content: 'Belum ada data Program Benahi.', colSpan: 7, styles: { halign: 'center', textColor: TEXT_MUTED } }]],
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        1: { cellWidth: 39 },
        2: { cellWidth: 50 },
        3: { cellWidth: 50 },
        4: { cellWidth: 77 },
        5: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 25, halign: 'center' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5 && orderedBenahi.length > 0) {
          const val = String(data.cell.raw || '').trim().toLowerCase();
          if (val === 'tinggi') {
            data.cell.styles.fillColor = [254, 242, 242]; // red-50
            data.cell.styles.textColor = [185, 28, 28]; // red-700
            data.cell.styles.fontStyle = 'bold';
          } else if (val === 'sedang') {
            data.cell.styles.fillColor = [255, 247, 237]; // orange-50
            data.cell.styles.textColor = [194, 65, 12]; // orange-700
            data.cell.styles.fontStyle = 'bold';
          } else if (val === 'rendah') {
            data.cell.styles.fillColor = [236, 253, 245]; // emerald-50
            data.cell.styles.textColor = [4, 120, 87]; // emerald-700
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
      styles: { fontSize: 7.4, cellPadding: 1.6 },
    });

    // =========================================================================
    // BAB V: RKJM 2025–2028 (A4 Landscape)
    // =========================================================================
    onProgress?.('Menyusun RKJM, RKJP & RKT...');
    addNewPage('landscape', String(currentContentPageNum() + 1));
    const pBab5 = currentContentPageNum();
    ly = drawLandscapeChapterHeading(
      'BAB V',
      'Rencana Kerja Jangka Menengah (RKJM 2025–2028)',
      `${orderedRkjm.length} Program Strategis`
    );
    ly = drawJustifiedParagraph(
      `Rencana Kerja Jangka Menengah (RKJM) periode 2025–2028 merupakan penjabaran peta jalan empat tahunan dari seluruh program benahi yang telah ditetapkan pada Bab IV. Dokumen ini disusun secara bertahap dan realistis agar peningkatan mutu pembelajaran dan tata kelola di ${schoolName} dapat berjalan berkesinambungan sesuai ketersediaan sumber daya manusia, sarana prasarana, serta kapasitas pembiayaan satuan pendidikan.`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 1.2;
    ly = drawJustifiedParagraph(
      `Dari ${stats.rkjm.total} program strategis yang direncanakan, sebanyak ${stats.rkjm.count25} program dijadwalkan pada tahun 2025 (rata-rata target ${stats.rkjm.avgTarget25}), ${stats.rkjm.count26} program pada tahun 2026 (rata-rata target ${stats.rkjm.avgTarget26}), ${stats.rkjm.count27} program pada tahun 2027 (rata-rata target ${stats.rkjm.avgTarget27}), dan ${stats.rkjm.count28} program pada tahun 2028 (rata-rata target ${stats.rkjm.avgTarget28}). Kolom Penjelasan Implementasi merinci langkah operasional sekaligus membedakan kegiatan non-biaya dan kegiatan berbiaya, sedangkan kolom Target (%) menjadi tolok ukur ketercapaian tahunan yang selanjutnya diturunkan ke dalam RKJP pada Bab VI.`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 2;
    ly = drawTableCaption('Tabel 5.1 Rencana Kerja Jangka Menengah (RKJM 2025–2028)', ly, 'landscape');
    const t51 = runAutoTable('landscape', {
      startY: ly,
      head: [
        [
          'No',
          'Identifikasi',
          'Akar Masalah',
          'Kegiatan Benahi',
          'Penjelasan Implementasi',
          '2025\nTarget%',
          '2026\nTarget%',
          '2027\nTarget%',
          '2028\nTarget%',
        ],
      ],
      body: orderedRkjm.length
        ? orderedRkjm.map((r, i) => {
            const steps = splitPenjelasanSteps(r.penjelasan);
            const penjelasanStr = steps.length
              ? steps
                  .map((s) => {
                    const stepText = cleanText(s.text);
                    const badgeText = s.budgetBadges.length
                      ? ` [${s.budgetBadges.map((b) => b.label).join(', ')}]`
                      : '';
                    return `${s.num}. ${stepText}${badgeText}`;
                  })
                  .join('\n')
              : fmtCellList(r.penjelasan);
            return [
              String(i + 1),
              fmtCellList(r.identifikasi),
              fmtCellList(r.akar),
              fmtCellList(r.kegiatan),
              penjelasanStr,
              r.y25 ? `${r.p25 || 0}%` : '-',
              r.y26 ? `${r.p26 || 0}%` : '-',
              r.y27 ? `${r.p27 || 0}%` : '-',
              r.y28 ? `${r.p28 || 0}%` : '-',
            ];
          })
        : [[{ content: 'Belum ada data RKJM.', colSpan: 9, styles: { halign: 'center', textColor: TEXT_MUTED } }]],
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 38 },
        2: { cellWidth: 47 },
        3: { cellWidth: 50 },
        4: { cellWidth: 72 },
        5: { cellWidth: 15, halign: 'center' },
        6: { cellWidth: 15, halign: 'center' },
        7: { cellWidth: 15, halign: 'center' },
        8: { cellWidth: 15, halign: 'center' },
      },
      styles: { fontSize: 7.0, cellPadding: 1.5 },
    });

    // =========================================================================
    // BAB VI: RKJP (A4 Landscape)
    // =========================================================================
    addNewPage('landscape', String(currentContentPageNum() + 1));
    const pBab6 = currentContentPageNum();
    ly = drawLandscapeChapterHeading(
      'BAB VI',
      `Rencana Kerja Jangka Pendek (RKJP ${tahun})`,
      `${orderedRkjp.length} Kegiatan Prioritas`
    );
    ly = drawJustifiedParagraph(
      `Rencana Kerja Jangka Pendek (RKJP) Tahun ${tahun} merupakan penajaman prioritas tahunan dari RKJM 2025–2028 ke dalam daftar kegiatan konkret yang siap dilaksanakan selama satu tahun pelajaran. Penyusunan RKJP bertujuan memastikan keterkaitan yang utuh antara indikator prioritas, akar masalah, kegiatan benahi, serta rincian implementasi di tingkat sekolah sebelum dituangkan ke dalam rencana operasional dan penganggaran.`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 1.2;
    ly = drawJustifiedParagraph(
      `Dari total ${stats.rkjp.total} kegiatan prioritas, tercatat ${stats.rkjp.berbiayaCount} kegiatan (${stats.rkjp.berbiayaPct}) berkategori Berbiaya karena memerlukan dukungan pengadaan barang, jasa, atau fasilitas pembelajaran yang akan dipetakan ke kode ARKAS, sedangkan ${stats.rkjp.nonBiayaCount} kegiatan (${stats.rkjp.nonBiayaPct}) berkategori Tidak Berbiaya karena dapat dijalankan melalui penguatan komunitas belajar internal, supervisi, refleksi guru, dan kolaborasi warga sekolah tanpa tambahan anggaran. Rincian pada Tabel 6.1 menjadi acuan langsung bagi penyusunan RKT pada Bab VII.`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 2;
    ly = drawTableCaption(`Tabel 6.1 Rencana Kerja Jangka Pendek (RKJP ${tahun})`, ly, 'landscape');
    const t61 = runAutoTable('landscape', {
      startY: ly,
      head: [['No', 'Identifikasi', 'Akar Masalah', 'Kegiatan Benahi', 'Penjelasan Implementasi', 'Biaya?']],
      body: orderedRkjp.length
        ? orderedRkjp.map((r, i) => [
            String(i + 1),
            fmtCellList(r.identifikasi),
            fmtCellList(r.akar),
            fmtCellList(r.kegiatan),
            fmtCellList(r.penjelasan),
            cleanText(r.biaya),
          ])
        : [[{ content: 'Belum ada data RKJP.', colSpan: 6, styles: { halign: 'center', textColor: TEXT_MUTED } }]],
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        1: { cellWidth: 44 },
        2: { cellWidth: 58 },
        3: { cellWidth: 56 },
        4: { cellWidth: 80 },
        5: { cellWidth: 28, halign: 'center' },
      },
      styles: { fontSize: 7.4, cellPadding: 1.6 },
    });

    // =========================================================================
    // BAB VII: RKT (A4 Landscape — 14 kolom resmi dengan header bertingkat!)
    // =========================================================================
    addNewPage('landscape', String(currentContentPageNum() + 1));
    const pBab7 = currentContentPageNum();
    ly = drawLandscapeChapterHeading(
      'BAB VII',
      `Rencana Kerja Tahunan (RKT ${tahun})`,
      `${orderedRkt.length} Kegiatan Operasional`
    );
    ly = drawJustifiedParagraph(
      `Rencana Kerja Tahunan (RKT) Tahun Anggaran ${tahun} merupakan dokumen operasional resmi berformat 14 kolom yang mengintegrasikan data Rapor Pendidikan (kode, nama indikator, skor, capaian, dan perubahan dari tahun sebelumnya), akar masalah, sumber data pendukung lain${stats.rkt.sumberDataNames.length > 0 ? ` seperti ${formatListId(stats.rkt.sumberDataNames)}` : ''}, kegiatan benahi, penjelasan implementasi, kebutuhan biaya, hingga pemetaan Standar Nasional Pendidikan (SNP) dan kode kegiatan ARKAS.`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 1.2;
    ly = drawJustifiedParagraph(
      `Secara keseluruhan, RKT ${tahun} memuat ${stats.rkt.total} kegiatan operasional yang terdiri atas ${stats.rkt.berbiayaCount} kegiatan berbiaya (${stats.rkt.berbiayaPct}) yang dipetakan ke dalam ${stats.rkt.uniqueArkasCodes} kode kegiatan ARKAS dan ${stats.rkt.nonBiayaCount} kegiatan Non-ARKAS (${stats.rkt.nonBiayaPct}) yang dilaksanakan secara mandiri tanpa biaya.${stats.rkt.snpCoverageCount > 0 ? ` Seluruh kegiatan tersebut mencakup ${stats.rkt.snpCoverageCount} Standar Nasional Pendidikan, yakni ${formatListId(stats.rkt.snpCoverageNames)}.` : ''} Seluruh kegiatan berbiaya pada Tabel 7.1 selanjutnya dirinci menjadi rencana belanja anggaran pada Bab VIII (ARKAS/BOSP).`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.5,
      3.8,
      7
    );
    ly += 2;
    ly = drawTableCaption(`Tabel 7.1 Rencana Kerja Tahunan (RKT ${tahun})`, ly, 'landscape');
    const rktHead: RowInput[] = [
      [
        { content: 'No', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        {
          content: 'Identifikasi (Prioritas Perbaikan Layanan)',
          colSpan: 5,
          styles: { halign: 'center', valign: 'middle' },
        },
        { content: 'Akar Masalah', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Sumber Data Lain', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Kegiatan Benahi', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Penjelasan Implementasi', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Biaya?', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Nama SNP', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Kode ARKAS', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Kegiatan ARKAS / Non ARKAS', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
      ],
      [
        { content: 'Kode', styles: { fillColor: SUBHEADER_BG, halign: 'center' } },
        { content: 'Nama Indikator', styles: { fillColor: SUBHEADER_BG, halign: 'center' } },
        { content: `Skor ${tahun}`, styles: { fillColor: SUBHEADER_BG, halign: 'center' } },
        { content: 'Capaian', styles: { fillColor: SUBHEADER_BG, halign: 'center' } },
        { content: 'Perubahan', styles: { fillColor: SUBHEADER_BG, halign: 'center' } },
      ],
    ];
    const t71 = runAutoTable('landscape', {
      startY: ly,
      head: rktHead,
      body: orderedRkt.length
        ? orderedRkt.map((r, i) => [
            String(i + 1),
            cleanText(r.kodeIndikator),
            fmtHierarchyCell(r.namaIndikator || r.identifikasi),
            cleanText(r.skorCapaian),
            cleanText(r.capaian),
            cleanText(r.perubahanSkor),
            fmtHierarchyCell(r.akar),
            cleanText(r.sumberData),
            fmtCellList(r.kegiatan),
            fmtCellList(r.penjelasan),
            cleanText(r.biaya),
            cleanText(r.namaSnp),
            cleanText(r.kodeArkas),
            cleanText(r.kegiatanArkas || (r.biaya === 'Tidak' ? 'Non ARKAS' : '-')),
          ])
        : [[{ content: 'Belum ada data RKT.', colSpan: 14, styles: { halign: 'center', textColor: TEXT_MUTED } }]],
      columnStyles: {
        0: { cellWidth: 6.5, halign: 'center' },
        1: { cellWidth: 9.5, halign: 'center' },
        2: { cellWidth: 51 },
        3: { cellWidth: 11.5, halign: 'center' },
        4: { cellWidth: 12, halign: 'center' },
        5: { cellWidth: 12.5, halign: 'center' },
        6: { cellWidth: 30.5 },
        7: { cellWidth: 15.5, halign: 'center' },
        8: { cellWidth: 33 },
        9: { cellWidth: 36 },
        10: { cellWidth: 10.5, halign: 'center' },
        11: { cellWidth: 14, halign: 'center' },
        12: { cellWidth: 14.5, halign: 'center' },
        13: { cellWidth: 20 },
      },
      styles: { fontSize: 6.1, cellPadding: 1.2 },
    });

    // =========================================================================
    // BAB VIII: ANALISIS ANGGARAN ARKAS (A4 Portrait)
    // =========================================================================
    onProgress?.('Menyusun Analisis & Rincian ARKAS...');
    addNewPage('portrait', String(currentContentPageNum() + 1));
    const pBab8 = currentContentPageNum();
    y = drawPortraitChapterHeading('BAB VIII', 'Rancangan Anggaran Kegiatan Sekolah (ARKAS)');
    y = drawSubHeading('8.1 Analisis Deskriptif Alokasi Anggaran BOSP', y);

    if (stats.arkas.totalRows > 0) {
      const paguSentence =
        stats.arkas.paguTotal > 0
          ? ` Dibandingkan dengan pagu indikatif BOSP sebesar ${formatRupiah(stats.arkas.paguTotal)}, tingkat perencanaan serapan berada pada ${stats.arkas.serapanPct}${stats.arkas.selisihPagu >= 0 ? ` dengan sisa ruang anggaran sebesar ${formatRupiah(stats.arkas.selisihPagu)}.` : ` dengan selisih melampaui pagu sebesar ${formatRupiah(Math.abs(stats.arkas.selisihPagu))} yang perlu disesuaikan kembali.`}`
          : ' Seluruh belanja disusun berdasarkan keterkaitan langsung dengan kegiatan berbiaya pada RKT serta mengacu pada kode rekening dan referensi barang/jasa yang berlaku.';
      y = drawJustifiedParagraph(
        `Total rancangan anggaran kegiatan sekolah yang terhimpun dalam ARKAS Tahun Anggaran ${tahun} pada ${schoolName} mencapai ${formatRupiah(totalArkas)} yang tersebar dalam ${stats.arkas.totalRows} baris rincian belanja.${paguSentence}`,
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8
      );
      y += 2;
      y = drawJustifiedParagraph(
        `Dilihat dari struktur jenis belanjanya, alokasi terbesar berada pada ${stats.arkas.dominantJenis}. Secara rinci, Belanja Jasa menyerap ${formatRupiah(stats.arkas.byJenis[0].total)} (${stats.arkas.byJenis[0].pctStr}), Belanja Modal sebesar ${formatRupiah(stats.arkas.byJenis[1].total)} (${stats.arkas.byJenis[1].pctStr}), serta Belanja Pegawai sebesar ${formatRupiah(stats.arkas.byJenis[2].total)} (${stats.arkas.byJenis[2].pctStr}).${topStandarNames.length > 0 ? ` Sementara itu, berdasarkan pengelompokan Standar Nasional Pendidikan (SNP), proporsi alokasi anggaran terbesar diarahkan pada ${formatListId(topStandarNames)}.` : ''}`,
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8
      );
    } else {
      y = drawJustifiedParagraph(
        'Belum terdapat rincian anggaran pada modul ARKAS. Setelah kegiatan berbiaya dimasukkan ke ARKAS, analisis proporsi anggaran dan tabel rekapitulasi akan tampil secara otomatis.',
        PORTRAIT.left,
        y,
        CONTENT_W_PORTRAIT,
        10,
        4.8,
        8,
        true
      );
    }

    y += 4;
    y = drawSubHeading('8.2 Rekapitulasi Jenis Belanja, Sumber Dana, dan SNP', y);
    y = drawTableCaption('Tabel 8.1 Rekapitulasi Belanja Berdasarkan Jenis Belanja', y, 'portrait');
    const t81 = runAutoTable('portrait', {
      startY: y,
      head: [['Jenis Belanja', 'Jumlah Baris', 'Total Anggaran', 'Proporsi Anggaran']],
      body: stats.arkas.byJenis.map((j) => [
        j.jenis,
        String(j.count),
        formatRupiah(j.total),
        j.pctStr,
      ]),
      foot: [['Total Keseluruhan', String(stats.arkas.totalRows), formatRupiah(totalArkas), '100,0%']],
      showFoot: 'lastPage',
      columnStyles: {
        0: { cellWidth: 48 },
        1: { cellWidth: 26, halign: 'center' },
        2: { cellWidth: 46, halign: 'right' },
        3: { cellWidth: 40, halign: 'right' },
      },
      styles: { fontSize: 8.2, cellPadding: 2 },
    });

    y = t81.finalY + 6;
    if (y > PORTRAIT.h - PORTRAIT.bottom - 28) {
      addNewPage('portrait', String(currentContentPageNum() + 1));
      y = PORTRAIT.top + 2;
    }
    y = drawTableCaption('Tabel 8.2 Rekapitulasi Alokasi Berdasarkan SNP dan Sumber Dana', y, 'portrait');
    const t82Rows: CellInput[][] = [];
    for (const s of stats.arkas.byStandar) {
      t82Rows.push([`SNP: ${s.singkat}`, formatRupiah(s.total), s.pctStr]);
    }
    for (const sd of stats.arkas.bySumberDana) {
      t82Rows.push([`Sumber Dana: ${sd.sumber}`, formatRupiah(sd.total), sd.pctStr]);
    }
    const t82 = runAutoTable('portrait', {
      startY: y,
      head: [['Kelompok SNP / Sumber Dana', 'Total Anggaran', 'Proporsi']],
      body: t82Rows.length
        ? t82Rows
        : [[{ content: 'Belum ada data alokasi anggaran.', colSpan: 3, styles: { halign: 'center', textColor: TEXT_MUTED } }]],
      columnStyles: {
        0: { cellWidth: 92 },
        1: { cellWidth: 44, halign: 'right' },
        2: { cellWidth: 24, halign: 'right' },
      },
      styles: { fontSize: 8.0, cellPadding: 1.8 },
    });

    // =========================================================================
    // BAB VIII (Lanjutan): TABEL 8.3 RINCIAN ARKAS (A4 Landscape)
    // =========================================================================
    addNewPage('landscape', String(currentContentPageNum() + 1));
    const pBab8Table = currentContentPageNum();
    ly = drawLandscapeChapterHeading(
      'BAB VIII (Lanjutan) • Subbab 8.3',
      'Rincian Anggaran Kegiatan Sekolah (ARKAS)',
      `${arkas.length} Baris Belanja • ${formatRupiah(totalArkas)}`
    );
    ly = drawJustifiedParagraph(
      `Tabel 8.3 berikut memuat rincian lengkap anggaran belanja kegiatan sekolah Tahun Anggaran ${tahun} beserta keterkaitannya dengan kegiatan benahi, padanan kode ARKAS, volume, satuan, dan total biaya.`,
      LANDSCAPE.left,
      ly,
      CONTENT_W_LANDSCAPE,
      8.8,
      4.0,
      0
    );
    ly += 2;
    ly = drawTableCaption('Tabel 8.3 Rincian Anggaran ARKAS (BOSP)', ly, 'landscape');
    const t83 = runAutoTable('landscape', {
      startY: ly,
      head: [
        [
          'No',
          'Kegiatan Benahi',
          'Penjelasan Implementasi',
          'Kegiatan ARKAS',
          'Uraian Kegiatan ARKAS',
          'Bulan',
          'Jumlah',
          'Satuan',
          'Harga Satuan',
          'Total',
        ],
      ],
      body: arkas.length
        ? arkas.map((a, idx) => {
            const rowTotal = (Number(a.volume) || 0) * (Number(a.harga) || 0);
            const padananArkas = [a.kodeArkas, a.kegiatanArkas].filter(Boolean).join(' — ') || '-';
            return [
              String(idx + 1),
              fmtCellList(stripBiayaTag(a.kegiatan || '')),
              fmtCellList(a.penjelasan),
              padananArkas,
              fmtCellList(a.uraian),
              cleanText(a.bulan),
              String(Number(a.volume) || 0),
              cleanText(a.satuan),
              formatRupiah(Number(a.harga) || 0),
              formatRupiah(rowTotal),
            ];
          })
        : [[{ content: 'Belum ada data ARKAS.', colSpan: 10, styles: { halign: 'center', textColor: TEXT_MUTED } }]],
      foot: [
        [
          { content: 'Total Anggaran BOSP', colSpan: 9, styles: { halign: 'right' } },
          { content: formatRupiah(totalArkas), styles: { halign: 'right', textColor: BRAND_RGB } },
        ],
      ],
      showFoot: 'lastPage',
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 39 },
        2: { cellWidth: 46 },
        3: { cellWidth: 39 },
        4: { cellWidth: 48 },
        5: { cellWidth: 20, halign: 'center' },
        6: { cellWidth: 14, halign: 'center' },
        7: { cellWidth: 16, halign: 'center' },
        8: { cellWidth: 22, halign: 'right' },
        9: { cellWidth: 23, halign: 'right', fontStyle: 'bold' },
      },
      styles: { fontSize: 6.9, cellPadding: 1.4 },
    });

    // =========================================================================
    // BAB IX: PENUTUP & LEMBAR PENGESAHAN
    // =========================================================================
    onProgress?.('Menyusun Penutup & Daftar Isi...');
    addNewPage('portrait', String(currentContentPageNum() + 1));
    const pBab9 = currentContentPageNum();
    y = drawPortraitChapterHeading('BAB IX', 'Penutup dan Lembar Pengesahan');

    y = drawSubHeading('9.1 Kesimpulan', y);
    y = drawJustifiedParagraph(
      `Dokumen Laporan Perencanaan Berbasis Data (PBD) ${schoolName} Tahun Anggaran ${tahun} telah disusun secara utuh dan terpadu berdasarkan hasil Rapor Pendidikan serta refleksi bersama warga sekolah. Dari ${stats.indicators.total} indikator prioritas dengan rata-rata skor ${stats.indicators.avgStr}, sekolah telah menetapkan ${stats.benahi.total} program benahi yang diturunkan secara konsisten ke dalam RKJM 2025–2028 (${stats.rkjm.total} program), RKJP ${tahun} (${stats.rkjp.total} kegiatan), dan RKT ${tahun} (${stats.rkt.total} kegiatan). Seluruh kegiatan berbiaya telah diintegrasikan dalam rancangan anggaran ARKAS sebesar ${formatRupiah(totalArkas)} sehingga setiap rupiah dana pendidikan diarahkan secara terukur untuk menjawab akar masalah mutu.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );
    y += 4;

    y = drawSubHeading('9.2 Saran dan Rekomendasi Tindak Lanjut', y);
    y = drawJustifiedParagraph(
      `Agar dokumen ini tidak berhenti sebagai arsip administratif, seluruh unsur pimpinan dan pendidik di ${schoolName} diharapkan melaksanakan program yang telah ditetapkan secara disiplin, melakukan pemantauan capaian secara berkala setiap triwulan melalui rapat evaluasi dewan guru, serta mendokumentasikan bukti nyata perubahan pembelajaran. Selain itu, dukungan berkelanjutan dari Komite Sekolah, orang tua peserta didik, dan pembinaan dari ${instansi} Kabupaten ${kabName} sangat diperlukan agar sinergi peningkatan mutu pendidikan berjalan optimal dan akuntabel.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );
    y += 4;

    y = drawSubHeading('9.3 Lembar Pengesahan', y);
    y = drawJustifiedParagraph(
      `Demikian Dokumen Laporan Perencanaan Berbasis Data (PBD) ${schoolName} Tahun Anggaran ${tahun} ini disahkan untuk digunakan sebagaimana mestinya sebagai acuan resmi pelaksanaan program kerja dan pengelolaan anggaran sekolah.`,
      PORTRAIT.left,
      y,
      CONTENT_W_PORTRAIT,
      10,
      4.9,
      8
    );

    // Signatures row 1: Komite & Kepala Sekolah
    y += 12;
    const leftSigX = PORTRAIT.left + 38;
    const rightSigX = PORTRAIT.w - PORTRAIT.right - 38;

    doc.setFont('times', 'normal');
    doc.setFontSize(10.2);
    doc.setTextColor(...TEXT_BODY);
    doc.text('Mengetahui,', leftSigX, y, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.text('Ketua Komite Sekolah', leftSigX, y + 5, { align: 'center' });
    doc.text(school.komite || '____________________________', leftSigX, y + 27, { align: 'center' });

    doc.setFont('times', 'normal');
    doc.text(`${school.kab ? `${school.kab}, ` : ''}${tglCetak}`, rightSigX, y, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.text('Kepala Sekolah', rightSigX, y + 5, { align: 'center' });
    doc.text(school.kepsek || '____________________________', rightSigX, y + 27, { align: 'center' });
    if (school.nipKepsek) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(9.2);
      doc.text(`NIP ${school.nipKepsek}`, rightSigX, y + 32.5, { align: 'center' });
    }

    // Signature row 2: Pengawas Sekolah
    y += 45;
    const midX = PORTRAIT.w / 2;
    doc.setFont('times', 'normal');
    doc.setFontSize(10.2);
    doc.text('Menyetujui,', midX, y, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.text(
      `Pengawas Sekolah${kecName !== '-' ? ` Kecamatan ${kecName}` : ''}`,
      midX,
      y + 10,
      { align: 'center' }
    );
    doc.setFont('times', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Kabupaten ${kabName}`, midX, y + 14.8, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(...TEXT_DARK);
    const pengawasName = school.pengawas?.trim() || '______________________________';
    doc.text(pengawasName, midX, y + 36, { align: 'center' });
    doc.setFont('courier', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...TEXT_BODY);
    doc.text(
      `NIP ${school.nipPengawas?.trim() || '___________________________'}`,
      midX,
      y + 41.5,
      { align: 'center' }
    );

    // =========================================================================
    // BACK-FILL EXACT PAGE NUMBERS ON DAFTAR ISI, DAFTAR TABEL, DAFTAR GAMBAR
    // =========================================================================
    // 1. Daftar Isi (Page ii)
    doc.setPage(tocPhysicalPage);
    let ty = PORTRAIT.top + 4;
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...TEXT_DARK);
    doc.text('DAFTAR ISI', PORTRAIT.w / 2, ty, { align: 'center' });
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.5);
    doc.line(PORTRAIT.left, ty + 3, PORTRAIT.w - PORTRAIT.right, ty + 3);
    ty += 11;

    const tocEntries: Array<{ label: string; page: string; level: 0 | 1 }> = [
      { label: 'HALAMAN SAMPUL', page: 'i', level: 0 },
      { label: 'KATA PENGANTAR', page: 'ii', level: 0 },
      { label: 'DAFTAR ISI', page: 'iii', level: 0 },
      { label: 'DAFTAR TABEL', page: 'iv', level: 0 },
      { label: 'DAFTAR GAMBAR', page: 'v', level: 0 },
      { label: 'BAB I  PENDAHULUAN', page: String(pBab1), level: 0 },
      { label: '1.1 Latar Belakang', page: String(pBab1), level: 1 },
      { label: '1.2 Dasar Hukum', page: String(pBab1), level: 1 },
      { label: '1.3 Tujuan Penyusunan', page: String(pBab1), level: 1 },
      { label: '1.4 Ruang Lingkup dan Sistematika Laporan', page: String(pBab1), level: 1 },
      { label: 'BAB II  PROFIL DAN GAMBARAN UMUM SATUAN PENDIDIKAN', page: String(pBab2), level: 0 },
      { label: '2.1 Gambaran Umum Satuan Pendidikan', page: String(pBab2), level: 1 },
      { label: '2.2 Identitas Lengkap Satuan Pendidikan', page: String(pBab2), level: 1 },
      { label: '2.3 Ringkasan Eksekutif Perencanaan Berbasis Data', page: String(pBab2), level: 1 },
      { label: 'BAB III  ANALISIS CAPAIAN RAPOR PENDIDIKAN', page: String(pBab3), level: 0 },
      { label: '3.1 Deskripsi Umum Capaian Indikator Prioritas', page: String(pBab3), level: 1 },
      { label: '3.2 Analisis Kekuatan, Area Prioritas, dan Akar Masalah', page: String(pBab3), level: 1 },
      { label: '3.3 Visualisasi Capaian Indikator Prioritas', page: String(pBab3), level: 1 },
      { label: '3.4 Profil Keseimbangan Capaian (Grafik Jaring Laba-Laba)', page: String(pBab3Radar), level: 1 },
      { label: '3.5 Rincian Tabel Indikator dan Akar Masalah', page: String(t31.startPage), level: 1 },
      { label: 'BAB IV  REKOMENDASI PROGRAM BENAHI', page: String(pBab4), level: 0 },
      { label: 'BAB V  RENCANA KERJA JANGKA MENENGAH (RKJM 2025–2028)', page: String(pBab5), level: 0 },
      { label: `BAB VI  RENCANA KERJA JANGKA PENDEK (RKJP ${tahun})`, page: String(pBab6), level: 0 },
      { label: `BAB VII  RENCANA KERJA TAHUNAN (RKT ${tahun})`, page: String(pBab7), level: 0 },
      { label: 'BAB VIII  RANCANGAN ANGGARAN KEGIATAN SEKOLAH (ARKAS)', page: String(pBab8), level: 0 },
      { label: '8.1 Analisis Deskriptif Alokasi Anggaran BOSP', page: String(pBab8), level: 1 },
      { label: '8.2 Rekapitulasi Jenis Belanja, Sumber Dana, dan SNP', page: String(pBab8), level: 1 },
      { label: '8.3 Rincian Anggaran Kegiatan Sekolah (ARKAS)', page: String(pBab8Table), level: 1 },
      { label: 'BAB IX  PENUTUP DAN LEMBAR PENGESAHAN', page: String(pBab9), level: 0 },
      { label: '9.1 Kesimpulan', page: String(pBab9), level: 1 },
      { label: '9.2 Saran dan Rekomendasi Tindak Lanjut', page: String(pBab9), level: 1 },
      { label: '9.3 Lembar Pengesahan', page: String(pBab9), level: 1 },
    ];

    for (const entry of tocEntries) {
      if (entry.level === 0) ty += 1.4;
      drawDottedLeaderRow(entry.label, entry.page, ty, entry.level === 0, entry.level === 1 ? 6 : 0, 9.6);
      ty += entry.level === 0 ? 5.6 : 5.1;
    }

    // 2. Daftar Tabel (Page iii)
    doc.setPage(listTablesPhysicalPage);
    ty = PORTRAIT.top + 4;
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...TEXT_DARK);
    doc.text('DAFTAR TABEL', PORTRAIT.w / 2, ty, { align: 'center' });
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.5);
    doc.line(PORTRAIT.left, ty + 3, PORTRAIT.w - PORTRAIT.right, ty + 3);
    ty += 13;

    const listTables: Array<[string, string]> = [
      ['Tabel 2.1 Identitas Lengkap Satuan Pendidikan', formatTablePageRange(t21.startPage, t21.endPage)],
      ['Tabel 2.2 Ringkasan Capaian dan Perencanaan Berbasis Data', formatTablePageRange(t22.startPage, t22.endPage)],
      ['Tabel 3.1 Rincian Indikator Rapor Pendidikan dan Akar Masalah', formatTablePageRange(t31.startPage, t31.endPage)],
      ['Tabel 4.1 Rekomendasi Program Benahi', formatTablePageRange(t41.startPage, t41.endPage)],
      ['Tabel 5.1 Rencana Kerja Jangka Menengah (RKJM 2025–2028)', formatTablePageRange(t51.startPage, t51.endPage)],
      [`Tabel 6.1 Rencana Kerja Jangka Pendek (RKJP ${tahun})`, formatTablePageRange(t61.startPage, t61.endPage)],
      [`Tabel 7.1 Rencana Kerja Tahunan (RKT ${tahun})`, formatTablePageRange(t71.startPage, t71.endPage)],
      ['Tabel 8.1 Rekapitulasi Belanja Berdasarkan Jenis Belanja', formatTablePageRange(t81.startPage, t81.endPage)],
      ['Tabel 8.2 Rekapitulasi Alokasi Berdasarkan SNP dan Sumber Dana', formatTablePageRange(t82.startPage, t82.endPage)],
      ['Tabel 8.3 Rincian Anggaran ARKAS (BOSP)', formatTablePageRange(t83.startPage, t83.endPage)],
    ];
    for (const [caption, pg] of listTables) {
      drawDottedLeaderRow(caption, pg, ty, false, 0, 10.2);
      ty += 7.5;
    }

    // 3. Daftar Gambar (Page iv)
    doc.setPage(listFiguresPhysicalPage);
    ty = PORTRAIT.top + 4;
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...TEXT_DARK);
    doc.text('DAFTAR GAMBAR', PORTRAIT.w / 2, ty, { align: 'center' });
    doc.setDrawColor(...TEXT_DARK);
    doc.setLineWidth(0.5);
    doc.line(PORTRAIT.left, ty + 3, PORTRAIT.w - PORTRAIT.right, ty + 3);
    ty += 13;

    const listFigures: Array<[string, string]> = [
      ['Gambar 3.1 Grafik Perbandingan Skor Indikator Prioritas', String(pFig31)],
      ['Gambar 3.2 Grafik Jaring Laba-Laba (Radar) Keseimbangan Capaian Indikator', String(pFig32)],
    ];
    for (const [caption, pg] of listFigures) {
      drawDottedLeaderRow(caption, pg, ty, false, 0, 10.2);
      ty += 7.5;
    }

    // =========================================================================
    // DRAW CRISP VECTOR FOOTER ON EVERY NON-COVER PAGE
    // =========================================================================
    const totalPhysicalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPhysicalPages; p++) {
      const meta = pageMeta[p - 1];
      if (!meta || !meta.label) continue; // Cover has no footer/page number
      doc.setPage(p);
      const spec = meta.orientation === 'landscape' ? LANDSCAPE : PORTRAIT;
      const lineY = meta.orientation === 'landscape' ? spec.h - 7.5 : spec.h - 14;
      const textY = lineY + 3.6;

      doc.setDrawColor(...BORDER_COLOR);
      doc.setLineWidth(0.25);
      doc.line(spec.left, lineY, spec.w - spec.right, lineY);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(`Dokumen Laporan PBD • ${schoolName}`, spec.left, textY);
      doc.setFont('courier', 'normal');
      doc.text(`Halaman ${meta.label}`, spec.w - spec.right, textY, { align: 'right' });
    }

    const safeFile = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
    doc.save(safeFile);

    return { ok: true, pageCount: totalPhysicalPages };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err || 'Gagal membuat dokumen PDF.');
    return { ok: false, pageCount: 0, error: message };
  }
}
