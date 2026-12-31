import React, { useState } from 'react';
import { Check, Coins, Flame, Heart, Magnet, Shield, Shirt, Sparkles, X, Zap } from 'lucide-react';
import {
  RUNNER_OUTFITS,
  RUNNER_UPGRADES,
  getUpgradeCost,
  type RunnerOutfitId,
  type RunnerShopState,
  type RunnerUpgradeId,
} from '../game/runnerShop';

interface LariSehatShopModalProps {
  shop: RunnerShopState;
  onSelectOutfit: (id: RunnerOutfitId) => void;
  onBuyUpgrade: (id: RunnerUpgradeId) => void;
  onClose: () => void;
}

const UPGRADE_ICONS: Record<RunnerUpgradeId, React.ReactNode> = {
  magnet: <Magnet className="w-4 h-4 text-cyan-700" />,
  coinBoost: <Coins className="w-4 h-4 text-amber-600" />,
  shield: <Shield className="w-4 h-4 text-emerald-700" />,
  turbo: <Flame className="w-4 h-4 text-orange-600" />,
  extraHeart: <Heart className="w-4 h-4 text-rose-600" />,
};

export const LariSehatShopModal: React.FC<LariSehatShopModalProps> = ({
  shop,
  onSelectOutfit,
  onBuyUpgrade,
  onClose,
}) => {
  const [tab, setTab] = useState<'outfits' | 'upgrades'>('outfits');

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#1A2633]/65 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Toko Lari Sehat"
    >
      <div className="w-full max-w-md max-h-[92%] flex flex-col rounded-3xl bg-[#FFFDF9] border border-[#DEC7A3] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 bg-cream-50 border-b border-[#EADBC2] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-amber-700" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-cocoa-900 leading-tight">
                Toko Lari Sehat
              </h3>
              <p className="text-[11px] text-cocoa-600">Pakai koinmu untuk kostum & kemampuan</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="px-2.5 py-1 rounded-xl bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold font-mono tabular-nums inline-flex items-center gap-1"
              data-testid="shop-coin-balance"
            >
              <Coins className="w-3.5 h-3.5" />
              {shop.coins}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup toko"
              className="w-8 h-8 rounded-xl bg-cream-100 hover:bg-cream-200 text-cocoa-700 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-4 pt-3 pb-2 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-cream-100 border border-[#EADBC2]">
            <button
              type="button"
              onClick={() => setTab('outfits')}
              data-testid="shop-tab-outfits"
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'outfits'
                  ? 'bg-[#FFFDF9] text-cocoa-900 shadow-sm border border-[#DEC7A3]'
                  : 'text-cocoa-600 hover:text-cocoa-900'
              }`}
            >
              <Shirt className="w-3.5 h-3.5" />
              Kostum
            </button>
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              data-testid="shop-tab-upgrades"
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'upgrades'
                  ? 'bg-[#FFFDF9] text-cocoa-900 shadow-sm border border-[#DEC7A3]'
                  : 'text-cocoa-600 hover:text-cocoa-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Kemampuan
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
          {tab === 'outfits' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {RUNNER_OUTFITS.map((outfit) => {
                const owned = shop.ownedOutfits.includes(outfit.id);
                const equipped = shop.equippedOutfit === outfit.id;
                const affordable = shop.coins >= outfit.cost;
                return (
                  <div
                    key={outfit.id}
                    className={`rounded-2xl border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                      equipped
                        ? 'bg-sage-50 border-sage-400'
                        : 'bg-[#FFFDF9] border-[#E7D6BC]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className="w-9 h-9 rounded-xl shrink-0 border border-black/10 flex items-center justify-center shadow-inner"
                        style={{ backgroundColor: outfit.swatch }}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/60"
                          style={{ backgroundColor: outfit.accent }}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-cocoa-900 leading-tight">
                          {outfit.name}
                        </p>
                        <p className="text-[11px] text-cocoa-600 leading-snug mt-0.5">
                          {outfit.desc}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-outfit-id={outfit.id}
                      onClick={() => onSelectOutfit(outfit.id)}
                      disabled={!owned && !affordable}
                      className={`w-full py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors ${
                        equipped
                          ? 'bg-sage-600 text-white cursor-default'
                          : owned
                            ? 'bg-cream-100 hover:bg-cream-200 text-cocoa-800 cursor-pointer'
                            : affordable
                              ? 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer'
                              : 'bg-cream-100 text-cocoa-400 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Dipakai
                        </>
                      ) : owned ? (
                        'Pakai'
                      ) : (
                        <>
                          <Coins className="w-3 h-3" />
                          Beli {outfit.cost}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {RUNNER_UPGRADES.map((up) => {
                const lv = shop.upgrades[up.id] || 0;
                const maxed = lv >= up.maxLevel;
                const cost = getUpgradeCost(up, lv);
                const affordable = !maxed && shop.coins >= cost;
                return (
                  <div
                    key={up.id}
                    className="rounded-2xl border border-[#E7D6BC] bg-[#FFFDF9] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-cream-100 border border-[#E7D6BC] flex items-center justify-center shrink-0">
                        {UPGRADE_ICONS[up.id]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-extrabold text-cocoa-900">{up.name}</p>
                          <span className="text-[10px] font-mono font-bold text-sage-700 bg-sage-100 px-1.5 py-0.5 rounded-md">
                            {up.formatEffect(lv)}
                          </span>
                        </div>
                        <p className="text-[11px] text-cocoa-600 leading-snug mt-0.5">{up.desc}</p>
                        <div className="flex items-center gap-1 mt-1.5">
                          {Array.from({ length: up.maxLevel }).map((_, i) => (
                            <span
                              key={i}
                              className={`h-1.5 w-4 rounded-full ${
                                i < lv ? 'bg-sage-600' : 'bg-cream-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-upgrade-id={up.id}
                      onClick={() => onBuyUpgrade(up.id)}
                      disabled={maxed || !affordable}
                      className={`shrink-0 py-2 px-3 rounded-xl text-[11px] font-extrabold font-mono tabular-nums inline-flex items-center gap-1 transition-colors ${
                        maxed
                          ? 'bg-sage-100 text-sage-700 cursor-default'
                          : affordable
                            ? 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer'
                            : 'bg-cream-100 text-cocoa-400 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? (
                        'Maks'
                      ) : (
                        <>
                          <Coins className="w-3 h-3" />
                          {cost}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
