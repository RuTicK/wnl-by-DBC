'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Command, Search, X } from 'lucide-react';

/**
 * 21st.dev-style Spotlight Card:
 * Mouse-tracking radial glow over crisp hairline borders (supports Light & Dark themes)
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(59, 130, 246, 0.14)',
  darkMode = false,
}: {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  darkMode?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      visible: true,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos((p) => ({ ...p, visible: false }))}
      className={`relative overflow-hidden rounded-2xl border transition-all duration-300 ${
        darkMode
          ? 'bg-zinc-900/80 border-zinc-800/90 hover:border-zinc-700/90 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]'
          : 'bg-white border-zinc-200/80 hover:border-zinc-300/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)]'
      } ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: pos.visible ? 1 : 0,
          background: `radial-gradient(420px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * 21st.dev-style Animated Number Ticker
 */
export function NumberTicker({
  value,
  decimals = 0,
  className = '',
}: {
  value: number;
  decimals?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    prevRef.current = value;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    const duration = 420;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startVal + (endVal - startVal) * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  const formatted =
    decimals > 0
      ? Number(display.toFixed(decimals)).toString()
      : Math.round(display).toString();

  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
}

/**
 * 21st.dev-style Shimmer / Interactive Glow CTA Button
 */
export function ShimmerButton({
  children,
  onClick,
  className = '',
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.12),0_0_0_1px_rgba(37,99,235,0.85),0_1px_0_rgba(255,255,255,0.22)_inset] transition-all duration-200 hover:brightness-105 active:scale-[0.98] cursor-pointer ${className}`}
    >
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {children}
      </span>
    </button>
  );
}

/**
 * 21st.dev-style Segmented Animated Pill Tabs
 */
export function SlidingTabs<T extends string>({
  items,
  value,
  onChange,
  darkMode = false,
}: {
  items: Array<{ id: T; label: string; badge?: number; icon?: React.ReactNode }>;
  value: T;
  onChange: (next: T) => void;
  darkMode?: boolean;
}) {
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-xl p-1 border ${
        darkMode
          ? 'bg-zinc-900/90 border-zinc-800'
          : 'bg-zinc-100/80 border-zinc-200/70'
      }`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
              active
                ? darkMode
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'bg-white text-zinc-900 shadow-[0_1px_3px_rgba(15,23,42,0.08)]'
                : darkMode
                  ? 'text-zinc-400 hover:text-zinc-200'
                  : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-blue-500/15 text-blue-500'
                    : darkMode
                      ? 'bg-zinc-800 text-zinc-300'
                      : 'bg-zinc-200/80 text-zinc-600'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 21st.dev-style Live Status Pulse Dot
 */
export function StatusPulse({
  color = 'emerald',
  label,
}: {
  color?: 'emerald' | 'blue' | 'amber' | 'rose';
  label?: string;
}) {
  const map = {
    emerald: { ping: 'bg-emerald-400', dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
    blue: { ping: 'bg-blue-400', dot: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400' },
    amber: { ping: 'bg-amber-400', dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
    rose: { ping: 'bg-rose-400', dot: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
  }[color];

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className="relative flex h-2 w-2">
        <span
          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${map.ping}`}
        />
        <span className={`relative inline-flex h-2 w-2 rounded-full ${map.dot}`} />
      </span>
      {label && <span className={map.text}>{label}</span>}
    </span>
  );
}

/**
 * 21st.dev-style Sparkline SVG for Bento KPI Tiles
 */
export function MiniSparkline({
  points,
  stroke = '#2563EB',
}: {
  points: number[];
  stroke?: string;
}) {
  if (points.length < 2) return null;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = Math.max(max - min, 1);
  const width = 92;
  const height = 28;
  const coords = points.map((p, idx) => {
    const x = (idx / (points.length - 1)) * width;
    const y = height - ((p - min) / range) * (height - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const areaPoints = `0,${height} ${coords.join(' ')} ${width},${height}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`grad-${stroke.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={areaPoints}
        fill={`url(#grad-${stroke.replace('#', '')})`}
      />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

/**
 * 21st.dev-style Command Palette (Ctrl+K / Cmd+K)
 */
export interface CommandActionItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  actions,
  darkMode = false,
}: {
  open: boolean;
  onClose: () => void;
  actions: CommandActionItem[];
  darkMode?: boolean;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const filtered = actions.filter(
    (a) =>
      a.label.toLowerCase().includes(query.trim().toLowerCase()) ||
      a.hint.toLowerCase().includes(query.trim().toLowerCase()) ||
      a.group.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-xs pt-[14vh] px-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl ${
          darkMode
            ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        <div
          className={`flex items-center gap-2.5 border-b px-4 py-3 ${
            darkMode ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="พิมพ์คำสั่ง เช่น ยื่นใบลา, เช็กอิน, ปฏิทิน, Dark Mode..."
            className="w-full bg-transparent text-sm focus:outline-hidden placeholder:text-zinc-400"
          />
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg p-1 cursor-pointer ${
              darkMode
                ? 'text-zinc-400 hover:bg-zinc-800'
                : 'text-zinc-400 hover:bg-zinc-100'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400">
              ไม่พบคำสั่งที่ตรงกับ &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                  darkMode ? 'hover:bg-zinc-800/90' : 'hover:bg-zinc-100/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border shrink-0 ${
                      darkMode
                        ? 'bg-zinc-800 border-zinc-700 text-zinc-300'
                        : 'bg-zinc-50 border-zinc-200/80 text-zinc-600'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {item.hint}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                    darkMode
                      ? 'bg-zinc-800 text-zinc-400'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>

        <div
          className={`flex items-center justify-between border-t px-4 py-2 text-[11px] text-zinc-400 ${
            darkMode ? 'border-zinc-800 bg-zinc-950/60' : 'border-zinc-100 bg-zinc-50/70'
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" /> 21st.dev Command Palette
          </span>
          <span>ESC เพื่อปิด</span>
        </div>
      </div>
    </div>
  );
}
