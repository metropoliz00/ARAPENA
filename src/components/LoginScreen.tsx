import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { UserRole } from '../types/arapena';
import { BrandMark } from './BrandMark';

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
  }) => boolean | Promise<boolean>;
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

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    onLogin(username.trim(), password.trim());
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const success = await onRegister({
      namaSekolah: regNama,
      npsn: regNpsn,
      role: regRole,
      username: regUsername,
      password: regPass,
      confirmPassword: regConfirmPass,
    });
    if (success) {
      setUsername(regUsername.trim() || regNpsn.trim());
      setPassword('');
      setMode('login');
      setRegNama('');
      setRegNpsn('');
      setRegRole('Operator Sekolah');
      setRegUsername('');
      setRegPass('');
      setRegConfirmPass('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 min-h-screen bg-slate-100 flex items-center justify-center p-4 overflow-y-auto">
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
                onClick={() => setMode('register')}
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
          <form onSubmit={handleRegisterSubmit} className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-800">Pendaftaran Sekolah Baru</h2>
              <button
                type="button"
                onClick={() => setMode('login')}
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

            <button
              type="submit"
              className="w-full bg-brand-700 hover:bg-brand-800 active:scale-[0.985] text-white font-semibold text-sm py-2.5 px-4 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer mt-2"
            >
              Daftar Sekarang
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
