import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Save, Trash2, Upload } from 'lucide-react';
import type { SchoolProfile, UserRole } from '../types/arapena';
import { BrandMark } from '../components/BrandMark';
import { readAndCompressLogo } from '../utils/imageUtils';
import { getMissingSchoolFields } from '../utils/schoolValidation';

interface SekolahViewProps {
  school: SchoolProfile;
  savingDb?: boolean;
  onSave: (updated: SchoolProfile) => void;
  onLogoChange?: (logo: string | undefined) => void;
  onRoleChange: (role: UserRole) => void;
}

export function SekolahView({
  school,
  savingDb = false,
  onSave,
  onLogoChange,
  onRoleChange,
}: SekolahViewProps) {
  const [form, setForm] = useState<SchoolProfile>(school);
  const [logoError, setLogoError] = useState<string>('');
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(school);
  }, [school]);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError('');
    setLogoBusy(true);
    try {
      const dataUrl = await readAndCompressLogo(file);
      setForm((prev) => ({ ...prev, logo: dataUrl }));
      onLogoChange?.(dataUrl);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal mengunggah logo sekolah.');
    } finally {
      setLogoBusy(false);
    }
  };

  const handleRemoveLogo = () => {
    setLogoError('');
    setForm((prev) => ({ ...prev, logo: undefined }));
    onLogoChange?.(undefined);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      name: form.name.trim(),
      npsn: form.npsn.trim(),
      kec: form.kec.trim(),
      kab: form.kab.trim(),
      prov: form.prov.trim(),
      alamat: (form.alamat || '').trim(),
      email: (form.email || '').trim(),
      kepsek: form.kepsek.trim(),
      nipKepsek: form.nipKepsek.trim(),
      komite: form.komite.trim(),
      pengawas: (form.pengawas || '').trim(),
      nipPengawas: (form.nipPengawas || '').trim(),
    });
  };

  const missingSavedFields = getMissingSchoolFields(school);

  return (
    <div className="bg-white rounded-xl border border-slate-200 w-full overflow-hidden animate-fade-in">
      <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-slate-200 bg-slate-50/70">
        <h2 className="text-base font-bold text-slate-900">Profil Satuan Pendidikan</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Identitas sekolah yang digunakan secara otomatis pada seluruh dokumen laporan PBD,
          RKJM, RKT, dan ARKAS.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-6">
        {missingSavedFields.length > 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Lengkapi Profil Sekolah untuk membuka menu Upload Rapor
              </p>
              <p className="text-amber-800 mt-0.5">
                Kolom yang wajib diisi: {missingSavedFields.join(', ')}.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Profil Sekolah sudah lengkap. Menu Upload Rapor telah terbuka.</span>
          </div>
        )}
        {/* Upload Logo Sekolah */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-slate-200">
          <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 overflow-hidden p-1.5">
            <BrandMark className="w-16 h-16" logo={form.logo} alt={form.name || 'Logo Sekolah'} />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Logo Sekolah</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Unggah logo resmi sekolah (PNG, JPG, WebP, atau SVG).
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={logoBusy}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5 text-brand-700" />
                <span>{logoBusy ? 'Memproses...' : form.logo ? 'Ganti Logo' : 'Upload Logo Sekolah'}</span>
              </button>
              {form.logo && (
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Sekolah</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Masukkan nama satuan pendidikan"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">NPSN</label>
            <input
              type="text"
              value={form.npsn}
              onChange={(e) => setForm({ ...form, npsn: e.target.value })}
              placeholder="Masukkan 8 digit NPSN"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kecamatan</label>
            <input
              type="text"
              value={form.kec}
              onChange={(e) => setForm({ ...form, kec: e.target.value })}
              placeholder="Masukkan nama kecamatan"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Kabupaten / Kota
            </label>
            <input
              type="text"
              value={form.kab}
              onChange={(e) => setForm({ ...form, kab: e.target.value })}
              placeholder="Masukkan kabupaten / kota"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Provinsi</label>
            <input
              type="text"
              value={form.prov}
              onChange={(e) => setForm({ ...form, prov: e.target.value })}
              placeholder="Masukkan nama provinsi"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Status Akreditasi
            </label>
            <select
              value={form.akreditasi}
              onChange={(e) => setForm({ ...form, akreditasi: e.target.value as 'A' | 'B' | 'C' })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="A">A (Unggul)</option>
              <option value="B">B (Baik)</option>
              <option value="C">C (Cukup)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alamat Sekolah
            </label>
            <input
              type="text"
              value={form.alamat || ''}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              placeholder="Contoh: Jl. Raya Remen No. 12, Desa Remen"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Sekolah
            </label>
            <input
              type="email"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Contoh: sdnremen2@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Kepala Sekolah
            </label>
            <input
              type="text"
              value={form.kepsek}
              onChange={(e) => setForm({ ...form, kepsek: e.target.value })}
              placeholder="Masukkan nama Kepala Sekolah"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              NIP Kepala Sekolah
            </label>
            <input
              type="text"
              value={form.nipKepsek}
              onChange={(e) => setForm({ ...form, nipKepsek: e.target.value })}
              placeholder="NIP Kepala Sekolah"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Ketua Komite Sekolah
            </label>
            <input
              type="text"
              value={form.komite}
              onChange={(e) => setForm({ ...form, komite: e.target.value })}
              placeholder="Nama Ketua Komite Sekolah"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Peran Pengguna Aktif
            </label>
            <select
              value={form.role}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setForm({ ...form, role: nextRole });
                onRoleChange(nextRole);
              }}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="Operator Sekolah">Operator Sekolah</option>
              <option value="Kepala Sekolah">Kepala Sekolah</option>
              <option value="Admin Dinas">Admin Dinas</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Pengawas Sekolah
            </label>
            <input
              type="text"
              value={form.pengawas || ''}
              onChange={(e) => setForm({ ...form, pengawas: e.target.value })}
              placeholder="Masukkan nama Pengawas Sekolah"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              NIP Pengawas Sekolah
            </label>
            <input
              type="text"
              value={form.nipPengawas || ''}
              onChange={(e) => setForm({ ...form, nipPengawas: e.target.value })}
              placeholder="NIP Pengawas Sekolah"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 flex justify-end">
          <button
            type="submit"
            disabled={savingDb}
            className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {savingDb ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{savingDb ? 'Menyimpan...' : 'Simpan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
