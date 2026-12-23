import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  ClipboardList,
  DatabaseBackup,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  Flag,
  LayoutGrid,
  ListChecks,
  Lock,
  LogOut,
  Package,
  School,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import type { AdminSettings, PageId, SchoolProfile } from '../types/arapena';
import { ROLE_ALLOWED_PAGES } from '../data/dictionaries';
import { isSchoolProfileComplete } from '../utils/schoolValidation';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  activePage: PageId;
  school: SchoolProfile;
  adminSettings?: AdminSettings;
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
  onToggleCollapse?: () => void;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
}

const MAIN_NAV: Array<{ id: PageId; label: string; icon: typeof LayoutGrid }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'sekolah', label: 'Profil Sekolah', icon: School },
  { id: 'upload', label: 'Upload Rapor', icon: Upload },
  { id: 'laporan-rapor', label: 'Laporan Rapor', icon: TrendingUp },
  { id: 'analisis', label: 'Hasil Analisis', icon: BarChart3 },
  { id: 'benahi', label: 'Benahi', icon: SlidersHorizontal },
  { id: 'rkjm', label: 'RKJM', icon: Flag },
  { id: 'rkjp', label: 'RKJP', icon: ClipboardList },
  { id: 'rkt', label: 'RKT', icon: ListChecks },
  { id: 'arkas', label: 'ARKAS', icon: FileSpreadsheet },
  { id: 'laporan', label: 'Laporan', icon: FileBarChart },
  { id: 'dokumen', label: 'Dokumen PBD', icon: FileText },
  { id: 'cadangan', label: 'Backup', icon: DatabaseBackup },
];

const ADMIN_SIDEBAR_NAV: Array<{ id: PageId; label: string; icon: typeof LayoutGrid }> = [
  { id: 'dashboard', label: 'Dashboard Dinas', icon: LayoutGrid },
  { id: 'admin-sekolah', label: 'Manajemen Sekolah', icon: Building2 },
  { id: 'admin-monitoring', label: 'Monitoring PBD', icon: Activity },
  { id: 'admin-arkas', label: 'Referensi Kode ARKAS', icon: BookOpen },
  { id: 'admin-barang', label: 'Kode Barang Modal & Jasa', icon: Package },
  { id: 'admin-pengaturan', label: 'Pengaturan Sistem', icon: Settings },
  { id: 'cadangan', label: 'Backup & Cadangan', icon: DatabaseBackup },
];

export function Sidebar({
  activePage,
  school,
  adminSettings,
  open,
  collapsed,
  onClose,
  onNavigate,
  onLogout,
}: SidebarProps) {
  const allowed = ROLE_ALLOWED_PAGES[school.role] || ROLE_ALLOWED_PAGES['Operator Sekolah'];
  const uploadLocked = !isSchoolProfileComplete(school);

  const navItems = school.role === 'Admin Dinas'
    ? ADMIN_SIDEBAR_NAV
    : MAIN_NAV.filter((item) => allowed.includes(item.id));

  const isAdmin = school.role === 'Admin Dinas';
  const instansiName = adminSettings?.instansi?.trim() || 'Dinas Pendidikan';
  const displayName = isAdmin ? instansiName : (school.name || 'Profil Sekolah Belum Diisi');
  const hasCustomLogo = isAdmin
    ? Boolean(adminSettings?.logoKabupaten || adminSettings?.logoSidebar)
    : Boolean(school.logo);
  const activeLogo = isAdmin
    ? adminSettings?.logoKabupaten || adminSettings?.logoSidebar
    : school.logo || adminSettings?.logoSidebar || adminSettings?.logoKabupaten;

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden={!open}
        className={`fixed inset-0 bg-slate-900/45 z-40 lg:hidden no-print transition-opacity duration-200 ease-out ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        className={`fixed top-0 left-0 z-50 h-dvh max-h-dvh sidebar-surface text-brand-100 transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform flex flex-col no-print ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } w-64 ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 overflow-hidden ${
                hasCustomLogo ? 'bg-white border border-white/30 p-0.5' : 'bg-white/10 border border-white/15'
              }`}
            >
              <BrandMark
                className="w-7 h-7"
                logo={activeLogo}
                alt={displayName}
                white={!hasCustomLogo}
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-base font-bold tracking-tight text-white leading-tight">
                  ARAPENA
                </span>
                <span className="block text-[10.5px] text-brand-200/85 leading-tight mt-0.5 whitespace-nowrap">
                  {school.role === 'Admin Dinas' ? 'Admin Dinas Pendidikan' : 'Analisis Rapor Pendidikan'}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden text-brand-200 hover:text-white p-1.5 rounded-lg"
              aria-label="Tutup navigasi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-4 px-3 space-y-1 text-sm font-medium">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const isLocked = item.id === 'upload' && uploadLocked;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                title={
                  collapsed
                    ? item.label
                    : isLocked
                      ? 'Lengkapi Profil Sekolah terlebih dahulu untuk membuka menu Upload Rapor'
                      : undefined
                }
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-[background-color,color,transform] duration-150 ease-out whitespace-nowrap cursor-pointer ${
                  collapsed ? 'justify-center px-2' : 'hover:translate-x-0.5'
                } ${
                  isLocked
                    ? 'text-brand-200/65 hover:bg-white/6 hover:text-brand-100'
                    : isActive
                      ? 'bg-white/16 text-white font-semibold shadow-xs'
                      : 'text-brand-200/90 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && isLocked && <Lock className="w-3.5 h-3.5 ml-auto text-brand-200/75 shrink-0" />}
              </button>
            );
          })}
        </nav>

        <div className="p-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-white/10 space-y-2.5 shrink-0">
          {!collapsed && (
            <div className="px-3 py-2.5 rounded-lg bg-white/6 border border-white/10">
              <p className="text-xs font-semibold text-white truncate">
                {displayName}
              </p>
              {!isAdmin && school.npsn && (
                <p className="text-[11px] text-brand-200/80 mt-0.5 font-mono tabular-nums leading-snug">
                  NPSN {school.npsn}
                </p>
              )}
              <p className="text-[11px] text-brand-200/80 mt-0.5 leading-snug">
                {isAdmin ? 'Administrator Dinas' : school.role}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            title={collapsed ? 'Keluar' : undefined}
            className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-white/15 text-xs font-semibold text-brand-100 hover:bg-white/10 hover:text-white transition-colors cursor-pointer ${
              collapsed ? 'px-2' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
