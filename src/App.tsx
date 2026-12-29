import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpCircle, Plus } from 'lucide-react';
import { createSeedCheckins, createSeedRecords, DEFAULT_PROFILE, STORAGE_KEYS } from './data/constants';
import {
  buildHeatmapDays,
  computeReminderState,
  computeSmartFeedback,
  computeStats,
} from './utils/digestiveLogic';
import {
  exportBackupJSON,
  generateId,
  hydrateInitialData,
  parseBackupJSON,
  saveLocal,
} from './utils/storage';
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

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 2600);
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(toastTimerRef.current);
  }, []);

  const handleTabChange = useCallback((tab: TabId) => {
    if (tab === 'poop3d') setHasOpened3D(true);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const stats = useMemo(() => computeStats(records), [records]);
  const reminder = useMemo(
    () => computeReminderState(records, profile.name),
    [records, profile.name]
  );
  const feedback = useMemo(
    () => computeSmartFeedback(records, stats.countMonth, stats.countWeek),
    [records, stats.countMonth, stats.countWeek]
  );
  const weekDays = useMemo(() => buildHeatmapDays(records, 7), [records]);
  const heatmapDays = useMemo(() => buildHeatmapDays(records, 28), [records]);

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
  };

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    saveLocal(STORAGE_KEYS.profile, next);
    showToast('Profil berhasil disimpan.');
  };

  const handleExportBackup = () => {
    const json = exportBackupJSON(records, checkins, profile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `catatan-bab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Cadangan JSON berhasil diunduh.');
  };

  const handleImportBackup = (raw: string) => {
    const parsed = parseBackupJSON(raw);
    if (!parsed) {
      showToast('File JSON tidak valid.');
      return;
    }
    setRecords(parsed.records);
    setCheckins(parsed.checkins);
    setProfile(parsed.profile);
    saveLocal(STORAGE_KEYS.records, parsed.records);
    saveLocal(STORAGE_KEYS.checkins, parsed.checkins);
    saveLocal(STORAGE_KEYS.profile, parsed.profile);
    saveLocal(STORAGE_KEYS.seeded, true);
    saveLocal(STORAGE_KEYS.clearedV3, true);
    showToast('Data berhasil dipulihkan dari cadangan.');
  };

  const handleRequestResetDemo = () => {
    setPendingConfirm({
      title: 'Pulihkan data contoh?',
      message: 'Catatan saat ini akan diganti dengan data contoh untuk melihat grafik dan fitur.',
      confirmLabel: 'Ya, Pulihkan',
      action: () => {
        const nextRecs = createSeedRecords();
        const nextChks = createSeedCheckins();
        setRecords(nextRecs);
        setCheckins(nextChks);
        saveLocal(STORAGE_KEYS.records, nextRecs);
        saveLocal(STORAGE_KEYS.checkins, nextChks);
        saveLocal(STORAGE_KEYS.seeded, true);
        saveLocal(STORAGE_KEYS.clearedV3, true);
        setPendingConfirm(null);
        showToast('Data contoh berhasil dipulihkan.');
      },
    });
  };

  const handleRequestClearAll = () => {
    setPendingConfirm({
      title: 'Hapus semua data?',
      message: 'Semua catatan BAB, riwayat check-in, dan profil akan dikosongkan permanen di perangkat ini.',
      confirmLabel: 'Hapus Semua',
      action: () => {
        setRecords([]);
        setCheckins([]);
        setProfile({ ...DEFAULT_PROFILE });
        saveLocal(STORAGE_KEYS.records, []);
        saveLocal(STORAGE_KEYS.checkins, []);
        saveLocal(STORAGE_KEYS.profile, DEFAULT_PROFILE);
        saveLocal(STORAGE_KEYS.seeded, true);
        saveLocal(STORAGE_KEYS.clearedV3, true);
        setPendingConfirm(null);
        showToast('Semua data berhasil dibersihkan.');
      },
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="ambient-canvas" aria-hidden="true" />

      {/* Clean 1-row, 3-zone top bar */}
      <header className="sticky top-0 z-30 bg-[#FAF5EC]/95 border-b border-cream-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => handleTabChange('beranda')}
            className="text-lg font-extrabold tracking-tight text-cocoa-900 whitespace-nowrap shrink-0 cursor-pointer font-[var(--font-display)]"
          >
            Catatan BAB
          </button>

          {/* Zone 2: Concise single-line desktop nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-cocoa-600" aria-label="Navigasi atas">
            {(
              [
                { id: 'beranda', label: 'Beranda' },
                { id: 'riwayat', label: 'Riwayat' },
                { id: 'analisis', label: 'Analisis' },
                { id: 'statistik', label: 'Statistik' },
                { id: 'poop3d', label: 'Studio 3D' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'text-cocoa-900 border-cocoa-600'
                    : 'border-transparent hover:text-cocoa-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Smart Ask icon + Primary action */}
          <div className="flex items-center gap-2 shrink-0">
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
            records={records}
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
          <StatsView stats={stats} feedback={feedback} heatmapDays={heatmapDays} />
        )}

        {activeTab === 'profil' && (
          <ProfileView
            profile={profile}
            recordCount={records.length}
            checkinCount={checkins.length}
            onSaveProfile={handleSaveProfile}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onRequestResetDemo={handleRequestResetDemo}
            onRequestClearAll={handleRequestClearAll}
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
