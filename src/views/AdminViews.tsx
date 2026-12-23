import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ChevronUp,
  Clock3,
  Edit3,
  LogIn,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AdminSchool,
  AdminSettings,
  AppUserAccount,
  UserRole,
} from '../types/arapena';
import { TAHUN_OPTIONS } from '../data/dictionaries';
import { BrandMark } from '../components/BrandMark';
import { readAndCompressLogo } from '../utils/imageUtils';
import { SaveDatabaseButton } from '../components/SaveDatabaseButton';

interface AdminSekolahViewProps {
  schools: AdminSchool[];
  activeNpsn: string;
  users: AppUserAccount[];
  savingDb?: boolean;
  onSaveDb?: () => void;
  onAddModal: () => void;
  onSwitchSchool: (npsn: string) => void;
  onDeleteSchool: (npsn: string) => void;
  onToggleSchoolStatus?: (npsn: string) => Promise<void> | void;
  onToggleUserActive?: (user: AppUserAccount) => Promise<boolean> | boolean | void;
  onRefreshAdminData?: () => Promise<void> | void;
  onSaveUser: (payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    npsn?: string;
    email?: string;
    password?: string;
    aktif: boolean;
  }) => Promise<boolean> | boolean;
  onDeleteUser: (id: string) => Promise<void> | void;
}

export function AdminSekolahView({
  schools,
  activeNpsn,
  users,
  savingDb = false,
  onSaveDb,
  onAddModal,
  onSwitchSchool,
  onDeleteSchool,
  onToggleSchoolStatus,
  onToggleUserActive,
  onRefreshAdminData,
  onSaveUser,
  onDeleteUser,
}: AdminSekolahViewProps) {
  const [subTab, setSubTab] = useState<'schools' | 'users'>('schools');
  const [query, setQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'inactive' | 'active'>('all');
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // State form manajemen akun pengguna multi-sekolah
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [uUsername, setUUsername] = useState('');
  const [uNama, setUNama] = useState('');
  const [uRole, setURole] = useState<UserRole>('Operator Sekolah');
  const [uNpsn, setUNpsn] = useState(activeNpsn || schools[0]?.npsn || '');
  const [uEmail, setUEmail] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uAktif, setUAktif] = useState(true);
  const [showUserForm, setShowUserForm] = useState(false);
  const [savingUser, setSavingUser] = useState(false);

  const onRefreshRef = useRef(onRefreshAdminData);
  onRefreshRef.current = onRefreshAdminData;

  useEffect(() => {
    void onRefreshRef.current?.();
  }, []);

  const handleManualRefresh = async () => {
    if (!onRefreshAdminData || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshAdminData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleSchool = async (npsn: string) => {
    if (!onToggleSchoolStatus || togglingKey) return;
    setTogglingKey(`sch-${npsn}`);
    try {
      await onToggleSchoolStatus(npsn);
    } finally {
      setTogglingKey(null);
    }
  };

  const handleToggleUser = async (u: AppUserAccount) => {
    if (togglingKey) return;
    setTogglingKey(`usr-${u.id}`);
    try {
      if (onToggleUserActive) {
        await onToggleUserActive(u);
      } else {
        await onSaveUser({
          id: u.id,
          username: u.username,
          nama: u.nama,
          role: u.role,
          npsn: u.role === 'Admin Dinas' ? '' : u.npsn,
          email: u.email,
          password: '',
          aktif: !u.aktif,
        });
      }
    } finally {
      setTogglingKey(null);
    }
  };

  const filtered = schools.filter((s) => {
    const q = query.toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.npsn.toLowerCase().includes(q);
  });

  const inactiveUsers = users.filter((u) => !u.aktif);
  const inactiveSchools = schools.filter((s) => s.status !== 'Aktif');
  const filteredUsers = users.filter((u) => {
    if (userStatusFilter === 'inactive' && u.aktif) return false;
    if (userStatusFilter === 'active' && !u.aktif) return false;
    const q = userQuery.trim().toLowerCase();
    if (!q) return true;
    const schName = schools.find((sc) => sc.npsn === u.npsn)?.name?.toLowerCase() || '';
    return (
      u.username.toLowerCase().includes(q) ||
      u.nama.toLowerCase().includes(q) ||
      (u.npsn || '').toLowerCase().includes(q) ||
      schName.includes(q)
    );
  });

  const uploaded = schools.filter((s) => (s.progress || 0) >= 30).length;

  const resetUserForm = (collapse = false) => {
    setEditingId(undefined);
    setUUsername('');
    setUNama('');
    setURole('Operator Sekolah');
    setUNpsn(activeNpsn || schools[0]?.npsn || '');
    setUEmail('');
    setUPassword('');
    setUAktif(true);
    if (collapse) setShowUserForm(false);
  };

  const handleEditUser = (u: AppUserAccount) => {
    setEditingId(u.id);
    setUUsername(u.username);
    setUNama(u.nama);
    setURole(u.role);
    setUNpsn(u.npsn || activeNpsn || '');
    setUEmail(u.email || '');
    setUPassword('');
    setUAktif(u.aktif);
    setShowUserForm(true);
  };

  const handleUserSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!uUsername.trim() || !uNama.trim()) return;
    setSavingUser(true);
    try {
      const ok = await onSaveUser({
        id: editingId,
        username: uUsername.trim(),
        nama: uNama.trim(),
        role: uRole,
        npsn: uRole === 'Admin Dinas' ? '' : uNpsn.trim(),
        email: uEmail.trim(),
        password: uPassword.trim(),
        aktif: uAktif,
      });
      if (ok) resetUserForm(true);
    } finally {
      setSavingUser(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-xl sidebar-surface text-white p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-brand-200">Panel Admin Dinas</p>
          <h2 className="text-xl font-bold mt-1">Manajemen Satuan Pendidikan</h2>
          <p className="text-xs text-brand-100/85 mt-1">
            Kelola daftar sekolah binaan, pantau NPSN, akreditasi, akun operator, dan masuk ke
            ruang kerja tiap sekolah.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          <button
            type="button"
            onClick={onAddModal}
            className="inline-flex items-center gap-1.5 bg-white text-slate-900 hover:bg-slate-100 font-semibold text-xs px-4 py-2 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Sekolah</span>
          </button>
          {onSaveDb && (
            <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} variant="banner" />
          )}
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Total Sekolah Binaan</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {schools.length}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Sudah Upload Rapor</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {uploaded}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Belum Lengkap</p>
          <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">
            {Math.max(0, schools.length - uploaded)}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Akun Pengguna Terdaftar</p>
          <p className="text-2xl font-bold text-brand-700 font-mono tabular-nums mt-1">
            {users.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {users.length - inactiveUsers.length} aktif ·{' '}
            <span className={inactiveUsers.length > 0 ? 'font-semibold text-amber-700' : ''}>
              {inactiveUsers.length} menunggu/nonaktif
            </span>
          </p>
        </div>
      </div>

      {(inactiveUsers.length > 0 || inactiveSchools.length > 0) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <Clock3 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Konfirmasi &amp; Status Aktivasi Akun Sekolah</p>
              <p className="text-amber-800 mt-0.5">
                Terdapat{' '}
                <span className="font-semibold">{inactiveUsers.length} akun pengguna</span> dan{' '}
                <span className="font-semibold">{inactiveSchools.length} sekolah</span> yang
                berstatus nonaktif atau menunggu konfirmasi aktivasi Admin Dinas.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            {subTab !== 'users' && inactiveUsers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setUserStatusFilter('inactive');
                  setSubTab('users');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Tinjau Akun ({inactiveUsers.length})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Switcher Tab Sekolah vs Akun */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap sm:inline-flex w-full sm:w-auto gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('schools')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'schools'
                ? 'bg-brand-700 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Daftar Sekolah Binaan ({schools.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'users'
                ? 'bg-brand-700 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Akun Pengguna ({users.length})</span>
            {inactiveUsers.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  subTab === 'users'
                    ? 'bg-amber-400 text-slate-900'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {inactiveUsers.length}
              </span>
            )}
          </button>
        </div>

        {onRefreshAdminData && (
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Memuat...' : 'Segarkan Daftar'}</span>
          </button>
        )}
      </div>

      {subTab === 'schools' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">Daftar Sekolah Binaan</h3>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama sekolah atau NPSN..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs outline-none focus:border-brand-600"
              />
            </div>
          </div>
          <div className="md:hidden divide-y divide-slate-200">
            {filtered.map((s, i) => {
              const isSchActive = s.status === 'Aktif';
              const isPendingSch = s.status === 'Menunggu Konfirmasi';
              const isToggling = togglingKey === `sch-${s.npsn}`;
              return (
                <div key={s.npsn} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono font-semibold text-slate-500">#{i + 1}</span>
                        <span className="font-mono font-semibold text-slate-700">{s.npsn}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-semibold text-slate-700">Akred. {s.akreditasi}</span>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            isSchActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : isPendingSch
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {s.status || 'Aktif'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-0.5 break-words">
                        {s.name}
                        {s.npsn === activeNpsn && (
                          <span className="text-[11px] font-medium text-brand-700 ml-1.5">
                            · Sedang aktif
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-bold text-brand-700 shrink-0">
                      {s.progress || 0}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                    <div className="min-w-0">
                      <span className="text-slate-400 block">Kecamatan</span>
                      <span className="truncate block">{s.kec || '-'}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-slate-400 block">Kepala Sekolah</span>
                      <span className="truncate block">{s.kepsek || '-'}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {onToggleSchoolStatus && (
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => void handleToggleSchool(s.npsn)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                          isSchActive
                            ? 'border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {isSchActive ? (
                          <>
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>Nonaktifkan</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Aktifkan</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSwitchSchool(s.npsn)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Masuk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSchool(s.npsn)}
                      className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus sekolah"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
            {!filtered.length && (
              <p className="px-4 py-8 text-center text-xs text-slate-400">
                Belum ada sekolah binaan yang cocok.
              </p>
            )}
          </div>
          <div className="hidden md:block overflow-auto max-h-[68vh]">
            <table className="w-full min-w-[920px] table-fixed text-sm text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-600 shadow-[inset_0_-1px_0_#e2e8f0]">
                <tr>
                  <th className="px-2 py-3 text-center w-[4%]">No</th>
                  <th className="px-3 py-3 w-[10%]">NPSN</th>
                  <th className="px-3 py-3 w-[22%]">Nama Sekolah</th>
                  <th className="px-3 py-3 w-[13%]">Kecamatan</th>
                  <th className="px-3 py-3 w-[14%]">Kepala Sekolah</th>
                  <th className="px-2 py-3 text-center w-[7%]">Akred</th>
                  <th className="px-2 py-3 text-center w-[11%]">Status Akun</th>
                  <th className="px-2 py-3 text-right w-[7%]">Progres</th>
                  <th className="px-3 py-3 text-right w-[12%]">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((s, i) => {
                  const isSchActive = s.status === 'Aktif';
                  const isPendingSch = s.status === 'Menunggu Konfirmasi';
                  const isToggling = togglingKey === `sch-${s.npsn}`;
                  return (
                    <tr key={s.npsn} className="hover:bg-slate-50 align-top">
                      <td className="px-2 py-3 text-center text-xs font-mono text-slate-500 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-slate-700 break-words">
                        {s.npsn}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold text-slate-900 break-words text-justify">
                        {s.name}
                        {s.npsn === activeNpsn && (
                          <span className="text-[11px] font-medium text-brand-700 ml-2">
                            · Sedang aktif
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 break-words text-justify">
                        {s.kec || '-'}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 break-words text-justify">
                        {s.kepsek || '-'}
                      </td>
                      <td className="px-2 py-3 text-center text-xs font-semibold text-slate-700">
                        {s.akreditasi}
                      </td>
                      <td className="px-2 py-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            isSchActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : isPendingSch
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {isPendingSch ? 'Menunggu' : s.status || 'Aktif'}
                        </span>
                      </td>
                      <td className="px-2 py-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900">
                        {s.progress || 0}%
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {onToggleSchoolStatus && (
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => void handleToggleSchool(s.npsn)}
                              title={isSchActive ? 'Nonaktifkan akun sekolah' : 'Aktifkan akun sekolah'}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer disabled:opacity-60 ${
                                isSchActive
                                  ? 'border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              }`}
                            >
                              {isSchActive ? (
                                <>
                                  <ShieldOff className="w-3 h-3" />
                                  <span>Nonaktif</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>Aktifkan</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSwitchSchool(s.npsn)}
                            title="Masuk ke ruang kerja sekolah"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-[11px] font-semibold cursor-pointer"
                          >
                            <LogIn className="w-3 h-3" />
                            <span>Masuk</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSchool(s.npsn)}
                            className="p-1 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Hapus sekolah"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!filtered.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-xs text-slate-400">
                      Belum ada sekolah binaan yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Panel Tambah / Edit Akun (default minimize) */}
          {showUserForm ? (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-brand-700" />
                  <span>{editingId ? 'Edit Akun Pengguna' : 'Tambah Akun Sekolah'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => resetUserForm(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Batal & Tutup' : 'Tutup Form'}</span>
                </button>
              </div>

              <form
                onSubmit={(e) => void handleUserSubmit(e)}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username / Kode Login
                  </label>
                  <input
                    type="text"
                    value={uUsername}
                    onChange={(e) => setUUsername(e.target.value)}
                    placeholder="Contoh: 20504760 atau operator_sd1"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono outline-none focus:border-brand-600"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={uNama}
                    onChange={(e) => setUNama(e.target.value)}
                    placeholder="Nama operator / kepala sekolah"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-brand-600"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                  <select
                    value={uRole}
                    onChange={(e) => setURole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white outline-none focus:border-brand-600"
                  >
                    <option value="Operator Sekolah">Operator Sekolah</option>
                    <option value="Kepala Sekolah">Kepala Sekolah</option>
                    <option value="Admin Dinas">Admin Dinas</option>
                  </select>
                </div>

                {uRole !== 'Admin Dinas' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Sekolah (NPSN)
                    </label>
                    <select
                      value={uNpsn}
                      onChange={(e) => setUNpsn(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white outline-none focus:border-brand-600"
                    >
                      <option value="">-- Pilih Sekolah --</option>
                      {schools.map((sc) => (
                        <option key={sc.npsn} value={sc.npsn}>
                          {sc.npsn} — {sc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email (Opsional)
                  </label>
                  <input
                    type="email"
                    value={uEmail}
                    onChange={(e) => setUEmail(e.target.value)}
                    placeholder="operator@sekolah.sch.id"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-brand-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingId ? 'Kata Sandi Baru (Kosongkan jika tetap)' : 'Kata Sandi'}
                  </label>
                  <input
                    type="password"
                    value={uPassword}
                    onChange={(e) => setUPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:border-brand-600"
                    required={!editingId}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={uAktif}
                      onChange={(e) => setUAktif(e.target.checked)}
                      className="w-4 h-4 accent-brand-700 rounded"
                    />
                    <span>Akun aktif (izinkan masuk)</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resetUserForm(true)}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingUser}
                      className="inline-flex items-center justify-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {savingUser ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Buat Akun'}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          ) : null}

          {/* Tabel Daftar Akun (Penuh saat form minimize) */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Daftar Akun Pengguna Sekolah</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Konfirmasi aktivasi akun pendaftar baru serta aktif/nonaktifkan akses login sekolah.
                  </p>
                </div>
                {!showUserForm && (
                  <button
                    type="button"
                    onClick={() => {
                      resetUserForm(false);
                      setShowUserForm(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Tambah Akun</span>
                  </button>
                )}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 gap-1 self-start">
                  {(
                    [
                      { key: 'all', label: `Semua (${users.length})` },
                      { key: 'inactive', label: `Menunggu / Nonaktif (${inactiveUsers.length})` },
                      { key: 'active', label: `Aktif (${users.length - inactiveUsers.length})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setUserStatusFilter(item.key)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        userStatusFilter === item.key
                          ? 'bg-white text-brand-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Cari username, nama, atau NPSN..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs outline-none focus:border-brand-600"
                  />
                </div>
              </div>
            </div>

            <div className="md:hidden divide-y divide-slate-200">
              {filteredUsers.map((u) => {
                const matchedSchool = schools.find((sc) => sc.npsn === u.npsn);
                const isPending = !u.aktif && matchedSchool?.status === 'Menunggu Konfirmasi';
                const isToggling = togglingKey === `usr-${u.id}`;
                return (
                  <div key={u.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-slate-900 break-all">{u.username}</p>
                        <p className="font-semibold text-slate-800 mt-0.5 break-words">{u.nama}</p>
                        {u.email && <p className="text-[11px] text-slate-500 break-all">{u.email}</p>}
                      </div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                          u.aktif
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isPending
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {u.aktif ? 'Aktif' : isPending ? 'Menunggu Konfirmasi' : 'Nonaktif'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                        <UserCheck className="w-3 h-3" />
                        {u.role}
                      </span>
                      <span className="text-slate-600 min-w-0 text-right">
                        {u.npsn ? `${u.npsn}${matchedSchool ? ` · ${matchedSchool.name}` : ''}` : 'Semua Sekolah'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1.5 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => void handleToggleUser(u)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold cursor-pointer disabled:opacity-60 ${
                          u.aktif
                            ? 'border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {u.aktif ? (
                          <>
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>Nonaktifkan</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Aktifkan</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditUser(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-slate-700 bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteUser(u.id)}
                        className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Hapus akun"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {!filteredUsers.length && (
                <p className="px-4 py-8 text-center text-slate-400">
                  {users.length
                    ? 'Tidak ada akun yang cocok dengan filter pencarian.'
                    : 'Belum ada akun terdaftar. Klik tombol “Tambah Akun” untuk membuat akun baru.'}
                </p>
              )}
            </div>

            <div className="hidden md:block overflow-auto max-h-[68vh]">
              <table className="w-full min-w-[780px] text-xs text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 font-semibold shadow-[inset_0_-1px_0_#e2e8f0]">
                  <tr>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Nama &amp; Email</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Sekolah (NPSN)</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredUsers.map((u) => {
                    const matchedSchool = schools.find((sc) => sc.npsn === u.npsn);
                    const isPending = !u.aktif && matchedSchool?.status === 'Menunggu Konfirmasi';
                    const isToggling = togglingKey === `usr-${u.id}`;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                          {u.username}
                        </td>
                        <td className="px-4 py-3 text-justify">
                          <p className="font-semibold text-slate-900">{u.nama}</p>
                          {u.email && <p className="text-[11px] text-slate-500">{u.email}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                            <UserCheck className="w-3 h-3" />
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-justify">
                          {u.npsn ? (
                            <div>
                              <p className="font-mono text-slate-700">{u.npsn}</p>
                              {matchedSchool && (
                                <p className="text-[11px] text-slate-500 text-justify">
                                  {matchedSchool.name}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Semua Sekolah</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                              u.aktif
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : isPending
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {u.aktif ? 'Aktif' : isPending ? 'Menunggu Konfirmasi' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => void handleToggleUser(u)}
                              title={u.aktif ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer disabled:opacity-60 ${
                                u.aktif
                                  ? 'border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              }`}
                            >
                              {u.aktif ? (
                                <>
                                  <ShieldOff className="w-3 h-3" />
                                  <span>Nonaktifkan</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>Aktifkan</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditUser(u)}
                              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                              title="Edit akun"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteUser(u.id)}
                              className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hapus akun"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!filteredUsers.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        {users.length
                          ? 'Tidak ada akun yang cocok dengan filter pencarian.'
                          : 'Belum ada akun terdaftar. Klik tombol “Tambah Akun” untuk membuat akun baru.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminMonitoringViewProps {
  schools: AdminSchool[];
  savingDb?: boolean;
  onSaveDb?: () => void;
  onSwitchSchool: (npsn: string) => void;
}

export function AdminMonitoringView({
  schools,
  savingDb = false,
  onSaveDb,
  onSwitchSchool,
}: AdminMonitoringViewProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Monitoring Progres PBD Lintas Sekolah</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pantau kelengkapan Identifikasi, Benahi, RKJM, RKJP, RKT, dan ARKAS seluruh sekolah binaan.
          </p>
        </div>
        {onSaveDb && <SaveDatabaseButton onClick={onSaveDb} saving={savingDb} />}
      </div>

      <div className="space-y-4">
        {schools.length ? (
          schools.map((s) => {
            const pct = Math.min(100, Math.max(0, s.progress || 0));
            return (
              <div
                key={s.npsn}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
              >
                <div className="flex flex-wrap items-start sm:items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 break-words">{s.name}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      NPSN {s.npsn} · Kec. {s.kec || '-'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold font-mono tabular-nums text-brand-700">
                      {pct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onSwitchSchool(s.npsn)}
                      className="text-xs font-semibold text-slate-700 hover:text-brand-700 underline cursor-pointer"
                    >
                      Buka
                    </button>
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] duration-250 ease-out ${
                      pct >= 80
                        ? 'bg-emerald-600'
                        : pct >= 30
                          ? 'bg-brand-700'
                          : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })
        ) : (
          <p className="text-xs text-slate-400 text-center py-8">
            Belum ada sekolah binaan untuk dimonitor.
          </p>
        )}
      </div>
    </div>
  );
}

interface AdminPengaturanViewProps {
  settings: AdminSettings;
  savingDb?: boolean;
  onSave: (next: AdminSettings) => void;
}

export function AdminPengaturanView({
  settings,
  savingDb = false,
  onSave,
}: AdminPengaturanViewProps) {
  const [form, setForm] = useState<AdminSettings>(settings);
  const [logoError, setLogoError] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const [sidebarLogoBusy, setSidebarLogoBusy] = useState(false);
  const sidebarLogoInputRef = useRef<HTMLInputElement | null>(null);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError('');
    setLogoBusy(true);
    try {
      const dataUrl = await readAndCompressLogo(file);
      const next: AdminSettings = {
        ...form,
        tahun: form.tahun.trim() || '2026',
        instansi: form.instansi.trim(),
        pengumuman: form.pengumuman.trim(),
        logoKabupaten: dataUrl,
        logoSidebar: form.logoSidebar,
      };
      setForm(next);
      onSave(next);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal mengunggah logo kabupaten.');
    } finally {
      setLogoBusy(false);
    }
  };

  const handleRemoveLogo = () => {
    setLogoError('');
    const next: AdminSettings = {
      ...form,
      tahun: form.tahun.trim() || '2026',
      instansi: form.instansi.trim(),
      pengumuman: form.pengumuman.trim(),
      logoKabupaten: undefined,
      logoSidebar: form.logoSidebar,
    };
    setForm(next);
    onSave(next);
  };

  const handleSidebarLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError('');
    setSidebarLogoBusy(true);
    try {
      const dataUrl = await readAndCompressLogo(file);
      const next: AdminSettings = {
        ...form,
        tahun: form.tahun.trim() || '2026',
        instansi: form.instansi.trim(),
        pengumuman: form.pengumuman.trim(),
        logoKabupaten: form.logoKabupaten,
        logoSidebar: dataUrl,
      };
      setForm(next);
      onSave(next);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal mengunggah logo sidebar.');
    } finally {
      setSidebarLogoBusy(false);
    }
  };

  const handleRemoveSidebarLogo = () => {
    setLogoError('');
    const next: AdminSettings = {
      ...form,
      tahun: form.tahun.trim() || '2026',
      instansi: form.instansi.trim(),
      pengumuman: form.pengumuman.trim(),
      logoKabupaten: form.logoKabupaten,
      logoSidebar: undefined,
    };
    setForm(next);
    onSave(next);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      tahun: form.tahun.trim() || '2026',
      instansi: form.instansi.trim(),
      pengumuman: form.pengumuman.trim(),
      logoKabupaten: form.logoKabupaten,
      logoSidebar: form.logoSidebar,
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 max-w-3xl animate-fade-in">
      <h2 className="text-base font-bold text-slate-900">Pengaturan Sistem Dinas</h2>
      <p className="text-xs text-slate-500 mt-0.5 mb-5">
        Konfigurasi global yang berlaku bagi seluruh satuan pendidikan binaan.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Upload Logo Kabupaten */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200">
          <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 overflow-hidden p-1.5">
            <BrandMark
              className="w-16 h-16"
              logo={form.logoKabupaten}
              alt="Logo Kabupaten"
            />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Logo Kabupaten / Pemerintah Daerah</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Ditampilkan pada bagian paling atas sampul Dokumen PBD seluruh sekolah (PNG, JPG, WebP, atau SVG).
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={logoBusy}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5 text-brand-700" />
                <span>
                  {logoBusy
                    ? 'Memproses...'
                    : form.logoKabupaten
                      ? 'Ganti Logo Kabupaten'
                      : 'Upload Logo Kabupaten'}
                </span>
              </button>
              {form.logoKabupaten && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Logo</span>
                </button>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => void handleLogoUpload(e)}
              />
            </div>
            {logoError && (
              <p className="text-xs font-medium text-rose-700 pt-0.5">{logoError}</p>
            )}
          </div>
        </div>

        {/* Upload Logo Sidebar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200">
          <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden p-1.5">
            <BrandMark
              className="w-16 h-16"
              logo={form.logoSidebar}
              alt="Logo Sidebar"
              white={true}
            />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Logo Sidebar Aplikasi</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Ditampilkan di bagian atas panel navigasi sidebar jika sekolah belum mengunggah logo mandiri.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={sidebarLogoBusy}
                onClick={() => sidebarLogoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5 text-brand-700" />
                <span>
                  {sidebarLogoBusy
                    ? 'Memproses...'
                    : form.logoSidebar
                      ? 'Ganti Logo Sidebar'
                      : 'Upload Logo Sidebar'}
                </span>
              </button>
              {form.logoSidebar && (
                <button
                  type="button"
                  onClick={handleRemoveSidebarLogo}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Logo</span>
                </button>
              )}
              <input
                ref={sidebarLogoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => void handleSidebarLogoUpload(e)}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tahun Anggaran Aktif
            </label>
            <select
              value={form.tahun}
              onChange={(e) => setForm({ ...form, tahun: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums bg-white outline-none focus:border-brand-600 cursor-pointer"
            >
              {(TAHUN_OPTIONS.includes(form.tahun)
                ? TAHUN_OPTIONS
                : [...TAHUN_OPTIONS, form.tahun].sort()
              ).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Instansi Dinas
            </label>
            <input
              type="text"
              value={form.instansi}
              onChange={(e) => setForm({ ...form, instansi: e.target.value })}
              placeholder="Contoh: Dinas Pendidikan"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Pengumuman untuk Sekolah
          </label>
          <textarea
            rows={3}
            value={form.pengumuman}
            onChange={(e) => setForm({ ...form, pengumuman: e.target.value })}
            placeholder="Contoh: Batas akhir unggah RKT & ARKAS adalah 30 November 2026."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600"
          />
        </div>
        <div className="pt-2 flex justify-end">
          <SaveDatabaseButton
            type="submit"
            onClick={() => {}}
            saving={savingDb}
            label="Simpan"
          />
        </div>
      </form>
    </div>
  );
}
