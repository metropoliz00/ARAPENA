import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminSchool,
  AdminSettings,
  AppState,
  AppUserAccount,
  KamusArkasItem,
  KamusBarangItem,
  SchoolWorkspace,
  SupabaseConfig,
  SupabaseSyncLog,
  UserRole,
} from '../types/arapena';
import { DEFAULT_BOSP_CONFIG, DEFAULT_STATE } from '../data/dictionaries';
import {
  getWorkspaceKey,
  getYearSnapshotBackupId,
  parseWorkspaceKey,
  resolveWorkspaceForSchoolYear,
  workspaceHasData,
  YEAR_WS_BACKUP_PREFIX,
} from '../utils/workspaceUtils';

const CONFIG_STORAGE_KEY = 'arapena_supabase_config_v1';
const LEGACY_URL_KEY = 'arapena_sb_url';
const LEGACY_KEY_KEY = 'arapena_sb_key';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getEnvSupabaseConfig(): { url: string; anonKey: string } {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export function loadSupabaseConfig(): SupabaseConfig {
  const envCfg = getEnvSupabaseConfig();
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      return {
        url: (parsed.url || envCfg.url || '').trim(),
        anonKey: (parsed.anonKey || envCfg.anonKey || '').trim(),
        autoSync: Boolean(parsed.autoSync),
        mode: parsed.mode === 'backup' ? 'backup' : 'normalized',
      };
    }
    const legacyUrl = (localStorage.getItem(LEGACY_URL_KEY) || '').trim();
    const legacyKey = (localStorage.getItem(LEGACY_KEY_KEY) || '').trim();
    return {
      url: legacyUrl || envCfg.url,
      anonKey: legacyKey || envCfg.anonKey,
      autoSync: Boolean(envCfg.url && envCfg.anonKey),
      mode: 'normalized',
    };
  } catch {
    return {
      url: envCfg.url,
      anonKey: envCfg.anonKey,
      autoSync: Boolean(envCfg.url && envCfg.anonKey),
      mode: 'normalized',
    };
  }
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  if (config.url) localStorage.setItem(LEGACY_URL_KEY, config.url);
  else localStorage.removeItem(LEGACY_URL_KEY);
  if (config.anonKey) localStorage.setItem(LEGACY_KEY_KEY, config.anonKey);
  else localStorage.removeItem(LEGACY_KEY_KEY);
}

export function clearSupabaseConfig(): void {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
  localStorage.removeItem(LEGACY_URL_KEY);
  localStorage.removeItem(LEGACY_KEY_KEY);
  cachedClient = null;
  cachedSignature = '';
}

export function getSupabaseClient(config?: SupabaseConfig): SupabaseClient | null {
  const cfg = config || loadSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const sig = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
    },
  });
  cachedSignature = sig;
  return cachedClient;
}

export function isValidSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatSupabaseError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Terjadi kesalahan pada Supabase.');
  if (/column .* does not exist/i.test(raw) || /Could not find the .* column/i.test(raw)) {
    return 'Struktur tabel Supabase masih versi lama. Salin dan jalankan ulang Skrip SQL Multi-Sekolah terbaru di SQL Editor Supabase.';
  }
  return raw;
}

export async function testSupabaseConnection(config: SupabaseConfig): Promise<{
  ok: boolean;
  message: string;
  detectedMode?: 'normalized' | 'backup';
  hasUsersTable?: boolean;
}> {
  if (!isValidSupabaseUrl(config.url)) {
    return {
      ok: false,
      message: 'URL proyek Supabase tidak valid. Gunakan format https://xxxxx.supabase.co',
    };
  }
  if (!config.anonKey.trim()) {
    return { ok: false, message: 'Anon Public Key Supabase belum diisi.' };
  }
  try {
    const client = getSupabaseClient(config);
    if (!client) return { ok: false, message: 'Klien Supabase gagal dibuat.' };

    const { error: normErr } = await client.from('arapena_schools').select('npsn').limit(1);
    if (!normErr) {
      const { error: userErr } = await client.from('arapena_users_safe').select('id').limit(1);
      return {
        ok: true,
        detectedMode: 'normalized',
        hasUsersTable: !userErr,
        message: !userErr
          ? 'Terhubung ke Supabase Multi-Sekolah (tabel sekolah, workspace, & akun pengguna aktif).'
          : 'Terhubung ke Supabase (arapena_schools ditemukan). Jalankan skrip SQL terbaru untuk mengaktifkan manajemen akun multi-sekolah.',
      };
    }

    const { error: backErr } = await client.from('arapena_backup').select('id').limit(1);
    if (!backErr) {
      return {
        ok: true,
        detectedMode: 'backup',
        hasUsersTable: false,
        message: 'Terhubung ke Supabase (Mode Snapshot arapena_backup ditemukan).',
      };
    }

    return {
      ok: false,
      message:
        'Tersambung ke server Supabase, tetapi tabel ARAPENA belum dibuat. Jalankan skrip SQL di bawah pada SQL Editor Supabase.',
    };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export function computeWorkspaceProgress(ws: {
  indicators: unknown[];
  benahi: unknown[];
  rkjm: unknown[];
  rkjp?: unknown[];
  rkt: unknown[];
  arkas: unknown[];
}): number {
  let score = 0;
  if (ws.indicators.length > 0) score += 30;
  if (ws.benahi.length > 0) score += 20;
  if (ws.rkjm.length > 0) score += 15;
  if (ws.rkt.length > 0 || (ws.rkjp?.length || 0) > 0) score += 15;
  if (ws.arkas.length > 0) score += 20;
  return score;
}

export async function pushStateToSupabase(
  state: AppState,
  config: SupabaseConfig,
  options?: { actorName?: string; action?: string }
): Promise<{ ok: boolean; message: string; timestamp?: string }> {
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, message: 'Konfigurasi Supabase belum lengkap.' };
  }
  const now = new Date().toISOString();
  const tahunAktif = state.adminSettings?.tahun || '2026';

  try {
    if (config.mode === 'backup') {
      const docId = `sekolah_${state.school.npsn || 'default'}`;
      const { error } = await client.from('arapena_backup').upsert(
        {
          id: docId,
          npsn: state.school.npsn || '',
          school_name: state.school.name || '',
          tahun: tahunAktif,
          payload: { ...state, lastUpdated: now },
          updated_at: now,
        },
        { onConflict: 'id' }
      );
      if (error) throw error;
      return {
        ok: true,
        message: `Snapshot sekolah ${state.school.name} (${state.school.npsn}) tersimpan ke arapena_backup.`,
        timestamp: now,
      };
    }

    // Mode Terstruktur (Multi-Sekolah + Multi-Tahun)
    const activeNpsn = state.school.npsn.trim();
    const activeWsSnapshot: SchoolWorkspace = {
      tahun: tahunAktif,
      indicators: state.indicators || [],
      laporanRapor: state.laporanRapor,
      laporanRaporMeta: state.laporanRaporMeta,
      uploadedFile: state.uploadedFile,
      benahi: state.benahi || [],
      benahiSaved: Boolean(state.benahiSaved),
      benahiSavedAt: state.benahiSavedAt,
      rkjm: state.rkjm || [],
      rkjp: state.rkjp || [],
      rkt: state.rkt || [],
      arkas: state.arkas || [],
      bospConfig: {
        ...(state.bospConfig || DEFAULT_BOSP_CONFIG),
        ...({
          _pengawas: state.school.pengawas || '',
          _nipPengawas: state.school.nipPengawas || '',
        } as Record<string, unknown>),
      } as SchoolWorkspace['bospConfig'],
      logo: state.school.logo,
      updatedAt: now,
    };

    const activeHasData = workspaceHasData(activeWsSnapshot);

    // Kumpulkan snapshot per (npsn, tahun) yang memiliki data agar tidak pernah hilang saat pindah tahun
    const yearBackupRowsMap = new Map<
      string,
      { id: string; npsn: string; school_name: string; tahun: string; payload: SchoolWorkspace; updated_at: string }
    >();

    // Cari snapshot tahun lain yang terisi milik sekolah aktif (menjaga v_monitoring_sekolah & progress tetap akurat saat melihat tahun kosong)
    let fallbackPopulatedForActive: { tahun: string; ws: SchoolWorkspace } | null = null;
    const otherSchoolPrimaryWs = new Map<string, { tahun: string; ws: SchoolWorkspace }>();

    const schoolNameByNpsn = new Map<string, string>();
    if (activeNpsn && state.school.name.trim()) {
      schoolNameByNpsn.set(activeNpsn, state.school.name.trim());
    }
    for (const s of state.adminSchools || []) {
      if (s.npsn && !schoolNameByNpsn.has(s.npsn)) {
        schoolNameByNpsn.set(s.npsn, s.name || '');
      }
    }

    for (const [rawKey, rawWs] of Object.entries(state.schoolDataMap || {})) {
      if (!rawWs) continue;
      const parsed = parseWorkspaceKey(rawKey);
      const entryNpsn = parsed.npsn;
      const entryTahun = parsed.tahun || rawWs.tahun || tahunAktif;
      if (!entryNpsn) continue;
      if (!workspaceHasData(rawWs)) continue;

      const normalizedWs: SchoolWorkspace = {
        ...rawWs,
        tahun: entryTahun,
        rkjp: rawWs.rkjp || [],
      };
      const backupId = getYearSnapshotBackupId(entryNpsn, entryTahun);
      yearBackupRowsMap.set(backupId, {
        id: backupId,
        npsn: entryNpsn,
        school_name: schoolNameByNpsn.get(entryNpsn) || '',
        tahun: entryTahun,
        payload: normalizedWs,
        updated_at: now,
      });

      if (entryNpsn === activeNpsn && entryTahun !== tahunAktif) {
        if (
          !fallbackPopulatedForActive ||
          (normalizedWs.updatedAt || '') > (fallbackPopulatedForActive.ws.updatedAt || '')
        ) {
          fallbackPopulatedForActive = { tahun: entryTahun, ws: normalizedWs };
        }
      } else if (entryNpsn !== activeNpsn) {
        const existing = otherSchoolPrimaryWs.get(entryNpsn);
        if (
          !existing ||
          entryTahun === tahunAktif ||
          (normalizedWs.updatedAt || '') > (existing.ws.updatedAt || '')
        ) {
          otherSchoolPrimaryWs.set(entryNpsn, { tahun: entryTahun, ws: normalizedWs });
        }
      }
    }

    if (activeNpsn && activeHasData) {
      const activeBackupId = getYearSnapshotBackupId(activeNpsn, tahunAktif);
      yearBackupRowsMap.set(activeBackupId, {
        id: activeBackupId,
        npsn: activeNpsn,
        school_name: state.school.name.trim(),
        tahun: tahunAktif,
        payload: activeWsSnapshot,
        updated_at: now,
      });
    }

    const effectiveActiveWs = activeHasData
      ? activeWsSnapshot
      : fallbackPopulatedForActive?.ws || activeWsSnapshot;
    const effectiveActiveTahun = activeHasData
      ? tahunAktif
      : fallbackPopulatedForActive?.tahun || tahunAktif;
    const progress = computeWorkspaceProgress(effectiveActiveWs);

    const activeSchoolRow =
      activeNpsn && state.school.name.trim()
        ? {
            npsn: activeNpsn,
            name: state.school.name.trim(),
            kec: state.school.kec || '',
            kab: state.school.kab || '',
            prov: state.school.prov || '',
            kepsek: state.school.kepsek || '',
            nip_kepsek: state.school.nipKepsek || '',
            komite: state.school.komite || '',
            akreditasi: state.school.akreditasi || 'B',
            alamat: state.school.alamat || '',
            email: state.school.email || '',
            logo: state.school.logo || null,
            status:
              (state.adminSchools || []).find((s) => s.npsn === activeNpsn)?.status || 'Aktif',
            progress,
            tahun_aktif: tahunAktif,
            updated_at: now,
          }
        : null;

    if (activeSchoolRow) {
      const { error: schErr } = await client
        .from('arapena_schools')
        .upsert(activeSchoolRow, { onConflict: 'npsn' });
      if (schErr) throw schErr;
    }

    // Perbarui metadata sekolah lain hanya saat Admin Dinas menyimpan agar alamat, email, logo, dan NIP sekolah lain tidak tertimpa kosong
    const otherSchoolRows =
      state.school.role === 'Admin Dinas'
        ? (state.adminSchools || [])
            .filter((s) => s.npsn && s.npsn !== activeNpsn)
            .map((s) => ({
              npsn: s.npsn,
              name: s.name,
              kec: s.kec || '',
              kepsek: s.kepsek || '',
              akreditasi: s.akreditasi || 'B',
              status: s.status || 'Aktif',
              progress: s.progress || 0,
              tahun_aktif: tahunAktif,
              updated_at: now,
            }))
        : [];

    if (otherSchoolRows.length > 0) {
      const { error: otherErr } = await client
        .from('arapena_schools')
        .upsert(otherSchoolRows, { onConflict: 'npsn' });
      if (otherErr) throw otherErr;
    }

    const schoolRows = [
      ...(activeSchoolRow ? [activeSchoolRow] : []),
      ...otherSchoolRows,
    ];

    const wsRows: Array<{
      npsn: string;
      tahun: string;
      indicators: unknown[];
      laporan_rapor: unknown[];
      laporan_rapor_meta: unknown;
      uploaded_file: unknown;
      benahi: unknown[];
      benahi_saved: boolean;
      benahi_saved_at: string | null;
      rkjm: unknown[];
      rkjp: unknown[];
      rkt: unknown[];
      arkas: unknown[];
      bosp_config: unknown;
      updated_at: string;
    }> =
      activeNpsn && state.school.name.trim()
        ? [
            {
              npsn: activeNpsn,
              tahun: effectiveActiveTahun,
              indicators: effectiveActiveWs.indicators || [],
              laporan_rapor: effectiveActiveWs.laporanRapor || [],
              laporan_rapor_meta: effectiveActiveWs.laporanRaporMeta || null,
              uploaded_file: effectiveActiveWs.uploadedFile || null,
              benahi: effectiveActiveWs.benahi || [],
              benahi_saved: Boolean(effectiveActiveWs.benahiSaved),
              benahi_saved_at: effectiveActiveWs.benahiSavedAt || null,
              rkjm: effectiveActiveWs.rkjm || [],
              rkjp: effectiveActiveWs.rkjp || [],
              rkt: effectiveActiveWs.rkt || [],
              arkas: effectiveActiveWs.arkas || [],
              bosp_config: {
                ...(effectiveActiveWs.bospConfig || DEFAULT_BOSP_CONFIG),
                _pengawas: state.school.pengawas || '',
                _nipPengawas: state.school.nipPengawas || '',
              },
              updated_at: now,
            },
          ]
        : [];

    for (const [entryNpsn, entry] of otherSchoolPrimaryWs.entries()) {
      if (entryNpsn && entryNpsn !== activeNpsn && schoolRows.some((r) => r.npsn === entryNpsn)) {
        const ws = entry.ws;
        wsRows.push({
          npsn: entryNpsn,
          tahun: entry.tahun,
          indicators: ws.indicators || [],
          laporan_rapor: ws.laporanRapor || [],
          laporan_rapor_meta: ws.laporanRaporMeta || null,
          uploaded_file: ws.uploadedFile || null,
          benahi: ws.benahi || [],
          benahi_saved: Boolean(ws.benahiSaved),
          benahi_saved_at: ws.benahiSavedAt || null,
          rkjm: ws.rkjm || [],
          rkjp: ws.rkjp || [],
          rkt: ws.rkt || [],
          arkas: ws.arkas || [],
          bosp_config: ws.bospConfig || DEFAULT_BOSP_CONFIG,
          updated_at: now,
        });
      }
    }

    if (wsRows.length > 0) {
      const { error: wsErr } = await client
        .from('arapena_workspaces')
        .upsert(wsRows, { onConflict: 'npsn' });
      if (wsErr) throw wsErr;
    }

    // Simpan setiap tahun yang memiliki data secara terpisah di arapena_backup (tanpa migrasi SQL)
    const yearBackupRows = Array.from(yearBackupRowsMap.values());
    if (yearBackupRows.length > 0) {
      const { error: yrErr } = await client
        .from('arapena_backup')
        .upsert(yearBackupRows, { onConflict: 'id' });
      if (yrErr && !isMissingTableError(yrErr)) {
        throw yrErr;
      }
    }

    // Hanya Admin Dinas yang memperbarui pengaturan global agar sinkronisasi sekolah tidak menimpa logo kabupaten
    if (state.school.role === 'Admin Dinas' && state.adminSettings) {
      const setRes = await upsertAdminSettingsRecord(client, state.adminSettings, config, now);
      if (!setRes.ok) {
        throw new Error(setRes.message);
      }
    }

    // Catat log sinkronisasi (opsional, jangan gagalkan sinkronisasi bila tabel log belum ada)
    void client.from('arapena_sync_logs').insert({
      npsn: activeNpsn,
      school_name: state.school.name,
      actor_name: options?.actorName || state.school.role,
      action: options?.action || 'PUSH',
      summary: `Progres ${progress}% · ${state.indicators.length} indikator · ${state.rkjp?.length || 0} RKJP · ${state.rkt.length} RKT · ${state.arkas.length} ARKAS`,
    });

    return {
      ok: true,
      message: `Data (${schoolRows.length} sekolah & ruang kerja ${state.school.name}) berhasil disimpan ke database.`,
      timestamp: now,
    };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function pullStateFromSupabase(
  currentState: AppState,
  config: SupabaseConfig,
  preferredNpsn?: string
): Promise<{ ok: boolean; message: string; state?: AppState }> {
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, message: 'Konfigurasi Supabase belum lengkap.' };
  }

  try {
    if (config.mode === 'backup') {
      const targetNpsn = preferredNpsn || currentState.school.npsn || 'default';
      const docId = `sekolah_${targetNpsn}`;
      const { data, error } = await client
        .from('arapena_backup')
        .select('payload')
        .eq('id', docId)
        .maybeSingle();
      if (error) throw error;
      if (!data?.payload) {
        return { ok: false, message: `Tidak ada data cadangan ditemukan untuk ID "${docId}".` };
      }
      const merged: AppState = {
        ...JSON.parse(JSON.stringify(DEFAULT_STATE)),
        ...data.payload,
        school: {
          ...DEFAULT_STATE.school,
          ...(data.payload.school || {}),
          role: currentState.school.role,
        },
      };
      return { ok: true, message: 'Data berhasil dimuat dari database.', state: merged };
    }

    const [schoolsRes, workspacesRes, settingsRes, settingsBackupRes, usersRes, yearBackupsRes] =
      await Promise.all([
        client.from('arapena_schools').select('*').order('name', { ascending: true }),
        client.from('arapena_workspaces').select('*'),
        client.from('arapena_settings').select('*').eq('id', 'global').maybeSingle(),
        client
          .from('arapena_backup')
          .select('payload, updated_at')
          .eq('id', ADMIN_SETTINGS_BACKUP_ID)
          .maybeSingle(),
        client.from('arapena_users_safe').select('*').order('created_at', { ascending: true }),
        client
          .from('arapena_backup')
          .select('id, npsn, tahun, payload, updated_at')
          .like('id', `${YEAR_WS_BACKUP_PREFIX}%`),
      ]);

    if (schoolsRes.error) throw schoolsRes.error;
    if (workspacesRes.error) throw workspacesRes.error;
    if (settingsRes.error) throw settingsRes.error;

    const schoolsData = schoolsRes.data || [];
    const workspacesData = workspacesRes.data || [];
    const yearBackupsData =
      !yearBackupsRes.error && Array.isArray(yearBackupsRes.data) ? yearBackupsRes.data : [];

    if (!schoolsData.length && !workspacesData.length && !yearBackupsData.length) {
      return { ok: false, message: 'Database Supabase masih kosong. Simpan/Kirim data terlebih dahulu.' };
    }

    const adminSchools: AdminSchool[] = schoolsData.map((row) => ({
      npsn: row.npsn,
      name: row.name,
      kec: row.kec || '',
      kepsek: row.kepsek || '',
      akreditasi: (row.akreditasi === 'A' || row.akreditasi === 'C' ? row.akreditasi : 'B') as
        | 'A'
        | 'B'
        | 'C',
      status: row.status || 'Aktif',
      progress: Number(row.progress) || 0,
      updatedAt: row.updated_at,
    }));

    const schoolDataMap: Record<string, SchoolWorkspace> = {};
    const primaryBospMetaByNpsn = new Map<string, Record<string, unknown>>();

    // 1. Seed dari arapena_workspaces (kompatibilitas data lama) di bawah kunci komposit npsn::tahun
    for (const row of workspacesData) {
      const r = row as Record<string, unknown>;
      const rowNpsn = String(row.npsn || '').trim();
      const rowTahun = String(r.tahun || settingsRes.data?.tahun || currentState.adminSettings?.tahun || '2026').trim();
      if (!rowNpsn) continue;
      if (r.bosp_config && typeof r.bosp_config === 'object') {
        primaryBospMetaByNpsn.set(rowNpsn, r.bosp_config as Record<string, unknown>);
      }
      const wsObj: SchoolWorkspace = {
        tahun: rowTahun,
        indicators: Array.isArray(row.indicators) ? row.indicators : [],
        laporanRapor: Array.isArray(r.laporan_rapor)
          ? (r.laporan_rapor as SchoolWorkspace['laporanRapor'])
          : undefined,
        laporanRaporMeta:
          (r.laporan_rapor_meta as SchoolWorkspace['laporanRaporMeta']) || undefined,
        uploadedFile: (r.uploaded_file as SchoolWorkspace['uploadedFile']) || undefined,
        benahi: Array.isArray(row.benahi) ? row.benahi : [],
        benahiSaved: Boolean(r.benahi_saved),
        benahiSavedAt: typeof r.benahi_saved_at === 'string' ? r.benahi_saved_at : undefined,
        rkjm: Array.isArray(row.rkjm) ? row.rkjm : [],
        rkjp: Array.isArray(r.rkjp) ? (r.rkjp as SchoolWorkspace['rkjp']) : [],
        rkt: Array.isArray(row.rkt) ? row.rkt : [],
        arkas: Array.isArray(row.arkas) ? row.arkas : [],
        bospConfig:
          (r.bosp_config as SchoolWorkspace['bospConfig']) || DEFAULT_BOSP_CONFIG,
        updatedAt: row.updated_at,
      };
      if (workspaceHasData(wsObj)) {
        schoolDataMap[getWorkspaceKey(rowNpsn, rowTahun)] = wsObj;
      }
    }

    // 2. Overlay snapshot per-tahun dari arapena_backup (sumber utama multi-tahun)
    for (const row of yearBackupsData) {
      const r = row as {
        id?: string;
        npsn?: string;
        tahun?: string;
        payload?: Partial<SchoolWorkspace>;
        updated_at?: string;
      };
      const rowNpsn = String(r.npsn || '').trim();
      const rowTahun = String(r.tahun || r.payload?.tahun || '').trim();
      if (!rowNpsn || !rowTahun || !r.payload || typeof r.payload !== 'object') continue;
      const p = r.payload;
      const wsObj: SchoolWorkspace = {
        tahun: rowTahun,
        indicators: Array.isArray(p.indicators) ? p.indicators : [],
        laporanRapor: Array.isArray(p.laporanRapor) ? p.laporanRapor : undefined,
        laporanRaporMeta: p.laporanRaporMeta || undefined,
        uploadedFile: p.uploadedFile || undefined,
        benahi: Array.isArray(p.benahi) ? p.benahi : [],
        benahiSaved: Boolean(p.benahiSaved),
        benahiSavedAt: typeof p.benahiSavedAt === 'string' ? p.benahiSavedAt : undefined,
        rkjm: Array.isArray(p.rkjm) ? p.rkjm : [],
        rkjp: Array.isArray(p.rkjp) ? p.rkjp : [],
        rkt: Array.isArray(p.rkt) ? p.rkt : [],
        arkas: Array.isArray(p.arkas) ? p.arkas : [],
        bospConfig: p.bospConfig || DEFAULT_BOSP_CONFIG,
        logo: typeof p.logo === 'string' ? p.logo : undefined,
        updatedAt: r.updated_at || p.updatedAt,
      };
      schoolDataMap[getWorkspaceKey(rowNpsn, rowTahun)] = wsObj;
    }

    const activeTahun =
      settingsRes.data?.tahun || currentState.adminSettings?.tahun || '2026';

    const desiredNpsn = preferredNpsn || currentState.school.npsn;
    const activeNpsn =
      schoolsData.find((s) => s.npsn === desiredNpsn)?.npsn ||
      schoolsData[0]?.npsn ||
      desiredNpsn;
    const activeSchoolRow = schoolsData.find((s) => s.npsn === activeNpsn) as
      | (Record<string, unknown> & {
          npsn: string;
          name: string;
          kec?: string;
          kab?: string;
          prov?: string;
          kepsek?: string;
          nip_kepsek?: string;
          komite?: string;
          akreditasi?: string;
        })
      | undefined;

    const activeWs = resolveWorkspaceForSchoolYear(schoolDataMap, activeNpsn, activeTahun, {
      fallbackBospConfig: DEFAULT_BOSP_CONFIG,
      allowUntaggedLegacy: false,
    });
    const activePrimaryBospMeta = primaryBospMetaByNpsn.get(activeNpsn);

    const users: AppUserAccount[] = !usersRes.error && Array.isArray(usersRes.data)
      ? usersRes.data.map((u: Record<string, unknown>) => ({
          id: String(u.id || ''),
          username: String(u.username || ''),
          nama: String(u.nama || ''),
          role: (u.role === 'Admin Dinas' || u.role === 'Kepala Sekolah'
            ? u.role
            : 'Operator Sekolah') as UserRole,
          npsn: String(u.npsn || ''),
          email: String(u.email || ''),
          aktif: u.aktif !== false,
          lastLoginAt: typeof u.last_login_at === 'string' ? u.last_login_at : undefined,
          updatedAt: typeof u.updated_at === 'string' ? u.updated_at : undefined,
        }))
      : currentState.users || [];

    const merged: AppState = {
      ...currentState,
      school: activeSchoolRow
        ? {
            name: activeSchoolRow.name,
            npsn: activeSchoolRow.npsn,
            kec: activeSchoolRow.kec || '',
            kab: activeSchoolRow.kab || currentState.school.kab,
            prov: activeSchoolRow.prov || currentState.school.prov,
            kepsek: activeSchoolRow.kepsek || '',
            nipKepsek: activeSchoolRow.nip_kepsek || '',
            komite: activeSchoolRow.komite || '',
            pengawas:
              typeof (activeWs.bospConfig as unknown as Record<string, unknown> | undefined)
                ?._pengawas === 'string' &&
              String((activeWs.bospConfig as unknown as Record<string, unknown>)._pengawas).trim()
                ? String((activeWs.bospConfig as unknown as Record<string, unknown>)._pengawas)
                : typeof activePrimaryBospMeta?._pengawas === 'string'
                  ? String(activePrimaryBospMeta._pengawas)
                  : typeof activeSchoolRow.pengawas === 'string'
                    ? activeSchoolRow.pengawas
                    : currentState.school.pengawas || '',
            nipPengawas:
              typeof (activeWs.bospConfig as unknown as Record<string, unknown> | undefined)
                ?._nipPengawas === 'string' &&
              String((activeWs.bospConfig as unknown as Record<string, unknown>)._nipPengawas).trim()
                ? String((activeWs.bospConfig as unknown as Record<string, unknown>)._nipPengawas)
                : typeof activePrimaryBospMeta?._nipPengawas === 'string'
                  ? String(activePrimaryBospMeta._nipPengawas)
                  : typeof activeSchoolRow.nip_pengawas === 'string'
                    ? activeSchoolRow.nip_pengawas
                    : currentState.school.nipPengawas || '',
            alamat: typeof activeSchoolRow.alamat === 'string' ? activeSchoolRow.alamat : currentState.school.alamat || '',
            email: typeof activeSchoolRow.email === 'string' ? activeSchoolRow.email : currentState.school.email || '',
            logo: typeof activeSchoolRow.logo === 'string' && activeSchoolRow.logo ? activeSchoolRow.logo : undefined,
            akreditasi: (activeSchoolRow.akreditasi === 'A' || activeSchoolRow.akreditasi === 'C'
              ? activeSchoolRow.akreditasi
              : 'B') as 'A' | 'B' | 'C',
            role: currentState.school.role,
          }
        : currentState.school,
      indicators: activeWs.indicators,
      laporanRapor: activeWs.laporanRapor,
      laporanRaporMeta: activeWs.laporanRaporMeta,
      uploadedFile: activeWs.uploadedFile,
      benahi: activeWs.benahi,
      benahiSaved: Boolean(activeWs.benahiSaved),
      benahiSavedAt: activeWs.benahiSavedAt,
      rkjm: activeWs.rkjm,
      rkjp: activeWs.rkjp || [],
      rkt: activeWs.rkt,
      arkas: activeWs.arkas,
      bospConfig: activeWs.bospConfig || DEFAULT_BOSP_CONFIG,
      adminSchools,
      schoolDataMap,
      users,
      adminSettings:
        mergeAdminSettingsRows(
          settingsRes.data as Record<string, unknown> | null,
          !settingsBackupRes.error
            ? (settingsBackupRes.data as { payload?: Record<string, unknown> | null; updated_at?: string | null } | null)
            : null,
          currentState.adminSettings
        ) || currentState.adminSettings,
      lastUpdated: new Date().toISOString(),
    };

    return {
      ok: true,
      message: `Data (${adminSchools.length} sekolah) berhasil dimuat dari database.`,
      state: merged,
    };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function deleteSchoolFromSupabase(
  npsn: string,
  config: SupabaseConfig
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient(config);
  if (!client || !npsn) return { ok: false, message: 'Klien Supabase tidak aktif.' };
  try {
    const { error } = await client.from('arapena_schools').delete().eq('npsn', npsn);
    if (error) throw error;
    void client
      .from('arapena_backup')
      .delete()
      .like('id', `${YEAR_WS_BACKUP_PREFIX}${npsn}_%`);
    return { ok: true, message: `Sekolah NPSN ${npsn} dihapus dari database.` };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function deleteYearWorkspaceFromSupabase(
  npsn: string,
  tahun: string,
  config: SupabaseConfig
): Promise<{ ok: boolean }> {
  const client = getSupabaseClient(config);
  if (!client || !npsn || !tahun) return { ok: false };
  try {
    const backupId = getYearSnapshotBackupId(npsn, tahun);
    const { error } = await client.from('arapena_backup').delete().eq('id', backupId);
    if (error && !isMissingTableError(error)) {
      return { ok: false };
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function listSupabaseSchools(config: SupabaseConfig): Promise<AdminSchool[]> {
  const client = getSupabaseClient(config);
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('arapena_schools')
      .select('npsn, name, kec, kepsek, akreditasi, status, progress, updated_at')
      .order('name', { ascending: true });
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      npsn: String(row.npsn || ''),
      name: String(row.name || ''),
      kec: String(row.kec || ''),
      kepsek: String(row.kepsek || ''),
      akreditasi: (row.akreditasi === 'A' || row.akreditasi === 'C' ? row.akreditasi : 'B') as
        | 'A'
        | 'B'
        | 'C',
      status: String(row.status || 'Aktif'),
      progress: Number(row.progress) || 0,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
    }));
  } catch {
    return [];
  }
}

export async function updateSchoolStatusInSupabase(
  npsn: string,
  status: 'Aktif' | 'Nonaktif' | 'Menunggu Konfirmasi',
  config: SupabaseConfig
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, message: 'Supabase belum terhubung.' };
  const cleanNpsn = npsn.trim();
  if (!cleanNpsn) return { ok: false, message: 'NPSN sekolah tidak valid.' };
  try {
    const { error } = await client
      .from('arapena_schools')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('npsn', cleanNpsn);
    if (error) throw error;
    return { ok: true, message: `Status sekolah berhasil diperbarui menjadi ${status}.` };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function authenticateWithSupabase(
  identifier: string,
  password: string,
  config: SupabaseConfig
): Promise<{
  handled: boolean;
  ok: boolean;
  message?: string;
  user?: AppUserAccount;
}> {
  const client = getSupabaseClient(config);
  if (!client) return { handled: false, ok: false };
  try {
    const { data, error } = await client.rpc('arapena_verify_login', {
      p_identifier: identifier,
      p_password: password,
    });
    if (error) {
      // Jika fungsi RPC belum dibuat di SQL Editor, izinkan fallback ke login lokal
      return { handled: false, ok: false };
    }
    const res = data as { ok?: boolean; message?: string; user?: Record<string, unknown> } | null;
    if (!res) return { handled: false, ok: false };
    if (!res.ok) {
      const rawMsg = res.message || 'Username atau kata sandi salah.';
      const isInactive = /dinonaktifkan|belum aktif|menunggu/i.test(rawMsg);
      return {
        handled: true,
        ok: false,
        message: isInactive
          ? 'Akun Anda belum aktif atau sedang dinonaktifkan. Silakan tunggu konfirmasi aktivasi dari Admin Dinas.'
          : rawMsg,
      };
    }
    const u = res.user || {};
    const rawNpsn = String(u.npsn || '').trim();
    const rawEmail = String(u.email || '').trim();
    const resolvedNpsn = rawNpsn || (/^\d{6,12}$/.test(rawEmail) ? rawEmail : '');
    const role = (u.role === 'Admin Dinas' || u.role === 'Kepala Sekolah'
      ? u.role
      : 'Operator Sekolah') as UserRole;

    if (role !== 'Admin Dinas' && resolvedNpsn) {
      const { data: schRow, error: schErr } = await client
        .from('arapena_schools')
        .select('status')
        .eq('npsn', resolvedNpsn)
        .maybeSingle();
      if (!schErr && schRow && typeof schRow.status === 'string') {
        const st = schRow.status.trim();
        if (st === 'Menunggu Konfirmasi') {
          return {
            handled: true,
            ok: false,
            message: 'Akun sekolah Anda masih menunggu konfirmasi aktivasi dari Admin Dinas.',
          };
        }
        if (st === 'Nonaktif') {
          return {
            handled: true,
            ok: false,
            message: 'Akun sekolah Anda sedang dinonaktifkan oleh Admin Dinas.',
          };
        }
      }
    }

    return {
      handled: true,
      ok: true,
      message: res.message || 'Login berhasil.',
      user: {
        id: String(u.id || ''),
        username: String(u.username || ''),
        nama: String(u.nama || ''),
        role,
        npsn: resolvedNpsn,
        email: /^\d{6,12}$/.test(rawEmail) ? '' : rawEmail,
        aktif: u.aktif !== false,
      },
    };
  } catch {
    return { handled: false, ok: false };
  }
}

export async function listSupabaseUsers(config: SupabaseConfig): Promise<AppUserAccount[]> {
  const client = getSupabaseClient(config);
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('arapena_users_safe')
      .select('*')
      .order('created_at', { ascending: true });
    if (error || !Array.isArray(data)) return [];
    return data.map((u: Record<string, unknown>) => {
      const rawNpsn = String(u.npsn || '').trim();
      const rawEmail = String(u.email || '').trim();
      return {
        id: String(u.id || ''),
        username: String(u.username || ''),
        nama: String(u.nama || ''),
        role: (u.role === 'Admin Dinas' || u.role === 'Kepala Sekolah'
          ? u.role
          : 'Operator Sekolah') as UserRole,
        npsn: rawNpsn || (/^\d{6,12}$/.test(rawEmail) ? rawEmail : ''),
        email: /^\d{6,12}$/.test(rawEmail) ? '' : rawEmail,
        aktif: u.aktif !== false,
        lastLoginAt: typeof u.last_login_at === 'string' ? u.last_login_at : undefined,
        updatedAt: typeof u.updated_at === 'string' ? u.updated_at : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveSupabaseUser(
  payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    npsn?: string;
    email?: string;
    password?: string;
    aktif: boolean;
  },
  config: SupabaseConfig
): Promise<{ ok: boolean; id?: string; message: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, message: 'Supabase belum terhubung.' };
  try {
    const isUuid =
      payload.id &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.id);
    const { data, error } = await client.rpc('arapena_save_user', {
      p_id: isUuid ? payload.id : null,
      p_username: payload.username.trim(),
      p_nama: payload.nama.trim(),
      p_role: payload.role,
      p_npsn: payload.role === 'Admin Dinas' ? null : (payload.npsn || '').trim() || null,
      p_email: (payload.email || '').trim(),
      p_password: payload.password || '',
      p_aktif: payload.aktif,
    });
    if (error) throw error;
    const res = data as { ok?: boolean; id?: string; message?: string } | null;
    if (!res?.ok) {
      const errMsg = res?.message || 'Gagal menyimpan akun pengguna.';
      const cleanNpsn = (payload.npsn || '').trim();
      if (
        payload.role !== 'Admin Dinas' &&
        cleanNpsn &&
        /foreign key|arapena_users_npsn_fkey/i.test(errMsg)
      ) {
        const retry = await client.rpc('arapena_save_user', {
          p_id: isUuid ? payload.id : null,
          p_username: payload.username.trim(),
          p_nama: payload.nama.trim(),
          p_role: payload.role,
          p_npsn: null,
          p_email: (payload.email || '').trim() || cleanNpsn,
          p_password: payload.password || '',
          p_aktif: payload.aktif,
        });
        const retryRes = retry.data as { ok?: boolean; id?: string; message?: string } | null;
        if (!retry.error && retryRes?.ok) {
          return {
            ok: true,
            id: retryRes.id,
            message: retryRes.message || 'Akun pengguna berhasil disimpan ke database.',
          };
        }
      }
      return { ok: false, message: errMsg };
    }
    return {
      ok: true,
      id: res.id,
      message: res.message || 'Akun pengguna berhasil disimpan ke database.',
    };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function registerSchoolAndUserInSupabase(
  payload: {
    namaSekolah: string;
    npsn: string;
    role: UserRole;
    username: string;
    password: string;
    tahunAktif: string;
  },
  config: SupabaseConfig
): Promise<{
  ok: boolean;
  id?: string;
  duplicate?: boolean;
  message: string;
}> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, message: 'Koneksi Supabase belum dikonfigurasi.' };

  const cleanNama = payload.namaSekolah.trim();
  const cleanNpsn = payload.npsn.trim();
  const cleanUsername = payload.username.trim();
  const targetRole = payload.role;

  try {
    // Cek duplikasi username & pasangan (NPSN + peran) agar tidak menimpa akun lain
    const [byUsernameRes, byNpsnRoleRes, byEmailNpsnRoleRes] = await Promise.all([
      client
        .from('arapena_users_safe')
        .select('id, username')
        .ilike('username', cleanUsername)
        .limit(1),
      client
        .from('arapena_users_safe')
        .select('id, username, role, npsn')
        .eq('npsn', cleanNpsn)
        .eq('role', targetRole)
        .limit(1),
      client
        .from('arapena_users_safe')
        .select('id, username, role, email')
        .eq('email', cleanNpsn)
        .eq('role', targetRole)
        .limit(1),
    ]);

    if (!byUsernameRes.error && byUsernameRes.data && byUsernameRes.data.length > 0) {
      return {
        ok: false,
        duplicate: true,
        message: `Username "${cleanUsername}" sudah digunakan. Silakan pilih username lain.`,
      };
    }

    if (
      (!byNpsnRoleRes.error && byNpsnRoleRes.data && byNpsnRoleRes.data.length > 0) ||
      (!byEmailNpsnRoleRes.error && byEmailNpsnRoleRes.data && byEmailNpsnRoleRes.data.length > 0)
    ) {
      return {
        ok: false,
        duplicate: true,
        message: `Akun ${targetRole} untuk NPSN ${cleanNpsn} sudah terdaftar.`,
      };
    }

    // Coba pastikan baris sekolah tersedia terlebih dahulu dengan status Menunggu Konfirmasi
    // (ignoreDuplicates: true agar status sekolah aktif yang sudah ada tidak tertimpa)
    const now = new Date().toISOString();
    const { error: schoolErr } = await client.from('arapena_schools').upsert(
      {
        npsn: cleanNpsn,
        name: cleanNama,
        kec: '',
        kepsek: '',
        akreditasi: 'B',
        status: 'Menunggu Konfirmasi',
        progress: 0,
        tahun_aktif: payload.tahunAktif || '2026',
        updated_at: now,
      },
      { onConflict: 'npsn', ignoreDuplicates: true }
    );
    const schoolPermissionBlocked = Boolean(
      schoolErr && /permission denied|42501/i.test(`${schoolErr.code || ''} ${schoolErr.message || ''}`)
    );
    if (schoolErr && !schoolPermissionBlocked) {
      throw schoolErr;
    }

    const displayName =
      targetRole === 'Kepala Sekolah'
        ? `Kepala Sekolah - ${cleanNama}`
        : `Operator - ${cleanNama}`;

    let userRes = await saveSupabaseUser(
      {
        username: cleanUsername,
        nama: displayName,
        role: targetRole,
        npsn: cleanNpsn,
        password: payload.password,
        aktif: false,
      },
      config
    );

    // Jika gagal karena FK arapena_schools (tabel sekolah belum di-GRANT untuk anon),
    // simpan via RPC SECURITY DEFINER dengan p_npsn = null dan simpan NPSN pada p_email agar login NPSN tetap bekerja.
    if (!userRes.ok && /foreign key|arapena_users_npsn_fkey/i.test(userRes.message)) {
      userRes = await saveSupabaseUser(
        {
          username: cleanUsername,
          nama: displayName,
          role: targetRole,
          npsn: '',
          email: cleanNpsn,
          password: payload.password,
          aktif: false,
        },
        config
      );
    }

    if (!userRes.ok) {
      return { ok: false, message: userRes.message };
    }

    return {
      ok: true,
      id: userRes.id,
      message: 'Akun berhasil didaftarkan dan menunggu konfirmasi aktivasi dari Admin Dinas.',
    };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function deleteSupabaseUser(
  id: string,
  config: SupabaseConfig
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, message: 'Supabase belum terhubung.' };
  try {
    const { error } = await client.rpc('arapena_delete_user', { p_id: id });
    if (error) throw error;
    return { ok: true, message: 'Akun pengguna dihapus dari database.' };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function listSupabaseSyncLogs(
  config: SupabaseConfig
): Promise<SupabaseSyncLog[]> {
  const client = getSupabaseClient(config);
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('arapena_sync_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    if (error || !Array.isArray(data)) return [];
    return data.map((row: Record<string, unknown>) => ({
      id: Number(row.id) || 0,
      npsn: String(row.npsn || ''),
      schoolName: String(row.school_name || ''),
      actorName: String(row.actor_name || ''),
      action: String(row.action || 'SYNC'),
      summary: String(row.summary || ''),
      createdAt: String(row.created_at || ''),
    }));
  } catch {
    return [];
  }
}

export async function listSupabaseBackups(config: SupabaseConfig): Promise<
  Array<{ id: string; updated_at?: string }>
> {
  const client = getSupabaseClient(config);
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('arapena_backup')
      .select('id, updated_at')
      .order('updated_at', { ascending: false })
      .limit(20);
    if (error) return [];
    return data || [];
  } catch {
    return [];
  }
}

const ADMIN_SETTINGS_BACKUP_ID = 'admin_settings_global';
const REF_BARANG_BACKUP_ID = 'ref_kamus_barang_global';
const REF_ARKAS_BACKUP_ID = 'ref_kamus_arkas_global';

function parseIsoTime(val: unknown): number {
  if (typeof val !== 'string' || !val) return 0;
  const ms = Date.parse(val);
  return Number.isFinite(ms) ? ms : 0;
}

function cleanOptionalLogo(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim().length > 0 ? val : undefined;
}

function mergeAdminSettingsRows(
  settingsRow: Record<string, unknown> | null | undefined,
  backupRow: { payload?: Record<string, unknown> | null; updated_at?: string | null } | null | undefined,
  fallback?: AdminSettings
): AdminSettings | undefined {
  const backupPayload =
    backupRow?.payload && typeof backupRow.payload === 'object' ? backupRow.payload : null;
  if (!settingsRow && !backupPayload) return fallback;

  const settingsTime = parseIsoTime(settingsRow?.updated_at);
  const backupTime = parseIsoTime(backupRow?.updated_at || backupPayload?.updatedAt);
  const backupIsNewer = Boolean(backupPayload && (!settingsRow || backupTime > settingsTime));

  const pickLogo = (
    sqlCol: 'logo_kabupaten' | 'logo_sidebar',
    backupKey: 'logoKabupaten' | 'logoSidebar'
  ): string | undefined => {
    const hasSqlCol = Boolean(settingsRow && Object.prototype.hasOwnProperty.call(settingsRow, sqlCol));
    const hasBackupKey = Boolean(
      backupPayload && Object.prototype.hasOwnProperty.call(backupPayload, backupKey)
    );
    if (hasSqlCol && hasBackupKey) {
      if (backupIsNewer) return cleanOptionalLogo(backupPayload![backupKey]);
      return cleanOptionalLogo(settingsRow![sqlCol]) ?? cleanOptionalLogo(backupPayload![backupKey]);
    }
    if (hasSqlCol) {
      return cleanOptionalLogo(settingsRow![sqlCol]);
    }
    if (hasBackupKey) {
      return cleanOptionalLogo(backupPayload![backupKey]);
    }
    return undefined;
  };

  const tahunRaw = backupIsNewer
    ? backupPayload?.tahun ?? settingsRow?.tahun
    : settingsRow?.tahun ?? backupPayload?.tahun;
  const instansiRaw = backupIsNewer
    ? backupPayload?.instansi ?? settingsRow?.instansi
    : settingsRow?.instansi ?? backupPayload?.instansi;
  const pengumumanRaw = backupIsNewer
    ? backupPayload?.pengumuman ?? settingsRow?.pengumuman
    : settingsRow?.pengumuman ?? backupPayload?.pengumuman;

  return {
    tahun: typeof tahunRaw === 'string' && tahunRaw.trim() ? tahunRaw.trim() : fallback?.tahun || '2026',
    instansi:
      typeof instansiRaw === 'string' ? instansiRaw : fallback?.instansi || 'Dinas Pendidikan',
    pengumuman: typeof pengumumanRaw === 'string' ? pengumumanRaw : fallback?.pengumuman || '',
    logoKabupaten: pickLogo('logo_kabupaten', 'logoKabupaten'),
    logoSidebar: pickLogo('logo_sidebar', 'logoSidebar'),
  };
}

async function upsertAdminSettingsRecord(
  client: SupabaseClient,
  settings: AdminSettings,
  config: SupabaseConfig,
  now: string
): Promise<{ ok: boolean; message: string; schemaOutdated?: boolean }> {
  const cleanTahun = (settings.tahun || '2026').trim() || '2026';
  const cleanInstansi = (settings.instansi || 'Dinas Pendidikan').trim() || 'Dinas Pendidikan';
  const cleanPengumuman = settings.pengumuman || '';
  const logoKabupaten = cleanOptionalLogo(settings.logoKabupaten) || null;
  const logoSidebar = cleanOptionalLogo(settings.logoSidebar) || null;

  let schemaOutdated = false;
  let sqlSaved = false;
  let lastSqlErr: unknown = null;

  if (config.mode === 'normalized') {
    const attempts: Array<Record<string, unknown>> = [
      {
        id: 'global',
        tahun: cleanTahun,
        instansi: cleanInstansi,
        pengumuman: cleanPengumuman,
        logo_kabupaten: logoKabupaten,
        logo_sidebar: logoSidebar,
        updated_at: now,
      },
      {
        id: 'global',
        tahun: cleanTahun,
        instansi: cleanInstansi,
        pengumuman: cleanPengumuman,
        logo_kabupaten: logoKabupaten,
        updated_at: now,
      },
      {
        id: 'global',
        tahun: cleanTahun,
        instansi: cleanInstansi,
        pengumuman: cleanPengumuman,
        updated_at: now,
      },
    ];

    for (let i = 0; i < attempts.length; i++) {
      const { error } = await client
        .from('arapena_settings')
        .upsert(attempts[i], { onConflict: 'id' });
      if (!error) {
        sqlSaved = true;
        if (i > 0) schemaOutdated = true;
        break;
      }
      lastSqlErr = error;
      if (!isMissingSchemaColumnError(error)) {
        break;
      }
      schemaOutdated = true;
    }
  }

  // Cadangan terpadu di arapena_backup agar logo tetap tersimpan meski kolom SQL belum dimigrasi atau mode backup aktif
  let backupSaved = false;
  let backupErr: unknown = null;
  try {
    const { error } = await client.from('arapena_backup').upsert(
      {
        id: ADMIN_SETTINGS_BACKUP_ID,
        npsn: '',
        school_name: cleanInstansi,
        tahun: cleanTahun,
        payload: {
          tahun: cleanTahun,
          instansi: cleanInstansi,
          pengumuman: cleanPengumuman,
          logoKabupaten,
          logoSidebar,
          updatedAt: now,
        },
        updated_at: now,
      },
      { onConflict: 'id' }
    );
    if (!error) {
      backupSaved = true;
    } else if (!isMissingTableError(error)) {
      backupErr = error;
    }
  } catch (err) {
    if (!isMissingTableError(err)) backupErr = err;
  }

  if (sqlSaved || backupSaved) {
    return {
      ok: true,
      schemaOutdated,
      message: schemaOutdated
        ? 'Pengaturan & logo tersimpan di database (cadangan aktif). Jalankan pembaruan SQL untuk melengkapi kolom logo di tabel arapena_settings.'
        : 'Pengaturan Sistem & logo berhasil disimpan ke database.',
    };
  }

  return {
    ok: false,
    schemaOutdated,
    message: formatSupabaseError(lastSqlErr || backupErr || 'Gagal menyimpan pengaturan sistem.'),
  };
}

export async function saveAdminSettingsToSupabase(
  settings: AdminSettings,
  config: SupabaseConfig
): Promise<{ ok: boolean; message: string; timestamp?: string; schemaOutdated?: boolean }> {
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, message: 'Konfigurasi Supabase belum lengkap.' };
  }
  const now = new Date().toISOString();
  try {
    const res = await upsertAdminSettingsRecord(client, settings, config, now);
    return { ...res, timestamp: res.ok ? now : undefined };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

export async function loadAdminSettingsFromSupabase(
  config: SupabaseConfig
): Promise<{ ok: boolean; settings?: AdminSettings }> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false };

  try {
    const [settingsRes, backupRes] = await Promise.all([
      config.mode === 'normalized'
        ? client.from('arapena_settings').select('*').eq('id', 'global').maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      client
        .from('arapena_backup')
        .select('payload, updated_at')
        .eq('id', ADMIN_SETTINGS_BACKUP_ID)
        .maybeSingle(),
    ]);

    const merged = mergeAdminSettingsRows(
      !settingsRes.error ? (settingsRes.data as Record<string, unknown> | null) : null,
      !backupRes.error
        ? (backupRes.data as { payload?: Record<string, unknown> | null; updated_at?: string | null } | null)
        : null
    );
    return { ok: Boolean(merged), settings: merged };
  } catch {
    return { ok: false };
  }
}

function isMissingSchemaColumnError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message || err || '');
  return /column .* does not exist|Could not find the .* column|schema cache/i.test(msg);
}

function isMissingTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    /PGRST205|relation .* does not exist|Could not find the table/i.test(msg)
  );
}

const REF_BATCH_SIZE = 500;
const REF_INSERT_CONCURRENCY = 4;
const REF_PAGE_SIZE = 1000;
const REF_FETCH_CONCURRENCY = 6;
const REF_MAX_RETRIES = 2;

export interface SaveReferensiOptions {
  onlyJenis?: string[];
  rowsToInsert?: KamusBarangItem[] | KamusArkasItem[];
}

function mapBarangRow(b: KamusBarangItem, now: string): Record<string, unknown> {
  return {
    kode_barang: (b.kodeBarang || '').trim(),
    nama_barang: (b.namaBarang || '').trim(),
    rekening_belanja: (b.rekeningBelanja || '').trim(),
    jenis: b.jenis || 'Jasa',
    satuan: (b.satuan || '').trim(),
    harga: Number(b.harga) || 0,
    kode_arkas: (b.kodeArkas || '').trim(),
    kategori: (b.kategori || '').trim(),
    updated_at: now,
  };
}

function mapArkasRow(a: KamusArkasItem, now: string): Record<string, unknown> {
  return {
    kode: (a.kode || '').trim(),
    snp: (a.snp || '').trim(),
    komponen: (a.komponen || '').trim(),
    jenis: a.jenis || 'Jasa',
    uraian: (a.uraian || '').trim(),
    satuan: (a.satuan || '').trim(),
    harga: Number(a.harga) || 0,
    updated_at: now,
  };
}

async function insertChunkWithRetry(
  client: SupabaseClient,
  table: 'arapena_kode_barang' | 'arapena_kode_arkas',
  chunk: Array<Record<string, unknown>>
): Promise<unknown> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= REF_MAX_RETRIES; attempt++) {
    const { error } = await client.from(table).insert(chunk);
    if (!error) return null;
    lastErr = error;
    if (attempt < REF_MAX_RETRIES) {
      await new Promise((res) => setTimeout(res, 400 * (attempt + 1)));
    }
  }
  return lastErr;
}

export async function saveReferensiToSupabase(
  kind: 'barang' | 'arkas',
  items: KamusBarangItem[] | KamusArkasItem[],
  config: SupabaseConfig,
  tahun = '2026',
  options?: SaveReferensiOptions
): Promise<{ ok: boolean; message: string; updatedAt?: string }> {
  if (!config.url.trim() || !config.anonKey.trim()) {
    return {
      ok: false,
      message: 'Koneksi database Supabase belum dikonfigurasi.',
    };
  }
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, message: 'Klien Supabase gagal dibuat.' };
  }

  const now = new Date().toISOString();
  const dedicatedTable = kind === 'barang' ? 'arapena_kode_barang' : 'arapena_kode_arkas';
  const column = kind === 'barang' ? 'kamus_barang' : 'kamus_arkas';
  const backupId = kind === 'barang' ? REF_BARANG_BACKUP_ID : REF_ARKAS_BACKUP_ID;
  const label = kind === 'barang' ? 'Kode Barang Modal & Jasa' : 'Kode ARKAS';

  // Prioritas 1: Simpan ke tabel dedicated arapena_kode_barang / arapena_kode_arkas
  try {
    const useSelective =
      Boolean(options?.onlyJenis?.length) && Array.isArray(options?.rowsToInsert);
    const { error: delErr } = useSelective
      ? await client.from(dedicatedTable).delete().in('jenis', options!.onlyJenis!)
      : await client.from(dedicatedTable).delete().gte('id', 0);

    if (!delErr) {
      const targetItems = useSelective ? options!.rowsToInsert! : items;
      const rows: Array<Record<string, unknown>> =
        kind === 'barang'
          ? (targetItems as KamusBarangItem[]).map((b) => mapBarangRow(b, now))
          : (targetItems as KamusArkasItem[]).map((a) => mapArkasRow(a, now));

      const chunks: Array<Array<Record<string, unknown>>> = [];
      for (let i = 0; i < rows.length; i += REF_BATCH_SIZE) {
        const chunk = rows.slice(i, i + REF_BATCH_SIZE);
        if (chunk.length > 0) chunks.push(chunk);
      }

      for (let i = 0; i < chunks.length; i += REF_INSERT_CONCURRENCY) {
        const wave = chunks.slice(i, i + REF_INSERT_CONCURRENCY);
        const results = await Promise.all(
          wave.map((chunk) => insertChunkWithRetry(client, dedicatedTable, chunk))
        );
        const failedErr = results.find((e) => e !== null);
        if (failedErr) {
          return { ok: false, message: formatSupabaseError(failedErr) };
        }
      }

      return {
        ok: true,
        message: `${items.length} referensi ${label} tersimpan di database.`,
        updatedAt: now,
      };
    }
    if (!isMissingTableError(delErr)) {
      return { ok: false, message: formatSupabaseError(delErr) };
    }
  } catch (err) {
    if (!isMissingTableError(err)) {
      return { ok: false, message: formatSupabaseError(err) };
    }
  }

  // Prioritas 2: Simpan ke kolom dedicated pada arapena_settings (mode normalized)
  if (config.mode === 'normalized') {
    try {
      const { error } = await client.from('arapena_settings').upsert(
        {
          id: 'global',
          [column]: items,
          updated_at: now,
        },
        { onConflict: 'id' }
      );
      if (!error) {
        return {
          ok: true,
          message: `${items.length} referensi ${label} tersimpan di database.`,
          updatedAt: now,
        };
      }
      if (!isMissingSchemaColumnError(error)) {
        return { ok: false, message: formatSupabaseError(error) };
      }
    } catch (err) {
      if (!isMissingSchemaColumnError(err)) {
        return { ok: false, message: formatSupabaseError(err) };
      }
    }
  }

  // Prioritas 3 (fallback kompatibel): simpan ke tabel arapena_backup
  try {
    const { error } = await client.from('arapena_backup').upsert(
      {
        id: backupId,
        npsn: 'global',
        school_name: `Referensi ${label}`,
        tahun,
        payload: { kind, items, count: items.length, updatedAt: now },
        updated_at: now,
      },
      { onConflict: 'id' }
    );
    if (error) {
      return { ok: false, message: formatSupabaseError(error) };
    }
    return {
      ok: true,
      message: `${items.length} referensi ${label} tersimpan di database.`,
      updatedAt: now,
    };
  } catch (err) {
    return { ok: false, message: formatSupabaseError(err) };
  }
}

async function fetchReferensiPageWithRetry(
  client: SupabaseClient,
  table: 'arapena_kode_arkas' | 'arapena_kode_barang',
  from: number,
  to: number
): Promise<{ rows: Array<Record<string, unknown>>; error: unknown }> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= REF_MAX_RETRIES; attempt++) {
    const { data, error } = await client
      .from(table)
      .select('*')
      .order('id', { ascending: true })
      .range(from, to);
    if (!error) {
      return {
        rows: Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [],
        error: null,
      };
    }
    lastErr = error;
    if (attempt < REF_MAX_RETRIES) {
      await new Promise((res) => setTimeout(res, 350 * (attempt + 1)));
    }
  }
  return { rows: [], error: lastErr };
}

async function fetchAllReferensiRows(
  client: SupabaseClient,
  table: 'arapena_kode_arkas' | 'arapena_kode_barang'
): Promise<{ rows: Array<Record<string, unknown>>; error: unknown }> {
  // Cek jumlah baris total agar seluruh halaman bisa dimuat paralel jauh lebih cepat
  const { count, error: countErr } = await client
    .from(table)
    .select('id', { count: 'exact', head: true });

  if (countErr) {
    return { rows: [], error: countErr };
  }

  if (typeof count === 'number' && count === 0) {
    return { rows: [], error: null };
  }

  if (typeof count === 'number' && count > 0) {
    const offsets: number[] = [];
    for (let from = 0; from < count; from += REF_PAGE_SIZE) {
      offsets.push(from);
    }

    const allRows: Array<Record<string, unknown>> = [];
    for (let i = 0; i < offsets.length; i += REF_FETCH_CONCURRENCY) {
      const wave = offsets.slice(i, i + REF_FETCH_CONCURRENCY);
      const results = await Promise.all(
        wave.map((from) =>
          fetchReferensiPageWithRetry(client, table, from, from + REF_PAGE_SIZE - 1)
        )
      );
      for (const res of results) {
        if (res.error) {
          return { rows: [], error: res.error };
        }
        allRows.push(...res.rows);
      }
    }
    return { rows: allRows, error: null };
  }

  // Fallback sekuensial bila server tidak mengembalikan count
  const allRows: Array<Record<string, unknown>> = [];
  let from = 0;
  while (true) {
    const res = await fetchReferensiPageWithRetry(client, table, from, from + REF_PAGE_SIZE - 1);
    if (res.error) {
      return { rows: [], error: res.error };
    }
    if (res.rows.length === 0) break;
    allRows.push(...res.rows);
    from += res.rows.length;
  }
  return { rows: allRows, error: null };
}

export async function loadReferensiFromSupabase(config: SupabaseConfig): Promise<{
  ok: boolean;
  barangItems?: KamusBarangItem[];
  arkasItems?: KamusArkasItem[];
}> {
  if (!config.url.trim() || !config.anonKey.trim()) {
    return { ok: false };
  }
  const client = getSupabaseClient(config);
  if (!client) return { ok: false };

  let barangItems: KamusBarangItem[] | undefined;
  let arkasItems: KamusArkasItem[] | undefined;

  // Prioritas 1: Muat SEMUA baris dari tabel dedicated arapena_kode_arkas & arapena_kode_barang (tanpa batas 1.000 baris)
  try {
    const [arkasRes, barangRes] = await Promise.all([
      fetchAllReferensiRows(client, 'arapena_kode_arkas'),
      fetchAllReferensiRows(client, 'arapena_kode_barang'),
    ]);

    if (!arkasRes.error && arkasRes.rows.length > 0) {
      arkasItems = arkasRes.rows.map((row: Record<string, unknown>) => ({
        kode: String(row.kode || ''),
        snp: String(row.snp || ''),
        komponen: String(row.komponen || ''),
        jenis: (row.jenis === 'Modal' || row.jenis === 'Pegawai' ? row.jenis : 'Jasa') as KamusArkasItem['jenis'],
        uraian: String(row.uraian || ''),
        satuan: row.satuan ? String(row.satuan) : undefined,
        harga: Number(row.harga) > 0 ? Number(row.harga) : undefined,
      }));
    }

    if (!barangRes.error && barangRes.rows.length > 0) {
      barangItems = barangRes.rows.map((row: Record<string, unknown>) => ({
        kodeBarang: String(row.kode_barang || ''),
        namaBarang: String(row.nama_barang || ''),
        rekeningBelanja: row.rekening_belanja ? String(row.rekening_belanja) : undefined,
        jenis: (row.jenis === 'Modal' || row.jenis === 'Pegawai' ? row.jenis : 'Jasa') as KamusBarangItem['jenis'],
        satuan: row.satuan ? String(row.satuan) : undefined,
        harga: Number(row.harga) > 0 ? Number(row.harga) : undefined,
        kodeArkas: row.kode_arkas ? String(row.kode_arkas) : undefined,
        kategori: row.kategori ? String(row.kategori) : undefined,
      }));
    }
  } catch {
    // Lanjut cek arapena_settings & arapena_backup di bawah
  }

  // Prioritas 2: Muat dari arapena_settings jika belum terisi dari tabel dedicated
  if ((!barangItems || !arkasItems) && config.mode === 'normalized') {
    try {
      const { data, error } = await client
        .from('arapena_settings')
        .select('kamus_barang, kamus_arkas')
        .eq('id', 'global')
        .maybeSingle();
      if (!error && data) {
        const rec = data as Record<string, unknown>;
        if (!barangItems && Array.isArray(rec.kamus_barang) && rec.kamus_barang.length > 0) {
          barangItems = rec.kamus_barang as KamusBarangItem[];
        }
        if (!arkasItems && Array.isArray(rec.kamus_arkas) && rec.kamus_arkas.length > 0) {
          arkasItems = rec.kamus_arkas as KamusArkasItem[];
        }
      }
    } catch {
      // Lanjut cek arapena_backup di bawah
    }
  }

  // Prioritas 3: Fallback arapena_backup
  if (!barangItems || !arkasItems) {
    try {
      const { data, error } = await client
        .from('arapena_backup')
        .select('id, payload')
        .in('id', [REF_BARANG_BACKUP_ID, REF_ARKAS_BACKUP_ID]);
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const payload = (row as { id?: string; payload?: { items?: unknown[] } }).payload;
          if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) continue;
          if (row.id === REF_BARANG_BACKUP_ID && !barangItems) {
            barangItems = payload.items as KamusBarangItem[];
          }
          if (row.id === REF_ARKAS_BACKUP_ID && !arkasItems) {
            arkasItems = payload.items as KamusArkasItem[];
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  return {
    ok: Boolean(barangItems || arkasItems),
    barangItems,
    arkasItems,
  };
}

export async function clearReferensiFromSupabase(
  kind: 'barang' | 'arkas',
  config: SupabaseConfig
): Promise<{ ok: boolean; message: string }> {
  if (!config.url.trim() || !config.anonKey.trim()) {
    return { ok: false, message: 'Koneksi database Supabase belum aktif.' };
  }
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, message: 'Klien Supabase gagal dibuat.' };

  const dedicatedTable = kind === 'barang' ? 'arapena_kode_barang' : 'arapena_kode_arkas';
  const column = kind === 'barang' ? 'kamus_barang' : 'kamus_arkas';
  const backupId = kind === 'barang' ? REF_BARANG_BACKUP_ID : REF_ARKAS_BACKUP_ID;
  const label = kind === 'barang' ? 'Kode Barang' : 'Kode ARKAS';
  let hadError: unknown = null;

  try {
    const { error } = await client.from(dedicatedTable).delete().gte('id', 0);
    if (error && !isMissingTableError(error)) {
      hadError = error;
    }
  } catch (err) {
    if (!isMissingTableError(err)) hadError = err;
  }

  if (config.mode === 'normalized') {
    try {
      const { error } = await client
        .from('arapena_settings')
        .update({ [column]: null, updated_at: new Date().toISOString() })
        .eq('id', 'global');
      if (error && !isMissingSchemaColumnError(error)) {
        hadError = hadError || error;
      }
    } catch (err) {
      if (!isMissingSchemaColumnError(err)) hadError = hadError || err;
    }
  }

  try {
    const { error } = await client.from('arapena_backup').delete().eq('id', backupId);
    if (error && !isMissingTableError(error)) {
      hadError = hadError || error;
    }
  } catch (err) {
    if (!isMissingTableError(err)) hadError = hadError || err;
  }

  if (hadError) {
    return { ok: false, message: formatSupabaseError(hadError) };
  }
  return {
    ok: true,
    message: `Referensi ${label} di database dikembalikan ke bawaan.`,
  };
}
