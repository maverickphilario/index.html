import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { HelpCircle, Plus, UserRound } from 'lucide-react';
import { STORAGE_KEYS } from './data/constants';
import { auth } from './firebase';
import {
  buildHeatmapDays,
  computeReminderState,
  computeSmartFeedback,
  computeStats,
  getLocalDateKey,
  msUntilNextLocalMidnight,
} from './utils/digestiveLogic';
import {
  generateId,
  hydrateInitialData,
  saveLocal,
} from './utils/storage';
import {
  createCloudCheckin,
  createCloudRecord,
  deleteCloudRecord,
  getOrCreateLocalSyncKey,
  normalizeSyncKey,
  saveCloudProfile,
  syncWithCloud,
  updateCloudRecord,
} from './utils/cloudSync';
import type { BabRecord, LifestyleCheckin, TabId, UserProfile } from './types/tracker';
import { LiquidGlassDock } from './components/LiquidGlassDock';
import { HomeView } from './components/HomeView';
import { HistoryView } from './components/HistoryView';
import { AnalysisView } from './components/AnalysisView';
import { StatsView } from './components/StatsView';
import { ProfileView } from './components/ProfileView';
import { Poop3DScene } from './components/Poop3DScene';
import { RecordFormModal } from './components/RecordFormModal';
import { ConfirmModal } from './components/ConfirmModal';
import { AskDigestiveDrawer } from './components/AskDigestiveDrawer';

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  action: () => void;
}

export default function App() {
  const initial = useMemo(() => hydrateInitialData(), []);

  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [hasOpened3D, setHasOpened3D] = useState<boolean>(false);
  const [records, setRecords] = useState<BabRecord[]>(initial.records);
  const [checkins, setCheckins] = useState<LifestyleCheckin[]>(initial.checkins);
  const [profile, setProfile] = useState<UserProfile>(initial.profile);

  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BabRecord | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [toastMessage, setToastMessage] = useState<string>('');
  const toastTimerRef = useRef<number>(0);

  // Passwordless Firebase Cloud Sync state (Anonymous Auth + personal syncKey)
  const [syncKey, setSyncKey] = useState<string>(() => getOrCreateLocalSyncKey());
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudNeedsSetup, setCloudNeedsSetup] = useState<boolean>(false);
  const [cloudConnected, setCloudConnected] = useState<boolean>(false);
  const [syncBusy, setSyncBusy] = useState<boolean>(false);
  const lastSyncedKeyRef = useRef<string | null>(null);

  const recordsRef = useRef(records);
  recordsRef.current = records;
  const checkinsRef = useRef(checkins);
  checkinsRef.current = checkins;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const syncKeyRef = useRef(syncKey);
  syncKeyRef.current = syncKey;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 3200);
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(toastTimerRef.current);
  }, []);

  const runCloudSync = useCallback(
    async (
      user: User,
      targetKey: string,
      opts: { isManual?: boolean; allowCreate?: boolean; mergeLocal?: boolean } = {}
    ) => {
      const { isManual = false, allowCreate = true, mergeLocal = true } = opts;
      setSyncBusy(true);
      try {
        const result = await syncWithCloud(
          user.uid,
          targetKey,
          recordsRef.current,
          checkinsRef.current,
          profileRef.current,
          { allowCreate, mergeLocal }
        );
        if (!allowCreate && !result.foundExisting) {
          return 'not_found' as const;
        }
        setSyncKey(result.syncKey);
        setProfile(result.profile);
        setRecords(result.records);
        setCheckins(result.checkins);
        setCloudConnected(true);
        setCloudNeedsSetup(false);
        saveLocal(STORAGE_KEYS.syncKey, result.syncKey);
        saveLocal(STORAGE_KEYS.profile, result.profile);
        saveLocal(STORAGE_KEYS.records, result.records);
        saveLocal(STORAGE_KEYS.checkins, result.checkins);

        if (isManual) {
          showToast(
            result.uploadedCount > 0
              ? `Sinkronisasi selesai (${result.uploadedCount} data diunggah).`
              : 'Data cloud sudah paling baru.'
          );
        } else if (!allowCreate && result.foundExisting) {
          showToast('Profil berhasil disambungkan dari cloud.');
        } else if (result.uploadedCount > 0) {
          showToast(`${result.uploadedCount} catatan lokal tersinkron ke cloud.`);
        }
        return 'synced' as const;
      } catch (err) {
        console.error('Cloud sync failed:', err);
        setCloudConnected(false);
        if (isManual || !allowCreate) {
          showToast('Gagal terhubung ke cloud. Data lokal tetap aman.');
        }
        return 'error' as const;
      } finally {
        setSyncBusy(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      if (user) {
        setAuthUser(user);
        setAuthReady(true);
        setCloudNeedsSetup(false);
      } else {
        setAuthUser(null);
        setCloudConnected(false);
        signInAnonymously(auth).catch((err) => {
          if (!active) return;
          const code = (err as { code?: string })?.code || '';
          if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
            setCloudNeedsSetup(true);
          } else {
            console.warn('Anonymous auth unavailable:', code);
          }
          setAuthReady(true);
        });
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !authUser) return;
    if (lastSyncedKeyRef.current === `${authUser.uid}:${syncKey}`) return;
    lastSyncedKeyRef.current = `${authUser.uid}:${syncKey}`;
    void runCloudSync(authUser, syncKey, { isManual: false, allowCreate: true, mergeLocal: true });
  }, [authReady, authUser, syncKey, runCloudSync]);

  const pendingCreateKeyRef = useRef<string | null>(null);

  const handleLinkSyncKey = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const normalized = normalizeSyncKey(rawCode);
      if (!normalized) {
        showToast('Format kode tidak valid. Contoh: CB-ABCD-1234-EFGH-5678');
        return false;
      }
      if (!authUser) {
        showToast(
          cloudNeedsSetup
            ? 'Aktifkan login Anonymous di Firebase Console terlebih dahulu.'
            : 'Sedang menyambungkan ke cloud, coba sebentar lagi.'
        );
        return false;
      }

      const isSameKey = normalized === syncKeyRef.current;
      const shouldAllowCreate = isSameKey || pendingCreateKeyRef.current === normalized;

      const status = await runCloudSync(authUser, normalized, {
        isManual: isSameKey,
        allowCreate: shouldAllowCreate,
        mergeLocal: true,
      });

      if (status === 'synced') {
        pendingCreateKeyRef.current = null;
        lastSyncedKeyRef.current = `${authUser.uid}:${normalized}`;
        if (!isSameKey && shouldAllowCreate) {
          showToast('Kode profil berhasil disambungkan & dibuat di cloud.');
        }
        return true;
      }

      if (status === 'not_found') {
        pendingCreateKeyRef.current = normalized;
        showToast(
          'Kode belum ada di cloud. Pastikan perangkat asal sudah tersinkron, atau klik Sambung sekali lagi untuk memakai kode ini.'
        );
      }
      return false;
    },
    [authUser, cloudNeedsSetup, runCloudSync, showToast]
  );

  const handleTabChange = useCallback((tab: TabId) => {
    if (tab === 'poop3d') setHasOpened3D(true);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const [currentDateKey, setCurrentDateKey] = useState<string>(() => getLocalDateKey());

  useEffect(() => {
    let midnightTimer = 0;

    const syncDate = () => {
      const nextKey = getLocalDateKey();
      setCurrentDateKey((prev) => (prev === nextKey ? prev : nextKey));
    };

    const scheduleNextMidnight = () => {
      window.clearTimeout(midnightTimer);
      midnightTimer = window.setTimeout(() => {
        syncDate();
        scheduleNextMidnight();
      }, msUntilNextLocalMidnight());
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncDate();
        scheduleNextMidnight();
      }
    };

    scheduleNextMidnight();
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearTimeout(midnightTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  const referenceDate = useMemo(() => {
    const [year, month, day] = currentDateKey.split('-').map(Number);
    return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
  }, [currentDateKey]);

  const effectiveNow = useMemo(() => {
    const now = new Date();
    return getLocalDateKey(now) === currentDateKey ? now : referenceDate;
  }, [currentDateKey, referenceDate]);

  const stats = useMemo(() => computeStats(records, effectiveNow), [records, effectiveNow]);
  const reminder = useMemo(
    () => computeReminderState(records, profile.name, effectiveNow.getTime()),
    [records, profile.name, effectiveNow]
  );
  const feedback = useMemo(
    () => computeSmartFeedback(records, stats.countMonth, stats.countWeek, effectiveNow),
    [records, stats.countMonth, stats.countWeek, effectiveNow]
  );
  const weekDays = useMemo(() => buildHeatmapDays(records, 7, effectiveNow), [records, effectiveNow]);
  const heatmapDays = useMemo(() => buildHeatmapDays(records, 28, effectiveNow), [records, effectiveNow]);

  const latestWaterLiters = useMemo(() => {
    if (checkins.length === 0) return null;
    const latest = [...checkins].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];
    return typeof latest.waterLiters === 'number' ? latest.waterLiters : null;
  }, [checkins]);

  const askContextSummary = useMemo(() => {
    if (records.length === 0 && checkins.length === 0) return '';
    const sorted = [...records].sort(
      (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
    );
    const parts: string[] = [];
    parts.push(
      `Frekuensi BAB: ${stats.countToday}x hari ini, ${stats.countWeek}x 7 hari terakhir, ${stats.countMonth}x bulan ini.`
    );
    if (sorted[0]) {
      parts.push(`Catatan terakhir: Tipe Bristol ${sorted[0].type}${sorted[0].color ? `, warna ${sorted[0].color}` : ''}.`);
    }
    if (latestWaterLiters !== null) {
      parts.push(`Asupan air check-in terakhir: ${latestWaterLiters} L (target ${profile.waterGoalLiters} L).`);
    }
    return parts.join(' ');
  }, [records, checkins, stats.countToday, stats.countWeek, stats.countMonth, latestWaterLiters, profile.waterGoalLiters]);

  const openAddModal = () => {
    setEditingRecord(null);
    setFormOpen(true);
  };

  const openEditModal = (rec: BabRecord) => {
    setEditingRecord(rec);
    setFormOpen(true);
  };

  const handleSaveRecord = (payload: Omit<BabRecord, 'id' | 'createdAt'>, editingId: string | null) => {
    if (editingId) {
      const next = records.map((r) => (r.id === editingId ? { ...r, ...payload } : r));
      setRecords(next);
      saveLocal(STORAGE_KEYS.records, next);
      showToast('Catatan berhasil diperbarui.');
      if (authUser && cloudConnected) {
        void updateCloudRecord(syncKeyRef.current, editingId, payload).catch((err) => {
          console.error('Cloud update failed:', err);
          showToast('Tersimpan lokal, gagal memperbarui cloud.');
        });
      }
    } else {
      const created: BabRecord = {
        id: generateId('bab'),
        ...payload,
        createdAt: new Date().toISOString(),
      };
      const next = [created, ...records];
      setRecords(next);
      saveLocal(STORAGE_KEYS.records, next);
      showToast('Catatan BAB berhasil disimpan.');
      if (authUser && cloudConnected) {
        void createCloudRecord(syncKeyRef.current, authUser.uid, created).catch((err) => {
          console.error('Cloud create failed:', err);
          showToast('Tersimpan lokal, gagal mengunggah ke cloud.');
        });
      }
    }
    setFormOpen(false);
    setEditingRecord(null);
  };

  const handleRequestDeleteRecord = (rec: BabRecord) => {
    setPendingConfirm({
      title: 'Hapus catatan ini?',
      message: 'Catatan yang dihapus tidak dapat dikembalikan.',
      confirmLabel: 'Ya, Hapus',
      action: () => {
        const next = records.filter((r) => r.id !== rec.id);
        setRecords(next);
        saveLocal(STORAGE_KEYS.records, next);
        setPendingConfirm(null);
        showToast('Catatan berhasil dihapus.');
        if (authUser && cloudConnected) {
          void deleteCloudRecord(syncKeyRef.current, rec.id).catch((err) => {
            console.error('Cloud delete failed:', err);
            showToast('Dihapus lokal, gagal menghapus di cloud.');
          });
        }
      },
    });
  };

  const handleSaveCheckin = (entry: Omit<LifestyleCheckin, 'id'>) => {
    const created: LifestyleCheckin = {
      id: generateId('chk'),
      ...entry,
    };
    const next = [created, ...checkins];
    setCheckins(next);
    saveLocal(STORAGE_KEYS.checkins, next);
    showToast('Analisis gaya hidup tersimpan.');
    if (authUser && cloudConnected) {
      void createCloudCheckin(syncKeyRef.current, authUser.uid, created).catch((err) => {
        console.error('Cloud checkin save failed:', err);
        showToast('Tersimpan lokal, gagal mengunggah ke cloud.');
      });
    }
  };

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    saveLocal(STORAGE_KEYS.profile, next);
    showToast('Profil berhasil disimpan.');
    if (authUser && cloudConnected) {
      void saveCloudProfile(syncKeyRef.current, next).catch((err) => {
        console.error('Cloud profile save failed:', err);
        showToast('Profil tersimpan lokal, gagal memperbarui cloud.');
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="ambient-canvas" aria-hidden="true" />

      {/* Clean 1-row, 2-zone top bar */}
      <header className="sticky top-0 z-30 bg-[#FAF5EC] border-b border-cream-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[68px] flex items-center justify-between gap-4">
          {/* Zone 1: Brand wordmark + tiny credit line */}
          <button
            type="button"
            onClick={() => handleTabChange('beranda')}
            className="flex flex-col items-start leading-none text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="text-lg font-extrabold tracking-tight text-cocoa-900 font-[var(--font-display)]">
              Catatan BAB
            </span>
            <span className="mt-1 text-[10px] leading-[1.15] font-medium text-cocoa-500">
              Made by MavePhil · All rights reserved.
            </span>
          </button>

          {/* Zone 2: Account button + Smart Ask icon + Primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange('profil')}
              aria-label="Profil & Kode Sinkron"
              title={cloudConnected ? 'Profil & Sinkron Cloud Aktif' : 'Profil & Kode Sinkron'}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-cream-100 hover:bg-cream-200 border border-cream-300 text-cocoa-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <UserRound className="w-4 h-4 sm:w-[18px] sm:h-[18px]" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => setAskOpen(true)}
              aria-label="Tanya seputar pencernaan"
              title="Tanya Pencernaan"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-sage-50 hover:bg-sage-100 border border-sage-200 text-sage-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <HelpCircle className="w-5 h-5" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span className="hidden sm:inline">Catat BAB</span>
              <span className="sm:hidden">Catat</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 sm:pb-32 flex-1">
        {activeTab === 'beranda' && (
          <HomeView
            profile={profile}
            stats={stats}
            reminder={reminder}
            feedback={feedback}
            weekDays={weekDays}
            latestWaterLiters={latestWaterLiters}
            onAddRecord={openAddModal}
            onNavigate={handleTabChange}
          />
        )}

        {activeTab === 'riwayat' && (
          <HistoryView
            records={records}
            referenceDate={effectiveNow}
            onAdd={openAddModal}
            onEdit={openEditModal}
            onDelete={handleRequestDeleteRecord}
          />
        )}

        {activeTab === 'analisis' && (
          <AnalysisView
            records={records}
            checkins={checkins}
            waterGoalLiters={profile.waterGoalLiters}
            onSaveCheckin={handleSaveCheckin}
          />
        )}

        {activeTab === 'statistik' && (
          <StatsView
            stats={stats}
            heatmapDays={heatmapDays}
            referenceDate={effectiveNow}
            records={records}
            checkins={checkins}
            profile={profile}
            onExportNotice={showToast}
          />
        )}

        {activeTab === 'profil' && (
          <ProfileView
            profile={profile}
            recordCount={records.length}
            checkinCount={checkins.length}
            syncKey={syncKey}
            cloudConnected={cloudConnected}
            cloudNeedsSetup={cloudNeedsSetup}
            syncBusy={syncBusy}
            onSaveProfile={handleSaveProfile}
            onManualSync={() => {
              if (authUser) {
                void runCloudSync(authUser, syncKeyRef.current, {
                  isManual: true,
                  allowCreate: true,
                  mergeLocal: true,
                });
              }
            }}
            onLinkSyncKey={(rawCode) => void handleLinkSyncKey(rawCode)}
          />
        )}

        {/* Keep Three.js WebGL context alive once initialized for instant return transitions */}
        {hasOpened3D && (
          <div className={activeTab === 'poop3d' ? 'block animate-panel-enter' : 'hidden'}>
            <Poop3DScene visible={activeTab === 'poop3d'} />
          </div>
        )}
      </main>

      {/* Signature Solid Non-Transparent Liquid Glass Sliding Dock */}
      <LiquidGlassDock activeTab={activeTab} onChangeTab={handleTabChange} />

      {/* Modals */}
      <RecordFormModal
        open={formOpen}
        editingRecord={editingRecord}
        onClose={() => {
          setFormOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRecord}
      />

      <ConfirmModal
        open={pendingConfirm !== null}
        title={pendingConfirm?.title || ''}
        message={pendingConfirm?.message || ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => pendingConfirm?.action()}
      />

      <AskDigestiveDrawer
        open={askOpen}
        onClose={() => setAskOpen(false)}
        contextSummary={askContextSummary}
        hasRecords={records.length > 0 || checkins.length > 0}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-cocoa-900 text-[#FFFDF9] text-xs sm:text-sm font-semibold shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
