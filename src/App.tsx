import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AdminSchool,
  AdminSettings,
  AppState,
  AppUserAccount,
  ArkasItem,
  BenahiBiayaMode,
  BenahiItem,
  BenahiStatus,
  KamusArkasItem,
  KamusBarangItem,
  PageId,
  PrioritasLevel,
  RkjmItem,
  RkjpItem,
  RktItem,
  SchoolProfile,
  SchoolWorkspace,
  StandarNasionalKode,
  SupabaseConfig,
  ToastItem,
  UploadedFileInfo,
  UserRole,
} from './types/arapena';
import {
  DEFAULT_BOSP_CONFIG,
  DEFAULT_STATE,
  KAMUS_KODE_ARKAS,
  KAMUS_KODE_BARANG,
  PAGE_META,
} from './data/dictionaries';
import {
  authenticateWithSupabase,
  clearReferensiFromSupabase,
  computeWorkspaceProgress,
  deleteSchoolFromSupabase,
  deleteSupabaseUser,
  deleteYearWorkspaceFromSupabase,
  listSupabaseSchools,
  listSupabaseUsers,
  loadAdminSettingsFromSupabase,
  loadReferensiFromSupabase,
  loadSupabaseConfig,
  pullStateFromSupabase,
  pushStateToSupabase,
  registerSchoolAndUserInSupabase,
  saveAdminSettingsToSupabase,
  saveReferensiToSupabase,
  saveSupabaseConfig,
  saveSupabaseUser,
  testSupabaseConnection,
  updateSchoolStatusInSupabase,
} from './services/supabaseService';
import {
  getWorkspaceKey,
  resolveWorkspaceForSchoolYear,
  workspaceHasData,
} from './utils/workspaceUtils';
import {
  computeBenahiPriority,
  detectStandarFromText,
  findKamusArkas,
  findKamusBarangByArkas,
  findKamusBarangByKode,
  getStandarInfo,
  inferArkasMappingFromText,
  resolveStandarKode,
  type InferredArkasMapping,
  type ParsedKamusArkasResult,
  type ParsedKamusBarangResult,
  type ParsedRaporResult,
} from './utils/excelUtils';
import { parseIndicatorCode } from './utils/hierarchyUtils';
import { getMissingSchoolFields, isSchoolProfileComplete } from './utils/schoolValidation';
import { resolveSelectedInspirasi } from './components/FormattedCellText';
import {
  enrichRktItemWithIndicators,
  expandBenahiToRkjpRows,
  expandBenahiToRktRows,
} from './utils/rktGenerator';
import { buildStructuredBenahiPlan } from './utils/pbdRecommendations';
import {
  syncArkasItemWithReferences,
  syncRktItemWithReferences,
} from './utils/referenceMatcher';
import { updateWebFavicon } from './utils/favicon';
import {
  getDefaultPageForRole,
  getInitialActivePage,
  readPageFromLocation,
  resolveAllowedPage,
  syncUrlToLogin,
  syncUrlToPage,
} from './utils/routing';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ToastContainer } from './components/ToastContainer';
import { PrintPageStyle } from './components/PrintPageStyle';
import {
  AddBenahiModal,
  AddSchoolModal,
  KamusArkasModal,
  KamusBarangModal,
  KamusIndikatorModal,
  type PickerContext,
} from './components/Modals';
import { DashboardView } from './views/DashboardView';
import { SekolahView } from './views/SekolahView';
import { BenahiView } from './views/BenahiView';
import { RkjmView } from './views/RkjmView';
import { RkjpView } from './views/RkjpView';
import { RktView } from './views/RktView';
import { ArkasView } from './views/ArkasView';

const UploadView = lazy(() =>
  import('./views/UploadView').then((m) => ({ default: m.UploadView }))
);
const AnalisisView = lazy(() =>
  import('./views/AnalisisView').then((m) => ({ default: m.AnalisisView }))
);
const LaporanView = lazy(() =>
  import('./views/LaporanView').then((m) => ({ default: m.LaporanView }))
);
const LaporanRaporView = lazy(() =>
  import('./views/LaporanRaporView').then((m) => ({ default: m.LaporanRaporView }))
);
const DokumenView = lazy(() =>
  import('./views/DokumenView').then((m) => ({ default: m.DokumenView }))
);
const CadanganView = lazy(() =>
  import('./views/CadanganView').then((m) => ({ default: m.CadanganView }))
);
const AdminSekolahView = lazy(() =>
  import('./views/AdminViews').then((m) => ({ default: m.AdminSekolahView }))
);
const AdminMonitoringView = lazy(() =>
  import('./views/AdminViews').then((m) => ({ default: m.AdminMonitoringView }))
);
const AdminPengaturanView = lazy(() =>
  import('./views/AdminViews').then((m) => ({ default: m.AdminPengaturanView }))
);
const AdminArkasView = lazy(() =>
  import('./views/AdminArkasView').then((m) => ({ default: m.AdminArkasView }))
);
const AdminBarangView = lazy(() =>
  import('./views/AdminBarangView').then((m) => ({ default: m.AdminBarangView }))
);

function ViewFallback() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
      Memuat halaman...
    </div>
  );
}

const STATE_KEY = 'arapena_state_v2';
const AUTH_KEY = 'arapena_logged_in';
const CUSTOM_ARKAS_KEY = 'arapena_custom_arkas_v1';
const CUSTOM_BARANG_KEY = 'arapena_custom_barang_v1';

function loadCustomKamusArkas(): KamusArkasItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ARKAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadCustomKamusBarang(): KamusBarangItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BARANG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialState(): AppState {
  try {
    const customBarang = loadCustomKamusBarang();
    const barangList = [...customBarang, ...KAMUS_KODE_BARANG];
    const customArkas = loadCustomKamusArkas();
    const arkasList = [...customArkas, ...KAMUS_KODE_ARKAS];
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      const base = JSON.parse(JSON.stringify(DEFAULT_STATE)) as AppState;
      const merged: AppState = {
        ...base,
        ...parsed,
        school: { ...base.school, ...(parsed.school || {}) },
        adminSettings: { ...base.adminSettings, ...(parsed.adminSettings || {}) },
        indicators: Array.isArray(parsed.indicators) ? parsed.indicators : [],
        laporanRapor: Array.isArray(parsed.laporanRapor) ? parsed.laporanRapor : undefined,
        laporanRaporMeta: parsed.laporanRaporMeta,
        uploadedFile: parsed.uploadedFile,
        benahi: Array.isArray(parsed.benahi)
          ? parsed.benahi.map((b) => {
              const activeInsp = resolveSelectedInspirasi(b.inspirasi, b.selectedInspirasi);
              const allInds = [
                ...(Array.isArray(parsed.laporanRapor) ? parsed.laporanRapor : []),
                ...(Array.isArray(parsed.indicators) ? parsed.indicators : []),
              ];
              const bInfo = parseIndicatorCode(b.indikator || '');
              const matchedInd = allInds.find((ind) => {
                if (bInfo) {
                  const iInfo = parseIndicatorCode(ind.kode || '');
                  if (iInfo && iInfo.normalizedCode === bInfo.normalizedCode) return true;
                }
                const nm = (ind.nama || '').trim().toLowerCase();
                return nm.length >= 5 && (b.indikator || '').toLowerCase().includes(nm);
              });
              return {
                ...b,
                prioritas: matchedInd
                  ? computeBenahiPriority(matchedInd.status, matchedInd.skor)
                  : b.prioritas,
                standarKode:
                  b.standarKode ||
                  detectStandarFromText(`${activeInsp} ${b.program} ${b.indikator}`),
              };
            })
          : [],
        benahiSaved: Boolean(parsed.benahiSaved),
        benahiSavedAt: parsed.benahiSavedAt,
        rkjm: Array.isArray(parsed.rkjm)
          ? parsed.rkjm.map((r, i) => ({
              ...r,
              id: typeof r.id === 'number' ? r.id : Date.now() + i,
            }))
          : [],
        rkjp: Array.isArray(parsed.rkjp)
          ? parsed.rkjp.map((r, i) => ({
              ...r,
              id: typeof r.id === 'number' ? r.id : Date.now() + 3500 + i,
            }))
          : [],
        rkt: Array.isArray(parsed.rkt)
          ? parsed.rkt.map((r, i) =>
              enrichRktItemWithIndicators(
                {
                  ...r,
                  id: typeof r.id === 'number' ? r.id : Date.now() + 5000 + i,
                  kodeArkas: r.kodeArkas || '05.02.05',
                  standarKode:
                    r.standarKode ||
                    resolveStandarKode(undefined, r.kodeArkas || '05.02.05', r.kegiatan),
                },
                Array.isArray(parsed.indicators) ? parsed.indicators : [],
                Array.isArray(parsed.laporanRapor) ? parsed.laporanRapor : [],
                arkasList
              )
            )
          : [],
        arkas: Array.isArray(parsed.arkas)
          ? parsed.arkas.map((a, i) => {
              const text = `${a.uraian || ''} ${a.kegiatan || ''} ${a.kegiatanArkas || ''}`;
              const isFoodWanted = /\b(makan|minum|konsumsi|snack|katering|nasi\s*kotak)\b/.test(text.toLowerCase());
              const isStaleFood =
                (a.kodeBarang === '5.1.02.01.01.0052' || a.kodeBarang === '5.1.02.01.01.0053') &&
                !isFoodWanted;

              const matched = isStaleFood
                ? inferArkasMappingFromText(text, arkasList, barangList, a.standarKode)
                : (findKamusBarangByKode(a.kodeBarang || '', barangList) ||
                   findKamusBarangByArkas(a.kodeArkas || '', barangList, text));

              const curHarga = Number(a.harga) || 0;
              const resolvedKodeBarang = isStaleFood
                ? (matched as InferredArkasMapping).kodeBarang || a.kodeBarang
                : a.kodeBarang || (matched as KamusBarangItem | null)?.kodeBarang || '';
              const resolvedRekening = isStaleFood
                ? (matched as InferredArkasMapping).rekeningBelanja || a.rekeningBelanja
                : a.rekeningBelanja ||
                  (matched as KamusBarangItem | null)?.rekeningBelanja ||
                  (matched as KamusBarangItem | null)?.namaBarang ||
                  '';
              const resolvedUraian = isStaleFood && a.uraian && a.uraian.toLowerCase().includes('konsumsi')
                ? (matched as InferredArkasMapping).uraian || a.kegiatan || a.uraian
                : a.uraian;

              return {
                ...a,
                id: typeof a.id === 'number' ? a.id : Date.now() + 9000 + i,
                standarKode: resolveStandarKode(
                  a.standarKode,
                  a.kodeArkas,
                  `${a.kegiatan} ${a.kegiatanArkas}`
                ),
                kodeBarang: resolvedKodeBarang,
                rekeningBelanja: resolvedRekening,
                uraian: resolvedUraian,
                sumberDana: a.sumberDana || 'BOSP Reguler',
                satuan:
                  a.satuan && a.satuan !== 'Paket'
                    ? a.satuan
                    : matched?.satuan || a.satuan || 'Paket',
                harga: curHarga > 0 ? curHarga : matched?.harga || 0,
              };
            })
          : [],
        bospConfig: { ...DEFAULT_BOSP_CONFIG, ...(parsed.bospConfig || {}) },
        adminSchools:
          Array.isArray(parsed.adminSchools) && parsed.adminSchools.length > 0
            ? parsed.adminSchools
            : base.adminSchools,
        schoolDataMap: parsed.schoolDataMap || {},
      };

      const isUntouchedLegacyDummy =
        merged.school.npsn === '20504759' &&
        merged.school.name === 'UPT SD Negeri Remen 2' &&
        merged.school.kepsek === 'Drs. H. Sutrisno, M.Pd.' &&
        merged.indicators.length === 0 &&
        !merged.uploadedFile &&
        merged.benahi.length === 0 &&
        merged.rkjm.length === 0 &&
        merged.rkjp.length === 0 &&
        merged.rkt.length === 0 &&
        merged.arkas.length === 0;

      if (isUntouchedLegacyDummy) {
        merged.school = { ...base.school, role: merged.school.role, logo: merged.school.logo };
        merged.adminSchools = merged.adminSchools.filter((s) => s.npsn !== '20504759');
        if (merged.adminSettings.instansi === 'Dinas Pendidikan Kab. Tuban') {
          merged.adminSettings.instansi = '';
        }
      }

      return merged;
    }
  } catch {
    // Fallback to default state
  }
  return JSON.parse(JSON.stringify(DEFAULT_STATE)) as AppState;
}

function withUpdatedProgress(state: AppState): AppState {
  const npsn = state.school.npsn.trim();
  if (!npsn) {
    return state;
  }
  const progress = computeWorkspaceProgress(state);
  const exists = state.adminSchools.some((s) => s.npsn === npsn);
  const adminSchools: AdminSchool[] = exists
    ? state.adminSchools.map((s) =>
        s.npsn === npsn
          ? {
              ...s,
              name: state.school.name,
              kec: state.school.kec,
              kepsek: state.school.kepsek,
              akreditasi: state.school.akreditasi,
              progress,
              logo: state.school.logo || s.logo,
            }
          : s
      )
    : [
        ...state.adminSchools,
        {
          npsn,
          name: state.school.name,
          kec: state.school.kec,
          kepsek: state.school.kepsek,
          akreditasi: state.school.akreditasi,
          status: 'Aktif',
          progress,
          logo: state.school.logo,
        },
      ];

  const activeTahun = (state.adminSettings?.tahun || '2026').trim();
  const wsKey = getWorkspaceKey(npsn, activeTahun);

  return {
    ...state,
    adminSchools,
    schoolDataMap: {
      ...state.schoolDataMap,
      [wsKey]: {
        tahun: activeTahun,
        indicators: state.indicators,
        laporanRapor: state.laporanRapor,
        laporanRaporMeta: state.laporanRaporMeta,
        uploadedFile: state.uploadedFile,
        benahi: state.benahi,
        benahiSaved: Boolean(state.benahiSaved),
        benahiSavedAt: state.benahiSavedAt,
        rkjm: state.rkjm,
        rkjp: state.rkjp,
        rkt: state.rkt,
        arkas: state.arkas,
        bospConfig: state.bospConfig || DEFAULT_BOSP_CONFIG,
        logo: state.school.logo,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

function switchStateToYear(prev: AppState, nextTahun: string): AppState {
  const cleanPrevTahun = (prev.adminSettings?.tahun || '2026').trim();
  const cleanNextTahun = (nextTahun || '2026').trim();
  const npsn = (prev.school.npsn || '').trim();

  if (cleanPrevTahun === cleanNextTahun) {
    return prev;
  }

  const savedMap: Record<string, SchoolWorkspace> = { ...prev.schoolDataMap };
  if (npsn) {
    const prevKey = getWorkspaceKey(npsn, cleanPrevTahun);
    const outgoingWs: SchoolWorkspace = {
      tahun: cleanPrevTahun,
      indicators: prev.indicators,
      laporanRapor: prev.laporanRapor,
      laporanRaporMeta: prev.laporanRaporMeta,
      uploadedFile: prev.uploadedFile,
      benahi: prev.benahi,
      benahiSaved: Boolean(prev.benahiSaved),
      benahiSavedAt: prev.benahiSavedAt,
      rkjm: prev.rkjm,
      rkjp: prev.rkjp,
      rkt: prev.rkt,
      arkas: prev.arkas,
      bospConfig: prev.bospConfig || DEFAULT_BOSP_CONFIG,
      logo: prev.school.logo,
      updatedAt: new Date().toISOString(),
    };
    if (workspaceHasData(outgoingWs) || savedMap[prevKey]) {
      savedMap[prevKey] = outgoingWs;
    }
  }

  const nextWs = resolveWorkspaceForSchoolYear(savedMap, npsn, cleanNextTahun, {
    fallbackLogo: prev.school.logo,
    fallbackBospConfig: DEFAULT_BOSP_CONFIG,
    allowUntaggedLegacy: false,
  });

  const nextState: AppState = {
    ...prev,
    adminSettings: { ...prev.adminSettings, tahun: cleanNextTahun },
    indicators: nextWs.indicators,
    laporanRapor: nextWs.laporanRapor,
    laporanRaporMeta: nextWs.laporanRaporMeta,
    uploadedFile: nextWs.uploadedFile,
    benahi: nextWs.benahi,
    benahiSaved: Boolean(nextWs.benahiSaved),
    benahiSavedAt: nextWs.benahiSavedAt,
    rkjm: nextWs.rkjm,
    rkjp: nextWs.rkjp || [],
    rkt: nextWs.rkt,
    arkas: nextWs.arkas,
    bospConfig: nextWs.bospConfig || DEFAULT_BOSP_CONFIG,
    schoolDataMap: savedMap,
  };

  return npsn
    ? {
        ...nextState,
        adminSchools: nextState.adminSchools.map((s) =>
          s.npsn === npsn ? { ...s, progress: computeWorkspaceProgress(nextState) } : s
        ),
      }
    : nextState;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [loggedIn, setLoggedIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTH_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [activePage, setActivePage] = useState<PageId>(() =>
    getInitialActivePage(state.school.role, isSchoolProfileComplete(state.school))
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [sbConfig, setSbConfig] = useState<SupabaseConfig>(() => loadSupabaseConfig());
  const [sbConnected, setSbConnected] = useState(false);
  const [savingDb, setSavingDb] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [customKamusArkas, setCustomKamusArkas] = useState<KamusArkasItem[]>(() =>
    loadCustomKamusArkas()
  );
  const [customKamusBarang, setCustomKamusBarang] = useState<KamusBarangItem[]>(() =>
    loadCustomKamusBarang()
  );
  const [kamusIndOpen, setKamusIndOpen] = useState(false);
  const [kamusArkasOpen, setKamusArkasOpen] = useState(false);
  const [kamusBarangOpen, setKamusBarangOpen] = useState(false);
  const [arkasPickerTarget, setArkasPickerTarget] = useState<
    | { type: 'rkt'; id: number }
    | { type: 'arkas'; id: number }
    | null
  >(null);
  const [barangPickerTarget, setBarangPickerTarget] = useState<
    | { type: 'rkt'; id: number }
    | { type: 'arkas'; id: number }
    | null
  >(null);
  const [addBenahiOpen, setAddBenahiOpen] = useState(false);
  const [addSchoolOpen, setAddSchoolOpen] = useState(false);

  const autoSyncTimer = useRef<number | null>(null);
  const isFirstRender = useRef(true);
  const latestStateRef = useRef<AppState>(state);
  latestStateRef.current = state;
  const localPersistTimer = useRef<number | null>(null);
  const isFirstPersist = useRef(true);

  const mergedKamusArkas = useMemo(() => {
    return customKamusArkas.length > 0 ? customKamusArkas : KAMUS_KODE_ARKAS;
  }, [customKamusArkas]);

  const mergedKamusBarang = useMemo(() => {
    return customKamusBarang.length > 0 ? customKamusBarang : KAMUS_KODE_BARANG;
  }, [customKamusBarang]);

  const persistStateNow = useCallback((target?: AppState) => {
    if (localPersistTimer.current) {
      window.clearTimeout(localPersistTimer.current);
      localPersistTimer.current = null;
    }
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(target || latestStateRef.current));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const notify = useCallback(
    (message: string, type: ToastItem['type'] = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, type === 'error' ? 6000 : 3500);
    },
    []
  );

  // Simpan otomatis ke localStorage secara debounced agar klik/input tetap ringan
  useEffect(() => {
    if (isFirstPersist.current) {
      isFirstPersist.current = false;
      return;
    }
    if (localPersistTimer.current) {
      window.clearTimeout(localPersistTimer.current);
    }
    localPersistTimer.current = window.setTimeout(() => {
      localPersistTimer.current = null;
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // Ignore quota errors
      }
    }, 450);
  }, [state]);

  // Pastikan perubahan tertunda langsung tersimpan saat halaman ditutup atau pindah tab
  useEffect(() => {
    const flushPending = () => {
      if (localPersistTimer.current) {
        persistStateNow();
      }
    };
    window.addEventListener('pagehide', flushPending);
    window.addEventListener('beforeunload', flushPending);
    return () => {
      flushPending();
      window.removeEventListener('pagehide', flushPending);
      window.removeEventListener('beforeunload', flushPending);
    };
  }, [persistStateNow]);

  // Sinkronisasi favicon browser web sesuai halaman login, peran Admin Dinas (logo kabupaten), atau logo sekolah
  useEffect(() => {
    const isAdminOrLogin = !loggedIn || state.school.role === 'Admin Dinas';
    const activeLogo = isAdminOrLogin
      ? state.adminSettings?.logoKabupaten || state.adminSettings?.logoSidebar
      : state.school.logo ||
        state.adminSettings?.logoSidebar ||
        state.adminSettings?.logoKabupaten;
    updateWebFavicon(activeLogo);
  }, [
    loggedIn,
    state.school.role,
    state.school.logo,
    state.adminSettings?.logoKabupaten,
    state.adminSettings?.logoSidebar,
  ]);

  // Cek koneksi latar belakang Supabase bila dikonfigurasi di env/kodingan
  useEffect(() => {
    if (sbConfig.url && sbConfig.anonKey) {
      void testSupabaseConnection(sbConfig).then((res) => {
        setSbConnected(res.ok);
        if (res.ok && res.detectedMode && res.detectedMode !== sbConfig.mode) {
          const updated = { ...sbConfig, mode: res.detectedMode };
          setSbConfig(updated);
          saveSupabaseConfig(updated);
        }
        if (res.ok) {
          const activeCfg =
            res.detectedMode && res.detectedMode !== sbConfig.mode
              ? { ...sbConfig, mode: res.detectedMode }
              : sbConfig;
          void listSupabaseUsers(activeCfg).then((u) => {
            if (u.length) setState((prev) => ({ ...prev, users: u }));
          });
          void loadAdminSettingsFromSupabase(activeCfg).then((setRes) => {
            if (setRes.ok && setRes.settings) {
              setState((prev) => {
                const updated: AppState = {
                  ...prev,
                  adminSettings: {
                    ...prev.adminSettings,
                    ...setRes.settings,
                  },
                };
                try {
                  localStorage.setItem(STATE_KEY, JSON.stringify(updated));
                } catch {
                  // Ignore storage quota errors
                }
                return updated;
              });
            }
          });
          void loadReferensiFromSupabase(activeCfg).then((refRes) => {
            if (refRes.barangItems && refRes.barangItems.length > 0) {
              setCustomKamusBarang(refRes.barangItems);
              try {
                localStorage.setItem(CUSTOM_BARANG_KEY, JSON.stringify(refRes.barangItems));
              } catch {
                // Ignore storage quota errors
              }
            }
            if (refRes.arkasItems && refRes.arkasItems.length > 0) {
              setCustomKamusArkas(refRes.arkasItems);
              try {
                localStorage.setItem(CUSTOM_ARKAS_KEY, JSON.stringify(refRes.arkasItems));
              } catch {
                // Ignore storage quota errors
              }
            }
          });
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronisasi latar belakang otomatis (debounced) bila dikonfigurasi
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!loggedIn || !sbConfig.autoSync || !sbConnected || !sbConfig.url || !sbConfig.anonKey) {
      return;
    }
    if (autoSyncTimer.current) {
      window.clearTimeout(autoSyncTimer.current);
    }
    autoSyncTimer.current = window.setTimeout(() => {
      void pushStateToSupabase(state, sbConfig);
    }, 1500);

    return () => {
      if (autoSyncTimer.current) window.clearTimeout(autoSyncTimer.current);
    };
  }, [state, sbConfig, sbConnected, loggedIn]);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => withUpdatedProgress(updater(prev)));
  }, []);

  const handleRegister = async (payload: {
    namaSekolah: string;
    npsn: string;
    role: UserRole;
    username: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ ok: boolean; message?: string; savedToDb?: boolean; pendingApproval?: boolean }> => {
    const { namaSekolah, npsn, role, username, password, confirmPassword } = payload;
    const cleanNama = namaSekolah.trim();
    const cleanNpsn = npsn.trim();
    const cleanUsername = username.trim();
    const targetRole: UserRole = role || 'Operator Sekolah';

    if (!cleanNama || !cleanNpsn || !cleanUsername || !password || !confirmPassword) {
      const msg = 'Mohon lengkapi seluruh kolom formulir pendaftaran.';
      notify(`Pendaftaran Gagal: ${msg}`, 'error');
      return { ok: false, message: msg };
    }
    if (password.length < 4) {
      const msg = 'Kata sandi minimal 4 karakter.';
      notify(`Pendaftaran Gagal: ${msg}`, 'error');
      return { ok: false, message: msg };
    }
    if (password !== confirmPassword) {
      const msg = 'Kata sandi dan konfirmasi kata sandi tidak cocok.';
      notify(`Pendaftaran Gagal: ${msg}`, 'error');
      return { ok: false, message: msg };
    }

    let savedToDb = false;
    let dbErrorMsg = '';
    let createdUserId = `usr_${Date.now()}`;

    if (sbConfig.url && sbConfig.anonKey) {
      const sbRes = await registerSchoolAndUserInSupabase(
        {
          namaSekolah: cleanNama,
          npsn: cleanNpsn,
          role: targetRole,
          username: cleanUsername,
          password,
          tahunAktif: state.adminSettings.tahun || '2026',
        },
        sbConfig
      );
      if (sbRes.ok) {
        savedToDb = true;
        setSbConnected(true);
        if (sbRes.id) createdUserId = sbRes.id;
      } else if (sbRes.duplicate) {
        notify(`Pendaftaran Gagal: ${sbRes.message}`, 'error');
        return { ok: false, message: sbRes.message };
      } else {
        setSbConnected(false);
        dbErrorMsg = sbRes.message;
      }
    } else {
      const lowerUsername = cleanUsername.toLowerCase();
      const existingUsername = (state.users || []).find(
        (u) => u.username.toLowerCase() === lowerUsername
      );
      if (existingUsername) {
        const msg = `Username "${cleanUsername}" sudah digunakan. Silakan pilih username lain.`;
        notify(`Pendaftaran Gagal: ${msg}`, 'error');
        return { ok: false, message: msg };
      }

      const existingRoleForSchool = (state.users || []).find(
        (u) => u.npsn === cleanNpsn && u.role === targetRole
      );
      if (existingRoleForSchool) {
        const msg = `Akun dengan peran ${targetRole} untuk NPSN ${cleanNpsn} sudah terdaftar.`;
        notify(`Pendaftaran Gagal: ${msg}`, 'error');
        return { ok: false, message: msg };
      }
    }

    const newUser: AppUserAccount = {
      id: createdUserId,
      username: cleanUsername,
      nama:
        targetRole === 'Kepala Sekolah'
          ? `Kepala Sekolah - ${cleanNama}`
          : `Operator - ${cleanNama}`,
      role: targetRole,
      npsn: cleanNpsn,
      aktif: false,
      updatedAt: new Date().toISOString(),
    };

    const existingSchool = state.adminSchools.find((s) => s.npsn === cleanNpsn);
    const updatedAdminSchools: AdminSchool[] = existingSchool
      ? state.adminSchools.map((s) =>
          s.npsn === cleanNpsn ? { ...s, name: s.name || cleanNama } : s
        )
      : [
          ...state.adminSchools,
          {
            name: cleanNama,
            npsn: cleanNpsn,
            kec: '',
            kepsek: '',
            akreditasi: 'B',
            status: 'Menunggu Konfirmasi',
            progress: 0,
          },
        ];

    const lowerUser = cleanUsername.toLowerCase();
    setState((prev) => {
      const filteredUsers = (prev.users || []).filter(
        (u) =>
          u.username.toLowerCase() !== lowerUser &&
          !(u.npsn === cleanNpsn && u.role === targetRole)
      );
      return {
        ...prev,
        users: [...filteredUsers, newUser],
        adminSchools: updatedAdminSchools,
      };
    });

    if (savedToDb) {
      notify(
        `Pendaftaran dikirim! Akun ${targetRole} (${cleanUsername}) menunggu konfirmasi aktivasi Admin Dinas.`,
        'info'
      );
      return { ok: true, savedToDb: true, pendingApproval: true };
    }

    const fallbackMsg = dbErrorMsg
      ? `Akun tersimpan sementara di perangkat lokal dan menunggu konfirmasi Admin Dinas (gagal sinkron Supabase: ${dbErrorMsg}).`
      : 'Akun tersimpan sementara di perangkat lokal dan menunggu konfirmasi Admin Dinas.';
    notify(fallbackMsg, 'info');
    return { ok: true, savedToDb: false, pendingApproval: true, message: fallbackMsg };
  };

  const handleLogin = async (username: string, password: string, selectedRole?: UserRole) => {
    if (!username || !password) {
      notify('Mohon lengkapi username dan kata sandi.', 'error');
      return;
    }

    let role: UserRole = selectedRole || 'Operator Sekolah';
    let targetNpsn = '';
    let welcomeActor = '';

    if (sbConfig.url && sbConfig.anonKey) {
      const authRes = await authenticateWithSupabase(username, password, sbConfig);
      if (authRes.handled) {
        if (!authRes.ok || !authRes.user) {
          const msg = authRes.message || 'Username atau kata sandi salah.';
          const isNotFound = /tidak ditemukan/i.test(msg);
          notify(
            isNotFound
              ? 'Akun belum terdaftar di database Supabase. Silakan daftar melalui menu "Daftar Sekolah Baru" agar akun tersimpan ke database.'
              : msg,
            'error'
          );
          return;
        }
        role = authRes.user.role;
        targetNpsn = authRes.user.npsn || '';
        welcomeActor = authRes.user.nama;

        const pulled = await pullStateFromSupabase(
          {
            ...state,
            school: { ...state.school, role, npsn: targetNpsn || state.school.npsn },
          },
          sbConfig,
          targetNpsn || undefined
        );

        if (pulled.ok && pulled.state && role !== 'Admin Dinas' && targetNpsn) {
          const pulledSch = (pulled.state.adminSchools || []).find((s) => s.npsn === targetNpsn);
          if (pulledSch?.status === 'Menunggu Konfirmasi') {
            notify('Akun sekolah Anda masih menunggu konfirmasi aktivasi dari Admin Dinas.', 'error');
            return;
          }
          if (pulledSch?.status === 'Nonaktif') {
            notify('Akun sekolah Anda sedang dinonaktifkan oleh Admin Dinas.', 'error');
            return;
          }
        }

        if (pulled.ok && pulled.state) {
          setState(pulled.state);
          setSbConnected(true);
        } else {
          setState((prev) => ({
            ...prev,
            school: { ...prev.school, role },
          }));
        }

        const nextPage = getDefaultPageForRole(role);
        localStorage.setItem(AUTH_KEY, 'true');
        setLoggedIn(true);
        setActivePage(nextPage);
        syncUrlToPage(nextPage, true);
        notify(`Selamat datang${welcomeActor ? `, ${welcomeActor}` : ''}! Masuk sebagai ${role}.`, 'success');
        return;
      }
    }

    const cleanInput = username.trim();
    const lower = cleanInput.toLowerCase();

    // 1. Cari berdasarkan kecocokan Username persis
    let matchedLocalUser = (state.users || []).find(
      (u) => u.username.toLowerCase() === lower || (u.email && u.email.toLowerCase() === lower)
    );

    // 2. Jika input berupa NPSN (atau username tidak ketemu), cocokkan NPSN + Peran yang dipilih
    if (!matchedLocalUser && selectedRole) {
      matchedLocalUser = (state.users || []).find(
        (u) => (u.npsn === cleanInput || u.username.toLowerCase() === lower) && u.role === selectedRole
      );
    }

    // 3. Fallback: jika login menggunakan NPSN tanpa spesifikasi peran spesifik
    if (!matchedLocalUser) {
      matchedLocalUser = (state.users || []).find((u) => u.npsn === cleanInput);
    }

    if (matchedLocalUser) {
      if (!matchedLocalUser.aktif) {
        const matchedSchStatus = state.adminSchools.find(
          (s) => s.npsn === matchedLocalUser?.npsn
        )?.status;
        notify(
          matchedSchStatus === 'Menunggu Konfirmasi'
            ? 'Akun Anda belum aktif. Silakan tunggu konfirmasi aktivasi dari Admin Dinas.'
            : 'Akun ini sedang dinonaktifkan oleh Admin Dinas.',
          'error'
        );
        return;
      }
      role = matchedLocalUser.role;
      targetNpsn = matchedLocalUser.npsn;
      welcomeActor = matchedLocalUser.nama;
    } else {
      if (lower === 'admin' || lower.includes('admin@')) role = 'Admin Dinas';
      else if (lower === 'kepsek' || lower.includes('kepsek@')) role = 'Kepala Sekolah';
      else if (selectedRole) {
        role = selectedRole;
        if (/^\d{8}$/.test(cleanInput)) {
          targetNpsn = cleanInput;
        }
      } else if (/^\d{8}$/.test(cleanInput)) {
        targetNpsn = cleanInput;
      }
    }

    if (role !== 'Admin Dinas' && targetNpsn) {
      const targetSch = state.adminSchools.find((s) => s.npsn === targetNpsn);
      if (targetSch?.status === 'Menunggu Konfirmasi') {
        notify('Akun sekolah Anda masih menunggu konfirmasi aktivasi dari Admin Dinas.', 'error');
        return;
      }
      if (targetSch?.status === 'Nonaktif') {
        notify('Akun sekolah ini sedang dinonaktifkan oleh Admin Dinas.', 'error');
        return;
      }
    }

    setState((prev) => {
      const targetSchool = targetNpsn
        ? prev.adminSchools.find((s) => s.npsn === targetNpsn)
        : undefined;
      const activeTahun = (prev.adminSettings?.tahun || '2026').trim();
      const ws = targetNpsn
        ? resolveWorkspaceForSchoolYear(prev.schoolDataMap, targetNpsn, activeTahun, {
            fallbackLogo: targetSchool?.logo,
            allowUntaggedLegacy: true,
          })
        : undefined;
      if (targetSchool && targetSchool.npsn !== prev.school.npsn) {
        return {
          ...prev,
          school: {
            ...prev.school,
            name: targetSchool.name,
            npsn: targetSchool.npsn,
            kec: targetSchool.kec,
            kepsek: targetSchool.kepsek,
            akreditasi: targetSchool.akreditasi,
            role,
            logo: ws?.logo || targetSchool.logo,
          },
          indicators: ws?.indicators || [],
          laporanRapor: ws?.laporanRapor,
          laporanRaporMeta: ws?.laporanRaporMeta,
          uploadedFile: ws?.uploadedFile,
          benahi: ws?.benahi || [],
          benahiSaved: Boolean(ws?.benahiSaved),
          benahiSavedAt: ws?.benahiSavedAt,
          rkjm: ws?.rkjm || [],
          rkjp: ws?.rkjp || [],
          rkt: ws?.rkt || [],
          arkas: ws?.arkas || [],
          bospConfig: ws?.bospConfig || DEFAULT_BOSP_CONFIG,
        };
      }
      return {
        ...prev,
        school: {
          ...prev.school,
          role,
          ...(targetSchool
            ? {
                name: targetSchool.name,
                npsn: targetSchool.npsn,
                logo: ws?.logo || targetSchool.logo || prev.school.logo,
              }
            : {}),
        },
      };
    });
    const nextPage = getDefaultPageForRole(role);
    localStorage.setItem(AUTH_KEY, 'true');
    setLoggedIn(true);
    setActivePage(nextPage);
    syncUrlToPage(nextPage, true);
    notify(`Selamat datang${welcomeActor ? `, ${welcomeActor}` : ''}! Masuk sebagai ${role}.`, 'success');
  };

  const handleLogout = () => {
    localStorage.removeItem(AUTH_KEY);
    setLoggedIn(false);
    setSidebarOpen(false);
    syncUrlToLogin();
    notify('Anda telah keluar dari aplikasi.', 'info');
  };

  const handleSaveMenuToDatabase = async (menuLabel: string, overrideState?: AppState) => {
    const targetState = overrideState || state;
    const computedState = withUpdatedProgress(targetState);
    setState(computedState);
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(computedState));
    } catch {
      // Ignore quota errors
    }

    if (sbConfig.url && sbConfig.anonKey) {
      setSavingDb(true);
      try {
        const res = await pushStateToSupabase(computedState, sbConfig);
        if (res.ok) {
          setSbConnected(true);
          notify(`Data ${menuLabel} berhasil disimpan ke database.`, 'success');
        } else {
          setSbConnected(false);
          notify(
            `Gagal menyimpan ${menuLabel} ke database Supabase (${res.message}). Data saat ini hanya tersimpan di perangkat lokal.`,
            'error'
          );
        }
      } catch (err) {
        setSbConnected(false);
        const errMsg = err instanceof Error ? err.message : 'Terjadi kesalahan koneksi.';
        notify(
          `Gagal menyimpan ${menuLabel} ke database Supabase (${errMsg}). Data saat ini hanya tersimpan di perangkat lokal.`,
          'error'
        );
      } finally {
        setSavingDb(false);
      }
    } else {
      setSbConnected(false);
      notify(
        `Gagal menyimpan ${menuLabel} ke database: Koneksi Supabase belum dikonfigurasi. Data saat ini hanya tersimpan di perangkat lokal.`,
        'error'
      );
    }
  };

  const navigateToPage = useCallback((page: PageId, replace = false) => {
    const safePage = resolveAllowedPage(page, state.school.role);
    setActivePage((prev) => {
      if (prev !== safePage) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return safePage;
    });
    syncUrlToPage(safePage, replace);
  }, [state.school.role]);

  // Sinkronisasi URL, tab title, dan proteksi role saat halaman aktif berubah
  useEffect(() => {
    if (!loggedIn) {
      document.title = 'Masuk — ARAPENA';
      return;
    }
    const allowedPage = resolveAllowedPage(activePage, state.school.role);
    if (allowedPage !== activePage) {
      setActivePage(allowedPage);
      syncUrlToPage(allowedPage, true);
      return;
    }
    const meta = PAGE_META[allowedPage];
    document.title = meta ? `${meta.title} — ARAPENA` : 'ARAPENA - Analisis Rapor Pendidikan';
  }, [loggedIn, activePage, state.school.role]);

  // Dukungan tombol Back / Forward browser
  useEffect(() => {
    if (!loggedIn) return;
    const handlePopState = () => {
      const fromUrl = readPageFromLocation();
      if (!fromUrl) return;
      const allowedPage = resolveAllowedPage(fromUrl, state.school.role);
      if (allowedPage === 'upload' && !isSchoolProfileComplete(state.school)) {
        setActivePage('sekolah');
        syncUrlToPage('sekolah', true);
        return;
      }
      setActivePage(allowedPage);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [loggedIn, state.school]);

  const handleNavigate = useCallback(
    (page: PageId) => {
      const currentSchool = latestStateRef.current.school;
      if (page === 'upload' && !isSchoolProfileComplete(currentSchool)) {
        const missing = getMissingSchoolFields(currentSchool);
        notify(
          `Menu Upload Rapor terkunci. Lengkapi Profil Sekolah terlebih dahulu (${missing.join(', ')}).`,
          'warning'
        );
        navigateToPage('sekolah');
        setSidebarOpen(false);
        return;
      }
      navigateToPage(page);
      setSidebarOpen(false);
    },
    [navigateToPage, notify]
  );

  // School handlers
  const handleSaveSchool = (updated: SchoolProfile) => {
    const npsn = updated.npsn;
    const updatedAdminSchools = state.adminSchools.map((s) =>
      s.npsn === npsn
        ? {
            ...s,
            name: updated.name,
            kec: updated.kec,
            kepsek: updated.kepsek,
            akreditasi: updated.akreditasi,
            logo: updated.logo,
          }
        : s
    );
    const nextState = { ...state, adminSchools: updatedAdminSchools, school: updated };
    void handleSaveMenuToDatabase('Profil Sekolah', nextState);
  };

  const handleRoleChange = (role: UserRole) => {
    setState((prev) => ({ ...prev, school: { ...prev.school, role } }));
    notify(`Peran aktif diubah ke: ${role}`, 'info');
  };

  const handleSchoolLogoChange = (logo: string | undefined) => {
    updateState((prev) => {
      const npsn = prev.school.npsn;
      const updatedAdminSchools = prev.adminSchools.map((s) =>
        s.npsn === npsn ? { ...s, logo } : s
      );
      return {
        ...prev,
        adminSchools: updatedAdminSchools,
        school: { ...prev.school, logo },
      };
    });
    notify(
      logo
        ? 'Logo sekolah berhasil diperbarui.'
        : 'Logo sekolah dihapus. Kembali ke logo bawaan.',
      'success'
    );
  };

  // Upload handler — RKJM, RKT, dan ARKAS tidak otomatis terisi sebelum Benahi dilaksanakan & disimpan
  const handleParsedRapor = (result: ParsedRaporResult, fileInfo: UploadedFileInfo) => {
    updateState((prev) => ({
      ...prev,
      uploadedFile: fileInfo,
      indicators: result.indicators,
      laporanRapor: result.laporanRapor && result.laporanRapor.length > 0 ? result.laporanRapor : undefined,
      laporanRaporMeta: result.laporanRaporMeta,
      benahi: result.benahi,
      benahiSaved: false,
      benahiSavedAt: undefined,
      rkjm: [],
      rkjp: [],
      rkt: [],
      arkas: [],
    }));
    notify('Berhasil Upload Rapor Pendidikan', 'success');
  };

  const handleDeleteUploadedFile = () => {
    const activeNpsn = state.school.npsn.trim();
    const activeTahun = (state.adminSettings?.tahun || '2026').trim();
    updateState((prev) => ({
      ...prev,
      uploadedFile: undefined,
      indicators: [],
      laporanRapor: undefined,
      laporanRaporMeta: undefined,
      benahi: [],
      benahiSaved: false,
      benahiSavedAt: undefined,
      rkjm: [],
      rkjp: [],
      rkt: [],
      arkas: [],
    }));
    if (sbConnected && sbConfig.url && sbConfig.anonKey && activeNpsn) {
      void deleteYearWorkspaceFromSupabase(activeNpsn, activeTahun, sbConfig);
    }
    notify(`File dan data Rapor Pendidikan tahun ${activeTahun} berhasil dihapus.`, 'info');
  };

  // Analisis inline akar masalah update
  const handleUpdateIndicatorAkar = (kode: string, nama: string, akar: string) => {
    updateState((prev) => ({
      ...prev,
      indicators: prev.indicators.map((i) =>
        i.kode === kode && i.nama === nama ? { ...i, akar } : i
      ),
    }));
  };

  // Benahi handlers
  const handleAddBenahi = (item: {
    indikator: string;
    akar: string;
    program: string;
    inspirasi: string;
    tautan: string;
    prioritas: PrioritasLevel;
    status: BenahiStatus;
    pilihanBiaya?: BenahiBiayaMode;
  }) => {
    const newItem: BenahiItem = { id: Date.now(), ...item };
    updateState((prev) => ({
      ...prev,
      benahi: [...prev.benahi, newItem],
      benahiSaved: false,
    }));
    notify('Program Benahi ditambahkan.');
  };

  const handleBulkSetBenahiBiaya = useCallback(
    (mode: BenahiBiayaMode) => {
      updateState((prev) => ({
        ...prev,
        benahi: prev.benahi.map((b) => ({ ...b, pilihanBiaya: mode })),
        benahiSaved: false,
      }));
      const label =
        mode === 'Berbiaya'
          ? 'Berbiaya saja'
          : mode === 'Tidak Berbiaya'
            ? 'Tidak Berbiaya saja'
            : 'Keduanya (Berbiaya & Tidak Berbiaya)';
      notify(`Skema biaya semua Program Benahi diatur ke ${label}.`, 'info');
    },
    [updateState, notify]
  );

  const handleSaveBenahi = () => {
    if (!state.benahi.length) {
      notify('Belum ada Program Benahi untuk disimpan.', 'info');
      return;
    }
    const nextState: AppState = {
      ...state,
      benahiSaved: true,
      benahiSavedAt: new Date().toISOString(),
    };
    void handleSaveMenuToDatabase('Program Benahi', nextState);
  };

  const connectedBenahiIndicators = useMemo(() => {
    const set = new Set<string>();
    const addKey = (val?: string) => {
      if (!val) return;
      const trimmed = val.trim().toLowerCase();
      if (trimmed) set.add(trimmed);
      const info = parseIndicatorCode(val);
      if (info) set.add(info.normalizedCode.toLowerCase());
    };
    state.rkjm.forEach((r) => addKey(r.identifikasi));
    state.rkjp.forEach((r) => addKey(r.identifikasi));
    state.rkt.forEach((r) => addKey(r.identifikasi));
    return set;
  }, [state.rkjm, state.rkjp, state.rkt]);

  const handleUpdateBenahi = useCallback(
    (id: number, patch: Partial<BenahiItem>) => {
      updateState((prev) => ({
        ...prev,
        benahi: prev.benahi.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        benahiSaved: false,
      }));
    },
    [updateState]
  );

  const handleDeleteBenahi = useCallback(
    (id: number) => {
      updateState((prev) => ({
        ...prev,
        benahi: prev.benahi.filter((b) => b.id !== id),
        benahiSaved: false,
      }));
      notify('Program Benahi dihapus.', 'info');
    },
    [updateState, notify]
  );

  const pushBenahiItemsToPipeline = useCallback(
    (benahiItems: BenahiItem[], label?: string) => {
      if (!benahiItems.length) {
        notify('Belum ada indikator prioritas untuk dikirim.', 'info');
        return;
      }

    let rkjmAdded = 0;
    let rkjpAdded = 0;
    let rktAdded = 0;
    let arkasAdded = 0;

    updateState((prev) => {
      const tahunAktif = prev.adminSettings.tahun || '2026';
      let seq = Date.now();
      const nextId = () => ++seq;

      const nextRkjm: RkjmItem[] = [...prev.rkjm];
      const nextRkjp: RkjpItem[] = [...prev.rkjp];
      const nextRkt: RktItem[] = [...prev.rkt];
      const nextArkas: ArkasItem[] = [...prev.arkas];

      benahiItems.forEach((b) => {
        const plan = buildStructuredBenahiPlan({
          indikator: b.indikator,
          akar: b.akar,
          program: b.program,
          inspirasi: b.inspirasi,
          selectedInspirasi: b.selectedInspirasi,
          standarOverride: b.standarKode,
          tahun: tahunAktif,
          kamusArkas: mergedKamusArkas,
          kamusBarang: mergedKamusBarang,
        });

        const biayaMode: BenahiBiayaMode = b.pilihanBiaya || 'Semua';
        const includeFree = biayaMode === 'Semua' || biayaMode === 'Tidak Berbiaya';
        const includeCosted = biayaMode === 'Semua' || biayaMode === 'Berbiaya';

        // 1. Hubungkan ke RKJM sesuai pilihan Berbiaya / Tidak Berbiaya
        const stripTag = (txt: string) =>
          String(txt || '')
            .replace(/^\[(?:TIDAK\s+)?(?:BERBIAYA|BERBAYAR)\]\s*/i, '')
            .trim();
        const isBudgetedExplanation = (txt: string) =>
          /\[ARKAS\b|Anggaran:\s*Rp\s*[1-9]/i.test(String(txt || ''));

        if (includeFree) {
          const freeKegiatan = stripTag(plan.tidakBerbiaya.benahi);
          const freePenjelasan = plan.tidakBerbiaya.kegiatan
            .map((uraian, i) => `${i + 1}. ${uraian}`)
            .join('\n');
          if (
            !nextRkjm.some(
              (r) =>
                r.identifikasi === b.indikator &&
                stripTag(r.kegiatan) === freeKegiatan &&
                !isBudgetedExplanation(r.penjelasan)
            )
          ) {
            nextRkjm.push({
              id: nextId(),
              identifikasi: b.indikator,
              akar: b.akar,
              kegiatan: freeKegiatan,
              penjelasan: freePenjelasan,
              y25: true,
              p25: 100,
              y26: true,
              p26: 100,
              y27: false,
              p27: 0,
              y28: false,
              p28: 0,
            });
            rkjmAdded++;
          }
        }

        if (includeCosted) {
          const costedKegiatan = stripTag(plan.berbiaya.benahi);
          const costedPenjelasan = plan.berbiaya.kegiatan
            .map(
              (act, i) =>
                `${i + 1}. ${act.uraian} [ARKAS ${act.kodeArkas} | Rek. ${act.kodeBarang}]`
            )
            .join('\n');
          if (
            !nextRkjm.some(
              (r) =>
                r.identifikasi === b.indikator &&
                stripTag(r.kegiatan) === costedKegiatan &&
                isBudgetedExplanation(r.penjelasan)
            )
          ) {
            nextRkjm.push({
              id: nextId(),
              identifikasi: b.indikator,
              akar: b.akar,
              kegiatan: costedKegiatan,
              penjelasan: costedPenjelasan,
              y25: true,
              p25: 100,
              y26: true,
              p26: 100,
              y27: false,
              p27: 0,
              y28: false,
              p28: 0,
            });
            rkjmAdded++;
          }
        }

        // 2. Hubungkan ke RKJP
        const rkjpDrafts = expandBenahiToRkjpRows(
          b,
          tahunAktif,
          nextId(),
          mergedKamusArkas,
          mergedKamusBarang
        );
        rkjpDrafts.forEach((d) => {
          const exists = nextRkjp.some(
            (r) =>
              r.identifikasi === d.identifikasi &&
              r.penjelasan.trim().toLowerCase() === d.penjelasan.trim().toLowerCase()
          );
          if (!exists) {
            nextRkjp.push({ ...d, id: nextId() });
            rkjpAdded++;
          }
        });

        // 3. Hubungkan ke RKT (14 kolom + skor indikator)
        const rktDrafts = expandBenahiToRktRows(
          b,
          tahunAktif,
          nextId(),
          mergedKamusArkas,
          mergedKamusBarang,
          prev.indicators,
          prev.laporanRapor
        );
        rktDrafts.forEach((d) => {
          const exists = nextRkt.some(
            (r) =>
              r.identifikasi === d.identifikasi &&
              r.penjelasan.trim().toLowerCase() === d.penjelasan.trim().toLowerCase()
          );
          if (!exists) {
            nextRkt.push({ ...d, id: nextId() });
            rktAdded++;
          }
        });

        // 4. Hubungkan item [BERBIAYA] langsung ke ARKAS
        rktDrafts
          .filter((r) => r.biaya === 'Ya')
          .forEach((item) => {
            const text = `${item.penjelasan || ''} ${item.kegiatan}`;
            const mapping = inferArkasMappingFromText(
              text,
              mergedKamusArkas,
              mergedKamusBarang,
              item.standarKode
            );
            const kodeArkas =
              item.kodeArkas && item.kodeArkas !== '05.02.05' ? item.kodeArkas : mapping.kodeArkas;
            const ref = findKamusArkas(kodeArkas, mergedKamusArkas);
            const refBarang =
              (item.kodeBarang
                ? findKamusBarangByKode(item.kodeBarang, mergedKamusBarang)
                : null) ||
              findKamusBarangByKode(mapping.kodeBarang, mergedKamusBarang) ||
              findKamusBarangByArkas(kodeArkas, mergedKamusBarang, text);
            const standarKode = resolveStandarKode(item.standarKode, kodeArkas, text);
            const uraian =
              item.penjelasan || refBarang?.namaBarang || mapping.uraian || item.kegiatan;
            const already = nextArkas.some(
              (a) =>
                a.kegiatan.trim().toLowerCase() === item.kegiatan.trim().toLowerCase() &&
                a.kodeArkas === kodeArkas &&
                a.uraian.trim().toLowerCase() === uraian.trim().toLowerCase()
            );
            if (!already) {
              nextArkas.push({
                id: nextId(),
                standarKode,
                kodeArkas,
                kegiatan: item.kegiatan,
                penjelasan: item.penjelasan,
                kegiatanArkas:
                  ref?.komponen || mapping.kegiatanArkas || getStandarInfo(standarKode).nama,
                kodeBarang: item.kodeBarang || refBarang?.kodeBarang || mapping.kodeBarang,
                rekeningBelanja:
                  item.rekeningBelanja || refBarang?.rekeningBelanja || mapping.rekeningBelanja,
                sumberDana: item.sumberDana || 'BOSP Reguler',
                jenisBelanja: refBarang?.jenis || mapping.jenisBelanja || 'Jasa',
                uraian,
                bulan: 'Januari',
                volume: 1,
                satuan: refBarang?.satuan || mapping.satuan || 'Paket',
                harga: refBarang?.harga || mapping.harga || 65000,
              });
              arkasAdded++;
            }
          });
      });

      return {
        ...prev,
        rkjm: nextRkjm,
        rkjp: nextRkjp,
        rkt: nextRkt,
        arkas: nextArkas,
      };
    });

    const totalAdded = rkjmAdded + rkjpAdded + rktAdded + arkasAdded;
    if (totalAdded > 0) {
      notify(
        `${label || 'Indikator prioritas'} dikirim & terhubung (${rkjmAdded} RKJM, ${rkjpAdded} RKJP, ${rktAdded} RKT, ${arkasAdded} ARKAS).`
      );
    } else {
      notify(
        `${label || 'Indikator prioritas'} sudah terhubung di RKJM, RKJP, RKT, dan ARKAS.`,
        'info'
      );
    }
  }, [mergedKamusArkas, mergedKamusBarang, updateState, notify]);

  const handleSendBenahiPriority = useCallback(
    (item: BenahiItem) => {
      pushBenahiItemsToPipeline([item], `Indikator "${item.indikator}"`);
    },
    [pushBenahiItemsToPipeline]
  );

  const handleSendAllHighPriorityBenahi = () => {
    const allInds = [...(state.laporanRapor || []), ...state.indicators];
    const highItems = state.benahi.filter((b) => {
      const bInfo = parseIndicatorCode(b.indikator || '');
      const matched = allInds.find((ind) => {
        if (bInfo) {
          const iInfo = parseIndicatorCode(ind.kode || '');
          if (iInfo && iInfo.normalizedCode === bInfo.normalizedCode) return true;
        }
        const nm = (ind.nama || '').trim().toLowerCase();
        return nm.length >= 5 && (b.indikator || '').toLowerCase().includes(nm);
      });
      const effectivePrioritas = matched
        ? computeBenahiPriority(matched.status, matched.skor)
        : b.prioritas;
      return b.prioritas === 'Tinggi' || effectivePrioritas === 'Tinggi';
    });

    if (!highItems.length) {
      notify('Belum ada indikator berprioritas Tinggi di Program Benahi.', 'info');
      return;
    }
    pushBenahiItemsToPipeline(highItems, `${highItems.length} indikator Prioritas Tinggi`);
  };

  // RKJM handlers
  const handleAddRkjm = () => {
    const row: RkjmItem = {
      id: Date.now(),
      identifikasi: 'A.1 Kemampuan Literasi',
      akar: 'Akar masalah hasil refleksi',
      kegiatan: 'Kegiatan Benahi Baru',
      penjelasan: 'Penjelasan implementasi kegiatan...',
      y25: true,
      p25: 100,
      y26: true,
      p26: 100,
      y27: false,
      p27: 0,
      y28: false,
      p28: 0,
    };
    updateState((prev) => ({ ...prev, rkjm: [...prev.rkjm, row] }));
    notify('Baris RKJM ditambahkan.');
  };

  const handleUpdateRkjm = (id: number, patch: Partial<RkjmItem>) => {
    updateState((prev) => ({
      ...prev,
      rkjm: prev.rkjm.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteRkjm = (id: number) => {
    updateState((prev) => ({
      ...prev,
      rkjm: prev.rkjm.filter((r) => r.id !== id),
    }));
    notify('Baris RKJM dihapus.', 'info');
  };

  // RKJP handlers
  const handleAddRkjp = () => {
    const row: RkjpItem = {
      id: Date.now(),
      identifikasi: 'A.1 Kemampuan Literasi',
      akar: 'Akar masalah hasil refleksi',
      kegiatan:
        '[TIDAK BERBIAYA] Peningkatan kompetensi guru dalam merancang pembelajaran berbasis teks dan penguatan budaya baca.',
      penjelasan:
        'Diskusi mingguan di Komunitas Belajar (Kombel) sekolah terkait modul literasi dan pembiasaan membaca 15 menit.',
      biaya: 'Tidak',
      kategoriBiaya: 'TIDAK BERBIAYA',
      standarKode: '04',
      kodeArkas: '',
      kodeBarang: '',
      rekeningBelanja: '',
    };
    updateState((prev) => ({ ...prev, rkjp: [...prev.rkjp, row] }));
    notify('Baris RKJP ditambahkan.');
  };

  const handleUpdateRkjp = (id: number, patch: Partial<RkjpItem>) => {
    updateState((prev) => ({
      ...prev,
      rkjp: prev.rkjp.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteRkjp = (id: number) => {
    updateState((prev) => ({
      ...prev,
      rkjp: prev.rkjp.filter((r) => r.id !== id),
    }));
    notify('Baris RKJP dihapus.', 'info');
  };

  // RKT handlers
  const handleAddRkt = () => {
    const tahunAktif = state.adminSettings.tahun || '2026';
    const row: RktItem = enrichRktItemWithIndicators(
      {
        id: Date.now(),
        identifikasi: 'A.1 Kemampuan Literasi',
        akar: 'Akar masalah hasil refleksi',
        sumberData: 'Dapodik, Hasil TKA',
        kegiatan:
          '[TIDAK BERBIAYA] Peningkatan kompetensi guru dalam merancang pembelajaran berbasis teks dan penguatan budaya baca.',
        penjelasan:
          'Melaksanakan diskusi mingguan di Komunitas Belajar (Kombel) sekolah untuk membedah topik literasi di Rumah Pendidikan dan membiasakan literasi 15 menit sebelum pelajaran.',
        biaya: 'Tidak',
        kategoriBiaya: 'TIDAK BERBIAYA',
        standarKode: '04',
        namaSnp: 'PTK',
        kodeArkas: '',
        kegiatanArkas: 'Non ARKAS',
        kodeBarang: '',
        rekeningBelanja: '',
        waktu: `Jan - Des ${tahunAktif}`,
        pj: 'Guru & Kombel Sekolah',
        sumberDana: 'Non-Anggaran (Rp 0)',
      },
      state.indicators,
      state.laporanRapor,
      mergedKamusArkas
    );
    updateState((prev) => ({ ...prev, rkt: [...prev.rkt, row] }));
    notify('Baris RKT ditambahkan.');
  };

  const handleUpdateRkt = (id: number, patch: Partial<RktItem>) => {
    updateState((prev) => ({
      ...prev,
      rkt: prev.rkt.map((r) => {
        if (r.id !== id) return r;
        const next: RktItem = { ...r, ...patch };
        if (patch.kodeArkas !== undefined && next.biaya === 'Ya') {
          const refArkas = findKamusArkas(patch.kodeArkas, mergedKamusArkas);
          const p = patch.kodeArkas.trim().slice(0, 2);
          if (['01', '02', '03', '04', '05', '06', '07', '08'].includes(p)) {
            const std = getStandarInfo(p as StandarNasionalKode);
            if (patch.standarKode === undefined) next.standarKode = std.kode;
            if (patch.namaSnp === undefined) next.namaSnp = std.singkat;
          }
          if (refArkas && patch.kegiatanArkas === undefined) {
            next.kegiatanArkas = refArkas.uraian
              ? `Kegiatan ARKAS\n${refArkas.uraian}`
              : refArkas.komponen;
          }
          if (patch.kodeBarang === undefined) {
            const matchedBarang = findKamusBarangByArkas(
              patch.kodeArkas,
              mergedKamusBarang,
              `${next.penjelasan || ''} ${next.kegiatan}`
            );
            if (matchedBarang) {
              next.kodeBarang = matchedBarang.kodeBarang;
              if (patch.rekeningBelanja === undefined) {
                next.rekeningBelanja = matchedBarang.rekeningBelanja || matchedBarang.namaBarang;
              }
            }
          }
        }
        if (patch.kodeBarang !== undefined) {
          const matched = findKamusBarangByKode(patch.kodeBarang, mergedKamusBarang);
          if (matched) {
            if (patch.rekeningBelanja === undefined && (matched.rekeningBelanja || matched.namaBarang)) {
              next.rekeningBelanja = matched.rekeningBelanja || matched.namaBarang;
            }
            if (patch.kodeArkas === undefined && matched.kodeArkas) {
              next.kodeArkas = matched.kodeArkas;
              const std = getStandarInfo(resolveStandarKode(undefined, matched.kodeArkas));
              if (patch.standarKode === undefined) next.standarKode = std.kode;
              if (patch.namaSnp === undefined) next.namaSnp = std.singkat;
              const refArkas = findKamusArkas(matched.kodeArkas, mergedKamusArkas);
              if (refArkas && patch.kegiatanArkas === undefined) {
                next.kegiatanArkas = refArkas.uraian
                  ? `Kegiatan ARKAS\n${refArkas.uraian}`
                  : refArkas.komponen;
              }
            }
          }
        }
        return next;
      }),
    }));
  };

  const handleDeleteRkt = (id: number) => {
    updateState((prev) => ({
      ...prev,
      rkt: prev.rkt.filter((r) => r.id !== id),
    }));
    notify('Baris RKT dihapus.', 'info');
  };

  // Sinkronisasi otomatis kegiatan RKT & ARKAS dengan referensi Kode ARKAS, Rekening, dan Kode Barang
  // (hanya dijadwalkan jika referensi berubah atau ada kolom yang belum terisi)
  const lastRefVersionRef = useRef<{ arkas: KamusArkasItem[]; barang: KamusBarangItem[] } | null>(null);
  useEffect(() => {
    if (!state.rkt.length && !state.arkas.length) {
      lastRefVersionRef.current = { arkas: mergedKamusArkas, barang: mergedKamusBarang };
      return;
    }

    const refChanged =
      lastRefVersionRef.current?.arkas !== mergedKamusArkas ||
      lastRefVersionRef.current?.barang !== mergedKamusBarang;

    const hasMissingRkt = state.rkt.some(
      (r) =>
        r.biaya === 'Ya' &&
        (!r.kodeArkas?.trim() ||
          !r.kegiatanArkas?.trim() ||
          !r.kodeBarang?.trim() ||
          !r.rekeningBelanja?.trim() ||
          !r.standarKode ||
          !r.namaSnp?.trim())
    );
    const hasMissingArkas = state.arkas.some(
      (a) =>
        !a.kodeArkas?.trim() ||
        !a.kegiatanArkas?.trim() ||
        !a.kodeBarang?.trim() ||
        !a.rekeningBelanja?.trim() ||
        !a.standarKode
    );

    if (!refChanged && !hasMissingRkt && !hasMissingArkas) {
      return;
    }

    const timer = window.setTimeout(() => {
      lastRefVersionRef.current = { arkas: mergedKamusArkas, barang: mergedKamusBarang };

      let rktChanged = false;
      const nextRkt = state.rkt.map((r) => {
        if (r.biaya !== 'Ya') return r;
        const missingFields =
          !r.kodeArkas?.trim() ||
          !r.kegiatanArkas?.trim() ||
          !r.kodeBarang?.trim() ||
          !r.rekeningBelanja?.trim() ||
          !r.standarKode ||
          !r.namaSnp?.trim();
        if (!refChanged && !missingFields) return r;
        const res = syncRktItemWithReferences(r, mergedKamusArkas, mergedKamusBarang);
        if (res.changed) {
          rktChanged = true;
          return res.next;
        }
        return r;
      });

      let arkasChanged = false;
      const nextArkas = state.arkas.map((a) => {
        const missingFields =
          !a.kodeArkas?.trim() ||
          !a.kegiatanArkas?.trim() ||
          !a.kodeBarang?.trim() ||
          !a.rekeningBelanja?.trim() ||
          !a.standarKode;
        if (!refChanged && !missingFields) return a;
        const res = syncArkasItemWithReferences(a, mergedKamusArkas, mergedKamusBarang);
        if (res.changed) {
          arkasChanged = true;
          return res.next;
        }
        return a;
      });

      if (rktChanged || arkasChanged) {
        updateState((prev) => ({
          ...prev,
          rkt: rktChanged ? nextRkt : prev.rkt,
          arkas: arkasChanged ? nextArkas : prev.arkas,
        }));
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [state.rkt, state.arkas, mergedKamusArkas, mergedKamusBarang, updateState]);

  const syncExistingArkasWithBarang = useCallback(
    (uploadedBarang: KamusBarangItem[], arkasKamus: KamusArkasItem[]): number => {
      if (!uploadedBarang.length || !state.arkas.length) return 0;
      let updatedCount = 0;
      const nextArkas = state.arkas.map((a) => {
        const cleanKodeArkas = (a.kodeArkas || '').trim().toLowerCase();
        const cleanKodeBarang = (a.kodeBarang || '').trim().toLowerCase();
        const exactByKode = cleanKodeBarang
          ? uploadedBarang.find(
              (b) =>
                b.kodeBarang.trim().toLowerCase() === cleanKodeBarang &&
                (!cleanKodeArkas ||
                  !b.kodeArkas ||
                  b.kodeArkas.trim().toLowerCase() === cleanKodeArkas)
            )
          : undefined;
        const exactByArkasPool = cleanKodeArkas
          ? uploadedBarang.filter(
              (b) => (b.kodeArkas || '').trim().toLowerCase() === cleanKodeArkas
            )
          : [];
        const matched =
          exactByKode ||
          (exactByArkasPool.length > 0
            ? findKamusBarangByArkas(
                a.kodeArkas,
                exactByArkasPool,
                `${a.uraian || ''} ${a.kegiatan || ''}`
              )
            : null);
        if (!matched) return a;

        const nextKodeArkas = matched.kodeArkas || a.kodeArkas;
        const refArkas = findKamusArkas(nextKodeArkas, arkasKamus);
        const nextStandar = resolveStandarKode(a.standarKode, nextKodeArkas);
        const nextRekening = matched.rekeningBelanja || matched.namaBarang || a.rekeningBelanja;
        const nextJenis = matched.jenis || a.jenisBelanja;
        const nextHarga = !(Number(a.harga) > 0) && matched.harga ? matched.harga : a.harga;
        const nextSatuan =
          (!a.satuan || a.satuan === 'Paket') && matched.satuan ? matched.satuan : a.satuan;

        const changed =
          matched.kodeBarang !== a.kodeBarang ||
          nextKodeArkas !== a.kodeArkas ||
          nextRekening !== a.rekeningBelanja ||
          nextJenis !== a.jenisBelanja ||
          nextHarga !== a.harga ||
          nextSatuan !== a.satuan;
        if (!changed) return a;
        updatedCount++;
        return {
          ...a,
          standarKode: nextStandar,
          kodeArkas: nextKodeArkas,
          kegiatanArkas: refArkas?.komponen || a.kegiatanArkas,
          kodeBarang: matched.kodeBarang,
          rekeningBelanja: nextRekening,
          jenisBelanja: nextJenis,
          harga: nextHarga,
          satuan: nextSatuan,
        };
      });
      if (updatedCount > 0) {
        updateState((prev) => ({ ...prev, arkas: nextArkas }));
      }
      return updatedCount;
    },
    [state.arkas, updateState]
  );

  const replaceItemsByJenis = <T extends { jenis: string }>(
    existing: T[],
    incoming: T[]
  ): { merged: T[]; keptCount: number; keptJenis: string[] } => {
    const incomingJenis = new Set(incoming.map((it) => it.jenis));
    const kept = existing.filter((it) => !incomingJenis.has(it.jenis));
    const keptJenis = Array.from(new Set(kept.map((it) => it.jenis)));
    return {
      merged: [...kept, ...incoming],
      keptCount: kept.length,
      keptJenis,
    };
  };

  const handleImportKamusArkas = async (result: ParsedKamusArkasResult) => {
    const arkasMerge = replaceItemsByJenis(customKamusArkas, result.items);
    const nextArkas = arkasMerge.merged;
    const arkasJenis = Array.from(new Set(result.items.map((it) => it.jenis)));
    setCustomKamusArkas(nextArkas);
    try {
      localStorage.setItem(CUSTOM_ARKAS_KEY, JSON.stringify(nextArkas));
    } catch {
      // Abaikan jika melebihi batas localStorage; database tetap menyimpan semua baris
    }

    let nextBarang = customKamusBarang;
    const barangJenis =
      result.barangItems.length > 0
        ? Array.from(new Set(result.barangItems.map((it) => it.jenis)))
        : [];
    if (result.barangItems.length > 0) {
      const barangMerge = replaceItemsByJenis(customKamusBarang, result.barangItems);
      nextBarang = barangMerge.merged;
      setCustomKamusBarang(nextBarang);
      try {
        localStorage.setItem(CUSTOM_BARANG_KEY, JSON.stringify(nextBarang));
      } catch {
        // Abaikan jika melebihi batas localStorage; database tetap menyimpan semua baris
      }
      syncExistingArkasWithBarang(nextBarang, nextArkas);
    }

    const tahunAktif = state.adminSettings.tahun || '2026';
    const arkasRes = await saveReferensiToSupabase('arkas', nextArkas, sbConfig, tahunAktif, {
      onlyJenis: arkasJenis,
      rowsToInsert: result.items,
    });
    const barangRes =
      result.barangItems.length > 0
        ? await saveReferensiToSupabase('barang', nextBarang, sbConfig, tahunAktif, {
            onlyJenis: barangJenis,
            rowsToInsert: result.barangItems,
          })
        : { ok: true, message: '' };

    const barangMsg =
      result.barangItems.length > 0 ? ` & ${result.barangItems.length} Kode Barang` : '';
    const keptNote =
      arkasMerge.keptCount > 0
        ? ` Data ${arkasMerge.keptJenis.join(' & ')} (${arkasMerge.keptCount} kode) tetap tersimpan — total ${nextArkas.length} kode.`
        : '';
    const dupNote =
      result.duplicateCount > 0 ? ` (${result.duplicateCount} baris duplikat identik dilewati)` : '';
    if (arkasRes.ok && barangRes.ok) {
      notify(
        `Berhasil menyimpan ${result.items.length} kode ARKAS${barangMsg} (${result.modalCount} Modal, ${result.jasaCount} Jasa, ${result.pegawaiCount} Pegawai) ke database.${keptNote}${dupNote}`
      );
    } else {
      const errDetail = !arkasRes.ok ? arkasRes.message : barangRes.message;
      notify(
        `Gagal menyimpan referensi ke database Supabase: ${errDetail}. Data saat ini hanya tersimpan di perangkat lokal.`,
        'error'
      );
    }
  };

  const handleResetKamusArkas = async () => {
    setCustomKamusArkas([]);
    try {
      localStorage.removeItem(CUSTOM_ARKAS_KEY);
    } catch {
      // Ignore
    }
    if (sbConnected || (sbConfig.url && sbConfig.anonKey)) {
      const res = await clearReferensiFromSupabase('arkas', sbConfig);
      if (!res.ok) {
        notify(`Gagal menghapus referensi di database Supabase: ${res.message}`, 'error');
        return;
      }
    }
    notify('Referensi Kode ARKAS dikembalikan ke daftar bawaan.', 'info');
  };

  const handleImportKamusBarang = async (result: ParsedKamusBarangResult) => {
    const barangMerge = replaceItemsByJenis(customKamusBarang, result.items);
    const nextBarang = barangMerge.merged;
    const uploadedJenis = Array.from(new Set(result.items.map((it) => it.jenis)));
    setCustomKamusBarang(nextBarang);
    try {
      localStorage.setItem(CUSTOM_BARANG_KEY, JSON.stringify(nextBarang));
    } catch {
      // Abaikan jika melebihi batas localStorage; database tetap menyimpan semua baris
    }

    const syncedCount = syncExistingArkasWithBarang(nextBarang, mergedKamusArkas);
    const tahunAktif = state.adminSettings.tahun || '2026';
    const dbRes = await saveReferensiToSupabase('barang', nextBarang, sbConfig, tahunAktif, {
      onlyJenis: uploadedJenis,
      rowsToInsert: result.items,
    });
    const syncNote =
      syncedCount > 0 ? ` ${syncedCount} kegiatan ARKAS otomatis disesuaikan.` : '';
    const keptNote =
      barangMerge.keptCount > 0
        ? ` Data ${barangMerge.keptJenis.join(' & ')} (${barangMerge.keptCount} kode) tetap tersimpan — total ${nextBarang.length} kode.`
        : '';
    const skipParts: string[] = [];
    if (result.duplicateCount > 0) skipParts.push(`${result.duplicateCount} duplikat identik`);
    if (result.skippedCount > 0) skipParts.push(`${result.skippedCount} baris kode/nama kosong`);
    const skipNote = skipParts.length > 0 ? ` (${skipParts.join(', ')} dilewati)` : '';

    if (dbRes.ok) {
      notify(
        `Berhasil menyimpan ${result.items.length} Kode Barang (${result.modalCount} Modal, ${result.jasaCount} Jasa, ${result.pegawaiCount} Pegawai) ke database.${keptNote}${skipNote}${syncNote}`
      );
    } else {
      notify(
        `Gagal menyimpan Kode Barang ke database Supabase: ${dbRes.message}. Data saat ini hanya tersimpan di perangkat lokal.${keptNote}${skipNote}${syncNote}`,
        'error'
      );
    }
  };

  const handleResetKamusBarang = async () => {
    setCustomKamusBarang([]);
    try {
      localStorage.removeItem(CUSTOM_BARANG_KEY);
    } catch {
      // Ignore
    }
    if (sbConnected || (sbConfig.url && sbConfig.anonKey)) {
      const res = await clearReferensiFromSupabase('barang', sbConfig);
      if (!res.ok) {
        notify(`Gagal menghapus referensi di database Supabase: ${res.message}`, 'error');
        return;
      }
    }
    notify('Referensi Kode Barang dikembalikan ke daftar bawaan.', 'info');
  };

  const handleSaveKamusArkasList = async (items: KamusArkasItem[], label: string) => {
    setCustomKamusArkas(items);
    try {
      localStorage.setItem(CUSTOM_ARKAS_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
    const tahunAktif = state.adminSettings.tahun || '2026';
    const dbRes = await saveReferensiToSupabase('arkas', items, sbConfig, tahunAktif);
    if (dbRes.ok) {
      notify(`${label} dan tersimpan di database.`);
    } else {
      notify(
        `${label} secara lokal, tetapi gagal menyimpan ke database Supabase (${dbRes.message}).`,
        'error'
      );
    }
  };

  const handleSaveKamusBarangList = async (items: KamusBarangItem[], label: string) => {
    setCustomKamusBarang(items);
    try {
      localStorage.setItem(CUSTOM_BARANG_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
    const syncedCount = syncExistingArkasWithBarang(items, mergedKamusArkas);
    const tahunAktif = state.adminSettings.tahun || '2026';
    const dbRes = await saveReferensiToSupabase('barang', items, sbConfig, tahunAktif);
    const syncNote =
      syncedCount > 0 ? ` ${syncedCount} kegiatan ARKAS otomatis disesuaikan.` : '';
    if (dbRes.ok) {
      notify(`${label} dan tersimpan di database.${syncNote}`);
    } else {
      notify(
        `${label} secara lokal, tetapi gagal menyimpan ke database Supabase (${dbRes.message}).${syncNote}`,
        'error'
      );
    }
  };

  const handleSendRktToArkas = (item: RktItem) => {
    const text = `${item.penjelasan || ''} ${item.kegiatan}`;
    const mapping = inferArkasMappingFromText(
      text,
      mergedKamusArkas,
      mergedKamusBarang,
      item.standarKode
    );
    const kodeArkas = item.kodeArkas?.trim() || mapping.kodeArkas;
    const ref = findKamusArkas(kodeArkas, mergedKamusArkas);
    const refBarang =
      (item.kodeBarang ? findKamusBarangByKode(item.kodeBarang, mergedKamusBarang) : null) ||
      findKamusBarangByArkas(kodeArkas, mergedKamusBarang, text) ||
      findKamusBarangByKode(mapping.kodeBarang, mergedKamusBarang);
    const standarKode = resolveStandarKode(item.standarKode, kodeArkas, text);
    const newArkas: ArkasItem = {
      id: Date.now(),
      standarKode,
      kodeArkas,
      kegiatan: item.kegiatan,
      penjelasan: item.penjelasan,
      kegiatanArkas: ref?.komponen || mapping.kegiatanArkas,
      kodeBarang: item.kodeBarang || refBarang?.kodeBarang || mapping.kodeBarang,
      rekeningBelanja: item.rekeningBelanja || refBarang?.rekeningBelanja || mapping.rekeningBelanja,
      sumberDana: item.sumberDana || 'BOSP Reguler',
      jenisBelanja: refBarang?.jenis || mapping.jenisBelanja || 'Jasa',
      uraian: item.penjelasan || refBarang?.namaBarang || mapping.uraian || item.kegiatan,
      bulan: 'Januari',
      volume: 1,
      satuan: refBarang?.satuan || mapping.satuan || 'Paket',
      harga: refBarang?.harga || mapping.harga || 65000,
    };
    updateState((prev) => ({
      ...prev,
      arkas: [...prev.arkas, newArkas],
    }));
    notify('Item dikirim ke anggaran ARKAS.');
    navigateToPage('arkas');
  };

  // ARKAS handlers
  const handleAddArkas = (
    presetStandar?: StandarNasionalKode,
    presetSumberDana?: string
  ) => {
    const stdKode: StandarNasionalKode = presetStandar || '05';
    const refInStandar =
      mergedKamusArkas.find((k) => k.kode.startsWith(stdKode + '.')) ||
      findKamusArkas('05.02.05', mergedKamusArkas);
    const kodeArkas = refInStandar?.kode || '05.02.05';
    const defaultBarang =
      findKamusBarangByArkas(kodeArkas, mergedKamusBarang) ||
      findKamusBarangByArkas('05.02.05', mergedKamusBarang);
    const stdInfo = getStandarInfo(stdKode);
    const row: ArkasItem = {
      id: Date.now(),
      standarKode: stdKode,
      kodeArkas,
      kegiatan: `Kegiatan ${stdInfo.singkat}`,
      penjelasan: stdInfo.deskripsi,
      kegiatanArkas: refInStandar?.komponen || stdInfo.nama,
      kodeBarang: defaultBarang?.kodeBarang || '5.2.05.01.01.0003',
      rekeningBelanja:
        defaultBarang?.rekeningBelanja ||
        defaultBarang?.namaBarang ||
        'Belanja Barang dan Jasa BOSP',
      sumberDana: presetSumberDana || 'BOSP Reguler',
      jenisBelanja: defaultBarang?.jenis || refInStandar?.jenis || 'Modal',
      uraian:
        defaultBarang?.namaBarang ||
        refInStandar?.uraian ||
        'Pengadaan buku pengayaan dan referensi',
      bulan: 'Januari',
      volume: 1,
      satuan: defaultBarang?.satuan || 'Paket',
      harga: defaultBarang?.harga || 65000,
    };
    updateState((prev) => ({ ...prev, arkas: [...prev.arkas, row] }));
    notify(`Item anggaran ARKAS (${stdInfo.kode} · ${stdInfo.singkat}) ditambahkan.`);
  };

  const handleSisipUraianArkas = (source: ArkasItem) => {
    const duplicated: ArkasItem = {
      ...source,
      id: Date.now() + Math.floor(Math.random() * 100),
      uraian: `${source.uraian} (Lanjutan)`.slice(0, 500),
    };
    updateState((prev) => {
      const idx = prev.arkas.findIndex((a) => a.id === source.id);
      if (idx === -1) return { ...prev, arkas: [...prev.arkas, duplicated] };
      const copy = [...prev.arkas];
      copy.splice(idx + 1, 0, duplicated);
      return { ...prev, arkas: copy };
    });
    notify('Uraian disisipkan pada Kegiatan & Rekening Belanja yang sama (Sisip Uraian ARKAS 4).');
  };

  const handleUpdateArkas = (id: number, patch: Partial<ArkasItem>) => {
    updateState((prev) => ({
      ...prev,
      arkas: prev.arkas.map((a) => {
        if (a.id !== id) return a;
        const next: ArkasItem = { ...a, ...patch };

        // Jika kodeArkas diubah langsung
        if (patch.kodeArkas !== undefined) {
          const p = patch.kodeArkas.trim().slice(0, 2);
          if (['01', '02', '03', '04', '05', '06', '07', '08'].includes(p)) {
            next.standarKode = p as StandarNasionalKode;
          }
          const refArkas = findKamusArkas(patch.kodeArkas, mergedKamusArkas);
          if (refArkas && patch.kegiatanArkas === undefined) {
            next.kegiatanArkas = refArkas.komponen;
          }
          if (patch.kodeBarang === undefined) {
            const matchedBarang = findKamusBarangByArkas(
              patch.kodeArkas,
              mergedKamusBarang,
              next.uraian || next.kegiatan
            );
            if (matchedBarang) {
              next.kodeBarang = matchedBarang.kodeBarang;
              if (patch.rekeningBelanja === undefined) {
                next.rekeningBelanja = matchedBarang.rekeningBelanja;
              }
              if (patch.jenisBelanja === undefined) {
                next.jenisBelanja = matchedBarang.jenis;
              }
              if (patch.harga === undefined && !(Number(a.harga) > 0) && matchedBarang.harga) {
                next.harga = matchedBarang.harga;
              }
            }
          }
        }

        // Jika uraian atau kegiatan diedit, auto-isi hanya bila kodeArkas / kodeBarang masih kosong
        // agar pilihan manual pengguna tidak tertimpa secara diam-diam.
        if (
          (patch.uraian !== undefined || patch.kegiatan !== undefined) &&
          patch.kodeBarang === undefined &&
          (!next.kodeArkas?.trim() || !next.kodeBarang?.trim())
        ) {
          const text = `${next.uraian} ${next.kegiatan}`;
          const mapping = inferArkasMappingFromText(
            text,
            mergedKamusArkas,
            mergedKamusBarang,
            next.standarKode
          );
          if (!next.kodeArkas?.trim() && patch.kodeArkas === undefined && mapping.kodeArkas) {
            next.kodeArkas = mapping.kodeArkas;
            next.standarKode = mapping.standarKode;
            next.kegiatanArkas = mapping.kegiatanArkas;
          }
          if (!next.kodeBarang?.trim() && mapping.kodeBarang) {
            next.kodeBarang = mapping.kodeBarang;
            if (patch.rekeningBelanja === undefined && !next.rekeningBelanja?.trim()) {
              next.rekeningBelanja = mapping.rekeningBelanja;
            }
            if (patch.jenisBelanja === undefined) {
              next.jenisBelanja = mapping.jenisBelanja;
            }
          }
        }

        if (patch.kodeBarang !== undefined) {
          const matched = findKamusBarangByKode(patch.kodeBarang, mergedKamusBarang);
          if (matched) {
            if (patch.rekeningBelanja === undefined && (matched.rekeningBelanja || matched.namaBarang)) {
              next.rekeningBelanja = matched.rekeningBelanja || matched.namaBarang;
            }
            if (patch.jenisBelanja === undefined && matched.jenis) {
              next.jenisBelanja = matched.jenis;
            }
            if (patch.kodeArkas === undefined && matched.kodeArkas) {
              next.kodeArkas = matched.kodeArkas;
              next.standarKode = resolveStandarKode(undefined, matched.kodeArkas);
              const refArkas = findKamusArkas(matched.kodeArkas, mergedKamusArkas);
              if (refArkas && patch.kegiatanArkas === undefined) {
                next.kegiatanArkas = refArkas.komponen;
              }
            }
            if (patch.harga === undefined && !(Number(a.harga) > 0) && matched.harga) {
              next.harga = matched.harga;
              if ((!a.satuan || a.satuan === 'Paket') && matched.satuan) {
                next.satuan = matched.satuan;
              }
            }
          }
        }
        return next;
      }),
    }));
  };

  const handleDeleteArkas = (id: number) => {
    updateState((prev) => ({
      ...prev,
      arkas: prev.arkas.filter((a) => a.id !== id),
    }));
    notify('Item anggaran ARKAS dihapus.', 'info');
  };

  const handleSelectKamusArkas = (item: KamusArkasItem) => {
    if (!arkasPickerTarget) return;
    if (arkasPickerTarget.type === 'rkt') {
      const currentRkt = state.rkt.find((r) => r.id === arkasPickerTarget.id);
      const matchedBarang = findKamusBarangByArkas(
        item.kode,
        mergedKamusBarang,
        `${currentRkt?.penjelasan || ''} ${currentRkt?.kegiatan || ''} ${item.uraian}`
      );
      const std = getStandarInfo(resolveStandarKode(undefined, item.kode));
      const patch: Partial<RktItem> = {
        kodeArkas: item.kode,
        standarKode: std.kode,
        namaSnp: std.singkat,
        kegiatanArkas: item.uraian ? `Kegiatan ARKAS\n${item.uraian}` : 'Kegiatan ARKAS',
      };
      const resolvedKodeBarang = item.kodeBarang || matchedBarang?.kodeBarang;
      if (resolvedKodeBarang) patch.kodeBarang = resolvedKodeBarang;
      if (matchedBarang?.rekeningBelanja || matchedBarang?.namaBarang) {
        patch.rekeningBelanja = matchedBarang.rekeningBelanja || matchedBarang.namaBarang;
      }
      handleUpdateRkt(arkasPickerTarget.id, patch);
      notify(`Kode ARKAS ${item.kode} diterapkan ke RKT.`);
    } else {
      const currentArkas = state.arkas.find((a) => a.id === arkasPickerTarget.id);
      const matchedBarang = findKamusBarangByArkas(
        item.kode,
        mergedKamusBarang,
        `${currentArkas?.kegiatan || ''} ${currentArkas?.uraian || ''} ${item.uraian}`
      );
      const patch: Partial<ArkasItem> = {
        standarKode: resolveStandarKode(undefined, item.kode),
        kodeArkas: item.kode,
        kegiatanArkas: item.komponen,
        jenisBelanja: item.jenis,
        uraian: item.uraian,
      };
      const resolvedKodeBarang = item.kodeBarang || matchedBarang?.kodeBarang;
      if (resolvedKodeBarang) patch.kodeBarang = resolvedKodeBarang;
      if (matchedBarang?.rekeningBelanja || matchedBarang?.namaBarang) {
        patch.rekeningBelanja = matchedBarang.rekeningBelanja || matchedBarang.namaBarang;
      }
      if (item.satuan || matchedBarang?.satuan) {
        patch.satuan = item.satuan || matchedBarang?.satuan;
      }
      if ((item.harga && item.harga > 0) || (matchedBarang?.harga && matchedBarang.harga > 0)) {
        patch.harga = item.harga || matchedBarang?.harga;
      }
      handleUpdateArkas(arkasPickerTarget.id, patch);
      notify(`Kode ARKAS ${item.kode} diterapkan.`);
    }
    setArkasPickerTarget(null);
  };

  const handleSelectKamusBarang = (item: KamusBarangItem) => {
    if (!barangPickerTarget) return;
    if (barangPickerTarget.type === 'rkt') {
      const patch: Partial<RktItem> = {
        kodeBarang: item.kodeBarang,
        rekeningBelanja: item.rekeningBelanja || item.namaBarang,
      };
      if (item.kodeArkas) {
        const std = getStandarInfo(resolveStandarKode(undefined, item.kodeArkas));
        const refArkas = findKamusArkas(item.kodeArkas, mergedKamusArkas);
        patch.kodeArkas = item.kodeArkas;
        patch.standarKode = std.kode;
        patch.namaSnp = std.singkat;
        if (refArkas) {
          patch.kegiatanArkas = refArkas.uraian
            ? `Kegiatan ARKAS\n${refArkas.uraian}`
            : refArkas.komponen;
        }
      }
      handleUpdateRkt(barangPickerTarget.id, patch);
      notify(`Kode Rekening/Barang ${item.kodeBarang} diterapkan ke RKT.`);
    } else {
      const patch: Partial<ArkasItem> = {
        kodeBarang: item.kodeBarang,
        rekeningBelanja: item.rekeningBelanja || item.namaBarang,
        uraian: item.namaBarang,
        jenisBelanja: item.jenis,
      };
      if (item.satuan) patch.satuan = item.satuan;
      if (item.harga && item.harga > 0) patch.harga = item.harga;
      if (item.kodeArkas) {
        patch.kodeArkas = item.kodeArkas;
        patch.standarKode = resolveStandarKode(undefined, item.kodeArkas);
        const refArkas = findKamusArkas(item.kodeArkas, mergedKamusArkas);
        if (refArkas) {
          patch.kegiatanArkas = refArkas.komponen;
        }
      }
      handleUpdateArkas(barangPickerTarget.id, patch);
      notify(`Kode Rekening/Barang ${item.kodeBarang} diterapkan.`);
    }
    setBarangPickerTarget(null);
  };

  const arkasPickerContext: PickerContext | null = (() => {
    if (!arkasPickerTarget) return null;
    if (arkasPickerTarget.type === 'rkt') {
      const row = state.rkt.find((r) => r.id === arkasPickerTarget.id);
      if (!row) return null;
      return {
        label: 'Kegiatan RKT',
        kegiatan: row.kegiatan,
        uraian: row.penjelasan,
        kodeArkas: row.kodeArkas,
        standarKode: row.standarKode,
        kodeBarang: row.kodeBarang,
      };
    }
    const row = state.arkas.find((a) => a.id === arkasPickerTarget.id);
    if (!row) return null;
    return {
      label: 'Baris ARKAS',
      kegiatan: row.kegiatan,
      uraian: row.uraian,
      kodeArkas: row.kodeArkas,
      standarKode: row.standarKode,
      kodeBarang: row.kodeBarang,
      jenisBelanja: row.jenisBelanja,
    };
  })();

  const barangPickerContext: PickerContext | null = (() => {
    if (!barangPickerTarget) return null;
    if (barangPickerTarget.type === 'rkt') {
      const row = state.rkt.find((r) => r.id === barangPickerTarget.id);
      if (!row) return null;
      return {
        label: 'Kegiatan RKT',
        kegiatan: row.kegiatan,
        uraian: row.penjelasan,
        kodeArkas: row.kodeArkas,
        standarKode: row.standarKode,
        kodeBarang: row.kodeBarang,
      };
    }
    const row = state.arkas.find((a) => a.id === barangPickerTarget.id);
    if (!row) return null;
    return {
      label: 'Baris ARKAS',
      kegiatan: row.kegiatan,
      uraian: row.uraian,
      kodeArkas: row.kodeArkas,
      standarKode: row.standarKode,
      kodeBarang: row.kodeBarang,
      jenisBelanja: row.jenisBelanja,
    };
  })();

  // Admin handlers
  const handleAddAdminSchool = (school: AdminSchool) => {
    setState((prev) => {
      const exists = prev.adminSchools.some((s) => s.npsn === school.npsn);
      if (exists) {
        notify(`Sekolah dengan NPSN ${school.npsn} sudah terdaftar.`, 'warning');
        return prev;
      }
      notify('Sekolah binaan berhasil ditambahkan.');
      return { ...prev, adminSchools: [...prev.adminSchools, school] };
    });
  };

  const handleDeleteAdminSchool = (npsn: string) => {
    setState((prev) => ({
      ...prev,
      adminSchools: prev.adminSchools.filter((s) => s.npsn !== npsn),
    }));
    if (sbConnected) {
      void deleteSchoolFromSupabase(npsn, sbConfig);
    }
    notify('Sekolah binaan dihapus.', 'info');
  };

  const handleSwitchSchool = (npsn: string) => {
    const target = state.adminSchools.find((s) => s.npsn === npsn);
    if (!target) {
      notify('Data sekolah tidak ditemukan.', 'error');
      return;
    }

    setState((prev) => {
      const activeTahun = (prev.adminSettings?.tahun || '2026').trim();
      const prevNpsn = (prev.school.npsn || '').trim();
      const savedMap: Record<string, SchoolWorkspace> = { ...prev.schoolDataMap };
      if (prevNpsn) {
        const prevKey = getWorkspaceKey(prevNpsn, activeTahun);
        const outgoingWs: SchoolWorkspace = {
          tahun: activeTahun,
          indicators: prev.indicators,
          laporanRapor: prev.laporanRapor,
          laporanRaporMeta: prev.laporanRaporMeta,
          uploadedFile: prev.uploadedFile,
          benahi: prev.benahi,
          benahiSaved: Boolean(prev.benahiSaved),
          benahiSavedAt: prev.benahiSavedAt,
          rkjm: prev.rkjm,
          rkjp: prev.rkjp,
          rkt: prev.rkt,
          arkas: prev.arkas,
          bospConfig: prev.bospConfig || DEFAULT_BOSP_CONFIG,
          logo: prev.school.logo,
          updatedAt: new Date().toISOString(),
        };
        if (workspaceHasData(outgoingWs) || savedMap[prevKey]) {
          savedMap[prevKey] = outgoingWs;
        }
      }
      const ws = resolveWorkspaceForSchoolYear(savedMap, npsn, activeTahun, {
        fallbackLogo: target.logo,
        fallbackBospConfig: DEFAULT_BOSP_CONFIG,
        allowUntaggedLegacy: false,
      });
      return {
        ...prev,
        school: {
          ...prev.school,
          name: target.name,
          npsn: target.npsn,
          kec: target.kec,
          kepsek: target.kepsek,
          akreditasi: target.akreditasi,
          logo: ws.logo || target.logo,
        },
        indicators: ws.indicators,
        laporanRapor: ws.laporanRapor,
        laporanRaporMeta: ws.laporanRaporMeta,
        uploadedFile: ws.uploadedFile,
        benahi: ws.benahi,
        benahiSaved: Boolean(ws.benahiSaved),
        benahiSavedAt: ws.benahiSavedAt,
        rkjm: ws.rkjm,
        rkjp: ws.rkjp || [],
        rkt: ws.rkt,
        arkas: ws.arkas,
        bospConfig: ws.bospConfig || DEFAULT_BOSP_CONFIG,
        schoolDataMap: savedMap,
      };
    });

    notify(`Beralih ke ruang kerja ${target.name} (${target.npsn}).`);
    navigateToPage('dashboard');
  };

  const handleSaveAdminSettings = async (next: AdminSettings) => {
    const nextState =
      next.tahun !== state.adminSettings.tahun
        ? {
            ...switchStateToYear(state, next.tahun),
            adminSettings: next,
          }
        : { ...state, adminSettings: next };
    const computedState = withUpdatedProgress(nextState);
    setState(computedState);
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(computedState));
    } catch {
      // Ignore quota errors
    }

    if (sbConfig.url && sbConfig.anonKey) {
      setSavingDb(true);
      try {
        const res = await saveAdminSettingsToSupabase(next, sbConfig);
        if (res.ok) {
          setSbConnected(true);
          notify(res.message, res.schemaOutdated ? 'info' : 'success');
        } else {
          notify(
            `Gagal menyimpan Pengaturan Sistem ke database Supabase (${res.message}). Data saat ini hanya tersimpan di perangkat lokal.`,
            'error'
          );
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Terjadi kesalahan koneksi.';
        notify(
          `Gagal menyimpan Pengaturan Sistem ke database Supabase (${errMsg}). Data saat ini hanya tersimpan di perangkat lokal.`,
          'error'
        );
      } finally {
        setSavingDb(false);
      }
    } else {
      notify(
        'Pengaturan tersimpan lokal. Koneksi Supabase belum dikonfigurasi.',
        'error'
      );
    }
  };

  const handleChangeTahun = (nextTahun: string) => {
    const cleanNext = (nextTahun || '2026').trim();
    const cleanPrev = (state.adminSettings?.tahun || '2026').trim();
    if (cleanNext === cleanPrev) return;

    // Pastikan data tahun sebelumnya langsung tersimpan di database bila terhubung
    if (sbConnected && sbConfig.url && sbConfig.anonKey && workspaceHasData(state)) {
      const snapshotBeforeSwitch = withUpdatedProgress(state);
      void pushStateToSupabase(snapshotBeforeSwitch, sbConfig, { action: 'YEAR_SWITCH_SAVE' });
    }

    const nextState = switchStateToYear(state, cleanNext);
    setState(nextState);
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore quota errors
    }

    if (workspaceHasData(nextState)) {
      notify(
        `Beralih ke tahun anggaran ${cleanNext}. Data tersimpan berhasil dimuat kembali.`,
        'success'
      );
    } else {
      notify(
        `Beralih ke tahun anggaran ${cleanNext}. Belum ada file Excel yang diunggah untuk tahun ini.`,
        'info'
      );
    }
  };

  // Manajemen akun pengguna multi-sekolah (sinkron latar belakang bila backend aktif)
  const handleRefreshUsers = async () => {
    if (!sbConnected) return;
    const users = await listSupabaseUsers(sbConfig);
    if (users.length) {
      setState((prev) => ({ ...prev, users }));
    }
  };

  const handleRefreshAdminData = async () => {
    if (!sbConfig.url || !sbConfig.anonKey) return;
    const [users, sbSchools] = await Promise.all([
      listSupabaseUsers(sbConfig),
      listSupabaseSchools(sbConfig),
    ]);
    setState((prev) => {
      let mergedSchools = prev.adminSchools;
      if (sbSchools.length > 0) {
        const sbMap = new Map(sbSchools.map((s) => [s.npsn, s]));
        const localOnly = prev.adminSchools.filter((s) => !sbMap.has(s.npsn));
        mergedSchools = [...sbSchools, ...localOnly];
      }
      return {
        ...prev,
        users: users.length > 0 ? users : prev.users,
        adminSchools: mergedSchools,
      };
    });
  };

  const handleToggleSchoolStatus = async (npsn: string) => {
    const cleanNpsn = npsn.trim();
    const targetSchool = state.adminSchools.find((s) => s.npsn === cleanNpsn);
    const nextStatus: 'Aktif' | 'Nonaktif' =
      targetSchool?.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    const nextUserAktif = nextStatus === 'Aktif';
    const now = new Date().toISOString();
    const matchingUsers = (state.users || []).filter((u) => u.npsn === cleanNpsn);

    setState((prev) => ({
      ...prev,
      adminSchools: prev.adminSchools.map((s) =>
        s.npsn === cleanNpsn ? { ...s, status: nextStatus, updatedAt: now } : s
      ),
      users: (prev.users || []).map((u) =>
        u.npsn === cleanNpsn ? { ...u, aktif: nextUserAktif, updatedAt: now } : u
      ),
    }));

    if (sbConnected && sbConfig.mode === 'normalized') {
      const [schRes] = await Promise.all([
        updateSchoolStatusInSupabase(cleanNpsn, nextStatus, sbConfig),
        ...matchingUsers.map((u) =>
          saveSupabaseUser(
            {
              id: u.id,
              username: u.username,
              nama: u.nama,
              role: u.role,
              npsn: u.role === 'Admin Dinas' ? '' : u.npsn,
              email: u.email,
              password: '',
              aktif: nextUserAktif,
            },
            sbConfig
          )
        ),
      ]);
      await handleRefreshUsers();
      if (!schRes.ok) {
        notify(`Gagal memperbarui status sekolah di database: ${schRes.message}`, 'error');
        return;
      }
    }

    notify(
      `Akun sekolah ${targetSchool?.name || cleanNpsn} ${nextUserAktif ? 'diaktifkan' : 'dinonaktifkan'}.`,
      nextUserAktif ? 'success' : 'info'
    );
  };

  const handleToggleUserActive = async (user: AppUserAccount): Promise<boolean> => {
    const nextAktif = !user.aktif;
    if (user.role === 'Admin Dinas' && !nextAktif) {
      const activeAdmins = (state.users || []).filter(
        (u) => u.role === 'Admin Dinas' && u.aktif
      ).length;
      if (activeAdmins <= 1) {
        notify('Tidak dapat menonaktifkan satu-satunya akun Admin Dinas yang aktif.', 'error');
        return false;
      }
    }

    const now = new Date().toISOString();

    if (sbConnected && sbConfig.mode === 'normalized') {
      const res = await saveSupabaseUser(
        {
          id: user.id,
          username: user.username,
          nama: user.nama,
          role: user.role,
          npsn: user.role === 'Admin Dinas' ? '' : user.npsn,
          email: user.email,
          password: '',
          aktif: nextAktif,
        },
        sbConfig
      );
      if (!res.ok) {
        notify(res.message, 'error');
        return false;
      }
      if (nextAktif && user.npsn) {
        await updateSchoolStatusInSupabase(user.npsn, 'Aktif', sbConfig);
      }
      await handleRefreshUsers();
    }

    setState((prev) => ({
      ...prev,
      users: (prev.users || []).map((u) =>
        u.id === user.id || u.username === user.username
          ? { ...u, aktif: nextAktif, updatedAt: now }
          : u
      ),
      adminSchools:
        nextAktif && user.npsn
          ? prev.adminSchools.map((s) =>
              s.npsn === user.npsn && s.status !== 'Aktif'
                ? { ...s, status: 'Aktif', updatedAt: now }
                : s
            )
          : prev.adminSchools,
    }));

    notify(
      `Akun ${user.username} (${user.nama}) ${nextAktif ? 'diaktifkan' : 'dinonaktifkan'}.`,
      nextAktif ? 'success' : 'info'
    );
    return true;
  };

  const handleSaveUserAccount = async (payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    npsn?: string;
    email?: string;
    password?: string;
    aktif: boolean;
  }): Promise<boolean> => {
    if (sbConnected && sbConfig.mode === 'normalized') {
      const res = await saveSupabaseUser(payload, sbConfig);
      if (!res.ok) {
        notify(res.message, 'error');
        return false;
      }
      if (payload.aktif && payload.npsn) {
        await updateSchoolStatusInSupabase(payload.npsn, 'Aktif', sbConfig);
      }
      await handleRefreshUsers();
      setState((prev) => ({
        ...prev,
        adminSchools:
          payload.aktif && payload.npsn
            ? prev.adminSchools.map((s) =>
                s.npsn === payload.npsn && s.status !== 'Aktif'
                  ? { ...s, status: 'Aktif' }
                  : s
              )
            : prev.adminSchools,
      }));
      notify('Akun pengguna berhasil disimpan ke database.', 'success');
      return true;
    }

    const nextUser: AppUserAccount = {
      id: payload.id || `local-${Date.now()}`,
      username: payload.username,
      nama: payload.nama,
      role: payload.role,
      npsn: payload.npsn || '',
      email: payload.email || '',
      aktif: payload.aktif,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => {
      const list = prev.users || [];
      const exists = list.some((u) => u.id === nextUser.id || u.username === nextUser.username);
      const updated = exists
        ? list.map((u) => (u.id === nextUser.id || u.username === nextUser.username ? nextUser : u))
        : [...list, nextUser];
      const updatedSchools =
        payload.aktif && payload.npsn
          ? prev.adminSchools.map((s) =>
              s.npsn === payload.npsn && s.status !== 'Aktif' ? { ...s, status: 'Aktif' } : s
            )
          : prev.adminSchools;
      return { ...prev, users: updated, adminSchools: updatedSchools };
    });
    notify(
      'Gagal menyimpan akun ke database Supabase: koneksi database belum aktif. Akun saat ini hanya tersimpan di perangkat lokal.',
      'error'
    );
    return true;
  };

  const handleDeleteUserAccount = async (id: string) => {
    if (sbConnected && sbConfig.mode === 'normalized') {
      const res = await deleteSupabaseUser(id, sbConfig);
      if (!res.ok) {
        notify(res.message, 'error');
        return;
      }
      await handleRefreshUsers();
      notify('Akun pengguna dihapus.', 'info');
      return;
    }
    setState((prev) => ({
      ...prev,
      users: (prev.users || []).filter((u) => u.id !== id),
    }));
    notify('Akun pengguna dihapus.', 'info');
  };

  const handleRestoreBackup = (parsed: Partial<AppState>, fileName: string) => {
    const base = JSON.parse(JSON.stringify(DEFAULT_STATE)) as AppState;
    const merged: AppState = {
      ...base,
      ...parsed,
      rkjp: Array.isArray(parsed.rkjp) ? parsed.rkjp : [],
      school: { ...base.school, ...(parsed.school || {}) },
      adminSettings: { ...base.adminSettings, ...(parsed.adminSettings || {}) },
    };
    setState(withUpdatedProgress(merged));
    notify(`Backup berhasil dipulihkan dari ${fileName}.`);
  };

  const handleResetAll = () => {
    const fresh = JSON.parse(JSON.stringify(DEFAULT_STATE)) as AppState;
    setState(fresh);
    notify('Semua data lokal direset ke awal.', 'info');
  };

  if (!loggedIn) {
    return (
      <>
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
        <LoginScreen
          schoolLogo={state.adminSettings.logoKabupaten || state.adminSettings.logoSidebar}
          schoolName={state.adminSettings.instansi || 'Dinas Pendidikan'}
          onLogin={handleLogin}
          onRegister={handleRegister}
        />
      </>
    );
  }

  return (
    <div className="min-h-dvh flex bg-slate-50 text-slate-900 overflow-x-clip print-block-root">
      <PrintPageStyle schoolName={state.school.name} />
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />

      <Sidebar
        activePage={activePage}
        school={state.school}
        adminSettings={state.adminSettings}
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 print-container transition-[margin-left] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'
        }`}
      >
        <Header
          activePage={activePage}
          role={state.school.role}
          schoolName={
            state.school.role === 'Admin Dinas'
              ? state.adminSettings.instansi?.trim() || 'Dinas Pendidikan'
              : state.school.name
          }
          tahun={state.adminSettings.tahun || '2026'}
          onChangeTahun={handleChangeTahun}
          onOpenSidebar={() => setSidebarOpen(true)}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
        />

        <main className="flex-1 min-w-0 px-3 pt-4 pb-6 sm:px-4 sm:pt-5 sm:pb-8 w-full max-w-none print-container">
          <Suspense fallback={<ViewFallback />}>
          {activePage === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'sekolah' && (
            <SekolahView
              school={state.school}
              savingDb={savingDb}
              onSave={handleSaveSchool}
              onLogoChange={handleSchoolLogoChange}
              onRoleChange={handleRoleChange}
            />
          )}

          {activePage === 'upload' && (
            <UploadView
              school={state.school}
              uploadedFile={state.uploadedFile}
              existingBenahi={state.benahi}
              onParsed={handleParsedRapor}
              onDeleteFile={handleDeleteUploadedFile}
              onNavigate={handleNavigate}
              onError={(msg) => notify(msg, 'error')}
            />
          )}

          {activePage === 'analisis' && (
            <AnalisisView
              indicators={state.indicators}
              school={state.school}
              tahun={state.adminSettings.tahun || '2026'}
              onUpdateIndicatorAkar={handleUpdateIndicatorAkar}
              onOpenKamus={() => setKamusIndOpen(true)}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'benahi' && (
            <BenahiView
              items={state.benahi}
              indicators={state.indicators}
              laporanRapor={state.laporanRapor}
              benahiSaved={Boolean(state.benahiSaved)}
              savingDb={savingDb}
              connectedIndicators={connectedBenahiIndicators}
              kamusArkas={mergedKamusArkas}
              kamusBarang={mergedKamusBarang}
              onNavigate={handleNavigate}
              onSendPriority={handleSendBenahiPriority}
              onSendAllHighPriority={handleSendAllHighPriorityBenahi}
              onAdd={() => setAddBenahiOpen(true)}
              onSaveBenahi={handleSaveBenahi}
              onUpdate={handleUpdateBenahi}
              onBulkSetBiaya={handleBulkSetBenahiBiaya}
              onDelete={handleDeleteBenahi}
              onOpenKamus={() => setKamusIndOpen(true)}
            />
          )}

          {activePage === 'rkjm' && (
            <RkjmView
              schoolName={state.school.name}
              items={state.rkjm}
              onNavigate={handleNavigate}
              onAdd={handleAddRkjm}
              onUpdate={handleUpdateRkjm}
              onDelete={handleDeleteRkjm}
            />
          )}

          {activePage === 'rkjp' && (
            <RkjpView
              tahun={state.adminSettings.tahun || '2026'}
              school={state.school}
              items={state.rkjp}
              onNavigate={handleNavigate}
              onAdd={handleAddRkjp}
              onUpdate={handleUpdateRkjp}
              onDelete={handleDeleteRkjp}
            />
          )}

          {activePage === 'rkt' && (
            <RktView
              tahun={state.adminSettings.tahun || '2026'}
              school={state.school}
              items={state.rkt}
              indicators={state.indicators}
              laporanRapor={state.laporanRapor}
              kamusArkas={mergedKamusArkas}
              onNavigate={handleNavigate}
              onAdd={handleAddRkt}
              onUpdate={handleUpdateRkt}
              onDelete={handleDeleteRkt}
              onPickArkasCode={(id) => {
                setArkasPickerTarget({ type: 'rkt', id });
                setKamusArkasOpen(true);
              }}
              onPickBarangCode={(id) => {
                setBarangPickerTarget({ type: 'rkt', id });
                setKamusBarangOpen(true);
              }}
              onSendToArkas={handleSendRktToArkas}
            />
          )}

          {activePage === 'arkas' && (
            <ArkasView
              tahun={state.adminSettings.tahun || '2026'}
              school={state.school}
              items={state.arkas}
              onNavigate={handleNavigate}
              onAdd={handleAddArkas}
              onSisipUraian={handleSisipUraianArkas}
              onUpdate={handleUpdateArkas}
              onDelete={handleDeleteArkas}
              onOpenKamus={() => {
                setArkasPickerTarget(null);
                setKamusArkasOpen(true);
              }}
              onPickCode={(id) => {
                setArkasPickerTarget({ type: 'arkas', id });
                setKamusArkasOpen(true);
              }}
              onOpenKamusBarang={() => {
                setBarangPickerTarget(null);
                setKamusBarangOpen(true);
              }}
              onPickBarang={(id) => {
                setBarangPickerTarget({ type: 'arkas', id });
                setKamusBarangOpen(true);
              }}
            />
          )}

          {activePage === 'laporan-rapor' && (
            <LaporanRaporView
              state={state}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'laporan' && (
            <LaporanView
              state={state}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'dokumen' && (
            <DokumenView
              state={state}
              kamusArkas={mergedKamusArkas}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'cadangan' && (
            <CadanganView
              state={state}
              onRestoreBackup={handleRestoreBackup}
              onResetAll={handleResetAll}
              onNotify={notify}
            />
          )}

          {activePage === 'admin-sekolah' && (
            <AdminSekolahView
              schools={state.adminSchools}
              activeNpsn={state.school.npsn}
              users={state.users || []}
              onAddModal={() => setAddSchoolOpen(true)}
              onSwitchSchool={handleSwitchSchool}
              onDeleteSchool={handleDeleteAdminSchool}
              onToggleSchoolStatus={handleToggleSchoolStatus}
              onToggleUserActive={handleToggleUserActive}
              onRefreshAdminData={handleRefreshAdminData}
              onSaveUser={handleSaveUserAccount}
              onDeleteUser={handleDeleteUserAccount}
            />
          )}

          {activePage === 'admin-monitoring' && (
            <AdminMonitoringView
              schools={state.adminSchools}
              onSwitchSchool={handleSwitchSchool}
            />
          )}

          {activePage === 'admin-arkas' && (
            <AdminArkasView
              tahun={state.adminSettings.tahun || '2026'}
              items={mergedKamusArkas}
              customCount={customKamusArkas.length}
              onImportExcel={handleImportKamusArkas}
              onSaveItems={handleSaveKamusArkasList}
              onReset={handleResetKamusArkas}
              onImportError={(msg) => notify(msg, 'error')}
            />
          )}

          {activePage === 'admin-barang' && (
            <AdminBarangView
              tahun={state.adminSettings.tahun || '2026'}
              items={mergedKamusBarang}
              customCount={customKamusBarang.length}
              onImportExcel={handleImportKamusBarang}
              onSaveItems={handleSaveKamusBarangList}
              onReset={handleResetKamusBarang}
              onImportError={(msg) => notify(msg, 'error')}
            />
          )}

          {activePage === 'admin-pengaturan' && (
            <AdminPengaturanView
              settings={state.adminSettings}
              savingDb={savingDb}
              onSave={handleSaveAdminSettings}
            />
          )}
          </Suspense>
        </main>

        <footer className="no-print border-t border-slate-200 bg-white/80 px-3 sm:px-4 pt-3.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:py-3.5 text-center text-xs text-slate-500">
          Arapena | <span className="font-medium text-slate-600">® Dev by Meyga</span>
        </footer>
      </div>

      {/* Modals: hanya dipasang saat terbuka agar tidak membebani render utama */}
      {kamusIndOpen && (
        <KamusIndikatorModal open={kamusIndOpen} onClose={() => setKamusIndOpen(false)} />
      )}

      {kamusArkasOpen && (
        <KamusArkasModal
          open={kamusArkasOpen}
          tahun={state.adminSettings.tahun || '2026'}
          items={mergedKamusArkas}
          kamusBarang={mergedKamusBarang}
          customCount={customKamusArkas.length}
          context={arkasPickerContext}
          onClose={() => {
            setKamusArkasOpen(false);
            setArkasPickerTarget(null);
          }}
          onSelect={arkasPickerTarget ? handleSelectKamusArkas : undefined}
          onImportExcel={handleImportKamusArkas}
          onResetCustom={() => void handleResetKamusArkas()}
          onImportError={(msg) => notify(msg, 'error')}
        />
      )}

      {kamusBarangOpen && (
        <KamusBarangModal
          open={kamusBarangOpen}
          tahun={state.adminSettings.tahun || '2026'}
          items={mergedKamusBarang}
          kamusArkas={mergedKamusArkas}
          customCount={customKamusBarang.length}
          context={barangPickerContext}
          onClose={() => {
            setKamusBarangOpen(false);
            setBarangPickerTarget(null);
          }}
          onSelect={barangPickerTarget ? handleSelectKamusBarang : undefined}
          onImportExcel={handleImportKamusBarang}
          onResetCustom={() => void handleResetKamusBarang()}
          onImportError={(msg) => notify(msg, 'error')}
        />
      )}

      {addBenahiOpen && (
        <AddBenahiModal
          open={addBenahiOpen}
          onClose={() => setAddBenahiOpen(false)}
          onSave={handleAddBenahi}
        />
      )}

      {addSchoolOpen && (
        <AddSchoolModal
          open={addSchoolOpen}
          onClose={() => setAddSchoolOpen(false)}
          onSave={handleAddAdminSchool}
        />
      )}
    </div>
  );
}
