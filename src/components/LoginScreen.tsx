import { useState, type FormEvent } from 'react';
import { Clock3, Eye, EyeOff, Info } from 'lucide-react';
import type { UserRole } from '../types/arapena';
import { BrandMark } from './BrandMark';

type RegisterResult =
  | boolean
  | { ok: boolean; message?: string; savedToDb?: boolean; pendingApproval?: boolean };

interface LoginScreenProps {
  schoolLogo?: string;
  schoolName?: string;
  onLogin: (username: string, password: string, role?: UserRole) => void;
  onRegister: (payload: {
    namaSekolah: string;
    npsn: string;
    role: UserRole;
    username: string;
    password: string;
    confirmPassword: string;
  }) => RegisterResult | Promise<RegisterResult>;
}

export function LoginScreen({ schoolLogo, schoolName, onLogin, onRegister }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [regNama, setRegNama] = useState('');
  const [regNpsn, setRegNpsn] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('Operator Sekolah');
  const [regUsername, setRegUsername] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regConfirmPass, setRegConfirmPass] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [regError, setRegError] = useState('');
  const [submittingReg, setSubmittingReg] = useState(false);
  const [registeredInfo, setRegisteredInfo] = useState<{
    namaSekolah: string;
    npsn: string;
    role: UserRole;
    username: string;
    savedToDb?: boolean;
    pendingApproval?: boolean;
    note?: string;
  } | null>(null);

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    onLogin(username.trim(), password.trim());
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingReg) return;

    setRegError('');
    const cleanNama = regNama.trim();
    const cleanNpsn = regNpsn.trim();
    const cleanUsername = regUsername.trim();

    if (!cleanNama || !cleanNpsn || !cleanUsername || !regPass || !regConfirmPass) {
      setRegError('Mohon lengkapi seluruh kolom formulir pendaftaran.');
      return;
    }
    if (regPass.length < 4) {
      setRegError('Kata sandi minimal 4 karakter.');
      return;
    }
    if (regPass !== regConfirmPass) {
      setRegError('Kata sandi dan konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmittingReg(true);
    try {
      const result = await onRegister({
        namaSekolah: cleanNama,
        npsn: cleanNpsn,
        role: regRole,
        username: cleanUsername,
        password: regPass,
        confirmPassword: regConfirmPass,
      });

      const ok = typeof result === 'boolean' ? result : Boolean(result?.ok);
      const message = typeof result === 'object' ? result?.message : undefined;
      const savedToDb = typeof result === 'object' ? result?.savedToDb : undefined;
      const pendingApproval =
        typeof result === 'object' && typeof result?.pendingApproval === 'boolean'
          ? result.pendingApproval
          : true;

      if (ok) {
        setRegisteredInfo({
          namaSekolah: cleanNama,
          npsn: cleanNpsn,
          role: regRole,
          username: cleanUsername,
          savedToDb,
          pendingApproval,
          note: savedToDb === false ? message : undefined,
        });
        setUsername(cleanUsername || cleanNpsn);
        setPassword('');
        setRegNama('');
        setRegNpsn('');
        setRegRole('Operator Sekolah');
        setRegUsername('');
        setRegPass('');
        setRegConfirmPass('');
        setRegError('');
      } else {
        setRegError(message || 'Pendaftaran gagal. Silakan periksa kembali data Anda.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat mendaftar.';
      setRegError(msg);
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleCloseSuccessPopup = () => {
    setRegisteredInfo(null);
    setRegError('');
    setMode('login');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-100 overflow-y-auto overscroll-contain">
      <div className="min-h-full flex items-start sm:items-center justify-center px-4 pt-6 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:py-8">
        <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8 animate-fade-in">
        <div className="text-center mb-6">
          <div
            className={`w-16 h-16 rounded-xl flex items-center justify-center mx-auto mb-3.5 overflow-hidden ${
              schoolLogo ? 'bg-white border border-slate-200 p-1 shadow-xs' : 'bg-brand-700'
            }`}
          >
            <BrandMark className="w-12 h-12" logo={schoolLogo} alt={schoolName || 'Logo Kabupaten'} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">ARAPENA</h1>
          <p className="text-sm text-slate-500 mt-1">
            Analisis Rapor Pendidikan &amp; Perencanaan Berbasis Data
          </p>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4 animate-fade-in">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Username atau NPSN
              </label>
              <input
                id="login-username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan Username atau NPSN"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200"
                required
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan Kata Sandi"
                  className="w-full px-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 select-none pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  defaultChecked
                  className="w-4 h-4 accent-brand-700 rounded transition-transform group-hover:scale-105"
                />
                <span className="group-hover:text-slate-800 transition-colors">Ingat sesi login</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setRegError('');
                  setMode('register');
                }}
                className="font-semibold text-brand-700 hover:text-brand-900 hover:underline transition-colors cursor-pointer"
              >
                Daftar Sekolah Baru
              </button>
            </div>

            <button
              type="submit"
              className="w-full bg-brand-700 hover:bg-brand-800 active:scale-[0.985] text-white font-semibold text-sm py-2.5 px-4 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer mt-2"
            >
              Masuk ke Aplikasi
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-800">Pendaftaran Sekolah Baru</h2>
              <button
                type="button"
                onClick={() => {
                  setRegError('');
                  setMode('login');
                }}
                className="text-xs font-semibold text-brand-700 hover:text-brand-900 hover:underline transition-colors cursor-pointer"
              >
                &larr; Kembali ke Masuk
              </button>
            </div>

            <div>
              <label
                htmlFor="reg-nama"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nama Sekolah
              </label>
              <input
                id="reg-nama"
                type="text"
                value={regNama}
                onChange={(e) => setRegNama(e.target.value)}
                placeholder="Masukkan Nama Sekolah"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200"
                required
              />
            </div>

            <div>
              <label
                htmlFor="reg-npsn"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                NPSN
              </label>
              <input
                id="reg-npsn"
                type="text"
                value={regNpsn}
                onChange={(e) => setRegNpsn(e.target.value)}
                placeholder="Masukkan NPSN"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200"
                required
              />
            </div>

            <div>
              <label
                htmlFor="reg-role"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Peran Pengguna
              </label>
              <select
                id="reg-role"
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200 cursor-pointer"
              >
                <option value="Operator Sekolah">Operator Sekolah</option>
                <option value="Kepala Sekolah">Kepala Sekolah</option>
              </select>
            </div>

            {/* Kolom Username tepat dibawah Peran Pengguna */}
            <div>
              <label
                htmlFor="reg-username"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Username
              </label>
              <input
                id="reg-username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                placeholder="Masukkan Username"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200"
                required
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Username unik agar sistem langsung mengenali akun {regRole}.
              </p>
            </div>

            <div>
              <label
                htmlFor="reg-pass"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showRegPass ? 'text' : 'password'}
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  placeholder="Masukkan Kata Sandi"
                  className="w-full px-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowRegPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showRegPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-confirm"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Konfirmasi Kata Sandi
              </label>
              <input
                id="reg-confirm"
                type="password"
                value={regConfirmPass}
                onChange={(e) => setRegConfirmPass(e.target.value)}
                placeholder="Masukkan Konfirmasi Kata Sandi"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-brand-600 focus:ring-4 focus:ring-brand-600/15 outline-none transition-all duration-200"
                required
              />
            </div>

            {regError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 leading-relaxed"
              >
                {regError}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingReg}
              className="w-full bg-brand-700 hover:bg-brand-800 active:scale-[0.985] text-white font-semibold text-sm py-2.5 px-4 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submittingReg ? 'Mendaftarkan...' : 'Daftar Sekarang'}
            </button>
          </form>
        )}
        <div className="mt-5 pt-3.5 border-t border-slate-100 text-center text-[11px] text-slate-400">
          Arapena | <span className="font-medium text-slate-500">® Dev by Meyga</span>
        </div>
        </div>
      </div>

      {registeredInfo && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4 modal-backdrop-enter"
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-success-title"
        >
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-xl p-6 text-center animate-scale-in">
            <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-3.5">
              <Clock3 className="w-8 h-8" />
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Menunggu Konfirmasi Admin Dinas
            </span>
            <h2
              id="register-success-title"
              className="text-lg font-bold text-slate-900"
            >
              Pendaftaran Berhasil Dikirim
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              {registeredInfo.savedToDb
                ? 'Data pendaftaran akun sekolah Anda telah tersimpan di database, namun saat ini berstatus nonaktif dan memerlukan konfirmasi Admin Dinas untuk diaktifkan.'
                : 'Data pendaftaran akun sekolah Anda telah dibuat, namun saat ini memerlukan konfirmasi Admin Dinas untuk diaktifkan sebelum dapat digunakan masuk.'}
            </p>

            <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2.5 text-[11px] text-blue-900 text-left leading-relaxed flex items-start gap-2">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                <strong>Informasi Aktivasi:</strong> Silakan hubungi Admin Dinas Pendidikan setempat atau tunggu hingga akun Anda dikonfirmasi aktif sebelum login ke ARAPENA.
              </span>
            </div>

            {registeredInfo.note && (
              <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 text-left leading-relaxed">
                {registeredInfo.note}
              </p>
            )}

            <div className="mt-3.5 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-left space-y-1.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 shrink-0">Sekolah</span>
                <span className="font-semibold text-slate-800 text-right break-words">
                  {registeredInfo.namaSekolah}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">NPSN</span>
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {registeredInfo.npsn}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">Peran</span>
                <span className="font-semibold text-slate-800 text-right">
                  {registeredInfo.role}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">Username</span>
                <span className="font-mono font-semibold text-brand-700">
                  {registeredInfo.username}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                <span className="text-slate-500 shrink-0">Status Akun</span>
                <span className="font-semibold text-amber-700">
                  {registeredInfo.pendingApproval === false ? 'Aktif' : 'Menunggu Aktivasi Admin'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCloseSuccessPopup}
              className="w-full mt-4 bg-brand-700 hover:bg-brand-800 text-white font-semibold text-sm py-2.5 px-4 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              Mengerti &amp; Kembali ke Halaman Masuk
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
