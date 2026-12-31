import { STORAGE_KEYS } from '../data/constants';
import { loadLocal, saveLocal } from '../utils/storage';

export type RunnerOutfitId =
  | 'default'
  | 'cap'
  | 'sunglasses'
  | 'scarf'
  | 'headphones'
  | 'cape'
  | 'crown'
  | 'jetpack';

export type RunnerUpgradeId = 'magnet' | 'shield' | 'coinBoost' | 'extraHeart' | 'turbo';

export interface RunnerOutfitSpec {
  id: RunnerOutfitId;
  name: string;
  desc: string;
  cost: number;
  swatch: string;
  accent: string;
}

export interface RunnerUpgradeSpec {
  id: RunnerUpgradeId;
  name: string;
  desc: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  formatEffect: (level: number) => string;
}

export interface RunnerShopState {
  coins: number;
  ownedOutfits: RunnerOutfitId[];
  equippedOutfit: RunnerOutfitId;
  upgrades: Record<RunnerUpgradeId, number>;
}

export interface RunnerEffectiveStats {
  maxLives: number;
  startWithShield: boolean;
  magnetDuration: number;
  magnetPullRange: number;
  coinMultiplier: number;
  bonusCoinChance: number;
  turboDuration: number;
  invulnDuration: number;
}

export const RUNNER_OUTFITS: RunnerOutfitSpec[] = [
  {
    id: 'default',
    name: 'Polos Klasik',
    desc: 'Tampilan asli maskot kesayanganmu.',
    cost: 0,
    swatch: '#8B5E3C',
    accent: '#EFE5D5',
  },
  {
    id: 'cap',
    name: 'Topi Pelari',
    desc: 'Topi sporty krem & sage siap jogging.',
    cost: 40,
    swatch: '#5B845E',
    accent: '#F5EAD6',
  },
  {
    id: 'sunglasses',
    name: 'Kacamata Keren',
    desc: 'Lensa hitam mengilap anti silau matahari.',
    cost: 60,
    swatch: '#232833',
    accent: '#54B7E8',
  },
  {
    id: 'scarf',
    name: 'Syal Merah',
    desc: 'Syal rajut hangat yang berkibar saat berlari.',
    cost: 80,
    swatch: '#D4483B',
    accent: '#F9D89C',
  },
  {
    id: 'headphones',
    name: 'Headphone Neon',
    desc: 'Beats musik sepanjang kota dan bawah tanah.',
    cost: 120,
    swatch: '#2B3E54',
    accent: '#38BDF8',
  },
  {
    id: 'cape',
    name: 'Jubah Pahlawan',
    desc: 'Jubah merah-emas gagah terlihat jelas dari belakang.',
    cost: 180,
    swatch: '#B9333E',
    accent: '#F2C14E',
  },
  {
    id: 'crown',
    name: 'Mahkota Emas',
    desc: 'Mahkota berkilau berhiaskan permata zamrud.',
    cost: 260,
    swatch: '#E5B23E',
    accent: '#34D399',
  },
  {
    id: 'jetpack',
    name: 'Jetpack Turbo',
    desc: 'Tabung roket ganda bercahaya biru menyala.',
    cost: 360,
    swatch: '#E2E8F0',
    accent: '#38BDF8',
  },
];

export const RUNNER_UPGRADES: RunnerUpgradeSpec[] = [
  {
    id: 'magnet',
    name: 'Magnet Pro',
    desc: 'Perpanjang durasi & jangkauan tarikan koin.',
    maxLevel: 5,
    baseCost: 50,
    costStep: 55,
    formatEffect: (lv) => `${(7.5 + lv * 2.2).toFixed(1)} dtk`,
  },
  {
    id: 'coinBoost',
    name: 'Pengganda Koin',
    desc: 'Peluang lebih besar mendapat koin bernilai ganda.',
    maxLevel: 5,
    baseCost: 65,
    costStep: 70,
    formatEffect: (lv) => (lv === 0 ? '1.0x' : `${(1 + lv * 0.25).toFixed(2)}x`),
  },
  {
    id: 'shield',
    name: 'Perisai Yogurt+',
    desc: 'Mulai lari dengan perisai & durasi kebal lebih lama.',
    maxLevel: 3,
    baseCost: 90,
    costStep: 95,
    formatEffect: (lv) => (lv === 0 ? 'Tanpa Awal' : `Awal + ${(1.35 + lv * 0.25).toFixed(2)} dtk`),
  },
  {
    id: 'turbo',
    name: 'Roket Turbo+',
    desc: 'Durasi mode ngebut kebal rintangan lebih panjang.',
    maxLevel: 4,
    baseCost: 80,
    costStep: 85,
    formatEffect: (lv) => `${(4.5 + lv * 1.1).toFixed(1)} dtk`,
  },
  {
    id: 'extraHeart',
    name: 'Nyawa Ekstra',
    desc: 'Tambahkan hati ekstra untuk bertahan lebih jauh.',
    maxLevel: 2,
    baseCost: 150,
    costStep: 180,
    formatEffect: (lv) => `${3 + lv} hati`,
  },
];

export const DEFAULT_UPGRADES: Record<RunnerUpgradeId, number> = {
  magnet: 0,
  shield: 0,
  coinBoost: 0,
  extraHeart: 0,
  turbo: 0,
};

export function createDefaultShopState(): RunnerShopState {
  return {
    coins: 0,
    ownedOutfits: ['default'],
    equippedOutfit: 'default',
    upgrades: { ...DEFAULT_UPGRADES },
  };
}

export function getUpgradeCost(spec: RunnerUpgradeSpec, currentLevel: number): number {
  if (currentLevel >= spec.maxLevel) return 0;
  return spec.baseCost + currentLevel * spec.costStep;
}

export function computeEffectiveStats(upgrades: Record<RunnerUpgradeId, number>): RunnerEffectiveStats {
  const magnetLv = Math.max(0, Math.min(5, upgrades.magnet || 0));
  const coinLv = Math.max(0, Math.min(5, upgrades.coinBoost || 0));
  const shieldLv = Math.max(0, Math.min(3, upgrades.shield || 0));
  const turboLv = Math.max(0, Math.min(4, upgrades.turbo || 0));
  const heartLv = Math.max(0, Math.min(2, upgrades.extraHeart || 0));

  return {
    maxLives: 3 + heartLv,
    startWithShield: shieldLv >= 1,
    magnetDuration: 7.5 + magnetLv * 2.2,
    magnetPullRange: 19 + magnetLv * 3.5,
    coinMultiplier: 1 + coinLv * 0.25,
    bonusCoinChance: coinLv * 0.12,
    turboDuration: 4.5 + turboLv * 1.1,
    invulnDuration: 1.35 + shieldLv * 0.25,
  };
}

export function buyOrEquipOutfit(
  state: RunnerShopState,
  outfitId: RunnerOutfitId
): { nextState: RunnerShopState; status: 'equipped' | 'bought' | 'insufficient' | 'not_found' } {
  const spec = RUNNER_OUTFITS.find((o) => o.id === outfitId);
  if (!spec) return { nextState: state, status: 'not_found' };

  if (state.ownedOutfits.includes(outfitId)) {
    return {
      nextState: { ...state, equippedOutfit: outfitId },
      status: 'equipped',
    };
  }

  if (state.coins < spec.cost) {
    return { nextState: state, status: 'insufficient' };
  }

  return {
    nextState: {
      ...state,
      coins: state.coins - spec.cost,
      ownedOutfits: [...state.ownedOutfits, outfitId],
      equippedOutfit: outfitId,
    },
    status: 'bought',
  };
}

export function buyUpgrade(
  state: RunnerShopState,
  upgradeId: RunnerUpgradeId
): { nextState: RunnerShopState; status: 'upgraded' | 'maxed' | 'insufficient' | 'not_found' } {
  const spec = RUNNER_UPGRADES.find((u) => u.id === upgradeId);
  if (!spec) return { nextState: state, status: 'not_found' };

  const currentLevel = state.upgrades[upgradeId] || 0;
  if (currentLevel >= spec.maxLevel) {
    return { nextState: state, status: 'maxed' };
  }

  const cost = getUpgradeCost(spec, currentLevel);
  if (state.coins < cost) {
    return { nextState: state, status: 'insufficient' };
  }

  return {
    nextState: {
      ...state,
      coins: state.coins - cost,
      upgrades: {
        ...state.upgrades,
        [upgradeId]: currentLevel + 1,
      },
    },
    status: 'upgraded',
  };
}

const VALID_OUTFITS = new Set<string>(RUNNER_OUTFITS.map((o) => o.id));

export function loadRunnerShopState(): RunnerShopState {
  const rawCoins = loadLocal<number>(STORAGE_KEYS.runnerCoins, 0);
  const coins = Number.isFinite(rawCoins) && rawCoins > 0 ? Math.floor(rawCoins) : 0;

  const rawOwned = loadLocal<string[]>(STORAGE_KEYS.runnerOwnedOutfits, ['default']);
  const ownedSet = new Set<RunnerOutfitId>(['default']);
  if (Array.isArray(rawOwned)) {
    for (const id of rawOwned) {
      if (VALID_OUTFITS.has(id)) ownedSet.add(id as RunnerOutfitId);
    }
  }

  const rawEquipped = loadLocal<string>(STORAGE_KEYS.runnerEquippedOutfit, 'default');
  const equippedOutfit: RunnerOutfitId =
    VALID_OUTFITS.has(rawEquipped) && ownedSet.has(rawEquipped as RunnerOutfitId)
      ? (rawEquipped as RunnerOutfitId)
      : 'default';

  const rawUpgrades = loadLocal<Partial<Record<RunnerUpgradeId, number>>>(
    STORAGE_KEYS.runnerUpgrades,
    DEFAULT_UPGRADES
  );
  const upgrades: Record<RunnerUpgradeId, number> = { ...DEFAULT_UPGRADES };
  if (rawUpgrades && typeof rawUpgrades === 'object') {
    for (const spec of RUNNER_UPGRADES) {
      const val = rawUpgrades[spec.id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        upgrades[spec.id] = Math.max(0, Math.min(spec.maxLevel, Math.floor(val)));
      }
    }
  }

  return {
    coins,
    ownedOutfits: Array.from(ownedSet),
    equippedOutfit,
    upgrades,
  };
}

export function saveRunnerShopState(state: RunnerShopState): void {
  saveLocal(STORAGE_KEYS.runnerCoins, Math.max(0, Math.floor(state.coins)));
  saveLocal(STORAGE_KEYS.runnerOwnedOutfits, state.ownedOutfits);
  saveLocal(STORAGE_KEYS.runnerEquippedOutfit, state.equippedOutfit);
  saveLocal(STORAGE_KEYS.runnerUpgrades, state.upgrades);
}
