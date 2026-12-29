import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BarChart3, Box, ClipboardList, Home, Sparkles, User } from 'lucide-react';
import type { TabId } from '../types/tracker';
import { soundSynth } from '../game/soundSynth';

interface DockTabItem {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}

const DOCK_ITEMS: DockTabItem[] = [
  { id: 'beranda', label: 'Beranda', shortLabel: 'Beranda', icon: Home },
  { id: 'riwayat', label: 'Riwayat', shortLabel: 'Riwayat', icon: ClipboardList },
  { id: 'analisis', label: 'Analisis', shortLabel: 'Analisis', icon: Sparkles },
  { id: 'statistik', label: 'Statistik', shortLabel: 'Statistik', icon: BarChart3 },
  { id: 'profil', label: 'Profil', shortLabel: 'Profil', icon: User },
  { id: 'poop3d', label: 'Game 3D', shortLabel: '3D', icon: Box },
];

interface LiquidGlassDockProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
}

interface LensSpring {
  x: number;
  vx: number;
  w: number;
  vw: number;
  scaleX: number;
  vScaleX: number;
  scaleY: number;
  vScaleY: number;
}

/**
 * Solid (opaque, non-transparent) Liquid Glass Bottom Dock.
 * Supports tap/click AND press-and-slide scrubbing with spring magnification physics.
 */
export const LiquidGlassDock: React.FC<LiquidGlassDockProps> = ({ activeTab, onChangeTab }) => {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rafRef = useRef<number>(0);

  const [isPressed, setIsPressed] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number>(() =>
    Math.max(0, DOCK_ITEMS.findIndex((item) => item.id === activeTab))
  );

  const isDraggingRef = useRef(false);
  const targetXRef = useRef(0);
  const targetWRef = useRef(76);
  const targetScaleXRef = useRef(1);
  const targetScaleYRef = useRef(1);
  const lastDragXRef = useRef(0);
  const lastHoverIdxRef = useRef<number>(Math.max(0, DOCK_ITEMS.findIndex((i) => i.id === activeTab)));
  const activeTabRef = useRef<TabId>(activeTab);
  const springRef = useRef<LensSpring>({
    x: 6,
    vx: 0,
    w: 76,
    vw: 0,
    scaleX: 1,
    vScaleX: 0,
    scaleY: 1,
    vScaleY: 0,
  });

  activeTabRef.current = activeTab;

  const measureButton = useCallback((idx: number): { x: number; w: number } | null => {
    const dock = dockRef.current;
    const btn = buttonRefs.current[idx];
    if (!dock || !btn) return null;
    const dockRect = dock.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    return {
      x: btnRect.left - dockRect.left,
      w: btnRect.width,
    };
  }, []);

  const startPhysicsLoop = useCallback(() => {
    if (rafRef.current) return;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      const s = springRef.current;
      // Snappy liquid spring stiffness & damping
      const stiffness = isDraggingRef.current ? 460 : 340;
      const damping = isDraggingRef.current ? 28 : 24;

      const ax = (targetXRef.current - s.x) * stiffness - s.vx * damping;
      s.vx += ax * dt;
      s.x += s.vx * dt;

      const aw = (targetWRef.current - s.w) * 320 - s.vw * 24;
      s.vw += aw * dt;
      s.w += s.vw * dt;

      // Velocity-induced horizontal liquid stretch while sliding
      const velStretch = isDraggingRef.current ? Math.min(0.18, Math.abs(s.vx) * 0.00028) : 0;
      const desiredSX = targetScaleXRef.current + velStretch;
      const desiredSY = targetScaleYRef.current - velStretch * 0.25;

      const aSX = (desiredSX - s.scaleX) * 380 - s.vScaleX * 22;
      s.vScaleX += aSX * dt;
      s.scaleX += s.vScaleX * dt;

      const aSY = (desiredSY - s.scaleY) * 380 - s.vScaleY * 22;
      s.vScaleY += aSY * dt;
      s.scaleY += s.vScaleY * dt;

      const lens = lensRef.current;
      if (lens) {
        const dockH = dockRef.current?.clientHeight || 58;
        const baseLensH = Math.max(42, dockH - 12);
        lens.style.width = `${Math.max(44, s.w)}px`;
        lens.style.height = `${baseLensH}px`;
        lens.style.transform = `translate3d(${s.x}px, -50%, 0) scale(${s.scaleX.toFixed(4)}, ${s.scaleY.toFixed(4)})`;
        const sheenShift = Math.max(15, Math.min(85, 50 + s.vx * 0.06));
        lens.style.setProperty('--sheen-x', `${sheenShift.toFixed(1)}%`);
      }

      const settled =
        !isDraggingRef.current &&
        Math.abs(targetXRef.current - s.x) < 0.25 &&
        Math.abs(s.vx) < 0.8 &&
        Math.abs(targetWRef.current - s.w) < 0.25 &&
        Math.abs(targetScaleXRef.current - s.scaleX) < 0.003 &&
        Math.abs(targetScaleYRef.current - s.scaleY) < 0.003;

      if (settled) {
        s.x = targetXRef.current;
        s.w = targetWRef.current;
        s.scaleX = targetScaleXRef.current;
        s.scaleY = targetScaleYRef.current;
        s.vx = 0;
        s.vw = 0;
        s.vScaleX = 0;
        s.vScaleY = 0;
        if (lens) {
          const dockH = dockRef.current?.clientHeight || 58;
          const baseLensH = Math.max(42, dockH - 12);
          lens.style.width = `${s.w}px`;
          lens.style.height = `${baseLensH}px`;
          lens.style.transform = `translate3d(${s.x}px, -50%, 0) scale(1, 1)`;
        }
        rafRef.current = 0;
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, []);

  const syncToIndex = useCallback(
    (idx: number, instant = false) => {
      const box = measureButton(idx);
      if (!box) return;
      targetXRef.current = box.x;
      targetWRef.current = box.w;
      if (instant) {
        springRef.current.x = box.x;
        springRef.current.w = box.w;
        const lens = lensRef.current;
        if (lens) {
          const dockH = dockRef.current?.clientHeight || 58;
          const baseLensH = Math.max(42, dockH - 12);
          lens.style.width = `${box.w}px`;
          lens.style.height = `${baseLensH}px`;
          lens.style.transform = `translate3d(${box.x}px, -50%, 0) scale(1, 1)`;
        }
      } else {
        startPhysicsLoop();
      }
    },
    [measureButton, startPhysicsLoop]
  );

  // Snap to active tab when it changes externally or on first mount
  useLayoutEffect(() => {
    const idx = Math.max(0, DOCK_ITEMS.findIndex((i) => i.id === activeTab));
    setHoveredIdx(idx);
    lastHoverIdxRef.current = idx;
    syncToIndex(idx, !rafRef.current && springRef.current.x === 6);
  }, [activeTab, syncToIndex]);

  useEffect(() => {
    const onResize = () => {
      const idx = Math.max(0, DOCK_ITEMS.findIndex((i) => i.id === activeTabRef.current));
      syncToIndex(idx, true);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [syncToIndex]);

  const pickIndexFromClientX = (clientX: number): { idx: number; clampedX: number; width: number } => {
    const dock = dockRef.current;
    if (!dock) return { idx: 0, clampedX: 6, width: 72 };
    const rect = dock.getBoundingClientRect();
    const pad = 6;
    const innerX = Math.max(pad, Math.min(rect.width - pad, clientX - rect.left));

    let bestIdx = 0;
    let bestDist = Infinity;
    let bestW = rect.width / DOCK_ITEMS.length;

    buttonRefs.current.forEach((btn, idx) => {
      if (!btn) return;
      const bRect = btn.getBoundingClientRect();
      const center = bRect.left - rect.left + bRect.width / 2;
      const dist = Math.abs(innerX - center);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
        bestW = bRect.width;
      }
    });

    const clampedLeft = Math.max(pad, Math.min(rect.width - pad - bestW, innerX - bestW / 2));
    return { idx: bestIdx, clampedX: clampedLeft, width: bestW };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDraggingRef.current = true;
    setIsPressed(true);
    e.currentTarget.setPointerCapture(e.pointerId);

    const { idx, clampedX, width } = pickIndexFromClientX(e.clientX);
    lastDragXRef.current = e.clientX;
    targetXRef.current = clampedX;
    targetWRef.current = width;
    // Noticeably enlarge the solid liquid lens when pressed / held
    targetScaleXRef.current = 1.16;
    targetScaleYRef.current = 1.32;
    setHoveredIdx(idx);
    if (idx !== lastHoverIdxRef.current) {
      lastHoverIdxRef.current = idx;
      soundSynth.dockTick();
    }
    startPhysicsLoop();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const { idx, clampedX, width } = pickIndexFromClientX(e.clientX);
    targetXRef.current = clampedX;
    targetWRef.current = width;
    targetScaleXRef.current = 1.18;
    targetScaleYRef.current = 1.34;
    lastDragXRef.current = e.clientX;

    if (idx !== lastHoverIdxRef.current) {
      lastHoverIdxRef.current = idx;
      setHoveredIdx(idx);
      soundSynth.dockTick();
    }
    startPhysicsLoop();
  };

  const releasePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsPressed(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const { idx } = pickIndexFromClientX(e.clientX);
    targetScaleXRef.current = 1;
    targetScaleYRef.current = 1;
    setHoveredIdx(idx);
    lastHoverIdxRef.current = idx;
    syncToIndex(idx, false);
    onChangeTab(DOCK_ITEMS[idx].id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const curIdx = DOCK_ITEMS.findIndex((item) => item.id === activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChangeTab(DOCK_ITEMS[(curIdx + 1) % DOCK_ITEMS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChangeTab(DOCK_ITEMS[(curIdx - 1 + DOCK_ITEMS.length) % DOCK_ITEMS.length].id);
    }
  };

  const activeIdx = Math.max(0, DOCK_ITEMS.findIndex((i) => i.id === activeTab));

  return (
    <nav
      className="fixed bottom-3 sm:bottom-4 inset-x-0 z-40 px-2.5 sm:px-6 flex justify-center pointer-events-none"
      aria-label="Navigasi utama bawah"
    >
      <div
        ref={dockRef}
        role="tablist"
        aria-label="Menu Catatan BAB"
        data-testid="liquid-glass-dock"
        data-pressed={isPressed ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
        onKeyDown={handleKeyDown}
        className="solid-liquid-dock pointer-events-auto relative w-full max-w-[660px] rounded-full px-1.5 py-1.5 grid grid-cols-6 items-center gap-0.5 cursor-grab active:cursor-grabbing"
      >
        {/* Solid opaque cocoa liquid lens */}
        <div ref={lensRef} className="solid-liquid-lens" aria-hidden="true">
          <div className="solid-liquid-sheen" />
        </div>

        {DOCK_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const isCurrent = isPressed ? hoveredIdx === idx : activeIdx === idx;
          const distance = Math.abs((isPressed ? hoveredIdx : activeIdx) - idx);
          const scale = isPressed
            ? isCurrent
              ? 1.24
              : distance === 1
                ? 1.05
                : 0.96
            : isCurrent
              ? 1.05
              : 1;
          const liftY = isPressed ? (isCurrent ? -3 : distance === 1 ? -1 : 0) : isCurrent ? -1 : 0;

          return (
            <button
              key={item.id}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              role="tab"
              type="button"
              aria-selected={activeIdx === idx}
              aria-label={item.label}
              tabIndex={activeIdx === idx ? 0 : -1}
              onClick={(e) => {
                // Only handle keyboard / synthetic clicks here; pointer drag handled on dock container
                if (e.detail === 0) {
                  onChangeTab(item.id);
                }
              }}
              className={`dock-item-btn min-h-[46px] sm:min-h-[48px] px-1 sm:px-2 py-1.5 rounded-full flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isCurrent ? 'text-[#FFFDF9] font-bold' : 'text-cocoa-700 font-semibold hover:text-cocoa-900'
              }`}
              style={{
                transform: `translate3d(0, ${liftY}px, 0) scale(${scale})`,
                transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), color 140ms ease',
              }}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={isCurrent ? 2.4 : 2} />
              <span className="text-[10px] sm:text-[12px] leading-none tracking-tight sm:hidden">
                {item.shortLabel}
              </span>
              <span className="hidden sm:inline text-[12px] leading-none tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
