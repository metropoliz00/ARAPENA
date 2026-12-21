const DEFAULT_FAVICON = '/assets/aistudio/image_fcb86d55.png';

/**
 * Memperbarui favicon tab browser secara dinamis agar sesuai dengan logo sidebar
 * satuan pendidikan atau instansi yang sedang aktif.
 */
export function updateWebFavicon(logoUrl?: string): void {
  if (typeof document === 'undefined') return;

  const targetUrl = (logoUrl && logoUrl.trim()) || DEFAULT_FAVICON;

  // Hapus semua link icon yang sudah ada agar browser me-refresh favicon seketika
  const existingIcons = document.querySelectorAll<HTMLLinkElement>(
    "link[rel*='icon'], link[rel='apple-touch-icon']"
  );
  existingIcons.forEach((el) => el.remove());

  // Buat link favicon utama
  const iconLink = document.createElement('link');
  iconLink.rel = 'icon';
  if (targetUrl.startsWith('data:image/svg') || targetUrl.endsWith('.svg')) {
    iconLink.type = 'image/svg+xml';
  } else {
    iconLink.type = 'image/png';
  }
  iconLink.href = targetUrl;
  document.head.appendChild(iconLink);

  // Shortcut icon untuk kompatibilitas desktop / browser lawas
  const shortcutLink = document.createElement('link');
  shortcutLink.rel = 'shortcut icon';
  shortcutLink.href = targetUrl;
  document.head.appendChild(shortcutLink);

  // Apple touch icon untuk tampilan mobile & tab shortcut
  const appleTouchLink = document.createElement('link');
  appleTouchLink.rel = 'apple-touch-icon';
  appleTouchLink.href = targetUrl;
  document.head.appendChild(appleTouchLink);
}
