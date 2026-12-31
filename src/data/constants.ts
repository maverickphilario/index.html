import type { BristolInfo, FoodOption, PoopFinishId, UserProfile } from '../types/tracker';

export const STORAGE_KEYS = {
  records: 'catatan_bab_records_v2',
  checkins: 'catatan_bab_checkins_v2',
  profile: 'catatan_bab_profile_v2',
  seeded: 'catatan_bab_seeded_v2',
  clearedV3: 'catatan_bab_cleared_v3',
  gameBest: 'catatan_bab_game_best_v2',
  runnerBest: 'catatan_bab_runner_best_v1',
  runnerHistory: 'catatan_bab_runner_history_v1',
  runnerCoins: 'catatan_bab_runner_coins_v1',
  runnerOwnedOutfits: 'catatan_bab_runner_outfits_v1',
  runnerEquippedOutfit: 'catatan_bab_runner_outfit_v1',
  runnerUpgrades: 'catatan_bab_runner_upgrades_v1',
  dinoBest: 'catatan_bab_dino_best_v1',
  dinoHistory: 'catatan_bab_dino_history_v1',
  climbBest: 'catatan_bab_climb_best_v1',
  climbHistory: 'catatan_bab_climb_history_v1',
  askHistory: 'catatan_bab_ask_history_v1',
  finishId: 'catatan_bab_finish_v1',
  boopCount: 'catatan_bab_boop_count_v2',
  muted: 'catatan_bab_muted_v2',
  syncKey: 'catatan_bab_sync_key_v1',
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
