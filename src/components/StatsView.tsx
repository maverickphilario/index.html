import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { BRISTOL_SCALE, MONTH_NAMES } from '../data/constants';
import type { HeatmapDay, SmartFeedback, TrackerStats } from '../types/tracker';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend
);

interface StatsViewProps {
  stats: TrackerStats;
  feedback: SmartFeedback;
  heatmapDays: HeatmapDay[];
}

export const StatsView: React.FC<StatsViewProps> = ({ stats, feedback, heatmapDays }) => {
  const monthlyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bristolCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const monthlyChartRef = useRef<Chart | null>(null);
  const bristolChartRef = useRef<Chart | null>(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthLabel = `${MONTH_NAMES[now.getMonth()]} ${currentYear}`;

  useEffect(() => {
    const monthlyEl = monthlyCanvasRef.current;
    if (monthlyEl) {
      if (monthlyChartRef.current) monthlyChartRef.current.destroy();
      monthlyChartRef.current = new Chart(monthlyEl, {
        type: 'bar',
        data: {
          labels: MONTH_NAMES,
          datasets: [
            {
              label: 'Jumlah BAB',
              data: stats.monthlyCounts,
              backgroundColor: MONTH_NAMES.map((_, idx) =>
                idx === now.getMonth() ? '#5B845E' : '#A67B5B'
              ),
              borderRadius: 10,
              borderSkipped: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#432815',
              padding: 10,
              cornerRadius: 10,
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: '#724A2D', font: { size: 11, weight: 'bold' } },
            },
            y: {
              beginAtZero: true,
              grid: { color: '#EFE3CE' },
              ticks: { stepSize: 1, color: '#724A2D', font: { size: 11 } },
            },
          },
        },
      });
    }

    const bristolEl = bristolCanvasRef.current;
    if (bristolEl) {
      if (bristolChartRef.current) bristolChartRef.current.destroy();
      bristolChartRef.current = new Chart(bristolEl, {
        type: 'doughnut',
        data: {
          labels: BRISTOL_SCALE.map((b) => `Tipe ${b.value}`),
          datasets: [
            {
              data: stats.bristolCounts,
              backgroundColor: BRISTOL_SCALE.map((b) => b.color),
              borderWidth: 2,
              borderColor: '#FFFDF9',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 11,
                boxHeight: 11,
                padding: 14,
                color: '#5A3820',
                font: { size: 11, weight: 'bold' },
              },
            },
            tooltip: {
              backgroundColor: '#432815',
              padding: 10,
              cornerRadius: 10,
            },
          },
        },
      });
    }

    return () => {
      monthlyChartRef.current?.destroy();
      bristolChartRef.current?.destroy();
      monthlyChartRef.current = null;
      bristolChartRef.current = null;
    };
  }, [stats.monthlyCounts, stats.bristolCounts]);

  const hasBristolData = stats.bristolCounts.some((c) => c > 0);

  return (
    <section aria-label="Statistik Pencernaan" className="space-y-6 animate-panel-enter">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cocoa-900">
          Statistik Pencernaan
        </h1>
        <p className="text-sm text-cocoa-600 mt-1">
          Ringkasan ritme {currentMonthLabel}, distribusi skala Bristol, dan kalender 28 hari.
        </p>
      </div>

      {/* Insight Banner */}
      <div className="surface-card-sage rounded-3xl p-6 space-y-2">
        <h2 className="text-base font-extrabold text-cocoa-900">Insight & Feedback Pintar</h2>
        <p className="text-sm text-cocoa-800 leading-relaxed">{feedback.text}</p>
        {feedback.note && (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
            {feedback.note}
          </p>
        )}
      </div>

      {/* Summary 3 KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs font-semibold text-cocoa-500">Total {currentMonthLabel}</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-cocoa-900 mt-1.5">
            {stats.countMonth} kali
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs font-semibold text-cocoa-500">Rata-rata per Minggu</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-cocoa-900 mt-1.5">
            {stats.avgMonthPerWeek} kali
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs font-semibold text-cocoa-500">Tipe Paling Sering</p>
          <p className="text-xl font-extrabold text-sage-700 mt-2">{stats.topTypeText}</p>
        </div>
      </div>

      {/* Charts 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 surface-card rounded-3xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-extrabold text-cocoa-900">
              Frekuensi Bulanan ({currentYear})
            </h2>
            <p className="text-xs text-cocoa-500">Total catatan BAB dari Januari hingga Desember</p>
          </div>
          <div className="relative flex-1 min-h-[260px]">
            <canvas ref={monthlyCanvasRef} data-testid="monthly-chart" />
          </div>
        </div>

        <div className="lg:col-span-5 surface-card rounded-3xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-extrabold text-cocoa-900">Distribusi Tipe Bristol</h2>
            <p className="text-xs text-cocoa-500">Perbandingan tekstur selama tahun {currentYear}</p>
          </div>
          <div className="relative flex-1 min-h-[280px] flex items-center justify-center">
            {hasBristolData ? (
              <canvas ref={bristolCanvasRef} data-testid="bristol-chart" />
            ) : (
              <p className="text-sm text-cocoa-500 text-center">
                Belum ada data tahun ini untuk menampilkan distribusi Bristol.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 28-Day Rhythm Calendar Heatmap */}
      <div className="surface-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-cocoa-900">Kalender Ritme 28 Hari</h2>
            <p className="text-xs text-cocoa-500">
              Hijau menandakan Tipe 3–4 (Normal–Ideal), kuning cenderung keras, cokelat agak lunak/cair.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {heatmapDays.map((day) => {
            const tileClass =
              day.count === 0
                ? 'bg-cream-100 text-cocoa-400'
                : day.avgType !== null && day.avgType >= 3 && day.avgType <= 4.5
                  ? 'bg-sage-600 text-white'
                  : day.avgType !== null && day.avgType <= 2.5
                    ? 'bg-amber-600 text-white'
                    : 'bg-cocoa-500 text-white';
            return (
              <div
                key={day.dateKey}
                title={`${day.dayLabel} ${day.dayNumber}: ${day.count} catatan`}
                className={`rounded-xl p-2 flex flex-col items-center justify-center gap-0.5 min-h-[54px] ${tileClass} ${
                  day.isToday ? 'ring-2 ring-cocoa-900 ring-offset-2 ring-offset-[#FFFDF9]' : ''
                }`}
              >
                <span className="text-[10px] opacity-80">{day.dayLabel}</span>
                <span className="text-sm font-extrabold font-mono tabular-nums leading-none">
                  {day.dayNumber}
                </span>
                <span className="text-[10px] font-mono tabular-nums opacity-90">
                  {day.count > 0 ? `${day.count}×` : '·'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
