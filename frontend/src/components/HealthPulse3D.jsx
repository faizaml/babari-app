import React, { useEffect, useRef, useState } from 'react';
import { Power } from 'lucide-react';
import { BentoCard } from './MotionPrimitives';

const PERF_STORAGE_KEY = 'babari_health_3d_enabled';

const STATUS_THEMES = {
  SEHAT: {
    label: 'Optimal',
    speed: 0.55,
    pulseAmp: 0.04,
    stroke: 'rgba(16, 185, 129, 0.72)',
    node: 'rgba(5, 150, 105, 0.92)',
    glowInner: 'rgba(16, 185, 129, 0.28)',
    glowOuter: 'rgba(16, 185, 129, 0)',
    badgeClass: 'bg-emerald-bg text-emerald-text border-emerald-safe/30',
    dotClass: 'bg-emerald-safe',
  },
  WASPADA: {
    label: 'Waspada',
    speed: 1.05,
    pulseAmp: 0.075,
    stroke: 'rgba(217, 119, 6, 0.75)',
    node: 'rgba(180, 83, 9, 0.92)',
    glowInner: 'rgba(245, 158, 11, 0.26)',
    glowOuter: 'rgba(245, 158, 11, 0)',
    badgeClass: 'bg-amber-bg text-amber-text border-amber-warn/30',
    dotClass: 'bg-amber-warn',
  },
  BAHAYA: {
    label: 'Tekanan Margin',
    speed: 1.85,
    pulseAmp: 0.115,
    stroke: 'rgba(220, 38, 38, 0.76)',
    node: 'rgba(185, 28, 28, 0.94)',
    glowInner: 'rgba(239, 68, 68, 0.28)',
    glowOuter: 'rgba(239, 68, 68, 0)',
    badgeClass: 'bg-coral-bg text-coral-text border-coral-danger/30',
    dotClass: 'bg-coral-danger',
  },
};

function initial3DPreference() {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  const saved = window.localStorage.getItem(PERF_STORAGE_KEY);
  return saved === null ? true : saved === '1';
}

/**
 * Compact 3D breathing geodesic orb reflecting live margin health & simulator state.
 * Includes an explicit On/Off performance-saver toggle persisted in localStorage.
 */
export default function HealthPulse3D({
  marginStatus = 'SEHAT',
  avgMarginPct = 0,
  isSimulating = false,
}) {
  const canvasRef = useRef(null);
  const [enabled, setEnabled] = useState(initial3DPreference);

  const resolvedKey =
    marginStatus === 'BAHAYA'
      ? 'BAHAYA'
      : marginStatus === 'WASPADA' || isSimulating
        ? 'WASPADA'
        : 'SEHAT';
  const theme = STATUS_THEMES[resolvedKey];

  const toggle3D = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PERF_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!enabled) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const size = 92;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const baseRadius = 29;
    let rafId = 0;
    const start = performance.now();

    const draw = (now) => {
      const t = (now - start) * 0.001 * theme.speed;
      ctx.clearRect(0, 0, size, size);

      const pulse = 1 + Math.sin(t * 2.2) * theme.pulseAmp;
      const r = baseRadius * pulse;

      // Ambient pulse glow
      const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.48);
      glow.addColorStop(0, theme.glowInner);
      glow.addColorStop(1, theme.glowOuter);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // Core glossy charcoal-silver base sphere
      const sphere = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      sphere.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      sphere.addColorStop(0.55, 'rgba(226, 232, 240, 0.55)');
      sphere.addColorStop(1, 'rgba(31, 41, 55, 0.16)');
      ctx.fillStyle = sphere;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating 3D meridian ellipses
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 3; i += 1) {
        const phase = t * 0.8 + (i * Math.PI) / 3;
        const rx = Math.max(2.5, Math.abs(Math.cos(phase)) * r);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, r, 0.22 * (i - 1), 0, Math.PI * 2);
        ctx.strokeStyle = theme.stroke;
        ctx.stroke();
      }

      // Tilted equatorial ring + orbiting indicator node
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.28);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.06, r * 0.34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(31, 41, 55, 0.28)';
      ctx.stroke();

      const ox = Math.cos(t * 1.5) * r * 1.06;
      const oy = Math.sin(t * 1.5) * r * 0.34;
      ctx.beginPath();
      ctx.arc(ox, oy, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = theme.node;
      ctx.fill();
      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [enabled, theme]);

  return (
    <BentoCard className="p-5 flex flex-col justify-between gap-2 min-h-[168px]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-light-on-surface-variant">
          Health Pulse
        </span>
        <button
          type="button"
          onClick={toggle3D}
          aria-pressed={enabled}
          title={enabled ? 'Matikan animasi 3D (hemat performa)' : 'Aktifkan animasi 3D'}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-semibold transition-colors cursor-pointer ${
            enabled
              ? 'bg-[#181C24] text-white border-[#181C24]'
              : 'bg-[#F1F3F6] text-light-on-surface-variant border-light-outline-variant hover:border-[#94A3B8]'
          }`}
        >
          <Power className="w-2.5 h-2.5" aria-hidden="true" />
          <span>{enabled ? '3D On' : '3D Off'}</span>
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span
            className={`self-start inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${theme.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${theme.dotClass}`} aria-hidden="true" />
            {theme.label}
          </span>
          <span className="text-xs text-light-outline tabular-nums">
            {isSimulating ? 'Mode simulasi aktif' : `Avg ${Number(avgMarginPct).toFixed(1)}%`}
          </span>
        </div>

        <div className="w-[92px] h-[92px] shrink-0 flex items-center justify-center">
          {enabled ? (
            <canvas
              ref={canvasRef}
              width={92}
              height={92}
              className="w-[92px] h-[92px]"
              aria-hidden="true"
            />
          ) : (
            /* Lightweight static 2D fallback for battery / performance-saver mode */
            <svg viewBox="0 0 80 80" className="w-[74px] h-[74px]" aria-hidden="true">
              <circle cx="40" cy="40" r="30" fill="#F1F3F6" stroke="#CBD5E1" strokeWidth="1.5" />
              <circle
                cx="40"
                cy="40"
                r="20"
                fill="none"
                stroke={theme.stroke}
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
              <circle cx="40" cy="40" r="8" fill={theme.node} />
            </svg>
          )}
        </div>
      </div>
    </BentoCard>
  );
}
