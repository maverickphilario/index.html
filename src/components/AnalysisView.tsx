import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { FOOD_OPTIONS } from '../data/constants';
import type {
  BabRecord,
  CheckinAnalysisResult,
  DiscomfortType,
  ExerciseLevel,
  LifestyleCheckin,
} from '../types/tracker';
import {
  formatDateTimeID,
  formatLitersID,
  generateSmartCheckinAnalysis,
} from '../utils/digestiveLogic';

interface AnalysisViewProps {
  records: BabRecord[];
  checkins: LifestyleCheckin[];
  waterGoalLiters: number;
  onSaveCheckin: (entry: Omit<LifestyleCheckin, 'id'>) => void;
}

const EXERCISE_OPTIONS: { value: ExerciseLevel; label: string }[] = [
  { value: 'Ya', label: 'Ya, aktif!' },
  { value: 'Sedikit', label: 'Sedikit' },
  { value: 'Belum', label: 'Belum' },
];

const DISCOMFORT_OPTIONS: DiscomfortType[] = [
  'Tidak ada',
  'Kembung',
  'Mulas',
  'Keras saat mengejan',
];

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  records,
  checkins,
  waterGoalLiters,
  onSaveCheckin,
}) => {
  const [selectedFoods, setSelectedFoods] = useState<string[]>([]);
  const [otherFood, setOtherFood] = useState<string>('');
  const [waterLiters, setWaterLiters] = useState<number>(1.5);
  const [exercise, setExercise] = useState<ExerciseLevel>('Sedikit');
  const [discomfort, setDiscomfort] = useState<DiscomfortType>('Tidak ada');
  const [latestResult, setLatestResult] = useState<CheckinAnalysisResult | null>(null);

  const toggleFood = (id: string) => {
    setSelectedFoods((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const adjustWater = (delta: number) => {
    setWaterLiters((prev) => Math.max(0, Math.min(5, Number((prev + delta).toFixed(2)))));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const foods = [...selectedFoods];
    if (otherFood.trim()) foods.push(otherFood.trim());

    const result = generateSmartCheckinAnalysis(foods, waterLiters, exercise, discomfort, records);
    setLatestResult(result);
    onSaveCheckin({
      foods,
      waterLiters,
      waterDisplay: formatLitersID(waterLiters),
      exercise,
      discomfort,
      score: result.score,
      label: result.label,
      summary: result.summary,
      actions: result.actions,
      createdAt: new Date().toISOString(),
    });
  };

  const waterFillPct = Math.min(100, Math.round((waterLiters / Math.max(0.5, waterGoalLiters)) * 100));
  const sliderPct = Math.round((waterLiters / 5) * 100);
  const sortedHistory = [...checkins].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Score ring math
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = latestResult ? circumference * (1 - latestResult.score / 100) : circumference;

  return (
    <section aria-label="Cek Gaya Hidup dan Analisis Pintar" className="space-y-6 animate-panel-enter">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cocoa-900">
          Cek Gaya Hidup & Analisis
        </h1>
        <p className="text-sm text-cocoa-600 mt-1">
          Catat menu makan, hidrasi air putih, aktivitas fisik, dan keluhan perut hari ini.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 surface-card rounded-3xl p-5 sm:p-6 space-y-6"
        >
          {/* 1. Food picker */}
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-cocoa-900">
              1. Menu makan hari ini
            </h2>
            <p className="text-xs text-cocoa-600">Pilih satu atau beberapa menu yang sesuai:</p>
            <div className="flex flex-wrap gap-2">
              {FOOD_OPTIONS.map((food) => {
                const active = selectedFoods.includes(food.id);
                return (
                  <button
                    key={food.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleFood(food.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-cocoa-600 border-cocoa-600 text-white'
                        : 'bg-cream-50 border-cream-200 text-cocoa-800 hover:border-cocoa-400'
                    }`}
                  >
                    {food.label}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={otherFood}
              onChange={(e) => setOtherFood(e.target.value)}
              placeholder="Makanan lainnya (misal: soto medan, buah naga, kopi...)"
              aria-label="Makanan lainnya"
              className="w-full px-3.5 py-2.5 rounded-xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-sm text-cocoa-900 outline-none"
            />
          </div>

          {/* 2. Water intake slider + live fill */}
          <div className="pt-5 border-t border-cream-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-cocoa-900">2. Asupan air putih</h2>
              <span className="font-mono tabular-nums text-base font-extrabold text-sage-700" data-testid="water-readout">
                {formatLitersID(waterLiters)}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => adjustWater(-0.25)}
                aria-label="Kurangi air 0,25 liter"
                className="w-11 h-11 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>

              <input
                type="range"
                min={0}
                max={5}
                step={0.25}
                value={waterLiters}
                aria-label="Jumlah air putih dalam liter"
                onChange={(e) => setWaterLiters(Number(e.target.value))}
                className="water-slider w-full cursor-pointer"
                style={{ '--slider-pct': `${sliderPct}%` } as React.CSSProperties}
              />

              <button
                type="button"
                onClick={() => adjustWater(0.25)}
                aria-label="Tambah air 0,25 liter"
                className="w-11 h-11 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-cocoa-600">
              {waterFillPct}% dari target harian {formatLitersID(waterGoalLiters)} · kelipatan 0,25 L.
            </p>
          </div>

          {/* 3. Exercise */}
          <div className="pt-5 border-t border-cream-200 space-y-3">
            <h2 className="text-base font-extrabold text-cocoa-900">3. Aktivitas fisik hari ini</h2>
            <div className="grid grid-cols-3 gap-2">
              {EXERCISE_OPTIONS.map((opt) => {
                const active = exercise === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setExercise(opt.value)}
                    className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-sage-600 border-sage-600 text-white'
                        : 'bg-cream-50 border-cream-200 text-cocoa-700 hover:border-sage-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Discomfort */}
          <div className="pt-5 border-t border-cream-200 space-y-3">
            <h2 className="text-base font-extrabold text-cocoa-900">4. Keluhan perut</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DISCOMFORT_OPTIONS.map((opt) => {
                const active = discomfort === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDiscomfort(opt)}
                    className={`py-2.5 px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? opt === 'Tidak ada'
                          ? 'bg-sage-600 border-sage-600 text-white'
                          : 'bg-amber-700 border-amber-700 text-white'
                        : 'bg-cream-50 border-cream-200 text-cocoa-700 hover:border-cocoa-400'
                    }`}
                  >
                    {opt === 'Keras saat mengejan' ? 'Keras mengejan' : opt}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            Analisis Sekarang
          </button>
        </form>

        {/* Right Column: Result Card + History */}
        <div className="lg:col-span-5 space-y-5">
          {latestResult ? (
            <div
              data-testid="analysis-result-card"
              className="surface-card-sage rounded-3xl p-6 space-y-4 animate-panel-enter"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-sage-700">Hasil Analisis Hari Ini</p>
                  <h2 className="text-xl font-extrabold text-cocoa-900 mt-0.5">{latestResult.label}</h2>
                </div>
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
                    <circle cx="40" cy="40" r={radius} fill="none" stroke="#C5D9C5" strokeWidth="7" />
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      fill="none"
                      stroke="#476B4A"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                    />
                  </svg>
                  <span className="absolute text-lg font-extrabold font-mono tabular-nums text-cocoa-900">
                    {latestResult.score}
                  </span>
                </div>
              </div>

              <p className="text-sm text-cocoa-800 leading-relaxed">{latestResult.summary}</p>

              <div className="space-y-2 pt-2 border-t border-sage-200">
                <h3 className="text-xs font-bold text-cocoa-700">3 Saran Aksi Konkret:</h3>
                <ol className="space-y-2">
                  {latestResult.actions.map((act, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-cocoa-800 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-sage-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 font-mono">
                        {idx + 1}
                      </span>
                      <span>{act}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <div className="surface-card-soft rounded-3xl p-6 space-y-2">
              <h2 className="text-base font-extrabold text-cocoa-900">Siap dianalisis</h2>
              <p className="text-sm text-cocoa-600 leading-relaxed">
                Lengkapi form gaya hidup di samping lalu tekan <strong>Analisis Sekarang</strong> untuk melihat skor dan 3 saran aksi yang disesuaikan dengan catatan BAB terakhirmu.
              </p>
            </div>
          )}

          {/* Check-in history */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-cocoa-900">Riwayat Check-in Terakhir</h2>
            {sortedHistory.length === 0 ? (
              <p className="text-sm text-cocoa-500 py-4 text-center">
                Belum ada riwayat check-in gaya hidup.
              </p>
            ) : (
              <div className="divide-y divide-cream-200" data-testid="checkin-history">
                {sortedHistory.slice(0, 6).map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs text-cocoa-500 font-mono tabular-nums">
                        {formatDateTimeID(item.createdAt)}
                      </p>
                      <p className="text-sm font-bold text-cocoa-900 truncate">
                        {item.foods.length > 0 ? item.foods.join(', ') : 'Tanpa pilihan makanan'}
                      </p>
                      <p className="text-xs text-cocoa-600">
                        Air {item.waterDisplay} · Gerak {item.exercise} · {item.discomfort}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xl font-extrabold font-mono tabular-nums text-sage-700 leading-none">
                        {item.score}
                      </p>
                      <p className="text-[11px] text-cocoa-500 mt-0.5">skor</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
