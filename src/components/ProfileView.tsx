import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import type { UserProfile } from '../types/tracker';

interface ProfileViewProps {
  profile: UserProfile;
  recordCount: number;
  checkinCount: number;
  onSaveProfile: (next: UserProfile) => void;
  onExportBackup: () => void;
  onImportBackup: (raw: string) => void;
  onRequestResetDemo: () => void;
  onRequestClearAll: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  recordCount,
  checkinCount,
  onSaveProfile,
  onExportBackup,
  onImportBackup,
  onRequestResetDemo,
  onRequestClearAll,
}) => {
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(String(profile.age ?? ''));
  const [gender, setGender] = useState<UserProfile['gender']>(profile.gender);
  const [waterGoal, setWaterGoal] = useState(String(profile.waterGoalLiters || 2));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <section aria-label="Profil Akun" className="space-y-6 animate-panel-enter">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cocoa-900">Profil & Data</h1>
        <p className="text-sm text-cocoa-600 mt-1">
          Personalisasi sapaan, target air harian, serta cadangkan data lokalmu.
        </p>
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
              <p className="text-xs text-cocoa-600">
                {age ? `${age} tahun` : 'Usia belum diisi'} · {gender || 'Jenis kelamin belum diisi'}
              </p>
              <p className="text-xs text-sage-700 font-semibold font-mono tabular-nums">
                {recordCount} catatan BAB · {checkinCount} check-in
              </p>
            </div>
          </div>

          {/* Data Management */}
          <div className="surface-card rounded-3xl p-6 space-y-3">
            <h2 className="text-base font-extrabold text-cocoa-900">Kelola Data Lokal</h2>
            <p className="text-xs text-cocoa-600 leading-relaxed">
              Semua data disimpan aman di browser perangkat ini. Unduh cadangan JSON kapan saja agar mudah dipindahkan.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onExportBackup}
                className="px-3.5 py-2.5 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Ekspor JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2.5 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Impor JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="pt-3 border-t border-cream-200 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onRequestResetDemo}
                className="flex-1 px-3 py-2 rounded-xl border border-cream-300 text-cocoa-700 hover:bg-cream-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Pulihkan Contoh
              </button>
              <button
                type="button"
                onClick={onRequestClearAll}
                className="flex-1 px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Semua
              </button>
            </div>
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
