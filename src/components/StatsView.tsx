import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { BRISTOL_SCALE, MONTH_NAMES } from '../data/constants';
import { buildWeeklyHealthTrend, formatLitersID } from '../utils/digestiveLogic';
import { exportDigestiveReportExcel } from '../utils/excelExport';
import type {
  BabRecord,
  HeatmapDay,
  LifestyleCheckin,
  TrackerStats,
  UserProfile,
} from '../types/tracker';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  Filler,
  CategoryScale,
  LinearScale,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend
);

interface StatsViewProps {
  stats: TrackerStats;
  heatmapDays: HeatmapDay[];
  referenceDate: Date;
  records: BabRecord[];
  checkins: LifestyleCheckin[];
  profile: UserProfile;
  onExportNotice?: (msg: string) => void;
}

export const StatsView: React.FC<StatsViewProps> = ({
  stats,
  heatmapDays,
  referenceDate,
  records,
  checkins,
  profile,
  onExportNotice,
}) => {
  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const monthlyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bristolCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trendChartRef = useRef<Chart | null>(null);
  const monthlyChartRef = useRef<Chart | null>(null);
  const bristolChartRef = useRef<Chart | null>(null);
  const [exporting, setExporting] = useState(false);

  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth();
  const currentMonthLabel = `${MONTH_NAMES[currentMonth]} ${currentYear}`;

  const weeklyTrend = useMemo(
    () => buildWeeklyHealthTrend(records, checkins, 8, referenceDate),
    [records, checkins, referenceDate]
  );
  const hasTrendData = useMemo(
    () => weeklyTrend.some((w) => w.avgBristol !== null),
    [weeklyTrend]
  );
  const latestBristolWeek = useMemo(() => {
    for (let i = weeklyTrend.length - 1; i >= 0; i--) {
      if (weeklyTrend[i].avgBristol !== null) return weeklyTrend[i];
    }
    return null;
  }, [weeklyTrend]);
  const avgWeeklyBristol = useMemo(() => {
    const valid = weeklyTrend.filter((w) => w.avgBristol !== null);
    if (valid.length === 0) return null;
    const mean =
      valid.reduce((sum, w) => sum + (w.avgBristol as number), 0) / valid.length;
    return Number(mean.toFixed(1));
  }, [weeklyTrend]);

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const fileName = await exportDigestiveReportExcel({
        records,
        checkins,
        profile,
        stats,
        referenceDate,
      });
      onExportNotice?.(`Laporan ${fileName} berhasil diunduh.`);
    } catch {
      onExportNotice?.('Gagal membuat file Excel. Silakan coba lagi.');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const trendEl = trendCanvasRef.current;
    if (trendEl && hasTrendData) {
      if (trendChartRef.current) trendChartRef.current.destroy();

      trendChartRef.current = new Chart(trendEl, {
        type: 'line',
        data: {
          labels: weeklyTrend.map((w) => w.label),
          datasets: [
            {
              label: 'Batas Bawah Ideal (Tipe 3)',
              data: weeklyTrend.map(() => 3),
              borderColor: 'rgba(91, 132, 94, 0.35)',
              borderDash: [4, 4],
              borderWidth: 1.2,
              pointRadius: 0,
              pointHoverRadius: 0,
              fill: false,
            },
            {
              label: 'Batas Atas Ideal (Tipe 4)',
              data: weeklyTrend.map(() => 4),
              borderColor: 'rgba(91, 132, 94, 0.35)',
              borderDash: [4, 4],
              borderWidth: 1.2,
              pointRadius: 0,
              pointHoverRadius: 0,
              backgroundColor: 'rgba(91, 132, 94, 0.14)',
              fill: '-1',
            },
            {
              label: 'Rata-rata Skala Bristol',
              data: weeklyTrend.map((w) => w.avgBristol),
              borderColor: '#476B4A',
              backgroundColor: 'transparent',
              borderWidth: 2.6,
              fill: false,
              tension: 0.32,
              spanGaps: true,
              pointRadius: weeklyTrend.map((w) => (w.avgBristol === null ? 0 : 5.5)),
              pointHoverRadius: 7.5,
              pointBorderWidth: 2,
              pointBorderColor: '#FFFDF9',
              pointBackgroundColor: weeklyTrend.map((w) => {
                if (w.redFlagCount > 0 || (w.avgBristol ?? 4) >= 5.5) return '#C25959';
                if ((w.avgBristol ?? 4) <= 2.4) return '#D97706';
                if ((w.avgBristol ?? 4) > 4.4) return '#4E7F9C';
                return '#476B4A';
              }),
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: {
            padding: { top: 10, right: 12, bottom: 2, left: 2 },
          },
          interaction: {
            mode: 'index',
            intersect: false,
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#432815',
              padding: 12,
              cornerRadius: 10,
              filter: (item) => item.datasetIndex === 2,
              callbacks: {
                title: (items) => {
                  const idx = items[0]?.dataIndex ?? 0;
                  return weeklyTrend[idx]?.rangeLabel || '';
                },
                label: (item) => {
                  const pt = weeklyTrend[item.dataIndex];
                  if (!pt || pt.avgBristol === null) return 'Belum ada catatan BAB';
                  return `Rata-rata Bristol: Tipe ${String(pt.avgBristol).replace('.', ',')} (${pt.statusLabel})`;
                },
                afterLabel: (item) => {
                  const pt = weeklyTrend[item.dataIndex];
                  if (!pt || pt.avgBristol === null) return [];
                  const lines = [`Frekuensi BAB: ${pt.count}×`];
                  if (pt.avgWater !== null) {
                    lines.push(`Asupan Air: ${formatLitersID(pt.avgWater)}`);
                  }
                  if (pt.redFlagCount > 0) {
                    lines.push(`Perhatian: ${pt.redFlagCount} sinyal warna/catatan berisiko`);
                  }
                  return lines;
                },
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: '#724A2D', font: { size: 11, weight: 'bold' } },
            },
            y: {
              min: 1,
              max: 7,
              grid: { color: '#EFE3CE' },
              ticks: {
                stepSize: 1,
                color: '#724A2D',
                font: { size: 11 },
                callback: (val) => `Tipe ${val}`,
              },
            },
          },
        },
      });
    }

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
                idx === currentMonth ? '#5B845E' : '#A67B5B'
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
      trendChartRef.current?.destroy();
      monthlyChartRef.current?.destroy();
      bristolChartRef.current?.destroy();
      trendChartRef.current = null;
      monthlyChartRef.current = null;
      bristolChartRef.current = null;
    };
  }, [stats.monthlyCounts, stats.bristolCounts, currentMonth, currentYear, weeklyTrend, hasTrendData]);

  const hasBristolData = stats.bristolCounts.some((c) => c > 0);

  return (
    <section aria-label="Statistik Pencernaan" className="space-y-6 animate-panel-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cocoa-900">
          Statistik Pencernaan
        </h1>
        <button
          type="button"
          onClick={handleExportExcel}
          disabled={exporting}
          data-testid="export-excel-btn"
          className="px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          {exporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileSpreadsheet className="w-4 h-4" strokeWidth={2.2} />
          )}
          <span>{exporting ? 'Menyiapkan Laporan…' : 'Unduh Excel (.xlsx)'}</span>
        </button>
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

      {/* Weekly Bristol Scale Trend Chart */}
      <div className="surface-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-cocoa-900">
              Tren Skala Bristol Mingguan
            </h2>
            <p className="text-xs text-cocoa-500">
              8 minggu terakhir berdasarkan skala medis Bristol (Tipe 1–7); area hijau menandakan rentang Normal–Ideal (Tipe 3–4).
            </p>
          </div>
          {avgWeeklyBristol !== null && latestBristolWeek !== null && (
            <div className="flex items-center gap-4 text-right">
              <div>
                <p className="text-[11px] font-semibold text-cocoa-500">Rata-rata 8 Mgg</p>
                <p className="text-lg font-extrabold font-mono tabular-nums text-cocoa-900 leading-tight">
                  Tipe {String(avgWeeklyBristol).replace('.', ',')}
                </p>
              </div>
              <div className="h-7 w-px bg-cream-200" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-semibold text-cocoa-500">Status Terakhir</p>
                <p
                  className={`text-sm font-extrabold leading-tight ${
                    latestBristolWeek.redFlagCount > 0 || (latestBristolWeek.avgBristol ?? 4) >= 5.5
                      ? 'text-rose-700'
                      : (latestBristolWeek.avgBristol ?? 4) <= 2.4
                        ? 'text-amber-700'
                        : (latestBristolWeek.avgBristol ?? 4) > 4.4
                          ? 'text-sky-700'
                          : 'text-sage-700'
                  }`}
                >
                  {latestBristolWeek.statusLabel}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="relative h-[250px] sm:h-[270px] flex items-center justify-center">
          {hasTrendData ? (
            <canvas ref={trendCanvasRef} data-testid="weekly-trend-chart" />
          ) : (
            <p className="text-sm text-cocoa-500 text-center max-w-md">
              Belum ada data dalam 8 minggu terakhir untuk menampilkan tren skala Bristol mingguan.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[11px] text-cocoa-600 border-t border-cream-200">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#476B4A]" />
            Normal–Ideal (Tipe 3–4)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
            Sembelit (Tipe 1–2)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4E7F9C]" />
            Agak Lunak (Tipe 5)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C25959]" />
            Diare / Sinyal Risiko
          </span>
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

