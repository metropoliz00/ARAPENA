import { Calendar, Menu } from 'lucide-react';
import type { PageId, UserRole } from '../types/arapena';
import { PAGE_META, TAHUN_OPTIONS } from '../data/dictionaries';

interface HeaderProps {
  activePage: PageId;
  role: UserRole;
  schoolName: string;
  tahun: string;
  onChangeTahun: (tahun: string) => void;
  onOpenSidebar: () => void;
  onToggleSidebar: () => void;
}

export function Header({
  activePage,
  role,
  schoolName,
  tahun,
  onChangeTahun,
  onOpenSidebar,
  onToggleSidebar,
}: HeaderProps) {
  const baseMeta = PAGE_META[activePage];
  const title =
    activePage === 'rkt'
      ? `RKT ${tahun}`
      : activePage === 'rkjp'
        ? `RKJP ${tahun}`
        : baseMeta.title;
  const subtitle =
    activePage === 'arkas'
      ? `Rincian anggaran kegiatan sumber dana BOSP Reguler Tahun ${tahun}`
      : baseMeta.subtitle;

  const yearOptions = TAHUN_OPTIONS.includes(tahun)
    ? TAHUN_OPTIONS
    : [...TAHUN_OPTIONS, tahun].sort();

  return (
    <header className="sticky top-0 z-30 bg-white/98 border-b border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.03)] px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 no-print">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Buka navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden lg:flex p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Ciutkan atau bentangkan sidebar"
          title="Ciutkan / Bentangkan Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
            {schoolName && (
              <>
                <span className="hidden sm:inline truncate max-w-[200px]">{schoolName}</span>
                <span className="hidden sm:inline text-slate-300">/</span>
              </>
            )}
            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">{title}</h1>
          </div>
          <p className="text-xs text-slate-500 truncate hidden md:block">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
        <label
          htmlFor="global-tahun-select"
          className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-slate-300 transition-colors"
        >
          <Calendar className="w-3.5 h-3.5 text-brand-700 shrink-0" />
          <span className="hidden sm:inline text-xs font-medium text-slate-500">Tahun</span>
          <select
            id="global-tahun-select"
            value={tahun}
            onChange={(e) => onChangeTahun(e.target.value)}
            aria-label="Pilih Tahun Anggaran"
            className="bg-transparent text-xs font-mono font-semibold text-slate-900 tabular-nums outline-none cursor-pointer pr-0.5"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </label>

        <span className="hidden md:inline text-xs font-medium text-slate-600 whitespace-nowrap">
          {role}
        </span>
      </div>
    </header>
  );
}
