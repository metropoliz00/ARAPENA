import { useEffect, useRef, useState, type ReactNode } from 'react';

export const A4_PORTRAIT_PX = { width: 794, minHeight: 1123 };
export const A4_LANDSCAPE_PX = { width: 1123, minHeight: 794 };

interface ScaledPrintPageProps {
  orientation: 'portrait' | 'landscape';
  isFirst?: boolean;
  isCover?: boolean;
  hideFooter?: boolean;
  label: string;
  pageLabel: string;
  schoolName: string;
  availableWidth: number;
  zoomMode: 'fit' | number;
  children: ReactNode;
}

/**
 * Menampilkan satu halaman A4 sesuai proporsi dan margin cetak asli (@page),
 * diskalakan otomatis di layar agar bentuk utuhnya mudah dilihat tanpa memotong teks,
 * namun sepenuhnya kembali ke ukuran cetak asli saat window.print().
 */
export function ScaledPrintPage({
  orientation,
  isFirst = false,
  isCover = false,
  hideFooter = false,
  label,
  pageLabel,
  schoolName,
  availableWidth,
  zoomMode,
  children,
}: ScaledPrintPageProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dims = orientation === 'portrait' ? A4_PORTRAIT_PX : A4_LANDSCAPE_PX;
  const [contentHeight, setContentHeight] = useState(dims.minHeight);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const updateHeight = () => {
      const next = Math.max(dims.minHeight, el.scrollHeight);
      setContentHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [dims.minHeight]);

  const fitScale =
    availableWidth > 0 ? Math.min(1, Math.max(0.24, availableWidth / dims.width)) : 0.72;
  const scale = zoomMode === 'fit' ? fitScale : zoomMode;

  const scaledWidth = Math.round(dims.width * scale);
  const scaledHeight = Math.round(contentHeight * scale);
  const printPageClass = isCover
    ? 'print-cover-page'
    : orientation === 'landscape'
      ? isFirst
        ? 'print-landscape-first'
        : 'print-landscape'
      : isFirst
        ? 'print-portrait-first'
        : 'print-portrait';

  const padClass =
    orientation === 'portrait'
      ? 'p-[25mm]'
      : 'pt-[25mm] px-[10mm] pb-[10mm]';

  const footerPosClass =
    orientation === 'portrait'
      ? 'left-[25mm] right-[25mm] bottom-[10mm]'
      : 'left-[10mm] right-[10mm] bottom-[2.5mm]';

  const shouldShowFooter = !isCover && !hideFooter;

  return (
    <section className="print-sheet-wrapper flex flex-col items-center">
      {/* Label halaman di atas kertas (disembunyikan saat cetak) */}
      <div
        className="no-print flex items-center justify-between gap-2 mb-1.5 text-[11px] text-slate-500"
        style={{ width: `${scaledWidth}px`, maxWidth: '100%' }}
      >
        <span className="font-medium text-slate-600 truncate">{label}</span>
        <span className="font-mono tabular-nums shrink-0 text-slate-500">
          {orientation === 'portrait' ? 'A4 Portrait' : 'A4 Landscape'}
          {pageLabel ? ` · Hal. ${pageLabel}` : ''} · {Math.round(scale * 100)}%
        </span>
      </div>

      {/* Wadah reservasi ukuran hasil skala agar nol celah kosong */}
      <div
        className="print-sheet-stage relative shrink-0"
        style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
      >
        {/* Kertas A4 ukuran asli yang diskalakan */}
        <div
          ref={sheetRef}
          data-print-sheet="true"
          data-orientation={orientation}
          data-page-label={pageLabel}
          className={`print-sheet-paper ${printPageClass} bg-white text-slate-900 shadow-md ring-1 ring-slate-300/80 flex flex-col relative ${padClass}`}
          style={{
            width: `${dims.width}px`,
            minHeight: `${dims.minHeight}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <div className="print-sheet-body flex-1 flex flex-col">{children}</div>

          {/* Footer pratinjau agar identik dengan margin @page saat cetak / ekspor PDF */}
          {shouldShowFooter && (
            <div
              data-pdf-footer="true"
              className={`no-print absolute ${footerPosClass} pt-1.5 border-t border-slate-300 flex items-center justify-between gap-4 text-[10px] text-slate-500`}
            >
              <span className="truncate">
                Dokumen Laporan PBD · {schoolName || 'Satuan Pendidikan'}
              </span>
              <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                Halaman {pageLabel}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
