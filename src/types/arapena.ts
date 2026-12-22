export type UserRole = 'Operator Sekolah' | 'Kepala Sekolah' | 'Admin Dinas';

export type PageId =
  | 'dashboard'
  | 'sekolah'
  | 'upload'
  | 'analisis'
  | 'benahi'
  | 'rkjm'
  | 'rkjp'
  | 'rkt'
  | 'arkas'
  | 'laporan'
  | 'laporan-rapor'
  | 'dokumen'
  | 'cadangan'
  | 'admin-sekolah'
  | 'admin-monitoring'
  | 'admin-arkas'
  | 'admin-barang'
  | 'admin-pengaturan';

export type ReportType = 'ringkasan' | 'laporan-rapor' | 'indikator' | 'benahi' | 'arkas';

export type StatusFilter = 'ALL' | 'Baik' | 'Sedang' | 'Kurang';

export type JenisBelanja = 'Jasa' | 'Modal' | 'Pegawai';

export type ArkasAkunBelanja = 'Operasional' | 'Alat dan Mesin' | 'Aset';

export type SumberDanaArkas = 'BOSP Reguler' | 'BOSP Kinerja' | 'BOSP Daerah' | 'Lainnya';

export type StandarNasionalKode = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08';

export interface StandarNasionalInfo {
  kode: StandarNasionalKode;
  singkat: string;
  nama: string;
  deskripsi: string;
}

export type PrioritasLevel = 'Tinggi' | 'Sedang' | 'Rendah';

export type BenahiStatus = 'Direncanakan' | 'Berjalan' | 'Selesai';

export type BenahiBiayaMode = 'Semua' | 'Berbiaya' | 'Tidak Berbiaya';

export type SchoolStatusType = 'Negeri' | 'Swasta';

export interface BospConfig {
  statusSekolah: SchoolStatusType;
  jumlahSiswa: number;
  satuanBiaya: number;
  paguTotal: number;
  persenJasa: number;
  persenModal: number;
  persenPegawai: number;
  minBukuPct: number;
  maksSarprasPct: number;
}

export interface SchoolProfile {
  name: string;
  npsn: string;
  kec: string;
  kab: string;
  prov: string;
  kepsek: string;
  nipKepsek: string;
  komite: string;
  pengawas?: string;
  nipPengawas?: string;
  role: UserRole;
  akreditasi: 'A' | 'B' | 'C';
  alamat?: string;
  email?: string;
  logo?: string;
}

export interface IndicatorItem {
  kode: string;
  nama: string;
  skor: number;
  satuan: string;
  status: string;
  akar: string;
  kegiatanBenahi?: string;
  inspirasi?: string;
  skorLalu?: number;
  perubahan?: number;
  perubahanTeks?: string;
  arahPerubahan?: 'naik' | 'turun' | 'tetap';
  rentangNilai?: string;
  definisiCapaian?: string;
}

export interface BenahiItem {
  id: number;
  indikator: string;
  akar: string;
  program: string;
  inspirasi: string;
  selectedInspirasi?: string;
  standarKode?: StandarNasionalKode;
  tautan: string;
  prioritas: PrioritasLevel;
  status: BenahiStatus;
  pilihanBiaya?: BenahiBiayaMode;
}

export interface RkjmItem {
  id: number;
  identifikasi: string;
  akar: string;
  kegiatan: string;
  penjelasan: string;
  y25: boolean;
  p25: number;
  y26: boolean;
  p26: number;
  y27: boolean;
  p27: number;
  y28: boolean;
  p28: number;
}

export interface RkjpItem {
  id: number;
  identifikasi: string;
  akar: string;
  kegiatan: string;
  penjelasan: string;
  biaya: 'Ya' | 'Tidak';
  kategoriBiaya?: 'TIDAK BERBIAYA' | 'BERBIAYA';
  standarKode?: StandarNasionalKode;
  kodeArkas?: string;
  kodeBarang?: string;
  rekeningBelanja?: string;
}

export interface RktItem {
  id: number;
  identifikasi: string;
  kodeIndikator?: string;
  namaIndikator?: string;
  skorCapaian?: string;
  capaian?: string;
  perubahanSkor?: string;
  akar: string;
  sumberData?: string;
  kegiatan: string;
  penjelasan: string;
  biaya: 'Ya' | 'Tidak';
  kategoriBiaya?: 'TIDAK BERBIAYA' | 'BERBIAYA';
  standarKode?: StandarNasionalKode;
  namaSnp?: string;
  kodeArkas: string;
  kegiatanArkas?: string;
  kodeBarang?: string;
  rekeningBelanja?: string;
  waktu: string;
  pj: string;
  sumberDana: string;
}

export interface ArkasItem {
  id: number;
  standarKode?: StandarNasionalKode;
  kodeArkas: string;
  kegiatan: string;
  penjelasan: string;
  kegiatanArkas: string;
  kodeBarang: string;
  rekeningBelanja?: string;
  sumberDana?: SumberDanaArkas | string;
  jenisBelanja: JenisBelanja;
  uraian: string;
  bulan: string;
  volume: number;
  satuan: string;
  harga: number;
}

export interface AdminSchool {
  npsn: string;
  name: string;
  kec: string;
  kepsek: string;
  akreditasi: 'A' | 'B' | 'C';
  status: string;
  progress: number;
  logo?: string;
  updatedAt?: string;
}

export interface UploadedFileInfo {
  name: string;
  size?: number;
  uploadedAt: string;
}

export interface LaporanRaporMeta {
  sheetName?: string;
  tahunIni?: string;
  tahunLalu?: string;
}

export interface SchoolWorkspace {
  tahun?: string;
  indicators: IndicatorItem[];
  laporanRapor?: IndicatorItem[];
  laporanRaporMeta?: LaporanRaporMeta;
  uploadedFile?: UploadedFileInfo;
  benahi: BenahiItem[];
  benahiSaved?: boolean;
  benahiSavedAt?: string;
  rkjm: RkjmItem[];
  rkjp?: RkjpItem[];
  rkt: RktItem[];
  arkas: ArkasItem[];
  bospConfig?: BospConfig;
  logo?: string;
  updatedAt?: string;
}

export interface AdminSettings {
  tahun: string;
  instansi: string;
  pengumuman: string;
  logoKabupaten?: string;
  logoSidebar?: string;
}

export interface AppState {
  school: SchoolProfile;
  indicators: IndicatorItem[];
  laporanRapor?: IndicatorItem[];
  laporanRaporMeta?: LaporanRaporMeta;
  uploadedFile?: UploadedFileInfo;
  benahi: BenahiItem[];
  benahiSaved?: boolean;
  benahiSavedAt?: string;
  rkjm: RkjmItem[];
  rkjp: RkjpItem[];
  rkt: RktItem[];
  arkas: ArkasItem[];
  bospConfig?: BospConfig;
  adminSchools: AdminSchool[];
  schoolDataMap: Record<string, SchoolWorkspace>;
  users?: AppUserAccount[];
  adminSettings: AdminSettings;
  lastUpdated?: string;
}

export interface AppUserAccount {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  npsn: string;
  email?: string;
  aktif: boolean;
  lastLoginAt?: string;
  updatedAt?: string;
}

export interface SupabaseSyncLog {
  id: number;
  npsn: string;
  schoolName: string;
  actorName: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface KamusArkasItem {
  kode: string;
  kodeBarang?: string;
  snp: string;
  komponen: string;
  jenis: JenisBelanja;
  uraian: string;
  satuan?: string;
  harga?: number;
}

export interface KamusBarangItem {
  kodeBarang: string;
  namaBarang: string;
  rekeningBelanja?: string;
  jenis: JenisBelanja;
  satuan?: string;
  harga?: number;
  kodeArkas?: string;
  kategori?: string;
}

export interface KamusIndikatorItem {
  kode: string;
  dimensi: string;
  nama: string;
  deskripsi: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  autoSync: boolean;
  mode: 'normalized' | 'backup';
}

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

