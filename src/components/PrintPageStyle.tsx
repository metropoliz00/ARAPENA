interface PrintPageStyleProps {
  schoolName: string;
}

function escapeCssContent(text: string): string {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

/**
 * Menyuntikkan aturan CSS Paged Media (@page) dinamis agar setiap halaman cetak
 * (baik Portrait maupun Landscape) memiliki footer identitas & nomor halaman otomatis.
 */
export function PrintPageStyle({ schoolName }: PrintPageStyleProps) {
  const safeSchool = escapeCssContent(schoolName || 'Satuan Pendidikan');
  const footerLeft = `ARAPENA | Analisis Rapor Pendidikan ${safeSchool}`;

  const css = `
@media print {
  @page {
    size: A4 portrait;
    margin: 14mm 12mm 18mm 12mm;
    @bottom-left {
      content: "${footerLeft}";
      font-family: "Plus Jakarta Sans", system-ui, sans-serif;
      font-size: 7.5pt;
      color: #475569;
      border-top: 0.6pt solid #cbd5e1;
      padding-top: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: top;
      text-align: left;
    }
    @bottom-right {
      content: "Halaman " counter(page) " dari " counter(pages);
      font-family: "JetBrains Mono", "Plus Jakarta Sans", ui-monospace, monospace;
      font-size: 7.5pt;
      color: #475569;
      border-top: 0.6pt solid #cbd5e1;
      padding-top: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: top;
      text-align: right;
      white-space: nowrap;
    }
  }

  @page portrait-page {
    size: A4 portrait;
    margin: 14mm 12mm 18mm 12mm;
    @bottom-left {
      content: "${footerLeft}";
      font-family: "Plus Jakarta Sans", system-ui, sans-serif;
      font-size: 7.5pt;
      color: #475569;
      border-top: 0.6pt solid #cbd5e1;
      padding-top: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: top;
      text-align: left;
    }
    @bottom-right {
      content: "Halaman " counter(page) " dari " counter(pages);
      font-family: "JetBrains Mono", "Plus Jakarta Sans", ui-monospace, monospace;
      font-size: 7.5pt;
      color: #475569;
      border-top: 0.6pt solid #cbd5e1;
      padding-top: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: top;
      text-align: right;
      white-space: nowrap;
    }
  }

  @page landscape-page {
    size: A4 landscape;
    margin: 12mm 12mm 18mm 12mm;
    @bottom-left {
      content: "${footerLeft}";
      font-family: "Plus Jakarta Sans", system-ui, sans-serif;
      font-size: 7.5pt;
      color: #475569;
      border-top: 0.6pt solid #cbd5e1;
      padding-top: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: top;
      text-align: left;
    }
    @bottom-right {
      content: "Halaman " counter(page) " dari " counter(pages);
      font-family: "JetBrains Mono", "Plus Jakarta Sans", ui-monospace, monospace;
      font-size: 7.5pt;
      color: #475569;
      border-top: 0.6pt solid #cbd5e1;
      padding-top: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: top;
      text-align: right;
      white-space: nowrap;
    }
  }
}
`;

  return <style media="print">{css}</style>;
}
