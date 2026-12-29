import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import type {
  HeatmapDay,
  ReminderState,
  SmartFeedback,
  TabId,
  TrackerStats,
  UserProfile,
} from '../types/tracker';
import { formatLitersID } from '../utils/digestiveLogic';
import { MascotSVG } from './BristolArtwork';

interface HomeViewProps {
  profile: UserProfile;
  stats: TrackerStats;
  reminder: ReminderState;
  feedback: SmartFeedback;
  weekDays: HeatmapDay[];
  latestWaterLiters: number | null;
  onAddRecord: () => void;
  onNavigate: (tab: TabId) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  stats,
  reminder,
  feedback,
  weekDays,
  latestWaterLiters,
  onAddRecord,
  onNavigate,
}) => {
  const displayName = profile.name.trim();
  const profileIncomplete = !displayName || !profile.age || !profile.gender;

  const waterPct =
    latestWaterLiters !== null && profile.waterGoalLiters > 0
      ? Math.min(100, Math.round((latestWaterLiters / profile.waterGoalLiters) * 100))
      : 0;

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* 2-Column Balanced Editorial Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 surface-card rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row items-center gap-6">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-cream-100 flex items-center justify-center shrink-0 mascot-float">
            <MascotSVG mood={reminder.status === 'overdue' ? 'sad' : 'wave'} className="w-20 h-20 sm:w-24 sm:h-24" />
          </div>

          <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
            <p className="text-xs font-semibold text-sage-700 tracking-wide">
              Asisten Pencernaan Harian
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-cocoa-900 leading-tight">
              {displayName
                ? `Bagaimana pencernaanmu hari ini, ${displayName}?`
                : 'Bagaimana pencernaanmu hari ini?'}
            </h1>
            <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <button
                type="button"
                onClick={onAddRecord}
                className="px-5 py-3 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                Tambah Catatan BAB
              </button>
            </div>
          </div>
        </div>

        {/* Complementary Right Card: Smart Reminder */}
        <div
          className={`lg:col-span-4 rounded-3xl p-6 flex flex-col justify-between gap-4 border ${
            reminder.status === 'overdue'
              ? 'bg-rose-50 border-rose-200 text-rose-950'
              : reminder.status === 'empty'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'surface-card-sage text-cocoa-900'
          }`}
        >
          <div className="space-y-2">
            <p className="text-xs font-semibold opacity-80">{reminder.badge}</p>
            <h2 className="text-lg font-extrabold leading-snug">{reminder.title}</h2>
            <p className="text-xs sm:text-sm leading-relaxed opacity-85">{reminder.desc}</p>
          </div>

          <div className="pt-3 border-t border-black/10 flex items-center justify-between text-xs font-semibold">
            <span>
              {latestWaterLiters !== null
                ? `Hidrasi: ${formatLitersID(latestWaterLiters)} / ${formatLitersID(profile.waterGoalLiters)}`
                : `Target air: ${formatLitersID(profile.waterGoalLiters)}/hari`}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('analisis')}
              className="underline underline-offset-4 hover:opacity-75 cursor-pointer whitespace-nowrap shrink-0"
            >
              Cek Hari Ini
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="surface-card surface-card-interactive rounded-2xl p-5">
          <p className="text-xs font-semibold text-cocoa-500">Hari Ini</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold font-mono tabular-nums text-cocoa-900" data-testid="kpi-today">
              {stats.countToday}
            </span>
            <span className="text-xs text-cocoa-500">kali</span>
          </div>
        </div>

        <div className="surface-card surface-card-interactive rounded-2xl p-5">
          <p className="text-xs font-semibold text-cocoa-500">7 Hari Terakhir</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold font-mono tabular-nums text-cocoa-900" data-testid="kpi-week">
              {stats.countWeek}
            </span>
            <span className="text-xs text-cocoa-500">kali</span>
          </div>
        </div>

        <div className="surface-card surface-card-interactive rounded-2xl p-5">
          <p className="text-xs font-semibold text-cocoa-500">Bulan Ini</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold font-mono tabular-nums text-sage-700" data-testid="kpi-month">
              {stats.countMonth}
            </span>
            <span className="text-xs text-cocoa-500">kali</span>
          </div>
        </div>

        <div className="surface-card surface-card-interactive rounded-2xl p-5">
          <p className="text-xs font-semibold text-cocoa-500">Tahun Ini</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold font-mono tabular-nums text-cocoa-900" data-testid="kpi-year">
              {stats.countYear}
            </span>
            <span className="text-xs text-cocoa-500">kali</span>
          </div>
        </div>
      </div>

      {/* Balanced Full-Width 2-Column Split: Smart Feedback & 7-Day Rhythm */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Smart Feedback */}
        <div className="surface-card rounded-3xl p-6 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-cocoa-900">Feedback Pintar</h2>
              <button
                type="button"
                onClick={() => onNavigate('analisis')}
                className="text-xs font-semibold text-cocoa-600 hover:text-cocoa-900 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                Gaya Hidup
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-sm text-cocoa-700 leading-relaxed">{feedback.text}</p>
          </div>
          {feedback.note && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
              {feedback.note}
            </p>
          )}
        </div>

        {/* 7-Day Rhythm Strip */}
        <div className="surface-card rounded-3xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-cocoa-900">Ritme 7 Hari</h2>
              <button
                type="button"
                onClick={() => onNavigate('statistik')}
                className="text-xs font-semibold text-cocoa-600 hover:text-cocoa-900 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                Statistik
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((day) => {
                const bg =
                  day.count === 0
                    ? 'bg-cream-100 text-cocoa-400'
                    : day.avgType !== null && day.avgType >= 3 && day.avgType <= 4.5
                      ? 'bg-sage-600 text-white'
                      : day.avgType !== null && day.avgType <= 2.5
                        ? 'bg-amber-600 text-white'
                        : 'bg-cocoa-500 text-white';
                return (
                  <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-medium text-cocoa-500">{day.dayLabel}</span>
                    <div
                      title={`${day.dayLabel}, ${day.dayNumber}: ${day.count} catatan`}
                      className={`w-full aspect-square rounded-xl flex items-center justify-center text-xs font-bold font-mono tabular-nums ${bg} ${
                        day.isToday ? 'ring-2 ring-cocoa-900 ring-offset-2 ring-offset-[#FFFDF9]' : ''
                      }`}
                    >
                      {day.count > 0 ? day.count : '–'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Subtle hydration progress bar from latest check-in */}
          {latestWaterLiters !== null && (
            <div className="pt-3 border-t border-cream-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-cocoa-600">
                <span>Hidrasi check-in terakhir</span>
                <span className="font-mono tabular-nums font-bold text-sage-700">{waterPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-cream-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sage-600 transition-all duration-300"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {profileIncomplete && (
        <div className="surface-card-soft rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-bold text-cocoa-900">Lengkapi Profil</p>
            <p className="text-xs text-cocoa-600">Isi nama, usia, dan target air harian.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profil')}
            className="px-4 py-2.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Isi Sekarang
          </button>
        </div>
      )}
    </div>
  );
};
