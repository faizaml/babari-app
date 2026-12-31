import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import BabariLogo from './BabariLogo';

function mulberry32(seed) {
  let a = seed;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PRELOADER_STAGES = [
  { max: 38, text: 'Memetakan menu & stok F&B...' },
  { max: 74, text: 'Menguji batas margin Python...' },
  { max: 101, text: 'Mengkalibrasi arus kas toko...' },
];

/**
 * Pure geometric silhouette matching the official two-lobe babari "B" mark
 * (babari-mark.png) with its central rotated negative-space leaf cutout.
 * Coordinates nx, ny are normalized in [0, 1].
 */
function inBabariMonogram(nx, ny) {
  const inUpperLobe =
    ny >= 0.08 &&
    ny <= 0.54 &&
    ((nx >= 0.14 && nx <= 0.52) || Math.hypot(nx - 0.52, ny - 0.31) <= 0.23);
  const inLowerLobe =
    ny >= 0.46 &&
    ny <= 0.92 &&
    ((nx >= 0.32 && nx <= 0.62) || Math.hypot(nx - 0.62, ny - 0.69) <= 0.23);
  if (!inUpperLobe && !inLowerLobe) return null;

  // Rotated central negative-space leaf cutout
  const dx = nx - 0.47;
  const dy = ny - 0.49;
  const rx = dx * 0.92 - dy * 0.39;
  const ry = dx * 0.39 + dy * 0.92;
  const inLens = (rx / 0.165) ** 2 + (ry / 0.09) ** 2 < 1;
  if (inLens) return null;

  return inUpperLobe && !inLowerLobe ? 'upper' : 'lower';
}

/**
 * Full-screen monochrome boot preloader matching video 00:02-00:04.
 * Crisp square pixels converge into interlocking geometric dot-matrix circles,
 * skippable on click and bypassed immediately under prefers-reduced-motion.
 */
export function WelcomeBootPreloader({ onComplete, reducedMotion = false }) {
  const [visible, setVisible] = useState(!reducedMotion);
  const [progress, setProgress] = useState(reducedMotion ? 100 : 0);
  const canvasRef = useRef(null);
  const progressRef = useRef(reducedMotion ? 100 : 0);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    progressRef.current = 100;
    setProgress(100);
    setVisible(false);
    onComplete?.();
  };

  useEffect(() => {
    if (reducedMotion) {
      finish();
      return undefined;
    }

    const duration = 1550;
    const start = performance.now();
    let rafId = 0;

    const tick = (now) => {
      if (doneRef.current) return;
      const elapsed = now - start;
      const raw = Math.min(1, elapsed / duration);
      // Smooth ease-out curve for crisp deceleration near 100%
      const eased = 1 - Math.pow(1 - raw, 2.2);
      const pct = Math.min(100, eased * 100);
      progressRef.current = pct;
      setProgress(pct);

      if (raw >= 1) {
        setTimeout(finish, 180);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  useEffect(() => {
    if (!visible || reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 220;
    const H = 150;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rand = mulberry32(20261229);
    const COLS = 30;
    const ROWS = 22;
    const padX = 36;
    const padY = 12;
    const innerW = W - padX * 2;
    const innerH = H - padY * 2;
    const dots = [];

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const nx = c / (COLS - 1);
        const ny = r / (ROWS - 1);
        const lobe = inBabariMonogram(nx, ny);
        if (!lobe) continue;

        const tx = padX + nx * innerW;
        const ty = padY + ny * innerH;

        dots.push({
          tx,
          ty,
          sx: tx + (rand() - 0.5) * 190,
          sy: ty + (rand() - 0.5) * 140,
          silver: lobe === 'lower',
          phase: rand() * Math.PI * 2,
          delay: rand() * 0.25,
        });
      }
    }

    let rafId = 0;
    const render = (now) => {
      const p = Math.min(1, progressRef.current / 100);
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i];
        const localT = Math.max(0, Math.min(1, (p - d.delay) / (1 - d.delay)));
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = d.sx + (d.tx - d.sx) * ease;
        const y = d.sy + (d.ty - d.sy) * ease;
        const shimmer = 0.72 + 0.28 * Math.sin(now * 0.006 + d.phase);
        const alpha = (0.25 + 0.75 * ease) * shimmer;
        ctx.fillStyle = d.silver
          ? `rgba(203, 213, 225, ${alpha.toFixed(3)})`
          : `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        const size = 4.0;
        ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
      }
      if (!doneRef.current) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [visible, reducedMotion]);

  const stageLabel =
    PRELOADER_STAGES.find((s) => progress <= s.max)?.text || PRELOADER_STAGES[2].text;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="Memuat babari"
          onClick={finish}
          initial={{ y: '0%' }}
          exit={{ y: '-100%' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 bg-[#07090D] text-white flex flex-col justify-between p-6 sm:p-10 cursor-pointer select-none"
        >
          <div className="flex items-center justify-end">
            <span className="text-[11px] font-medium text-white/40 tracking-wide">
              Klik untuk lewati
            </span>
          </div>

          <div className="flex flex-col items-center justify-center">
            <canvas
              ref={canvasRef}
              width={220}
              height={150}
              aria-hidden="true"
              className="w-[220px] h-[150px]"
            />
          </div>

          <div className="flex items-end justify-between gap-4 pb-3">
            <div className="flex flex-col gap-2">
              <BabariLogo darkHero size="sm" showTagline={false} />
              <span className="text-xs text-white/55 font-medium">{stageLabel}</span>
            </div>

            <div className="flex items-baseline gap-1 leading-none">
              <span className="text-5xl sm:text-6xl font-light tracking-tight text-white tabular-nums">
                {Math.round(progress)}
              </span>
              <span className="text-xl font-light text-white/60">%</span>
            </div>
          </div>

          {/* 2px monochrome bottom progress line */}
          <div className="absolute bottom-0 inset-x-0 h-[2px] bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#94A3B8] via-[#E2E8F0] to-[#FFFFFF]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * 3D perspective dot-matrix floor across lower 54% of the dark hero (#07090D).
 * Strict monochrome silver/white palette with IntersectionObserver auto-pause.
 */
export function HeroDotMatrixCanvas({ paused = false, reducedMotion = false }) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);
  const inViewRef = useRef(true);
  const startLoopRef = useRef(() => {});
  const ptrRef = useRef({ tx: 0, ty: 0, x: 0, y: 0, sx: -999, sy: -999, active: false });

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && !reducedMotion && inViewRef.current) {
      startLoopRef.current();
    }
  }, [paused, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 1;
    let height = 1;
    let rafId = 0;
    let time = 0;
    let lastNow = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width || window.innerWidth);
      height = Math.max(1, rect.height || window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (now) => {
      rafId = 0;
      if (document.hidden && !reducedMotion && !pausedRef.current) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;

      const animate = !pausedRef.current && !reducedMotion && inViewRef.current;
      if (animate) time += dt;

      const ptr = ptrRef.current;
      ptr.x += (ptr.tx - ptr.x) * (animate ? 0.08 : 1);
      ptr.y += (ptr.ty - ptr.y) * (animate ? 0.08 : 1);

      ctx.clearRect(0, 0, width, height);

      // Soft navy/blue radial atmosphere at top center
      const topGlow = ctx.createRadialGradient(
        width * (0.5 + ptr.x * 0.05),
        height * 0.18,
        10,
        width * 0.5,
        height * 0.2,
        Math.max(width, height) * 0.52
      );
      topGlow.addColorStop(0, 'rgba(59, 130, 246, 0.12)');
      topGlow.addColorStop(0.45, 'rgba(30, 58, 138, 0.06)');
      topGlow.addColorStop(1, 'rgba(7, 9, 13, 0)');
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, width, height);

      // 3D perspective dot-matrix floor across lower 54% (tuned density for 60fps on integrated GPUs)
      const cols = Math.min(46, Math.max(24, Math.floor(width / 30)));
      const rows = 15;
      const horizonY = height * 0.46 + ptr.y * 10;

      for (let r = 0; r < rows; r += 1) {
        const depth = r / (rows - 1);
        const persp = Math.pow(depth, 1.45);
        const yBase = horizonY + persp * (height - horizonY + 24);
        const rowSpread = 0.56 + persp * 0.98;

        for (let c = 0; c < cols; c += 1) {
          const u = c / (cols - 1) - 0.5;
          const x = width * 0.5 + u * width * rowSpread + ptr.x * (16 * persp);
          if (x < -12 || x > width + 12) continue;

          const wave =
            Math.sin(u * 9.2 + time * 0.78 + r * 0.34) *
              Math.cos(r * 0.35 - time * 0.5) *
              (11 + persp * 19);

          let y = yBase + wave;
          let glowBoost = 0;
          if (ptr.active && animate) {
            const d = Math.hypot(x - ptr.sx, y - ptr.sy);
            if (d < 150) {
              const f = 1 - d / 150;
              y -= f * 15;
              glowBoost = f;
            }
          }

          const ridge = Math.max(0, Math.sin(u * 6.5 - time * 0.38 + r * 0.24));
          const bright = glowBoost > 0.2 || (ridge > 0.74 && depth > 0.22);
          const alpha =
            (0.08 + persp * 0.28) * (0.65 + 0.35 * ridge) + glowBoost * 0.48;
          const radius = 0.85 + persp * 1.4 + glowBoost * 1.15;

          ctx.fillStyle = bright
            ? `rgba(255, 255, 255, ${Math.min(0.86, alpha).toFixed(3)})`
            : `rgba(148, 163, 184, ${Math.min(0.5, alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (animate) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const startLoop = () => {
      if (rafId || reducedMotion || pausedRef.current || !inViewRef.current) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(drawFrame);
    };
    startLoopRef.current = startLoop;

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      ptrRef.current.sx = e.clientX - rect.left;
      ptrRef.current.sy = e.clientY - rect.top;
      ptrRef.current.tx = ((e.clientX - rect.left) / Math.max(1, width)) * 2 - 1;
      ptrRef.current.ty = ((e.clientY - rect.top) / Math.max(1, height)) * 2 - 1;
      ptrRef.current.active = true;
    };

    const onLeave = () => {
      ptrRef.current.tx = 0;
      ptrRef.current.ty = 0;
      ptrRef.current.active = false;
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inViewRef.current = entry.isIntersecting;
              if (entry.isIntersecting) {
                if (reducedMotion || pausedRef.current) {
                  drawFrame(performance.now());
                } else {
                  startLoop();
                }
              } else if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(canvas);

    resize();
    drawFrame(performance.now());
    startLoop();

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      io?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

/**
 * 3-State Morphing Monochrome Particle Canvas for the /welcome footer (00:28-00:34).
 * Modes: 'auto' (cycles every 3.6s), 'histogram', 'swirl', 'twinrings'.
 * Strict #FFFFFF / #CBD5E1 / #64748B palette with IntersectionObserver auto-pause.
 */
export function FooterParticleCanvas({
  mode = 'auto',
  onModeChange,
  paused = false,
  reducedMotion = false,
}) {
  const canvasRef = useRef(null);
  const effectiveModeRef = useRef(mode === 'auto' ? 'histogram' : mode);
  const pausedRef = useRef(paused);
  const inViewRef = useRef(true);
  const startLoopRef = useRef(() => {});
  const ptrRef = useRef({ tx: 0, ty: 0, x: 0, y: 0, sx: -999, sy: -999, active: false });
  const [autoShape, setAutoShape] = useState('histogram');

  useEffect(() => {
    if (mode !== 'auto') {
      effectiveModeRef.current = mode;
      return undefined;
    }
    effectiveModeRef.current = autoShape;
    if (paused || reducedMotion) return undefined;

    const order = ['histogram', 'swirl', 'twinrings'];
    const timer = setInterval(() => {
      if (!inViewRef.current || pausedRef.current) return;
      setAutoShape((prev) => {
        const next = order[(order.indexOf(prev) + 1) % order.length];
        effectiveModeRef.current = next;
        onModeChange?.(next);
        return next;
      });
    }, 3600);

    return () => clearInterval(timer);
  }, [mode, autoShape, paused, reducedMotion, onModeChange]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && !reducedMotion && inViewRef.current) {
      startLoopRef.current();
    }
  }, [paused, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const rand = mulberry32(20261230);
    const COLS = 38;
    const ROWS = 20;
    const dots = [];

    // Pre-sample official babari B monogram target points for Formation 3
    const monogramSamples = [];
    for (let mr = 0; mr < 36; mr += 1) {
      for (let mc = 0; mc < 36; mc += 1) {
        const mx = mc / 35;
        const my = mr / 35;
        if (inBabariMonogram(mx, my)) {
          monogramSamples.push([mx, my]);
        }
      }
    }

    for (let i = 0; i < COLS * ROWS; i += 1) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const u = col / (COLS - 1);
      const v = row / (ROWS - 1);

      // Formation 1: Multi-peak mountain bar histogram (00:28, 00:34)
      const peak1 = Math.exp(-Math.pow((u - 0.24) / 0.14, 2)) * 0.48;
      const peak2 = Math.exp(-Math.pow((u - 0.62) / 0.2, 2)) * 0.84;
      const peak3 = Math.exp(-Math.pow((u - 0.88) / 0.12, 2)) * 0.42;
      const barHeight = Math.min(0.94, 0.1 + peak1 + peak2 + peak3);
      const inHistogram = v >= 1 - barHeight;

      // Formation 2: 3D ellipsoid cloud/swirl (00:29-00:30)
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rCloud = 0.22 + Math.pow(rand(), 0.7) * 0.22;
      const sx = rCloud * 1.45 * Math.sin(phi) * Math.cos(theta);
      const sy = rCloud * 0.95 * Math.cos(phi);
      const sz = rCloud * 1.15 * Math.sin(phi) * Math.sin(theta);

      // Formation 3: Official babari two-lobe geometric B monogram silhouette
      const sample = monogramSamples[(i * 7) % monogramSamples.length] || [0.5, 0.5];
      const trx = 0.30 + sample[0] * 0.40;
      const tryPos = 0.08 + sample[1] * 0.84;

      const shadeRoll = rand();
      const tone =
        shadeRoll < 0.36 ? '255, 255, 255' : shadeRoll < 0.72 ? '203, 213, 225' : '100, 116, 139';

      dots.push({
        u,
        v,
        inHistogram,
        sx,
        sy,
        sz,
        trx,
        tryPos,
        tone,
        phase: rand() * Math.PI * 2,
        x: u,
        y: v,
        alpha: 0.7,
        initialized: false,
      });
    }

    let width = 1;
    let height = 1;
    let rafId = 0;
    let time = 0;
    let lastNow = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width || 560);
      height = Math.max(1, rect.height || 280);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (now) => {
      rafId = 0;
      if (document.hidden && !pausedRef.current) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;
      const animate = !pausedRef.current && inViewRef.current;
      if (animate) time += dt;

      const ptr = ptrRef.current;
      ptr.x += (ptr.tx - ptr.x) * (animate ? 0.1 : 1);
      ptr.y += (ptr.ty - ptr.y) * (animate ? 0.1 : 1);

      ctx.clearRect(0, 0, width, height);

      const activeShape = effectiveModeRef.current;
      const padX = width * 0.05;
      const padY = height * 0.08;
      const innerW = width - padX * 2;
      const innerH = height - padY * 2;

      const rotY = time * 0.55 + ptr.x * 0.85;
      const rotX = Math.sin(time * 0.35) * 0.25 + ptr.y * 0.45;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i];
        let targetX = padX + d.u * innerW;
        let targetY = padY + d.v * innerH;
        let targetAlpha = 0.72;
        let sz = 2.6;

        if (activeShape === 'histogram') {
          const wave = Math.sin(d.u * 7.2 + time * 1.45) * 0.04;
          targetX = padX + d.u * innerW + ptr.x * 8;
          targetY = padY + (d.v + wave) * innerH + ptr.y * 8;
          targetAlpha = d.inHistogram ? 0.35 + (1 - d.v) * 0.58 : 0;
          sz = 2.8;
        } else if (activeShape === 'swirl') {
          const rx1 = d.sx * cosY - d.sz * sinY;
          const rz1 = d.sx * sinY + d.sz * cosY;
          const ry2 = d.sy * cosX - rz1 * sinX;
          const rz2 = d.sy * sinX + rz1 * cosX;
          const persp = 1 / (1 + rz2 * 0.85);
          targetX = width * 0.52 + rx1 * innerW * 0.68 * persp;
          targetY = height * 0.5 + ry2 * innerH * 0.82 * persp;
          targetAlpha = Math.max(0.14, Math.min(0.95, 0.55 - rz2 * 0.9));
          sz = 2.2 + persp * 1.1;
        } else {
          targetX = padX + d.trx * innerW + ptr.x * 14;
          targetY = padY + d.tryPos * innerH + ptr.y * 12 + Math.sin(time * 1.2 + d.phase) * 2;
          targetAlpha = 0.78;
          sz = 2.6;
        }

        if (!d.initialized) {
          d.x = targetX;
          d.y = targetY;
          d.alpha = targetAlpha;
          d.initialized = true;
        } else if (animate) {
          d.x += (targetX - d.x) * 0.1;
          d.y += (targetY - d.y) * 0.1;
          d.alpha += (targetAlpha - d.alpha) * 0.12;
        }

        if (d.alpha < 0.03) continue;

        let px = d.x;
        let py = d.y;
        let boost = 0;
        if (ptr.active && animate) {
          const dx = px - ptr.sx;
          const dy = py - ptr.sy;
          const dist = Math.hypot(dx, dy);
          if (dist < 90 && dist > 0.5) {
            const f = 1 - dist / 90;
            px += (dx / dist) * f * 20;
            py += (dy / dist) * f * 20;
            boost = f;
          }
        }

        const pulse = 0.76 + 0.24 * Math.sin(time * 2 + d.phase);
        const finalAlpha = Math.min(0.96, d.alpha * pulse + boost * 0.35);
        const finalSize = sz + boost * 1.6;
        const color = boost > 0.28 ? '255, 255, 255' : d.tone;

        ctx.fillStyle = `rgba(${color}, ${finalAlpha.toFixed(3)})`;
        ctx.fillRect(px - finalSize * 0.5, py - finalSize * 0.5, finalSize, finalSize);
      }

      if (animate) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const startLoop = () => {
      if (rafId || pausedRef.current || !inViewRef.current) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(drawFrame);
    };
    startLoopRef.current = startLoop;

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      ptrRef.current.sx = lx;
      ptrRef.current.sy = ly;
      ptrRef.current.tx = (lx / Math.max(1, width)) * 2 - 1;
      ptrRef.current.ty = (ly / Math.max(1, height)) * 2 - 1;
      ptrRef.current.active = true;
    };

    const onLeave = () => {
      ptrRef.current.tx = 0;
      ptrRef.current.ty = 0;
      ptrRef.current.active = false;
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inViewRef.current = entry.isIntersecting;
              if (entry.isIntersecting) {
                if (pausedRef.current) {
                  drawFrame(performance.now());
                } else {
                  startLoop();
                }
              } else if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.05 }
          )
        : null;
    io?.observe(canvas);

    resize();
    drawFrame(performance.now());
    startLoop();

    window.addEventListener('resize', resize);
    canvas.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerleave', onLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      io?.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className="w-full h-[240px] sm:h-[280px] rounded-[20px] border border-white/10 flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at 60% 45%, rgba(226,232,240,0.16), rgba(10,12,16,0.4) 68%), radial-gradient(rgba(226,232,240,0.20) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 14px 14px',
        }}
      >
        <BabariLogo darkHero size="lg" showTagline={false} />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label="Visualisasi partikel dot-matrix interaktif babari"
      className="w-full h-[240px] sm:h-[280px] block cursor-crosshair"
    />
  );
}
