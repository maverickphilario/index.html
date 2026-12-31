import React, { useEffect, useState } from 'react';
import { Check, Cloud, Copy, Link2, RefreshCw } from 'lucide-react';
import type { UserProfile } from '../types/tracker';

interface ProfileViewProps {
  profile: UserProfile;
  recordCount: number;
  checkinCount: number;
  syncKey: string;
  cloudConnected: boolean;
  cloudNeedsSetup: boolean;
  syncBusy: boolean;
  onSaveProfile: (next: UserProfile) => void;
  onManualSync: () => void;
  onLinkSyncKey: (rawCode: string) => Promise<boolean> | boolean | void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  recordCount,
  checkinCount,
  syncKey,
  cloudConnected,
  cloudNeedsSetup,
  syncBusy,
  onSaveProfile,
  onManualSync,
  onLinkSyncKey,
}) => {
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(String(profile.age ?? ''));
  const [gender, setGender] = useState<UserProfile['gender']>(profile.gender);
  const [waterGoal, setWaterGoal] = useState(String(profile.waterGoalLiters || 2));
  const [codeInput, setCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setAge(String(profile.age ?? ''));
    setGender(profile.gender);
    setWaterGoal(String(profile.waterGoalLiters || 2));
  }, [profile]);

  const cleanName = name.trim();
  const initial = cleanName ? cleanName.charAt(0).toUpperCase() : '?';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanName) return;
    onSaveProfile({
      name: cleanName,
      age: Number(age) || '',
      gender,
      waterGoalLiters: Math.max(0.5, Math.min(5, Number(waterGoal) || 2)),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(syncKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const ok = await onLinkSyncKey(codeInput);
    if (ok !== false) {
      setCodeInput('');
    }
  };

  return (
    <section aria-label="Profil Akun" className="space-y-6 animate-panel-enter">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cocoa-900">Profil</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-5">
          {/* Profile Summary Card */}
          <div className="surface-card rounded-3xl p-6 flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-cocoa-600 text-white text-3xl font-extrabold flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="text-xl font-extrabold text-cocoa-900 truncate">
                {cleanName || 'Belum Diatur'}
              </h2>
              <p className="text-xs text-sage-700 font-semibold font-mono tabular-nums">
                {recordCount} catatan BAB · {checkinCount} check-in
              </p>
            </div>
          </div>

          {/* Passwordless Cloud Sync Code Card (No Google, No Password) */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sage-50 border border-sage-200 text-sage-700 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-cocoa-900">Sinkronisasi Cloud</h2>
                <p className="text-xs text-cocoa-600 mt-0.5 leading-relaxed">
                  {cloudConnected
                    ? 'Profil tersambung otomatis tanpa Google dan tanpa password.'
                    : cloudNeedsSetup
                      ? 'Aktifkan login Anonymous di Firebase Console agar sinkron otomatis berjalan.'
                      : 'Menyambungkan profil ke cloud secara otomatis...'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-cocoa-500">
                Kode Profil Pribadi
              </label>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2.5 rounded-xl bg-cream-50 border border-cream-300 text-xs font-mono font-bold text-cocoa-900 tracking-wide select-all truncate">
                  {syncKey}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  aria-label="Salin kode profil"
                  className="px-3 py-2.5 rounded-xl bg-cream-100 hover:bg-cream-200 border border-cream-300 text-cocoa-800 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-sage-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Disalin' : 'Salin'}
                </button>
              </div>
              <p className="text-[11px] text-cocoa-500 leading-relaxed">
                Simpan kode ini untuk memulihkan catatan saat ganti HP, browser, atau domain.
              </p>
            </div>

            {cloudConnected && (
              <button
                type="button"
                onClick={onManualSync}
                disabled={syncBusy}
                className="w-full py-2.5 px-3 rounded-xl bg-sage-600 hover:bg-sage-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                {syncBusy ? 'Menyinkronkan...' : 'Sinkron Sekarang'}
              </button>
            )}

            <form onSubmit={handleLinkSubmit} className="pt-3 border-t border-cream-200 space-y-2">
              <label htmlFor="sync-code-input" className="block text-xs font-bold text-cocoa-800">
                Punya Kode dari Perangkat Lama?
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="sync-code-input"
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="CB-XXXX-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-xs font-mono text-cocoa-900 outline-none uppercase"
                />
                <button
                  type="submit"
                  disabled={syncBusy || !codeInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Sambung
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Profile Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-5">
          <h2 className="text-base font-extrabold text-cocoa-900 pb-3 border-b border-cream-200">
            Ubah Data Diri
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="block text-sm font-bold text-cocoa-800">
              Nama Lengkap / Panggilan
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Rina"
              required
              className="w-full px-4 py-2.5 rounded-xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-sm text-cocoa-900 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="profile-age" className="block text-sm font-bold text-cocoa-800">
                Usia (tahun)
              </label>
              <input
                id="profile-age"
                type="number"
                min={1}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Contoh: 24"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-sm font-mono tabular-nums text-cocoa-900 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-gender" className="block text-sm font-bold text-cocoa-800">
                Jenis Kelamin
              </label>
              <select
                id="profile-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as UserProfile['gender'])}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-sm text-cocoa-900 outline-none cursor-pointer"
              >
                <option value="">Pilih jenis kelamin</option>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-water-goal" className="block text-sm font-bold text-cocoa-800">
              Target Air Putih Harian (Liter)
            </label>
            <input
              id="profile-water-goal"
              type="number"
              step={0.25}
              min={0.5}
              max={5}
              value={waterGoal}
              onChange={(e) => setWaterGoal(e.target.value)}
              className="w-full sm:w-48 px-4 py-2.5 rounded-xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-sm font-mono tabular-nums text-cocoa-900 outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Simpan Profil
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
