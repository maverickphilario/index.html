export type TabId = 'beranda' | 'riwayat' | 'analisis' | 'statistik' | 'profil' | 'poop3d';

export type HistoryFilter = 'all' | 'month' | 'year';

export type BristolCategory = 'Sembelit' | 'Normal' | 'Ideal' | 'Agak Lunak' | 'Diare';

export interface BristolInfo {
  value: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  title: string;
  shortTitle: string;
  desc: string;
  category: BristolCategory;
  color: string;
  textColorClass: string;
  surfaceClass: string;
}

export interface BabRecord {
  id: string;
  dateTime: string; // YYYY-MM-DDTHH:mm
  timeStart: string; // HH:mm
  timeEnd: string; // HH:mm
  type: number; // 1-7
  color: string;
  note: string;
  createdAt: string;
  updatedAt?: string;
}

export type ExerciseLevel = 'Ya' | 'Sedikit' | 'Belum';

export type DiscomfortType = 'Tidak ada' | 'Kembung' | 'Mulas' | 'Keras saat mengejan';

export interface LifestyleCheckin {
  id: string;
  foods: string[];
  waterLiters: number;
  waterDisplay: string;
  exercise: ExerciseLevel;
  discomfort: DiscomfortType;
  score: number;
  label: string;
  summary: string;
  actions: string[];
  createdAt: string;
}

export interface UserProfile {
  name: string;
  age: string | number;
  gender: '' | 'Laki-laki' | 'Perempuan';
  waterGoalLiters: number;
  updatedAt?: string;
}

export interface FoodOption {
  id: string;
  label: string;
  fiberRich?: boolean;
  heavy?: boolean;
}

export interface NoteTag {
  label: string;
  tone: 'positive' | 'warning' | 'alert' | 'info' | 'neutral';
}

export interface NoteAnalysis {
  hasNote: boolean;
  tags: NoteTag[];
  tip: string;
}

export interface CheckinAnalysisResult {
  score: number;
  label: string;
  summary: string;
  actions: string[];
}

export interface TrackerStats {
  countToday: number;
  countWeek: number;
  countMonth: number;
  countYear: number;
  avgMonthPerWeek: string;
  avgYearPerMonth: string;
  topTypeText: string;
  topTypeValue: number | null;
  monthlyCounts: number[];
  bristolCounts: number[];
  avgBristolScore: number | null;
}

export interface SmartFeedback {
  text: string;
  note: string;
  tone: 'ideal' | 'warning' | 'alert' | 'neutral';
}

export interface ReminderState {
  status: 'empty' | 'overdue' | 'healthy';
  badge: string;
  title: string;
  desc: string;
  daysSinceLast: number | null;
}

export interface HeatmapDay {
  dateKey: string;
  dayLabel: string;
  dayNumber: number;
  count: number;
  avgType: number | null;
  isToday: boolean;
}

export interface WeeklyHealthPoint {
  label: string;
  rangeLabel: string;
  startKey: string;
  endKey: string;
  count: number;
  idealCount: number;
  hardCount: number;
  diarrheaCount: number;
  avgBristol: number | null;
  avgWater: number | null;
  redFlagCount: number;
  statusLabel: string;
  noteSummary: string;
}

export interface MedicalRedFlagItem {
  level: 'tinggi' | 'sedang' | 'rendah';
  title: string;
  detail: string;
}

export interface MedicalAnalyticsSummary {
  totalRecords: number;
  totalCheckins: number;
  count7Days: number;
  count30Days: number;
  countYear: number;
  avgWeekly30Days: number;
  avgBristolAll: number | null;
  avgDurationMinutes: number | null;
  constipationCount: number;
  constipationPct: number;
  idealCount: number;
  idealPct: number;
  softCount: number;
  softPct: number;
  diarrheaCount: number;
  diarrheaPct: number;
  avgWaterLiters: number | null;
  waterGoalLiters: number;
  overallStatusLabel: string;
  frequencyEvaluation: string;
  bristolEvaluation: string;
  hydrationEvaluation: string;
  redFlags: MedicalRedFlagItem[];
  recommendations: string[];
  weeklyTrend: WeeklyHealthPoint[];
  disclaimer: string;
  references: string[];
}

export type GameMood = 'happy' | 'surprised' | 'wink' | 'dizzy';

export type PoopFinishId = 'cocoa' | 'matcha' | 'caramel' | 'gold';

export type SceneMode = 'interact' | 'game' | 'runner' | 'dino' | 'climb';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

