import type {
  AppState,
  BospConfig,
  KamusArkasItem,
  KamusBarangItem,
  KamusIndikatorItem,
  PageId,
  StandarNasionalInfo,
  SumberDanaArkas,
} from '../types/arapena';

export const STANDAR_NASIONAL_LIST: StandarNasionalInfo[] = [
  {
    kode: '01',
    singkat: 'SKL',
    nama: 'Pengembangan Standar Kompetensi Lulusan',
    deskripsi: 'Penguatan capaian kompetensi lulusan, literasi, numerasi, dan karakter Profil Pelajar Pancasila.',
  },
  {
    kode: '02',
    singkat: 'Isi',
    nama: 'Pengembangan Standar Isi',
    deskripsi: 'Penyusunan kurikulum satuan pendidikan (KOSP), perangkat ajar, dan pemetaan materi pembelajaran.',
  },
  {
    kode: '03',
    singkat: 'Proses',
    nama: 'Pengembangan Standar Proses',
    deskripsi: 'Pelaksanaan pembelajaran aktif, literasi-numerasi, projek P5, ekstrakurikuler, UKS, dan PPDB.',
  },
  {
    kode: '04',
    singkat: 'PTK',
    nama: 'Pengembangan Pendidik dan Tenaga Kependidikan',
    deskripsi: 'Peningkatan kompetensi guru & kepala sekolah melalui komunitas belajar, KKG/MGMP, IHT, dan workshop.',
  },
  {
    kode: '05',
    singkat: 'Sarpras',
    nama: 'Pengembangan Standar Sarana dan Prasarana Sekolah',
    deskripsi: 'Pengadaan & pemeliharaan buku perpustakaan, media pembelajaran, TIK, meubelair, dan fasilitas sekolah.',
  },
  {
    kode: '06',
    singkat: 'Pengelolaan',
    nama: 'Pengembangan Standar Pengelolaan',
    deskripsi: 'Perencanaan program (RKJM/RKT/RKAS), administrasi kantor (ATK), operasional sekolah, daya & jasa.',
  },
  {
    kode: '07',
    singkat: 'Pembiayaan',
    nama: 'Pengembangan Standar Pembiayaan',
    deskripsi: 'Pengelolaan pelaporan keuangan sekolah, administrasi bank/materai, serta pembayaran honorarium.',
  },
  {
    kode: '08',
    singkat: 'Penilaian',
    nama: 'Pengembangan dan Implementasi Sistem Penilaian',
    deskripsi: 'Penyiapan dan pelaksanaan asesmen diagnostik, formatif, sumatif, TKA, serta analisis hasil belajar.',
  },
];

export const SUMBER_DANA_OPTIONS: SumberDanaArkas[] = [
  'BOSP Reguler',
  'BOSP Kinerja',
  'BOSP Daerah',
  'Lainnya',
];

export const BULAN_12_LIST: string[] = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MAX_TAHUN = Math.max(2035, new Date().getFullYear());
export const TAHUN_OPTIONS: string[] = Array.from(
  { length: MAX_TAHUN - 2025 + 1 },
  (_, i) => String(2025 + i)
);

export const PAGE_META: Record<PageId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan capaian Rapor Pendidikan dan progres Perencanaan Berbasis Data',
  },
  sekolah: {
    title: 'Profil Sekolah',
    subtitle: 'Identitas satuan pendidikan untuk seluruh dokumen laporan PBD dan ARKAS',
  },
  upload: {
    title: 'Upload Rapor',
    subtitle: 'Impor file Excel atau CSV Rapor Pendidikan untuk analisis dan benahi otomatis',
  },
  analisis: {
    title: 'Hasil Analisis',
    subtitle: 'Visualisasi indikator prioritas dan identifikasi akar masalah berbasis data',
  },
  benahi: {
    title: 'Program Benahi',
    subtitle: 'Rekomendasi intervensi perbaikan dari hasil refleksi akar masalah',
  },
  rkjm: {
    title: 'RKJM 2025–2028',
    subtitle: 'Rencana Kerja Jangka Menengah 4 tahunan satuan pendidikan',
  },
  rkjp: {
    title: 'RKJP (Rencana Kerja Jangka Pendek)',
    subtitle: 'Lembar Rencana Kerja Jangka Pendek (RKJP) beserta lembar pengesahan satuan pendidikan',
  },
  rkt: {
    title: 'RKT (Rencana Kerja Tahunan)',
    subtitle: 'Lembar Rencana Kerja Tahunan (RKT) lengkap dengan capaian rapor, SNP, dan kode ARKAS',
  },
  arkas: {
    title: 'Anggaran ARKAS',
    subtitle: 'Rincian anggaran kegiatan sumber dana BOSP Reguler Tahun 2026',
  },
  laporan: {
    title: 'Laporan',
    subtitle: 'Ringkasan eksekutif, detail indikator, benahi, dan rekapitulasi anggaran',
  },
  'laporan-rapor': {
    title: 'Laporan Rapor Pendidikan',
    subtitle: 'Data capaian Rapor Pendidikan lengkap dengan persentase perubahan naik atau turun',
  },
  dokumen: {
    title: 'Dokumen PBD',
    subtitle: 'Dokumen lengkap Perencanaan Berbasis Data siap cetak atau simpan PDF',
  },
  cadangan: {
    title: 'Backup',
    subtitle: 'Unduh dan pulihkan cadangan seluruh data ARAPENA dalam format Excel (.xlsx)',
  },
  'admin-sekolah': {
    title: 'Manajemen Sekolah',
    subtitle: 'Kelola satuan pendidikan binaan, NPSN, akreditasi, dan akses ruang kerja',
  },
  'admin-monitoring': {
    title: 'Monitoring PBD',
    subtitle: 'Pantau progres perencanaan berbasis data seluruh sekolah binaan',
  },
  'admin-arkas': {
    title: 'Referensi Kode ARKAS',
    subtitle: 'Tabel referensi lengkap Kode Baru, SNP Baru, Komponen Baru, dan Uraian Kegiatan Baru',
  },
  'admin-barang': {
    title: 'Kode Barang Modal & Jasa',
    subtitle: 'Daftar referensi kode barang Modal, Jasa, dan rekening belanja',
  },
  'admin-pengaturan': {
    title: 'Pengaturan Sistem',
    subtitle: 'Konfigurasi global tahun anggaran, instansi dinas, dan pengumuman',
  },
};

export const KAMUS_KODE_ARKAS: KamusArkasItem[] = [
  // 01. Standar Kompetensi Lulusan (SKL)
  { kode: '01.02.01', snp: 'SKL', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Pengembangan program budaya baca dan pengayaan literasi untuk meningkatkan kompetensi lulusan' },
  { kode: '01.02.02', snp: 'SKL', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Pelaksanaan program literasi membaca, menulis, dan bercerita di perpustakaan atau sudut baca kelas' },
  { kode: '01.02.03', snp: 'SKL', komponen: 'Pengembangan Kompetensi Lulusan', jenis: 'Jasa', uraian: 'Pengadaan bahan pengayaan capaian kompetensi lulusan (literasi, numerasi, dan karakter)' },
  { kode: '01.03.01', snp: 'SKL', komponen: 'Pengembangan Kompetensi Lulusan', jenis: 'Jasa', uraian: 'Pelaksanaan program bimbingan belajar, pengayaan, dan persiapan asesmen akhir peserta didik' },
  { kode: '01.03.02', snp: 'SKL', komponen: 'Pengembangan Kompetensi Lulusan', jenis: 'Jasa', uraian: 'Pelaksanaan kegiatan pembinaan karakter, Profil Pelajar Pancasila, dan prestasi akademik/non-akademik lulusan' },
  { kode: '01.03.03', snp: 'SKL', komponen: 'Pengembangan Kompetensi Lulusan', jenis: 'Jasa', uraian: 'Pelaksanaan klinik membaca, berhitung, dan pendampingan khusus peserta didik' },
  { kode: '01.03.04', snp: 'SKL', komponen: 'Pengembangan Kompetensi Lulusan', jenis: 'Jasa', uraian: 'Pelaksanaan kegiatan penguatan kompetensi numerasi dan literasi sains peserta didik' },
  { kode: '01.04.01', snp: 'SKL', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Pelaksanaan asesmen awal, pemetaan bakat-minat, dan diagnosis kesiapan kompetensi lulusan' },
  { kode: '01.04.02', snp: 'SKL', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Pelaksanaan uji coba asesmen kompetensi dan evaluasi capaian standar kelulusan' },

  // 02. Standar Isi
  { kode: '02.02.01', snp: 'Isi', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Kegiatan pemberdayaan perpustakaan terutama untuk pengembangan minat baca peserta didik' },
  { kode: '02.02.02', snp: 'Isi', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Penyusunan katalog, klasifikasi, dan pemetaan bahan bacaan pendukung kurikulum satuan pendidikan' },
  { kode: '02.03.01', snp: 'Isi', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyusunan Kurikulum Satuan Pendidikan (KSP/KOSP)' },
  { kode: '02.03.02', snp: 'Isi', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyusunan kurikulum kompetensi keahlian dan muatan lokal' },
  { kode: '02.03.03', snp: 'Isi', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyusunan perangkat ajar, alur tujuan pembelajaran (ATP), dan modul ajar kurikulum' },
  { kode: '02.03.04', snp: 'Isi', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyusunan program pembelajaran berdiferensiasi dan layanan pendidikan inklusif' },
  { kode: '02.06.01', snp: 'Isi', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Kegiatan diskusi kolaborasi pengembangan RPP/Modul Ajar dalam Komunitas Belajar (termasuk KKG/MGMP/MGMPS/MGPMPK)' },
  { kode: '02.06.02', snp: 'Isi', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Penyelarasan dan telaah dokumen kurikulum satuan pendidikan bersama tim pengembang kurikulum' },

  // 03. Standar Proses
  { kode: '03.01.01', snp: 'Proses', komponen: 'Penerimaan Peserta Didik Baru', jenis: 'Jasa', uraian: 'Pelaksanaan Pendaftaran Peserta Didik Baru (PPDB/SPMB)' },
  { kode: '03.01.02', snp: 'Proses', komponen: 'Penerimaan Peserta Didik Baru', jenis: 'Jasa', uraian: 'Pendataan ulang bagi Peserta Didik lama' },
  { kode: '03.01.03', snp: 'Proses', komponen: 'Penerimaan Peserta Didik Baru', jenis: 'Jasa', uraian: 'Pelaksanaan kegiatan orientasi siswa baru yang bersifat akademik dan pengenalan lingkungan tanpa kekerasan (MPLS)' },
  { kode: '03.02.01', snp: 'Proses', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Pelaksanaan kegiatan publikasi berkala sekolah (Majalah Sekolah, Majalah Dinding)' },
  { kode: '03.02.02', snp: 'Proses', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Pembelian Buku Lembar Kerja Siswa' },
  { kode: '03.02.03', snp: 'Proses', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Penyediaan atau pembiayaan langganan platform perpustakaan digital' },
  { kode: '03.03.01', snp: 'Proses / PTK', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyusunan Silabus / Tujuan Pembelajaran' },
  { kode: '03.03.02', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pengembangan Kegiatan Literasi dan Numerasi' },
  { kode: '03.03.03', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pelaksanaan kegiatan pembelajaran intrakurikuler dan kokurikuler mata pelajaran' },
  { kode: '03.03.04', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pengembangan pembelajaran berbasis projek (termasuk P5)' },
  { kode: '03.03.05', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyelenggaraan Perbaikan/Pengayaan (Remedial)' },
  { kode: '03.03.06', snp: 'Proses / PTK', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pelaksanaan Ekstrakurikuler Kepramukaan' },
  { kode: '03.03.07', snp: 'Proses / PTK', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pelaksanaan Kegiatan Ekstrakurikuler (di luar Kepramukaan)' },
  { kode: '03.03.08', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Program Pembinaan Kesiswaan dan Kepemimpinan Siswa' },
  { kode: '03.03.09', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pelaksanaan program pembinaan seni, budaya, olahraga, dan bakat minat peserta didik' },
  { kode: '03.03.10', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pengembangan program pencegahan dan penanganan kekerasan di satuan pendidikan (termasuk Program Roots/TPPK)' },
  { kode: '03.03.11', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penerapan Program Pencegahan Perundungan' },
  { kode: '03.03.12', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyelenggaraan pencegahan penyalahgunaan narkoba, miras, merokok, dan HIV AIDS' },
  { kode: '03.03.13', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Konsultasi peningkatan mutu pendidikan (Konsultan & Psikolog)' },
  { kode: '03.03.14', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyelenggaraan Pesantren Kilat dan Kegiatan Keagamaan Sejenis' },
  { kode: '03.03.15', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pengembangan kegiatan pelibatan orang tua/wali/keluarga di pembelajaran' },
  { kode: '03.03.16', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyusunan Pembagian Tugas Guru dan Jadwal Pelajaran' },
  { kode: '03.03.17', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pembiayaan untuk partisipasi kegiatan berbagi praktik baik' },
  { kode: '03.03.18', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pengayaan TIK untuk memfasilitasi kegiatan pembelajaran' },
  { kode: '03.03.19', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pelaksanaan Lomba-Lomba' },
  { kode: '03.03.20', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Pelaksanaan Program-Program Sekolah Lainnya' },
  { kode: '03.03.21', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Perayaan Hari Besar Agama, Nasional, dan Daerah' },
  { kode: '03.03.22', snp: 'Proses', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Penyelenggaraan Pembelajaran aktif, kreatif, efektif, dan nyaman' },
  { kode: '03.04.01', snp: 'Proses', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Pelaksanaan supervisi pembelajaran semua mapel/guru di sekolah' },
  { kode: '03.04.02', snp: 'Proses', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Pelaksanaan Evaluasi kegiatan ekstrakurikuler' },
  { kode: '03.05.01', snp: 'Proses', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Kegiatan koordinasi dan pelaporan untuk mendukung Program Prioritas Pusat (PIP, BOSP, Sekolah Penggerak, dll.)' },
  { kode: '03.05.02', snp: 'Proses', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penyelenggaraan UKS, penyediaan alat peralatan UKS dan bahan/obat-obatan penunjang kesehatan sekolah' },
  { kode: '03.05.03', snp: 'Proses', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penyelenggaraan gerakan sekolah sehat dan pembiasaan perilaku hidup bersih dan sehat (PHBS)' },

  // 04. Standar Pendidik dan Tenaga Kependidikan (PTK)
  { kode: '04.06.01', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Pelaksanaan kegiatan komunitas belajar di satuan pendidikan' },
  { kode: '04.06.02', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Kegiatan Komunitas Belajar antar sekolah (termasuk KKG, MGMP, MGMPS, MGMPK, KKKS, atau MKKS)' },
  { kode: '04.06.03', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Pengembangan diri guru dan tenaga kependidikan materi lain di luar GTK' },
  { kode: '04.06.04', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Pengembangan diri guru dan tenaga kependidikan materi lain melalui GTK' },
  { kode: '04.06.05', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru' },
  { kode: '04.06.06', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Kepala Sekolah' },
  { kode: '04.06.07', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Pembinaan dan Peningkatan Kompetensi Tenaga Pelaksana Sekolah (Ekstrakurikuler, TU, Lab, Perpustakaan, UKS)' },
  { kode: '04.06.08', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Fasilitasi kepesertaan Guru dalam berbagai kegiatan prestasi guru' },
  { kode: '04.06.09', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Kegiatan Magang Guru di Sekolah Lain' },
  { kode: '04.06.10', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Pelaksanaan in-house training (IHT) peningkatan mutu pembelajaran bagi pendidik' },
  { kode: '04.06.11', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk keterlibatan orangtua/wali dan masyarakat dalam pembelajaran' },
  { kode: '04.06.12', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk pengelolaan lingkungan pembelajaran yang aman dan nyaman' },
  { kode: '04.06.13', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk memperkuat numerasi' },
  { kode: '04.06.14', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk memperkuat literasi' },
  { kode: '04.06.15', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk memahami karakteristik peserta didik berkebutuhan khusus (pendidikan inklusif)' },
  { kode: '04.06.16', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi PTK dalam pemanfaatan teknologi informasi dan platform pembelajaran digital' },
  { kode: '04.06.22', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk memahami konten pembelajaran dan cara mengajarkannya' },
  { kode: '04.06.23', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk memahami Kurikulum dan cara menggunakannya' },
  { kode: '04.06.24', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk pengembangan diri melalui kebiasaan refleksi' },
  { kode: '04.06.25', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk pembelajaran berorientasi pada peserta didik' },
  { kode: '04.06.26', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk memahami kematangan moral, emosi, dan spiritual sesuai kode etik guru' },
  { kode: '04.06.27', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru untuk asesmen, umpan balik dan pelaporan yang berpusat pada peserta didik' },
  { kode: '04.06.31', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru Profil Pelajar Pancasila: Bertakwa Kepada Tuhan YME dan Berakhlak Mulia' },
  { kode: '04.06.32', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru Profil Pelajar Pancasila: Gotong Royong' },
  { kode: '04.06.33', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru Profil Pelajar Pancasila: Kreativitas' },
  { kode: '04.06.34', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru Profil Pelajar Pancasila: Nalar Kritis' },
  { kode: '04.06.35', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru Profil Pelajar Pancasila: Kebinekaan Global' },
  { kode: '04.06.36', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru Profil Pelajar Pancasila: Kemandirian' },
  { kode: '04.06.41', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru tentang perundungan, kekerasan, dan kekerasan seksual' },
  { kode: '04.06.42', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru tentang disiplin positif (menghindari hukuman fisik)' },
  { kode: '04.06.43', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru tentang penyalahgunaan narkoba, miras, merokok, dan HIV AIDS' },
  { kode: '04.06.44', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru tentang toleransi/kesetaraan/moderasi beragama dan budaya' },
  { kode: '04.06.45', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru tentang komitmen dan nilai-nilai kebangsaan' },
  { kode: '04.06.46', snp: 'PTK', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Peningkatan Kompetensi Guru tentang sikap inklusif, toleran, dan kesetaraan gender (termasuk disabilitas)' },

  // 05. Standar Sarana dan Prasarana (Sarpras)
  { kode: '05.02.01', snp: 'Sarpras', komponen: 'Pengembangan Perpustakaan', jenis: 'Jasa', uraian: 'Pemeliharaan buku/koleksi perpustakaan' },
  { kode: '05.02.02', snp: 'Sarpras', komponen: 'Pengembangan Perpustakaan', jenis: 'Modal', uraian: 'Pengadaan buku/koleksi perpustakaan (selain buku teks, pengayaan, dan referensi)' },
  { kode: '05.02.03', snp: 'Sarpras', komponen: 'Pengembangan Perpustakaan', jenis: 'Modal', uraian: 'Pengadaan Buku Teks Utama/Pendamping Peserta Didik' },
  { kode: '05.02.04', snp: 'Sarpras', komponen: 'Pengembangan Perpustakaan', jenis: 'Modal', uraian: 'Pengadaan Buku Teks Utama/Pendamping Guru' },
  { kode: '05.02.05', snp: 'Sarpras', komponen: 'Pengembangan Perpustakaan', jenis: 'Modal', uraian: 'Pengadaan buku pengayaan dan referensi' },
  { kode: '05.05.01', snp: 'Sarpras', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penyediaan atau pembuatan media pembelajaran' },
  { kode: '05.05.02', snp: 'Sarpras', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pengembangan sekolah sehat, sekolah aman, sekolah ramah anak, sekolah inklusi, sekolah adiwiyata dan sejenisnya' },
  { kode: '05.08.01', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Pemeliharaan Prasarana Lahan, Bangunan dan Ruang' },
  { kode: '05.08.02', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Pengadaan Peralatan Sekolah di luar komponen penyediaan alat multimedia pembelajaran' },
  { kode: '05.08.03', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Jasa', uraian: 'Pemeliharaan Peralatan Sekolah' },
  { kode: '05.08.04', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Pengadaan Perlengkapan Sekolah di luar komponen penyediaan alat multimedia pembelajaran' },
  { kode: '05.08.05', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Jasa', uraian: 'Pemeliharaan Perlengkapan Sekolah' },
  { kode: '05.08.06', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Penyediaan prasarana akses/fasilitas bagi Peserta Didik Penyandang Disabilitas' },
  { kode: '05.08.07', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Pengadaan Peralatan untuk menunjang pembelajaran Peserta Didik Penyandang Disabilitas' },
  { kode: '05.08.08', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Pengadaan Sarana Perlengkapan untuk mendukung Peserta Didik Disabilitas' },
  { kode: '05.08.09', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Pengadaan Perlengkapan Daya dan Jasa Sekolah (instalasi air, listrik, telepon, internet, genset/panel surya)' },
  { kode: '05.08.10', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Jasa', uraian: 'Pemeliharaan Perlengkapan Daya dan Jasa Sekolah (instalasi air, listrik, internet, genset/panel surya)' },
  { kode: '05.08.11', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Modal', uraian: 'Pengadaan seragam untuk peserta didik, pendidik, dan tendik yang menjadi inventaris sekolah' },
  { kode: '05.08.12', snp: 'Sarpras', komponen: 'Pemeliharaan Sarpras Sekolah', jenis: 'Jasa', uraian: 'Tindakan tanggap darurat dampak bencana' },
  { kode: '05.09.01', snp: 'Sarpras', komponen: 'Alat multimedia pembelajaran', jenis: 'Modal', uraian: 'Pengadaan Komputer Desktop/Work-station untuk Pembelajaran, Administrasi dan Perpustakaan' },
  { kode: '05.09.02', snp: 'Sarpras', komponen: 'Alat multimedia pembelajaran', jenis: 'Modal', uraian: 'Pengadaan Komputer Laptop, Notebook untuk Pembelajaran, Administrasi dan Perpustakaan' },
  { kode: '05.09.03', snp: 'Sarpras', komponen: 'Alat multimedia pembelajaran', jenis: 'Modal', uraian: 'Pengadaan perangkat jaringan internet, router, access point, dan switch pembelajaran' },
  { kode: '05.09.04', snp: 'Sarpras', komponen: 'Alat multimedia pembelajaran', jenis: 'Modal', uraian: 'Pengadaan Printer, Printer+Scanner, dan Scanner' },
  { kode: '05.09.05', snp: 'Sarpras', komponen: 'Alat multimedia pembelajaran', jenis: 'Modal', uraian: 'Pengadaan Proyektor, Layar Proyektor, dan Layar LCD/LED >= 32"' },
  { kode: '05.09.06', snp: 'Sarpras', komponen: 'Alat multimedia pembelajaran', jenis: 'Modal', uraian: 'Pengadaan perangkat audio visual, kamera pembelajaran, dan papan tulis interaktif' },

  // 06. Standar Pengelolaan
  { kode: '06.05.01', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penyusunan perencanaan program satuan pendidikan (Visi Misi Sekolah, RKJM, RKT, RKAS)' },
  { kode: '06.05.02', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pengembangan dan Pelaksanaan Program Kerja Kepala Sekolah' },
  { kode: '06.05.03', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pendataan Dapodik' },
  { kode: '06.05.04', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pelaksanaan Monitoring Program/Kegiatan Sekolah' },
  { kode: '06.05.05', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pelaksanaan Supervisi Administrasi Tata Usaha' },
  { kode: '06.05.06', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Konsumsi Rapat Kedinasan dan Tamu Sekolah (di luar kegiatan lain)' },
  { kode: '06.05.07', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pengadaan Bahan Pembelajaran dan Praktik (termasuk Kejuruan/Bengkel)' },
  { kode: '06.05.08', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pembelian Bahan Habis Pakai (ATK, Tinta Printer, Kabel Ekstension, dsb)' },
  { kode: '06.05.09', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pembelian bahan habis pakai/alat penunjang kebersihan dan sanitasi sekolah' },
  { kode: '06.05.10', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pembelian Bahan Habis Pakai (termasuk Suku Cadang Alat) untuk Kegiatan Rumah Tangga Sekolah' },
  { kode: '06.05.11', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pengelolaan dan operasional rutin sekolah dalam pembelajaran jarak jauh' },
  { kode: '06.05.12', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pengembangan dan pemeliharaan Website Sekolah (termasuk media sosial sekolah)' },
  { kode: '06.05.13', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Pengembangan Sistem Informasi untuk menunjang Manajemen Sekolah' },
  { kode: '06.05.14', snp: 'Pengelolaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Transportasi atau perjalanan dinas dalam rangka koordinasi dan pelaporan ke Dinas Pendidikan' },
  { kode: '06.07.01', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembayaran daya listrik' },
  { kode: '06.07.02', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Penambahan daya listrik' },
  { kode: '06.07.03', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembayaran langganan air' },
  { kode: '06.07.04', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembayaran biaya telepon' },
  { kode: '06.07.05', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembayaran jasa internet' },
  { kode: '06.07.06', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Penambahan daya internet' },
  { kode: '06.07.07', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembelian Bahan Bakar Minyak/Gas untuk keperluan pembelajaran/RT Sekolah' },
  { kode: '06.07.08', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembayaran Retribusi keamanan dan sampah' },
  { kode: '06.07.09', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembayaran langganan koran dan majalah' },
  { kode: '06.07.10', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Sewa genset' },
  { kode: '06.07.11', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Pembayaran langganan domain, hosting, dan aplikasi pengelolaan administrasi sekolah' },
  { kode: '06.07.12', snp: 'Pengelolaan', komponen: 'Langganan daya dan jasa', jenis: 'Jasa', uraian: 'Belanja Sewa Rumah/Gedung/Gudang/Parkir/Tanah' },

  // 07. Standar Pembiayaan
  { kode: '07.05.01', snp: 'Pembiayaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Bea materai, administrasi bank' },
  { kode: '07.05.02', snp: 'Pembiayaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penggandaan laporan dan/atau surat-menyurat' },
  { kode: '07.05.03', snp: 'Pembiayaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penyelenggaraan sosialisasi dan pelaporan program, kegiatan hasil-hasil, dan pengelolaan keuangan sekolah' },
  { kode: '07.05.04', snp: 'Pembiayaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penyelenggaraan kegiatan inventarisasi dan pendokumentasian nilai aset semua sarpras sekolah' },
  { kode: '07.05.05', snp: 'Pembiayaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Penggalangan, pengelolaan dan pelaporan pendanaan dari pihak ketiga (masyarakat, industri, CSR)' },
  { kode: '07.05.06', snp: 'Pembiayaan', komponen: 'Administrasi kegiatan sekolah', jenis: 'Jasa', uraian: 'Perjalanan dinas dalam rangka mengambil dana BOS di Bank (untuk sekolah terpencil)' },
  { kode: '07.12.01', snp: 'Pembiayaan', komponen: 'Pembayaran Honor', jenis: 'Pegawai', uraian: 'Pembayaran honor Guru/Pendidik' },
  { kode: '07.12.02', snp: 'Pembiayaan', komponen: 'Pembayaran Honor', jenis: 'Pegawai', uraian: 'Pembayaran honor Tenaga Kependidikan (selain pendidik)' },
  { kode: '07.12.03', snp: 'Pembiayaan', komponen: 'Pembayaran Honor', jenis: 'Pegawai', uraian: 'Pembayaran Honor tenaga administrasi' },
  { kode: '07.12.04', snp: 'Pembiayaan', komponen: 'Pembayaran Honor', jenis: 'Pegawai', uraian: 'Pembayaran honor Tenaga Penunjang atau pelaksana' },

  // 08. Standar Penilaian
  { kode: '08.03.01', snp: 'Penilaian', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Seleksi Siswa Program Bilingual' },
  { kode: '08.03.02', snp: 'Penilaian', komponen: 'Pelaksanaan pembelajaran & ekstrakurikuler', jenis: 'Jasa', uraian: 'Seleksi Peserta Didik Program Kelas Akselerasi' },
  { kode: '08.04.01', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Persiapan, uji coba, simulasi, dan pelaksanaan Asesmen Nasional' },
  { kode: '08.04.02', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyiapan dan Pelaksanaan Asesmen di Awal Pembelajaran' },
  { kode: '08.04.03', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyusunan kisi-kisi dan penyusunan soal penilaian formatif (ulangan harian)' },
  { kode: '08.04.04', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Pelaksanaan penilaian formatif (ulangan harian)' },
  { kode: '08.04.05', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyusunan kisi-kisi dan soal penilaian sumatif (UTS/UAS/kenaikan kelas)' },
  { kode: '08.04.06', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Pelaksanaan penilaian sumatif (UTS/UAS/kenaikan kelas)' },
  { kode: '08.04.07', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyusunan Kisi-Kisi dan Soal Penilaian/Asesmen Sekolah (Akhir Sekolah)' },
  { kode: '08.04.08', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyiapan, Uji Coba, dan Pelaksanaan Penilaian/Asesmen Sekolah (termasuk TKA/ASBK)' },
  { kode: '08.04.09', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyusunan Kriteria Kenaikan Kelas' },
  { kode: '08.04.10', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyusunan Kompetensi Ketuntasan Minimal' },
  { kode: '08.04.11', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyelenggaraan rapat dewan guru penetapan kenaikan kelas dan kelulusan peserta didik' },
  { kode: '08.04.12', snp: 'Penilaian', komponen: 'Asesmen dan Evaluasi Pembelajaran', jenis: 'Jasa', uraian: 'Penyusunan, pencetakan, dan pengelolaan rapor hasil belajar peserta didik (e-Rapor)' },
  { kode: '08.06.01', snp: 'Penilaian', komponen: 'Pengembangan profesi GTK', jenis: 'Jasa', uraian: 'Fasilitasi pengembangan kompetensi guru melalui diseminasi PSP (IHT, Pelatihan, Penugasan, P5, Workshop)' },
];

export const KAMUS_KODE_BARANG: KamusBarangItem[] = [
  // Belanja Barang & Jasa / Operasional (5.1.02)
  { kodeBarang: '5.1.02.01.01.0024', namaBarang: 'Alat Tulis Kantor (ATK) Operasional Kantor', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', jenis: 'Jasa', satuan: 'Paket', harga: 250000, kodeArkas: '06.05.08', kategori: 'Bahan Habis Pakai' },
  { kodeBarang: '5.1.02.01.01.0024', namaBarang: 'ATK dan Bahan Pelatihan Komunitas Belajar (Kombel) / KKG', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', jenis: 'Jasa', satuan: 'Paket', harga: 200000, kodeArkas: '04.06.01', kategori: 'Bahan Pelatihan' },
  { kodeBarang: '5.1.02.01.01.0024', namaBarang: 'ATK Penyusunan Kurikulum Satuan Pendidikan (KOSP)', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', jenis: 'Jasa', satuan: 'Paket', harga: 200000, kodeArkas: '02.03.01', kategori: 'Bahan Habis Pakai' },
  { kodeBarang: '5.1.02.01.01.0024', namaBarang: 'ATK Penyusunan Perencanaan Sekolah (RKJM, RKT, RKAS)', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', jenis: 'Jasa', satuan: 'Paket', harga: 200000, kodeArkas: '06.05.01', kategori: 'Bahan Habis Pakai' },
  { kodeBarang: '5.1.02.01.01.0025', namaBarang: 'Kertas HVS / Kertas dan Cover', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', jenis: 'Jasa', satuan: 'Rim', harga: 55000, kodeArkas: '06.05.08', kategori: 'Bahan Habis Pakai' },
  { kodeBarang: '5.1.02.01.01.0026', namaBarang: 'Bahan Cetak / Penggandaan Soal & Laporan Asesmen', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', jenis: 'Jasa', satuan: 'Paket', harga: 250000, kodeArkas: '08.04.05', kategori: 'Bahan Cetak' },
  { kodeBarang: '5.1.02.01.01.0026', namaBarang: 'Penggandaan Materi Pelatihan, Modul, dan Instrumen Refleksi Guru', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', jenis: 'Jasa', satuan: 'Paket', harga: 150000, kodeArkas: '04.06.01', kategori: 'Bahan Cetak' },
  { kodeBarang: '5.1.02.01.01.0026', namaBarang: 'Bahan Cetak Dokumen KOSP, Silabus, dan Perangkat Kurikulum', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', jenis: 'Jasa', satuan: 'Paket', harga: 250000, kodeArkas: '02.03.01', kategori: 'Bahan Cetak' },
  { kodeBarang: '5.1.02.01.01.0026', namaBarang: 'Banner / Spanduk Kampanye Sekolah Ramah Anak & Anti-Perundungan', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', jenis: 'Jasa', satuan: 'Lembar', harga: 125000, kodeArkas: '03.03.10', kategori: 'Bahan Cetak' },
  { kodeBarang: '5.1.02.01.01.0026', namaBarang: 'Penggandaan Instrumen Supervisi Klinis dan Observasi Pembelajaran', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', jenis: 'Jasa', satuan: 'Paket', harga: 150000, kodeArkas: '03.04.01', kategori: 'Bahan Cetak' },
  { kodeBarang: '5.1.02.01.01.0029', namaBarang: 'Tinta Printer / Bahan Komputer', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Komputer', jenis: 'Jasa', satuan: 'Botol', harga: 95000, kodeArkas: '06.05.08', kategori: 'Bahan Habis Pakai' },
  { kodeBarang: '5.1.02.01.01.0030', namaBarang: 'Alat Kebersihan dan Bahan Pembersih Sekolah', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Perabot Kantor', jenis: 'Jasa', satuan: 'Paket', harga: 200000, kodeArkas: '06.05.09', kategori: 'Kebersihan' },
  { kodeBarang: '5.1.02.01.01.0037', namaBarang: 'Obat-obatan dan Perlengkapan P3K / UKS', rekeningBelanja: 'Belanja Obat-Obatan-Obat', jenis: 'Jasa', satuan: 'Paket', harga: 150000, kodeArkas: '03.05.02', kategori: 'Kesehatan' },
  { kodeBarang: '5.1.02.01.01.0055', namaBarang: 'Alat / Bahan Praktik Pembelajaran & Projek P5', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat/Bahan Peraga Pembelajaran', jenis: 'Jasa', satuan: 'Paket', harga: 300000, kodeArkas: '03.03.04', kategori: 'Media Pembelajaran' },
  { kodeBarang: '5.1.02.01.01.0055', namaBarang: 'Media dan Alat Pembelajaran Aktif & Kreatif', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat/Bahan Peraga Pembelajaran', jenis: 'Jasa', satuan: 'Paket', harga: 250000, kodeArkas: '03.03.22', kategori: 'Media Pembelajaran' },
  { kodeBarang: '5.1.02.01.01.0058', namaBarang: 'Pengadaan Lembar Kerja / Buku Pendamping Non-Aset', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Bacaan & Modul Belajar', jenis: 'Jasa', satuan: 'Eksemplar', harga: 35000, kodeArkas: '01.02.03', kategori: 'Bahan Bacaan' },
  { kodeBarang: '5.1.02.01.01.0058', namaBarang: 'Bahan Bacaan & Lembar Latihan Literasi-Numerasi Murid', rekeningBelanja: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Bacaan & Modul Belajar', jenis: 'Jasa', satuan: 'Eksemplar', harga: 25000, kodeArkas: '03.03.02', kategori: 'Bahan Bacaan' },
  { kodeBarang: '5.1.02.02.01.0003', namaBarang: 'Honorarium Narasumber / Pelatih / Pembicara Workshop', rekeningBelanja: 'Belanja Jasa Tenaga Pendidikan / Narasumber / Instruktur', jenis: 'Jasa', satuan: 'OJ', harga: 300000, kodeArkas: '04.06.05', kategori: 'Jasa Profesi' },
  { kodeBarang: '5.1.02.02.01.0013', namaBarang: 'Jasa Pelatih Ekstrakurikuler / Pembina', rekeningBelanja: 'Belanja Jasa Tenaga Kesenian/Kebudayaan/Ekstrakurikuler', jenis: 'Jasa', satuan: 'OB', harga: 250000, kodeArkas: '03.03.07', kategori: 'Jasa Ekstrakurikuler' },
  { kodeBarang: '5.1.02.02.01.0029', namaBarang: 'Jasa Tenaga Kebersihan / Keamanan Non-Honor Tetap', rekeningBelanja: 'Belanja Jasa Tenaga Kebersihan / Keamanan', jenis: 'Jasa', satuan: 'OB', harga: 500000, kodeArkas: '06.07.08', kategori: 'Jasa Operasional' },
  { kodeBarang: '5.1.02.02.01.0055', namaBarang: 'Langganan Koran, Majalah, dan Publikasi Digital', rekeningBelanja: 'Belanja Kawat/Faksimili/Internet/TV Berlangganan', jenis: 'Jasa', satuan: 'Bulan', harga: 150000, kodeArkas: '03.02.03', kategori: 'Langganan' },
  { kodeBarang: '5.1.02.02.01.0060', namaBarang: 'Pembayaran Langganan Air (PDAM)', rekeningBelanja: 'Belanja Tagihan Air', jenis: 'Jasa', satuan: 'Bulan', harga: 150000, kodeArkas: '06.07.03', kategori: 'Daya dan Jasa' },
  { kodeBarang: '5.1.02.02.01.0061', namaBarang: 'Pembayaran Tagihan Listrik Sekolah', rekeningBelanja: 'Belanja Tagihan Listrik', jenis: 'Jasa', satuan: 'Bulan', harga: 350000, kodeArkas: '06.07.01', kategori: 'Daya dan Jasa' },
  { kodeBarang: '5.1.02.02.01.0063', namaBarang: 'Pembayaran Jasa Internet / Wi-Fi Sekolah', rekeningBelanja: 'Belanja Kawat/Faksimili/Internet/TV Berlangganan', jenis: 'Jasa', satuan: 'Bulan', harga: 350000, kodeArkas: '06.07.05', kategori: 'Daya dan Jasa' },
  { kodeBarang: '5.1.02.02.01.0071', namaBarang: 'Pemeliharaan Peralatan / Mesin / Komputer Sekolah', rekeningBelanja: 'Belanja Pemeliharaan Peralatan dan Mesin', jenis: 'Jasa', satuan: 'Unit', harga: 250000, kodeArkas: '05.08.03', kategori: 'Pemeliharaan' },
  { kodeBarang: '5.1.02.03.03.0001', namaBarang: 'Pemeliharaan Bangunan / Ruang Kelas Ringan', rekeningBelanja: 'Belanja Pemeliharaan Bangunan Gedung-Bangunan Gedung Tempat Pendidikan', jenis: 'Jasa', satuan: 'Paket', harga: 1500000, kodeArkas: '05.08.01', kategori: 'Pemeliharaan' },
  { kodeBarang: '5.1.02.04.01.0001', namaBarang: 'Perjalanan Dinas Dalam Daerah (Koordinasi / BOS / Pelatihan)', rekeningBelanja: 'Belanja Perjalanan Dinas Dalam Kota', jenis: 'Jasa', satuan: 'OH', harga: 150000, kodeArkas: '06.05.14', kategori: 'Perjalanan Dinas' },
  { kodeBarang: '5.1.02.01.01.0052', namaBarang: 'Makanan dan Minuman Rapat / Kegiatan KKG / Workshop', rekeningBelanja: 'Belanja Makanan dan Minuman pada Fasilitas Pelayanan Urusan Pendidikan', jenis: 'Jasa', satuan: 'Kotak', harga: 35000, kodeArkas: '04.06.01', kategori: 'Konsumsi Kegiatan' },
  { kodeBarang: '5.1.02.01.01.0053', namaBarang: 'Makanan dan Minuman Kegiatan Belajar / Ekstrakurikuler', rekeningBelanja: 'Belanja Makanan dan Minuman Jamuan Tamu / Peserta Didik', jenis: 'Jasa', satuan: 'Kotak', harga: 25000, kodeArkas: '03.03.02', kategori: 'Konsumsi Kegiatan' },

  // Belanja Modal Aset Tetap Lainnya / Buku (5.2.05) -> Kategori ARKAS: Aset
  { kodeBarang: '5.2.05.01.01.0001', namaBarang: 'Pengadaan Buku Teks Utama / Pendamping Peserta Didik', rekeningBelanja: 'Belanja Modal Buku Umum / Buku Teks Pelajaran', jenis: 'Modal', satuan: 'Eksemplar', harga: 45000, kodeArkas: '05.02.03', kategori: 'Modal Perpustakaan' },
  { kodeBarang: '5.2.05.01.01.0002', namaBarang: 'Pengadaan Buku Teks Utama / Pendamping Guru', rekeningBelanja: 'Belanja Modal Buku Umum / Panduan Pendidik', jenis: 'Modal', satuan: 'Eksemplar', harga: 65000, kodeArkas: '05.02.04', kategori: 'Modal Perpustakaan' },
  { kodeBarang: '5.2.05.01.01.0003', namaBarang: 'Pengadaan Buku Pengayaan, Referensi, & Fiksi Perpustakaan', rekeningBelanja: 'Belanja Modal Buku Umum / Pengayaan & Referensi', jenis: 'Modal', satuan: 'Eksemplar', harga: 65000, kodeArkas: '05.02.05', kategori: 'Modal Perpustakaan' },
  { kodeBarang: '5.2.05.01.01.0005', namaBarang: 'Pengadaan Koleksi Buku / Alat Peraga Perpustakaan Lainnya', rekeningBelanja: 'Belanja Modal Aset Tetap Perpustakaan Lainnya', jenis: 'Modal', satuan: 'Paket', harga: 500000, kodeArkas: '05.02.02', kategori: 'Modal Perpustakaan' },

  // Belanja Modal Peralatan dan Mesin (5.2.02) -> Kategori ARKAS: Alat dan Mesin
  { kodeBarang: '5.2.02.05.01.0005', namaBarang: 'Pengadaan Meubelair / Rak Buku / Lemari Kelas', rekeningBelanja: 'Belanja Modal Mebel / Peralatan Ruang Belajar', jenis: 'Modal', satuan: 'Unit', harga: 1250000, kodeArkas: '05.08.04', kategori: 'Modal Peralatan' },
  { kodeBarang: '5.2.02.06.01.0001', namaBarang: 'Pengadaan Proyektor / Layar LCD / Smart TV Pembelajaran', rekeningBelanja: 'Belanja Modal Alat Studio / Audio Visual Pembelajaran', jenis: 'Modal', satuan: 'Unit', harga: 5500000, kodeArkas: '05.09.05', kategori: 'Modal Multimedia' },
  { kodeBarang: '5.2.02.08.01.0001', namaBarang: 'Pengadaan Alat Peraga / Kit Praktikum IPA / Matematika', rekeningBelanja: 'Belanja Modal Alat Peraga Praktek Sekolah', jenis: 'Modal', satuan: 'Set', harga: 1200000, kodeArkas: '05.08.02', kategori: 'Modal Peralatan' },
  { kodeBarang: '5.2.02.10.01.0001', namaBarang: 'Pengadaan Komputer Desktop / PC All-in-One', rekeningBelanja: 'Belanja Modal Personal Komputer', jenis: 'Modal', satuan: 'Unit', harga: 7500000, kodeArkas: '05.09.01', kategori: 'Modal TIK' },
  { kodeBarang: '5.2.02.10.01.0002', namaBarang: 'Pengadaan Laptop / Chromebook / Notebook Pembelajaran', rekeningBelanja: 'Belanja Modal Komputer Unit Lainnya (Laptop/Chromebook)', jenis: 'Modal', satuan: 'Unit', harga: 6500000, kodeArkas: '05.09.02', kategori: 'Modal TIK' },
  { kodeBarang: '5.2.02.10.02.0003', namaBarang: 'Pengadaan Printer / Scanner Multifungsi', rekeningBelanja: 'Belanja Modal Peralatan Personal Komputer (Printer/Scanner)', jenis: 'Modal', satuan: 'Unit', harga: 2800000, kodeArkas: '05.09.04', kategori: 'Modal TIK' },
  { kodeBarang: '5.2.02.10.02.0004', namaBarang: 'Pengadaan Perangkat Jaringan / Router / Switch Internet', rekeningBelanja: 'Belanja Modal Peralatan Jaringan', jenis: 'Modal', satuan: 'Unit', harga: 850000, kodeArkas: '05.08.09', kategori: 'Modal Daya & Jasa' },

  // Belanja Pegawai / Honor (5.1.02.02 / Honor) -> Kategori ARKAS: Operasional
  { kodeBarang: '5.1.02.02.01.0014', namaBarang: 'Pembayaran Honorarium Guru / Pendidik Non-ASN', rekeningBelanja: 'Belanja Jasa Tenaga Pendidikan (Honorarium Guru Non-ASN)', jenis: 'Pegawai', satuan: 'OB', harga: 1000000, kodeArkas: '07.12.01', kategori: 'Honorarium' },
  { kodeBarang: '5.1.02.02.01.0015', namaBarang: 'Pembayaran Honorarium Tenaga Kependidikan / Operator', rekeningBelanja: 'Belanja Jasa Tenaga Administrasi / Operator Sekolah', jenis: 'Pegawai', satuan: 'OB', harga: 900000, kodeArkas: '07.12.02', kategori: 'Honorarium' },
  { kodeBarang: '5.1.02.02.01.0016', namaBarang: 'Pembayaran Honorarium Tenaga Administrasi Sekolah', rekeningBelanja: 'Belanja Jasa Tenaga Administrasi Sekolah', jenis: 'Pegawai', satuan: 'OB', harga: 800000, kodeArkas: '07.12.03', kategori: 'Honorarium' },
  { kodeBarang: '5.1.02.02.01.0017', namaBarang: 'Pembayaran Honorarium Tenaga Penunjang / Pelaksana', rekeningBelanja: 'Belanja Jasa Tenaga Kebersihan / Penunjang Sekolah', jenis: 'Pegawai', satuan: 'OB', harga: 650000, kodeArkas: '07.12.04', kategori: 'Honorarium' },
];

export const KAMUS_INDIKATOR: KamusIndikatorItem[] = [
  // Dimensi A: Mutu & Relevansi Hasil Belajar Murid
  { kode: 'A.1', dimensi: 'Dimensi A', nama: 'Kemampuan Literasi', deskripsi: 'Proporsi peserta didik dengan kemampuan literasi di atas kompetensi minimum dalam memahami, menggunakan, mengevaluasi, dan merefleksikan berbagai jenis teks.' },
  { kode: 'A.1.1', dimensi: 'Dimensi A', nama: 'Kompetensi membaca teks informasi', deskripsi: 'Kemampuan siswa memahami, menginterpretasi, dan mengevaluasi teks informasional yang bersifat faktual.' },
  { kode: 'A.1.2', dimensi: 'Dimensi A', nama: 'Kompetensi membaca teks sastra', deskripsi: 'Kemampuan siswa memahami, menginterpretasi, dan mengevaluasi teks fiksi/sastra.' },
  { kode: 'A.2', dimensi: 'Dimensi A', nama: 'Kemampuan Numerasi', deskripsi: 'Proporsi peserta didik dengan kemampuan numerasi di atas kompetensi minimum dalam mengaplikasikan konsep bilangan, aljabar, geometri, serta data.' },
  { kode: 'A.2.1', dimensi: 'Dimensi A', nama: 'Kompetensi pada domain Bilangan', deskripsi: 'Kemampuan siswa memahami representasi, sifat urutan, dan operasi hitung bilangan.' },
  { kode: 'A.2.2', dimensi: 'Dimensi A', nama: 'Kompetensi pada domain Aljabar', deskripsi: 'Kemampuan siswa menyelesaikan persamaan, relasi, fungsi, dan pola sederhana.' },
  { kode: 'A.2.3', dimensi: 'Dimensi A', nama: 'Kompetensi pada domain Geometri', deskripsi: 'Kemampuan siswa memahami bangun datar, bangun ruang, serta pengukuran.' },
  { kode: 'A.2.4', dimensi: 'Dimensi A', nama: 'Kompetensi pada domain Data dan Ketidakpastian', deskripsi: 'Kemampuan siswa membaca, mengolah, dan menafsirkan data sederhana serta peluang.' },
  { kode: 'A.3', dimensi: 'Dimensi A', nama: 'Karakter', deskripsi: 'Tingkat penerapan nilai-nilai Profil Pelajar Pancasila (beriman/berakhlak, gotong royong, kreativitas, nalar kritis, kebinekaan global, dan kemandirian).' },
  { kode: 'A.3.1', dimensi: 'Dimensi A', nama: 'Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia', deskripsi: 'Internalisasi nilai moral, etika, dan spiritual dalam kehidupan sehari-hari siswa.' },
  { kode: 'A.3.2', dimensi: 'Dimensi A', nama: 'Gotong Royong', deskripsi: 'Kesediaan siswa untuk bekerja sama, peduli, dan berbagi dalam kegiatan kelompok.' },
  { kode: 'A.3.3', dimensi: 'Dimensi A', nama: 'Kreativitas', deskripsi: 'Kemampuan menghasilkan gagasan baru dan solusi inovatif dalam pembelajaran.' },
  { kode: 'A.3.4', dimensi: 'Dimensi A', nama: 'Nalar Kritis', deskripsi: 'Kemampuan menganalisis informasi secara objektif dan membuat keputusan berbasis bukti.' },
  { kode: 'A.3.5', dimensi: 'Dimensi A', nama: 'Kebinekaan Global', deskripsi: 'Keterbukaan siswa terhadap keberagaman budaya, agama, dan perspektif global.' },
  { kode: 'A.3.6', dimensi: 'Dimensi A', nama: 'Kemandirian', deskripsi: 'Kesadaran siswa mengelola waktu, belajar mandiri, dan bertanggung jawab atas tugasnya.' },

  // Dimensi C: Kompetensi & Kinerja PTK
  { kode: 'C.1', dimensi: 'Dimensi C', nama: 'Proporsi PTK Bersertifikat', deskripsi: 'Persentase pendidik dan tenaga kependidikan yang memiliki sertifikat pendidik resmi.' },
  { kode: 'C.3', dimensi: 'Dimensi C', nama: 'Pengalaman Pelatihan PTK', deskripsi: 'Keikutsertaan guru dan kepala sekolah dalam pelatihan peningkatan kompetensi melalui Rumah Pendidikan atau lembaga resmi.' },

  // Dimensi D: Mutu & Relevansi Pembelajaran
  { kode: 'D.1', dimensi: 'Dimensi D', nama: 'Kualitas Pembelajaran', deskripsi: 'Kualitas manajemen kelas, dukungan psikologis/afektif, serta metode aktivasi kognitif selama proses belajar mengajar.' },
  { kode: 'D.1.1', dimensi: 'Dimensi D', nama: 'Manajemen kelas', deskripsi: 'Keteraturan suasana kelas dan penerapan disiplin positif oleh guru.' },
  { kode: 'D.1.2', dimensi: 'Dimensi D', nama: 'Dukungan psikologis', deskripsi: 'Pemberian dukungan afektif, perhatian, dan umpan balik konstruktif bagi siswa.' },
  { kode: 'D.1.3', dimensi: 'Dimensi D', nama: 'Metode pembelajaran', deskripsi: 'Penerapan instruksi yang adaptif dan aktivasi kognitif untuk mendorong pemahaman mendalam.' },
  { kode: 'D.2', dimensi: 'Dimensi D', nama: 'Refleksi dan Perbaikan Pembelajaran oleh Guru', deskripsi: 'Tingkat kebiasaan guru berefleksi, belajar bersama dalam komunitas belajar, dan menerapkan inovasi mengajar.' },
  { kode: 'D.3', dimensi: 'Dimensi D', nama: 'Kepemimpinan Instruksional', deskripsi: 'Kemampuan kepala sekolah merumuskan visi-misi, mengelola kurikulum, dan memberi dukungan bagi peningkatan mutu pembelajaran guru.' },
  { kode: 'D.4', dimensi: 'Dimensi D', nama: 'Iklim Keamanan Sekolah', deskripsi: 'Kesejahteraan psikologis dan rasa aman siswa serta guru dari perundungan, hukuman fisik, kekerasan seksual, dan penyalahgunaan zat terlarang.' },
  { kode: 'D.4.1', dimensi: 'Dimensi D', nama: 'Kesejahteraan psikologis (wellbeing) peserta didik', deskripsi: 'Perasaan aman, nyaman, dan bahagia siswa selama berada di lingkungan sekolah.' },
  { kode: 'D.4.3', dimensi: 'Dimensi D', nama: 'Pemahaman dan sikap terhadap perundungan', deskripsi: 'Kesiapan warga sekolah mengenali, mencegah, dan menangani kasus perundungan.' },
  { kode: 'D.4.5', dimensi: 'Dimensi D', nama: 'Pemahaman dan sikap terhadap kekerasan seksual', deskripsi: 'Pengetahuan dan komitmen sekolah mencegah serta menindak kekerasan seksual.' },
  { kode: 'D.6', dimensi: 'Dimensi D', nama: 'Iklim Kesetaraan Gender', deskripsi: 'Dukungan sekolah terhadap hak dan kesempatan belajar yang setara antara siswa laki-laki dan perempuan.' },
  { kode: 'D.8', dimensi: 'Dimensi D', nama: 'Iklim Kebinekaan', deskripsi: 'Sikap inklusif, toleransi agama dan budaya, serta komitmen kebangsaan di lingkungan satuan pendidikan.' },
  { kode: 'D.10', dimensi: 'Dimensi D', nama: 'Iklim Inklusivitas', deskripsi: 'Kesiapan layanan dan penerimaan sekolah terhadap peserta didik penyandang disabilitas dan kebutuhan khusus.' },

  // Dimensi E: Pengelolaan Sekolah yang Partisipatif, Transparan, & Akuntabel
  { kode: 'E.1', dimensi: 'Dimensi E', nama: 'Partisipasi Warga Sekolah', deskripsi: 'Keterlibatan aktif orang tua/wali dan peserta didik dalam perencanaan serta evaluasi program sekolah.' },
  { kode: 'E.2', dimensi: 'Dimensi E', nama: 'Proporsi Pemanfaatan Sumber Daya Sekolah untuk Peningkatan Mutu', deskripsi: 'Ketepatan alokasi anggaran sekolah (BOSP) pada kegiatan yang berdampak langsung pada kualitas pembelajaran.' },
  { kode: 'E.3', dimensi: 'Dimensi E', nama: 'Pemanfaatan TIK untuk Pengelolaan Anggaran', deskripsi: 'Transparansi dan efisiensi perencanaan serta pelaporan anggaran melalui platform digital seperti ARKAS dan SIPLah.' },
  { kode: 'E.5', dimensi: 'Dimensi E', nama: 'Program dan Kebijakan Sekolah', deskripsi: 'Keberadaan dan implementasi kebijakan tertulis terkait pencegahan kekerasan, literasi, numerasi, dan sekolah sehat.' },
];

export const ROLE_ALLOWED_PAGES: Record<string, PageId[]> = {
  'Admin Dinas': [
    'dashboard',
    'admin-sekolah',
    'admin-monitoring',
    'admin-arkas',
    'admin-barang',
    'admin-pengaturan',
    'cadangan',
  ],
  'Kepala Sekolah': ['dashboard', 'sekolah', 'analisis', 'laporan', 'laporan-rapor', 'dokumen', 'cadangan'],
  'Operator Sekolah': [
    'dashboard',
    'sekolah',
    'upload',
    'analisis',
    'benahi',
    'rkjm',
    'rkjp',
    'rkt',
    'arkas',
    'laporan',
    'laporan-rapor',
    'dokumen',
    'cadangan',
  ],
};

export const BULAN_OPTIONS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
  'Triwulan 1',
  'Triwulan 2',
  'Triwulan 3',
  'Triwulan 4',
  'Jan - Des',
];

export const DEFAULT_BOSP_CONFIG: BospConfig = {
  statusSekolah: 'Negeri',
  jumlahSiswa: 0,
  satuanBiaya: 900000,
  paguTotal: 0,
  persenJasa: 60,
  persenModal: 20,
  persenPegawai: 20,
  minBukuPct: 10,
  maksSarprasPct: 20,
};

export const DEFAULT_STATE: AppState = {
  school: {
    name: '',
    npsn: '',
    kec: '',
    kab: '',
    prov: '',
    kepsek: '',
    nipKepsek: '',
    komite: '',
    pengawas: '',
    nipPengawas: '',
    role: 'Operator Sekolah',
    akreditasi: 'B',
  },
  indicators: [],
  benahi: [],
  rkjm: [],
  rkjp: [],
  rkt: [],
  arkas: [],
  bospConfig: DEFAULT_BOSP_CONFIG,
  adminSchools: [],
  schoolDataMap: {},
  adminSettings: {
    tahun: '2026',
    instansi: '',
    pengumuman: '',
  },
};

export const SUPABASE_SQL_SCHEMA = `-- ============================================================================
-- ARAPENA - Skema Database Multi-Sekolah untuk Supabase (PostgreSQL)
-- Jalankan seluruh skrip ini di SQL Editor Dashboard Supabase Anda.
-- Aman dijalankan berulang kali (idempotent) dan mendukung migrasi dari versi lama.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tabel Master Sekolah (Multi-Tenant per NPSN)
CREATE TABLE IF NOT EXISTS public.arapena_schools (
  npsn TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kec TEXT NOT NULL DEFAULT '',
  kab TEXT NOT NULL DEFAULT '',
  prov TEXT NOT NULL DEFAULT '',
  kepsek TEXT NOT NULL DEFAULT '',
  nip_kepsek TEXT NOT NULL DEFAULT '',
  komite TEXT NOT NULL DEFAULT '',
  akreditasi TEXT NOT NULL DEFAULT 'B',
  alamat TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  logo TEXT DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'Aktif',
  progress INTEGER NOT NULL DEFAULT 0,
  tahun_aktif TEXT NOT NULL DEFAULT '2026',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Ruang Kerja PBD per Sekolah
CREATE TABLE IF NOT EXISTS public.arapena_workspaces (
  npsn TEXT PRIMARY KEY REFERENCES public.arapena_schools(npsn) ON DELETE CASCADE,
  tahun TEXT NOT NULL DEFAULT '2026',
  indicators JSONB NOT NULL DEFAULT '[]'::jsonb,
  laporan_rapor JSONB NOT NULL DEFAULT '[]'::jsonb,
  laporan_rapor_meta JSONB DEFAULT NULL,
  uploaded_file JSONB DEFAULT NULL,
  benahi JSONB NOT NULL DEFAULT '[]'::jsonb,
  benahi_saved BOOLEAN NOT NULL DEFAULT FALSE,
  benahi_saved_at TIMESTAMPTZ DEFAULT NULL,
  rkjm JSONB NOT NULL DEFAULT '[]'::jsonb,
  rkjp JSONB NOT NULL DEFAULT '[]'::jsonb,
  rkt JSONB NOT NULL DEFAULT '[]'::jsonb,
  arkas JSONB NOT NULL DEFAULT '[]'::jsonb,
  bosp_config JSONB DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Akun Pengguna & Operator Sekolah (Multi-Sekolah)
CREATE TABLE IF NOT EXISTS public.arapena_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  nama TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin Dinas', 'Kepala Sekolah', 'Operator Sekolah')),
  npsn TEXT REFERENCES public.arapena_schools(npsn) ON DELETE SET NULL,
  email TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Pengaturan Global Dinas / Sistem
CREATE TABLE IF NOT EXISTS public.arapena_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  tahun TEXT NOT NULL DEFAULT '2026',
  instansi TEXT NOT NULL DEFAULT 'Dinas Pendidikan',
  pengumuman TEXT NOT NULL DEFAULT '',
  logo_kabupaten TEXT DEFAULT NULL,
  logo_sidebar TEXT DEFAULT NULL,
  kamus_barang JSONB DEFAULT NULL,
  kamus_arkas JSONB DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Snapshot Cadangan Terpadu (Kompatibilitas & Snapshot per Sekolah)
CREATE TABLE IF NOT EXISTS public.arapena_backup (
  id TEXT PRIMARY KEY,
  npsn TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT '',
  tahun TEXT NOT NULL DEFAULT '2026',
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tabel Log Sinkronisasi Sekolah (Monitoring Aktivitas Multi-Sekolah)
CREATE TABLE IF NOT EXISTS public.arapena_sync_logs (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  npsn TEXT NOT NULL,
  school_name TEXT NOT NULL DEFAULT '',
  actor_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL DEFAULT 'SYNC',
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- MIGRASI KOLOM TAMBAHAN (Aman jika sebelumnya sudah pernah menjalankan skema lama)
ALTER TABLE public.arapena_schools ADD COLUMN IF NOT EXISTS alamat TEXT NOT NULL DEFAULT '';
ALTER TABLE public.arapena_schools ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
ALTER TABLE public.arapena_schools ADD COLUMN IF NOT EXISTS logo TEXT DEFAULT NULL;
ALTER TABLE public.arapena_schools ADD COLUMN IF NOT EXISTS tahun_aktif TEXT NOT NULL DEFAULT '2026';
ALTER TABLE public.arapena_schools ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS tahun TEXT NOT NULL DEFAULT '2026';
ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS laporan_rapor JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS laporan_rapor_meta JSONB DEFAULT NULL;
ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS uploaded_file JSONB DEFAULT NULL;
ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS benahi_saved BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS benahi_saved_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS rkjp JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.arapena_workspaces ADD COLUMN IF NOT EXISTS bosp_config JSONB DEFAULT NULL;

ALTER TABLE public.arapena_settings ADD COLUMN IF NOT EXISTS logo_kabupaten TEXT DEFAULT NULL;
ALTER TABLE public.arapena_settings ADD COLUMN IF NOT EXISTS logo_sidebar TEXT DEFAULT NULL;
ALTER TABLE public.arapena_settings ADD COLUMN IF NOT EXISTS kamus_barang JSONB DEFAULT NULL;
ALTER TABLE public.arapena_settings ADD COLUMN IF NOT EXISTS kamus_arkas JSONB DEFAULT NULL;

ALTER TABLE public.arapena_backup ADD COLUMN IF NOT EXISTS npsn TEXT NOT NULL DEFAULT '';
ALTER TABLE public.arapena_backup ADD COLUMN IF NOT EXISTS school_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.arapena_backup ADD COLUMN IF NOT EXISTS tahun TEXT NOT NULL DEFAULT '2026';

-- INDEKS PERFORMA
CREATE INDEX IF NOT EXISTS idx_arapena_schools_kec ON public.arapena_schools (kec);
CREATE INDEX IF NOT EXISTS idx_arapena_schools_progress ON public.arapena_schools (progress DESC);
CREATE INDEX IF NOT EXISTS idx_arapena_users_npsn ON public.arapena_users (npsn);
CREATE INDEX IF NOT EXISTS idx_arapena_backup_npsn ON public.arapena_backup (npsn);
CREATE INDEX IF NOT EXISTS idx_arapena_sync_logs_npsn_time ON public.arapena_sync_logs (npsn, created_at DESC);

-- TRIGGER UPDATED_AT
CREATE OR REPLACE FUNCTION public.arapena_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_arapena_schools_updated ON public.arapena_schools;
CREATE TRIGGER trg_arapena_schools_updated BEFORE UPDATE ON public.arapena_schools FOR EACH ROW EXECUTE FUNCTION public.arapena_set_updated_at();
DROP TRIGGER IF EXISTS trg_arapena_workspaces_updated ON public.arapena_workspaces;
CREATE TRIGGER trg_arapena_workspaces_updated BEFORE UPDATE ON public.arapena_workspaces FOR EACH ROW EXECUTE FUNCTION public.arapena_set_updated_at();
DROP TRIGGER IF EXISTS trg_arapena_users_updated ON public.arapena_users;
CREATE TRIGGER trg_arapena_users_updated BEFORE UPDATE ON public.arapena_users FOR EACH ROW EXECUTE FUNCTION public.arapena_set_updated_at();
DROP TRIGGER IF EXISTS trg_arapena_settings_updated ON public.arapena_settings;
CREATE TRIGGER trg_arapena_settings_updated BEFORE UPDATE ON public.arapena_settings FOR EACH ROW EXECUTE FUNCTION public.arapena_set_updated_at();
DROP TRIGGER IF EXISTS trg_arapena_backup_updated ON public.arapena_backup;
CREATE TRIGGER trg_arapena_backup_updated BEFORE UPDATE ON public.arapena_backup FOR EACH ROW EXECUTE FUNCTION public.arapena_set_updated_at();

-- VIEW MONITORING & DAFTAR PENGGUNA AMAN
CREATE OR REPLACE VIEW public.arapena_users_safe AS
SELECT id, username, nama, role, npsn, email, aktif, last_login_at, created_at, updated_at
FROM public.arapena_users;

CREATE OR REPLACE VIEW public.v_monitoring_sekolah AS
SELECT
  s.npsn, s.name, s.kec, s.kab, s.prov, s.kepsek, s.akreditasi, s.status, s.progress, s.tahun_aktif,
  COALESCE(jsonb_array_length(w.indicators), 0) AS total_indikator,
  COALESCE(jsonb_array_length(w.benahi), 0) AS total_benahi,
  COALESCE(w.benahi_saved, FALSE) AS benahi_saved,
  COALESCE(jsonb_array_length(w.rkjm), 0) AS total_rkjm,
  COALESCE(jsonb_array_length(w.rkjp), 0) AS total_rkjp,
  COALESCE(jsonb_array_length(w.rkt), 0) AS total_rkt,
  COALESCE(jsonb_array_length(w.arkas), 0) AS total_arkas,
  COALESCE((
    SELECT SUM(COALESCE((item->>'volume')::numeric, 0) * COALESCE((item->>'harga')::numeric, 0))
    FROM jsonb_array_elements(COALESCE(w.arkas, '[]'::jsonb)) AS item
  ), 0) AS total_anggaran_arkas,
  w.updated_at AS workspace_updated_at
FROM public.arapena_schools s
LEFT JOIN public.arapena_workspaces w ON w.npsn = s.npsn;

-- RPC AUTENTIKASI & MANAJEMEN AKUN (PASSWORD BCRYPT)
CREATE OR REPLACE FUNCTION public.arapena_verify_login(p_identifier TEXT, p_password TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_user public.arapena_users%ROWTYPE;
BEGIN
  SELECT * INTO v_user FROM public.arapena_users
  WHERE LOWER(username) = LOWER(TRIM(p_identifier))
     OR (email <> '' AND LOWER(email) = LOWER(TRIM(p_identifier)))
     OR (npsn IS NOT NULL AND npsn = TRIM(p_identifier) AND role = 'Operator Sekolah')
  ORDER BY CASE WHEN LOWER(username) = LOWER(TRIM(p_identifier)) THEN 0 ELSE 1 END
  LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'message', 'Akun tidak ditemukan di database.');
  END IF;
  IF NOT v_user.aktif THEN
    RETURN jsonb_build_object('ok', FALSE, 'message', 'Akun belum aktif atau dinonaktifkan oleh Admin Dinas.');
  END IF;
  IF v_user.password_hash <> crypt(p_password, v_user.password_hash) THEN
    RETURN jsonb_build_object('ok', FALSE, 'message', 'Kata sandi salah.');
  END IF;
  UPDATE public.arapena_users SET last_login_at = NOW() WHERE id = v_user.id;
  RETURN jsonb_build_object('ok', TRUE, 'message', 'Login berhasil.', 'user', jsonb_build_object(
    'id', v_user.id, 'username', v_user.username, 'nama', v_user.nama,
    'role', v_user.role, 'npsn', COALESCE(v_user.npsn, ''), 'email', COALESCE(v_user.email, ''), 'aktif', v_user.aktif
  ));
END;
$$;

CREATE OR REPLACE FUNCTION public.arapena_save_user(
  p_id UUID DEFAULT NULL, p_username TEXT DEFAULT '', p_nama TEXT DEFAULT '',
  p_role TEXT DEFAULT 'Operator Sekolah', p_npsn TEXT DEFAULT NULL,
  p_email TEXT DEFAULT '', p_password TEXT DEFAULT '', p_aktif BOOLEAN DEFAULT TRUE
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_id UUID; v_clean_npsn TEXT;
BEGIN
  IF TRIM(COALESCE(p_username, '')) = '' OR TRIM(COALESCE(p_nama, '')) = '' THEN
    RETURN jsonb_build_object('ok', FALSE, 'message', 'Username dan nama pengguna wajib diisi.');
  END IF;
  v_clean_npsn := NULLIF(TRIM(COALESCE(p_npsn, '')), '');
  IF p_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.arapena_users WHERE id = p_id) THEN
    UPDATE public.arapena_users SET
      username = TRIM(p_username), nama = TRIM(p_nama), role = p_role, npsn = v_clean_npsn,
      email = TRIM(COALESCE(p_email, '')), aktif = COALESCE(p_aktif, TRUE),
      password_hash = CASE WHEN TRIM(COALESCE(p_password, '')) <> '' THEN crypt(p_password, gen_salt('bf')) ELSE password_hash END
    WHERE id = p_id RETURNING id INTO v_id;
  ELSE
    IF TRIM(COALESCE(p_password, '')) = '' THEN
      RETURN jsonb_build_object('ok', FALSE, 'message', 'Kata sandi wajib diisi untuk akun baru.');
    END IF;
    INSERT INTO public.arapena_users (username, nama, role, npsn, email, password_hash, aktif)
    VALUES (TRIM(p_username), TRIM(p_nama), p_role, v_clean_npsn, TRIM(COALESCE(p_email, '')), crypt(p_password, gen_salt('bf')), COALESCE(p_aktif, TRUE))
    ON CONFLICT (username) DO UPDATE SET
      nama = EXCLUDED.nama, role = EXCLUDED.role, npsn = EXCLUDED.npsn, email = EXCLUDED.email, aktif = EXCLUDED.aktif,
      password_hash = CASE WHEN TRIM(COALESCE(p_password, '')) <> '' THEN crypt(p_password, gen_salt('bf')) ELSE public.arapena_users.password_hash END
    RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('ok', TRUE, 'id', v_id, 'message', 'Akun pengguna berhasil disimpan.');
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('ok', FALSE, 'message', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.arapena_delete_user(p_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  DELETE FROM public.arapena_users WHERE id = p_id;
  RETURN jsonb_build_object('ok', TRUE, 'message', 'Akun pengguna dihapus.');
END;
$$;

-- TABEL DEDICATED REFERENSI KODE ARKAS & KODE BARANG MODAL/JASA
CREATE TABLE IF NOT EXISTS public.arapena_kode_arkas (
  id BIGSERIAL PRIMARY KEY,
  kode TEXT NOT NULL,
  snp TEXT NOT NULL DEFAULT '',
  komponen TEXT NOT NULL DEFAULT '',
  jenis TEXT NOT NULL DEFAULT 'Jasa',
  uraian TEXT NOT NULL DEFAULT '',
  satuan TEXT NOT NULL DEFAULT '',
  harga NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.arapena_kode_barang (
  id BIGSERIAL PRIMARY KEY,
  kode_barang TEXT NOT NULL,
  nama_barang TEXT NOT NULL DEFAULT '',
  rekening_belanja TEXT NOT NULL DEFAULT '',
  jenis TEXT NOT NULL DEFAULT 'Jasa',
  satuan TEXT NOT NULL DEFAULT '',
  harga NUMERIC NOT NULL DEFAULT 0,
  kode_arkas TEXT NOT NULL DEFAULT '',
  kategori TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_arapena_kode_arkas_kode ON public.arapena_kode_arkas (kode);
CREATE INDEX IF NOT EXISTS idx_arapena_kode_barang_kode ON public.arapena_kode_barang (kode_barang);
CREATE INDEX IF NOT EXISTS idx_arapena_kode_barang_arkas ON public.arapena_kode_barang (kode_arkas);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.arapena_schools TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.arapena_workspaces TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.arapena_settings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.arapena_backup TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.arapena_sync_logs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.arapena_kode_arkas TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.arapena_kode_barang TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.arapena_users_safe TO anon, authenticated;
GRANT SELECT ON public.v_monitoring_sekolah TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arapena_verify_login(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arapena_save_user(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arapena_delete_user(UUID) TO anon, authenticated;

-- ROW LEVEL SECURITY
ALTER TABLE public.arapena_schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arapena_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arapena_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arapena_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arapena_backup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arapena_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arapena_kode_arkas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arapena_kode_barang ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "arapena_schools_anon_all" ON public.arapena_schools;
CREATE POLICY "arapena_schools_anon_all" ON public.arapena_schools FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "arapena_workspaces_anon_all" ON public.arapena_workspaces;
CREATE POLICY "arapena_workspaces_anon_all" ON public.arapena_workspaces FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "arapena_users_no_direct_access" ON public.arapena_users;
CREATE POLICY "arapena_users_no_direct_access" ON public.arapena_users FOR ALL USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "arapena_settings_anon_all" ON public.arapena_settings;
CREATE POLICY "arapena_settings_anon_all" ON public.arapena_settings FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "arapena_backup_anon_all" ON public.arapena_backup;
CREATE POLICY "arapena_backup_anon_all" ON public.arapena_backup FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "arapena_sync_logs_anon_all" ON public.arapena_sync_logs;
CREATE POLICY "arapena_sync_logs_anon_all" ON public.arapena_sync_logs FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "arapena_kode_arkas_anon_all" ON public.arapena_kode_arkas;
CREATE POLICY "arapena_kode_arkas_anon_all" ON public.arapena_kode_arkas FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "arapena_kode_barang_anon_all" ON public.arapena_kode_barang;
CREATE POLICY "arapena_kode_barang_anon_all" ON public.arapena_kode_barang FOR ALL USING (true) WITH CHECK (true);

-- SEED PENGATURAN & AKUN ADMIN AWAL (Tanpa Data Dummy Sekolah)
INSERT INTO public.arapena_settings (id, tahun, instansi, pengumuman)
VALUES ('global', '2026', 'Dinas Pendidikan', '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.arapena_users (username, nama, role, npsn, email, password_hash, aktif)
VALUES ('admin', 'Administrator Dinas', 'Admin Dinas', NULL, '', crypt('admin123', gen_salt('bf')), TRUE)
ON CONFLICT (username) DO NOTHING;
`;
