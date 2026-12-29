import type { BabRecord, BristolInfo, FoodOption, LifestyleCheckin, PoopFinishId, UserProfile } from '../types/tracker';

export const STORAGE_KEYS = {
  records: 'catatan_bab_records_v2',
  checkins: 'catatan_bab_checkins_v2',
  profile: 'catatan_bab_profile_v2',
  seeded: 'catatan_bab_seeded_v2',
  clearedV3: 'catatan_bab_cleared_v3',
  gameBest: 'catatan_bab_game_best_v2',
  boopCount: 'catatan_bab_boop_count_v2',
  muted: 'catatan_bab_muted_v2',
} as const;

export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const DAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const BRISTOL_SCALE: BristolInfo[] = [
  {
    value: 1,
    title: 'Tipe 1 — Gumpalan Keras',
    shortTitle: 'Gumpalan Keras',
    desc: 'Kecil terpisah seperti kacang, sulit keluar.',
    category: 'Sembelit',
    color: '#B45309',
    textColorClass: 'text-amber-800',
    surfaceClass: 'bg-amber-50 border-amber-200',
  },
  {
    value: 2,
    title: 'Tipe 2 — Sosis Menggumpal',
    shortTitle: 'Sosis Gumpal',
    desc: 'Berbentuk sosis tetapi keras & bergerigi.',
    category: 'Sembelit',
    color: '#D97706',
    textColorClass: 'text-amber-800',
    surfaceClass: 'bg-amber-50 border-amber-200',
  },
  {
    value: 3,
    title: 'Tipe 3 — Sosis Retak',
    shortTitle: 'Sosis Retak',
    desc: 'Normal, memiliki retakan halus di permukaan.',
    category: 'Normal',
    color: '#6A936D',
    textColorClass: 'text-sage-700',
    surfaceClass: 'bg-sage-50 border-sage-200',
  },
  {
    value: 4,
    title: 'Tipe 4 — Sosis Mulus',
    shortTitle: 'Sosis Mulus',
    desc: 'Ideal, sangat halus dan lembut keluar.',
    category: 'Ideal',
    color: '#476B4A',
    textColorClass: 'text-emerald-800',
    surfaceClass: 'bg-emerald-50 border-emerald-200',
  },
  {
    value: 5,
    title: 'Tipe 5 — Potongan Lembut',
    shortTitle: 'Potongan Lembut',
    desc: 'Lunak bertepi jelas, kurang serat ringan.',
    category: 'Agak Lunak',
    color: '#4E7F9C',
    textColorClass: 'text-sky-800',
    surfaceClass: 'bg-sky-50 border-sky-200',
  },
  {
    value: 6,
    title: 'Tipe 6 — Lembek / Bubur',
    shortTitle: 'Lembek / Bubur',
    desc: 'Potongan lembek bertepi kasar (diare ringan).',
    category: 'Diare',
    color: '#C25959',
    textColorClass: 'text-rose-800',
    surfaceClass: 'bg-rose-50 border-rose-200',
  },
  {
    value: 7,
    title: 'Tipe 7 — Cair Sepenuhnya',
    shortTitle: 'Cair',
    desc: 'Tidak ada padatan sama sekali (diare).',
    category: 'Diare',
    color: '#9F2F3C',
    textColorClass: 'text-rose-800',
    surfaceClass: 'bg-rose-50 border-rose-200',
  },
];

export const COLOR_OPTIONS = [
  'Cokelat Normal',
  'Cokelat Muda',
  'Cokelat Tua',
  'Kehijauan',
  'Hitam',
  'Kemerahan',
  'Pucat',
];

export const FOOD_OPTIONS: FoodOption[] = [
  { id: 'Nasi goreng', label: 'Nasi goreng', heavy: true },
  { id: 'Mie pangsit medan', label: 'Mie pangsit medan' },
  { id: 'Kwetiau goreng', label: 'Kwetiau goreng', heavy: true },
  { id: 'Salad', label: 'Salad', fiberRich: true },
  { id: 'Ayam goreng', label: 'Ayam goreng', heavy: true },
  { id: 'Junk food', label: 'Junk food', heavy: true },
  { id: 'Nasi padang', label: 'Nasi padang', heavy: true },
  { id: 'Babi panggang karo', label: 'Babi panggang karo', heavy: true },
  { id: 'Kidu-kidu', label: 'Kidu-kidu', heavy: true },
  { id: 'Saksang', label: 'Saksang', heavy: true },
  { id: 'Nasi putih', label: 'Nasi putih' },
  { id: 'Nasi merah', label: 'Nasi merah', fiberRich: true },
  { id: 'Indomie', label: 'Indomie', heavy: true },
  { id: 'Buah & sayur', label: 'Buah & sayur', fiberRich: true },
];

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  age: '',
  gender: '',
  waterGoalLiters: 2.0,
};

export interface PoopFinishSpec {
  id: PoopFinishId;
  label: string;
  swatch: string;
  color: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  accentColor: number;
}

export const POOP_FINISHES: PoopFinishSpec[] = [
  {
    id: 'cocoa',
    label: 'Cokelat',
    swatch: '#8B5E3C',
    color: 0x8b5e3c,
    roughness: 0.44,
    metalness: 0.04,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    accentColor: 0x6f472b,
  },
  {
    id: 'matcha',
    label: 'Matcha',
    swatch: '#5B845E',
    color: 0x5b845e,
    roughness: 0.38,
    metalness: 0.05,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
    accentColor: 0x426645,
  },
  {
    id: 'caramel',
    label: 'Karamel',
    swatch: '#C58F5B',
    color: 0xc58f5b,
    roughness: 0.34,
    metalness: 0.06,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    accentColor: 0x9b6b3e,
  },
  {
    id: 'gold',
    label: 'Emas',
    swatch: '#C99E46',
    color: 0xd4a94f,
    roughness: 0.22,
    metalness: 0.88,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    accentColor: 0x9c7628,
  },
];

function makeRelativeDate(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(hour).padStart(2, '0');
  const min = String(minute).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
}

export function createSeedRecords(): BabRecord[] {
  return [
    {
      id: 'seed_bab_1',
      dateTime: makeRelativeDate(0, 7, 25),
      timeStart: '07:25',
      timeEnd: '07:32',
      type: 4,
      color: 'Cokelat Normal',
      note: 'Terasa lancar dan lega setelah minum air hangat pagi hari.',
      createdAt: makeRelativeDate(0, 7, 32),
    },
    {
      id: 'seed_bab_2',
      dateTime: makeRelativeDate(1, 8, 10),
      timeStart: '08:10',
      timeEnd: '08:19',
      type: 3,
      color: 'Cokelat Normal',
      note: 'Kemarin sempat makan salad dan buah pepaya sore.',
      createdAt: makeRelativeDate(1, 8, 19),
    },
    {
      id: 'seed_bab_3',
      dateTime: makeRelativeDate(2, 19, 40),
      timeStart: '19:40',
      timeEnd: '19:52',
      type: 5,
      color: 'Cokelat Muda',
      note: 'Agak lembek setelah makan siang nasi padang pedas.',
      createdAt: makeRelativeDate(2, 19, 52),
    },
    {
      id: 'seed_bab_4',
      dateTime: makeRelativeDate(4, 7, 50),
      timeStart: '07:50',
      timeEnd: '07:58',
      type: 4,
      color: 'Cokelat Normal',
      note: 'Cukup lancar, tidur semalam teratur.',
      createdAt: makeRelativeDate(4, 7, 58),
    },
    {
      id: 'seed_bab_5',
      dateTime: makeRelativeDate(6, 9, 15),
      timeStart: '09:15',
      timeEnd: '09:30',
      type: 2,
      color: 'Cokelat Tua',
      note: 'Agak keras saat mengejan, kemarin kurang minum air putih.',
      createdAt: makeRelativeDate(6, 9, 30),
    },
    {
      id: 'seed_bab_6',
      dateTime: makeRelativeDate(9, 7, 40),
      timeStart: '07:40',
      timeEnd: '07:47',
      type: 4,
      color: 'Cokelat Normal',
      note: 'Nyaman setelah sarapan nasi merah dan sayur hijau.',
      createdAt: makeRelativeDate(9, 7, 47),
    },
  ];
}

export function createSeedCheckins(): LifestyleCheckin[] {
  return [
    {
      id: 'seed_chk_1',
      foods: ['Salad', 'Nasi merah', 'Buah & sayur'],
      waterLiters: 2.25,
      waterDisplay: '2,25 L',
      exercise: 'Ya',
      discomfort: 'Tidak ada',
      score: 96,
      label: 'Sangat Baik!',
      summary: 'Oh, kamu terakhir poop Tipe 4 (baru saja). Hari ini kamu minum 2,25 L air, makan: Salad, Nasi merah, Buah & sayur, aktivitas fisik: Ya, keluhan perut: Tidak ada.',
      actions: [
        'Mantap! Asupan airmu (2,25 L) sudah mencukupi target harian.',
        'Kombinasi makananmu hari ini sudah mendukung pencernaan yang lancar, pertahankan ya!',
        'Jadwalkan waktu ke toilet dengan santai saat tubuh memberi sinyal dan jangan ditahan.',
      ],
      createdAt: makeRelativeDate(0, 12, 15),
    },
    {
      id: 'seed_chk_2',
      foods: ['Mie pangsit medan', 'Ayam goreng'],
      waterLiters: 1.5,
      waterDisplay: '1,5 L',
      exercise: 'Sedikit',
      discomfort: 'Kembung',
      score: 60,
      label: 'Perlu Ditingkatkan',
      summary: 'Oh, kamu terakhir poop Tipe 3 (1 hari lalu). Hari ini kamu minum 1,5 L air, makan: Mie pangsit medan, Ayam goreng, aktivitas fisik: Sedikit, keluhan perut: Kembung.',
      actions: [
        'Tambah minum sekitar 0,5 L air putih lagi agar mencapai target minimal 2 L hari ini.',
        'Tambahkan salad, buah/sayur segar, atau nasi merah agar asupan serat pencernaanmu lebih seimbang.',
        'Karena ada keluhan "Kembung", coba istirahat cukup dan minum air hangat. Jika berlanjut, ceritakan ke orang tua/wali atau dokter.',
      ],
      createdAt: makeRelativeDate(1, 20, 10),
    },
  ];
}
