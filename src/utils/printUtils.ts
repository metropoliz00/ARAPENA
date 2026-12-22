/**
 * Sanitize a string segment so it is safe to use inside a downloaded PDF/document filename.
 */
function sanitizeFilenamePart(raw: string | undefined, fallback: string): string {
  const cleaned = String(raw || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '');
  return cleaned || fallback;
}

/**
 * Build standard PBD document filename: PBD_NPSN_Nama Sekolah_Tahun
 */
export function buildPbdDocumentFilename(
  npsn?: string,
  schoolName?: string,
  tahun?: string
): string {
  const safeNpsn = sanitizeFilenamePart(npsn, 'NPSN');
  const safeName = sanitizeFilenamePart(schoolName, 'Sekolah');
  const safeTahun = sanitizeFilenamePart(tahun, '2026');
  return `PBD_${safeNpsn}_${safeName}_${safeTahun}`;
}

/**
 * Trigger print/Save-as-PDF with a custom document filename via document.title.
 * Native print preserves mixed Portrait/Landscape @page rules, exact margins,
 * and repeating table column headers across page breaks.
 */
export function printWithDocumentName(filename: string): void {
  const previousTitle = document.title;
  let restored = false;
  let timerId: number | null = null;

  const restoreTitle = () => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    window.removeEventListener('afterprint', restoreTitle);
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  };

  document.title = filename;
  window.addEventListener('afterprint', restoreTitle);
  // Fallback in case a browser environment never fires afterprint
  timerId = window.setTimeout(restoreTitle, 30000);

  window.print();
}
